// The audience API. Static files in site/ are served by Cloudflare's assets;
// only /api/* reaches this code (see run_worker_first in wrangler.jsonc).
//
// Public:   POST /api/vote, /api/agent, /api/react, /api/ask   GET /api/results, /api/overlay
// Presenter (Authorization: Bearer RESET_TOKEN):   GET /api/questions   POST /api/reset, /api/stage, /api/overlay
// Password (DECK_PASSWORD, any user name):   /deck/ — the slides and the presenter window

const CORS = {
  // The slides run from a local file, so any origin may read the results.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// A shared network (an office, a phone carrier) can hold several voters,
// but more than this from one address is someone pressing the button in a loop.
const MAX_VOTERS_PER_IP = 6;
// What the audience page shows. The presenter window moves between them.
const STAGES = ['intro', 'vote', 'demo', 'agents', 'thanks'];
const AGENTS = ['claude', 'codex', 'cursor', 'opencode', 'droid', 'other'];
const REACTIONS = ['need', 'wow', 'more'];
const REACTION_GAP_MS = 1500;
const MAX_QUESTIONS_PER_VOTER = 5;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS },
  });
}

const bad = message => json({ error: message }, 400);

async function body(request) {
  const b = await request.json().catch(() => null);
  if (!b || typeof b.voter !== 'string' || !/^[a-zA-Z0-9-]{8,64}$/.test(b.voter)) return null;
  return b;
}

// since: the last reaction id the caller has seen, or -1 when it hasn't seen any yet.
async function results(env, since = -1) {
  const [votes, meta, stage, agents, reactions] = await env.DB.batch([
    env.DB.prepare('SELECT option, COUNT(*) AS n FROM votes GROUP BY option'),
    env.DB.prepare("SELECT value FROM meta WHERE key = 'round'"),
    env.DB.prepare("SELECT value FROM meta WHERE key = 'stage'"),
    env.DB.prepare('SELECT agent, COUNT(*) AS n FROM agent_votes GROUP BY agent'),
    // New reactions since the last poll. The first poll only learns where the list ends.
    since >= 0
      ? env.DB.prepare('SELECT id, kind FROM reactions WHERE id > ? ORDER BY id LIMIT 40').bind(since)
      : env.DB.prepare('SELECT id, kind FROM reactions ORDER BY id DESC LIMIT 1'),
  ]);
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const r of votes.results) counts[r.option] = r.n;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const top = Math.max(...Object.values(counts));
  const leaders = Object.keys(counts).filter(k => total > 0 && counts[k] === top).map(Number);

  const agentCounts = Object.fromEntries(AGENTS.map(a => [a, 0]));
  for (const r of agents.results) agentCounts[r.agent] = r.n;
  const agentTotal = Object.values(agentCounts).reduce((a, b) => a + b, 0);

  const recent = since >= 0 ? reactions.results : [];
  const lastReaction = reactions.results.length ? reactions.results[reactions.results.length - 1].id : Math.max(since, 0);

  return {
    counts, total, leaders,
    round: meta.results[0] ? meta.results[0].value : 1,
    stage: STAGES[stage.results[0] ? stage.results[0].value : 1] || 'vote',
    agents: agentCounts, agentTotal,
    reactions: recent, lastReaction,
  };
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function vote(request, env) {
  const b = await body(request);
  const option = b && Number(b.option);
  if (!b || ![1, 2, 3, 4].includes(option)) return bad('Send a voter id and an option from 1 to 4.');
  const stage = await env.DB.prepare("SELECT value FROM meta WHERE key = 'stage'").first();
  if (stage && STAGES[stage.value] !== 'vote') return json({ error: 'Voting is closed.' }, 409);

  // Store a hash, not the address itself.
  const ipHash = await sha256('demo-day:' + (request.headers.get('CF-Connecting-IP') || ''));
  const known = await env.DB.prepare('SELECT 1 FROM votes WHERE voter = ?').bind(b.voter).first();
  if (!known) {
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM votes WHERE ip_hash = ?').bind(ipHash).first();
    if (n >= MAX_VOTERS_PER_IP) return json({ error: 'Too many votes from this network.' }, 429);
  }

  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO votes (voter, option, ip_hash, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)
     ON CONFLICT (voter) DO UPDATE SET option = excluded.option, updated_at = excluded.updated_at`,
  ).bind(b.voter, option, ipHash, now).run();

  return json({ ...(await results(env)), changed: Boolean(known) });
}

// Only people who voted in the first poll can answer the second, react or ask.
// That keeps the IP limit above in front of everything.
async function hasVoted(env, voter) {
  return Boolean(await env.DB.prepare('SELECT 1 FROM votes WHERE voter = ?').bind(voter).first());
}

async function agent(request, env) {
  const b = await body(request);
  if (!b || !AGENTS.includes(b.agent)) return bad('Send a voter id and one of: ' + AGENTS.join(', ') + '.');
  if (!(await hasVoted(env, b.voter))) return json({ error: 'Vote in the first question first.' }, 403);
  await env.DB.prepare(
    `INSERT INTO agent_votes (voter, agent, updated_at) VALUES (?1, ?2, ?3)
     ON CONFLICT (voter) DO UPDATE SET agent = excluded.agent, updated_at = excluded.updated_at`,
  ).bind(b.voter, b.agent, Date.now()).run();
  return json(await results(env));
}

async function react(request, env) {
  const b = await body(request);
  if (!b || !REACTIONS.includes(b.kind)) return bad('Send a voter id and one of: ' + REACTIONS.join(', ') + '.');
  if (!(await hasVoted(env, b.voter))) return json({ error: 'Vote first.' }, 403);
  const now = Date.now();
  const last = await env.DB.prepare('SELECT MAX(created_at) AS t FROM reactions WHERE voter = ?').bind(b.voter).first();
  if (last && last.t && now - last.t < REACTION_GAP_MS) return json({ error: 'Easy. One every second or two.' }, 429);
  await env.DB.prepare('INSERT INTO reactions (voter, kind, created_at) VALUES (?, ?, ?)').bind(b.voter, b.kind, now).run();
  return json({ ok: true });
}

async function ask(request, env) {
  const b = await body(request);
  const text = b && typeof b.text === 'string' ? b.text.trim().replace(/\s+/g, ' ') : '';
  if (!b || text.length < 2 || text.length > 280) return bad('Write a question of up to 280 characters.');
  if (!(await hasVoted(env, b.voter))) return json({ error: 'Vote first.' }, 403);
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE voter = ?').bind(b.voter).first();
  if (n >= MAX_QUESTIONS_PER_VOTER) return json({ error: 'That’s ' + MAX_QUESTIONS_PER_VOTER + ' questions. Ask the rest in the chat.' }, 429);
  await env.DB.prepare('INSERT INTO questions (voter, text, created_at) VALUES (?, ?, ?)').bind(b.voter, text, Date.now()).run();
  return json({ ok: true });
}

// Same length check first, then compare every byte, so timing says nothing about the token.
function sameToken(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const isPresenter = (request, env) =>
  sameToken((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), env.RESET_TOKEN);

async function questions(request, env) {
  if (!isPresenter(request, env)) return json({ error: 'Wrong token.' }, 401);
  const { results: rows } = await env.DB.prepare(
    'SELECT id, text, created_at FROM questions ORDER BY id DESC LIMIT 50',
  ).all();
  return json({ questions: rows });
}

async function setStage(request, env) {
  if (!isPresenter(request, env)) return json({ error: 'Wrong token.' }, 401);
  const b = await request.json().catch(() => null);
  const i = b ? STAGES.indexOf(b.stage) : -1;
  if (i < 0) return bad('Send a stage: ' + STAGES.join(', ') + '.');
  await env.DB.prepare("INSERT INTO meta (key, value) VALUES ('stage', ?1) ON CONFLICT (key) DO UPDATE SET value = ?1").bind(i).run();
  return json(await results(env));
}

// The OBS overlay polls this twice a second, so it reads two small rows and nothing else.
async function overlay(env) {
  const { results: rows } = await env.DB.prepare(
    "SELECT key, value FROM meta WHERE key IN ('overlay_on', 'overlay_slide')",
  ).all();
  const m = Object.fromEntries(rows.map(r => [r.key, r.value]));
  return { on: m.overlay_on === 1, slide: m.overlay_slide || 0 };
}

async function setOverlay(request, env) {
  if (!isPresenter(request, env)) return json({ error: 'Wrong token.' }, 401);
  const b = await request.json().catch(() => null);
  if (!b) return bad('Send on and/or slide.');
  const set = env.DB.prepare('INSERT INTO meta (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = ?2');
  const writes = [];
  if (typeof b.on === 'boolean') writes.push(set.bind('overlay_on', b.on ? 1 : 0));
  if (Number.isInteger(b.slide) && b.slide >= 0 && b.slide < 100) writes.push(set.bind('overlay_slide', b.slide));
  if (!writes.length) return bad('Send on (true or false) and/or slide (a number).');
  await env.DB.batch(writes);
  return json(await overlay(env));
}

async function reset(request, env) {
  if (!isPresenter(request, env)) return json({ error: 'Wrong reset token.' }, 401);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM votes'),
    env.DB.prepare('DELETE FROM agent_votes'),
    env.DB.prepare('DELETE FROM reactions'),
    env.DB.prepare('DELETE FROM questions'),
    env.DB.prepare("UPDATE meta SET value = value + 1 WHERE key = 'round'"),
    env.DB.prepare("UPDATE meta SET value = 0 WHERE key = 'stage'"),
  ]);
  return json(await results(env));
}

// The deck has the script and the presenter tools, so it sits behind a password.
// The browser asks once and sends it again for the presenter window.
function deckAllowed(request, env) {
  // OBS can't answer a password prompt, so the overlay passes the password as ?key=.
  const key = new URL(request.url).searchParams.get('key');
  if (key) return sameToken(key, env.DECK_PASSWORD);
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Basic ')) return false;
  let decoded = '';
  try { decoded = atob(header.slice(6)); } catch (e) { return false; }
  const password = decoded.slice(decoded.indexOf(':') + 1);
  return sameToken(password, env.DECK_PASSWORD);
}

async function deck(request, env, url) {
  if (!env.DECK_PASSWORD) return new Response('The deck has no password set.', { status: 503 });
  if (!deckAllowed(request, env)) {
    return new Response('Password needed.', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="Arakun demo deck", charset="UTF-8"', 'Cache-Control': 'no-store' },
    });
  }
  if (url.pathname === '/deck') return Response.redirect(url.origin + '/deck/' + url.search + url.hash, 301);
  const res = await env.ASSETS.fetch(request);
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Robots-Tag', 'noindex');
  return new Response(res.body, { status: res.status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/deck' || url.pathname.startsWith('/deck/')) return deck(request, env, url);
    const route = request.method + ' ' + url.pathname;
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    switch (route) {
      case 'GET /api/results': {
        const since = url.searchParams.has('since') ? Math.max(0, Number(url.searchParams.get('since')) || 0) : -1;
        return json(await results(env, since));
      }
      case 'POST /api/vote': return vote(request, env);
      case 'POST /api/agent': return agent(request, env);
      case 'POST /api/react': return react(request, env);
      case 'POST /api/ask': return ask(request, env);
      case 'GET /api/questions': return questions(request, env);
      case 'POST /api/reset': return reset(request, env);
      case 'POST /api/stage': return setStage(request, env);
      case 'GET /api/overlay': return json(await overlay(env));
      case 'POST /api/overlay': return setOverlay(request, env);
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
