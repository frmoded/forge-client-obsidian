#!/usr/bin/env node
// 2026-12-08-1128 - build the chord progressions chapter's gadget, A PROGRESSION ON THE WHEEL, from its template (scripts/dev/templates/progressions/), as make-circle-gadgets.mjs builds the circle ones: the head and the dark theme are the circle pages',
// and the scale core, the circle core, the wheel and the piano voice are copied byte for byte from the same templates and from scales/resources/html/scale_player.html (a test pins every copy identical). The caption comes from <vault>/captions.json.
//   node scripts/dev/make-progression-gadget.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCaptions, withCaption } from './apply-captions.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const CIRCLE = path.join(ROOT, 'scripts/dev/templates/circle'), T = path.join(ROOT, 'scripts/dev/templates/progressions');
export const PROGRESSION_FILE = 'chord_progressions/resources/html/progression_on_the_wheel.html';
const rd = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\n$/, '');
/** The gadget's text: the template filled from the circle templates and the Scales player, the dark theme last, the caption of captions.json inside the figure. Pure apart from reading its inputs. */
export function buildProgressionGadget(vaultRoot) {
  const player = fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8');
  const block = (name) => { const a = player.indexOf(`  // ==== ${name} BEGIN`), e = player.indexOf(`  // ==== ${name} END`); if (a < 0 || e < a) throw new Error(`scale_player.html has no "${name}" block`); return player.slice(a, player.indexOf('\n', e) + 1).replace(/\n$/, ''); };
  const prelude = () => { const a = player.indexOf('  var BASE = 60, LOW'), i = player.indexOf('  function isBlack', a); return player.slice(a, player.indexOf('\n', i)); };
  const template = rd(T, 'progression-on-the-wheel.template.html');
  const filled = template
    .replace('@@HEAD@@', () => rd(CIRCLE, 'head.html').replace('@@TITLE@@', 'A progression on the wheel'))
    .replace('@@PRELUDE@@', () => prelude())
    .replace('@@SCALE_CORE@@', () => block('scale core'))
    .replace('@@CIRCLE_CORE@@', () => rd(CIRCLE, 'circle-core.js'))
    .replace('@@PIANO_VOICE@@', () => block('piano voice'))
    .replace('@@CIRCLE_WHEEL@@', () => rd(CIRCLE, 'circle-wheel-view.js')) + '\n';
  const captions = readCaptions(vaultRoot); if (!captions[PROGRESSION_FILE]) throw new Error(`captions.json has no entry for ${PROGRESSION_FILE}`);
  const withCap = withCaption(vaultRoot, PROGRESSION_FILE, filled, captions);
  if (withCap.split('</body>').length !== 2) throw new Error('expected one </body>');
  // the dark theme is the last style of the page (after the caption's own): the circle pages' dark.css, the lines for the pieces this page has not (/*ring*/ /*strip*/ /*neck*/) left out, this page's own lines before the closing brace
  const mark = ['/*ring*/', '/*strip*/', '/*neck*/'];
  const dark = rd(CIRCLE, 'dark.css').split('\n').filter((l) => !mark.some((m) => l.endsWith(m))).join('\n');
  const extra = rd(T, 'dark-extra.css'); const close = dark.lastIndexOf('\n}'); if (close < 0) throw new Error('dark.css: no closing brace');
  const css = dark.slice(0, close) + '\n' + extra + dark.slice(close);
  const out = withCap.replace('</body>', () => `<style>\n${css}\n</style>\n</body>`);
  if (/@@\w+@@/.test(out)) throw new Error(`${PROGRESSION_FILE}: a placeholder is left`);
  return out;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), also = take('--also').map(expand);
  const text = buildProgressionGadget(vault);
  for (const root of [vault, ...also]) { const out = path.join(root, PROGRESSION_FILE); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${text.length} bytes)`); }
}
