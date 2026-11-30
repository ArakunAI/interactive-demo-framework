import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ConfigError, configUrls, contrast, embedConfig, loadConfig, publicConfig } from '../src/config.js';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const minimal = () => ({ brand: { name: 'Acme' }, vote: { question: 'Tea or coffee?', options: [{ label: 'Tea' }, { label: 'Coffee' }] } });
const problems = raw => {
  try { loadConfig(raw); return []; } catch (error) {
    assert.ok(error instanceof ConfigError);
    return error.problems;
  }
};

test('the shipped config and every example load', () => {
  for (const file of ['demo.config.json', ...readdirSync('examples').filter(f => f.endsWith('.config.json')).map(f => 'examples/' + f)]) {
    assert.doesNotThrow(() => loadConfig(read(file)), file);
  }
});

test('a brand name and a vote are all a config needs', () => {
  const config = loadConfig(minimal());
  assert.equal(config.brand.colors.accent, '#ffb547');
  assert.equal(config.brand.fonts.sans, 'Geist');
  assert.deepEqual(config.polls, []);
  assert.deepEqual(config.reactions, []);
  assert.equal(config.questions.title, 'Ask a question');
  assert.equal(config.cta, null);
  assert.equal(config.analytics, null);
  assert.equal(config.limits.votersPerNetwork, 6);
  assert.deepEqual(config.deck.slides, []);
});

test('the presenter is named in the question box', () => {
  const config = loadConfig({ ...minimal(), event: { presenter: 'Sam' } });
  assert.equal(config.questions.title, 'Ask Sam something');
  assert.equal(loadConfig({ ...minimal(), questions: false }).questions, null);
});

test('a brand with its own fonts does not load the default ones', () => {
  const config = loadConfig({ ...minimal(), brand: { name: 'Acme', fonts: { sans: 'Georgia' } } });
  assert.equal(config.brand.fonts.stylesheet, '');
  assert.equal(config.brand.fonts.mono, 'Geist Mono');
});

test('every problem is reported at once, with its path', () => {
  const found = problems({ brand: { colors: { accent: 'orange' } }, vote: { options: [{ label: 'Only one' }] }, extra: true });
  for (const start of ['brand.colors.accent:', 'brand.name:', 'vote.question:', 'vote.options:', 'extra:']) {
    assert.ok(found.some(p => p.startsWith(start)), start + ' in ' + JSON.stringify(found));
  }
});

test('colors that cannot be read are refused', () => {
  const raw = minimal();
  raw.brand.colors = { background: '#ffffff', text: '#eeeeee' };
  assert.ok(problems(raw).some(p => p.startsWith('brand.colors.text:') && p.includes('contrast')));
  assert.ok(contrast('#0b0b0b', '#f2f2f2') > 15);
});

test('nine options at most, and ids are unique', () => {
  const raw = minimal();
  raw.vote.options = Array.from({ length: 10 }, (_, i) => ({ label: 'Option ' + i }));
  raw.reactions = [{ id: 'wow', label: 'Wow' }, { id: 'wow', label: 'Wow again' }];
  const found = problems(raw);
  assert.ok(found.some(p => p.startsWith('vote.options:')));
  assert.ok(found.some(p => p.startsWith('reactions:') && p.includes('twice')));
});

test('a personal PostHog key is refused: the config is public', () => {
  const raw = { ...minimal(), analytics: { posthog: { key: 'phx_secret' } } };
  assert.ok(problems(raw).some(p => p.startsWith('analytics.posthog.key:')));
});

test('a slide must be of a known type and point at a real poll', () => {
  const raw = { ...minimal(), deck: { slides: [{ type: 'video' }, { type: 'poll', poll: 'missing' }, { type: 'link' }] } };
  const found = problems(raw);
  assert.ok(found.some(p => p.startsWith('deck.slides[0].type:')));
  assert.ok(found.some(p => p.startsWith('deck.slides[1].poll:')));
  assert.ok(found.some(p => p.startsWith('deck.slides[2].url:')), 'a link slide needs an address when brand.url is not set');
});

test('slides get a name, a time and the brand address', () => {
  const raw = { ...minimal(), deck: { slides: [{ type: 'title', title: 'Hello *there*' }, { type: 'link' }] } };
  raw.brand.url = 'https://example.com';
  const { deck } = loadConfig(raw);
  assert.equal(deck.slides[0].name, 'Hello there');
  assert.equal(deck.slides[0].time, 15);
  assert.equal(deck.slides[1].url, 'https://example.com');
  assert.deepEqual(deck.footer, ['example.com', '']);
});

test('the audience page follows the slides', () => {
  const stages = raw => loadConfig(raw).deck.slides.map(s => s.stage);
  const deck = slides => ({ ...minimal(), brand: { name: 'Acme', url: 'https://example.com' }, polls: [{ id: 'p', question: 'Q?', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] }], deck: { slides } });
  assert.deepEqual(
    stages(deck([{ type: 'title', title: 'Hi' }, { type: 'vote' }, { type: 'winner' }, { type: 'title', title: 'More' }, { type: 'poll', poll: 'p' }, { type: 'link' }])),
    ['intro', 'vote', 'demo', 'demo', 'polls', 'thanks'],
  );
  assert.deepEqual(stages(deck([{ type: 'vote' }, { type: 'title', title: 'Bye', stage: 'thanks' }])), ['vote', 'thanks']);
  assert.ok(problems(deck([{ type: 'title', title: 'Hi', stage: 'lunch' }])).some(p => p.startsWith('deck.slides[0].stage:')));
});

test('the page has words for before, after and between talks', () => {
  const config = loadConfig({ ...minimal(), event: { presenter: 'Sam' }, thanks: { title: 'Try it tonight.' } });
  assert.equal(config.intro.title, 'Sam is presenting Acme.');
  assert.equal(config.thanks.title, 'Try it tonight.');
  assert.equal(config.closed.title, 'No demo at the moment');
});

test('the overlay copy of the deck has no script', () => {
  const config = loadConfig(read('demo.config.json'));
  assert.ok(!JSON.stringify(embedConfig(config)).includes('[pause]'));
  assert.equal(embedConfig(config).deck.slides.length, config.deck.slides.length);
});

test('phones never get the slides or their script', () => {
  const config = loadConfig(read('demo.config.json'));
  const shared = publicConfig(config);
  assert.equal(shared.deck, undefined);
  assert.equal(shared.limits, undefined);
  assert.ok(!JSON.stringify(shared).includes('[pause]'));
  assert.ok(configUrls(config).has('https://arakun.dev'));
});
