// 2026-11-29-1061 - the three "build" circle exercises (circle_of_fifths/resources/html/circle_exercise_outer_ring.html, _inner_ring.html, _signature_counts.html):
// (1) ANY ORDER: any empty sector may be tapped first and the answer goes to it; with nothing tapped the first empty one clockwise from C is asked, as before;
// (2) the inner ring has the outer ring's strip of the twelve note names (the same blocks), marking the major key the half steps are counted down from;
// (3) the counts exercise draws the MAJOR SCALE of the asked key on the staff (an accidental before its note, no key signature) and says the count comes from that scale, never from a rule about the wheel.
// The files are read from what scripts/dev/make-circle-gadgets.mjs writes into a scratch vault (the Scales player copied from the bundle, captions.json from the live vault when it exists); src/circle-of-fifths-gadget.test.ts pins that the live vault and the bundle hold the same bytes.
// How tall each is in every state, and the staff as Chrome lays it out: scripts/dev/measure-circle-gadgets.mjs.
import { undoThrough } from './test-support/page-undo-registry.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { gadgetCaptionOf } from '../scripts/dev/caption-core.mjs';
import { accessibleName } from './test-support/accessible-name.ts';   // 2026-12-17-1179: a seat's name is the hidden span it points at, so these tests read the NAME, not an aria-label
import { pureOf, seeded } from './test-support/interval-ear-core-checks.ts';
import { staffName } from './test-support/staff-names-1251.ts';   // 2026-12-23-1251 (deliberate): the staff's name is a hidden text it points at, no longer an aria-label; the words are the same

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const OUTER = 'circle_exercise_outer_ring.html', INNER = 'circle_exercise_inner_ring.html', COUNTS = 'circle_exercise_signature_counts.html';
const RING_FILES = [OUTER, INNER, COUNTS];
const OTHERS = ['circle_of_fifths.html', 'circle_exercise_key_to_signature.html', 'circle_exercise_signature_to_key.html', 'circle_exercise_neighbours.html', 'circle_exercise_hear_distance.html'];
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1061-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  const live = path.join(os.homedir(), 'projects/music-theory/captions.json');
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(fs.existsSync(live) ? live : path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
// 2026-12-20-1224: the seat names of every wheel became words with both spellings at six; these tests pin the page as it was BEFORE that step (the registry takes it back), and 1224 pins the new names (src/seat-names-1224.test.ts)
const read = (f: string): string => undoThrough(fs.readFileSync(path.join(generatedDir(), f), 'utf8'), '1224');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const coreOf = (f: string): any => pureOf(scriptOf(read(f)));
const outer = () => coreOf(OUTER), inner = () => coreOf(INNER), counts = () => coreOf(COUNTS);
const block = (h: string, name: string): string => { const a = h.indexOf(`  // ==== ${name} BEGIN`), e = h.indexOf(`  // ==== ${name} END`); assert.ok(a > 0 && e > a, `no "${name}" block`); return h.slice(a, h.indexOf('\n', e) + 1); };

function open(file: string, seed = 7) {
  const h = read(file); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const seg = (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  return {
    doc, errors, click, seg,
    keydown: (e: any, k: string) => e.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })),
    text: (id: string): string => doc.getElementById(id).textContent.trim(), count: (sel: string): number => doc.querySelectorAll(sel).length,
    lit: (ring: string): number[] => [...doc.querySelectorAll(`.seg.${ring}.lit`)].map((e: any) => Number(e.getAttribute('data-sector'))),
    tile: (id: number): any => doc.getElementById(`tile-${id}`), btn: (n: number): any => doc.getElementById(n === 0 ? 'count-0' : n > 0 ? `count-s${n}` : `count-f${-n}`),
    strip: (): any[] => [...doc.querySelectorAll('#notestrip > *')], marked: (): number[] => [...doc.querySelectorAll('#notestrip > *')].map((e: any, i: number) => (e.attributes.length ? i : -1)).filter((i: number) => i >= 0),
  };
}

// ---- the facts the tests compare against, written from music theory, not from the page's own functions ---------------------------------------------------------------------------------
const NAMES = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const PC: Record<string, number> = { C: 0, G: 7, D: 2, A: 9, E: 4, B: 11, 'F♯/G♭': 6, 'F♯': 6, 'D♭': 1, 'A♭': 8, 'E♭': 3, 'B♭': 10, F: 5 };
const TILE = (k: number): string => (k === 6 ? 'F♯/G♭' : NAMES[k]);
const SIGNED = (k: number): number => (k <= 6 ? k : k - 12);
const SCALES: Array<[number, boolean, string]> = [
  [0, false, 'C D E F G A B'], [1, false, 'G A B C D E F♯'], [2, false, 'D E F♯ G A B C♯'], [3, false, 'A B C♯ D E F♯ G♯'], [4, false, 'E F♯ G♯ A B C♯ D♯'], [5, false, 'B C♯ D♯ E F♯ G♯ A♯'],
  [6, false, 'F♯ G♯ A♯ B C♯ D♯ E♯'], [6, true, 'G♭ A♭ B♭ C♭ D♭ E♭ F'], [7, false, 'D♭ E♭ F G♭ A♭ B♭ C'], [8, false, 'A♭ B♭ C D♭ E♭ F G'], [9, false, 'E♭ F G A♭ B♭ C D'], [10, false, 'B♭ C D E♭ F G A'], [11, false, 'F G A B♭ C D E'],
];
const scaleOf = (k: number, alt = false): string[] => SCALES.find(([s, a]) => s === k && a === alt)![2].split(' ');
const spoken = (n: string): string => n.replace('♯', ' sharp').replace('♭', ' flat');
const shuffled = (seed: number, list: number[]): number[] => { const rng = seeded(seed), a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// =====================================================================================================================================================================================================
// (1) any order: the shared blocks and the pure core
// =====================================================================================================================================================================================================
test('1061 blocks: the ring pick block is the same in the three ring exercises and in no other circle file; the strip blocks, markup and styles are the same in the outer and inner ring and in no other', () => {
  for (const name of ['circle ring pick']) { for (const f of RING_FILES) assert.equal(block(read(f), name), block(read(OUTER), name), `${f}: ${name}`); for (const f of OTHERS) assert.ok(!read(f).includes(`// ==== ${name} BEGIN`), `${f}: ${name}`); }
  for (const name of ['circle strip core', 'circle strip view']) { assert.equal(block(read(INNER), name), block(read(OUTER), name), name); for (const f of [COUNTS, ...OTHERS]) assert.ok(!read(f).includes(`// ==== ${name} BEGIN`), `${f}: ${name}`); }
  const part = (f: string, re: RegExp): string => { const m = re.exec(read(f)); assert.ok(m, `${f}: ${re}`); return m![0]; };
  for (const re of [/<div id="notestrip"[^\n]*/, /\n  #notestrip \{[\s\S]*?#notestrip \{ grid-template-columns[^\n]*/]) assert.equal(part(INNER, re), part(OUTER, re), String(re));
  for (const f of RING_FILES) assert.equal((read(f).match(/function rgAsked\(/g) ?? []).length, 1, `${f}: one copy`);
  for (const f of [OUTER, INNER]) { assert.equal((read(f).match(/var RG_STRIP = /g) ?? []).length, 1, `${f}: one list of the names`); assert.equal((read(f).match(/function rgStripTile\(/g) ?? []).length, 1); }
});

test('1061 pick (pure): the slot asked is the tapped one while it is empty, else the first empty one clockwise from C; a placed slot is "taken", nothing happens out of range or after the end; moving the question drops the wrong marks and the note', () => {
  const x = outer();
  const none = Array(12).fill(false), some = [true, false, false, true, false, false, false, false, false, false, false, false];
  assert.equal(x.rgFirstEmpty(none), 0); assert.equal(x.rgFirstEmpty(some), 1); assert.equal(x.rgFirstEmpty(Array(12).fill(true)), -1);
  assert.equal(x.rgAsked(some, null), 1); assert.equal(x.rgAsked(some, 7), 7); assert.equal(x.rgAsked(some, 0), 1, 'a filled pick falls back'); assert.equal(x.rgAsked(some, 3), 1); assert.equal(x.rgAsked(Array(12).fill(true), 4), -1);
  const st = { phase: 'playing', pick: null, wrong: [5], note: 'n', other: 1 };
  let r = x.rgPick(st, some, 7); assert.equal(r.event, 'picked'); same(r.state, { phase: 'playing', pick: 7, wrong: [], note: '', other: 1 }); same(st.wrong, [5], 'the input is untouched');
  r = x.rgPick(st, some, 1); assert.equal(r.event, 'picked', 'the slot already asked'); same(r.state.wrong, [5], 'its marks stay'); assert.equal(r.state.note, 'n'); assert.equal(r.state.pick, 1);
  r = x.rgPick(st, some, 3); assert.equal(r.event, 'taken'); assert.ok(r.state === st);
  for (const k of [-1, 12, 99]) { r = x.rgPick(st, some, k); assert.equal(r.event, 'ignored', String(k)); assert.ok(r.state === st); }
  const done = { ...st, phase: 'done' }; r = x.rgPick(done, some, 7); assert.equal(r.event, 'ignored'); assert.ok(r.state === done);
  assert.equal(x.rgPick(done, some, 3).event, 'ignored', 'after the end not even "taken"');
});

test('1061 outer (pure): tapping a slot first asks it and the answer goes to that slot only; then the first empty slot is asked again; the strip marks the key the question counts from (2026-11-29-1065), not the slot tapped', () => {
  const x = outer(); const st = x.o1Start(seeded(1)); assert.equal(x.o1Next(st), 1); assert.equal(x.o1StripIndex(st), 3, 'C');
  let r = x.o1Pick(st, 6); assert.equal(r.event, 'picked'); assert.equal(x.o1Next(r.state), 6); assert.equal(x.o1StripIndex(r.state), 3, 'picking moves no mark'); same(r.state.placed, st.placed);
  assert.equal(x.o1Tap(r.state, 1).event, 'wrong', 'G was right for the default slot, not for this one');
  r = x.o1Pick(r.state, 9); assert.equal(x.o1Next(r.state), 9, 'another tap moves the question');
  r = x.o1Tap(r.state, 9); assert.equal(r.event, 'right'); same(r.state.placed.map((p: boolean, i: number) => (p ? i : -1)).filter((i: number) => i >= 0), [0, 9]);
  assert.equal(x.o1Next(r.state), 1, 'back to the first empty slot'); assert.equal(x.o1StripIndex(r.state), 3, 'C, the key slot 1 counts from, though E♭ was tapped last'); assert.equal(r.state.mine, 1);
  assert.equal(x.o1Pick(r.state, 9).event, 'taken'); assert.equal(x.o1Pick(r.state, 0).event, 'taken', 'C is given');
  assert.equal(x.o1Tap(r.state, 9).event, 'ignored', 'no key is answered twice');
});

test('1061 outer (pure): a wrong mark belongs to the slot asked: after the question moves, a key marked wrong can be the right one', () => {
  const x = outer(); let r = x.o1Tap(x.o1Start(seeded(1)), 5); assert.equal(r.event, 'wrong'); same(r.state.wrong, [5]);
  r = x.o1Pick(r.state, 5); same(r.state.wrong, []); assert.equal(r.state.note, '');
  r = x.o1Tap(r.state, 5); assert.equal(r.event, 'right'); assert.equal(r.state.placed[5], true);
});

test('1061 outer words: after an empty previous slot the question counts from the nearest placed key going back and says how many times; with the previous slot placed the words are as before', () => {
  const x = outer(); const st = x.o1Start(seeded(1)); const ask = (s: any, k: number): any => x.o1Pick(s, k).state;
  assert.equal(x.o1Prompt(ask(st, 6)), 'Exercise: build the middle ring. C is given at the top. Count seven half steps up, six times, from C and tap that key.');
  assert.equal(x.o1Prompt(ask(st, 3)), 'Exercise: build the middle ring. C is given at the top. Count seven half steps up, three times, from C and tap that key.');
  assert.equal(x.o1Prompt(ask(st, 2)), 'Exercise: build the middle ring. C is given at the top. Count seven half steps up, twice, from C and tap that key.');
  assert.equal(x.o1Prompt(ask(st, 11)), 'Exercise: build the middle ring. C is given at the top. Count seven half steps up, eleven times, from C and tap that key.');
  assert.equal(x.o1Prompt(ask(st, 1)), 'Exercise: build the middle ring. C is given at the top. Count seven half steps up from C and tap that key.');
  let s = x.o1Tap(ask(st, 2), 2).state;                                          // C and D placed
  assert.equal(x.o1Prompt(ask(s, 5)), 'Exercise: build the middle ring. Count seven half steps up, three times, from D and tap that key.', 'the nearest placed key going back, not C');
  assert.equal(x.o1Prompt(ask(s, 3)), 'Exercise: build the middle ring. Count seven half steps up from D and tap that key.');
  assert.equal(x.o1Prompt(s), 'Exercise: build the middle ring. Count seven half steps up from C and tap that key.', 'the default slot (G)');
  assert.equal(x.o1Announce(ask(s, 5), 'picked'), 'Count seven half steps up, three times, from D and tap that key.');
  assert.equal(x.o1Announce(s, 'taken', 2), 'D is already placed.'); assert.equal(x.o1Announce(s, 'taken', 0), 'C is already placed.');
  s = x.o1Tap(ask(s, 6), 6).state; assert.equal(x.o1Announce(s, 'taken', 6), 'F♯/G♭ is already placed.');
  assert.equal(x.o1Prompt(ask(s, 9)), 'Exercise: build the middle ring. Count seven half steps up, three times, from F♯/G♭ and tap that key.');
});

test('1061 outer words: for every slot and every set of placed keys, counting seven half steps that many times from the named key lands on the asked slot, and the named key is the nearest placed one going back', () => {
  const x = outer(); const rng = seeded(17); let multi = 0;
  for (let n = 0; n < 400; n++) {
    let s = x.o1Start(seeded(n)); const set = new Set([0]);
    for (let k = 1; k < 12; k++) if (rng() < 0.4) { s = x.o1Tap(x.o1Pick(s, k).state, k).state; set.add(k); }
    for (let k = 1; k < 12; k++) {
      if (set.has(k)) continue; const asked = x.o1Pick(s, k).state; const m = /Count seven half steps up(?:, (twice|\w+ times),)? from (\S+) and tap that key\.$/.exec(x.o1Prompt(asked))!; assert.ok(m, x.o1Prompt(asked));
      const times = m[1] === undefined ? 1 : m[1] === 'twice' ? 2 : ['', '', '', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'].indexOf(m[1].split(' ')[0]);
      const from = Math.max(...[...set].filter((j) => j < k)); assert.equal(m[2], TILE(from), `slot ${k}`); assert.equal(times, k - from, `slot ${k}`); assert.equal((PC[m[2]] + 7 * times) % 12, PC[TILE(k)], `slot ${k}`); if (times > 1) multi++;
    }
  }
  assert.ok(multi > 100, 'non-vacuity');
});

test('1061 outer words: a wrong key after a longer count names no key but the tapped one and the one counted from; with one step it still says how far above it is', () => {
  const x = outer(); const st = x.o1Start(seeded(1)); const three = x.o1Pick(st, 3).state;
  let r = x.o1Tap(three, 5); assert.equal(r.event, 'wrong'); assert.equal(r.state.note, 'B is not seven half steps up, three times, from C.'); assert.equal(x.o1Announce(r.state, 'wrong'), 'Not that one. B is not seven half steps up, three times, from C.');
  assert.ok(x.o1Prompt(r.state).endsWith('Count seven half steps up, three times, from C and tap that key. B is not seven half steps up, three times, from C.'));
  for (let k = 2; k < 12; k++) { let s = x.o1Pick(st, k).state; for (let t = 1; t < 12; t++) { if (t === k) continue; const w = x.o1Tap(s, t); assert.equal(w.event, 'wrong'); assert.ok(w.state.note.startsWith(`${TILE(t)} is not seven half steps up, `) && w.state.note.endsWith(', from C.'), w.state.note); s = w.state; } assert.equal(s.phase, 'playing'); }
  assert.equal(x.o1Tap(x.o1Pick(st, 1).state, 5).state.note, 'B is eleven half steps above C, not seven.');
});

test('1061 inner (pure): any empty inner slot first; the words ask for the relative minor of that major; the answer goes to that slot; the strip marks the MAJOR key counted down from, and nothing at the end', () => {
  const x = inner(); const st = x.i2Start(seeded(1)); assert.equal(x.i2Next(st), 0); assert.equal(x.i2StripIndex(st), 3, 'C');
  let r = x.i2Pick(st, 6); assert.equal(r.event, 'picked'); assert.equal(x.i2Next(r.state), 6); assert.equal(x.i2StripIndex(r.state), 9, 'F♯/G♭');
  assert.equal(x.i2Prompt(r.state), 'Exercise: build the inner ring. Tap the relative minor of F♯/G♭ major: it goes under F♯/G♭.'); assert.equal(x.i2Announce(r.state, 'picked'), 'Tap the relative minor of F♯/G♭ major: it goes under F♯/G♭.');
  const w = x.i2Tap(r.state, 0); assert.equal(w.event, 'wrong'); assert.match(w.state.note, /^A minor is nine half steps below F♯\/G♭ major, not three: /);
  r = x.i2Pick(w.state, 0); same(r.state.wrong, []); assert.equal(r.state.note, ''); r = x.i2Tap(r.state, 0); assert.equal(r.event, 'right', 'a key marked wrong elsewhere is right under C');
  assert.equal(x.i2Next(r.state), 1, 'the first empty slot'); assert.equal(x.i2StripIndex(r.state), 10, 'G'); assert.equal(x.i2Pick(r.state, 0).event, 'taken'); assert.equal(x.i2Announce(r.state, 'taken', 0), 'A minor is already placed.'); assert.equal(x.i2Tap(r.state, 0).event, 'ignored');
  r = x.i2Tap(x.i2Pick(r.state, 9).state, 9); assert.equal(r.event, 'right'); same(r.state.filled.map((p: boolean, i: number) => (p ? i : -1)).filter((i: number) => i >= 0), [0, 9]); assert.equal(x.i2Next(r.state), 1);
  for (let k = 0; k < 12; k++) { const p = x.i2Pick(x.i2Start(seeded(1)), k).state; assert.equal((9 + x.i2StripIndex(p)) % 12, PC[TILE(k)], `the marked tile is the major of slot ${k}`); }
  let all = x.i2Start(seeded(1)); for (let k = 0; k < 12; k++) all = x.i2Tap(all, k).state; assert.equal(x.i2StripIndex(all), -1); assert.equal(x.i2Pick(all, 3).event, 'ignored');
});

test('1061 counts (pure): any key first; the count goes to it; the marks, the note and the last sentence go when the question moves; a key with its count is "taken"', () => {
  const x = counts(); const st = x.c3Start(); assert.equal(x.c3Next(st), 0);
  let r = x.c3Pick(st, 9); assert.equal(r.event, 'picked'); assert.equal(x.c3Next(r.state), 9);
  assert.equal(x.c3Tap(r.state, 0).event, 'wrong', 'C\'s count is not E♭\'s');
  r = x.c3Pick(x.c3Tap(r.state, 2).state, 2); same(r.state.wrong, []); assert.equal(r.state.note, ''); r = x.c3Tap(r.state, 2); assert.equal(r.event, 'right', 'a count marked wrong elsewhere is right for D');
  same(r.state.counts, [null, null, 2, null, null, null, null, null, null, null, null, null]); assert.equal(x.c3Next(r.state), 0, 'back to the first empty key');
  assert.match(r.state.say, /^The D major scale/); const moved = x.c3Pick(r.state, 4).state; assert.equal(moved.say, '', 'a new question drops the last sentence');
  assert.equal(x.c3Pick(r.state, 2).event, 'taken'); assert.equal(x.c3Announce(r.state, 'taken', 2), 'D major already has its count. The D major scale has 2 sharps: F♯, C♯.');   // 2026-11-30-1066: the count is said too
  r = x.c3Tap(x.c3Pick(r.state, 9).state, -3); assert.equal(r.event, 'right'); assert.equal(r.state.counts[9], -3); assert.equal(r.state.counts[0], null);
});

test('1061 counts (pure): six o\'clock shows F♯ major first; a tap on it while it is asked switches the staff to G♭ major and back; either count is taken; leaving it goes back to F♯', () => {
  const x = counts(); let r = x.c3Pick(x.c3Start(), 6); assert.equal(r.event, 'picked'); assert.equal(r.state.flat6, false);
  r = x.c3Pick(r.state, 6); assert.equal(r.event, 'spelling'); assert.equal(r.state.flat6, true); assert.equal(x.c3Next(r.state), 6); assert.equal(x.c3Announce(r.state, 'spelling'), 'The staff shows G♭ major.');
  assert.match(x.c3Prompt(r.state), / The staff shows G♭ major; tap that sector again for F♯ major\.$/);
  const w = x.c3Tap(r.state, -5); assert.equal(w.event, 'wrong'); assert.match(w.state.note, /the G♭ major scale/);
  const back = x.c3Pick(w.state, 6); assert.equal(back.event, 'spelling'); assert.equal(back.state.flat6, false); same(back.state.wrong, [-5], 'the wrong counts of this slot stay wrong'); assert.equal(back.state.note, '', 'the note spoke of the other spelling');
  for (const flat of [false, true]) for (const signed of [6, -6]) { let s = x.c3Pick(x.c3Start(), 6).state; if (flat) s = x.c3Pick(s, 6).state; const a = x.c3Tap(s, signed); assert.equal(a.event, 'right'); assert.equal(a.state.counts[6], signed); assert.equal(a.state.flat6, false); }
  assert.equal(x.c3Pick(r.state, 2).state.flat6, false, 'moving away');
  let t = x.c3Start(); for (let k = 0; k < 6; k++) t = x.c3Tap(t, SIGNED(k)).state; assert.equal(x.c3Next(t), 6); assert.equal(t.flat6, false);
  assert.equal(x.c3Pick(t, 6).event, 'spelling', 'six o\'clock lit by default: a tap on it is a tap on the lit sector');
});

test('1061 any order, all three: twenty random orders build the whole ring, each answer to the slot tapped; with nothing tapped the order is still clockwise from C', () => {
  const o = outer(), i = inner(), c = counts();
  for (let n = 0; n < 20; n++) {
    let a = o.o1Start(seeded(n)); const orderA = shuffled(n, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const [at, k] of orderA.entries()) { a = o.o1Pick(a, k).state; assert.equal(o.o1Next(a), k); const wrong = orderA.slice(at + 1)[0]; if (wrong !== undefined) { const w = o.o1Tap(a, wrong); assert.equal(w.event, 'wrong'); a = w.state; } const r = o.o1Tap(a, k); assert.equal(r.event, at === 10 ? 'built' : 'right'); a = r.state; let j = o.o1Next(a) - 1; while (j > 0 && !a.placed[j]) j--; assert.equal(o.o1StripIndex(a), o.o1Next(a) < 0 ? -1 : (PC[TILE(j)] + 3) % 12); }
    assert.equal(a.phase, 'done'); assert.ok(a.placed.every(Boolean)); assert.equal(o.o1Next(a), -1); assert.equal(o.o1Prompt(a), 'Exercise done. ' + o.o1Answer());
    let b = i.i2Start(seeded(n)); const orderB = shuffled(n + 100, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const [at, k] of orderB.entries()) { b = i.i2Pick(b, k).state; const r = i.i2Tap(b, k); assert.equal(r.event, at === 11 ? 'built' : 'right'); b = r.state; }
    assert.equal(b.phase, 'done'); assert.ok(b.filled.every(Boolean));
    let d = c.c3Start(); const orderC = shuffled(n + 200, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const [at, k] of orderC.entries()) { d = c.c3Pick(d, k).state; assert.equal(c.c3Next(d), k); const r = c.c3Tap(d, SIGNED(k)); assert.equal(r.event, at === 11 ? 'built' : 'right'); d = r.state; }
    assert.equal(d.phase, 'done'); same(d.counts, [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1]);
  }
  let s = o.o1Start(seeded(1)); for (let k = 1; k < 12; k++) { assert.equal(o.o1Next(s), k, 'the default order'); s = o.o1Tap(s, k).state; }
});

// =====================================================================================================================================================================================================
// (1) any order: the pages
// =====================================================================================================================================================================================================
test('1061 outer page: tap the seventh slot first and the question follows; the answer fills only that slot; a placed slot says so and changes nothing else; the inner ring does nothing; opened again it forgets the tap', () => {
  let p = open(OUTER); same(p.errors, []); same(p.lit('major'), [1]);
  p.click(p.seg('major', 6)); same(p.lit('major'), [6]);
  assert.equal(p.text('prompt'), 'Exercise: build the middle ring. C is given at the top. Count seven half steps up, six times, from C and tap that key.'); assert.equal(p.text('sr'), 'Count seven half steps up, six times, from C and tap that key.');
  assert.equal(accessibleName(p.seg('major', 6)), 'Empty slot at six o\'clock, lit'); assert.equal(accessibleName(p.seg('major', 1)), 'Empty slot at one o\'clock'); assert.equal(accessibleName(p.seg('major', 0)), 'C major');
  p.click(p.tile(1)); assert.match(p.text('prompt'), /G is not seven half steps up, six times, from C\.$/); assert.match(p.tile(1).getAttribute('class'), /wrongbtn/);
  p.click(p.seg('major', 3)); same(p.lit('major'), [3]); assert.equal(p.count('#bank button.wrongbtn'), 0, 'the marks go with the slot');
  p.click(p.seg('major', 6)); p.click(p.tile(6)); assert.equal(p.count('.seg.major.found'), 2); assert.match(p.seg('major', 6).getAttribute('class'), /\bfound\b/); same(p.lit('major'), [1]); same(p.marked(), [3], 'the strip: C, the key slot 1 counts from (2026-11-29-1065)');
  assert.equal(p.text('prompt'), 'Exercise: build the middle ring. Count seven half steps up from C and tap that key.');
  const prompt = p.text('prompt'), picture = p.doc.getElementById('wheel').innerHTML.replace(/ tabindex="-?\d+"/g, '');
  for (const k of [0, 6]) { p.click(p.seg('major', k)); assert.equal(p.text('sr'), `${TILE(k)} is already placed.`); assert.equal(p.text('prompt'), prompt); assert.equal(p.doc.getElementById('wheel').innerHTML.replace(/ tabindex="-?\d+"/g, ''), picture); }
  const body = p.doc.body.innerHTML; p.click(p.seg('minor', 4)); assert.equal(p.doc.body.innerHTML, body, 'the inner ring is not part of this exercise');
  p = open(OUTER); same(p.lit('major'), [1]); assert.match(p.text('prompt'), /Count seven half steps up from C and tap that key\.$/); same(p.marked(), [3]);
  for (const k of shuffled(4, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])) { p.click(p.seg('major', k)); same(p.lit('major'), [k]); p.click(p.tile(k)); }
  assert.match(p.text('prompt'), /^Exercise done\. The middle ring, clockwise from C: /); assert.equal(p.count('.seg.major.found'), 12); assert.equal(p.count('.seg.lit'), 0); assert.match(p.text('sr'), /^Done\. /); assert.equal(p.count('.seg.open'), 0);
  const end = p.doc.body.innerHTML; for (let k = 0; k < 12; k++) p.click(p.seg('major', k)); assert.equal(p.doc.body.innerHTML.replace(/ tabindex="-?\d+"/g, ''), end.replace(/ tabindex="-?\d+"/g, ''), 'nothing after the end'); same(p.errors, []);
});

test('1061 inner page: tap any empty minor slot first; the major above it is marked, the strip follows, the answer goes under it; the outer ring does nothing', () => {
  let p = open(INNER); same(p.errors, []); same(p.lit('minor'), [0]);
  p.click(p.seg('minor', 6)); same(p.lit('minor'), [6]); assert.match(p.seg('major', 6).getAttribute('class'), /\btonic\b/); assert.equal(p.count('.seg.major.tonic'), 1); same(p.marked(), [9]);
  assert.equal(p.text('prompt'), 'Exercise: build the inner ring. Tap the relative minor of F♯/G♭ major: it goes under F♯/G♭.'); assert.equal(p.text('sr'), 'Tap the relative minor of F♯/G♭ major: it goes under F♯/G♭.');
  assert.equal(accessibleName(p.seg('minor', 6)), 'Empty slot under F♯/G♭ major, lit'); assert.equal(accessibleName(p.seg('minor', 1)), 'Empty slot under G major');
  p.click(p.tile(6)); assert.equal(p.count('.seg.minor.found'), 1); assert.match(p.seg('minor', 6).getAttribute('class'), /\bfound\b/); same(p.lit('minor'), [0]); same(p.marked(), [3]);
  p.click(p.seg('minor', 6)); assert.equal(p.text('sr'), 'D♯/E♭ minor is already placed.'); same(p.lit('minor'), [0]);
  const body = p.doc.body.innerHTML; p.click(p.seg('major', 4)); assert.equal(p.doc.body.innerHTML, body, 'the outer ring is not tapped in this exercise');
  p = open(INNER); same(p.lit('minor'), [0]); same(p.marked(), [3]);
  for (const k of shuffled(9, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])) { p.click(p.seg('minor', k)); p.click(p.tile(k)); }
  assert.match(p.text('prompt'), /^Exercise done\. Each relative minor is three half steps below its major: /); assert.equal(p.count('.seg.minor.found'), 12); same(p.marked(), [], 'no key is asked: nothing is marked'); assert.equal(p.count('.seg.open'), 0); same(p.errors, []);
});

test('1061 counts page: tap a key on either ring first; the tapped count goes to it (2026-11-30-1068z: nothing is typed); a counted key says so', () => {
  let p = open(COUNTS); same(p.errors, []); same(p.lit('major'), [0]);
  p.click(p.seg('major', 9)); same(p.lit('major'), [9]); same(p.lit('minor'), [9]); assert.equal(p.text('prompt'), 'Exercise: add the number of sharps or flats. E♭ major is lit. Count the sharps or flats in its scale on the staff, then tap the count.');
  assert.equal(p.text('sr'), 'E♭ major is lit. Count the sharps or flats in its scale on the staff, then tap the count.'); assert.equal(accessibleName(p.seg('major', 9)), 'E♭ major, empty count, lit');
  p.click(p.btn(-3)); assert.equal(p.doc.querySelector('.seg.major[data-sector="9"] .count')!.textContent, '3♭'); same(p.lit('major'), [0]);
  assert.equal([...p.doc.querySelectorAll('.seg.major .count')].filter((c: any) => c.textContent !== '').length, 1);
  p.click(p.seg('minor', 4)); same(p.lit('major'), [4]); p.click(p.btn(4)); assert.equal(p.doc.querySelector('.seg.major[data-sector="4"] .count')!.textContent, '4♯');
  p.click(p.seg('major', 9)); assert.equal(p.text('sr'), 'E♭ major already has its count. The E♭ major scale has 3 flats: E♭, A♭, B♭.'); same(p.lit('major'), [0]); p.click(p.seg('minor', 9)); assert.equal(p.text('sr'), 'E♭ major already has its count. The E♭ major scale has 3 flats: E♭, A♭, B♭.');
  p = open(COUNTS); same(p.lit('major'), [0]);
  for (const k of shuffled(5, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])) { p.click(p.seg('major', k)); same(p.lit('major'), [k]); p.click(p.btn(SIGNED(k))); }
  assert.match(p.text('prompt'), /^Exercise done\. /); assert.equal(p.count('.seg.major.found'), 12); assert.equal(p.count('.seg.open'), 0); assert.match(p.text('sr'), /^Done\. /); same(p.errors, []);
});

test('1061 keyboard, all three: the sectors of the ring being built are buttons with one tab stop that sits on the lit sector; the arrows move, Enter and Space choose; the other ring takes no focus; without a tap the lit slot is the first empty one', () => {
  for (const [f, ring, lead] of [[OUTER, 'major', 1], [INNER, 'minor', 0], [COUNTS, 'major', 0]] as Array<[string, string, number]>) {
    const p = open(f); const other = ring === 'major' ? 'minor' : 'major'; const stops = (r: string): number[] => [...p.doc.querySelectorAll(`.seg.${r}`)].filter((e: any) => e.getAttribute('tabindex') === '0').map((e: any) => Number(e.getAttribute('data-sector')));
    for (let k = 0; k < 12; k++) { assert.equal(p.seg(ring, k).getAttribute('role'), 'button', `${f} ${k}`); assert.ok(p.seg(ring, k).getAttribute('tabindex') !== null); assert.equal(p.seg(other, k).getAttribute('tabindex'), null, `${f}: the other ring`); assert.equal(p.seg(other, k).getAttribute('role'), 'img'); }
    same(stops(ring), [lead], `${f}: the tab stop is on the lit sector`);
    if (f === COUNTS) p.click(p.btn(0)); else p.click(p.tile(lead));
    same(stops(ring), [lead + 1], `${f}: it follows the default order`);
    p.keydown(p.seg(ring, lead + 1), 'ArrowRight'); same(stops(ring), [lead + 2]); p.keydown(p.seg(ring, lead + 2), 'ArrowRight'); same(stops(ring), [lead + 3]);
    same(p.lit(ring), [lead + 1], `${f}: moving the focus asks nothing`);
    p.keydown(p.seg(ring, lead + 3), 'Enter'); same(p.lit(ring), [lead + 3]); same(stops(ring), [lead + 3], 'the focus stays where the key was pressed');
    p.keydown(p.seg(ring, lead + 3), 'ArrowRight'); p.keydown(p.seg(ring, lead + 4), ' '); same(p.lit(ring), [lead + 4]);
    p.keydown(p.seg(other, 8), 'Enter'); if (f !== COUNTS) same(p.lit(ring), [lead + 4]);
    assert.equal(p.count('.seg.open'), f === COUNTS ? 22 : (f === OUTER ? 10 : 11), `${f}: the empty sectors of the ring(s) to build look pressable`); same(p.errors, []);
  }
  for (const f of RING_FILES) { const h = read(f); assert.match(h, /\.seg\.open \{ cursor: pointer; \}/, f); assert.match(h, /\.seg\.empty\.lit:focus-visible path \{[^}]*stroke: #1963D1/, `${f}: the focus shows on the lit empty slot (2026-11-30-1066: in its own blue, not the asked key's red)`); }
});

// =====================================================================================================================================================================================================
// (2) the strip in the inner ring
// =====================================================================================================================================================================================================
test('1061 inner strip: the twelve names above the wheel (2026-12-09-1129: they were between the wheel and the keys), role img with its label, one marked tile (the major key of the lit slot), nothing tappable, the wrap note; the shared tile helper names the right key for all twelve sectors', () => {
  const o = outer(), x = inner(); same(x.rgStripNames(), o.o1StripNames()); same(x.rgStripNames(), ['A', 'A♯/B♭', 'B', 'C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭']);
  for (let k = 0; k < 12; k++) assert.ok(x.rgStripNames()[x.rgStripTile(k)].split('/').includes(NAMES[k]), `sector ${k}`);
  x.rgStripNames().push('x'); assert.equal(x.rgStripNames().length, 12);
  const p = open(INNER); const strip = p.doc.getElementById('notestrip') as any; assert.ok(strip, 'the strip');
  assert.equal(strip.getAttribute('role'), 'img'); assert.equal(strip.getAttribute('aria-label'), 'The twelve note names, a half step apart: A, A sharp or B flat, B, C, C sharp or D flat, D, D sharp or E flat, E, F, F sharp or G flat, G, G sharp or A flat.');
  same(p.strip().map((e) => e.textContent), x.rgStripNames()); assert.ok(p.doc.getElementById('wrapnote') === null);
  assert.equal(strip.querySelectorAll('button, a, input, [tabindex], [role]').length, 0); assert.equal(strip.getAttribute('tabindex'), null);
  same(p.marked(), [3]); assert.equal(p.strip()[3].getAttribute('class'), 'now'); assert.equal(p.strip()[3].attributes.length, 1);
  const before = p.doc.body.innerHTML; for (const e of p.strip()) p.click(e); assert.equal(p.doc.body.innerHTML, before, 'a tap on the strip changes nothing');
  p.click(p.tile(5)); same(p.marked(), [3], 'a wrong key does not move it');
  p.click(p.tile(0)); same(p.marked(), [10], 'G, the next major asked');
  const h = read(INNER); assert.ok(h.indexOf('id="notestrip"') < h.indexOf('id="wheel"'), '2026-12-09-1129 (deliberate, the driver 2026-12-08 R1 "same for other 3 widgets"): above the wheel, no longer between the wheel and the keys');
  assert.doesNotMatch(read(COUNTS), /notestrip|wrapnote|rgStrip/);
});

// =====================================================================================================================================================================================================
// (3) the scale on the staff, and what the counts exercise says
// =====================================================================================================================================================================================================
test('1061 staff (pure): the seven notes of the major scale of every key, spelled by letter names, going up from the tonic; F♯ has E♯, G♭ is written with flats, D♭ has C and F', () => {
  const x = counts(); const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
  for (const [k, alt, want] of SCALES) {
    const s = x.c3StaffNotes(k, alt); same(s.notes.map((n: any) => 'CDEFGAB'[n.l] + (n.a === 1 ? '♯' : n.a === -1 ? '♭' : n.a === 0 ? '' : '??')), want.split(' '), `sector ${k} ${alt}`);
    assert.equal(s.midis.length, 7); assert.ok(s.midis[0] >= 60 && s.midis[0] <= 71, 'the tonic is in the octave from middle C'); same(s.midis.slice(1).map((m: number, i: number) => m - s.midis[i]), [2, 2, 1, 2, 2, 2], 'a major scale, going up');
    s.notes.forEach((n: any, i: number) => assert.equal((LETTER_PC[n.l] + n.a + 12) % 12, s.midis[i] % 12, `${k}: the spelling sounds the note`));
    assert.equal(x.c3StaffLabel(k, alt), `Treble staff: the ${spoken(want.split(' ')[0])} major scale, going up: ${want.split(' ').map(spoken).join(', ')}`);
  }
  assert.equal(SCALES.length, 13);
});

// What is DRAWN: every note head read back as a letter from its height (the bottom line is E4), with the sharp or flat written just before it.
function drawnNotes(p: any): { notes: string[]; pos: number[]; xs: number[] } {
  const staff = p.doc.getElementById('staff'); const heads = [...staff.querySelectorAll('ellipse.head')] as any[]; const accs = [...staff.querySelectorAll('text.acc')] as any[]; let used = 0;
  const out = heads.map((h) => {
    const cx = +h.getAttribute('cx'), cy = +h.getAttribute('cy'); const exact = 14 + 0.5 - cy / 4.4, pos = Math.round(exact); assert.ok(Math.abs(exact - pos) < 1e-6, 'a head sits on a line or in a space');
    const mine = accs.filter((a) => Math.abs(+a.getAttribute('y') - (cy + 4.5)) < 1e-6 && +a.getAttribute('x') < cx - +h.getAttribute('rx') && cx - +a.getAttribute('x') < 20); assert.ok(mine.length <= 1); used += mine.length;
    return { note: 'CDEFGAB'[(((pos + 2) % 7) + 7) % 7] + (mine[0]?.textContent ?? ''), pos, x: cx };
  });
  assert.equal(used, accs.length, 'every sharp or flat on the staff stands before a note (no key signature)');
  return { notes: out.map((n) => n.note), pos: out.map((n) => n.pos), xs: out.map((n) => n.x) };
}
function checkStaff(p: any, k: number, alt: boolean, what: string): void {
  const d = drawnNotes(p), want = scaleOf(k, alt); same(d.notes, want, `${what}: the notes drawn for sector ${k}${alt ? ' (flats)' : ''}`);
  same(d.pos, d.pos.map((_, i) => d.pos[0] + i), `${what}: going up, one place each`); assert.ok(d.xs.every((x, i) => i === 0 || x > d.xs[i - 1]), 'left to right');
  assert.equal(p.count('#staff .acc.sig'), 0, `${what}: no key signature`); assert.equal(p.count('#staff .staffline'), 5);
  assert.equal(p.count('#staff .head.tonic'), 1, `${what}: only the key note is ringed`); assert.match(p.doc.querySelector('#staff .head[data-index="0"]').getAttribute('class'), /\btonic\b/);
  assert.equal(p.count('#staff .ledger'), d.pos.filter((v) => v <= -2 || v >= 10).length, `${what}: the ledger lines`);
  assert.equal(staffName(p.doc), `Treble staff: the ${spoken(want[0])} major scale, going up: ${want.map(spoken).join(', ')}`);
}

test('1061 staff (page): a tap on any key draws that key\'s scale, all twelve and both spellings of six o\'clock', () => {
  for (const [k, alt] of SCALES) { const p = open(COUNTS); p.click(p.seg('major', k)); if (alt) p.click(p.seg('major', 6)); if (k === 6 && !alt) { /* the first tap shows sharps */ } checkStaff(p, k, alt, 'tapped'); same(p.errors, []); }
  const p = open(COUNTS); checkStaff(p, 0, false, 'fresh'); assert.equal(p.count('#staff .acc'), 0, 'C: no sharps or flats');
  p.click(p.seg('minor', 1)); checkStaff(p, 1, false, 'the inner ring'); same([...p.doc.querySelectorAll('#staff .acc')].map((e: any) => e.textContent), ['♯'], 'G: one F♯');
  p.click(p.seg('major', 7)); checkStaff(p, 7, false, 'D♭'); assert.equal(p.count('#staff .acc'), 5);
});

test('1061 staff (page): it redraws on every new question: after a right answer, a wrong one keeps it, a counted key shows its own (2026-11-30-1066), six o\'clock switches, opened again it shows C, the end empties it', () => {
  let p = open(COUNTS);
  for (let k = 0; k < 12; k++) { checkStaff(p, k, false, 'the default order'); p.click(p.btn(k === 0 ? 1 : 0)); checkStaff(p, k, false, 'after a wrong count'); if (k === 6) { p.click(p.seg('major', 6)); checkStaff(p, 6, true, 'switched'); p.click(p.seg('minor', 6)); checkStaff(p, 6, false, 'switched back'); p.click(p.seg('major', 6)); } if (k > 0) { p.click(p.seg('major', 0)); checkStaff(p, 0, false, 'a tap on a counted key shows its scale'); p.click(p.seg('major', k)); checkStaff(p, k, k === 6, 'back on the asked key, in the spelling it had'); } p.click(p.btn(SIGNED(k))); }
  assert.match(p.text('prompt'), /^Exercise done\./); assert.equal(p.count('#staff .head'), 0); assert.equal(p.count('#staff .acc'), 0); assert.equal(p.count('#staff .staffline'), 5); assert.equal(staffName(p.doc), 'Treble staff, empty');
  p.click(p.seg('major', 3)); checkStaff(p, 3, false, 'after the end a tap on a key shows its scale');
  p = open(COUNTS); checkStaff(p, 0, false, 'opened again'); same(p.errors, []);
});

const ASK = (title: string): string => `${title} is lit. Count the sharps or flats in its scale on the staff, then tap the count.`;
const DONE_TEXT = 'Sharps and flats come from the scale: count the notes of a key\'s major scale that carry one. C has none. Sharps: G 1, D 2, A 3, E 4, B 5, F♯ 6. Flats: F 1, B♭ 2, E♭ 3, A♭ 4, D♭ 5, G♭ 6. F♯ and G♭ are the same key. Notice: round the wheel from C, the counts step by one.';

test('1061 counts words: the prompt, the announcements and the end say to count the notes of the scale; the wheel comes only after the work', () => {
  const x = counts(); const st = x.c3Start();
  assert.equal(x.c3Prompt(st), 'Exercise: add the number of sharps or flats. ' + ASK('C major'));
  assert.equal(x.c3Prompt(x.c3Pick(st, 6).state), 'Exercise: add the number of sharps or flats. ' + ASK('F♯/G♭ major') + ' The staff shows F♯ major; tap that sector again for G♭ major.');
  assert.equal(x.c3Announce(st, 'start'), 'Add the number of sharps or flats. ' + ASK('C major')); assert.equal(x.c3Announce(st, 'again'), '', '2026-11-30-1067z: nothing starts over');
  assert.equal(x.c3Announce(x.c3Pick(st, 1).state, 'picked'), ASK('G major'));
  assert.equal(x.c3Announce(x.c3Tap(st, 0).state, 'right'), 'Right. The C major scale has no sharps or flats. Next: G major.');
  assert.equal(x.c3Answer(), DONE_TEXT);
  let all = st; for (let k = 0; k < 12; k++) all = x.c3Tap(all, SIGNED(k)).state; assert.equal(x.c3Prompt(all), 'Exercise done. ' + DONE_TEXT); assert.equal(x.c3Announce(all, 'built'), 'Done. ' + DONE_TEXT);
});

test('1061 counts words: a right count is explained by the marked notes of the scale, for every key and both spellings of six o\'clock', () => {
  const x = counts();
  for (const [k, alt] of SCALES) {
    const marked = scaleOf(k, alt).filter((n) => n.length > 1), n = marked.length; const title = `${scaleOf(k, alt)[0]} major`;
    const r = x.c3Tap(x.c3Pick(x.c3Start(), k).state, k === 6 ? (alt ? -6 : 6) : SIGNED(k)); assert.ok(r.event === 'right');
    const kind = n === 0 ? '' : (marked[0].endsWith('♯') ? 'sharp' : 'flat') + (n === 1 ? '' : 's');
    let want = n === 0 ? 'The C major scale has no sharps or flats.' : `The ${title} scale has ${n} ${kind}: ${marked.join(', ')}.`;
    if (k === 6) want += alt ? ' F♯ major, the same key, has 6 sharps.' : ' G♭ major, the same key, has 6 flats.';
    assert.equal(r.state.say, want);
  }
});

test('1061 counts words: a wrong count points at the scale on the staff, says nothing false and never gives the number', () => {
  const x = counts(); let checked = 0;
  const note = (k: number, alt: boolean, g: number): string | null => { let s = x.c3Pick(x.c3Start(), k).state; if (alt) s = x.c3Pick(s, 6).state; const r = x.c3Tap(s, g); return r.event === 'wrong' ? r.state.note : null; };
  assert.equal(note(0, false, 1), 'Look at the C major scale on the staff: count the notes that carry a sharp or a flat.');
  assert.equal(note(1, false, 0), 'Some notes of the G major scale carry a sharp. Count them on the staff.');
  assert.equal(note(1, false, -1), 'No note of the G major scale carries a flat. Count the notes that carry a sharp.');
  assert.equal(note(1, false, 2), 'Count again: the notes of the G major scale that carry a sharp.');
  assert.equal(note(9, false, 3), 'No note of the E♭ major scale carries a sharp. Count the notes that carry a flat.');
  assert.equal(note(6, true, -5), 'Count again: the notes of the G♭ major scale that carry a flat.');
  for (const [k, alt] of SCALES) for (const g of [0, 1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7]) {
    const t = note(k, alt, g); if (t === null) { assert.ok(g === SIGNED(k) || (k === 6 && Math.abs(g) === 6), `${k} ${g}`); continue; }
    checked++; const scale = scaleOf(k, alt); assert.ok(t.includes(`the ${scale[0]} major scale`), t); assert.doesNotMatch(t, /\d/, 'no number');
    if (/No note of .* carries a flat/.test(t)) assert.ok(scale.every((n) => !n.endsWith('♭')), t); if (/No note of .* carries a sharp/.test(t)) assert.ok(scale.every((n) => !n.endsWith('♯')), t);
    if (/Some notes of .* carry a sharp/.test(t)) assert.ok(scale.some((n) => n.endsWith('♯')), t); if (/Some notes of .* carry a flat/.test(t)) assert.ok(scale.some((n) => n.endsWith('♭')), t);
    if (k === 0) assert.doesNotMatch(t, /\bnone\b|\bno\b/i, 'C: the answer is not told');
  }
  assert.ok(checked > 150);
});

// A circle rule as the METHOD: going one way round, steps from C, a key adding a sharp or a flat.
const RULE = /clockwise|\bsteps? (from|up from)\b|\beach step\b|\bkeys add\b|\badds? (a|one|sharps|flats)\b|either way round|where the sharps and the flats start|going round/i;
test('1061 counts: no text of the gadget, in any state, gives a rule about the circle as the way to count; `round the wheel` appears once, as the last sentence after the work; the caption says the count comes from the scale', () => {
  assert.match('From C it is 3 steps clockwise, and each step clockwise adds one sharp.', RULE, 'the pattern bites on the old words');
  const said = new Set<string>(); let p = open(COUNTS);
  const collect = (): void => { said.add(p.doc.body.textContent.replace(/\s+/g, ' ')); for (const e of p.doc.querySelectorAll('[aria-label]')) said.add((e as any).getAttribute('aria-label')); };
  collect(); for (let k = 0; k < 12; k++) { p.click(p.seg('major', k)); collect(); if (k === 6) { p.click(p.seg('major', 6)); collect(); } for (let g = -6; g <= 6; g++) { if (g === SIGNED(k) || (k === 6 && Math.abs(g) === 6)) continue; p.click(p.btn(g)); collect(); } p.click(p.btn(SIGNED(k))); collect(); p.click(p.seg('major', k)); collect(); }
  assert.match(p.text('prompt'), /^Exercise done\./); p = open(COUNTS); collect();
  assert.ok(said.size > 100, 'non-vacuity');
  for (const t of said) { assert.doesNotMatch(t, RULE, t.slice(0, 300)); const rest = t.replace(/Notice: round the wheel from C, the counts step by one\./g, '').replace(/The circle of fifths: major keys/g, ''); assert.doesNotMatch(rest, /round the wheel|circle of|\bfifth/i, rest.slice(0, 300)); }
  assert.ok(DONE_TEXT.endsWith('Notice: round the wheel from C, the counts step by one.')); assert.ok(DONE_TEXT.startsWith('Sharps and flats come from the scale'));
  assert.equal(gadgetCaptionOf(read(COUNTS)), null, '2026-12-09-1132 (deliberate, reversing 2026-11-19 and 1129/1131): no caption in the file; captions.json holds "Tap any key, count the sharps or flats in its scale, then tap the number"');          // 2026-11-30-1068z (deliberate): nothing is typed
});
