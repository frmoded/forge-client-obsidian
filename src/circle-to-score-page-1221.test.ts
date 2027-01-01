// 2026-12-20-1221 (circle to score, step 3): THE TIME BOARD as a page. circle_of_fifths/resources/html/circle_to_score.html runs in happy-dom with a Web Audio stub: the first render, the wheel (touch and draw across seats), the strip and the lead-sheet lane (symbols and numerals as wide as the bar, following
// a change of length or order), select / replace / remove / undo, the keys, the key picker (F-sharp and G-flat), tempo, comping, Play (the voices started are the comping's count, on the audio clock), the playhead, the config (CircleScore.mount) and its API, and the words (no tooltip, nothing stored, no network).
// What Chrome paints (the frame height at 360 and 700, light and dark, the real pointer, the real audio graph) is scripts/dev/measure-circle-gadgets.mjs; the pure rules are src/circle-to-score-1221.test.ts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { accessibleName } from './test-support/accessible-name.ts';
import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { pagePath } from '../scripts/dev/retired-pages.mjs';          // 1356: the five pages are kept copies; progression_wheel.html holds the same engine (progression-wheel-page-1356.test.ts)

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const HTML = buildCircleToScore(BUNDLE);
const MOUNT = '  mount($("app"), { ask: true });';   // 2026-12-23-1240 (deliberate): the page mounts with its first ask; the tests here mount it as a host does, without one: the board they pin has no trace of it
type Page = { win: any; doc: any; errors: string[]; stub: ReturnType<typeof audioStub>; ticks: Array<() => void>; ctxs: any[] };
/** The page in happy-dom; `cfg` is what the page's own last line (mount with the defaults) is replaced by (a test of the config), `win.__schedule` collects the playhead's ticks so a test runs them by hand. */
function open(cfg?: unknown, html: string = HTML): Page {
  const errors: string[] = [], ticks: Array<() => void> = [], ctxs: any[] = [], stub = audioStub(); const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  win.AudioContext = class extends stub.Ctx { constructor() { super(); ctxs.push(this); (this as any).closed = false; } close() { (this as any).closed = true; } };
  win.__schedule = (fn: () => void) => { ticks.push(fn); return ticks.length; }; win.__unschedule = () => {};
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; let code = m[1];
  // 2026-12-20-1222: the 1221 tests are about the board WITHOUT the drum lane (the bar names, the piano voice counts); the lane and its sound are src/circle-to-score-drums-1222.test.ts, so the default mount here turns the lane off. 2026-12-23-1238 (deliberate): and the score lane (its sentence in the readout), which is src/circle-to-score-score-1238.test.ts's.
  if (cfg === undefined && code.includes(MOUNT)) { assert.equal(code.split(MOUNT).length, 2, 'the page mounts with the defaults on one line'); code = code.replace(MOUNT, '  mount($("app"), { lanes: { drums: false, score: false } });'); }
  if (cfg !== undefined) { assert.equal(code.split(MOUNT).length, 2, 'the page mounts with the defaults on one line'); win.__cfg = cfg; code = code.replace(MOUNT, '  mount($("app"), window.__cfg);'); }
  win.document.write(html.replace(m[0], '')); win.eval(code);
  return { win, doc: win.document, errors, stub, ticks, ctxs };
}
const $ = (p: Page, sel: string): any => p.doc.querySelector(sel);
const $$ = (p: Page, sel: string): any[] => [...p.doc.querySelectorAll(sel)];
const click = (p: Page, el: any): void => { el.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
const seatEl = (p: Page, ring: string, sector: number): any => $(p, `#cs-wheel g.seg[data-ring="${ring}"][data-sector="${sector}"]`);
const tap = (p: Page, ring: string, sector: number): void => click(p, seatEl(p, ring, sector));
const sectorOf: Record<string, number> = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F♯': 6, 'D♭': 7, 'A♭': 8, 'E♭': 9, 'B♭': 10, F: 11 };
const drawCFGC = (p: Page): void => { for (const k of ['C', 'F', 'G', 'C']) tap(p, 'major', sectorOf[k]); };
/** G-flat major's own I, V and vi on the wheel (the seat that says F-sharp or G-flat, its neighbour, and the sixth minor seat): with the key set to G-flat the lane says G♭, D♭, E♭m. */
const drawKeyOfGFlat = (p: Page): void => { const before = $$(p, 'button.bar').length; tap(p, 'major', 6); tap(p, 'major', 7); tap(p, 'minor', 6); setKey(p, '6g'); assert.deepEqual(lane(p, 'symbol').slice(before), ['G♭', 'D♭', 'E♭m']); assert.deepEqual(lane(p, 'numeral').slice(before), ['I', 'V', 'vi']); };
const lane = (p: Page, cls: string): string[] => $$(p, `.cell .${cls}`).map((e) => e.textContent);
const names = (p: Page): string[] => $$(p, 'button.bar').map((b) => b.getAttribute('aria-label'));
const spans = (p: Page): string[] => $$(p, '.cell').map((c) => c.style.gridColumn);
const press = (p: Page, el: any, k: string, mods: any = {}): void => { el.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...mods })); };
const setKey = (p: Page, id: string): void => { const s = $(p, '#cs-key'); s.value = id; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); };
/** The point of a seat on the 300-wide wheel (its rectangle is empty in happy-dom, so a client point IS a wheel point). */
const at = (ring: string, sector: number): { clientX: number; clientY: number } => { const a = sector * 30 * Math.PI / 180, r = ring === 'major' ? 122 : 80; return { clientX: 150 + r * Math.sin(a), clientY: 150 - r * Math.cos(a) }; };
const ptr = (p: Page, type: string, pt: { clientX: number; clientY: number }): void => { $(p, '#cs-wheel').dispatchEvent(new p.win.MouseEvent(type, { bubbles: true, ...pt })); };

test('1221.p1 the first render: the keys, the tempo, the wheel with its 24 named seats, an empty strip that says what to do, Play waiting for a bar; no error', () => {
  const p = open();
  assert.deepEqual($$(p, '#cs-key option').map((o) => o.textContent), ['C major', 'G major', 'D major', 'A major', 'E major', 'B major', 'F♯ major', 'G♭ major', 'D♭ major', 'A♭ major', 'E♭ major', 'B♭ major', 'F major']);
  assert.equal($(p, '#cs-key').value, '0'); assert.equal($(p, '#cs-tempo').value, '100'); assert.equal($(p, '#cs-tempo-out').textContent, '100'); assert.equal($(p, '#cs-tempo').getAttribute('min'), '60'); assert.equal($(p, '#cs-tempo').getAttribute('max'), '180');
  assert.deepEqual($$(p, '.len').map((b) => [b.textContent, b.getAttribute('aria-pressed')]), [['1', 'false'], ['2', 'false'], ['4', 'true']]);
  assert.deepEqual($$(p, '.cmp').map((b) => [b.textContent, b.getAttribute('aria-pressed')]), [['Block', 'true'], ['Arpeggio', 'false'], ['Clave-like', 'false']]);
  assert.equal($$(p, '#cs-wheel g.seg:not(.aug)').length, 24); assert.equal($$(p, '#cs-wheel g.seg.aug').length, 12);   // 2026-12-20-1226: the twelve grey seats of the third ring are a picture assert.equal($$(p, '#cs-wheel g.seg.major').length, 12);
  assert.equal(accessibleName(seatEl(p, 'major', 0)), 'C major, no sharps or flats'); assert.equal(accessibleName(seatEl(p, 'major', 11)), 'F major, 1 flat');
  assert.equal(accessibleName(seatEl(p, 'major', 6)), 'F sharp major or G flat major, 6 sharps or 6 flats'); assert.equal(accessibleName(seatEl(p, 'minor', 0)), 'A minor, the relative minor of C major');
  assert.equal(accessibleName(seatEl(p, 'minor', 6)), 'D sharp minor or E flat minor, the relative minor of F sharp major');
  for (const g of $$(p, '#cs-wheel g.seg:not(.aug)')) { assert.equal(g.getAttribute('aria-label'), null, 'a seat is named by the hook, never an aria-label'); assert.ok(g.getAttribute('aria-labelledby')); }
  assert.ok(seatEl(p, 'major', 0).getAttribute('class').includes('tonic'), 'the key\'s own seat is marked');
  assert.equal($(p, '.empty').textContent, 'Draw on the wheel: every seat you touch becomes a bar here.'); assert.equal($(p, '#readout').textContent, 'No bars yet: touch a seat of the wheel.');
  assert.equal($(p, '#cs-play').disabled, true); assert.equal($(p, '#cs-stop').disabled, true); assert.equal($(p, '#cs-del').disabled, true); assert.equal($(p, '#cs-undo').disabled, true); assert.equal($(p, '#cs-clear').disabled, true);
  assert.equal(typeof p.win.CircleScore.mount, 'function'); assert.deepEqual(p.errors, []);
});

test('1221.p2 touching C, F, G, C draws four bars; the lead-sheet lane says the chord symbol and the Roman numeral above each bar, in the bar\'s own cell (so as wide as the bar); the bar says it in words', () => {
  const p = open(); drawCFGC(p);
  assert.deepEqual(lane(p, 'symbol'), ['C', 'F', 'G', 'C']); assert.deepEqual(lane(p, 'numeral'), ['I', 'IV', 'V', 'I']);
  assert.deepEqual(names(p), ['Bar 1: C major, I, 4 beats', 'Bar 2: F major, IV, 4 beats', 'Bar 3: G major, V, 4 beats', 'Bar 4: C major, I, 4 beats']);
  assert.equal($(p, '#readout').textContent, '4 bars, 16 beats, in C major: C – F – G – C');
  assert.deepEqual(spans(p), ['span 4', 'span 4', 'span 4', 'span 4']); assert.equal($$(p, '.srow').length, 2, 'eight beats to a row');
  for (const cell of $$(p, '.cell')) { assert.equal(cell.querySelectorAll('.symbol').length, 1); assert.equal(cell.querySelectorAll('.numeral').length, 1); assert.equal(cell.querySelectorAll('button.bar').length, 1); assert.equal(cell.querySelector('.symbol').parentNode.getAttribute('aria-hidden'), 'true'); }
  assert.equal($$(p, '#cs-wheel .mark').length, 4); assert.deepEqual($$(p, '#cs-wheel .mark text').map((t) => t.textContent), ['1', '2', '3', '4']); assert.ok($$(p, '#cs-wheel .move').length >= 2, 'lines join the marks');
  assert.equal($(p, '.empty'), null); assert.equal($(p, '#cs-play').disabled, false); assert.equal($(p, '#cs-clear').disabled, false); assert.equal($(p, '#cs-undo').disabled, false);
  assert.equal($(p, '#cs-sr').textContent, 'Bar 4 added: C major, I, 4 beats.'); assert.deepEqual(p.errors, []);
  // the minor ring: the relative minors; A minor (inner sector 0) is vi in C
  tap(p, 'minor', 0); assert.deepEqual(lane(p, 'symbol').slice(-1), ['Am']); assert.deepEqual(lane(p, 'numeral').slice(-1), ['vi']);
});

test('1221.p3 lengths 1, 2 and 4: a new bar takes the chosen length; with a bar selected a length changes that bar; the lane and the bar change width together, and the rows follow', () => {
  const p = open(); click(p, $$(p, '.len')[0]); drawCFGC(p);
  assert.deepEqual(spans(p), ['span 1', 'span 1', 'span 1', 'span 1']); assert.equal($$(p, '.srow').length, 1); assert.equal($(p, '#readout').textContent, '4 bars, 4 beats, in C major: C – F – G – C');
  click(p, $$(p, 'button.bar')[1]); assert.equal($$(p, 'button.bar')[1].getAttribute('aria-pressed'), 'true'); assert.equal($$(p, '.len')[0].getAttribute('aria-pressed'), 'true');
  click(p, $$(p, '.len')[2]); assert.deepEqual(spans(p), ['span 1', 'span 4', 'span 1', 'span 1']); assert.equal(names(p)[1], 'Bar 2: F major, IV, 4 beats, selected'); assert.equal($(p, '#cs-sr').textContent, 'Bar 2 is 4 beats.');
  assert.deepEqual(lane(p, 'symbol'), ['C', 'F', 'G', 'C'], 'the lane stays with its bars'); assert.equal($$(p, '.srow').length, 1, '1 + 4 + 1 + 1 = 7 beats: one row');
  click(p, $$(p, 'button.bar')[2]); click(p, $$(p, '.len')[2]); assert.deepEqual(spans(p), ['span 1', 'span 4', 'span 4', 'span 1']); assert.equal($$(p, '.srow').length, 2, '1 + 4 + 4 does not fit a row of eight: the third bar starts a new row');
  assert.deepEqual($$(p, '.srow').map((r) => r.querySelectorAll('.cell').length), [2, 2]); assert.deepEqual(lane(p, 'numeral'), ['I', 'IV', 'V', 'I'], 'the lane follows the rows');
});

test('1221.p4 select, replace, remove, move and undo: the lane follows the strip when bars change order', () => {
  const p = open(); drawCFGC(p);
  click(p, $$(p, 'button.bar')[0]);                                    // select bar 1: the next touch replaces it
  tap(p, 'major', sectorOf.D); assert.deepEqual(lane(p, 'symbol'), ['D', 'F', 'G', 'C']); assert.deepEqual(lane(p, 'numeral'), ['II', 'IV', 'V', 'I']); assert.equal($(p, '#cs-sr').textContent, 'Bar 1 is now D major, II.');
  assert.equal($$(p, 'button.bar')[0].getAttribute('aria-pressed'), 'true', 'the replaced bar stays selected'); tap(p, 'major', sectorOf.A); assert.deepEqual(lane(p, 'symbol'), ['A', 'F', 'G', 'C'], 'a second touch replaces it again');
  click(p, $$(p, 'button.bar')[0]); assert.equal($$(p, 'button.bar').filter((b) => b.getAttribute('aria-pressed') === 'true').length, 0, 'select again to let go');
  press(p, $$(p, 'button.bar')[0], 'ArrowRight', { altKey: true }); assert.deepEqual(lane(p, 'symbol'), ['F', 'A', 'G', 'C']); assert.deepEqual(lane(p, 'numeral'), ['IV', 'VI', 'V', 'I']); assert.equal($(p, '#cs-sr').textContent, 'Bar moved to place 2.');
  press(p, $$(p, 'button.bar')[3], 'ArrowLeft', { altKey: true }); assert.deepEqual(lane(p, 'symbol'), ['F', 'A', 'C', 'G']);
  press(p, $$(p, 'button.bar')[1], 'Delete'); assert.deepEqual(lane(p, 'symbol'), ['F', 'C', 'G']); assert.equal($(p, '#cs-sr').textContent, 'Bar 2 removed.');
  click(p, $$(p, 'button.bar')[2]); click(p, $(p, '#cs-del')); assert.deepEqual(lane(p, 'symbol'), ['F', 'C']);
  click(p, $(p, '#cs-undo')); assert.deepEqual(lane(p, 'symbol'), ['F', 'C', 'G']); click(p, $(p, '#cs-undo')); assert.deepEqual(lane(p, 'symbol'), ['F', 'A', 'C', 'G']); assert.equal($(p, '#cs-sr').textContent, 'Undone.');
  for (let i = 0; i < 20; i++) click(p, $(p, '#cs-undo')); assert.deepEqual(lane(p, 'symbol'), [], 'undo goes back to the empty board, then stops'); assert.equal($(p, '#cs-undo').disabled, true);
  drawCFGC(p); click(p, $(p, '#cs-clear')); assert.deepEqual(lane(p, 'symbol'), []); assert.equal($(p, '.empty') !== null, true); click(p, $(p, '#cs-undo')); assert.deepEqual(lane(p, 'symbol'), ['C', 'F', 'G', 'C'], 'Clear is one step of the history');
  // arrows move between bars
  const bars = $$(p, 'button.bar'); bars[0].focus(); press(p, bars[0], 'ArrowRight'); assert.equal(p.doc.activeElement, $$(p, 'button.bar')[1]); press(p, $$(p, 'button.bar')[1], 'ArrowLeft'); assert.equal(p.doc.activeElement, $$(p, 'button.bar')[0]);
  assert.deepEqual(p.errors, []);
});

test('1221.p5 the board holds eight bars; the ninth touch says so and adds nothing', () => {
  const p = open(); for (let i = 0; i < 9; i++) tap(p, 'major', i); assert.equal($$(p, 'button.bar').length, 8); assert.equal($(p, '#cs-sr').textContent, 'The board is full: 8 bars.');
  assert.equal($(p, '#readout').textContent.startsWith('8 bars, 32 beats'), true); assert.equal($$(p, '.srow').length, 4);
});

test('1221.p6 the key picker re-spells the lane: G major, F-sharp major and G-flat major each say their own chords and numerals; the bar names follow; the key\'s own seat is marked', () => {
  const p = open(); drawCFGC(p);
  setKey(p, '1'); assert.deepEqual(lane(p, 'symbol'), ['C', 'F', 'G', 'C']); assert.deepEqual(lane(p, 'numeral'), ['IV', '♭VII', 'I', 'IV']); assert.equal(names(p)[1], 'Bar 2: F major, flat VII, 4 beats'); assert.equal($(p, '#readout').textContent, '4 bars, 16 beats, in G major: C – F – G – C');
  assert.ok(seatEl(p, 'major', 1).getAttribute('class').includes('tonic')); assert.ok(!seatEl(p, 'major', 0).getAttribute('class').includes('tonic')); assert.equal($(p, '#cs-sr').textContent, 'Key of G major.');
  setKey(p, '6'); assert.deepEqual(lane(p, 'numeral'), ['♯IV', 'VII', '♭II', '♯IV']); assert.deepEqual(lane(p, 'symbol'), ['B♯', 'E♯', 'G', 'B♯'], 'in F-sharp major C is the raised fourth degree: B-sharp');
  setKey(p, '6g'); assert.deepEqual(lane(p, 'numeral'), ['♯IV', 'VII', '♭II', '♯IV']); assert.deepEqual(lane(p, 'symbol'), ['C', 'F', 'A♭♭', 'C'], 'in G-flat major the lowered second degree is A double flat: the rule answer');
  assert.ok(seatEl(p, 'major', 6).getAttribute('class').includes('tonic')); assert.equal($(p, '#cs-key').value, '6g'); assert.equal($(p, '#cs-sr').textContent, 'Key of G flat major.');
  assert.equal(names(p)[2], 'Bar 3: A double flat major, flat II, 4 beats'); assert.equal(names(p)[0], 'Bar 1: C major, sharp IV, 4 beats');
  drawKeyOfGFlat(p); assert.deepEqual(p.errors, []);
});

test('1221.p7 drawing across the wheel: press a seat and move through more seats and each seat entered is a bar; a plain press is one bar; the click that ends a drag adds nothing', () => {
  const p = open();
  ptr(p, 'pointerdown', at('major', 0)); ptr(p, 'pointermove', at('major', 0)); assert.equal($$(p, 'button.bar').length, 0, 'nothing is drawn until the pointer leaves the seat');
  ptr(p, 'pointermove', at('major', 11)); assert.deepEqual(lane(p, 'symbol'), ['C', 'F']); ptr(p, 'pointermove', at('major', 11)); ptr(p, 'pointermove', { clientX: 150, clientY: 150 }); ptr(p, 'pointermove', at('minor', 11)); assert.deepEqual(lane(p, 'symbol'), ['C', 'F', 'Dm']);
  ptr(p, 'pointerup', at('minor', 11)); click(p, seatEl(p, 'minor', 11)); assert.deepEqual(lane(p, 'symbol'), ['C', 'F', 'Dm'], 'the click after a drag is swallowed');
  const q = open(); ptr(q, 'pointerdown', at('major', 1)); ptr(q, 'pointerup', at('major', 1)); click(q, seatEl(q, 'major', 1)); assert.deepEqual(lane(q, 'symbol'), ['G'], 'a press without a move is a click');
  assert.deepEqual(p.errors, []);
});

test('1221.p8 Play: the voices started are the comping\'s count, struck on the audio clock at the tempo; the audio context starts on the button only; Stop closes it', () => {
  const p = open(); assert.equal(p.ctxs.length, 0); drawCFGC(p); assert.equal(p.ctxs.length, 0, 'touching a seat starts no audio');
  click(p, $(p, '#cs-play')); assert.equal(p.ctxs.length, 1); assert.equal(p.stub.osc.length, 32, 'Block, four bars of four beats: two chord hits of four voices each');
  assert.equal(+p.stub.osc[0].toFixed(2), 65.41, 'the first voice is the bass C2'); const spb = 60 / 100, t0 = p.stub.times[0];
  assert.deepEqual([...new Set(p.stub.times.map((t) => +(t - t0).toFixed(3)))], [0, 2, 4, 6, 8, 10, 12, 14].map((b) => +(b * spb).toFixed(3)), 'a chord every two beats');
  assert.equal($(p, '#cs-stop').disabled, false); assert.equal($(p, '#cs-play').disabled, true); click(p, $(p, '#cs-stop')); assert.equal(p.ctxs[0].closed, true); assert.equal($(p, '#cs-stop').disabled, true); assert.equal($(p, '#cs-sr').textContent, 'Stopped.');
  // another tempo and another comping
  const tempo = $(p, '#cs-tempo'); tempo.value = '120'; tempo.dispatchEvent(new p.win.Event('input', { bubbles: true })); assert.equal($(p, '#cs-tempo-out').textContent, '120');
  click(p, $$(p, '.cmp')[1]); assert.equal($$(p, '.cmp')[1].getAttribute('aria-pressed'), 'true'); const before = p.stub.osc.length; click(p, $(p, '#cs-play')); assert.equal(p.stub.osc.length - before, 32, 'Arpeggio: eight voices to a bar of four beats');
  const t1 = p.stub.times[before]; assert.equal(+(p.stub.times[before + 1] - t1).toFixed(3), 0.25, 'an eighth note at 120 bpm is a quarter of a second'); click(p, $(p, '#cs-stop'));
  click(p, $$(p, '.cmp')[2]); const b2 = p.stub.osc.length; click(p, $(p, '#cs-play')); assert.equal(p.stub.osc.length - b2, 80, 'Clave-like: five chord hits of four voices to a bar of four beats'); click(p, $(p, '#cs-stop'));
  for (const t of [59, 181, 0, 'x']) { tempo.value = String(t); tempo.dispatchEvent(new p.win.Event('input', { bubbles: true })); assert.ok(+$(p, '#cs-tempo-out').textContent >= 60 && +$(p, '#cs-tempo-out').textContent <= 180, `tempo ${t} stays in 60 to 180`); }
  assert.deepEqual(p.errors, []);
});

test('1221.p9 the playhead follows the audio clock: the bar that sounds is lit with its progress, its mark and its seat on the wheel; at the end it lets go and Play is ready again', () => {
  const p = open(); drawCFGC(p); click(p, $(p, '#cs-play')); const ctx = p.ctxs[0], spb = 0.6, tick = (): void => { p.ticks.splice(0).forEach((f) => f()); };
  ctx.currentTime = 0.05 + 2 * spb; tick(); // two beats in: bar 1, half way
  assert.equal($$(p, 'button.bar')[0].classList.contains('now'), true); assert.equal($$(p, 'button.bar')[0].style.getPropertyValue('--p'), '0.5'); assert.equal($$(p, 'button.bar').filter((b) => b.classList.contains('now')).length, 1);
  assert.equal($(p, '#cs-sr').textContent, 'Bar 1 of 4: C major.'); assert.ok(seatEl(p, 'major', 0).getAttribute('class').includes('lit')); assert.ok($$(p, '#cs-wheel .mark')[0].getAttribute('class').includes('now'));
  ctx.currentTime = 0.05 + 9 * spb; tick(); assert.equal($$(p, 'button.bar')[2].classList.contains('now'), true); assert.equal($$(p, 'button.bar')[2].style.getPropertyValue('--p'), '0.25'); assert.ok(!seatEl(p, 'major', 0).getAttribute('class').includes('lit')); assert.ok(seatEl(p, 'major', 1).getAttribute('class').includes('lit'));
  assert.equal($(p, '#cs-sr').textContent, 'Bar 3 of 4: G major.');
  ctx.currentTime = 0.05 + 16 * spb + 0.01; tick(); assert.equal($$(p, 'button.bar').filter((b) => b.classList.contains('now')).length, 0); assert.equal($(p, '#cs-play').disabled, false); assert.equal($(p, '#cs-stop').disabled, true); assert.equal(ctx.closed, true);
  click(p, $(p, '#cs-play')); assert.equal(p.ctxs.length, 2, 'a new Play makes a new context');
  tap(p, 'major', 3); assert.equal($$(p, 'button.bar').length, 5); assert.equal(p.ctxs[1].closed, true, 'an edit during Play stops it'); assert.deepEqual(p.errors, []);
});

test('1221.p10 the config: CircleScore.mount(root, { key, bars, lengths, tempo, comping, lanes, play }) and { bars(), setBars(), onChange() }; the page itself mounts with the defaults', () => {
  const bars = [{ seat: { ring: 'major', sector: 6 }, beats: 2 }, { seat: { ring: 'major', sector: 7 }, beats: 2 }, { seat: { ring: 'minor', sector: 6 }, beats: 4 }];
  const p = open({ key: '6g', bars, lengths: [2, 4], tempo: 140, comping: 'arpeggio', lanes: { symbols: true, numerals: false, drums: true }, play: true });
  assert.equal($(p, '#cs-key').value, '6g'); assert.equal($(p, '#cs-tempo').value, '140'); assert.deepEqual($$(p, '.len').map((b) => b.textContent), ['2', '4']); assert.equal($$(p, '.cmp')[1].getAttribute('aria-pressed'), 'true');
  assert.deepEqual(lane(p, 'symbol'), ['G♭', 'D♭', 'E♭m'], 'in G-flat: the chords spelled by the key'); assert.deepEqual(lane(p, 'numeral'), [], 'the numerals lane is off'); assert.equal($$(p, '.bar i.nm').length, 3, 'the numeral then sits in the bar'); assert.deepEqual($$(p, '.bar i.nm').map((e) => e.textContent), ['I', 'V', 'vi']);
  assert.equal($$(p, '.drm').length, $$(p, 'button.bar').length, 'the drum lane is built (1222): lanes.drums true gives a lane under every bar');
  assert.deepEqual($$(p, '.len').map((b) => b.getAttribute('aria-pressed')), ['false', 'true'], 'new bars are four beats when four is offered');
  // the API
  const api = p.win.CircleScore; assert.deepEqual([...Object.keys(api)], ['mount']);
  const r = open(undefined, HTML.replace(MOUNT, '  window.__api = mount($("app"), {});'));   // the page's own mount is private, so the API is exercised on a page that keeps the handle
  const api2 = r.win.__api; assert.deepEqual(Object.keys(api2).sort(), ['bars', 'onChange', 'setBars']); assert.deepEqual(JSON.parse(JSON.stringify(api2.bars())), []);
  const seen: any[] = []; const off = api2.onChange((b: any) => seen.push(b));
  api2.setBars([...bars, { seat: { ring: 'major', sector: 12 }, beats: 4 }, { seat: { ring: 'major', sector: 3 }, beats: 3 }, null, { seat: { ring: 'aug', sector: 1 }, beats: 1 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(api2.bars())), bars, 'a bar that is not a seat of the wheel or has no allowed length is left out'); assert.equal(seen.length, 1); assert.deepEqual(JSON.parse(JSON.stringify(seen[0])), bars);
  assert.deepEqual(lane(r, 'symbol'), ['F♯', 'D♭', 'E♭m']); const got = api2.bars(); got[0].beats = 1; got[0].seat.sector = 5; assert.equal(api2.bars()[0].beats, 2, 'bars() hands out a copy');
  tap(r, 'major', 3); assert.equal(seen.length, 2); assert.equal(api2.bars().length, 4); click(r, $(r, '#cs-undo')); assert.equal(seen.length, 3); assert.equal(api2.bars().length, 3);
  off(); tap(r, 'major', 3); assert.equal(seen.length, 3, 'onChange returns the way to stop listening'); api2.setBars([]); assert.deepEqual(JSON.parse(JSON.stringify(api2.bars())), []); assert.equal($(r, '.empty') !== null, true);
  const np = open({ play: false }); assert.equal($(np, '#cs-play'), null); assert.equal($(np, '#cs-stop'), null); assert.deepEqual(np.errors, []); assert.deepEqual(r.errors, []);
  const odd = open({ key: 'nonsense', tempo: 9999, comping: 'polka', lengths: [], bars: 'x' }); assert.equal($(odd, '#cs-key').value, '0'); assert.equal($(odd, '#cs-tempo').value, '180'); assert.equal($$(odd, '.cmp')[0].getAttribute('aria-pressed'), 'true'); assert.deepEqual($$(odd, '.len').map((b) => b.textContent), ['1', '2', '4']); assert.deepEqual(odd.errors, []);
});

test('1221.p11 the words and the build: no tooltip, no network, nothing stored, no emoji; one dark block, the last style; the engine blocks are the circle family\'s byte for byte; the file is the generator\'s output', () => {
  assert.ok(!/\stitle=/.test(HTML.replace(/<title>[^<]*<\/title>/, '')), 'no title attribute'); assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|import\(|<link |<img |src="http/.test(HTML));
  assert.ok(!/\p{Extended_Pictographic}/u.test(HTML.replace(/[♩♪♫♭♯×°]/g, '')), 'no emoji'); assert.equal(HTML.split('</body>').length, 2); assert.equal(HTML.split('@media (prefers-color-scheme: dark)').length, 2);
  assert.ok(HTML.indexOf('prefers-color-scheme: dark') > HTML.indexOf('.bar.now::after'), 'the dark theme comes after the page\'s own styles'); assert.ok(HTML.lastIndexOf('<style>') > HTML.lastIndexOf('</script>'), 'the dark block is the last style, after the script');
  assert.match(HTML, /^<!DOCTYPE html>\n<!-- generated by scripts\/dev\/make-circle-to-score.mjs from scripts\/dev\/templates\/circle-to-score\/circle-to-score.template.html: edit the template, not this file -->\n/);
  assert.match(HTML, /<title>Circle to score: the Time board<\/title>/);
  const prog = fs.readFileSync(pagePath(path.join(BUNDLE, 'chord_progressions/resources/html/progression_on_the_wheel.html')), 'utf8');
  const region = (h: string, name: string): string => { const a = h.indexOf(`  // ==== ${name} BEGIN`), e = h.indexOf(`  // ==== ${name} END`); assert.ok(a >= 0 && e > a, name); return h.slice(a, h.indexOf('\n', e)); };
  for (const name of ['scale core', 'spelling', 'circle core', 'piano voice', 'circle wheel']) assert.equal(region(HTML, name), region(prog, name), `the ${name} block is the progression pages' byte for byte`);
  const live = path.join(BUNDLE, 'circle_of_fifths/resources/html/circle_to_score.html');
  if (fs.existsSync(live)) assert.equal(fs.readFileSync(live, 'utf8'), HTML, 'regenerate: node scripts/dev/make-circle-to-score.mjs --vault assets/vaults/music-theory');
});
