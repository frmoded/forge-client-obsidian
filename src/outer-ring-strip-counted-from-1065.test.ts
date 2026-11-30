// 2026-11-29-1065 (driver decision) - in the outer ring exercise the twelve-name strip marks the key THE QUESTION COUNTS FROM (the nearest placed key going back from the slot asked), not the key tapped last; its spoken label names that key; with no question left, nothing is marked. In the default order the two are the same key.
// The inner ring's strip is unchanged. The files are read from what scripts/dev/make-circle-gadgets.mjs writes into a scratch vault (the Scales player copied from the bundle, captions.json from the live vault when it exists).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { pureOf, seeded } from './test-support/interval-ear-core-checks.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const OUTER = 'circle_exercise_outer_ring.html', INNER = 'circle_exercise_inner_ring.html';
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'outer-1065-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  const live = path.join(os.homedir(), 'projects/music-theory/captions.json');
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(fs.existsSync(live) ? live : path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
const read = (f: string): string => fs.readFileSync(path.join(generatedDir(), f), 'utf8');
const coreOf = (f: string): any => pureOf(/<script>([\s\S]*?)<\/script>/.exec(read(f))![1]);

function open(file: string, seed = 7) {
  const h = read(file); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  return {
    doc, errors, click,
    seg: (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`),
    tile: (id: number): any => doc.getElementById(`tile-${id}`),
    text: (id: string): string => doc.getElementById(id).textContent.trim(),
    label: (): string => doc.getElementById('notestrip').getAttribute('aria-label'),
    marked: (): number[] => [...doc.querySelectorAll('#notestrip > *')].map((e: any, i: number) => (e.attributes.length ? i : -1)).filter((i: number) => i >= 0),
  };
}

// ---- the facts, written from music theory, not from the page's own functions --------------------------------------------------------------------------------------------------------------
const TILE = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯/G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];                       // clockwise from C
const SPOKEN = ['C', 'G', 'D', 'A', 'E', 'B', 'F sharp or G flat', 'D flat', 'A flat', 'E flat', 'B flat', 'F'];
const PC = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
const stripPlace = (k: number): number => (PC[k] + 3) % 12;                                            // the strip starts at A (pitch class 9)
const LIST = 'The twelve note names, a half step apart: A, A sharp or B flat, B, C, C sharp or D flat, D, D sharp or E flat, E, F, F sharp or G flat, G, G sharp or A flat. After G sharp comes A again.';
const named = (k: number): string => `${LIST} Marked: ${SPOKEN[k]}, the key you count from.`;
const shuffled = (seed: number, list: number[]): number[] => { const rng = seeded(seed), a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

test('1065 (a) default order: while slot k is asked the strip marks the key of slot k-1', () => {
  const x = coreOf(OUTER); let s = x.o1Start(seeded(2));
  for (let k = 1; k < 12; k++) { assert.equal(x.o1Next(s), k); assert.equal(x.o1StripIndex(s), stripPlace(k - 1), `slot ${k}`); s = x.o1Tap(s, k).state; }
});

test('1065 (b) any order: slot 6 asked first marks C; the nearest placed key going back is marked, not the key tapped last', () => {
  const x = coreOf(OUTER); const start = x.o1Start(seeded(1));
  assert.equal(x.o1StripIndex(x.o1Pick(start, 6).state), stripPlace(0), 'nothing placed but C');
  let s = x.o1Tap(x.o1Pick(start, 9).state, 9).state;                                  // E♭ placed first: the question returns to slot 1, counted from C
  assert.equal(x.o1Next(s), 1); assert.equal(x.o1StripIndex(s), stripPlace(0), 'slot 1 counts from C, though E♭ was tapped last');
  assert.equal(x.o1StripIndex(x.o1Pick(s, 6).state), stripPlace(0), 'slot 6 with 1 to 5 empty counts from C');
  s = x.o1Tap(x.o1Pick(s, 3).state, 3).state;                                          // A placed
  s = x.o1Tap(x.o1Pick(s, 11).state, 11).state;                                        // F placed last
  assert.equal(x.o1StripIndex(x.o1Pick(s, 6).state), stripPlace(3), 'slot 6 with 3 placed and 4, 5 empty: A, the key of slot 3');
  assert.equal(x.o1StripIndex(x.o1Pick(s, 10).state), stripPlace(9), 'slot 10: E♭');
  assert.equal(x.o1StripIndex(x.o1Pick(s, 4).state), stripPlace(3), 'slot 4: the slot just before');
});

test('1065 (c) a wrong answer moves no mark; after the right one the first empty slot is asked and the strip follows its counted-from key', () => {
  const x = coreOf(OUTER); let s = x.o1Tap(x.o1Start(seeded(1)), 1).state;             // G placed
  s = x.o1Pick(s, 6).state; assert.equal(x.o1StripIndex(s), stripPlace(1), 'from G');
  const w = x.o1Tap(s, 4); assert.equal(w.event, 'wrong'); assert.equal(x.o1StripIndex(w.state), stripPlace(1));
  const r = x.o1Tap(w.state, 6); assert.equal(r.event, 'right'); assert.equal(x.o1Next(r.state), 2); assert.equal(x.o1StripIndex(r.state), stripPlace(1), 'slot 2 counts from G, though F♯/G♭ was tapped last');
});

test('1065 (d) finished: no mark, in the helper and on the page, and the label names no key', () => {
  const x = coreOf(OUTER); let s = x.o1Start(seeded(1)); for (let k = 1; k < 12; k++) s = x.o1Tap(s, k).state;
  assert.equal(s.phase, 'done'); assert.equal(x.o1StripIndex(s), -1);
  const p = open(OUTER); for (let k = 1; k < 12; k++) p.click(p.tile(k));
  assert.match(p.text('prompt'), /^Exercise done\./); same(p.marked(), []); assert.equal(p.label(), LIST); same(p.errors, []);
});

test('1065 the mark and the words say the same key, in every state of forty random orders; counting the sevens from the mark lands on the slot asked', () => {
  const x = coreOf(OUTER); let apart = 0, states = 0;
  for (let n = 0; n < 40; n++) {
    let s = x.o1Start(seeded(n)); let last = 0; const order = shuffled(n, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const k of order) {
      for (const state of [s, x.o1Pick(s, k).state]) {
        const asked = x.o1Next(state), mark = x.o1StripIndex(state); states++;
        let from = asked - 1; while (from > 0 && !state.placed[from]) from--;
        assert.equal(mark, stripPlace(from), `order ${n}, slot ${asked}`);
        assert.ok(x.o1Prompt(state).includes(`from ${TILE[from]} and tap that key.`), x.o1Prompt(state));
        assert.equal((mark + 7 * (asked - from)) % 12, stripPlace(asked), 'the sevens land');
        if (from !== last) apart++;
      }
      s = x.o1Tap(x.o1Pick(s, k).state, k).state; last = k;
    }
    assert.equal(x.o1StripIndex(s), -1, `order ${n}: finished`);
  }
  assert.ok(states > 800 && apart > 200, `non-vacuity: ${apart} of ${states} states differ from the key tapped last`);
});

test('1065 the page: slot six o\'clock tapped first marks C and says so; the mark and the label follow the question; Start over names C again', () => {
  const p = open(OUTER); same(p.errors, []);
  const check = (k: number, what: string): void => { same(p.marked(), [stripPlace(k)], what); assert.equal(p.label(), named(k), what); };
  check(0, 'at the start');
  p.click(p.seg('major', 6)); check(0, 'six o\'clock tapped first: C'); assert.match(p.text('prompt'), /six times, from C and tap that key\.$/);
  p.click(p.tile(1)); check(0, 'a wrong key moves nothing');
  p.click(p.tile(6)); check(0, 'answered: slot 1 counts from C, not from F♯/G♭');
  p.click(p.seg('major', 8)); check(6, 'slot 8 counts from F sharp or G flat');
  p.click(p.tile(8)); check(0, 'back to slot 1');
  for (const k of [1, 2, 3, 4, 5]) p.click(p.tile(k));
  check(6, 'slot 7, right after six o\'clock');
  p.click(p.doc.getElementById('startover')); check(0, 'started over');
});

test('1065 (e) the inner ring\'s strip is unchanged: it marks the asked MAJOR key and its label names no key', () => {
  const x = coreOf(INNER); assert.equal(x.o1StripAria, undefined);
  const p = open(INNER); same(p.errors, []);
  for (const k of [0, 6, 9]) { p.click(p.seg('minor', k)); same(p.marked(), [stripPlace(k)], `minor slot ${k}`); assert.equal(p.label(), LIST); }
  assert.doesNotMatch(read(INNER), /o1Strip|Marked:/);
});
