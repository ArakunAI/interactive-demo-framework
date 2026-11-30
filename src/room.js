// The room: every vote, answer, reaction and question of one talk, and what the audience
// page and the overlay show right now. It runs inside a Durable Object (src/worker.js),
// so every request sees the same count at once. Nothing here knows about Cloudflare: it
// takes a `db` with two functions, which is how tests/room.test.js runs it on plain SQLite.
//
//   db.rows(sql, ...params)   runs one statement and returns its rows
//   db.script(sql)            runs several statements, no parameters

import { STAGES } from './config.js';

// Fast enough to tap along, slow enough that one phone can't flood the stream.
const REACTION_GAP_MS = 700;
const MAX_QUESTIONS_PER_VOTER = 5;
const MAX_QUESTION = 280;

const fail = (status, error) => ({ ok: false, status, error });
const done = data => ({ ok: true, data });

export class Room {
  constructor(config, db, now = Date.now) {
    this.config = config;
    this.db = db;
    this.now = now;
    this.options = config.vote.options.map((_, i) => i + 1);
    db.script(`
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS votes (voter TEXT PRIMARY KEY, option INTEGER NOT NULL, ip_hash TEXT NOT NULL, updated_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS votes_ip ON votes (ip_hash);
      CREATE TABLE IF NOT EXISTS poll_votes (voter TEXT NOT NULL, poll TEXT NOT NULL, option TEXT NOT NULL, PRIMARY KEY (voter, poll));
      CREATE TABLE IF NOT EXISTS reactions (id INTEGER PRIMARY KEY AUTOINCREMENT, voter TEXT NOT NULL, kind TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS questions (id INTEGER PRIMARY KEY AUTOINCREMENT, voter TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL);
      INSERT OR IGNORE INTO meta (key, value) VALUES ('round', 1), ('stage', 0), ('overlay_on', 0), ('overlay_slide', 0), ('overlay_qr', 0), ('overlay_question', 0), ('overlay_auto_q', 1);
    `);
  }

  meta(key) {
    const row = this.db.rows('SELECT value FROM meta WHERE key = ?', key)[0];
    return row ? row.value : 0;
  }

  setMeta(key, value) {
    this.db.rows('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);
  }

  stage() {
    return STAGES[this.meta('stage')] || 'intro';
  }

  // Rows of `table` newer than `since`. With since = -1 (a first request) it returns none
  // and only says where the list ends, so a page that just opened never replays the past.
  newer(table, columns, since) {
    if (since < 0) {
      const { id } = this.db.rows('SELECT MAX(id) AS id FROM ' + table)[0];
      return { last: id || 0, rows: [] };
    }
    const rows = this.db.rows('SELECT ' + columns + ' FROM ' + table + ' WHERE id > ? ORDER BY id LIMIT 40', since);
    return { last: rows.length ? rows[rows.length - 1].id : since, rows };
  }

  /** What the audience page and the deck ask for every two seconds. */
  results(since = -1) {
    // Rows for an option or a poll the config no longer has are left out, not counted.
    const counts = Object.fromEntries(this.options.map(n => [n, 0]));
    for (const r of this.db.rows('SELECT option, COUNT(*) AS n FROM votes GROUP BY option')) {
      if (r.option in counts) counts[r.option] = r.n;
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const top = Math.max(...Object.values(counts));
    const leaders = this.options.filter(n => total > 0 && counts[n] === top);

    const polls = {};
    for (const p of this.config.polls) polls[p.id] = { counts: Object.fromEntries(p.options.map(o => [o.id, 0])), total: 0 };
    for (const r of this.db.rows('SELECT poll, option, COUNT(*) AS n FROM poll_votes GROUP BY poll, option')) {
      const p = polls[r.poll];
      if (p && r.option in p.counts) { p.counts[r.option] = r.n; p.total += r.n; }
    }

    const reactions = this.newer('reactions', 'id, kind', since);
    return {
      counts, total, leaders, polls,
      round: this.meta('round'),
      stage: this.stage(),
      reactions: reactions.rows,
      lastReaction: reactions.last,
    };
  }

  /** What the overlay draws as it comes in: reactions, and questions while auto is on. */
  feed(reactionSince = -1, questionSince = -1) {
    const r = this.newer('reactions', 'id, kind', reactionSince);
    const q = this.newer('questions', 'id, text', questionSince);
    return {
      reactions: r.rows,
      lastReaction: r.last,
      // With auto off the cursor still moves, so turning it on shows only what comes next.
      questions: this.meta('overlay_auto_q') === 1 ? q.rows : [],
      lastQuestion: q.last,
    };
  }

  // Polls, reactions and questions are open to everyone on the page, also to someone who
  // joined after the vote closed. Each has its own limit per voter.
  act(action, voter, body, ipHash) {
    switch (action) {
      case 'vote': return this.vote(voter, Number(body.option), ipHash);
      case 'poll': return this.poll(voter, body.poll, body.option);
      case 'react': return this.react(voter, body.kind);
      case 'ask': return this.ask(voter, body.text);
      default: return fail(404, 'Not found.');
    }
  }

  vote(voter, option, ipHash) {
    if (!this.options.includes(option)) return fail(400, 'Send an option from 1 to ' + this.options.length + '.');
    if (this.stage() !== 'vote') return fail(409, 'Voting is closed.');
    const known = this.db.rows('SELECT 1 FROM votes WHERE voter = ?', voter).length > 0;
    if (!known) {
      // A shared network (an office, a phone carrier) holds several voters, but more than
      // the limit from one address is someone pressing the button in a loop.
      const { n } = this.db.rows('SELECT COUNT(*) AS n FROM votes WHERE ip_hash = ?', ipHash)[0];
      if (n >= this.config.limits.votersPerNetwork) return fail(429, 'Too many votes from this network.');
    }
    this.db.rows(
      `INSERT INTO votes (voter, option, ip_hash, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (voter) DO UPDATE SET option = excluded.option, updated_at = excluded.updated_at`,
      voter, option, ipHash, this.now(),
    );
    return done({ ...this.results(), changed: known });
  }

  poll(voter, pollId, option) {
    const p = this.config.polls.find(x => x.id === pollId);
    if (!p || !p.options.some(o => o.id === option)) return fail(400, 'Send a poll and one of its options.');
    this.db.rows(
      'INSERT INTO poll_votes (voter, poll, option) VALUES (?, ?, ?) ON CONFLICT (voter, poll) DO UPDATE SET option = excluded.option',
      voter, p.id, option,
    );
    return done(this.results());
  }

  react(voter, kind) {
    if (!this.config.reactions.some(r => r.id === kind)) return fail(400, 'Send one of this demo’s reactions.');
    const now = this.now();
    const { t } = this.db.rows('SELECT MAX(created_at) AS t FROM reactions WHERE voter = ?', voter)[0];
    if (t && now - t < REACTION_GAP_MS) return fail(429, 'Easy. One every second or so.');
    this.db.rows('INSERT INTO reactions (voter, kind, created_at) VALUES (?, ?, ?)', voter, kind, now);
    return done({ ok: true });
  }

  ask(voter, raw) {
    if (!this.config.questions) return fail(404, 'Questions are off for this demo.');
    const text = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
    if (text.length < 2 || text.length > MAX_QUESTION) return fail(400, 'Write a question of up to ' + MAX_QUESTION + ' characters.');
    const { n } = this.db.rows('SELECT COUNT(*) AS n FROM questions WHERE voter = ?', voter)[0];
    if (n >= MAX_QUESTIONS_PER_VOTER) return fail(429, 'That’s ' + MAX_QUESTIONS_PER_VOTER + ' questions. Ask the rest in the chat.');
    this.db.rows('INSERT INTO questions (voter, text, created_at) VALUES (?, ?, ?)', voter, text, this.now());
    return done({ ok: true });
  }

  questions() {
    return this.db.rows('SELECT id, text, created_at FROM questions ORDER BY id DESC LIMIT 50');
  }

  setStage(stage) {
    const i = STAGES.indexOf(stage);
    if (i < 0) return fail(400, 'Send a stage: ' + STAGES.join(', ') + '.');
    this.setMeta('stage', i);
    return done(this.results());
  }

  /**
   * What the overlay draws: the slide (when on), the QR card, and the one question the
   * presenter pinned. A question reaches the stream through that choice, or through
   * `autoQuestions` (see feed).
   */
  overlay() {
    const id = this.meta('overlay_question');
    return {
      on: this.meta('overlay_on') === 1,
      slide: this.meta('overlay_slide'),
      qr: this.meta('overlay_qr') === 1,
      question: (id && this.db.rows('SELECT id, text FROM questions WHERE id = ?', id)[0]) || null,
      autoQuestions: this.meta('overlay_auto_q') === 1,
    };
  }

  setOverlay(body) {
    const { on, qr, autoQuestions, slide, question } = body || {};
    const slideOk = Number.isInteger(slide) && slide >= 0 && slide < this.config.deck.slides.length;
    // A question id to show, or null to take the card off.
    const questionOk = question === null || (Number.isInteger(question) && question >= 0);
    if (![on, qr, autoQuestions].some(v => typeof v === 'boolean') && !slideOk && !questionOk) {
      return fail(400, 'Send on, qr or autoQuestions (true or false), slide (a number) or question (an id, or null).');
    }
    if (typeof on === 'boolean') this.setMeta('overlay_on', on ? 1 : 0);
    if (typeof qr === 'boolean') this.setMeta('overlay_qr', qr ? 1 : 0);
    if (typeof autoQuestions === 'boolean') this.setMeta('overlay_auto_q', autoQuestions ? 1 : 0);
    if (slideOk) this.setMeta('overlay_slide', slide);
    if (questionOk) this.setMeta('overlay_question', question || 0);
    return done(this.overlay());
  }

  /** A new round: no votes, answers, reactions or questions, and the page back on intro. */
  reset() {
    this.db.script(`
      DELETE FROM votes; DELETE FROM poll_votes; DELETE FROM reactions; DELETE FROM questions;
      UPDATE meta SET value = value + 1 WHERE key = 'round';
      UPDATE meta SET value = 0 WHERE key IN ('stage', 'overlay_question');
    `);
    return this.results();
  }
}
