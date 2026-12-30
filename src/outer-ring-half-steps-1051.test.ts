// 2026-11-27-1051 - the outer ring exercise (circle_of_fifths/resources/html/circle_exercise_outer_ring.html) COUNTS IN HALF STEPS (seven of them, never "a fifth") and shows the twelve note names from A in a STRIP, a counting aid: the key the question counts from is highlighted (2026-11-29-1065, deliberate: it was the key tapped last, the same key in this default order),
// nothing else is marked, nothing in it is tapped. The file is read from what scripts/dev/make-circle-gadgets.mjs writes into a scratch vault (the Scales player copied from the bundle, captions.json from the live vault when it exists); src/circle-of-fifths-gadget.test.ts pins that the live vault
// and the bundle hold the same bytes and that the shared blocks are identical. How tall it is, the strip's rows and fit at 800, 700 and 360 px: scripts/dev/measure-circle-gadgets.mjs, in real Chrome.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { gadgetCaptionOf } from '../scripts/dev/caption-core.mjs';
import { undoThrough } from './test-support/page-undo-registry.ts';          // 1336: the wheel is also the ring exercises
import { pureOf, seeded } from './test-support/interval-ear-core-checks.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const OUTER = 'circle_exercise_outer_ring.html';
const OTHERS = ['circle_of_fifths.html', 'circle_exercise_key_to_signature.html', 'circle_exercise_signature_to_key.html', 'circle_exercise_neighbours.html', 'circle_exercise_inner_ring.html', 'circle_exercise_signature_counts.html', 'circle_exercise_hear_distance.html'];
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'outer-1051-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  const live = path.join(os.homedir(), 'projects/music-theory/captions.json');
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(fs.existsSync(live) ? live : path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
const read = (f: string = OUTER): string => fs.readFileSync(path.join(generatedDir(), f), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const core = () => pureOf(scriptOf(read()));
function open(seed = 7) {
  const h = read(); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  return {
    doc, errors, click: (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true })),
    tile: (id: number) => doc.getElementById(`tile-${id}`), text: (id: string): string => doc.getElementById(id).textContent.trim(),
    strip: (): any[] => [...doc.querySelectorAll('#notestrip > *')], marked: (): number[] => [...doc.querySelectorAll('#notestrip > *')].map((e: any, i: number) => (e.attributes.length ? i : -1)).filter((i: number) => i >= 0),
  };
}
const STRIP = ['A', 'A♯/B♭', 'B', 'C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭'];
const AFTER = [3, 10, 5, 0, 7, 2, 9, 4, 11, 6, 1, 8];       // where the highlight is after C (given), G, D, A, E, B, F♯/G♭, D♭, A♭, E♭, B♭, F
const WRONG_FROM_C: Record<number, string> = {
  2: 'D is two half steps above C, not seven.', 3: 'A is nine half steps above C, not seven.', 4: 'E is four half steps above C, not seven.', 5: 'B is eleven half steps above C, not seven.', 6: 'F♯/G♭ is six half steps above C, not seven.',
  7: 'D♭ is one half step above C, not seven.', 8: 'A♭ is eight half steps above C, not seven.', 9: 'E♭ is three half steps above C, not seven.', 10: 'B♭ is ten half steps above C, not seven.', 11: 'F is five half steps above C, not seven.',
};

test('the strip\'s helper: the twelve note names in chromatic order from A, a black key with both names, in the gadget\'s own sharp and flat characters', () => {
  const x = core(); same(x.o1StripNames(), STRIP);
  const letters = 'CDEFGAB', pcOf = (name: string): number => [0, 2, 4, 5, 7, 9, 11][letters.indexOf(name[0])] + (name[1] === '♯' ? 1 : name[1] === '♭' ? -1 : 0);
  x.o1StripNames().forEach((n: string, i: number) => { for (const part of n.split('/')) assert.equal((pcOf(part) + 12) % 12, (9 + i) % 12, `${part} is ${i} half steps above A`); });
  assert.equal(x.o1StripNames().filter((n: string) => n.includes('/')).length, 5, 'the five black keys');
  x.o1StripNames().push('x'); assert.equal(x.o1StripNames().length, 12, 'a fresh list every time');
});

test('the strip\'s highlight follows the last correct tap in the default order (C at the start), seven half steps on each time, wrapping past the end; a wrong tap does not move it; nothing is marked when the ring is built (2026-11-29-1065)', () => {
  const x = core(); let s = x.o1Start(seeded(3)); assert.equal(x.o1StripIndex(s), 3, 'C at the start');
  for (let k = 1; k < 12; k++) {
    for (const wrong of [...Array(12).keys()].filter((t) => t > k)) { const r = x.o1Tap(s, wrong); assert.equal(r.event, 'wrong'); assert.equal(x.o1StripIndex(r.state), AFTER[k - 1], `a wrong tile ${wrong} at slot ${k}`); }
    assert.equal(x.o1StripNames()[(x.o1StripIndex(s) + 7) % 12].includes(x.o1TileName(k)), true, `counting seven on from the highlight lands on ${x.o1TileName(k)}`);
    s = x.o1Tap(s, k).state; if (k === 11) break;
    assert.equal(x.o1StripIndex(s), AFTER[k], `after ${x.o1TileName(k)}`); assert.equal(x.o1StripIndex(s), (AFTER[k - 1] + 7) % 12);
    assert.ok(x.o1StripNames()[x.o1StripIndex(s)].includes(x.o1TileName(k)), 'the highlighted name is the key just tapped');
  }
  assert.equal(s.phase, 'done'); assert.equal(x.o1StripIndex(s), -1, 'no question, no mark');
  assert.ok(AFTER.some((v, i) => i > 0 && v < AFTER[i - 1]), 'non-vacuity: the climb wraps');
});

test('the strip in the page: role img with a label listing the twelve names, one highlighted tile that follows the right taps, nothing else marked (not the tile seven on), not tappable, no note under it (2026-11-30-1067z); opened again it starts at C', () => {
  let p = open(); same(p.errors, []); const strip = p.doc.getElementById('notestrip') as any; assert.ok(strip, 'the strip');
  assert.equal(strip.getAttribute('role'), 'img');
  assert.equal(strip.getAttribute('aria-label'), 'The twelve note names, a half step apart: A, A sharp or B flat, B, C, C sharp or D flat, D, D sharp or E flat, E, F, F sharp or G flat, G, G sharp or A flat. Marked: C, the key you count from.');
  same(p.strip().map((e) => e.textContent), STRIP);
  assert.ok(p.doc.getElementById('wrapnote') === null, '2026-11-30-1067z: no sentence under the strip');
  assert.equal(strip.querySelectorAll('button, a, input, [tabindex], [role]').length, 0, 'nothing to tap or to focus'); assert.equal(strip.getAttribute('tabindex'), null);
  const check = (i: number, what: string): void => { same(p.marked(), [i], `${what}: one tile carries an attribute, the highlighted one`); assert.equal(p.strip()[i].getAttribute('class'), 'now', what); assert.equal(p.strip()[i].attributes.length, 1, what); };
  check(3, 'C at the start');
  const before = p.doc.body.innerHTML; for (const e of p.strip()) p.click(e); assert.equal(p.doc.body.innerHTML, before, 'a tap on the strip changes nothing');
  p.click(p.tile(11)); check(3, 'a wrong tap does not move it');
  for (let k = 1; k < 11; k++) { p.click(p.tile(k)); check(AFTER[k], `after tile ${k}`); }
  p.click(p.tile(11)); same(p.marked(), [], 'the ring is built: no mark');
  assert.match(p.text('prompt'), /^Exercise done\./); same(p.strip().map((e) => e.textContent), STRIP, 'the names never change');
  p = open(); check(3, 'opened again: C (2026-11-30-1067z: no Start over)');
  const h = read(); assert.ok(h.indexOf('id="notestrip"') < h.indexOf('id="wheel"'), '2026-12-09-1129 (deliberate, the driver 2026-12-08 R1: "move the row of notes to top of widget"): above the wheel, no longer between the wheel and the keys');
});

test('the wrong-key words count half steps, for every wrong key from C, in the helper and on the page', () => {
  const x = core(); const st = x.o1Start(seeded(1)); same(Object.keys(WRONG_FROM_C).map(Number), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  for (const [tile, words] of Object.entries(WRONG_FROM_C)) {
    assert.equal(x.o1Tap(st, +tile).state.note, words);
    const p = open(); p.click(p.tile(+tile)); assert.ok(p.text('prompt').endsWith(`Count seven half steps up from C and tap that key. ${words}`), p.text('prompt')); assert.equal(p.text('sr'), `Not that one. ${words}`);
  }
});

test('the instructions count seven half steps: the prompt, the announcements, the end, the keys\' label and the caption', () => {
  const x = core(); const st = x.o1Start(seeded(1)); const g = x.o1Tap(st, 1).state; let done = st; for (let k = 1; k < 12; k++) done = x.o1Tap(done, k).state;
  assert.equal(x.o1Prompt(st), 'Exercise: build the middle ring. C is given at the top. Count seven half steps up from C and tap that key.');
  assert.equal(x.o1Prompt(g), 'Exercise: build the middle ring. Count seven half steps up from G and tap that key.');
  assert.equal(x.o1Announce(st, 'start'), 'Build the middle ring. C is given at the top. Count seven half steps up from C and tap that key.');
  assert.equal(x.o1Announce(g, 'right'), 'Right. Next: count seven half steps up from G.');
  assert.equal(x.o1Answer(), 'The middle ring, clockwise from C: C, G, D, A, E, B, F♯/G♭, D♭, A♭, E♭, B♭, F. Each key is seven half steps above the one before it, and F♯ and G♭ are one key under two names.');
  const p = open(); assert.equal(p.doc.getElementById('bank')!.getAttribute('aria-label'), 'The twelve major keys: count seven half steps up and tap the one that goes in the lit slot');
  assert.equal(gadgetCaptionOf(read()), null, '2026-12-09-1132 (deliberate, reversing 2026-11-19 and 1129/1131): the file carries no caption; captions.json holds "Tap any empty slot, then the key" (src/ring-exercises-polish-1129.test.ts)');
});

test('no `fifth` in the exercise\'s own words: outside the blocks it shares with the other circle gadgets, the word stays only in the name `circle of fifths` (the wheel\'s label and the first comment); nothing the page says in any state has it', () => {
  let own = read(); const SHARED = ['scale core', 'spelling', 'circle core', 'circle ring core', 'circle wheel', 'circle ring page'];
  for (const name of SHARED) { const a = own.indexOf(`  // ==== ${name} BEGIN`), e = own.indexOf(`  // ==== ${name} END`); assert.ok(a > 0 && e > a, name); own = own.slice(0, a) + own.slice(own.indexOf('\n', e) + 1); }
  const hits = own.split('\n').filter((l) => /fifth/i.test(l)); assert.equal(hits.length, 2, hits.join('\n'));
  assert.ok(hits.some((l) => l.includes('aria-label="The circle of fifths: twelve slots')), 'the wheel\'s label'); assert.ok(hits.some((l) => /^\s*\/\/.*build the circle of fifths\./.test(l)), 'the comment');
  for (const l of hits) assert.doesNotMatch(l.replace(/circle of fifths/g, ''), /fifth/i, l);
  assert.doesNotMatch(own.replace(/circle of fifths/g, ''), /fifth/i);
  const said = (p: any): string => [p.doc.body.textContent, ...[...p.doc.querySelectorAll('[aria-label],[title]')].flatMap((e: any) => [e.getAttribute('aria-label'), e.getAttribute('title')])].filter(Boolean).join(' | ');
  let p = open(); const clean = (what: string): void => assert.doesNotMatch(said(p).replace(/The circle of fifths: twelve slots/, ''), /fifth/i, what);
  assert.match(said(p), /The circle of fifths: twelve slots/, 'the allowed phrase');
  clean('fresh'); for (let k = 1; k < 12; k++) { for (let w = 11; w > k; w--) { p.click(p.tile(w)); clean(`wrong ${w} at ${k}`); } p.click(p.tile(k)); clean(`right ${k}`); }
  p = open(); clean('opened again');
});

// 2026-11-29-1061 (deliberate): the INNER ring now has the strip too (src/circle-random-order-1061.test.ts pins the shared blocks); this test pins that the outer ring's own helpers stay its own and that no other circle file has a strip.
test('the strip belongs to the outer and inner ring alone; the outer ring\'s own strip helpers are outside every shared block', () => {
  const h = read(); const at = h.indexOf('function o1StripNames'); assert.ok(at > 0);
  for (const m of h.matchAll(/ {2}\/\/ ==== (.+?) BEGIN/g)) { const name = m[1]; const a = m.index!, e = h.indexOf(`  // ==== ${name} END`, a); if (!name.startsWith('outer ring')) assert.ok(at < a || at > e, `inside ${name}`); }
  for (const f of OTHERS) assert.doesNotMatch(undoThrough(read(f), '1336'), f === 'circle_exercise_inner_ring.html' ? /o1Strip/ : /notestrip|o1Strip|wrapnote/, f);
});
