#!/usr/bin/env node
// 2026-12-30-1331 - THE DARK LOOK OF THE 13 PAGES THAT HAD NONE. One block for all of them (SHARED) and a few lines for each page (OWN), put at the end of the page's <style>. Only `@media (prefers-color-scheme: dark)`, the way the other 24 pages do it:
// the website follows the system, the plugin rewrites the words to Obsidian's own theme (themedWidgetHtml, src/widget-iframe-core.ts). Not one rule of the light look is touched. The lit keys keep their yellow and their green in the dark; a lit BUTTON takes the dark yellow of the other pages.
//   node scripts/dev/dark-style-1331.mjs [--vault ~/projects/music-theory]        a page that has the block is written again with today's block; prints how many pages changed
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isMain } from './is-main.mjs';

export const MARK = '  /* 2026-12-30-1331: the dark look */\n';
const SHARED = ['color-scheme: dark; --paper: #1E1E1E; --ink: #DCDCDC; --muted: #ABABAB; --axis: #8F8F8F; --accent: #FF6B6F;', 'select, button { background: #2C2C2C; }'];
const KEYS = '.key.white rect { fill: #D6D6D6; stroke: #6E6E6E; } .key.black rect { fill: #111111; stroke: #6E6E6E; } .key.white text { fill: #1E1E1E; } .key.black text { fill: #DCDCDC; }';
const lit = (...names) => `${names.map((n) => `.key.${n} rect`).join(', ')} { fill: #F8C54B; stroke: #111111; } ${names.map((n) => `.key.black.${n} rect`).join(', ')} { stroke: #DCDCDC; } ${names.map((n) => `.key.black.${n} text`).join(', ')} { fill: #1E1E1E; }`;
const PRESSED = 'button[aria-pressed="true"] { background: #75560A; }';
const SERIES = '--grid: #3A3A3A; --left: #DCDCDC; --right-text: #D3B696; --derived: #8A9BB3;';
const NECK = ['.pt .disc { fill: #2C2C2C; } .pt.held .disc { fill: #F8C54B; } .pt.held text { fill: #1E1E1E; }', '[fill="#666666"] { fill: var(--axis); } [stroke="#666666"] { stroke: var(--axis); } [fill="#555555"] { fill: var(--muted); } [stroke="#2B2B2B"] { stroke: var(--ink); } [fill="#F2F2EC"] { fill: #3A3A3A; } [stroke="#A69B91"] { stroke: #8A8178; }'];
const STAFF = '.staffline, .ledger { stroke: #6B655D; } [fill="#2B2B2B"] { fill: var(--ink); }';
const MARKS = '.key.right rect { fill: #BFE3CD; stroke: #2E8B57; } .key.black.right rect { fill: #27774A; stroke: #7BC47F; } .key.wrong rect { fill: #F6C9CB; stroke: #D72027; } .key.black.wrong rect { fill: #8B1C20; stroke: #FF6B6F; } .key.white text.mark { fill: #1E1E1E; }';
const CHIPS = '.chip { border-color: #4A4A4A; } .chip.h { background: #2A3442; border-color: #4A5D78; } .chip.w { background: #2C2C2C; } .chip.t { background: #4A332A; border-color: #7A5646; } .letter { background: #2C2C2C; border-color: #4A4A4A; } .letter.sounding { background: #7FC79F; color: #1E1E1E; }';
const SCALE = [KEYS, lit('lit'), '.key.lit.white rect { stroke: #111111; } .key.lit.black rect { fill: #B07F00; } .key.sounding rect { fill: #7FC79F; } .key.black.sounding text { fill: #1E1E1E; }', CHIPS, `${STAFF} .head { fill: var(--paper); } .head.sounding { fill: #3F8F62; }`];
const EAR = ['--right: #7BC47F; --wrong: #FF6B6F;', `.switch ${PRESSED}`, KEYS, lit('first'), MARKS, '.key.black.inactive rect { fill: #4A4A4A; stroke: #5E5E5E; }'];
const BUILD = ['--chip: #2C2C2C; --wrong: #FF6B6F;', PRESSED, ...SCALE, '.key.wrong rect { fill: #F6C9CB; stroke: #D72027; } .key.black.wrong rect { fill: #8B1C20; stroke: #FF6B6F; } .slot { border-color: #5E5E5E; } .slot.done { background: #2C2C2C; border-color: var(--axis); }'];

/** page -> its own lines; the first one is added to `:root` when it starts with `--`. */
export const OWN = {
  'music_instruments/resources/html/instruments.html': [SERIES, KEYS, lit('held'), '.key.white.held rect, .key.black.held rect { fill: #F8C54B; }', ...NECK, '.pt.twin .disc { fill: #F8C54B; } .pt.twin:not(:focus) text { opacity: 0.9; }'],
  'music_instruments/resources/html/lute_fretboard.html': [SERIES, ...NECK],
  'music_instruments/resources/html/monochord.html': [SERIES, '[fill="#666666"] { fill: var(--axis); } [stroke="#2B2B2B"] { stroke: var(--ink); } [fill="#2B2B2B"] { fill: var(--ink); } [fill="#7A644E"] { fill: var(--right-text); } [fill="#D72027"] { fill: var(--accent); } [stroke="#D72027"] { stroke: var(--accent); }'],
  'music_instruments/resources/html/rhythm_box.html': [`${SERIES} --zero: #8A8178;`,
    '#timeSig, .mini-btn, .rhythm-tools select { background: #2C2C2C; } .step { background: #2C2C2C; border-color: #4A4A4A; } .step.on { background: var(--right); border-color: var(--right-text); } .step[data-channel="kick"].on { background: var(--muted); border-color: var(--ink); } .step[data-channel="hihat"].on { background: var(--derived); border-color: #B7C4D6; } .step.on.accent { box-shadow: inset 0 0 0 2px #1E1E1E, inset 0 0 0 4px var(--ink); }',
    '.banks button.active, .channel-label .row-pick[aria-pressed="true"], #bReload, .confirm-bar, .view-switch button[aria-pressed="true"], .ring-legend .ring-pick[aria-pressed="true"] { background: #75560A; } button.play.playing, .mini-btn.on.mute, .mini-btn.on.solo { color: #1E1E1E; } .host-msg.error { color: #FF6B6F; }',
    'svg.circle-svg .dot.rest { fill: #2C2C2C; } svg.circle-svg .dot.hit.ch-hihat { stroke: #B7C4D6; } svg.circle-svg .playhead { stroke: #FF6B6F; }'],
  'music_instruments/resources/html/tune_shifter.html': ['--tune: #EAD08A;', PRESSED, KEYS, '.key.white.tunenote rect { fill: var(--tune); } .key.black.tunenote text { fill: #1E1E1E; }', lit('startkey'), '.key.white.startkey rect, .key.black.startkey rect { fill: #F8C54B; } .key.white.startkey rect { stroke: #111111; }', `${STAFF} .barline { stroke: #8A8178; }`],
  'music_instruments/resources/html/interval_widget.html': [`${SERIES} --good: #7BC47F;`, '.tab[aria-selected="true"] { background: var(--ink); } button[aria-pressed="true"] { background: var(--grid); } .two #mode { background: #2C2C2C; }', KEYS, '.key.white.span rect { fill: #EAD9A0; } .key.black.span rect { fill: #5A4A1E; }', lit('root', 'tune'),
    '.key.up rect { fill: var(--right); stroke: #111111; } .key.down rect { fill: var(--derived); stroke: #111111; } .key.broken rect { fill: var(--accent); stroke: #111111; } .key.black.up rect, .key.black.down rect, .key.black.broken rect { stroke: #DCDCDC; } .key.up text, .key.down text, .key.broken text, .key.black.up text, .key.black.down text, .key.black.broken text { fill: #1E1E1E; }',
    '.two .key.white.between rect { fill: #EAD9A0; } .two .key.black.between rect { fill: #5A4A1E; } .two .key.held rect { stroke: #111111; } .two .key.black.held rect { stroke: #DCDCDC; } .two .key.black.held text { fill: #1E1E1E; } .sw[style*="#F4E6BE"] { background: #EAD9A0 !important; }',
    '.names button.right-answer { background: #28503A; } .names button.wrong-answer { background: #5A2A2E; } .names button.right-answer .nm, .names button.wrong-answer .nm { color: var(--ink); } .done { color: #1E1E1E; } .chip .letter { background: #2C2C2C; border-color: #4A4A4A; } .chip.h .letter { background: #2A3442; border-color: #4A5D78; }'],
  ...Object.fromEntries(['both_at_once', 'one_after_the_other', 'triads'].map((n) => [`music_instruments/resources/html/interval_ear_${n}.html`, EAR])),
  'scales/resources/html/scale_ear_name_the_scale.html': ['--right: #7BC47F; --wrong: #FF6B6F;', `.switch ${PRESSED}`, '#answers button.wrong { background: #5A2A2E; } #answers button.right { background: #28503A; }', KEYS, lit('tonic'), MARKS],
  'scales/resources/html/scale_build_chosen.html': BUILD,
  'scales/resources/html/scale_build_one.html': BUILD,
  'scales/resources/html/scale_build.html': BUILD,          // 1357: the two above in one
  'scales/resources/html/scale_player.html': ['--chip: #2C2C2C;', PRESSED, ...SCALE],
};
const TAIL = '  }\n', KNOWN = /  \/\* 2026-12-30-1331: the dark look \*\/\n  @media \(prefers-color-scheme: dark\) \{\n(?:    .*\n)+  \}\n/;
export function darkBlock(page) {
  const own = OWN[page], names = own[0].startsWith('--') ? own[0] : '', lines = names ? own.slice(1) : own;
  return `${MARK}  @media (prefers-color-scheme: dark) {\n${[`:root { ${SHARED[0]}${names ? ` ${names}` : ''} }`, SHARED[1], ...lines].map((l) => `    ${l}\n`).join('')}${TAIL}`;
}
/** The page with the block as the last thing of its <style>. */
export function withDark(html, page) {
  if (!OWN[page]) return html;
  const end = html.indexOf('</style>'); if (end < 0 || html.slice(end).replace(/<style data-ear [^]*?<\/style>/, '').indexOf('</style>', 1) >= 0) throw new Error(`${page}: one <style> is expected`);
  const bare = html.slice(0, end).replace(KNOWN, '') + html.slice(end), at = bare.indexOf('</style>');          // 1347: the first <style> only; the look of the ear exercises (<style data-ear>) has its own dark rules
  const start = bare.lastIndexOf('\n', at) + 1; return bare.slice(0, start) + darkBlock(page) + bare.slice(start);
}
if (isMain(import.meta.url)) {
  const i = process.argv.indexOf('--vault'), root = (i < 0 ? '~/projects/music-theory' : process.argv[i + 1]).replace(/^~(?=$|\/)/, os.homedir()); let n = 0;
  for (const page of Object.keys(OWN)) { const f = path.join(root, page); if (!fs.existsSync(f)) continue; const was = fs.readFileSync(f, 'utf8'), now = withDark(was, page); if (now !== was) { fs.writeFileSync(f, now); n++; } }
  console.log(`dark style: ${n} of ${Object.keys(OWN).length} pages written`);
}
