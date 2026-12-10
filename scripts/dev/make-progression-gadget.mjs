#!/usr/bin/env node
// 2026-12-08-1128 and 2026-12-09-1130 - build the chord progressions chapter's FOUR progression-wheel gadgets from ONE template (the engine) and one config line each, as make-circle-gadgets.mjs builds the circle ones. The first, A PROGRESSION ON THE WHEEL, is built from its template (scripts/dev/templates/progressions/), as make-circle-gadgets.mjs builds the circle ones: the head and the dark theme are the circle pages',
// and the scale core, the circle core, the wheel and the piano voice are copied byte for byte from the same templates and from scales/resources/html/scale_player.html (a test pins every copy identical). The caption comes from <vault>/captions.json.
//   node scripts/dev/make-progression-gadget.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCaptions, withCaption } from './apply-captions.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const CIRCLE = path.join(ROOT, 'scripts/dev/templates/circle'), T = path.join(ROOT, 'scripts/dev/templates/progressions');
const DIR = 'chord_progressions/resources/html/';
export const PROGRESSION_FILE = DIR + 'progression_on_the_wheel.html';
const preset = (text, label = text, id = text.replace(/ /g, '-')) => ({ id, text, label });
/** The four gadgets: the page's title and the config line (which optional pieces it has). Everything else, the engine, is the same text in all four (a test pins it). */
export const PROGRESSION_GADGETS = {
  [PROGRESSION_FILE]: { title: 'A progression on the wheel', cfg: { start: 'ii-V-I', typed: true, arrows: 'fifths', moves: true, verdict: 'fifths', jobs: false, lastHeavy: false, chordsLine: 'full',
    presets: [preset('ii V I'), preset('I IV V I'), preset('I vi IV V'), preset('I V vi IV'), preset('I IV vii° iii vi ii V I', 'the circle progression', 'circle')] } },
  [DIR + 'progression_jobs_on_the_wheel.html']: { title: 'The jobs of the chords on the wheel', cfg: { start: 'I-IV-V-I', typed: false, arrows: 'fifths', moves: true, verdict: 'fifths', jobs: true, lastHeavy: false, chordsLine: 'full',
    presets: [preset('I IV V I'), preset('I ii V I'), preset('I vi IV V')] } },
  [DIR + 'progression_play_and_reorder.html']: { title: 'Play and reorder a progression', cfg: { start: 'I-V-vi-IV', typed: false, arrows: 'plain', moves: false, verdict: 'none', jobs: false, lastHeavy: false, chordsLine: 'names',
    presets: [preset('I V vi IV'), preset('vi IV I V'), preset('I vi IV V')], random: true } },
  [DIR + 'progression_cadences_on_the_wheel.html']: { title: 'Four ways to end a progression', cfg: { start: 'I-IV-V-I', typed: false, arrows: 'plain', moves: false, verdict: 'cadence', jobs: false, lastHeavy: true, chordsLine: 'full',
    presets: [preset('I IV V I', 'authentic: I IV V I'), preset('I V IV I', 'plagal: I V IV I'), preset('I IV V', 'half: I IV V'), preset('I IV V vi', 'deceptive: I IV V vi')] } },
};
/** The template's variant CSS, one block per file: what makes that page's readout keep its room in every state (measured in real Chrome). */
const VARIANT_CSS = {
  [PROGRESSION_FILE]: '',
  [DIR + 'progression_jobs_on_the_wheel.html']: '  #chords { min-height: 51px; }\n  @media (max-width: 420px) { #chords { min-height: 85px; } }',
  [DIR + 'progression_play_and_reorder.html']: '  #chords { min-height: 17px; }\n  @media (max-width: 420px) { #chords { min-height: 17px; } }',
  [DIR + 'progression_cadences_on_the_wheel.html']: '',
};
export const PROGRESSION_FILES = Object.keys(PROGRESSION_GADGETS);
const rd = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\n$/, '');
/** An optional block of the template (between `<!-- name BEGIN -->` and `<!-- name END -->` lines): kept without its two marker lines, or dropped whole. A name may mark more than one block (1137: `random` marks the button and the script that answers it); every one of them is kept or dropped, and at least one must exist. */
function optional(text, name, keep) {
  const begin = `<!-- ${name} BEGIN -->\n`, end = `<!-- ${name} END -->\n`;
  let out = text, from = 0, found = 0;
  for (;;) {
    const a = out.indexOf(begin, from); if (a < 0) break;
    const e = out.indexOf(end, a); if (e < 0) throw new Error(`the template has no "${name}" block`);
    const endAt = e + end.length, kept = keep ? out.slice(a + begin.length, e) : '';
    out = out.slice(0, a) + kept + out.slice(endAt); from = a + kept.length; found++;
  }
  if (found === 0) throw new Error(`the template has no "${name}" block`);
  return out;
}
/** The gadget's text: the template filled from the circle templates and the Scales player, the dark theme last, the caption of captions.json inside the figure. Pure apart from reading its inputs. */
export function buildProgressionGadget(vaultRoot, file = PROGRESSION_FILE, cfgOverride = {}) {   // cfgOverride: a test builds a gadget as if its config said something else (e.g. { random: false })
  const base = PROGRESSION_GADGETS[file]; if (!base) throw new Error(`${file} is not a progression gadget`);
  const spec = { ...base, cfg: { ...base.cfg, ...cfgOverride } };
  const player = fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8');
  const block = (name) => { const a = player.indexOf(`  // ==== ${name} BEGIN`), e = player.indexOf(`  // ==== ${name} END`); if (a < 0 || e < a) throw new Error(`scale_player.html has no "${name}" block`); return player.slice(a, player.indexOf('\n', e)); };
  const prelude = () => { const a = player.indexOf('  var BASE = 60, LOW'), i = player.indexOf('  function isBlack', a); return player.slice(a, player.indexOf('\n', i)); };
  let template = rd(T, 'progression-on-the-wheel.template.html');
  for (const [name, keep] of [['typed', spec.cfg.typed], ['jobs', spec.cfg.jobs], ['verdict', spec.cfg.verdict !== 'none'], ['moves', spec.cfg.moves], ['random', spec.cfg.random === true]]) template = optional(template, name, keep);
  const filled = template
    .replace('@@HEAD@@', () => rd(CIRCLE, 'head.html').replace('@@TITLE@@', spec.title))
    .replace('@@VARIANT_CSS@@\n', () => (VARIANT_CSS[file] ? VARIANT_CSS[file] + '\n' : ''))
    .replace('@@PRELUDE@@', () => prelude())
    .replace('@@SCALE_CORE@@', () => block('scale core'))
    .replace('@@CIRCLE_CORE@@', () => rd(CIRCLE, 'circle-core.js'))
    .replace('@@PIANO_VOICE@@', () => block('piano voice'))
    .replace('@@CONFIG@@', () => `  var CFG = ${JSON.stringify(spec.cfg)};                                                                       // this page's choices; every other line of the script is the same in the four progression gadgets`)
    .replace('@@CIRCLE_WHEEL@@', () => rd(CIRCLE, 'circle-wheel-view.js')) + '\n';
  const captions = readCaptions(vaultRoot); if (!captions[file]) throw new Error(`captions.json has no entry for ${file}`);
  const withCap = withCaption(vaultRoot, file, filled, captions);
  if (withCap.split('</body>').length !== 2) throw new Error('expected one </body>');
  // the dark theme is the last style of the page (after the caption's own): the circle pages' dark.css, the lines for the pieces this page has not (/*ring*/ /*strip*/ /*neck*/) left out, this page's own lines before the closing brace
  const mark = ['/*ring*/', '/*strip*/', '/*neck*/'];
  const dark = rd(CIRCLE, 'dark.css').split('\n').filter((l) => !mark.some((m) => l.endsWith(m))).join('\n');
  const extra = rd(T, 'dark-extra.css'); const close = dark.lastIndexOf('\n}'); if (close < 0) throw new Error('dark.css: no closing brace');
  const css = dark.slice(0, close) + '\n' + extra + dark.slice(close);
  const out = withCap.replace('</body>', () => `<style>\n${css}\n</style>\n</body>`);
  if (/@@\w+@@/.test(out)) throw new Error(`${file}: a placeholder is left`);
  return out;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), also = take('--also').map(expand);
  for (const root of [vault, ...also]) for (const file of PROGRESSION_FILES) { const text = buildProgressionGadget(vault, file), out = path.join(root, file); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${text.length} bytes)`); }
}
