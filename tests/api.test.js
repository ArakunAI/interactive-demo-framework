// Runs the real routes and the real room, with SQLite from Node standing in for the
// Durable Object's storage. The pages themselves need the Workers runtime (HTMLRewriter),
// so here they are only checked up to the door: who gets in.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, test } from 'node:test';
import { handle, overlayKey } from '../src/api.js';
import { loadConfig } from '../src/config.js';
import { Room } from '../src/room.js';

const config = loadConfig(JSON.parse(readFileSync('demo.config.json', 'utf8')));
const origin = 'https://demo.test';

let env, room, clock;
beforeEach(() => {
  const db = new DatabaseSync(':memory:');
  clock = 1_000_000;
  room = new Room(config, { rows: (sql, ...params) => db.prepare(sql).all(...params), script: sql => db.exec(sql) }, () => clock);
  env = { PRESENTER_TOKEN: 'secret', DEMO_OPEN: 'true', ASSETS: { fetch: async () => new Response('file', { headers: { 'Content-Type': 'image/svg+xml' } }) } };
});

async function call(method, path, { body, token, ip = '203.0.113.1', headers = {} } = {}) {
  const all = { 'CF-Connecting-IP': ip, ...headers };
  if (token) all.Authorization = 'Bearer ' + token;
  const response = await handle(new Request(origin + path, { method, headers: all, body: body && JSON.stringify(body) }), env, room, config);
  const type = response.headers.get('Content-Type') || '';
  return { status: response.status, type, headers: response.headers, data: type.includes('json') ? await response.json() : await response.text() };
}
const voter = n => 'voter-' + String(n).padStart(4, '0');
const vote = (n, option, ip) => call('POST', '/api/vote', { body: { voter: voter(n), option }, ip });
const stage = name => call('POST', '/api/stage', { body: { stage: name }, token: 'secret' });

test('the vote opens and closes with the stage', async () => {
  assert.equal((await call('GET', '/api/results')).data.stage, 'intro');
  assert.equal((await vote(1, 2)).status, 409);
  await stage('vote');
  assert.deepEqual((await vote(1, 2)).data.counts, { 1: 0, 2: 1, 3: 0, 4: 0 });
  await stage('demo');
  assert.equal((await vote(2, 1)).status, 409);
  assert.equal((await call('GET', '/api/results')).data.total, 1);
  assert.equal((await stage('lunch')).status, 400);
  assert.equal((await call('POST', '/api/stage', { body: { stage: 'vote' } })).status, 401);
});

test('a vote counts once, and can change', async () => {
  await stage('vote');
  await vote(1, 2);
  const changed = await vote(1, 3);
  assert.equal(changed.data.changed, true);
  assert.deepEqual(changed.data.counts, { 1: 0, 2: 0, 3: 1, 4: 0 });
  await vote(2, 1);
  assert.deepEqual((await call('GET', '/api/results')).data.leaders, [1, 3]);
  for (const option of [0, 5, 1.5, 'x']) assert.equal((await vote(1, option)).status, 400);
  assert.equal((await call('POST', '/api/vote', { body: { voter: 'short', option: 1 } })).status, 400);
});

test('one network gets six voters, and they can still change their vote', async () => {
  await stage('vote');
  for (let n = 1; n <= 6; n++) assert.equal((await vote(n, 1)).status, 200);
  assert.equal((await vote(7, 1)).status, 429);
  assert.equal((await vote(3, 2)).status, 200);
  assert.equal((await vote(7, 1, '203.0.113.2')).status, 200);
});

test('polls are open to everyone, whatever the stage', async () => {
  const pick = { voter: voter(1), poll: 'agent', option: 'codex' };
  const polled = await call('POST', '/api/poll', { body: pick });
  assert.deepEqual([polled.data.polls.agent.counts.codex, polled.data.polls.agent.total], [1, 1]);
  const again = await call('POST', '/api/poll', { body: { ...pick, option: 'cursor' } });
  assert.deepEqual([again.data.polls.agent.counts.codex, again.data.polls.agent.counts.cursor, again.data.polls.agent.total], [0, 1, 1]);
  assert.equal((await call('POST', '/api/poll', { body: { ...pick, option: 'nope' } })).status, 400);
  assert.equal((await call('POST', '/api/poll', { body: { ...pick, poll: 'nope' } })).status, 400);
});

test('reactions reach the deck and the overlay once, and not too fast', async () => {
  const react = () => call('POST', '/api/react', { body: { voter: voter(1), kind: 'heart' } });
  assert.deepEqual((await call('GET', '/api/results')).data.reactions, []);
  assert.equal((await react()).status, 200);
  assert.equal((await react()).status, 429);
  clock += 700;
  assert.equal((await react()).status, 200);
  assert.equal((await call('POST', '/api/react', { body: { voter: voter(1), kind: 'unknown' } })).status, 400);
  const next = await call('GET', '/api/results?since=0');
  assert.deepEqual(next.data.reactions.map(r => r.kind), ['heart', 'heart']);
  assert.deepEqual((await call('GET', '/api/results?since=' + next.data.lastReaction)).data.reactions, []);
  // A page that just opened learns where the list ends, and gets nothing old.
  assert.deepEqual((await call('GET', '/api/feed')).data, { reactions: [], lastReaction: 2, questions: [], lastQuestion: 0 });
  assert.equal((await call('GET', '/api/feed?r=1&q=0')).data.reactions.length, 1);
});

test('questions go to the presenter, five per phone', async () => {
  const ask = text => call('POST', '/api/ask', { body: { voter: voter(1), text } });
  assert.equal((await ask('  Does it   scale? ')).status, 200);
  assert.equal((await ask('x')).status, 400);
  assert.equal((await ask('x'.repeat(281))).status, 400);
  assert.equal((await call('GET', '/api/questions')).status, 401);
  assert.equal((await call('GET', '/api/questions', { token: 'wrong!' })).status, 401);
  assert.deepEqual((await call('GET', '/api/questions', { token: 'secret' })).data.questions.map(q => q.text), ['Does it scale?']);
  for (let n = 0; n < 4; n++) await ask('Question ' + n);
  assert.equal((await ask('One too many')).status, 429);
});

test('the overlay shows what the presenter turns on', async () => {
  const set = body => call('POST', '/api/overlay', { body, token: 'secret' });
  assert.deepEqual((await call('GET', '/api/overlay')).data, { on: false, slide: 0, qr: false, question: null, autoQuestions: true });
  assert.equal((await call('POST', '/api/overlay', { body: { on: true } })).status, 401);
  assert.equal((await set({})).status, 400);
  assert.equal((await set({ slide: 999 })).status, 400);
  assert.deepEqual((await set({ on: true, slide: 3, qr: true })).data, { on: true, slide: 3, qr: true, question: null, autoQuestions: true });

  await call('POST', '/api/ask', { body: { voter: voter(1), text: 'Why a raccoon?' } });
  assert.deepEqual((await set({ question: 1 })).data.question, { id: 1, text: 'Why a raccoon?' });
  assert.equal((await set({ question: null })).data.question, null);
  // With auto on, a new question reaches the overlay by itself. With it off, none does.
  assert.deepEqual((await call('GET', '/api/feed?r=0&q=0')).data.questions, [{ id: 1, text: 'Why a raccoon?' }]);
  await set({ autoQuestions: false });
  const quiet = await call('GET', '/api/feed?r=0&q=0');
  assert.deepEqual([quiet.data.questions, quiet.data.lastQuestion], [[], 1]);
});

test('without a token set, nobody is the presenter', async () => {
  env.PRESENTER_TOKEN = undefined;
  assert.equal((await call('GET', '/api/questions', { token: 'undefined' })).status, 401);
  assert.equal((await call('POST', '/api/reset')).status, 401);
  assert.equal((await call('GET', '/deck')).status, 503);
});

test('a reset clears everything, starts a new round and goes back to intro', async () => {
  await stage('vote');
  await vote(1, 1);
  await call('POST', '/api/poll', { body: { voter: voter(1), poll: 'agent', option: 'codex' } });
  await call('POST', '/api/ask', { body: { voter: voter(1), text: 'Why?' } });
  await call('POST', '/api/overlay', { body: { question: 1 }, token: 'secret' });
  assert.equal((await call('POST', '/api/reset', { token: 'nope' })).status, 401);
  const after = await call('POST', '/api/reset', { token: 'secret' });
  assert.deepEqual([after.data.total, after.data.round, after.data.polls.agent.total, after.data.stage], [0, 2, 0, 'intro']);
  assert.deepEqual((await call('GET', '/api/questions', { token: 'secret' })).data.questions, []);
  assert.equal((await call('GET', '/api/overlay')).data.question, null);
});

test('the deck needs the token as its password, the overlay copy needs the key', async () => {
  const closed = await call('GET', '/deck');
  assert.equal(closed.status, 401);
  assert.match(closed.headers.get('WWW-Authenticate'), /^Basic /);
  assert.equal((await call('GET', '/deck', { headers: { Authorization: 'Basic ' + btoa('me:wrong') } })).status, 401);
  assert.equal((await call('GET', '/deck?embed&key=nope')).status, 401);
  assert.equal((await call('GET', '/deck?embed')).status, 401);
  assert.match(await overlayKey('secret'), /^[0-9a-f]{32}$/);
  assert.notEqual(await overlayKey('secret'), await overlayKey('other'));
});

test('between talks the API refuses', async () => {
  env.DEMO_OPEN = 'false';
  assert.equal((await call('GET', '/api/results')).status, 503);
  assert.equal((await call('POST', '/api/vote', { body: { voter: voter(1), option: 1 } })).status, 503);
  assert.equal((await call('POST', '/api/reset', { token: 'secret' })).status, 503);
});

test('phones get the config without the slides, and nothing is indexed', async () => {
  const shared = await call('GET', '/api/config');
  assert.equal(shared.data.brand.name, 'Arakun');
  assert.equal(shared.data.deck, undefined);
  assert.equal(shared.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.equal((await call('GET', '/api/deck')).status, 404);
});

test('codes are drawn for the demo and for addresses in the config only', async () => {
  const own = await call('GET', '/qr.svg');
  assert.equal(own.type, 'image/svg+xml');
  assert.match(own.data, /^<svg /);
  assert.equal((await call('GET', '/qr.svg?url=' + encodeURIComponent('https://arakun.dev'))).status, 200);
  assert.equal((await call('GET', '/qr.svg?url=' + encodeURIComponent('https://evil.example'))).status, 400);
});

test('files are served, pages never leave as raw files', async () => {
  assert.equal((await call('GET', '/brand/mark.svg')).data, 'file');
  env.ASSETS = { fetch: async () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }) };
  assert.equal((await call('GET', '/closed')).status, 404);
  assert.equal((await call('GET', '/deck.html')).status, 404);
  assert.equal((await call('GET', '/api/nope')).status, 404);
});
