#!/usr/bin/env node
// 2026-12-24-1268 (goal c, stage c1) - build THE LOCKED SCORE, scales/resources/html/score_show.html: a scale or a chord as a picture, named by the settings after the `#` of the embed line. The blocks (scale core, spelling, piano voice, scale view) go in byte for byte as in every other page.
//   node scripts/dev/make-score-show.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { playerBlocks, scoreViewTemplate, spellingTemplate, withGeneratedHeader } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';
import { withDevPanel } from './dev-panel.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SCRIPT = 'scripts/dev/make-score-show.mjs', TEMPLATE = 'scripts/dev/templates/score-show/score-show.template.html';
const ENGRAVE = path.join(ROOT, 'scripts/dev/templates/score-engrave.js');
/** `score reader` or `score engraver`, the two blocks of score-engrave.js. */
const part = (name) => { const m = new RegExp(`  // ==== score ${name} BEGIN[^]*?// ==== score ${name} END =+`).exec(fs.readFileSync(ENGRAVE, 'utf8')); if (!m) throw new Error(`score-engrave.js: no block ${name}`); return m[0]; };
/** The Rhythm box's own drum sounds: masterGain, playKick, noiseBuffer, playSnare, playHihat. */
export const drumVoices = (vaultRoot) => { const m = /  function masterGain\(c\) \{[^]*?\n(?=  \/\/ World-rhythm voices)/.exec(fs.readFileSync(path.join(vaultRoot, 'music_instruments/resources/html/rhythm_box.html'), 'utf8')); if (!m) throw new Error('rhythm_box.html: no drum voices'); return m[0].replace(/\n$/, ''); };
export const SCORE_SHOW_FILE = 'scales/resources/html/score_show.html';
/** The page's text. Pure apart from reading the template and the Scales player. */
export function buildScoreShow(vaultRoot) {
  const { block, prelude } = playerBlocks(fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8'));
  const out = fs.readFileSync(path.join(ROOT, TEMPLATE), 'utf8')
    .replace('@@PRELUDE@@', () => prelude()).replace('@@SCALE_CORE@@', () => block('scale core')).replace('@@SPELLING@@', () => spellingTemplate()).replace('@@PIANO_VOICE@@', () => block('piano voice')).replace('@@SCALE_VIEW@@', () => scoreViewTemplate())
    .replace('@@DRUM_VOICES@@', () => drumVoices(vaultRoot)).replace('@@SCORE_READER@@', () => part('reader')).replace('@@SCORE_ENGRAVER@@', () => part('engraver'));   // 1288: a score with lengths, only on this page
  if (/@@\w+@@/.test(out)) throw new Error('score_show.html: a placeholder is left');
  return withDevPanel(withGeneratedHeader(out, SCRIPT, TEMPLATE), SCORE_SHOW_FILE);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), text = buildScoreShow(vault);
  for (const root of [vault, ...take('--also').map(expand)]) { const out = path.join(root, SCORE_SHOW_FILE); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${Buffer.byteLength(text)} bytes)`); }
}
