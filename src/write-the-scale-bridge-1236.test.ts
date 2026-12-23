// 2026-12-23-1236: the bridge inside the "write the scale" page, and Play (score widget step 4, build 2; design projects/score-widget-step-4-design-2026-12-22.md, option A). The page's own piano strip lights the placed notes and a pressed key places one, spelled the way the
// named key leans (sharps or flats); the line the page WOULD publish, {held:[...]}, is shown and sent nowhere; Play sounds the written notes in order through the piano voice, with Stop. Pure rules (wsLeans, wsFromPiano, wsNextPlace, wsHeld, wsPlan) from the shipped file in Node,
// the page in happy-dom; real clicks, heights and the browser's own oscillators: scripts/dev/measure-write-the-scale-1235.mjs. Written and run red before the page was changed (~/.forge-mem-evidence/1236/red.log).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { open } from './test-support/wheel-names-1179.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const FILE = 'scales/resources/html/scale_write_the_scale.html';
const read = (f = FILE): string => fs.readFileSync(path.join(BUNDLE, f), 'utf8');
const core = (): any => pureOf(/<script>([\s\S]*?)<\/script>/.exec(read())![1]);
const plain = (x: unknown): any => JSON.parse(JSON.stringify(x));          // the core's arrays belong to another realm
const same = (a: unknown, b: unknown, why?: string): void => assert.deepEqual(plain(a), b, why);
const blockOf = (h: string, name: string): string => { const a = h.indexOf(`  // ==== ${name} BEGIN`), e = h.indexOf(`  // ==== ${name} END`); assert.ok(a > 0 && e > a, `no "${name}" block`); return h.slice(a, h.indexOf('\n', e)); };
// The signatures by hand: which way each of the 25 keys leans (C major and A minor have neither: sharps, the pages' default).
const FLAT_KEYS = ['Db major', 'Eb major', 'F major', 'Gb major', 'Ab major', 'Bb major', 'C minor', 'D minor', 'Eb minor', 'F minor', 'G minor', 'Bb minor'];
const nameOf = (k: any): string => 'CDEFGAB'[k.tonic.l] + (k.tonic.a === 1 ? '#' : k.tonic.a === -1 ? 'b' : '') + ' ' + k.kind;

test('1236.1 which way a key leans: flats in the twelve flat keys, sharps in the others (C major and A minor lean to sharps)', () => {
  const c = core(); same(c.wsKeys().filter((k: any) => c.wsLeans(k) < 0).map(nameOf), FLAT_KEYS); assert.ok(c.wsKeys().every((k: any) => Math.abs(c.wsLeans(k)) === 1));
});

test('1236.2 a pressed piano key is a note at the right height: every key C4 to C6 keeps its pitch in all 25 keys, a black key is a flat in a flat key and a sharp in a sharp key, a white key is natural', () => {
  const c = core(), keys = c.wsKeys();
  for (const k of keys) for (let m = 60; m <= 84; m++) {
    const p = c.wsFromPiano(k, m), black = [1, 3, 6, 8, 10].includes(m % 12); assert.equal(c.wsPlaced(p).midi, m, `${nameOf(k)} ${m}`); assert.equal(p.a, black ? (FLAT_KEYS.includes(nameOf(k)) ? -1 : 1) : 0, `${nameOf(k)} ${m}`);
  }
  same(c.wsFromPiano(keys[3], 63), { pos: 0, a: -1 }, 'E flat 4 in E flat major'); same(c.wsFromPiano(keys[4], 63), { pos: -1, a: 1 }, 'D sharp 4 in E major'); same(c.wsFromPiano(keys[0], 84), { pos: 12, a: 0 }, 'C6');
});

test('1236.3 where a pressed key lands: the chosen place when it is empty, else the first empty place, else (all seven full) the chosen place', () => {
  const c = core(), n = { pos: 0, a: 0 }, e = null;
  assert.equal(c.wsNextPlace([e, e, e, e, e, e, e], 0), 0); assert.equal(c.wsNextPlace([n, e, e, e, e, e, e], 0), 1); assert.equal(c.wsNextPlace([n, e, n, e, e, e, e], 3), 3); assert.equal(c.wsNextPlace([n, e, n, n, e, e, e], 3), 1); assert.equal(c.wsNextPlace([n, n, n, n, n, n, n], 4), 4);
});

test('1236.4 the held line: {held:[...]} of MIDI pitches, low to high, a pitch once (G sharp and A flat are one key), empty places left out, far below 4,096 bytes', () => {
  const c = core(), k = c.wsKeys()[3], full = c.wsAnswer(k).map((n: any) => ({ pos: n.pos, a: n.a }));
  same(c.wsHeld([null, null, null, null, null, null, null]), { held: [] }); same(c.wsHeld(full), { held: [63, 65, 67, 68, 70, 72, 74] }); same(c.wsHeld([...full].reverse()), { held: [63, 65, 67, 68, 70, 72, 74] });
  same(c.wsHeld([c.wsFromPiano(k, 68), { pos: 2, a: 1 }, null, null, null, null, null]), { held: [68] }, 'A flat 4 and G sharp 4'); for (const key of c.wsKeys()) assert.ok(JSON.stringify(c.wsHeld(c.wsAnswer(key))).length <= 4096);
});

test('1236.5 the plan of Play: the placed notes in the order of the places (not of the pitches), one step apart, empty places skipped without a gap', () => {
  const c = core(), k = c.wsKeys()[3], full = c.wsAnswer(k);
  same(c.wsPlan(full, 0.45).map((n: any) => [n.slot, n.midi, +n.when.toFixed(3)]), [[0, 63, 0], [1, 65, 0.45], [2, 67, 0.9], [3, 68, 1.35], [4, 70, 1.8], [5, 72, 2.25], [6, 74, 2.7]]);
  same(c.wsPlan([null, { pos: 5, a: 0 }, null, { pos: -2, a: 0 }, null, null, null], 0.45).map((n: any) => [n.slot, n.midi, n.when]), [[1, 72, 0], [3, 60, 0.45]]); same(c.wsPlan([null, null], 0.45), []);
});

/** The page in happy-dom: the staff's box one pixel per unit, a scheduler the test turns by hand, and the audio stand-in. */
function pageOf(audio = true) {
  const pg = open(read()), d = pg.doc, staff = d.getElementById('staff'), stub = audioStub(), jobs: Array<{ fn: () => void; ms: number; on: boolean }> = []; let closed = 0;
  class Ctx extends stub.Ctx { close(): void { closed++; } }
  pg.win.AudioContext = audio ? Ctx : undefined; pg.win.webkitAudioContext = undefined;
  pg.win.__schedule = (fn: () => void, ms: number): number => jobs.push({ fn, ms, on: true }); pg.win.__unschedule = (id: number): void => { jobs[id - 1]!.on = false; };
  const H = +staff.getAttribute('viewBox').split(' ')[3], top = H / 8 - 5; staff.getBoundingClientRect = () => ({ left: 0, top: 0, width: 460, height: H, right: 460, bottom: H });
  const gap = 404 / 7, tap = (s: number, pos: number): void => staff.dispatchEvent(new pg.win.MouseEvent('click', { clientX: 50 + gap * s + gap / 2, clientY: (top - pos + 0.5) * 8, bubbles: true }));
  const fire = (e: any, ev: any): void => e.dispatchEvent(ev), click = (id: string): void => fire(d.getElementById(id), new pg.win.MouseEvent('click', { bubbles: true })), keyEl = (m: number): any => d.querySelector(`#strip .key[data-midi="${m}"]`);
  const slots = (): number[][] => [...d.querySelectorAll('#staff g.slot:not(.ghost)')].map((g: any) => ['slot', 'pos', 'acc'].map((a) => +g.getAttribute('data-' + a)));
  return { ...pg, d, staff, tap, click, stub, jobs, closed: () => closed, slots, keyEl, press: (m: number): void => fire(keyEl(m), new pg.win.MouseEvent('click', { bubbles: true })), type: (e: any, key: string): void => fire(e, new pg.win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })),
    lit: (cls = 'lit'): number[] => [...d.querySelectorAll('#strip .key.' + cls)].map((g: any) => +g.getAttribute('data-midi')).sort((a, b) => a - b), line: (): string => d.getElementById('strip').getAttribute('data-held'), msg: (): string => d.getElementById('msg').textContent, off: (id: string): boolean => d.getElementById(id).disabled };
}

// 2026-12-23-1240a (deliberate): the held line is an attribute of the strip (data-held), not a readout under it (src/write-the-scale-held-1240a.test.ts)
test('1236.6 the strip and the staff stay in step: a tap lights a key, a sign, a nudge, an arrow key, Delete and Clear move or put out the light, and the held line says the same', () => {
  const p = pageOf(), at = (want: number[], why: string): void => { assert.deepEqual(p.lit(), want, why); assert.equal(p.line(), JSON.stringify({ held: want }), why); };
  at([], 'first render'); assert.equal(p.d.querySelectorAll('#strip .key').length, 25); p.tap(0, -1); at([62], 'D4'); p.click('up'); at([64], 'E4 after the nudge'); p.click('sign1'); at([63], 'E flat 4 after the sign'); p.tap(1, 1); at([63, 65], 'F4');
  p.type(p.staff, 'ArrowUp'); at([63, 67], 'G4 by the arrow key'); p.type(p.staff, 'Delete'); at([63], 'Delete'); p.click('show'); at([63], 'the shown answer lights nothing'); p.click('clear'); at([], 'Clear'); p.tap(0, -3); assert.equal(p.line(), '{"held":[59]}', 'B3 is below the strip'); assert.deepEqual(p.lit(), []); assert.deepEqual(p.errors, []);
});

test('1236.7 pressing keys writes the scale: E flat major by seven presses is Correct; the F sharp major scale by presses says the names are wrong until F is made E sharp; Enter and Space press a key too; C6 is on the staff', () => {
  const p = pageOf(); for (const m of [63, 65, 67, 68, 70, 72, 74]) p.press(m); assert.deepEqual(p.slots(), [[0, 0, -1], [1, 1, 0], [2, 2, 0], [3, 3, -1], [4, 4, -1], [5, 5, 0], [6, 6, 0]]);
  p.click('check'); assert.match(p.msg(), /^Correct\. /);
  const sel = p.d.getElementById('key'); sel.value = '6'; sel.dispatchEvent(new p.win.Event('change', { bubbles: true })); assert.deepEqual(p.lit(), [], 'a new key starts empty');
  for (const m of [66, 68, 70, 71, 73, 75, 77]) p.press(m); p.click('check'); assert.match(p.msg(), /names are wrong/); p.click('down'); p.click('sign3'); assert.deepEqual(p.lit(), [66, 68, 70, 71, 73, 75, 77], 'the same keys'); p.click('check'); assert.match(p.msg(), /^Correct\. /);
  p.click('clear'); p.type(p.keyEl(84), 'Enter'); p.type(p.keyEl(60), ' '); assert.deepEqual(p.slots(), [[0, 12, 0], [1, -2, 0]]);
  for (const h of [...p.d.querySelectorAll('#staff g.slot .head')] as any[]) { const y = +h.getAttribute('cy'), ry = +h.getAttribute('ry'); assert.ok(y - ry >= 0 && y + ry <= +p.staff.getAttribute('viewBox').split(' ')[3], `the head at y ${y} is whole`); }
});

test('1236.8 Play: seven notes in the order of the places, 0.45 s apart, at the pitches written; the head and the key of the sounding note move with it; the end puts both out', () => {
  const p = pageOf(); assert.equal(p.off('play'), true, 'nothing to play'); assert.equal(p.off('stop'), true); for (const m of [63, 65, 67, 68, 70, 72, 74]) p.press(m); assert.equal(p.off('play'), false); assert.equal(p.stub.nodes.oscillator, 0, 'no sound before Play'); p.click('play');
  assert.equal(p.stub.nodes.oscillator, 140, 'seven voices of 20 oscillators'); assert.deepEqual(p.stub.osc.map((h) => Math.round(69 + 12 * Math.log2(h / 440))), [63, 65, 67, 68, 70, 72, 74]); assert.deepEqual(p.stub.times.map((t) => +(t - p.stub.times[0]!).toFixed(2)), [0, 0.45, 0.9, 1.35, 1.8, 2.25, 2.7]);
  assert.equal(p.off('stop'), false); assert.deepEqual(p.jobs.map((j) => j.ms), [0, 450, 900, 1350, 1800, 2250, 2700, 3400]);
  const heads = (): number[] => [...p.d.querySelectorAll('#staff g.slot .head.sounding')].map((h: any) => +h.closest('g.slot').getAttribute('data-slot')); const seen: number[][] = [];
  for (const j of p.jobs.slice(0, 7)) { j.fn(); seen.push([...heads(), ...p.lit('sounding')]); } assert.deepEqual(seen, [[0, 63], [1, 65], [2, 67], [3, 68], [4, 70], [5, 72], [6, 74]]); p.jobs[7]!.fn(); assert.deepEqual([heads(), p.lit('sounding'), p.off('stop'), p.off('play')], [[], [], true, false]);
});

test('1236.9 Stop, and anything that changes the notes, ends the sound (the audio context is closed) and cancels what was to come; Play again starts afresh; a browser without audio still moves the light', () => {
  for (const [what, act] of [['Stop', (p: any) => p.click('stop')], ['Clear', (p: any) => p.click('clear')], ['a sign', (p: any) => p.click('sign3')], ['a tap', (p: any) => p.tap(0, 6)], ['a key press', (p: any) => p.press(60)], ['Next key', (p: any) => p.click('next')], ['Play again', (p: any) => p.click('play')]] as Array<[string, (p: any) => void]>) {
    const p = pageOf(); p.press(63); p.press(65); p.click('play'); p.jobs[0]!.fn(); assert.deepEqual(p.lit('sounding'), [63]); act(p); assert.equal(p.closed(), 1, `${what}: closed`); assert.ok(p.jobs.slice(0, 3).every((j) => !j.on), `${what}: cancelled`); assert.deepEqual(p.lit('sounding'), [], what); assert.equal(p.off('stop'), what !== 'Play again', what);
  }
  const q = pageOf(false); q.press(63); q.click('play'); q.jobs[0]!.fn(); assert.deepEqual(q.lit('sounding'), [63]); assert.deepEqual(q.errors, []);
});

test('1236.10 names and tab stops: the staff and the 25 keys, each key a button named by a hidden span in the spelling of the named key; no aria-label on a key, no title; nothing is sent to a host', () => {
  const p = pageOf(), d = p.d, name = (m: number): string => d.getElementById(p.keyEl(m).getAttribute('aria-labelledby')).textContent; assert.deepEqual([...d.querySelectorAll('[tabindex]')].map((e: any) => e.id || 'key'), ['staff', ...Array(25).fill('key')]);
  assert.ok([...d.querySelectorAll('#strip .key')].every((g: any) => g.getAttribute('role') === 'button' && !g.hasAttribute('aria-label'))); assert.equal(d.getElementById('strip').hasAttribute('aria-hidden'), false); assert.deepEqual([60, 63, 84].map(name), ['piano key C 4', 'piano key E flat 4', 'piano key C 6']);
  const sel = d.getElementById('key'); sel.value = '4'; sel.dispatchEvent(new p.win.Event('change', { bubbles: true })); assert.equal(name(63), 'piano key D sharp 4'); assert.equal(d.querySelectorAll('[title]').length, 0); assert.doesNotMatch(read(), /postMessage|window\.parent|widget-state|localStorage|sessionStorage|fetch\(|XMLHttpRequest/);
});

test('1236.11 a tick above a high note is not cut: at every height a note can stand, its mark lies inside the staff', () => {
  for (let pos = -3; pos <= 12; pos++) { const p = pageOf(); for (let s = 0; s < 7; s++) p.tap(s, pos); p.click('check'); const H = +p.staff.getAttribute('viewBox').split(' ')[3], marks = [...p.d.querySelectorAll('#staff .mark')]; assert.equal(marks.length, 7, `pos ${pos}`); for (const m of marks as any[]) assert.ok(+m.getAttribute('y') >= 13 && +m.getAttribute('y') <= H - 2, `pos ${pos}: ${m.getAttribute('y')} of ${H}`); }
});

test('1236.12 the piano voice is the Scales player\'s block, byte for byte; the page with 1236 taken back is the page 1235 shipped', () => {
  assert.equal(blockOf(read(), 'piano voice'), blockOf(read('scales/resources/html/scale_player.html'), 'piano voice'));
  assert.equal(crypto.createHash('sha256').update(undoThrough(read(), '1236')).digest('hex'), '7d46234ba27d5eec9c03d6658ced2d9cc2d36d518db8c7ffa1784584192ad04b');
});
