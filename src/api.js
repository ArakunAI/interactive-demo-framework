// Every address the demo answers. src/worker.js hands requests here with the room.
//
// Pages:
//   GET /                      the audience page (site/index.html)
//   GET /deck                  slides and presenter window. Basic auth: any name, the presenter token as password
//   GET /deck?embed&key=<key>  the slides alone, for the overlay
//   GET /overlay?key=<key>     the browser source for OBS (site/overlay.html)
// API:
//   GET  /api/config           the config, without the slides
//   GET  /api/results?since=<id>   votes, polls, the stage, and reactions newer than <id>
//   GET  /api/overlay          what the overlay shows now
//   GET  /api/feed?r=<id>&q=<id>   new reactions and questions, for the overlay
//   POST /api/vote {voter, option}      only while the stage is "vote"
//   POST /api/poll {voter, poll, option}
//   POST /api/react {voter, kind}
//   POST /api/ask {voter, text}
//   GET  /qr.svg[?url=<address in the config>]
// Presenter, with Authorization: Bearer <presenter token>:
//   GET /api/questions   POST /api/stage {stage}   POST /api/overlay {...}   POST /api/reset

import { configUrls, embedConfig, publicConfig } from './config.js';
import { qrSvg } from './qr.js';

const CORS = {
  // The deck also runs from a local file and as a shared artifact, so any origin may read.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
};
const MAX_BODY = 1024;
const VOTER = /^[a-zA-Z0-9-]{8,64}$/;
const AUDIENCE = ['vote', 'poll', 'react', 'ask'];

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS },
  });
}
const bad = (error, status = 400) => json({ error }, status);
const answer = result => (result.ok ? json(result.data) : bad(result.error, result.status));

async function digest(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Compare digests, so timing says nothing about the token.
async function sameToken(given, expected) {
  if (!given || !expected) return false;
  return (await digest(given)) === (await digest(expected));
}

/**
 * The overlay's key. It is made from the presenter token, so it needs no secret of its
 * own, and it opens only the slides: the token itself never goes in an address.
 * The presenter window computes the same value to show the overlay's address.
 */
export async function overlayKey(token) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(token), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('demo-overlay'));
  return [...new Uint8Array(mac)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const value = JSON.parse(text);
    return typeof value === 'object' && value !== null ? value : null;
  } catch (e) {
    return null;
  }
}

// "<" never appears in the output, so the JSON cannot close the script tag it sits in.
const inline = value => JSON.stringify(value).replace(/</g, '\\u003c');
const attr = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Writes the config into a page on its way out: the title and description (for the link
// preview in a chat) and the config itself, so the page is in the brand's colors from the
// first paint. `token` goes only into the deck, and only for someone who gave the password.
async function page(env, url, name, { config, title, token = '' }) {
  const asset = await env.ASSETS.fetch(new Request(new URL('/' + name, url.origin)));
  if (!asset.ok) return new Response('Not found.', { status: 404 });
  const { brand, vote } = config;
  const description = [vote.question, vote.lede].filter(Boolean).join(' ');
  const icon = brand.icon || brand.logo;
  const rewritten = new HTMLRewriter()
    .on('title', { element: el => { el.setInnerContent(title); } })
    .on('meta[name="description"]', { element: el => { el.setAttribute('content', description); } })
    .on('meta[name="theme-color"]', { element: el => { el.setAttribute('content', brand.colors.background); } })
    .on('meta[name="demo-origin"]', { element: el => { el.setAttribute('content', url.origin); } })
    .on('meta[name="demo-token"]', { element: el => { el.setAttribute('content', token); } })
    .on('link[rel="icon"]', { element: el => { if (icon) el.setAttribute('href', icon); else el.remove(); } })
    .on('script#demo-config', { element: el => { el.setInnerContent(inline(config), { html: true }); } })
    .on('head', {
      element: el => {
        el.append('<meta property="og:title" content="' + attr(title) + '"><meta property="og:description" content="' + attr(description) + '"><meta property="og:type" content="website">', { html: true });
      },
    })
    .transform(asset);
  return new Response(rewritten.body, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

async function deck(request, env, url, config) {
  const token = env.PRESENTER_TOKEN;
  if (!token) return new Response('The presenter token is not set. Run ./scripts/setup.sh.', { status: 503 });
  const title = [config.brand.name, config.event.name, config.event.date].filter(Boolean).join(' · ');
  // The overlay's copy: opened with the overlay key, it gets the slides and nothing else.
  if (url.searchParams.has('embed')) {
    if (!(await sameToken(url.searchParams.get('key'), await overlayKey(token)))) return new Response('Wrong key.', { status: 401 });
    return page(env, url, 'deck', { config: embedConfig(config), title });
  }
  // Basic auth: any user name, the password is the presenter token. The browser asks once
  // and sends it again for the presenter window.
  let allowed = false;
  const header = request.headers.get('Authorization') || '';
  if (/^Basic\s+/i.test(header)) {
    try {
      const decoded = atob(header.replace(/^Basic\s+/i, ''));
      allowed = await sameToken(decoded.slice(decoded.indexOf(':') + 1), token);
    } catch (e) { /* not base64: not allowed */ }
  }
  if (!allowed) {
    return new Response('Password needed.', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="Demo deck", charset="UTF-8"', 'Cache-Control': 'no-store' },
    });
  }
  // ?export is the copy scripts/artifact.sh saves to share: the script stays, the token does not.
  return page(env, url, 'deck', { config, title, token: url.searchParams.has('export') ? '' : token });
}

// A code for this demo's own address, or for an address the config names. Nothing else,
// so nobody can use the demo to make codes for their own links.
function qr(url, config) {
  const target = url.searchParams.get('url') || url.origin;
  if (target !== url.origin && !configUrls(config).has(target)) return bad('That address is not in demo.config.json.');
  return new Response(qrSvg(target), {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600', ...CORS },
  });
}

async function route(request, env, room, config) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const get = request.method === 'GET';
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  const isPage = get && ['/', '/deck', '/overlay'].includes(path);
  // Between talks every page says there is no demo and the API refuses. The room keeps its
  // state, so opening the demo again brings the talk back as it was.
  if (env.DEMO_OPEN === 'false') {
    if (isPage) return page(env, url, 'closed', { config: publicConfig(config), title: config.closed.title + ' · ' + config.brand.name });
    if (path.startsWith('/api/') || !get) return bad(config.closed.title + '.', 503);
  }

  const where = config.event.name ? ' at ' + config.event.name : '';
  if (isPage && path === '/') return page(env, url, 'index', { config: publicConfig(config), title: config.brand.name + where });
  if (isPage && path === '/deck') return deck(request, env, url, config);
  if (isPage) return page(env, url, 'overlay', { config: publicConfig(config), title: 'Overlay · ' + config.brand.name });
  if (get && path === '/qr.svg') return qr(url, config);

  if (!path.startsWith('/api/')) {
    // Files under site/ (the logo, the icon). The pages themselves only leave through `page`.
    const asset = get ? await env.ASSETS.fetch(request) : null;
    return asset && asset.ok && !(asset.headers.get('Content-Type') || '').includes('text/html') ? asset : new Response('Not found.', { status: 404 });
  }

  const action = path.slice('/api/'.length);
  const cursor = name => (url.searchParams.has(name) ? Math.max(0, Number(url.searchParams.get(name)) || 0) : -1);
  if (get && action === 'config') return json(publicConfig(config));
  if (get && action === 'results') return json(await room.results(cursor('since')));
  if (get && action === 'overlay') return json(await room.overlay());
  if (get && action === 'feed') return json(await room.feed(cursor('r'), cursor('q')));

  if (request.method === 'POST' && AUDIENCE.includes(action)) {
    const body = await readBody(request);
    if (!body || typeof body.voter !== 'string' || !VOTER.test(body.voter)) return bad('Send a voter id.');
    // Store a hash, not the address itself.
    const ipHash = await digest('demo:' + (request.headers.get('CF-Connecting-IP') || 'unknown'));
    return answer(await room.act(action, body.voter, body, ipHash));
  }

  const presenter = { 'GET questions': 1, 'POST stage': 1, 'POST overlay': 1, 'POST reset': 1 }[request.method + ' ' + action];
  if (!presenter) return bad('Not found.', 404);
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!(await sameToken(given, env.PRESENTER_TOKEN))) return bad('Wrong token.', 401);
  if (action === 'questions') return json({ questions: await room.questions() });
  if (action === 'reset') return json(await room.reset());
  const body = (await readBody(request)) || {};
  return answer(action === 'stage' ? await room.setStage(body.stage) : await room.setOverlay(body));
}

/** Answers one request. A talk lives a few hours, so nothing here belongs in a search engine. */
export async function handle(request, env, room, config) {
  const response = await route(request, env, room, config);
  const out = new Response(response.body, response);
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
}
