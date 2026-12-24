#!/usr/bin/env node
// 2026-12-08-1128, 2026-12-09-1130 and 2026-12-10-1139 - build the chord progressions chapter's progression-wheel gadgets (four key variants and, 1139, the free one) from ONE template (the engine) and one config line each, as make-circle-gadgets.mjs builds the circle ones. The first, A PROGRESSION ON THE WHEEL, is built from its template (scripts/dev/templates/progressions/), as make-circle-gadgets.mjs builds the circle ones: the head and the dark theme are the circle pages',
// and the scale core, the circle core, the wheel and the piano voice are copied byte for byte from the same templates and from scales/resources/html/scale_player.html (a test pins every copy identical). The caption comes from <vault>/captions.json.
//   node scripts/dev/make-progression-gadget.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCaptions, withCaption } from './apply-captions.mjs';
import { darkTheme, generatedHeader, optional, playerBlocks, withDarkTheme, withGeneratedHeader, withoutDeadStaffRule, withSpelling } from './gadget-template-core.mjs';   // 2026-12-10-1141: the one generator core (blocks, header, player blocks, dark theme)
import { isMain } from './is-main.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const CIRCLE = path.join(ROOT, 'scripts/dev/templates/circle'), T = path.join(ROOT, 'scripts/dev/templates/progressions');
const DIR = 'chord_progressions/resources/html/';
export const PROGRESSION_FILE = DIR + 'progression_on_the_wheel.html';
const preset = (text, label = text, id = text.replace(/ /g, '-')) => ({ id, text, label });
/** The progression gadgets (five since 1139): the page's title and the config line (which optional pieces it has). Everything else, the engine, is the same text in all of them (a test pins it). */
export const PROGRESSION_GADGETS = {
  [PROGRESSION_FILE]: { title: 'A progression on the wheel', counts: true, cfg: { start: 'ii-V-I', typed: true, arrows: 'fifths', moves: true, verdict: 'fifths', jobs: false, lastHeavy: false, chordsLine: 'full',
    presets: [preset('ii V I'), preset('I IV V I'), preset('I vi IV V'), preset('I V vi IV'), preset('I IV vii° iii vi ii V I', 'the circle progression', 'circle')] } },
  [DIR + 'progression_jobs_on_the_wheel.html']: { title: 'The jobs of the chords on the wheel', counts: true, cfg: { start: 'I-IV-V-I', typed: false, arrows: 'fifths', moves: true, verdict: 'fifths', jobs: true, lastHeavy: false, chordsLine: 'full',
    presets: [preset('I IV V I'), preset('I ii V I'), preset('I vi IV V')] } },
  [DIR + 'progression_play_and_reorder.html']: { title: 'Play and reorder a progression', counts: true, cfg: { start: 'I-V-vi-IV', typed: false, arrows: 'plain', moves: false, verdict: 'none', jobs: false, lastHeavy: false, chordsLine: 'names',
    presets: [preset('I V vi IV'), preset('vi IV I V'), preset('I vi IV V')], random: true } },
  [DIR + 'progression_cadences_on_the_wheel.html']: { title: 'Four ways to end a progression', counts: true, cfg: { start: 'I-IV-V-I', typed: false, arrows: 'plain', moves: false, verdict: 'cadence', jobs: false, lastHeavy: true, chordsLine: 'full',
    presets: [preset('I IV V I', 'authentic: I IV V I'), preset('I V IV I', 'plagal: I V IV I'), preset('I IV V', 'half: I IV V'), preset('I IV V vi', 'deceptive: I IV V vi')] } },
  // 2026-12-10-1139: the FREE variant: no key; the 24 seats of the wheel are the chords, named by symbol (the template's `free` blocks in place of its `key` blocks). Diminished and augmented chords are not offered (they have no seat).
  [DIR + 'progression_free_on_the_wheel.html']: { title: 'Any chords on the wheel', counts: true, cfg: { scope: 'free', start: 'C-Am-F-G', typed: true, arrows: 'plain', moves: false, verdict: 'none', jobs: false, lastHeavy: false, chordsLine: 'names',
    presets: [preset('C Am F G'), preset('C E♭ B♭ F'), preset('Am G F E')], random: true } },
};
const SCRIPT = 'scripts/dev/make-progression-gadget.mjs', TEMPLATE = 'scripts/dev/templates/progressions/progression-on-the-wheel.template.html';
/** The first line after the doctype of every generated file (1139; since 1141 every circle and triad file has the same kind of line, from the generator core). */
export const GENERATED_HEADER = generatedHeader(SCRIPT, TEMPLATE);
/** The template's variant CSS, one block per file: what makes that page's readout keep its room in every state (measured in real Chrome). */
const VARIANT_CSS = {
  [PROGRESSION_FILE]: '',
  [DIR + 'progression_jobs_on_the_wheel.html']: '  #chords { min-height: 51px; }\n  @media (max-width: 420px) { #chords { min-height: 85px; } }',
  [DIR + 'progression_play_and_reorder.html']: '  #chords { min-height: 17px; }\n  @media (max-width: 420px) { #chords { min-height: 17px; } }',
  [DIR + 'progression_cadences_on_the_wheel.html']: '',
  [DIR + 'progression_free_on_the_wheel.html']: '  .seg { cursor: default; }',
};
export const PROGRESSION_FILES = Object.keys(PROGRESSION_GADGETS);
const rd = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\n$/, '');
/** The gadget's text: the template filled from the circle templates and the Scales player, the dark theme last, the caption of captions.json inside the figure. Pure apart from reading its inputs. */
export function buildProgressionGadget(vaultRoot, file = PROGRESSION_FILE, cfgOverride = {}) {   // cfgOverride: a test builds a gadget as if its config said something else (e.g. { random: false })
  const base = PROGRESSION_GADGETS[file]; if (!base) throw new Error(`${file} is not a progression gadget`);
  // 2026-12-16-1175: `counts` (the sharps / flats counts on the middle ring) is the page's own flag, not a line of its CFG: with it off the file is byte for byte what it was before the counts
  const { counts = base.counts === true, ...cfgRest } = cfgOverride;
  const spec = { ...base, cfg: { ...base.cfg, ...cfgRest } };
  const player = fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8');
  const { block, prelude } = playerBlocks(player);
  let template = rd(T, 'progression-on-the-wheel.template.html');
  for (const [name, keep] of [['typed', spec.cfg.typed], ['jobs', spec.cfg.jobs], ['verdict', spec.cfg.verdict !== 'none'], ['moves', spec.cfg.moves], ['random', spec.cfg.random === true], ['key', spec.cfg.scope !== 'free'], ['free', spec.cfg.scope === 'free'], ['counts', counts], ['countwords', counts]]) template = optional(template, name, keep);
  template = template.replace(/@@COUNTS@@/g, String(counts));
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
  const withCap = withCaption(vaultRoot, file, withSpelling(filled), captions);   // 2026-12-19-1218: the spelling block right after the scale core
  // the dark theme is the last style of the page (after the caption's own): the circle pages' dark.css with every marked line left out (no progression page has a ring, a strip, a neck or the diminished ring), this page's own lines before the closing brace
  const out = withDarkTheme(withCap, darkTheme(rd(CIRCLE, 'dark.css'), () => false, rd(T, 'dark-extra.css')));
  if (/@@\w+@@/.test(out)) throw new Error(`${file}: a placeholder is left`);
  return withGeneratedHeader(withoutDeadStaffRule(out), SCRIPT, TEMPLATE);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), also = take('--also').map(expand);
  for (const root of [vault, ...also]) for (const file of PROGRESSION_FILES) { const text = buildProgressionGadget(vault, file), out = path.join(root, file); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${text.length} bytes)`); }
}
