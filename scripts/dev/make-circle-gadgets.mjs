#!/usr/bin/env node
// 2026-11-19-0900 - build the circle of fifths gadgets (the FOUR of 2026-11-19, from 2026-11-23-1025 the three ring exercises, and from 2026-11-25-1041 `hear the distance`) from their templates (scripts/dev/templates/circle/*) and the shared blocks: the Scales player's scale core, piano voice and scale view (read from scale_player.html, byte for byte) and the circle blocks
// (circle core, wheel, staff, and the exercise core of the three older exercises only; `hear the distance` takes the explorer's piano voice, the circle core, the wheel and the ring core; for the three ring exercises, which since 2026-11-24-1038 have one level and no scores, the ring core, the ring page and the ring css, since 2026-11-29-1061 the ring pick block (any slot first) and, for the middle and inner ring, the note-name strip: its core, its view, its css and its markup), each written once here and copied into every file that uses it. src/circle-of-fifths-gadget.test.ts pins that the copies are identical, that the generator reproduces the files, and everything else.
//   node scripts/dev/make-circle-gadgets.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCaptions, withCaption } from './apply-captions.mjs';
import { darkTheme, optional, playerBlocks, withDarkTheme, withGeneratedHeader, withoutDeadStaffRule, withSpelling } from './gadget-template-core.mjs';   // 2026-12-10-1140: the one block helper (whole-line `<!-- name BEGIN/END -->` blocks); 2026-12-10-1141: the one generator core
import { withUseCases } from './use-case-menu.mjs';
import { EXERCISE, withExercise } from './wheel-with-exercise.mjs';
import { RINGS, RING_USES, withRings } from './wheel-with-rings.mjs';
import { isMain } from './is-main.mjs';
import { writePage } from './retired-pages.mjs';
import { withDevPanel } from './dev-panel.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const T = path.join(ROOT, 'scripts/dev/templates/circle');
const rd = (f) => fs.readFileSync(path.join(T, f), 'utf8').replace(/\n$/, '');
/** 2026-12-10-1141: this script's path as every file's header names it (the generator core's header line). */
export const CIRCLE_SCRIPT = 'scripts/dev/make-circle-gadgets.mjs';
/** The circle gadgets: the file (in circle_of_fifths/resources/html/), its template (in scripts/dev/templates/circle/) and its title. `grey: true`: the outer ring is a pale picture, with its dark look (1234; the exercises neighbours and hear the distance since 2026-12-29-1324). */
export const CIRCLE_FILES = [
  { file: 'circle_of_fifths.html', template: 'explorer.template.html', title: 'The circle of fifths', grey: true, rings: true },   // 2026-12-23-1234: the grey outer ring (the explorer only)
  { file: 'circle_of_fifths_with_diminished.html', template: 'explorer.template.html', title: 'The circle of fifths with the diminished chords', dim: true },   // 2026-12-10-1140: the explorer's template with its `dim` blocks kept
  { file: 'circle_exercise_key_to_signature.html', template: 'circle-exercise.template.html', ask: 'key-to-signature', frame: 'notes', title: 'Exercise: key to signature' },   // 2026-12-16-1168 (circle-family step 4): built from the one exercise template too (ex1.template.html is gone); the `notes` frame is the levels frame without the wheel; its bytes are what they were, apart from the header line
  { file: 'circle_exercise_signature_to_key.html', template: 'circle-exercise.template.html', ask: 'signature-to-key', frame: 'levels', title: 'Exercise: signature to key' }, // 2026-12-14-1154 (circle-family step 3): built from the one exercise template too (ex2.template.html is gone); the `levels` frame keeps the levels/score core and the staff, drops the ring pick, strip, bank and the twelve-sector render loop; its bytes are what they were, apart from the header line,
  { file: 'circle_exercise_neighbours.html', template: 'circle-exercise.template.html', ask: 'neighbours', frame: 'plain', grey: true, title: 'Exercise: neighbours on the circle' },   // 2026-12-14-1154 (circle-family step 3): built from the one exercise template too (ex3.template.html is gone); the `plain` frame is the levels frame without the staff; its bytes are what they were, apart from the header line,
  { file: 'circle_exercise_outer_ring.html', template: 'circle-exercise.template.html', ask: 'outer-ring', title: 'Exercise: build the middle ring' },                 // 2026-11-23-1025: build the middle ring, build the inner ring, add the number of sharps or flats
  { file: 'circle_exercise_inner_ring.html', template: 'circle-exercise.template.html', ask: 'inner-ring', title: 'Exercise: build the inner ring' },   // 2026-12-11-1146: the two ring exercises are ONE template (circle-exercise.template.html) and a cfg: the `ask` names the folder of its own parts
  { file: 'circle_exercise_augmented_ring.html', template: 'circle-exercise.template.html', ask: 'augmented-ring', title: 'Exercise: build the outer ring' },   // 2026-12-14-1149: the augmented ring: four seats clockwise = 4 half steps, so every third note of the twelve is one augmented chord
  { file: 'circle_exercise_signature_counts.html', template: 'circle-exercise.template.html', ask: 'signature-counts', frame: 'counts', title: 'Exercise: add the sharps and flats' },   // 2026-12-14-1154 (circle-family step 3): the counts exercise is built from the one exercise template too (ex6.template.html is gone); the `counts` frame keeps the ring pick and the staff; it draws the grey outer ring now (the driver's R3: cfg.js of its ask)
  { file: 'circle_exercise_hear_distance.html', template: 'circle-exercise.template.html', ask: 'hear-distance', frame: 'hear', grey: true, title: 'Exercise: hear the distance' },   // 2026-12-16-1168 (circle-family step 4): built from the one exercise template too (ex7.template.html is gone); the `hear` frame keeps the wheel and writes its own exports line; its piano voice and ring core are pulled in by its core.js                  // 2026-11-25-1041: pick two keys and hear how far apart they sound, then which of two pairs is closer
  { file: 'circle_history_timeline.html', template: 'timeline.template.html', title: 'Timeline: the circle of fifths through history' },     // 2026-11-30-1077
];
/** 2026-12-11-1146 (circle-family step 2): the places of circle-exercise.template.html where an exercise's own text goes: the slot (the template's `@@ASK_<NAME>@@` line) and the file of that text in exercise/<ask>/. An empty file leaves the slot's line out. */
export const EXERCISE_SLOTS = { CSS: 'css.css', MARKUP: 'markup.html', INTRO: 'intro.js', CORE: 'core.js', EXPORTS_A: 'exports-a.js', EXPORTS_B: 'exports-b.js', EXPORTS_C: 'exports-c.js', WHEEL: 'wheel.js', CLOCK: 'clock.js', TILE: 'tile.js', APPLY: 'apply.js', RHEAD: 'render-head.js', RLOOP: 'render-loop.js', RBANK: 'render-bank.js', START: 'start.js', CFG: 'cfg.js', PAGE: 'page.js' };   // 2026-12-14-1154: PAGE, the page's own variables right after "the page" comment (an empty file for the ring exercises, whose `state` the template owns)
/**
 * 2026-12-14-1154 (circle-family step 3): the template's optional parts, as whole-line `<!-- name BEGIN/END -->` blocks, and which of them each FRAME keeps. A record names its frame (`frame`, default `ring`).
 *   ring    the note strip + bank + the ring pick: the three ring exercises (build the middle ring, the inner ring, the augmented ring)
 *   counts  the ring pick and the staff, no strip or bank: the signature counts exercise
 *   levels  levels, score and the staff, no ring pick: signature to key
 *   plain   levels and score, no staff: neighbours
 *   notes   levels, score and the staff, no wheel: key to signature (2026-12-16-1168)
 *   hear    the wheel and no other optional part but the random source and the dom helpers, with its own exports line: hear the distance (2026-12-16-1168)
 * Blocks: ring (the ring css, core, pick, page and its export line) · bank (the note strip, the bank, their css, view and export line) · say (the hidden prompt and the feedback line) · rng (the random source) · state (the `state` variable the ring
 * exercises share) · dom (`NS`, `$`, `el`, when no scale view brings them) · wheel (the wheel view) · stdexports (the usual first line of the node exports) · staff (the scale view and the staff) · excore (the levels / score core of the older exercises) · loop (the twelve-sector loop of render; the others write their own).
 */
export const EXERCISE_FRAMES = {
  ring:    { ring: true,  bank: true,  say: true,  rng: true,  state: true,  dom: true,  staff: false, excore: false, loop: true,  wheel: true,  stdexports: true },
  counts:  { ring: true,  bank: false, say: true,  rng: false, state: false, dom: false, staff: true,  excore: false, loop: true,  wheel: true,  stdexports: true },
  levels:  { ring: false, bank: false, say: false, rng: true,  state: false, dom: false, staff: true,  excore: true,  loop: false, wheel: true,  stdexports: true },
  plain:   { ring: false, bank: false, say: false, rng: true,  state: false, dom: true,  staff: false, excore: true,  loop: false, wheel: true,  stdexports: true },
  notes:   { ring: false, bank: false, say: false, rng: true,  state: false, dom: false, staff: true,  excore: true,  loop: false, wheel: false, stdexports: true },
  hear:    { ring: false, bank: false, say: false, rng: true,  state: false, dom: true,  staff: false, excore: false, loop: false, wheel: true,  stdexports: false },
};
/** The template text of a gadget: its template file, and for a record with an `ask` every slot filled from that ask's own files (the question core is a partial: the rules of the two exercises really differ; the page frame is written once). */
export function templateOf(f) {
  let t = rd(f.template);
  if (!f.ask) return t;
  const unknown = [...t.matchAll(/^@@ASK_(\w+)@@$/gm)].map((m) => m[1]).filter((n) => !(n in EXERCISE_SLOTS));
  if (unknown.length) throw new Error(`${f.template}: unknown slot(s) ${unknown.join(', ')}`);
  for (const [slot, file] of Object.entries(EXERCISE_SLOTS)) {
    const line = `@@ASK_${slot}@@\n`;
    if (!t.includes(line)) throw new Error(`${f.template}: no slot ${slot}`);
    t = t.replace(line, () => fs.readFileSync(path.join(T, 'exercise', f.ask, file), 'utf8'));
  }
  return t;
}
// 2026-11-30-1066: the three ring exercises (the templates with ring.css) leave out the shared head's red focus rule: there red marks the asked key alone, and ring.css gives the keyboard's place its own look.
const RED_FOCUS = '  .seg:focus path { stroke: var(--accent); stroke-width: 3; }\n';
const headFor = (t) => { const head = rd('head.html'); if (!t.includes('@@RING_CSS@@')) return head; if (!head.includes(RED_FOCUS)) throw new Error('head.html: the red focus rule the ring files leave out is gone'); return head.replace(RED_FOCUS, ''); };
const fill = (t, f, p) => t                                                                                       // p: the Scales player's blocks (the generator core's reader)
  .replace('@@HEAD@@', () => headFor(t))
  .replace('@@TITLE@@', () => f.title)
  .replace('@@PRELUDE@@', () => p.prelude())
  .replace('@@SCALE_CORE@@', () => p.block('scale core'))
  .replace('@@PIANO_VOICE@@', () => p.block('piano voice'))
  .replace('@@SCALE_VIEW@@', () => p.block('scale view'))
  .replace('@@CIRCLE_CORE@@', () => rd('circle-core.js'))
  .replace('@@CIRCLE_EXERCISE_CORE@@', () => rd('circle-exercise-core.js'))
  .replace('@@CIRCLE_WHEEL@@', () => rd('circle-wheel-view.js'))
  .replace('@@RING_CORE@@', () => rd('circle-ring-core.js'))
  .replace('@@RING_PAGE@@', () => rd('circle-ring-page.js'))
  .replace('@@RING_CSS@@', () => rd('ring.css'))
  .replace('@@RING_PICK@@', () => rd('circle-ring-pick.js'))
  .replace('@@STRIP_CORE@@', () => rd('circle-strip-core.js'))
  .replace('@@STRIP_VIEW@@', () => rd('circle-strip-view.js'))
  .replace('@@STRIP_CSS@@', () => rd('strip.css'))
  .replace('@@STRIP_HTML@@', () => rd('strip.html'))
  .replace('@@NECK_CORE@@', () => rd('circle-neck-core.js'))                                                    // 2026-12-03-1090: the explorer's instrument switch
  .replace('@@NECK_VIEW@@', () => rd('circle-neck-view.js'))
  .replace('@@CIRCLE_DIM_CORE@@', () => rd('circle-dim-core.js'))                                              // 2026-12-10-1140: the diminished ring, in the variant only
  .replace('@@CIRCLE_DIM_VIEW@@', () => rd('circle-dim-view.js'));
// 2026-12-10-1140: a template's `dim` blocks are kept for a record with `dim: true` and dropped whole (marker lines and all) for every other, so the explorer is byte for byte what it was.
const blocks = (t, f) => {
  // 2026-12-28-1309: the explorer (`rings: true`) has both rings and its line says which (#ring=diminished): it keeps the `dim` blocks too, without the variant's own mount of the wheel.
  const mount = /<!-- dim BEGIN -->\n  var segs = [^\n]*\n<!-- dim END -->\n/, both = f.rings === true, u = both ? t.replace(mount, '') : t; if (both && u === t) throw new Error(`${f.file}: the variant's mount of the wheel is not in the template`);
  let out = u.includes('<!-- dim BEGIN -->') ? optional(u, 'dim', both || f.dim === true) : u;
  out = out.replace('@@DIM_ASKED@@', () => both ? 'DIM && ' : '').replace('@@DIM_PAINT@@', () => both ? ' if (!DIM) return;' : '');
  if (out.includes('<!-- grey BEGIN -->')) out = optional(out, 'grey', f.grey === true);   // 2026-12-23-1234: the grey outer ring is for the record that says `grey: true` (the explorer); the diminished page (dim: true) keeps its own outer ring and its bytes
  if (f.ask) {   // 2026-12-14-1154: the exercise template's parts the record's frame keeps (the others are dropped whole, marker lines and all)
    const frame = EXERCISE_FRAMES[f.frame ?? 'ring'];
    if (!frame) throw new Error(`${f.file}: unknown frame ${f.frame}`);
    for (const [name, keep] of Object.entries(frame)) out = optional(out, name, keep);
  }
  return out;
};
// 2026-11-30-1078: the dark theme is the last style of every page, after the caption's own (which the caption step puts into the body): it goes in just before </body>.
// A line of dark.css marked /*ring*/ is only for the pages with ring.css (their keyboard place is blue, not red); /*strip*/ only for the pages with the note strip. 1140: /*dim*/ only for the page whose template, with its blocks applied, keeps the diminished ring (one dark block per file, widget-theme-1081).
const PART_OF = { '/*ring*/': '@@RING_CSS@@', '/*strip*/': '@@STRIP_CSS@@', '/*neck*/': '@@NECK_VIEW@@', '/*dim*/': '@@CIRCLE_DIM_VIEW@@' };
// 2026-12-23-1234: the record that says `grey: true` takes dark-extra.css (the grey ring's dark look) into its dark block; any other page is as it was.
const withDark = (html, template, f) => withDarkTheme(html, darkTheme(rd('dark.css'), (mark) => template.includes(PART_OF[mark]), f.grey === true ? rd('dark-extra.css') : ''));
/** 2026-12-10-1141: one circle gadget's text from its template: the shared blocks in, the caption of captions.json inside the figure, the dark theme last, the header line after the doctype. Pure apart from reading its inputs. */
export function buildCircleGadget(vaultRoot, f) {
  const p = playerBlocks(fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8'));
  const t = blocks(templateOf(f), f);
  const out = withDark(withCaption(vaultRoot, `circle_of_fifths/resources/html/${f.file}`, withSpelling(fill(t, f, p) + '\n'), readCaptions(vaultRoot)), t, f);   // the caption inside the figure (2026-11-19-0940)
  if (/@@\w+@@/.test(out)) throw new Error(`${f.file}: a placeholder is left`);
  const menued = f.rings ? withUseCases(out.replace('.exec(location.hash), DIM = ', '.exec(HASH), DIM = '), [['', 'Major and minor keys'], ['ring=diminished', 'With the diminished chords'], [EXERCISE, 'Exercise: add the sharps and flats'], ...RING_USES]) : out;          // 2026-12-28-1315
  const pageOf = (ask) => buildCircleGadget(vaultRoot, CIRCLE_FILES.find((c) => c.ask === ask));
  const page = f.rings ? withRings(withExercise(menued, pageOf('signature-counts')), RINGS.map((r) => pageOf(r.ask))) : menued;          // 2026-12-30-1333 and 1336: the exercises are settings of the wheel
  return withDevPanel(withGeneratedHeader(withoutDeadStaffRule(page), CIRCLE_SCRIPT, `scripts/dev/templates/circle/${f.template}`), `circle_of_fifths/resources/html/${f.file}`);
}
if (isMain(import.meta.url)) {   // 2026-12-10-1141: importing this file writes nothing; running it writes the files
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), also = take('--also').map(expand);
  for (const root of [vault, ...also]) {
    for (const f of CIRCLE_FILES) { const text = buildCircleGadget(vault, f), out = writePage(root, `circle_of_fifths/resources/html/${f.file}`, text); console.log(`wrote ${out} (${text.length} bytes)`); }
  }
}
