// 2026-12-10-1137 (Part A): A RANDOM BUTTON in the "Play and reorder a progression" gadget (chord_progressions/resources/html/progression_play_and_reorder.html), and in that gadget only. The four progression gadgets are one engine written by
// scripts/dev/make-progression-gadget.mjs; the config line `var CFG` says which optional pieces a page has, and `"random": true` is a new one (an optional `random` block of the template: the button in the control row and the script that
// answers it). Random replaces the progression by one of the SAME number of steps, each step a random one of the key's seven chords, never the same chord twice in a row; it is silent, and a sound that is playing stops. The marks, the readout,
// the select and the key stay in step as they do after a drag. The other three gadgets are byte for byte what they were (P3, pinned by SHA-256 below). The page runs in happy-dom with a Web Audio stub, as the 1130 test does; the random source is
// the page's `window.__random` (injected here, Math.random in the browser), as `window.__schedule` is injected for the timers. What Chrome paints (700 px, the heights) is measured by scripts/dev/measure-progression-random-1137.ts.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { gadgetSha } from './test-support/gadget-shas.ts';
import { GENERATED_HEADER, PROGRESSION_FILES as ALL_PROGRESSION_FILES, PROGRESSION_GADGETS, buildProgressionGadget } from '../scripts/dev/make-progression-gadget.mjs';
import { pagePath } from '../scripts/dev/retired-pages.mjs';          // 1356: the five pages are kept copies; progression_wheel.html holds the same engine (progression-wheel-page-1356.test.ts)
// 2026-12-10-1139 (deliberate): a fifth, FREE variant has its own Random (src/progression-free-1139.test.ts); this file is about the four KEY variants.
const PROGRESSION_FILES = ALL_PROGRESSION_FILES.filter((f: string) => (PROGRESSION_GADGETS[f].cfg.scope ?? 'key') === 'key');
/** 1139 (deliberate): every generated file starts with the one header line after the doctype; the pins below are of the file WITHOUT it (the bytes 1130 / 1132 / 1137 shipped). */
const unheaded = (h: string): string => h.replace(`${GENERATED_HEADER}\n`, '');

const BUNDLE = process.env.PROG_TEST_BUNDLE ?? path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const DIR = 'chord_progressions/resources/html/';
const [ON_WHEEL, JOBS, REORDER, CADENCES] = [DIR + 'progression_on_the_wheel.html', DIR + 'progression_jobs_on_the_wheel.html', DIR + 'progression_play_and_reorder.html', DIR + 'progression_cadences_on_the_wheel.html'];
const read = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const bodyOf = (h: string): string => h.slice(h.indexOf('<body>'), h.indexOf('<script>'));
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
const g = (): any => pureOf(scriptOf(read(REORDER)));
const plain = (x: unknown): any => JSON.parse(JSON.stringify(x));                                       // the pure harness runs in its own realm: compare plain data

type Page = { win: any; doc: any; audio: ReturnType<typeof audioStub>; timers: Array<{ fn: () => void; ms: number; id: number; live: boolean }>; errors: string[] };
function page(file: string = REORDER, random?: () => number): Page {
  const win: any = new Window({ url: 'https://localhost/', settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  const audio = audioStub(), timers: Page['timers'] = [], errors: string[] = [];
  win.document.write(read(file).replace(/<script>[\s\S]*?<\/script>/, ''));
  win.document.getElementById('wheel').getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300 });
  win.AudioContext = audio.Ctx; win.__schedule = (fn: () => void, ms: number) => { timers.push({ fn, ms, id: timers.length + 1, live: true }); return timers.length; }; win.__unschedule = (id: number) => { if (timers[id - 1]) timers[id - 1].live = false; };
  if (random) win.__random = random;
  win.addEventListener('error', (e: any) => errors.push(String(e.message)));
  const run = new Function('window', 'document', 'module', scriptOf(read(file))); run.call(win, win, win.document, undefined);
  return { win, doc: win.document, audio, timers, errors };
}
const click = (win: any, el: any): void => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
const change = (win: any, el: any, value: string): void => { el.value = value; el.dispatchEvent(new win.Event('change', { bubbles: true })); };
const markEls = (doc: any): any[] => [...doc.querySelectorAll('#marks .mark')];
const numeralsOf = (doc: any): string[] => markEls(doc).map((m: any) => m.getAttribute('data-numeral'));
/** A random source that hands out `values` in order (and round again). */
const seq = (...values: number[]): (() => number) => { let i = 0; return () => values[i++ % values.length]; };
/** A small deterministic generator (an LCG) for the sweep: the same sequence every run. */
const lcg = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const SEVEN = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];

// P3: the three other gadgets are byte for byte what 1130 / 1132 wrote (the SHA-256 of the file as it was in the vault at 65a862d and in the bundle at 7fe9b3a). A deliberate change of the engine moves these three numbers, in the same commit, said so.
// 2026-12-10-1142 (deliberate): B (two marks on one seat 18 apart, was 15), C.1 ("Your own", "(dragged)" only after a drag) and C.2 (the panel spans the frame) change
// the one template, so every progression file moved; the values below are 1142's bytes (minus the header line). Before 1142: ON_WHEEL b805a0f7e252, JOBS f4e6138eee65, CADENCES 6df174ef29da.
const P3: Record<string, string> = {
  [ON_WHEEL]: gadgetSha(ON_WHEEL).minusHeader, [JOBS]: gadgetSha(JOBS).minusHeader, [CADENCES]: gadgetSha(CADENCES).minusHeader,   // 2026-12-13-1147 (B): the pins are rows of the ONE table src/test-support/gadget-shas.json (minus-header), not numbers kept here
};

test('1137 (a): ONE Random button, in the "Play and reorder" gadget only, in the control row with Play and the step buttons, named by its visible word (no title, no aria-label); the config says so in that gadget only', () => {
  const has = (f: string): number => [...bodyOf(read(f)).matchAll(/id="random"/g)].length;
  assert.deepEqual(PROGRESSION_FILES.map(has), [0, 0, 1, 0], 'one button in the reorder gadget, none in the other three');
  assert.deepEqual(PROGRESSION_FILES.map((f) => 'random' in PROGRESSION_GADGETS[f].cfg), [false, false, true, false]); assert.equal(PROGRESSION_GADGETS[REORDER].cfg.random, true);
  const { doc } = page(REORDER), b = doc.getElementById('random');
  assert.equal(b.tagName, 'BUTTON'); assert.equal(b.textContent, 'Random'); assert.equal(b.getAttribute('type'), 'button');
  assert.equal(b.getAttribute('title'), null); assert.equal(b.getAttribute('aria-label'), null); assert.equal(b.getAttribute('aria-labelledby'), null, 'the visible word is the name');
  const row = b.closest('.fields'); for (const id of ['play', 'stop', 'less', 'more']) assert.ok(row.contains(doc.getElementById(id)), `${id} is in the same row as Random`);
  assert.equal(doc.getElementById('prog').closest('.fields').contains(b), false, 'the first row (key, progression) is as it was');
  for (const f of PROGRESSION_FILES) { assert.doesNotMatch(read(f), /<!-- random (BEGIN|END) -->/, 'no marker line is left'); assert.doesNotMatch(read(f), /@@\w+@@/); assert.doesNotMatch(read(f), /\stitle="/, f); }
  assert.equal(page(ON_WHEEL).doc.getElementById('random'), null); assert.equal(page(JOBS).doc.getElementById('random'), null); assert.equal(page(CADENCES).doc.getElementById('random'), null);
});

test('1137 P3: the other three gadgets are byte for byte what they were, and they are the generator\'s output; the reorder gadget\'s engine is the same text as theirs once its Random block is left out', () => {
  for (const f of [ON_WHEEL, JOBS, CADENCES]) { assert.equal(sha(unheaded(read(f))), P3[f], `${f} must not change (apart from the 1139 header line)`); assert.equal(read(f), buildProgressionGadget(BUNDLE, f)); assert.doesNotMatch(read(f), /__random|Math\.random|randomNumerals/); }
  assert.equal(read(REORDER), buildProgressionGadget(BUNDLE, REORDER), 'regenerate: node scripts/dev/make-progression-gadget.mjs --also assets/vaults/music-theory');
  const engine = (h: string): string => scriptOf(h).replace(/^ {2}var CFG = .*$/m, '  var CFG = <config>;');
  const without = buildProgressionGadget(BUNDLE, REORDER, { random: false });
  assert.equal(engine(without), engine(read(ON_WHEEL)), 'the reorder gadget minus the flag carries the first gadget\'s engine');
  assert.notEqual(engine(read(REORDER)), engine(without)); assert.match(read(REORDER), /__random/); assert.doesNotMatch(without, /__random|id="random"/);
});

test('1137 (b): Random keeps the number of steps (1 to 8), every step is one of the key\'s seven chords, no two neighbours are the same chord (300 presses of a seeded source, every step count, three keys)', () => {
  const seen = new Set<string>(), distinct = new Set<string>(), firsts = new Set<string>();
  for (const key of ['0', '1', '7']) for (let steps = 1; steps <= 8; steps++) {
    const { win, doc } = page(REORDER, lcg(1000 + steps * 31 + +key)); change(win, doc.getElementById('key'), key);
    while (numeralsOf(doc).length < steps) click(win, doc.getElementById('more')); while (numeralsOf(doc).length > steps) click(win, doc.getElementById('less'));
    for (let press = 0; press < 12; press++) {
      click(win, doc.getElementById('random')); const n = numeralsOf(doc);
      assert.equal(n.length, steps, `${steps} steps stay ${steps}`); assert.equal(doc.getElementById('key').value, key, 'the key is not touched');
      for (const x of n) { assert.ok(SEVEN.includes(x), x); seen.add(x); }
      for (let i = 1; i < n.length; i++) assert.notEqual(n[i], n[i - 1], `no equal neighbours: ${n.join(' ')}`);
      distinct.add(n.join(' ')); firsts.add(n[0]);
    }
  }
  assert.equal(seen.size, 7, 'non-vacuity: over the sweep all seven chords turn up'); assert.equal(firsts.size, 7, 'and each one can start a progression'); assert.ok(distinct.size > 100, `the presses are different progressions (${distinct.size})`);
});

test('1137 (b): the injected source decides exactly: n draws, the first step floor(r x 7), every later step one of the six other chords (so a constant source gives I ii I ii and vii° vi vii° vi)', () => {
  const run = (r: () => number, steps = 4): string => { const { win, doc } = page(REORDER, r); while (numeralsOf(doc).length > steps) click(win, doc.getElementById('less')); click(win, doc.getElementById('random')); return numeralsOf(doc).join(' '); };
  assert.equal(run(seq(0)), 'I ii I ii'); assert.equal(run(seq(0.999999)), 'vii° vi vii° vi'); assert.equal(run(seq(0.5)), 'IV V IV V');
  assert.equal(run(seq(0, 0.55, 0.7, 0.55)), 'I V vi IV', 'I; then the 4th of the six others (V); then the 5th (vi); then the 4th (IV)'); assert.equal(run(seq(0.2, 0.9), 2), 'ii vii°');
  let draws = 0; run(() => { draws++; return 0.3; }); assert.equal(draws, 4, 'one draw per step'); run(() => { draws++; return 0.3; }, 1); assert.equal(draws, 5, 'and one step is one draw');
  assert.equal(run(seq(1, NaN, -1, 2)).split(' ').every((x) => SEVEN.includes(x)), true, 'a bad source cannot make a step that is no chord');
  assert.equal(run(seq(0.3), 1), 'iii', 'a one-step progression is one chord of the key');
});

test('1137 (c): the press is silent and stops a sound that is playing: nothing is made or played, the Stop button goes off, the timers are cancelled, the lit mark is cleared', () => {
  const { win, doc, audio, timers, errors } = page(REORDER, lcg(7)), nodes = JSON.stringify(audio.nodes);
  for (let i = 0; i < 5; i++) click(win, doc.getElementById('random'));
  assert.equal(audio.osc.length, 0); assert.equal(audio.all.length, 0); assert.equal(JSON.stringify(audio.nodes), nodes, 'no audio node was even made'); assert.equal(doc.getElementById('stop').disabled, true); assert.equal(timers.length, 0, 'no timer was set');
  click(win, doc.getElementById('play')); const notes = audio.osc.length; assert.ok(notes >= 12); assert.equal(doc.getElementById('stop').disabled, false); assert.ok(timers.some((t) => t.live));
  timers.find((t) => t.live)!.fn(); assert.ok(markEls(doc).some((m: any) => / now/.test(m.getAttribute('class'))), 'a mark is lit while it sounds');
  click(win, doc.getElementById('random'));
  assert.equal(doc.getElementById('stop').disabled, true, 'the sound stopped'); assert.ok(timers.every((t) => !t.live), 'every timer is cancelled'); assert.equal(markEls(doc).filter((m: any) => / now/.test(m.getAttribute('class'))).length, 0, 'no mark is lit');
  assert.equal(audio.osc.length, notes, 'and the press played nothing'); assert.deepEqual(errors, []);
});

test('1137: the page follows the new progression as it follows a drag: the marks, their seats in the key, the readout of chord names, the select (a preset when it is one, else "Your own": 1142 C.1, nothing was dragged), the announcement; Play, plus and minus then use the new steps', () => {
  const c = g(); const { win, doc, audio, timers } = page(REORDER, seq(0, 0.55, 0.7, 0.55));
  change(win, doc.getElementById('key'), '1');                                                          // G major
  click(win, doc.getElementById('random')); const ids = numeralsOf(doc); assert.deepEqual(ids, ['I', 'V', 'vi', 'IV']);
  assert.equal(doc.getElementById('prog').value, 'I-V-vi-IV', 'it came out as a preset: the select shows that preset'); assert.equal(doc.getElementById('chords').textContent, 'G, D, Em, C.');
  const want = plain(c.pgChords(1, c.pgParse(ids.join(' ')).numerals)); assert.deepEqual(markEls(doc).map((m: any) => [m.getAttribute('data-ring'), +m.getAttribute('data-sector'), m.getAttribute('data-root')]), want.map((x: any) => [x.ring, x.sector, x.root]));
  assert.match(doc.getElementById('sr').textContent, /^Random progression\. G major, then D major, then E minor, then C major\./);
  const r2 = page(REORDER, seq(0.5)); click(r2.win, r2.doc.getElementById('random')); assert.deepEqual(numeralsOf(r2.doc), ['IV', 'V', 'IV', 'V']);
  assert.equal(r2.doc.getElementById('prog').value, 'own'); assert.equal(r2.doc.getElementById('prog').options[r2.doc.getElementById('prog').selectedIndex].textContent, 'Your own');   // 1142 C.1 (deliberate): was "Your own (dragged)" after Random assert.equal(r2.doc.getElementById('chords').textContent, 'F, G, F, G.');
  click(r2.win, r2.doc.getElementById('more')); assert.deepEqual(numeralsOf(r2.doc), ['IV', 'V', 'IV', 'V', 'I']); click(r2.win, r2.doc.getElementById('less')); click(r2.win, r2.doc.getElementById('less')); assert.equal(numeralsOf(r2.doc).length, 3);
  const n = r2.audio.osc.length; click(r2.win, r2.doc.getElementById('play')); const plan = plain(c.pgPlan(c.pgChords(0, c.pgParse(numeralsOf(r2.doc).join(' ')).numerals)));
  assert.deepEqual(r2.audio.osc.slice(n).map((hz) => Math.round(hz * 100) / 100), plan.map((x: any) => Math.round(c.midiToHz(x.midi) * 100) / 100), 'Play sounds the random progression');
  void audio; void timers;
});
