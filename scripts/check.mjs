// Reads each config file the way the Worker does and says what is wrong with it.
//   node scripts/check.mjs                         checks demo.config.json
//   node scripts/check.mjs examples/acme.config.json
import { existsSync, readFileSync } from 'node:fs';
import { loadConfig } from '../src/config.js';

const files = process.argv.slice(2).filter(f => !f.includes('*'));
if (!files.length) files.push('demo.config.json');
let failed = false;

for (const file of files) {
  try {
    const config = loadConfig(JSON.parse(readFileSync(file, 'utf8')));
    // A path such as /brand/logo.svg must be a file under site/, or the page shows a broken image.
    const paths = [config.brand.logo, config.brand.icon, ...config.deck.slides.map(s => s.image?.src)]
      .filter(p => p && p.startsWith('/') && !existsSync('site' + p));
    if (paths.length) throw new Error(file + ' names files that are not in site/: ' + paths.join(', '));
    const seconds = config.deck.slides.reduce((sum, s) => sum + s.time, 0);
    console.log('ok  ' + file + ': ' + config.vote.options.length + ' options, ' + config.polls.length + ' polls, ' +
      config.reactions.length + ' reactions, ' + config.deck.slides.length + ' slides' +
      (seconds ? ' planned at ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : ''));
  } catch (error) {
    failed = true;
    console.error(error.name === 'SyntaxError' ? file + ' is not valid JSON: ' + error.message : error.message.replace('demo.config.json', file));
  }
}
process.exit(failed ? 1 : 0);
