// The vote API. Static files in site/ are served by Cloudflare's assets;
// only /api/* reaches this code (see run_worker_first in wrangler.jsonc).

const CORS = {
  // The slides run from a local file, so any origin may read the results.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// A shared network (an office, a phone carrier) can hold several voters,
// but more than this from one address is someone pressing the button in a loop.
const MAX_VOTERS_PER_IP = 6;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS },
  });
}

async function results(env) {
  const [{ results: rows }, meta] = await env.DB.batch([
    env.DB.prepare('SELECT option, COUNT(*) AS votes FROM votes GROUP BY option'),
    env.DB.prepare("SELECT value FROM meta WHERE key = 'round'"),
  ]);
  const round = meta.results[0] ? meta.results[0].value : 1;
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const r of rows) counts[r.option] = r.votes;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const top = Math.max(...Object.values(counts));
  const leaders = Object.keys(counts).filter(k => total > 0 && counts[k] === top).map(Number);
  return { counts, total, leaders, round };
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function vote(request, env) {
  const body = await request.json().catch(() => null);
  const voter = body && typeof body.voter === 'string' ? body.voter : '';
  const option = body && Number(body.option);
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(voter) || ![1, 2, 3, 4].includes(option)) {
    return json({ error: 'Send a voter id and an option from 1 to 4.' }, 400);
  }

  // Store a hash, not the address itself.
  const ipHash = await sha256('demo-day:' + (request.headers.get('CF-Connecting-IP') || ''));
  const known = await env.DB.prepare('SELECT 1 FROM votes WHERE voter = ?').bind(voter).first();
  if (!known) {
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM votes WHERE ip_hash = ?').bind(ipHash).first();
    if (n >= MAX_VOTERS_PER_IP) return json({ error: 'Too many votes from this network.' }, 429);
  }

  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO votes (voter, option, ip_hash, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)
     ON CONFLICT (voter) DO UPDATE SET option = excluded.option, updated_at = excluded.updated_at`,
  ).bind(voter, option, ipHash, now).run();

  return json({ ...(await results(env)), changed: Boolean(known) });
}

// Same length check first, then compare every byte, so timing says nothing about the token.
function sameToken(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function reset(request, env) {
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!sameToken(given, env.RESET_TOKEN)) return json({ error: 'Wrong reset token.' }, 401);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM votes'),
    env.DB.prepare("UPDATE meta SET value = value + 1 WHERE key = 'round'"),
  ]);
  return json(await results(env));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (pathname === '/api/results' && request.method === 'GET') return json(await results(env));
    if (pathname === '/api/vote' && request.method === 'POST') return vote(request, env);
    if (pathname === '/api/reset' && request.method === 'POST') return reset(request, env);
    if (pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
