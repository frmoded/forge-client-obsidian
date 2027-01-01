#!/usr/bin/env node
// 2026-11-17-2003 - build the five SCALE EXERCISE widgets (the "build the scale" gadgets redesigned to look like the Scales hub player) from ONE template and the blocks of scale_player.html, so the blocks are byte-identical by construction:
//   scripts/dev/templates/scale-exercise.template.html  +  the player's `scale core` and `piano voice` blocks and the score block template (`scale view`, 1209)  ->  scale_build_modes_and_minor / _other_scales and scale_ear_build_the_scale (.html)   (levels, New exercise, Random, tonic and scale selects)
//   scripts/dev/templates/scale-exercise-simple.template.html  + the same three blocks                               ->  scale_build_major / _natural_minor (.html)                                          (2026-11-18-0930, the SIMPLE variant: no levels, no New exercise, no Random; the twelve tonic slots are the chooser; one rule: 3 wrong taps)
// 2026-11-19-0938: both templates carry the SHELF (twelve slots, one per tonic, a completed build fills its slot with a mini score drawn by the shared drawStaff); src/scale-shelf.test.ts pins it.
// 2026-11-19-0994: the SIMPLE template's `config` block also carries two RULE FLAGS, `COUNT_WRONG_TAPS` and `SHOW_STEP_CHIPS`; each simple FILES entry states both (`countWrongTaps`, `showStepChips`; both false in scale_build_major and scale_build_natural_minor: wrong taps are not counted, the W W H row is not drawn). The FULL template has no flags: its three files do not change.
// Within a group the files differ only by their `config` block (the scales they offer) and their <title>; src/scale-build-exercise.test.ts and src/scale-build-simple.test.ts pin that and the three shared blocks (byte-identical with scale_player.html in all five).
//   node scripts/dev/make-scale-exercises.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCaptions, withCaption } from './apply-captions.mjs';
import { scoreViewTemplate, withRegion, withScoreView, withSpelling } from './gadget-template-core.mjs';   // 2026-12-19-1209: the score block's ONE source; 1218: the spelling block's
import { withUseCases } from './use-case-menu.mjs';
import { writePage } from './retired-pages.mjs';
import { withDevPanel } from './dev-panel.mjs';
import { withDark } from './dark-style-1331.mjs';          // 2026-12-30-1331: the dark look of the pages that take one

const args = process.argv.slice(2);
const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
const vault = expand(take('--vault')[0] ?? '~/projects/music-theory');
const also = take('--also').map(expand);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const templates = { full: fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/scale-exercise.template.html'), 'utf8'), simple: fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/scale-exercise-simple.template.html'), 'utf8'), one: fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/scale-build.template.html'), 'utf8') };
const dir = (root) => path.join(root, 'scales/resources/html');
const CAPTIONS = readCaptions(vault);                                                                                  // the caption inside the figure (2026-11-19-0940): the same block the apply-captions script writes
// 2026-12-19-1209: the player's `scale view` region is GENERATED from scripts/dev/templates/score-view.js (the region between the page's own `// ==== scale view BEGIN` and `END` lines: never hand-edit it, edit the template and run this).
const playerFile = path.join(dir(vault), 'scale_player.html');
const playerOnDisk = fs.readFileSync(playerFile, 'utf8');
const player = withSpelling(withScoreView(playerOnDisk));                                                           // 2026-12-19-1218: the player also carries the spelling block, right after its scale core (generated, never hand-edited)
if (player !== playerOnDisk) fs.writeFileSync(playerFile, player);

/** The lines of a marked block of the player, BEGIN line to END line inclusive (each with its newline). */
function block(name) {
  const a = player.indexOf(`  // ==== ${name} BEGIN`); const e = player.indexOf(`  // ==== ${name} END`);
  if (a < 0 || e < a) throw new Error(`scale_player.html has no "${name}" block`);
  return player.slice(a, player.indexOf('\n', e) + 1).replace(/\n$/, '');
}
// 2026-12-19-1218: scale_ear_name_the_scale.html is a hand-owned page, but it carries the player's scale core byte for byte (a test pins that) and, since 1218, the spelling block: both are re-written here from the player and the template.
const earFile = path.join(dir(vault), 'scale_ear_name_the_scale.html');
const earOnDisk = fs.existsSync(earFile) ? fs.readFileSync(earFile, 'utf8') : null;                                  // a vault without the page (the generator's own tests build small ones) has nothing to re-write
const ear = earOnDisk === null ? null : withSpelling(withRegion(earOnDisk, 'scale core', block('scale core')));
if (ear !== null && ear !== earOnDisk) fs.writeFileSync(earFile, ear);
// 2026-12-24-1276: tune_shifter.html is a hand-owned page too; its `scale view` region is generated, as the player's is.
const shifterFile = path.join(vault, 'music_instruments/resources/html/tune_shifter.html');
if (fs.existsSync(shifterFile)) { const was = fs.readFileSync(shifterFile, 'utf8'), now = withScoreView(was); if (now !== was) fs.writeFileSync(shifterFile, now); }
const prelude = (() => { const a = player.indexOf('  var BASE = 60, LOW'); const i = player.indexOf('  function isBlack', a); return player.slice(a, player.indexOf('\n', i)).replace(/^  /, '').replace('STEP_SECONDS = 0.45', 'STEP_SECONDS = 0.45'); })();

const FILES = [
  { file: 'scale_build_major.html', title: 'Exercise: build the major scale', scales: ['major'], template: 'simple', countWrongTaps: false, showStepChips: false },
  { file: 'scale_build_natural_minor.html', title: 'Exercise: build the natural minor scale', scales: ['natural_minor'], template: 'simple', countWrongTaps: false, showStepChips: false },
  { file: 'scale_build_modes_and_minor.html', title: 'Exercise: build modes and minor scales', scales: ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian', 'natural_minor', 'harmonic_minor', 'melodic_minor'], template: 'full' },
  { file: 'scale_build_other_scales.html', title: 'Exercise: build pentatonic, blues and symmetric scales', scales: ['major_pentatonic', 'minor_pentatonic', 'blues', 'whole_tone', 'diminished_wh', 'diminished_hw'], template: 'full' },
  { file: 'scale_ear_build_the_scale.html', title: 'Exercise: build a scale', scales: ['major', 'natural_minor', 'harmonic_minor', 'dorian', 'mixolydian', 'major_pentatonic', 'minor_pentatonic'], template: 'full' },
];
// 2026-12-28-1310: two pages whose embed line names their scales: scale_build_one.html#scale=natural_minor (the simple template) and scale_build_chosen.html#scales=other (the full one). Each set is one of the five pages above, which stay until the notes are switched; `all` (1313) is every scale of the chapter, in the order of the Scales player.
const scalesOf = (file) => FILES.find((f) => f.file === file).scales;
FILES.push(
  { file: 'scale_build_one.html', title: 'Exercise: build a scale', setting: 'scale', sets: { major: scalesOf('scale_build_major.html'), natural_minor: scalesOf('scale_build_natural_minor.html') }, uses: { major: 'Major', natural_minor: 'Natural minor' }, template: 'simple', countWrongTaps: false, showStepChips: false },
  { file: 'scale_build_chosen.html', title: 'Exercise: build a chosen scale', setting: 'scales', sets: { modes_and_minor: scalesOf('scale_build_modes_and_minor.html'), other: scalesOf('scale_build_other_scales.html'), common: scalesOf('scale_ear_build_the_scale.html'), all: [...new Set(['major', 'natural_minor', 'harmonic_minor', 'melodic_minor', ...scalesOf('scale_build_modes_and_minor.html'), ...scalesOf('scale_build_other_scales.html')])] }, uses: { modes_and_minor: 'Modes and minor scales', other: 'Pentatonic, blues, other', common: 'Common scales', all: 'All 17 scales' }, template: 'full' },
);
// 2026-12-31-1357: the ONE page, scale_build.html#scale=major, natural_minor or #scales=modes_and_minor, other, common, all, from its own template (two rules, one engine). The two pages of 1310 are retired, as the five before them: they are still built, as the standard it is held against.
const [BUILD_ONE, BUILD_CHOSEN] = ['scale_build_one.html', 'scale_build_chosen.html'].map((n) => FILES.find((f) => f.file === n));
FILES.push({ file: 'scale_build.html', title: 'Exercise: build a scale', one: BUILD_ONE, chosen: BUILD_CHOSEN, template: 'one' });
/** [[the setting as the embed line has it, its name in the menu], ...] */
const usesOf = (f) => (f.one ? [...usesOf(f.one), ...usesOf(f.chosen)] : Object.entries(f.uses ?? {}).map(([k, name]) => [`${f.setting}=${k}`, name]));
const setsOf = (f) => `{${Object.entries(f.sets).map(([n, scales]) => ` ${n}: ${listOf(scales)}`).join(',')} }`;
const listOf = (scales) => `[${scales.map((s) => JSON.stringify(s)).join(', ')}]`;
/** The page's scales: a list, or the set its embed line names (the first when it names none; a set that is not there is one sentence in place of the page). */
const scalesLine = (f) => {
  if (!f.sets) return listOf(f.scales); const names = Object.keys(f.sets), words = names.map((n) => `${f.setting}=${n}`), last = words.pop();
  return `(function (asked, sets) { var name = asked ? asked[1] || "" : ${JSON.stringify(names[0])}; return Object.prototype.hasOwnProperty.call(sets, name) ? sets[name] : (document.querySelector(".wrap").textContent = "There is no ${f.setting === 'scale' ? 'scale' : 'set'} \\"" + name + "\\" here. Write ${words.join(', ')} or ${last}.", null); })(/[#&]${f.setting}(?:=([^&]*))?(?=&|$)/.exec(HASH), {${names.map((n) => ` ${n}: ${listOf(f.sets[n])}`).join(',')} });          // 1310: the set the embed line names (#${f.setting}=${names[1]})\n  if (!SCALES) return`;
};
const flag = (f, name) => { if (typeof f[name] !== 'boolean') throw new Error(`${f.file}: the simple template needs ${name} (true or false)`); return String(f[name]); };
// 2026-12-28-1312: in a frame under 280 px the first row of the page with chosen scales has no room for its two labels (the Random button stood 24 px out of a 216 px frame): the two menus say what they are.
const NARROW = '  @media (max-width: 279px) { #choose label { display: none; } }          /* 1312: the Random button stays inside a narrow frame */\n';
const fill = (t, f) => t
  .replace(/  #choose label, #choose button \{[^\n]*\n/, (line) => (f.file === 'scale_build_chosen.html' ? line + NARROW : line))
  .replace('@@NARROW@@', () => NARROW.trim())
  .replace('@@TITLE@@', () => f.title)
  .replace('@@ONE@@', () => setsOf(f.one)).replace('@@CHOSEN@@', () => setsOf(f.chosen))
  .replace('@@SCALES@@', () => scalesLine(f))
  .replace('@@COUNT_WRONG_TAPS@@', () => flag(f, 'countWrongTaps'))                                                // only the simple template has the placeholder
  .replace('@@SHOW_STEP_CHIPS@@', () => flag(f, 'showStepChips'))
  .replace('@@PRELUDE@@', () => prelude)
  .replace('@@SCALE_CORE@@', () => block('scale core'))
  .replace('@@PIANO_VOICE@@', () => block('piano voice'))
  .replace('@@SCALE_VIEW@@', () => scoreViewTemplate());
for (const root of [vault, ...also]) {
  fs.mkdirSync(dir(root), { recursive: true });
  if (root !== vault) fs.copyFileSync(path.join(dir(vault), 'scale_player.html'), path.join(dir(root), 'scale_player.html'));      // the player carries the shared view block: the copy must match
  if (root !== vault && ear !== null) fs.copyFileSync(path.join(dir(vault), 'scale_ear_name_the_scale.html'), path.join(dir(root), 'scale_ear_name_the_scale.html'));   // 1218: so does the ear page (scale core and spelling)
  for (const f of FILES) { const out = withDevPanel(withCaption(vault, `scales/resources/html/${f.file}`, withSpelling(usesOf(f).length ? withUseCases(fill(templates[f.template], f), usesOf(f)) : fill(templates[f.template], f)), CAPTIONS), `scales/resources/html/${f.file}`); if (/@@\w+@@/.test(out)) throw new Error(`${f.file}: a placeholder is left`); console.log(`wrote ${writePage(root, `scales/resources/html/${f.file}`, withDark(out, `scales/resources/html/${f.file}`))} (${out.length} bytes)`); }
}
