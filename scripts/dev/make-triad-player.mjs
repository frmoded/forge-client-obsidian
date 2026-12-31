#!/usr/bin/env node
// 2026-12-23-1243 - build the TRIAD AND CHORD PLAYER: four pages from ONE template (scripts/dev/templates/triads/triad-player.template.html) and one settings line each, as make-progression-gadget.mjs builds the progression wheels. An `html-embed` carries a path and a height but no
// settings, so each starting state is a file of its own. The Scales player's prelude, piano voice and scale view and the spelling block go in byte for byte (src/triad-player-1243.test.ts pins them), and the instrument pages' plucked voice into the two with an Instrument dropdown (src/triad-voices-1249.test.ts). Writes into the vault and every `--also` root.
//   node scripts/dev/make-triad-player.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { optional, playerBlocks, spellingTemplate, withGeneratedHeader } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';
import { writePage } from './retired-pages.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SCRIPT = 'scripts/dev/make-triad-player.mjs', TEMPLATE = 'scripts/dev/templates/triads/triad-player.template.html';
/** The four pages: the page's title, the label of its first dropdown, the pieces of the markup it has, and the settings its script reads. The captions are in <vault>/captions.json (the note draws them under the figure). */
export const TRIAD_PLAYER_PAGES = {
  'triads/resources/html/triad_from_a_scale.html': { title: 'A triad from a scale', tonic: 'Note', wrap: 508, has: ['scale', 'instrument', 'plays', 'neck'], cfg: { mode: 'triad', scale: 'major', degree: 0 } },                             // `building a triad`, the first block
  'triads/resources/html/triad_from_a_scale_by_degree.html': { title: 'Same key, a different start', tonic: 'Note', wrap: 620, has: ['scale', 'instrument', 'degree', 'plays', 'neck'], cfg: { mode: 'triad', scale: 'major', degree: 1 } },   // `building a triad`, the second block
  'triads/resources/html/triad_kinds.html': { title: 'The four kinds of triad', tonic: 'Note', wrap: 573, has: ['plays', 'kinds'], cfg: { mode: 'chord', kind: 'minor' } },                                                                    // `hearing triads`
  'chord_progressions/resources/html/chords_of_a_key.html': { title: 'The seven chords of a key', tonic: 'Key', has: ['scale', 'chords'], cfg: { mode: 'key', scale: 'major', lane: 'numerals' } },                                                  // `the three jobs of a chord`
};
export const TRIAD_PLAYER_FILES = Object.keys(TRIAD_PLAYER_PAGES);
/** 2026-12-28-1311: the first three are also tabs of the Triad widget (make-triad-page.mjs), which takes them from here as one page that reads its settings from the embed line. It carries what the three need and not what only the seven chords of a key use. */
export const TRIAD_MODES = { scale: 'triads/resources/html/triad_from_a_scale.html', degree: 'triads/resources/html/triad_from_a_scale_by_degree.html', kinds: 'triads/resources/html/triad_kinds.html' };
const TAKES_OUT = ['scale', 'instrument', 'degree', 'kinds', 'neck'];
/** Below `wrap` px the controls stand in two rows (they fit in one from 483, 595 and 548 px, measured in real Chrome; 25 px of room for another font), so the drawings keep the size they have at 360 px: the page is then no taller at 500 px than at 360, and one embed height fits every width. */
const wrapCss = (page) => (page.wrap ? `  @media (max-width: ${page.wrap - 1}px) { #name, #staff, #inst { max-width: 352px; } }` : '  /* the two dropdowns of this page stand in one row at every width */\n  @media (max-width: 240px) { #chords { gap: 2px !important; } }          /* 1323: seven chords fit a very narrow frame */');
/** 2026-12-24-1254 (CCQA: the page scrolled sideways in frames from 280 to 294 px): the four kind buttons take 295 px in one row and a 280 px frame has 272; from 303 px up they fit as they are. */
const kindsCss = (page) => (page.has.includes('kinds') ? '  /* 2026-12-24-1254: the four kinds stand in one row that takes 295 px; under 303 px that is more than the frame has, so they stand closer */\n  @media (max-width: 303px) { #kinds { gap: 4px; } #kinds button { padding: 4px 5px; } }\n' : '');
const PIECES = ['scale', 'instrument', 'degree', 'plays', 'kinds', 'chords', 'neck', 'key', 'line'];          // line: only the page of 1311; key: what only the seven chords of a key and the Node tests of the older pages use; those pages carry it all
/** The page's text. Pure apart from reading the template and the Scales player. */
export function buildTriadPlayer(vaultRoot, file) {
  const page = TRIAD_PLAYER_PAGES[file]; if (!page) throw new Error(`${file} is not a triad player page`);
  return build(vaultRoot, file, { ...page, has: [...page.has, 'key'], css: kindsCss(page) + wrapCss(page), config: `  var CFG = ${JSON.stringify(page.cfg)};` });
}
/** The three as one page, for the Triad widget. */
export function buildTriadSettings(vaultRoot) {
  const wrap = (mode) => `  @media (max-width: ${TRIAD_PLAYER_PAGES[TRIAD_MODES[mode]].wrap - 1}px) { ${['#name', '#staff', '#inst'].map((id) => `[data-mode="${mode}"] ${id}`).join(', ')} { max-width: 352px; } }`;
  const modes = Object.entries(TRIAD_MODES).map(([mode, file]) => { const p = TRIAD_PLAYER_PAGES[file]; return `      ${mode}: { title: ${JSON.stringify(p.title)}, out: ${JSON.stringify(TAKES_OUT.filter((x) => !p.has.includes(x)))}, cfg: ${JSON.stringify(p.cfg)} }`; }).join(',\n');
  return build(vaultRoot, 'the three triad tabs', { title: 'Triads', tonic: 'Note', has: ['scale', 'instrument', 'degree', 'plays', 'kinds', 'neck', 'line'], css: kindsCss({ has: ['kinds'] }) + Object.keys(TRIAD_MODES).map(wrap).join('\n'),
    config: fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/triads/triad-page-line.js'), 'utf8').replace(/\n$/, '').replace('@@MODES@@', () => modes) });
}
function build(vaultRoot, file, page) {
  const { block, prelude } = playerBlocks(fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8'));
  const plucked = () => playerBlocks(fs.readFileSync(path.join(vaultRoot, 'music_instruments/resources/html/instruments.html'), 'utf8')).block('plucked voice');   // 2026-12-23-1249: only a page with the Instrument dropdown has it. 2026-12-29-1320: from the Instruments widget (the guitar page is retired; the block is the same, byte for byte)
  let t = fs.readFileSync(path.join(ROOT, TEMPLATE), 'utf8');
  for (const p of PIECES) t = optional(t, p, page.has.includes(p)); t = optional(t, 'noneck', !page.has.includes('neck'));          // 2026-12-29-1323b: a page without a neck keeps the lines it had
  const out = t
    .replace('@@TITLE@@', () => page.title).replace('@@WRAP_CSS@@', () => page.css).replace('@@TONIC_LABEL@@', () => page.tonic)
    .replace('@@CONFIG@@', () => page.config)
    .replace('@@PRELUDE@@', () => prelude())
    .replace('@@SPELLING@@', () => spellingTemplate())
    .replace('@@PIANO_VOICE@@', () => block('piano voice'))
    .replace('@@PLUCKED_VOICE@@', () => plucked())
    .replace('@@SCALE_VIEW@@', () => block('scale view'))
    .replace('@@WHEEL_LINK@@', () => fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/wheel-link.js'), 'utf8').replace(/\n$/, ''));                          // 2026-12-25-1298: only the page with the seven chords has it
  if (/@@\w+@@/.test(out)) throw new Error(`${file}: a placeholder is left`);
  return withGeneratedHeader(out.includes('<!-- back BEGIN -->') ? optional(out, 'back', true) : out, SCRIPT, TEMPLATE);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), also = take('--also').map(expand);
  for (const file of TRIAD_PLAYER_FILES) {
    const text = buildTriadPlayer(vault, file);
    for (const root of [vault, ...also]) console.log(`wrote ${writePage(root, file, text)} (${Buffer.byteLength(text)} bytes)`);
  }
}
