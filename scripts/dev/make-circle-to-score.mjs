#!/usr/bin/env node
// 2026-12-20-1221 (circle to score, step 3) - build the TIME BOARD, circle_of_fifths/resources/html/circle_to_score.html: ONE self-contained file, generated like the circle family and the progression pages from a template (scripts/dev/templates/circle-to-score/circle-to-score.template.html) and the shared
// blocks: the Scales player's prelude, scale core and piano voice, the spelling block (withSpelling), the circle core and the wheel (scripts/dev/templates/circle/), and the board's own pure block (scripts/dev/templates/circle-to-score/score-core.js). It has no caption (no note embeds it yet) and no config line: the page mounts CircleScore with the defaults and, since 2026-12-23-1240, its first ask (`ask: true`).
//   node scripts/dev/make-circle-to-score.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { darkTheme, playerBlocks, withDarkTheme, withGeneratedHeader, withSpelling } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const CIRCLE = path.join(ROOT, 'scripts/dev/templates/circle'), T = path.join(ROOT, 'scripts/dev/templates/circle-to-score');
export const CIRCLE_TO_SCORE_FILE = 'circle_of_fifths/resources/html/circle_to_score.html';
export const CIRCLE_TO_SCORE_TITLE = 'Circle to score: the Time board';
const SCRIPT = 'scripts/dev/make-circle-to-score.mjs', TEMPLATE = 'scripts/dev/templates/circle-to-score/circle-to-score.template.html';
const rd = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\n$/, '');
/** 2026-12-24-1280: the chord lane's own lines, from the file the plugin imports (one source for "Copy as lane" and "New progression from clipboard"). */
const laneBlock = () => { const m = /^  \/\/ ==== chord lane BEGIN [\s\S]*?^  \/\/ ==== chord lane END =+$/m.exec(fs.readFileSync(path.join(ROOT, 'src/chord-lane-core.mjs'), 'utf8')); if (!m) throw new Error('src/chord-lane-core.mjs: the block was not found'); return m[0]; };
/** The Time board's text: the template filled from the shared blocks, the dark theme last, the header line after the doctype. Pure apart from reading its inputs. */
export function buildCircleToScore(vaultRoot) {
  const { block, prelude } = playerBlocks(fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8'));
  const filled = rd(T, 'circle-to-score.template.html')
    .replace('@@HEAD@@', () => rd(CIRCLE, 'head.html').replace('@@TITLE@@', CIRCLE_TO_SCORE_TITLE))
    .replace('@@VARIANT_CSS@@\n', () => '')
    .replace('@@PRELUDE@@', () => prelude())
    .replace('@@SCALE_CORE@@', () => block('scale core'))
    .replace('@@CIRCLE_CORE@@', () => rd(CIRCLE, 'circle-core.js'))
    .replace('@@PIANO_VOICE@@', () => block('piano voice'))
    .replace('@@SCORE_CORE@@', () => rd(T, 'score-core.js'))
    .replace('@@CHORD_LANE@@', () => laneBlock())
    .replace('@@CIRCLE_WHEEL@@', () => rd(CIRCLE, 'circle-wheel-view.js'))
    .replace('@@SCORE_VIEW@@', () => block('scale view')) + '\n';   // 2026-12-23-1238: the score block (the staff under the bars calls it)
  const out = withDarkTheme(withSpelling(filled), darkTheme(rd(CIRCLE, 'dark.css'), () => false, rd(T, 'dark-extra.css')));   // the spelling block right after the scale core (1218); the dark theme is the last style
  if (/@@\w+@@/.test(out)) throw new Error(`${CIRCLE_TO_SCORE_FILE}: a placeholder is left`);
  return withGeneratedHeader(out, SCRIPT, TEMPLATE);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), also = take('--also').map(expand);
  const text = buildCircleToScore(vault);
  for (const root of [vault, ...also]) { const out = path.join(root, CIRCLE_TO_SCORE_FILE); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${text.length} bytes)`); }
}
