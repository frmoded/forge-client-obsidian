// 2026-12-09-1130: THE PROGRESSION WHEEL WITH DRAGGABLE NUMBERS, one engine, four gadgets (chord_progressions/resources/html/progression_on_the_wheel.html, progression_jobs_on_the_wheel.html, progression_play_and_reorder.html, progression_cadences_on_the_wheel.html),
// all written by scripts/dev/make-progression-gadget.mjs from scripts/dev/templates/progressions/progression-on-the-wheel.template.html and one config line each. The pure rules (which seat plays which numeral, the arrow keys' walk, the cadence sentences) run in Node from the
// shipped file; the page runs in happy-dom with a Web Audio stub and a wheel whose rectangle is 300 x 300 (so a client point IS a wheel point). What Chrome paints (real pointer events, touch, the heights, contrast, no scroll) is measured by
// scripts/dev/measure-progression-wheels-1130.mjs. The 1128 test (progression-wheel-1128.test.ts) still pins the first gadget's old behaviour: every line of it holds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { PROGRESSION_FILES as ALL_PROGRESSION_FILES, PROGRESSION_GADGETS, buildProgressionGadget } from '../scripts/dev/make-progression-gadget.mjs';
import { accessibleName } from './test-support/accessible-name.ts';   // 2026-12-17-1179: a seat's or mark's name is the hidden span it points at: these tests read the NAME
import { pagePath } from '../scripts/dev/retired-pages.mjs';          // 1356: the five pages are kept copies; progression_wheel.html holds the same engine (progression-wheel-page-1356.test.ts)
// 2026-12-10-1139 (deliberate): the generator also writes a fifth, FREE variant (no key; src/progression-free-1139.test.ts pins it). Every line of this file is about the KEY variants, so it reads the four of them.
const PROGRESSION_FILES = ALL_PROGRESSION_FILES.filter((f: string) => (PROGRESSION_GADGETS[f].cfg.scope ?? 'key') === 'key');

const BUNDLE = process.env.PROG_TEST_BUNDLE ?? path.resolve(import.meta.dirname, '../assets/vaults/music-theory');         // a test of the test: PROG_TEST_BUNDLE=<an older bundle> must make these red
const DIR = 'chord_progressions/resources/html/';
const [ON_WHEEL, JOBS, REORDER, CADENCES] = [DIR + 'progression_on_the_wheel.html', DIR + 'progression_jobs_on_the_wheel.html', DIR + 'progression_play_and_reorder.html', DIR + 'progression_cadences_on_the_wheel.html'];
const read = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const g = (f: string = ON_WHEEL): any => pureOf(scriptOf(read(f)));
const plain = (x: unknown): any => JSON.parse(JSON.stringify(x));
const SECTOR: Record<string, number> = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F♯': 6, 'D♭': 7, 'A♭': 8, 'E♭': 9, 'B♭': 10, F: 11 };

test('the four files are the generator\'s output, listed once, and their engine is one text: only the config line, the optional rows and the title differ', () => {
  assert.deepEqual(PROGRESSION_FILES, [ON_WHEEL, JOBS, REORDER, CADENCES]);
  for (const f of PROGRESSION_FILES) assert.equal(read(f), buildProgressionGadget(BUNDLE, f), `regenerate: node scripts/dev/make-progression-gadget.mjs --also assets/vaults/music-theory (${f})`);
  const engine = (f: string): string => scriptOf(read(f)).replace(/^ {2}var CFG = .*$/m, '  var CFG = <config>;');
  for (const f of [JOBS, CADENCES]) assert.equal(engine(f), engine(ON_WHEEL), `${f} carries the same engine as the first gadget`);
  // 2026-12-10-1137 (deliberate): the reorder gadget now also carries the optional `random` block (a Random button and its script; src/progression-random-1137.test.ts pins it and pins the other three gadgets byte for byte). Without the flag it is the first gadget's engine again.
  assert.equal(scriptOf(buildProgressionGadget(BUNDLE, REORDER, { random: false })).replace(/^ {2}var CFG = .*$/m, '  var CFG = <config>;'), engine(ON_WHEEL), `${REORDER} minus its Random block carries the same engine as the first gadget`);
  for (const f of PROGRESSION_FILES) assert.equal([...scriptOf(read(f)).matchAll(/^ {2}var CFG = /gm)].length, 1, 'one config line');
  const titles = PROGRESSION_FILES.map((f) => /<title>([^<]*)<\/title>/.exec(read(f))![1]);
  assert.deepEqual(titles, ['A progression on the wheel', 'The jobs of the chords on the wheel', 'Play and reorder a progression', 'Four ways to end a progression']);
  assert.equal(new Set(titles).size, 4);
});

test('the words: no tooltip (no title attribute), no emoji, no plugin words, no network, nothing stored; every control has a label; the caption is inside the figure; one dark block, the last style', () => {
  for (const f of PROGRESSION_FILES) {
    const h = read(f), body = h.slice(h.indexOf('<body>'), h.indexOf('<script>'));
    assert.doesNotMatch(h, /\stitle="/, f); assert.doesNotMatch(h, /\p{Extended_Pictographic}/u, 'no emoji'); assert.doesNotMatch(h, /style_guide|\bforge\b|forge[-_]|quiz/i);
    assert.doesNotMatch(h, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|importScripts|EventSource)\b/); assert.doesNotMatch(h, /\b(src|href)=/i); assert.doesNotMatch(h, /@import|url\(/); assert.doesNotMatch(h, /localStorage|sessionStorage|document\.cookie/);
    assert.deepEqual([...h.matchAll(/https?:\/\/[^\s"')]+/g)].map((m) => m[0]), ['http://www.w3.org/2000/svg']);
    for (const id of ['key', 'prog']) assert.match(body, new RegExp(`<label for="${id}">[^<]+</label>`), `${f}: ${id} has a label`);
    assert.match(body, /<button type="button" id="less" class="step" aria-label="Remove the last step">/); assert.match(body, /<button type="button" id="more" class="step" aria-label="Add a step">/);
    assert.match(body, /<button type="button" id="play">Play<\/button>/); assert.match(body, /<button type="button" id="stop" disabled>Stop<\/button>/);
    assert.doesNotMatch(h, /<div class="t">|<!-- caption BEGIN -->/, '2026-12-09-1132 (deliberate, reversing 2026-11-19 and 1129/1131): no caption block in the file; the page draws it');
    const dark = [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)].filter((m) => /@media \(prefers-color-scheme: dark\)\s*\{/.test(m[1])), all = [...h.matchAll(/<style>/g)];
    assert.equal(dark.length, 1); assert.ok(h.lastIndexOf('<style>') === h.indexOf(dark[0][0]), 'the dark block is the last style'); assert.ok(all.length >= 2);
  }
});

test('the optional rows: the written list only in the first gadget, the legend only in the jobs gadget, the move lines in the first two, the verdict line in all but the reorder gadget', () => {
  const has = (f: string, id: string): boolean => new RegExp(`id="${id}"`).test(read(f).slice(read(f).indexOf('<body>'), read(f).indexOf('<script>')));
  assert.deepEqual(PROGRESSION_FILES.map((f) => has(f, 'own')), [true, false, false, false]); assert.deepEqual(PROGRESSION_FILES.map((f) => has(f, 'legend')), [false, true, false, false]);
  assert.deepEqual(PROGRESSION_FILES.map((f) => has(f, 'moves')), [true, true, false, false]); assert.deepEqual(PROGRESSION_FILES.map((f) => has(f, 'verdict')), [true, true, false, true]);
  for (const f of PROGRESSION_FILES) { assert.doesNotMatch(read(f), /<!-- (typed|jobs|verdict|moves) (BEGIN|END) -->/, 'no marker line is left'); assert.doesNotMatch(read(f), /@@\w+@@/); }
});

test('each gadget\'s own choices (the config line): the start, the presets and their labels, as the prompt names them', () => {
  const c = (f: string) => PROGRESSION_GADGETS[f].cfg;
  assert.deepEqual(c(ON_WHEEL).presets.map((p: any) => p.text), ['ii V I', 'I IV V I', 'I vi IV V', 'I V vi IV', 'I IV vii° iii vi ii V I']); assert.equal(c(ON_WHEEL).start, 'ii-V-I'); assert.equal(c(ON_WHEEL).presets[4].label, 'the circle progression');
  assert.deepEqual(c(JOBS).presets.map((p: any) => p.text), ['I IV V I', 'I ii V I', 'I vi IV V']); assert.equal(c(JOBS).start, 'I-IV-V-I');
  assert.deepEqual(c(REORDER).presets.map((p: any) => p.text), ['I V vi IV', 'vi IV I V', 'I vi IV V']); assert.equal(c(REORDER).start, 'I-V-vi-IV');
  assert.deepEqual(c(CADENCES).presets.map((p: any) => p.text), ['I IV V I', 'I V IV I', 'I IV V', 'I IV V vi']); assert.equal(c(CADENCES).start, 'I-IV-V-I');
  assert.deepEqual(c(CADENCES).presets.map((p: any) => p.label), ['authentic: I IV V I', 'plagal: I V IV I', 'half: I IV V', 'deceptive: I IV V vi']);
  for (const f of PROGRESSION_FILES) assert.ok(c(f).presets.some((p: any) => p.id === c(f).start), 'the start is one of the presets');
});

// ---- the pure rules ----------------------------------------------------------------------------------------------------------------------------------------
test('the six seats of every key: the seat a numeral sits on is the seat the wheel puts its chord on (all 12 keys, six numerals), and a ring and sector that is no seat of the key is -1', () => {
  const c = g();
  for (let s = 0; s < 12; s++) for (const n of c.PG_NUMERALS.filter((x: any) => x.id !== 'vii°')) {
    const ch = c.pgChord(s, n), seat = c.pgSeatOf(n.id); assert.ok(seat >= 0, n.id);
    assert.equal(c.pgSeatAt(s, ch.ring, ch.sector), seat, `${n.id} in sector ${s}`); assert.equal(plain(c.pgNumeralOfSeat(seat)).id, n.id);
  }
  assert.equal(c.pgSeatOf('vii°'), -1);
  for (let s = 0; s < 12; s++) {
    const found = new Set<number>(); let seats = 0;
    for (const ring of ['major', 'minor']) for (let k = 0; k < 12; k++) { const x = c.pgSeatAt(s, ring, k); if (x >= 0) { seats++; found.add(x); } }
    assert.equal(seats, 6, `key ${s} has exactly six seats`); assert.equal(found.size, 6);
  }
  // by hand, in C: outer F C G (IV I V), inner Dm Am Em (ii vi iii) = sectors 11, 0, 1
  assert.deepEqual(plain([['major', 11], ['major', 0], ['major', 1], ['minor', 1], ['minor', 0], ['minor', 11]].map(([r, k]: any) => c.pgSeatAt(0, r, k))), [0, 1, 2, 3, 4, 5]);
  assert.equal(c.pgSeatAt(0, 'major', 5), -1, 'B on the outer ring is the vii° root, not a seat'); assert.equal(c.pgSeatAt(0, 'major', 6), -1); assert.equal(c.pgSeatAt(0, 'minor', 5), -1); assert.equal(c.pgSeatAt(0, 'minor', 2), -1);
  assert.deepEqual(plain(c.PG_SEATS.map((x: any) => x.numeral)), ['IV', 'I', 'V', 'iii', 'vi', 'ii']);
});

test('the arrow keys: the right arrow walks IV I V iii vi ii and round again, the left arrow the other way; vii° (no seat) goes to the first seat on the right and the last on the left', () => {
  const c = g(), ids = (seat: number): string => c.PG_SEATS[seat].numeral;
  let s = c.pgSeatOf('IV'); const walk: string[] = []; for (let i = 0; i < 7; i++) { walk.push(ids(s)); s = c.pgNeighbour(s, 1); }
  assert.deepEqual(walk, ['IV', 'I', 'V', 'iii', 'vi', 'ii', 'IV']);
  s = c.pgSeatOf('IV'); assert.equal(ids(c.pgNeighbour(s, -1)), 'ii'); assert.equal(ids(c.pgNeighbour(c.pgSeatOf('I'), -1)), 'IV');
  assert.equal(ids(c.pgNeighbour(-1, 1)), 'IV'); assert.equal(ids(c.pgNeighbour(-1, -1)), 'ii');
  // every step is a move to a seat NEXT to it on the wheel: two sectors apart at most, in a ring or one ring across
  for (let i = 0; i < 6; i++) { const a = c.PG_SEATS[i], b = c.PG_SEATS[c.pgNeighbour(i, 1)]; assert.ok(Math.abs(a.off - b.off) <= 1, `${a.numeral} to ${b.numeral}`); }
});

test('how a progression ends: the four cadences by name, the stop on V, and what is none of them', () => {
  const c = g(), ends = (t: string) => c.pgCadence(plain(c.pgParse(t).numerals).map((n: any) => n.id));
  assert.equal(ends('I IV V I'), 'It ends V to I: an authentic cadence, the full stop.'); assert.equal(ends('I V IV I'), 'It ends IV to I: a plagal cadence, a softer full stop.');
  assert.equal(ends('I IV V'), 'It stops on V: a half cadence, a pause that asks for more.'); assert.equal(ends('I IV V vi'), 'It ends V to vi: a deceptive cadence, the ending that surprises.');
  assert.equal(ends('I'), 'One chord: no ending yet.'); assert.equal(ends('I ii'), 'It ends I to ii: not one of the four cadences here.'); assert.equal(ends('ii V I'), 'It ends V to I: an authentic cadence, the full stop.');
  for (const t of ['I IV V I', 'I V IV I', 'I IV V', 'I IV V vi', 'I ii', 'vi IV I V']) assert.ok(ends(t).length < 80, t);
});

test('the jobs: I and vi tonic, IV and ii subdominant, V and vii° dominant, iii none; a chord carries its job', () => {
  const c = g(); assert.deepEqual(plain(c.PG_JOBS), { I: 'tonic', vi: 'tonic', IV: 'subdominant', ii: 'subdominant', V: 'dominant', 'vii°': 'dominant' });
  assert.deepEqual(plain(c.pgChords(0, c.pgParse('I IV V iii').numerals).map((x: any) => x.job)), ['tonic', 'subdominant', 'dominant', '']);
});

// ---- the page, in happy-dom ---------------------------------------------------------------------------------------------------------------------------
type Page = { win: any; doc: any; audio: ReturnType<typeof audioStub>; timers: Array<{ fn: () => void; ms: number; id: number; live: boolean }> };
function page(file: string = ON_WHEEL): Page {
  const win: any = new Window({ url: 'https://localhost/', settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  const audio = audioStub(), timers: Page['timers'] = [];
  win.document.write(read(file).replace(/<script>[\s\S]*?<\/script>/, ''));
  win.document.getElementById('wheel').getBoundingClientRect = () => ({ left: -24, top: -24, width: 348, height: 348, right: 324, bottom: 324 });           // a client point is a wheel point (2026-12-20-1226: the box is 348 wide, the grey ring's 24 on every side; it was left 0, top 0, width 300)
  win.AudioContext = audio.Ctx; win.__schedule = (fn: () => void, ms: number) => { timers.push({ fn, ms, id: timers.length + 1, live: true }); return timers.length; }; win.__unschedule = (id: number) => { if (timers[id - 1]) timers[id - 1].live = false; };
  const run = new Function('window', 'document', 'module', scriptOf(read(file))); run.call(win, win, win.document, undefined);
  return { win, doc: win.document, audio, timers };
}
const change = (win: any, el: any, value: string): void => { el.value = value; el.dispatchEvent(new win.Event('change', { bubbles: true })); };
const typeIn = (win: any, el: any, value: string): void => { el.value = value; el.dispatchEvent(new win.Event('input', { bubbles: true })); };
const click = (win: any, el: any): void => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
const markEls = (doc: any): any[] => [...doc.querySelectorAll('#marks .mark')];
const marks = (doc: any): Array<[number, string, string, number, boolean]> => markEls(doc).map((m: any) => [+m.getAttribute('data-step'), m.getAttribute('data-numeral'), m.getAttribute('data-ring'), +m.getAttribute('data-sector'), m.getAttribute('data-hollow') === 'true']);
const numeralsOf = (doc: any): string => markEls(doc).map((m: any) => m.getAttribute('data-numeral')).join(' ');
const arrows = (doc: any): string[] => [...doc.querySelectorAll('#arrows .move')].map((m: any) => `${m.getAttribute('data-from')}>${m.getAttribute('data-to')}:${m.getAttribute('data-kind')}${m.getAttribute('class').includes('last') ? ':last' : ''}`);
const keyDown = (win: any, el: any, key: string): boolean => { const e = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; };
const WHEEL = { cx: 150, cy: 150 };
/** The client point of a ring and sector of the wheel (the 300 x 300 stand-in): the middle of the seat at the radius the marks use. */
const at = (ring: 'major' | 'minor', sector: number, r?: number): { x: number; y: number } => { const rr = r ?? (ring === 'major' ? 122 : 80), t = (sector * 30 - 90) * Math.PI / 180; return { x: WHEEL.cx + rr * Math.cos(t), y: WHEEL.cy + rr * Math.sin(t) }; };
const ptr = (win: any, el: any, type: string, p: { x: number; y: number }, extra: Record<string, unknown> = {}): void => { const e = new win.MouseEvent(type, { clientX: p.x, clientY: p.y, button: 0, bubbles: true, cancelable: true }); for (const [k, v] of Object.entries({ pointerId: 7, pointerType: 'mouse', ...extra })) Object.defineProperty(e, k, { value: v }); el.dispatchEvent(e); };
const centreOf = (m: any): { x: number; y: number } => { const c = m.querySelector('circle'); return { x: +c.getAttribute('cx'), y: +c.getAttribute('cy') }; };

test('each page starts as its config says: C major, the start preset, one numbered mark per step, the arrows, the readout; the key select has the 12 keys; no page error', () => {
  const want: Record<string, [string, string, string]> = { [ON_WHEEL]: ['ii V I', 'C major: 1 Dm, 2 G, 3 C.', 'Every move falls a fifth: a walk round the wheel.'], [JOBS]: ['I IV V I', 'C major: 1 C (tonic), 2 F (subdominant), 3 G (dominant), 4 C (tonic).', '2 of 3 moves fall a fifth, so this is not a walk round the wheel.'],
    [REORDER]: ['I V vi IV', 'C, G, Am, F.', ''], [CADENCES]: ['I IV V I', 'C major: 1 C, 2 F, 3 G, 4 C.', 'It ends V to I: an authentic cadence, the full stop.'] };
  for (const f of PROGRESSION_FILES) {
    const { doc } = page(f), [text, chords, verdict] = want[f];
    assert.equal(doc.getElementById('key').value, '0', f); assert.equal(doc.getElementById('key').options.length, 12); assert.equal(numeralsOf(doc), text, f); assert.equal(doc.getElementById('chords').textContent, chords, f);
    assert.equal(doc.getElementById('verdict')?.textContent ?? '', verdict, f); assert.equal(doc.querySelectorAll('#wheel .seg:not(.aug)').length, 24);   // 2026-12-20-1226: the twelve grey seats of the third ring are not seats of the page (outer-ring-grey-1226.test.ts)
    assert.equal(doc.querySelectorAll('#marks .mark[role="button"][tabindex="0"]').length, text.split(' ').length, 'every mark takes focus');
    assert.equal(doc.getElementById('prog').value, PROGRESSION_GADGETS[f].cfg.start); assert.equal([...doc.getElementById('prog').options].at(-1).textContent, f === ON_WHEEL ? 'Your own (written below)' : 'Your own');   // 1142 C.1 (deliberate): "(dragged)" only after a drag
    assert.equal(doc.querySelectorAll('#overlay[aria-hidden="true"]').length, 1, 'the drawn arrows are hidden from a screen reader; the marks are not (they are the controls)'); assert.equal(doc.querySelectorAll('#overlay .mark').length, 0);
  }
});

test('plain arrows, solid and dashed arrows, and the heavy last arrow: the first two gadgets draw a falling fifth solid and every other move dashed; the reorder and cadence gadgets draw every arrow plain; only the cadence gadget draws the last one heavy', () => {
  assert.deepEqual(arrows(page(ON_WHEEL).doc), ['1>2:fifth', '2>3:fifth']); { const p = page(JOBS); assert.deepEqual(arrows(p.doc), ['1>2:fifth', '2>3:other', '3>4:fifth']); }
  { const p = page(REORDER); assert.deepEqual(arrows(p.doc), ['1>2:plain', '2>3:plain', '3>4:plain']); assert.equal(p.doc.querySelectorAll('#arrows .arrow.other, #arrows .arrow.fifth').length, 0); }
  { const p = page(CADENCES); assert.deepEqual(arrows(p.doc), ['1>2:plain', '2>3:plain', '3>4:plain:last']); }
  for (const f of [ON_WHEEL, JOBS, REORDER]) { const p = page(f); change(p.win, p.doc.getElementById('prog'), p.doc.getElementById('prog').options[1].value); assert.equal(p.doc.querySelectorAll('#arrows .last').length, 0, f); }
  { const p = page(CADENCES); change(p.win, p.doc.getElementById('prog'), 'I-IV-V-I'); assert.deepEqual(arrows(p.doc), ['1>2:plain', '2>3:plain', '3>4:plain:last']); assert.ok(p.doc.querySelector('#arrows .arrow.last')); }
});

test('the cadence gadget: each preset\'s readout says how it ends, half stops on V', () => {
  const { win, doc } = page(CADENCES), say = (): string => doc.getElementById('verdict').textContent;
  change(win, doc.getElementById('prog'), 'I-V-IV-I'); assert.equal(say(), 'It ends IV to I: a plagal cadence, a softer full stop.'); assert.equal(numeralsOf(doc), 'I V IV I');
  change(win, doc.getElementById('prog'), 'I-IV-V'); assert.equal(say(), 'It stops on V: a half cadence, a pause that asks for more.'); assert.equal(markEls(doc).length, 3);
  change(win, doc.getElementById('prog'), 'I-IV-V-vi'); assert.equal(say(), 'It ends V to vi: a deceptive cadence, the ending that surprises.');
  assert.deepEqual([...doc.getElementById('prog').options].map((o: any) => o.textContent), ['authentic: I IV V I', 'plagal: I V IV I', 'half: I IV V', 'deceptive: I IV V vi', 'Your own']);   // 1142 C.1 (deliberate): "(dragged)" only after a drag
});

test('the reorder gadget: the readout is the chord names in order (C, G, Am, F; reordered: Am, F, C, G), in every key; no move lines, no verdict', () => {
  const { win, doc } = page(REORDER), line = (): string => doc.getElementById('chords').textContent;
  assert.equal(line(), 'C, G, Am, F.'); change(win, doc.getElementById('prog'), 'vi-IV-I-V'); assert.equal(line(), 'Am, F, C, G.'); assert.equal(numeralsOf(doc), 'vi IV I V');
  change(win, doc.getElementById('key'), '1'); assert.equal(line(), 'Em, C, G, D.'); assert.equal(doc.getElementById('moves'), null); assert.equal(doc.getElementById('verdict'), null);
  change(win, doc.getElementById('prog'), 'I-V-vi-IV'); change(win, doc.getElementById('key'), '7'); assert.equal(line(), 'D♭, A♭, B♭m, G♭.');
});

test('the jobs gadget: the seats of the key are coloured by their job (the six seats of the key, iii uncoloured), the colour follows the key, the readout and the seats name the job (colour is not the only cue), the legend has the three words', () => {
  const { win, doc } = page(JOBS), jobs = (): Record<string, string> => { const o: Record<string, string> = {}; for (const s of doc.querySelectorAll('#wheel .seg')) { const m = /job-(tonic|sub|dom)/.exec(s.getAttribute('class')); if (m) o[s.getAttribute('data-ring') + s.getAttribute('data-sector')] = m[1]; } return o; };
  assert.deepEqual(jobs(), { major0: 'tonic', minor0: 'tonic', major11: 'sub', minor11: 'sub', major1: 'dom' });
  assert.match(accessibleName(doc.querySelector('#wheel .seg.major[data-sector="1"]')), /, dominant, 1 sharp$/); assert.match(accessibleName(doc.querySelector('#wheel .seg.minor[data-sector="11"]')), /, subdominant$/); assert.doesNotMatch(accessibleName(doc.querySelector('#wheel .seg.minor[data-sector="1"]')), /tonic|dominant/);
  change(win, doc.getElementById('key'), '1'); assert.deepEqual(jobs(), { major1: 'tonic', minor1: 'tonic', major0: 'sub', minor0: 'sub', major2: 'dom' }); change(win, doc.getElementById('key'), '0');
  const legend = doc.getElementById('legend').textContent; assert.match(legend, /tonic: home/); assert.match(legend, /subdominant: the leaving/); assert.match(legend, /dominant: the pull/); assert.equal(doc.querySelectorAll('#legend .sw').length, 3);
  keyDown(win, markEls(doc)[0], 'ArrowRight'); keyDown(win, markEls(doc)[0], 'ArrowRight');       // I to V to iii
  assert.equal(numeralsOf(doc).split(' ')[0], 'iii'); assert.match(doc.getElementById('chords').textContent, /^C major: 1 Em, 2 F \(subdominant\)/, 'iii has no job word');
  assert.match(accessibleName(markEls(doc)[1]), /, subdominant\./); assert.match(accessibleName(markEls(doc)[2]), /, dominant\./);
  change(win, doc.getElementById('prog'), 'I-ii-V-I'); assert.equal(doc.getElementById('chords').textContent, 'C major: 1 C (tonic), 2 Dm (subdominant), 3 G (dominant), 4 C (tonic).');
});

test('a function-colour contrast check, in both themes: the words of the wheel (the ink) on each of the three tints, and the swatch borders, are at least 4.5:1 and 3:1', () => {
  const lum = (hex: string): number => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const ratio = (a: string, b: string): number => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const h = read(JOBS), light = ['#CFE8D3', '#D3E2F7', '#F6D8C2'], dark = ['#1E5636', '#233A5C', '#6B3A1B'];
  for (const t of light) { assert.ok(h.includes(t), t); assert.ok(ratio('#2B2B2B', t) >= 4.5, `ink on ${t}`); assert.ok(ratio('#666666', '#FDFCFA') >= 4.5); }
  for (const t of dark) { assert.ok(h.includes(t), t); assert.ok(ratio('#DCDCDC', t) >= 4.5, `ink on ${t}`); }
  assert.ok(ratio('#666666', '#FDFCFA') >= 3, 'the swatch border against the page, light'); assert.ok(ratio('#8F8F8F', '#1E1E1E') >= 3, 'dark');
});

// ---- the keyboard route ------------------------------------------------------------------------------------------------------------------------------------
test('keys: a mark takes focus, the right arrow moves its step to the next seat and the left arrow to the previous; the arrows, the readout, the written list and the select follow; the focus stays on the same step; vii° moves off its hollow mark', () => {
  const { win, doc } = page(ON_WHEEL), mk = (i: number) => markEls(doc)[i];
  assert.equal(keyDown(win, mk(2), 'ArrowRight'), true, 'the arrow key is taken (the page does not scroll)');                                         // step 3 is I: next seat is V
  assert.equal(numeralsOf(doc), 'ii V V'); assert.equal(doc.getElementById('own').value, 'ii V V'); assert.equal(doc.getElementById('prog').value, 'own'); assert.equal(doc.activeElement.getAttribute('data-step'), '3');
  assert.equal(doc.getElementById('chords').textContent, 'C major: 1 Dm, 2 G, 3 G.'); assert.deepEqual(arrows(doc), ['1>2:fifth']);                       // the same root twice: no arrow between them
  keyDown(win, mk(2), 'ArrowLeft'); keyDown(win, mk(2), 'ArrowLeft'); assert.equal(numeralsOf(doc), 'ii V IV', 'V back to I, then I back to IV'); assert.equal(doc.getElementById('prog').value, 'own');
  assert.deepEqual(marks(doc).map((m) => [m[2], m[3]]), [['minor', 11], ['major', 1], ['major', 11]]);
  keyDown(win, mk(0), 'ArrowLeft'); assert.equal(numeralsOf(doc), 'vi V IV', 'ii, one seat back, is vi');
  for (let i = 0; i < 6; i++) keyDown(win, markEls(doc)[0], 'ArrowRight'); assert.equal(numeralsOf(doc).split(' ')[0], 'vi', 'six steps round the six seats come home');
  change(win, doc.getElementById('prog'), 'circle'); assert.equal(markEls(doc)[2].getAttribute('data-hollow'), 'true'); keyDown(win, markEls(doc)[2], 'ArrowRight'); assert.equal(numeralsOf(doc).split(' ')[2], 'IV'); assert.equal(markEls(doc)[2].getAttribute('data-hollow'), 'false');
  change(win, doc.getElementById('prog'), 'circle'); keyDown(win, markEls(doc)[2], 'ArrowLeft'); assert.equal(numeralsOf(doc).split(' ')[2], 'ii');
  const before = numeralsOf(doc); for (const k of ['Tab', 'Enter', 'a', 'Home']) assert.equal(keyDown(win, markEls(doc)[0], k), false, k); assert.equal(numeralsOf(doc), before);
  { const e = new win.KeyboardEvent('keydown', { key: 'ArrowRight', ctrlKey: true, bubbles: true, cancelable: true }); markEls(doc)[0].dispatchEvent(e); assert.equal(numeralsOf(doc), before, 'a shortcut with Ctrl is not ours'); }
});

test('keys in the other gadgets: a step moved back onto a preset selects that preset again; the sentence for a screen reader names the step and the chord', () => {
  const { win, doc } = page(REORDER); keyDown(win, markEls(doc)[1], 'ArrowRight'); assert.equal(doc.getElementById('prog').value, 'own'); keyDown(win, markEls(doc)[1], 'ArrowLeft'); assert.equal(doc.getElementById('prog').value, 'I-V-vi-IV');
  keyDown(win, markEls(doc)[0], 'ArrowRight'); assert.match(doc.getElementById('sr').textContent, /^Step 1 is now G major\. G major, then G major, then A minor, then F major\./);
  assert.match(accessibleName(markEls(doc)[0]), /^Step 1 of 4, G major\. Drag it to another seat, or press the left or right arrow key\.$/); assert.equal(markEls(doc)[0].getAttribute('aria-describedby'), 'drag'); assert.match(doc.getElementById('drag').textContent, /Drag it to another seat/);
});

// ---- the pointer route: mouse, touch and pen --------------------------------------------------------------------------------------------------------------
for (const kind of ['mouse', 'touch', 'pen']) test(`drag with a ${kind}: pressing a mark and moving it over another seat plays that seat's chord LIVE (the arrow, the move lines and the readout follow before the drop); the drop keeps it; the select and the written list follow`, () => {
  const { win, doc } = page(ON_WHEEL), m = () => markEls(doc)[2], x = { pointerType: kind };            // step 3 is C (I), at major 0
  ptr(win, m(), 'pointerdown', centreOf(m()), x); assert.match(m().getAttribute('class'), / drag/);
  ptr(win, m(), 'pointermove', at('major', 1), x);                                                                                                       // over G's seat: V
  assert.deepEqual([...doc.querySelectorAll('#moves li')].map((l: any) => l.textContent), ['D to G: down a fifth', 'G to G: the same root']); assert.equal(doc.getElementById('chords').textContent, 'C major: 1 Dm, 2 G, 3 G.');
  assert.deepEqual(arrows(doc), ['1>2:fifth']); assert.ok(doc.querySelector('#wheel .seg.major[data-sector="1"]').getAttribute('class').includes(' drop'), 'the seat it would land on is marked');
  const c = centreOf(m()); assert.ok(Math.hypot(c.x - at('major', 1).x, c.y - at('major', 1).y) < 1.5, 'the mark follows the pointer');
  ptr(win, m(), 'pointermove', at('minor', 11), x); assert.equal(doc.getElementById('chords').textContent, 'C major: 1 Dm, 2 G, 3 Dm.'); assert.deepEqual(arrows(doc), ['1>2:fifth', '2>3:other']); assert.equal(doc.querySelectorAll('#wheel .seg.drop').length, 1);
  ptr(win, m(), 'pointerup', at('minor', 11), x);
  assert.equal(numeralsOf(doc), 'ii V ii'); assert.equal(doc.getElementById('own').value, 'ii V ii'); assert.equal(doc.getElementById('prog').value, 'own'); assert.equal(doc.querySelectorAll('#wheel .seg.drop').length, 0); assert.doesNotMatch(markEls(doc)[2].getAttribute('class'), /drag/);
  assert.equal(doc.activeElement.getAttribute('data-step'), '3'); assert.match(doc.getElementById('sr').textContent, /^Step 3 is now D minor\./);
  const rest = centreOf(markEls(doc)[2]), want = centreOf(markEls(doc)[0]); assert.ok(Math.hypot(rest.x - want.x, rest.y - want.y) >= 14, 'two steps on one seat both show (two marks side by side, 1 and 3)');
});

test('a drop outside a seat snaps the mark back: on the wheel\'s centre, outside the wheel, on a sector that is no seat of the key, in the vii° place; a pointercancel snaps back too; a press and release in place changes nothing', () => {
  for (const to of [{ x: 150, y: 150 }, { x: 5, y: 5 }, at('major', 6), at('minor', 3), at('major', 5), at('major', 5, 143)]) {
    const { win, doc } = page(ON_WHEEL), m = markEls(doc)[2], home = centreOf(m);
    ptr(win, m, 'pointerdown', home); ptr(win, m, 'pointermove', to); ptr(win, m, 'pointerup', to);
    assert.equal(numeralsOf(doc), 'ii V I', `dropped at ${to.x.toFixed(0)},${to.y.toFixed(0)}`); const back = centreOf(markEls(doc)[2]); assert.ok(Math.hypot(back.x - home.x, back.y - home.y) < 0.2, 'the mark is back on its seat'); assert.equal(doc.getElementById('prog').value, 'ii-V-I', 'nothing was changed, so the preset stays');
    assert.equal(doc.querySelectorAll('#wheel .seg.drop').length, 0); assert.deepEqual(arrows(doc), ['1>2:fifth', '2>3:fifth']);
  }
  { const { win, doc } = page(ON_WHEEL), m = markEls(doc)[2]; ptr(win, m, 'pointerdown', centreOf(m)); ptr(win, m, 'pointermove', at('major', 1)); ptr(win, m, 'pointercancel', at('major', 1)); assert.equal(numeralsOf(doc), 'ii V I'); assert.deepEqual(arrows(doc), ['1>2:fifth', '2>3:fifth']); assert.equal(doc.getElementById('chords').textContent, 'C major: 1 Dm, 2 G, 3 C.'); }
  { const { win, doc } = page(ON_WHEEL), m = markEls(doc)[2]; ptr(win, m, 'pointerdown', centreOf(m)); ptr(win, m, 'pointerup', centreOf(m)); assert.equal(numeralsOf(doc), 'ii V I'); assert.equal(doc.getElementById('prog').value, 'ii-V-I'); }
  { const { win, doc } = page(ON_WHEEL), m = markEls(doc)[2]; ptr(win, m, 'pointerdown', centreOf(m), { pointerId: 1 }); ptr(win, m, 'pointermove', at('major', 1), { pointerId: 2 }); ptr(win, m, 'pointerup', at('major', 1), { pointerId: 2 }); assert.equal(numeralsOf(doc), 'ii V I', 'another finger does not move it'); }
  { const { win, doc } = page(ON_WHEEL), m = markEls(doc)[2]; ptr(win, m, 'pointerdown', centreOf(m), { button: 2 }); ptr(win, m, 'pointermove', at('major', 1)); assert.doesNotMatch(m.getAttribute('class'), /drag/, 'the right button does not drag'); }
});

test('the drag lands exactly on the seat under the pointer: all six seats of C and of G (the sector rule), both rings; the vii° mark can be dragged away to a seat', () => {
  const SEATS: Array<[number, Record<string, [string, number]>]> = [[0, { IV: ['major', 11], I: ['major', 0], V: ['major', 1], ii: ['minor', 11], vi: ['minor', 0], iii: ['minor', 1] }], [1, { IV: ['major', 0], I: ['major', 1], V: ['major', 2], ii: ['minor', 0], vi: ['minor', 1], iii: ['minor', 2] }]];
  for (const [key, seats] of SEATS) for (const [numeral, [ring, sector]] of Object.entries(seats)) {
    const { win, doc } = page(REORDER); change(win, doc.getElementById('key'), String(key)); const m = markEls(doc)[0];
    ptr(win, m, 'pointerdown', centreOf(m)); ptr(win, m, 'pointermove', at(ring as 'major' | 'minor', sector)); ptr(win, m, 'pointerup', at(ring as 'major' | 'minor', sector));
    assert.equal(numeralsOf(doc).split(' ')[0], numeral, `key ${key}: ${ring} ${sector} is ${numeral}`);
  }
  const { win, doc } = page(ON_WHEEL); change(win, doc.getElementById('prog'), 'circle'); const v = markEls(doc)[2]; assert.equal(v.getAttribute('data-hollow'), 'true');
  ptr(win, v, 'pointerdown', centreOf(v)); ptr(win, v, 'pointermove', at('minor', 1)); ptr(win, v, 'pointerup', at('minor', 1)); assert.equal(numeralsOf(doc), 'I IV iii iii vi ii V I');
});

test('dragging the reorder gadget reorders the chords: dragging step 1 of I V vi IV onto the vi seat plays vi, V, vi, IV; the cadence gadget lets a drag change the ending and the sentence follows live', () => {
  { const { win, doc } = page(REORDER), m = markEls(doc)[0]; ptr(win, m, 'pointerdown', centreOf(m)); ptr(win, m, 'pointermove', at('minor', 0)); assert.equal(doc.getElementById('chords').textContent, 'Am, G, Am, F.', 'live'); ptr(win, m, 'pointerup', at('minor', 0)); assert.equal(numeralsOf(doc), 'vi V vi IV'); assert.equal(doc.getElementById('prog').value, 'own'); }
  { const { win, doc } = page(CADENCES), m = markEls(doc)[3]; ptr(win, m, 'pointerdown', centreOf(m)); ptr(win, m, 'pointermove', at('minor', 0)); assert.equal(doc.getElementById('verdict').textContent, 'It ends V to vi: a deceptive cadence, the ending that surprises.', 'live'); ptr(win, m, 'pointerup', at('minor', 0)); assert.equal(doc.getElementById('prog').value, 'I-IV-V-vi'); assert.equal(doc.getElementById('verdict').textContent, 'It ends V to vi: a deceptive cadence, the ending that surprises.'); }
});

test('Play and drag: pressing a mark stops the sound and the light; Play after a drag plays the new progression; a step added is played', () => {
  const { win, doc, audio, timers } = page(ON_WHEEL); click(win, doc.getElementById('play')); assert.equal(doc.getElementById('stop').disabled, false);
  const m = markEls(doc)[2]; ptr(win, m, 'pointerdown', centreOf(m)); assert.equal(doc.getElementById('stop').disabled, true); assert.ok(timers.every((t) => !t.live)); ptr(win, m, 'pointerup', centreOf(m));
  keyDown(win, markEls(doc)[2], 'ArrowRight'); const n = audio.osc.length; click(win, doc.getElementById('play')); const c = g(); const want = plain(c.pgPlan(c.pgChords(0, c.pgParse('ii V V').numerals))).map((x: any) => Math.round(c.midiToHz(x.midi) * 100) / 100);
  assert.deepEqual(audio.osc.slice(n).map((hz) => Math.round(hz * 100) / 100), want); const live = timers.filter((t) => t.live); live[1].fn(); assert.deepEqual(markEls(doc).filter((x: any) => / now/.test(x.getAttribute('class'))).map((x: any) => x.getAttribute('data-step')), ['2']);
  click(win, doc.getElementById('more')); assert.equal(numeralsOf(doc), 'ii V V I'); click(win, doc.getElementById('play')); assert.equal(audio.osc.length - n - want.length, 12, 'four chords of three notes');
});

test('plus and minus: a step is added (a C chord, I) up to eight, the last is removed down to one; the buttons are off at the ends; the select and the written list follow; a preset that is matched again is selected again', () => {
  for (const f of PROGRESSION_FILES) {
    const { win, doc } = page(f), more = doc.getElementById('more'), less = doc.getElementById('less'), n0 = markEls(doc).length;
    click(win, more); assert.equal(markEls(doc).length, n0 + 1, f); assert.equal(numeralsOf(doc).split(' ').at(-1), 'I'); assert.equal(doc.getElementById('prog').value, 'own'); if (f === ON_WHEEL) assert.equal(doc.getElementById('own').value, 'ii V I I');
    click(win, less); assert.equal(markEls(doc).length, n0); assert.equal(doc.getElementById('prog').value, PROGRESSION_GADGETS[f].cfg.start, 'back on the preset it was');
    for (let i = 0; i < 12; i++) click(win, more); assert.equal(markEls(doc).length, 8); assert.equal(more.disabled, true); assert.equal(less.disabled, false); assert.ok(doc.getElementById('chords').textContent.length > 0);
    for (let i = 0; i < 12; i++) click(win, less); assert.equal(markEls(doc).length, 1); assert.equal(less.disabled, true); assert.equal(more.disabled, false); assert.equal(doc.querySelectorAll('#arrows .move').length, 0);
  }
});

test('the first gadget keeps its written list: typing numerals redraws, unreadable text is one plain sentence and switches the marks, Play and the step buttons off; a list written back to readable turns them on', () => {
  const { win, doc } = page(ON_WHEEL), own = doc.getElementById('own');
  typeIn(win, own, 'I V7 IV'); assert.equal(markEls(doc).length, 0); assert.match(doc.getElementById('chords').textContent, /^I could not read “V7”/); for (const id of ['play', 'more', 'less']) assert.equal(doc.getElementById(id).disabled, true, id);
  click(win, doc.getElementById('more')); assert.equal(own.value, 'I V7 IV', 'a disabled button changes nothing'); typeIn(win, own, 'I-V-vi-IV-I'); assert.equal(markEls(doc).length, 5); for (const id of ['play', 'more', 'less']) assert.equal(doc.getElementById(id).disabled, false, id);
  typeIn(win, own, 'I I I I I I I I'); assert.equal(doc.getElementById('more').disabled, true); click(win, doc.getElementById('less')); assert.equal(own.value, 'I I I I I I I');
});

test('every preset in every key, in every gadget: the marks sit on the seats the wheel puts the chords on (the hand-written seats of C and G), and one drag to the same seat changes nothing', () => {
  const c = g();
  for (const f of PROGRESSION_FILES) {
    const { win, doc } = page(f), presets = PROGRESSION_GADGETS[f].cfg.presets;
    for (let s = 0; s < 12; s++) for (const p of presets) {
      change(win, doc.getElementById('key'), String(s)); change(win, doc.getElementById('prog'), p.id);
      const want = plain(c.pgChords(s, c.pgParse(p.text).numerals)); assert.deepEqual(marks(doc).map((m) => [m[2], m[3], m[4]]), want.map((x: any) => [x.ring, x.sector, x.hollow]), `${f} ${s} ${p.id}`);
    }
  }
  const { win, doc } = page(ON_WHEEL); change(win, doc.getElementById('prog'), 'I-IV-V-I'); assert.deepEqual(marks(doc).map((m) => [m[2], m[3]]), [['major', 0], ['major', 11], ['major', 1], ['major', 0]]);
  const a = centreOf(markEls(doc)[0]), b = centreOf(markEls(doc)[3]); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 14, 'the two marks of C do not overlap');
});

test('the key follows the wheel: clicking a sector sets the key in every gadget, and the marks and the colours move with it', () => {
  for (const f of PROGRESSION_FILES) { const { win, doc } = page(f); click(win, doc.querySelector('#wheel .seg.major[data-sector="2"]')); assert.equal(doc.getElementById('key').value, '2', f); assert.equal(markEls(doc).length, PROGRESSION_GADGETS[f].cfg.start.split('-').length); assert.equal(doc.querySelector('#wheel .seg.tonic').getAttribute('data-sector'), '2'); }
});
