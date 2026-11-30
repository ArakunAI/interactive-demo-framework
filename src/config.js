// Reads demo.config.json: fills in the defaults and says, in one go, everything that is
// wrong with it. The Worker, the tests and scripts/check.sh all load the config through
// here, so a mistake fails the check and the deploy, never a talk.
// docs/config.md describes every field. Change one, change the other.

// "logo" draws the brand's own logo as the reaction (Arakun's raccoon, in the first talk).
export const ICONS = ['heart', 'thumb', 'spark', 'arrow', 'bolt', 'smile', 'logo'];
// What the audience page shows. The presenter window sets it, by hand or by following the slides.
export const STAGES = ['intro', 'vote', 'demo', 'polls', 'thanks'];
export const SLIDE_TYPES = ['title', 'number', 'grid', 'cards', 'flow', 'vote', 'winner', 'poll', 'link', 'html'];

// The winner is picked by hand with the keys 1 to 9, so nine options is the most a vote can have.
const MAX_OPTIONS = 9;

const DEFAULT_COLORS = { background: '#0b0b0b', text: '#f2f2f2', accent: '#ffb547', onAccent: '#151515' };
const DEFAULT_FONTS = {
  sans: 'Geist',
  mono: 'Geist Mono',
  stylesheet: 'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap',
};

export class ConfigError extends Error {
  constructor(problems) {
    super('demo.config.json has ' + problems.length + (problems.length === 1 ? ' problem' : ' problems') + ':\n' +
      problems.map(p => '  - ' + p).join('\n'));
    this.name = 'ConfigError';
    this.problems = problems;
  }
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isUrl = v => typeof v === 'string' && /^https?:\/\/[^\s"'<>]+$/.test(v);
// A link to a file: a full URL, or a path under site/ such as /brand/mark.svg.
const isRef = v => isUrl(v) || (typeof v === 'string' && /^\/[^\s"'<>]*$/.test(v));

function luminance(hex) {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, c => c + c) : hex;
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colors, from 1 to 21. */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Returns the config with every default filled in, or throws a ConfigError that lists
 * every problem.
 */
export function loadConfig(raw) {
  const problems = [];
  const bad = (path, message) => { problems.push(path + ': ' + message); };

  // One reader per kind of value. Each reports a problem and returns a safe value, so the
  // rest of the file is still checked.
  const text = (value, path, { max = 200, required = false, fallback = '' } = {}) => {
    if (value === undefined || value === null || value === '') {
      if (required) bad(path, 'is missing');
      return fallback;
    }
    if (typeof value !== 'string') { bad(path, 'must be text'); return fallback; }
    if (value.length > max) bad(path, 'is ' + value.length + ' characters, the most is ' + max);
    return value;
  };
  const id = (value, path) => {
    if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]{0,23}$/.test(value)) {
      bad(path, 'must be a short id: lower-case letters, digits and dashes, 24 characters at most');
      return '';
    }
    return value;
  };
  const list = (value, path, { min = 0, max }) => {
    if (value === undefined && min === 0) return [];
    if (!Array.isArray(value)) { bad(path, 'must be a list'); return []; }
    if (value.length < min || value.length > max) bad(path, 'needs ' + min + ' to ' + max + ' items, it has ' + value.length);
    return value.filter((item, i) => isObject(item) || (bad(path + '[' + i + ']', 'must be an object'), false));
  };
  const unique = (items, path) => {
    const seen = new Set();
    for (const item of items) {
      if (item.id && seen.has(item.id)) bad(path, 'has the id "' + item.id + '" twice');
      seen.add(item.id);
    }
  };
  const section = (value, path) => {
    if (value === undefined) return {};
    if (!isObject(value)) { bad(path, 'must be an object'); return {}; }
    return value;
  };

  if (!isObject(raw)) throw new ConfigError(['the file must hold one JSON object']);

  // Brand.
  const b = section(raw.brand, 'brand');
  const rawColors = section(b.colors, 'brand.colors');
  const colors = {};
  for (const key of Object.keys(DEFAULT_COLORS)) {
    const value = rawColors[key] ?? DEFAULT_COLORS[key];
    if (typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) colors[key] = value.toLowerCase();
    else { bad('brand.colors.' + key, 'must be a hex color such as #ffb547'); colors[key] = DEFAULT_COLORS[key]; }
  }
  for (const key of Object.keys(rawColors)) {
    if (!(key in DEFAULT_COLORS)) bad('brand.colors.' + key, 'is not a color the pages use. They take background, text, accent and onAccent, and mix the grays from those');
  }
  // People read these pages on a phone in a bright room, and on a compressed video stream.
  const pairs = [['text', 'background', 4.5], ['accent', 'background', 3], ['onAccent', 'accent', 4.5]];
  for (const [fg, bg, min] of pairs) {
    const ratio = contrast(colors[fg], colors[bg]);
    if (ratio < min) bad('brand.colors.' + fg, 'is hard to read on ' + bg + ': contrast ' + ratio.toFixed(1) + ', needs ' + min + ' or more');
  }

  const rawFonts = section(b.fonts, 'brand.fonts');
  const fonts = {};
  for (const key of ['sans', 'mono']) {
    const value = rawFonts[key] ?? DEFAULT_FONTS[key];
    if (typeof value === 'string' && /^[\w .-]{1,60}$/.test(value)) fonts[key] = value;
    else { bad('brand.fonts.' + key, 'must be one font family name, such as "Inter"'); fonts[key] = DEFAULT_FONTS[key]; }
  }
  // A brand with its own fonts and no stylesheet uses fonts the phone already has.
  fonts.stylesheet = rawFonts.stylesheet ?? (rawFonts.sans || rawFonts.mono ? '' : DEFAULT_FONTS.stylesheet);
  if (fonts.stylesheet && !isUrl(fonts.stylesheet)) { bad('brand.fonts.stylesheet', 'must be an https address'); fonts.stylesheet = ''; }

  const ref = (value, path) => {
    if (value === undefined || value === '') return '';
    if (!isRef(value)) { bad(path, 'must be an address (https://...) or a path under site/ (/brand/logo.svg)'); return ''; }
    return value;
  };
  const brand = {
    name: text(b.name, 'brand.name', { max: 40, required: true, fallback: 'Demo' }),
    url: b.url === undefined ? '' : (isUrl(b.url) ? b.url : (bad('brand.url', 'must be an address that starts with https://'), '')),
    logo: ref(b.logo, 'brand.logo'),
    icon: ref(b.icon, 'brand.icon'),
    colors,
    fonts,
  };

  // Event.
  const e = section(raw.event, 'event');
  const event = {
    name: text(e.name, 'event.name', { max: 80 }),
    date: text(e.date, 'event.date', { max: 40 }),
    presenter: text(e.presenter, 'event.presenter', { max: 40 }),
  };

  // What the page says before the vote, at the end, and between talks.
  const who = event.presenter;
  const words = (key, defaults) => {
    const part = section(raw[key], key);
    return Object.fromEntries(Object.entries(defaults).map(([field, fallback]) => [field, text(part[field], key + '.' + field, { max: 200, fallback })]));
  };
  const intro = words('intro', {
    title: (who || 'Someone') + ' is presenting ' + brand.name + '.',
    lede: 'Keep this page open: the vote opens in a minute.',
  });
  const thanks = words('thanks', { eyebrow: 'Thanks for watching', title: 'That’s it. Thank you.', lede: '' });
  const closed = words('closed', {
    title: 'No demo at the moment',
    lede: 'Come back during the next talk' + (brand.url ? ', or see ' + brand.url.replace(/^https?:\/\/|\/$/g, '') + '.' : '.'),
  });

  // The vote.
  const v = section(raw.vote, 'vote');
  if (raw.vote === undefined) bad('vote', 'is missing');
  const vote = {
    question: text(v.question, 'vote.question', { max: 140, required: true }),
    lede: text(v.lede, 'vote.lede', { max: 200 }),
    thanks: text(v.thanks, 'vote.thanks', { max: 140 }),
    closed: text(v.closed, 'vote.closed', { max: 200, fallback: 'Watch the demo. React while you watch.' }),
    options: list(v.options, 'vote.options', { min: 2, max: MAX_OPTIONS }).map((o, i) => ({
      label: text(o.label, 'vote.options[' + i + '].label', { max: 80, required: true }),
      answer: text(o.answer, 'vote.options[' + i + '].answer', { max: 140 }),
    })),
  };

  // Polls.
  const polls = list(raw.polls, 'polls', { max: 5 }).map((p, i) => {
    const path = 'polls[' + i + ']';
    const options = list(p.options, path + '.options', { min: 2, max: 8 }).map((o, j) => ({
      id: id(o.id, path + '.options[' + j + '].id'),
      label: text(o.label, path + '.options[' + j + '].label', { max: 40, required: true }),
    }));
    unique(options, path + '.options');
    return {
      id: id(p.id, path + '.id'),
      question: text(p.question, path + '.question', { max: 140, required: true }),
      hint: text(p.hint, path + '.hint', { max: 200 }),
      options,
    };
  });
  unique(polls, 'polls');

  // Reactions.
  const reactions = list(raw.reactions, 'reactions', { max: 4 }).map((r, i) => {
    const path = 'reactions[' + i + ']';
    if (r.icon !== undefined && !ICONS.includes(r.icon)) bad(path + '.icon', 'must be one of: ' + ICONS.join(', '));
    if (r.icon === 'logo' && !brand.logo) bad(path + '.icon', 'is "logo", and brand.logo is not set');
    return {
      id: id(r.id, path + '.id'),
      label: text(r.label, path + '.label', { max: 24, required: true }),
      icon: ICONS.includes(r.icon) ? r.icon : '',
    };
  });
  unique(reactions, 'reactions');

  // Questions for the presenter. `false` turns them off.
  let questions = null;
  if (raw.questions !== false) {
    const q = section(raw.questions, 'questions');
    questions = {
      title: text(q.title, 'questions.title', { max: 80, fallback: who ? 'Ask ' + who + ' something' : 'Ask a question' }),
      hint: text(q.hint, 'questions.hint', { max: 200, fallback: who ? who + ' sees it during the demo.' : 'The presenter sees it during the demo.' }),
      placeholder: text(q.placeholder, 'questions.placeholder', { max: 80 }),
      sent: text(q.sent, 'questions.sent', { max: 80, fallback: who ? 'Sent. ' + who + ' sees it now.' : 'Sent.' }),
    };
  }

  // What to do next, at the bottom of the page.
  let cta = null;
  if (raw.cta !== undefined && raw.cta !== false) {
    const c = section(raw.cta, 'cta');
    cta = {
      text: text(c.text, 'cta.text', { max: 140 }),
      command: text(c.command, 'cta.command', { max: 200 }),
      links: list(c.links, 'cta.links', { max: 4 }).map((l, i) => ({
        label: text(l.label, 'cta.links[' + i + '].label', { max: 40, required: true }),
        url: isUrl(l.url) ? l.url : (bad('cta.links[' + i + '].url', 'must be an address that starts with https://'), ''),
      })),
    };
  }

  // Analytics. Left out, the page sends nothing anywhere.
  let analytics = null;
  const ph = section(section(raw.analytics, 'analytics').posthog, 'analytics.posthog');
  if (ph.key !== undefined) {
    if (typeof ph.key !== 'string' || !/^phc_[A-Za-z0-9]+$/.test(ph.key)) {
      bad('analytics.posthog.key', 'must be the project token that starts with phc_. Never a personal key (phx_): this file is public');
    }
    const host = ph.host ?? 'https://us.i.posthog.com';
    if (!isUrl(host)) bad('analytics.posthog.host', 'must be an address that starts with https://');
    // Only scripts/results.sh reads the project id, to ask PostHog for the counts.
    if (ph.projectId !== undefined && !Number.isInteger(ph.projectId)) bad('analytics.posthog.projectId', 'must be the number in your PostHog project address');
    analytics = { posthog: { key: String(ph.key), host: String(host).replace(/\/+$/, ''), projectId: ph.projectId ?? null } };
  }

  // Limits.
  const l = section(raw.limits, 'limits');
  const votersPerNetwork = l.votersPerNetwork ?? 6;
  if (!Number.isInteger(votersPerNetwork) || votersPerNetwork < 1 || votersPerNetwork > 10000) {
    bad('limits.votersPerNetwork', 'must be a whole number from 1 to 10000');
  }

  // The deck.
  const d = section(raw.deck, 'deck');
  const footer = d.footer === undefined
    ? [brand.url.replace(/^https?:\/\/|\/$/g, ''), [event.name, event.date].filter(Boolean).join(' · ')]
    : (Array.isArray(d.footer) && d.footer.length <= 2 && d.footer.every(f => typeof f === 'string')
      ? [d.footer[0] || '', d.footer[1] || '']
      : (bad('deck.footer', 'must be a list of one or two texts: left and right'), ['', '']));
  const slides = list(d.slides, 'deck.slides', { max: 80 }).map((s, i) => slide(s, 'deck.slides[' + i + ']'));
  // The audience page follows the slides. A slide says its stage, or its type does (the vote
  // slide opens the vote, the winner slide closes it); any other slide keeps the stage before it.
  const byType = { vote: 'vote', winner: 'demo', poll: 'polls', link: 'thanks' };
  slides.reduce((before, s) => (s.stage = s.stage || byType[s.type] || before), 'intro');

  function slide(s, path) {
    if (!SLIDE_TYPES.includes(s.type)) {
      bad(path + '.type', 'must be one of: ' + SLIDE_TYPES.join(', '));
      return { type: 'title', name: '', time: 0, notes: '', title: '' };
    }
    const t = (key, options) => text(s[key], path + '.' + key, { max: 400, ...options });
    const out = { type: s.type, eyebrow: t('eyebrow', { max: 120 }), notes: t('notes', { max: 4000 }) };
    const time = s.time ?? 15;
    if (typeof time !== 'number' || time < 0 || time > 3600) bad(path + '.time', 'must be a number of seconds');
    out.time = Number(time) || 0;
    if (s.stage !== undefined && !STAGES.includes(s.stage)) bad(path + '.stage', 'must be one of: ' + STAGES.join(', '));
    out.stage = STAGES.includes(s.stage) ? s.stage : '';
    if (s.image !== undefined) {
      const im = section(s.image, path + '.image');
      out.image = { src: ref(im.src, path + '.image.src'), alt: text(im.alt, path + '.image.alt', { max: 300 }) };
      if (!out.image.src) bad(path + '.image.src', 'is missing');
    }
    const cells = (key, max, fields) => list(s[key], path + '.' + key, { min: 1, max }).map((c, j) =>
      Object.fromEntries(fields.map(([f, required]) => [f, f === 'hot' ? c[f] === true
        : text(typeof c[f] === 'number' ? String(c[f]) : c[f], path + '.' + key + '[' + j + '].' + f, { max: 200, required })])));

    switch (s.type) {
      case 'title':
        Object.assign(out, { title: t('title', { required: true }), sub: t('sub'), logo: s.logo === true });
        break;
      case 'number':
        if (typeof s.value !== 'number' && typeof s.value !== 'string') bad(path + '.value', 'must be a number (it counts up) or a short text');
        Object.assign(out, { value: s.value ?? '', prefix: t('prefix', { max: 20 }), suffix: t('suffix', { max: 40 }),
          label: t('label'), sub: t('sub'), accent: s.accent === true });
        break;
      case 'grid':
        Object.assign(out, { title: t('title'), cells: cells('cells', 9, [['value', true], ['label', true]]) });
        break;
      case 'cards':
        Object.assign(out, { title: t('title'), sub: t('sub'), cards: cells('cards', 4, [['kicker', false], ['title', true], ['text', false]]) });
        break;
      case 'flow':
        Object.assign(out, { title: t('title'), sub: t('sub'), note: t('note'),
          nodes: cells('nodes', 4, [['eyebrow', false], ['title', true], ['text', false], ['hot', false]]) });
        break;
      case 'vote':
        Object.assign(out, { title: t('title') });
        break;
      case 'winner':
        Object.assign(out, { title: t('title', { fallback: 'You picked' }), line: t('line', { fallback: 'That’s what you just saw.' }),
          tie: t('tie', { fallback: 'A tie. You saw both.' }), waiting: t('waiting', { fallback: 'Waiting for votes.' }) });
        break;
      case 'poll':
        if (!polls.some(p => p.id === s.poll)) bad(path + '.poll', 'must be the id of a poll in "polls"' + (polls.length ? ': ' + polls.map(p => p.id).join(', ') : ', and there are none'));
        Object.assign(out, { poll: String(s.poll ?? ''), title: t('title'), sub: t('sub') });
        break;
      case 'link': {
        const url = s.url ?? brand.url;
        if (!isUrl(url)) bad(path + '.url', 'must be an address that starts with https://. Set it here, or set brand.url');
        Object.assign(out, { url: String(url || ''), sub: t('sub'), qr: s.qr !== false });
        break;
      }
      case 'html':
        Object.assign(out, { html: text(s.html, path + '.html', { max: 20000, required: true }) });
        break;
    }
    out.name = text(s.name, path + '.name', { max: 60, fallback: String(out.title || out.label || out.value || s.type).replace(/[*`]/g, '').slice(0, 60) });
    return out;
  }

  const known = ['$schema', 'brand', 'event', 'intro', 'vote', 'polls', 'reactions', 'questions', 'thanks', 'closed', 'cta', 'analytics', 'limits', 'deck'];
  for (const key of Object.keys(raw)) if (!known.includes(key)) bad(key, 'is not a field this framework reads');

  if (problems.length) throw new ConfigError(problems);
  return { brand, event, intro, vote, polls, reactions, questions, thanks, closed, cta, analytics, limits: { votersPerNetwork }, deck: { footer, slides } };
}

/** What a phone gets: everything but the slides and their script. */
export function publicConfig(config) {
  const { deck, limits, ...rest } = config;
  return rest;
}

/** What the OBS overlay's copy of the deck gets: the slides without the script. */
export function embedConfig(config) {
  return { ...config, deck: { ...config.deck, slides: config.deck.slides.map(s => ({ ...s, notes: '' })) } };
}

/** Every address the config names. /qr.svg draws a code for these and for nothing else. */
export function configUrls(config) {
  const urls = new Set();
  if (config.brand.url) urls.add(config.brand.url);
  for (const l of config.cta?.links ?? []) urls.add(l.url);
  for (const s of config.deck.slides) if (s.type === 'link') urls.add(s.url);
  return urls;
}
