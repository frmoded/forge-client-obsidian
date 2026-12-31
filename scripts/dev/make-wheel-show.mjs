#!/usr/bin/env node
// 2026-12-24-1277 (goal c, stage c4) - writes the LOCKED WHEEL, circle_of_fifths/resources/html/wheel_show.html, from scripts/dev/templates/wheel-show/wheel-show.template.html. What the wheel looks like is not written again: the wheel and the circle core come from templates/circle,
// the reading of the chords, the places of the marks and the arrows are CUT from the progression pages' template, the settings' reader from the locked score's, and the colours are the lines of their style sheets that name a seat, a mark or an arrow.
//   node scripts/dev/make-wheel-show.mjs [--vault ~/projects/music-theory] [--also <another vault root>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cut, optional, playerBlocks, withGeneratedHeader, withSpelling } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';
import { withDevPanel } from './dev-panel.mjs';

const SCRIPT = 'scripts/dev/make-wheel-show.mjs', T = 'scripts/dev/templates', TEMPLATE = `${T}/wheel-show/wheel-show.template.html`, ROOT = path.resolve(import.meta.dirname, '../..');
export const WHEEL_SHOW_FILE = 'circle_of_fifths/resources/html/wheel_show.html';
const rd = (f) => fs.readFileSync(path.join(ROOT, T, f), 'utf8').replace(/\n$/, '');
/** The lines of a style sheet that say how a seat, a mark or an arrow looks; what only a press needs (the pointer, the focus ring, right and wrong answers) stays away. */
const PICTURE = /^\s*(:root|\.(seg|mark|arrow|arrowhead|sw)\b)/, PRESS = /cursor:|:focus|\.(found|wrong|reveal|drop|hit|second|sounding|empty|dim)\b/;
const looks = (css) => css.split('\n').filter((l) => PICTURE.test(l) && !PRESS.test(l)).join('\n');
/** The page's text. Pure apart from reading the templates and the Scales player. */
export function buildWheelShow(vaultRoot) {
  const { block, prelude } = playerBlocks(fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8')), pages = rd('progressions/progression-on-the-wheel.template.html');
  const model = (key) => {          // the reading of the chords, their seats, moves and notes; with a key also which seat of the wheel is which chord of the key
    const all = optional(optional(cut(pages, '@@PIANO_VOICE@@\n', '  if (typeof document === "undefined")').slice('@@PIANO_VOICE@@\n'.length), 'key', key), 'free', !key), end = '  /** The sentence that says how many moves fall a fifth. */';
    return all.slice(0, all.indexOf(end)) + (key ? cut(all, '  /** The seat (an index of PG_SEATS) of the key', '  /** The seat a numeral sits on') : '');
  };
  const parts = {
    LIGHT: () => [looks(rd('circle/head.html')), looks(cut(pages, '@@HEAD@@', '@@VARIANT_CSS@@'))].join('\n'), DARK: () => [looks(rd('circle/dark.css')), looks(rd('progressions/dark-extra.css'))].join('\n'),
    PRELUDE: prelude, SCALE_CORE: () => block('scale core'), CIRCLE_CORE: () => rd('circle/circle-core.js'), PIANO_VOICE: () => block('piano voice'), CIRCLE_WHEEL: () => rd('circle/circle-wheel-view.js'),
    SPLIT: () => cut(rd('score-show/score-show.template.html'), '  function seSplit(', '  var SE_KINDS').trimEnd(), KEYED: () => model(true).trimEnd(), FREE: () => model(false).trimEnd(),
    PLACES: () => cut(pages, '  function markXY(', '  function paintSegs(').trimEnd(), ARROWS: () => cut(pages, '  /** 2026-12-18-1185 (CCQA on d2a4bc43', '  function placeMark(').trimEnd(), COUNTS: () => cut(pages, '<!-- counts BEGIN -->\n', '<!-- counts END -->').slice('<!-- counts BEGIN -->\n'.length).trimEnd(),
  };
  const out = withSpelling(rd('wheel-show/wheel-show.template.html').replace(/@@(\w+)@@/g, (all, name) => { if (!parts[name]) throw new Error(`wheel_show.html: no part ${all}`); return parts[name](); }));
  if (/@@\w+@@|<!-- \w+ (BEGIN|END) -->/.test(out)) throw new Error('wheel_show.html: a placeholder is left');
  return withDevPanel(withGeneratedHeader(`${out}\n`, SCRIPT, TEMPLATE), WHEEL_SHOW_FILE);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), text = buildWheelShow(vault);
  for (const root of [vault, ...take('--also').map(expand)]) { const out = path.join(root, WHEEL_SHOW_FILE); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${Buffer.byteLength(text)} bytes)`); }
}
