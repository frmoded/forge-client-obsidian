// 2026-12-16-1167 - the "build the outer ring" exercise (circle_exercise_augmented_ring.html) answers the first taps and lights the key it counts from (the driver's [2] on the 1165 findings).
//  (A) a tap on an empty outer seat while a chord is open says to close the triangle first, naming the key counted from; a middle-ring tap between chords says to tap an outer seat. Seen and announced,
//      only in answer to a tap, gone at the next accepted tap;
//  (B) a name in the strip of twelve note names is the same tap as that key's middle-ring seat, on this page only;
//  (C) while a chord is open the OUTER seat of the key counted from is lit (gold) and says "lit"; no new text, element, title or aria-label;
//  (D) the check of the hint's words can fail.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { seeded } from './test-support/interval-ear-core-checks.ts';
import { labelOf } from './test-support/wheel-names-1179.ts';   // 2026-12-17-1179: the name of a seat, where the transcript hashed its aria-label (the frozen hashes stay)

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const AUG = 'circle_exercise_augmented_ring.html', MIDDLE = 'circle_exercise_outer_ring.html';
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1167-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
  fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
const read = (f: string): string => fs.readFileSync(path.join(generatedDir(), f), 'utf8');
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);

function openHtml(h: string) {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(7);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const seg = (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  const text = (id: string): string => doc.getElementById(id).textContent.trim();
  const tile = (name: string): any => [...doc.querySelectorAll('#notestrip span')].find((t: any) => t.textContent === name);
  const lit = (ring: string): number[] => [...doc.querySelectorAll(`.seg.${ring}`)].flatMap((g: any, k: number) => (/\blit\b/.test(g.getAttribute('class') ?? '') ? [k] : []));
  const words = (k: number): string => text(`aug-words-${k}`);
  /** Everything a learner sees or hears. */
  const all = (): unknown => ({ prompt: text('prompt'), feedback: text('feedback'), sr: text('sr'), strip: doc.getElementById('notestrip').getAttribute('aria-label'),
    marks: [...doc.querySelectorAll('#notestrip span')].map((t: any) => t.getAttribute('class') ?? ''),
    seats: [...doc.querySelectorAll('.seg')].map((g: any) => `${g.getAttribute('class')}|${labelOf(g)}|${g.getAttribute('tabindex') ?? ''}|${g.textContent}`),
    words: [...Array(12)].map((_, k) => words(k)), tris: doc.querySelectorAll('polygon.aug-tri').length });
  return { win, doc, errors, click, seg, text, tile, lit, words, all,
    major: (k: number) => click(seg('major', k)), outer: (k: number) => click(seg('aug', k)), name: (n: string) => click(tile(n)) };
}
type Page = ReturnType<typeof openHtml>;
const open = (file = AUG): Page => openHtml(read(file));

const CLOSE = (key: string): string => `First close this triangle: tap the key four half steps above ${key} on the middle ring.`;
const NEXT = 'Tap an empty outer seat to start the next chord.';
const CHORD_C = 'C+, E+ and A♭+ are one chord with three names. Tap an empty outer seat for the next chord.';

/** What is wrong with the answer to an early tap on the outer ring, as a list (empty = all hold). */
function hintFailures(p: Page): string[] {
  const bad: string[] = [];
  p.outer(4);
  if (p.text('feedback') !== CLOSE('C')) bad.push(`seen: ${JSON.stringify(p.text('feedback'))}`);
  if (p.text('sr') !== CLOSE('C')) bad.push(`announced: ${JSON.stringify(p.text('sr'))}`);
  return bad;
}

test('1167 A1: nothing new is shown before a tap: the seen line is empty and neither hint is anywhere in the drawn page', () => {
  const p = open(); assert.equal(p.text('feedback'), '');
  const drawn = p.doc.querySelector('.wrap')?.textContent ?? p.doc.body.textContent;
  assert.ok(!drawn.includes('First close this triangle') && !drawn.includes(NEXT));
});
test('1167 A2: a tap on ANY empty outer seat while the first chord is open shows and announces "First close this triangle ... above C ..." and changes nothing else in the exercise', () => {
  for (let k = 0; k < 12; k++) {
    const p = open(); p.outer(k);
    assert.equal(p.text('feedback'), CLOSE('C'), `seat ${k}`); assert.equal(p.text('sr'), CLOSE('C'), `seat ${k}`);
    same(p.lit('aug'), [0]); assert.equal(p.doc.querySelectorAll('.seg.major.wrong').length, 0); assert.equal(p.doc.querySelectorAll('.seg.major.found').length, 1);
    assert.equal(p.errors.length, 0, p.errors.join('\n'));
  }
});
test('1167 A3: the hint names the key counted from: after E is found it says "above E"; after A-flat is found first it still says "above C"', () => {
  const p = open(); p.major(4); p.outer(7); assert.equal(p.text('feedback'), CLOSE('E'));
  const q = open(); q.major(8); q.outer(7); assert.equal(q.text('feedback'), CLOSE('C'));
});
test('1167 A4: a middle-ring tap between chords, on any of the twelve keys, shows and announces "Tap an empty outer seat to start the next chord."', () => {
  for (let k = 0; k < 12; k++) {
    const p = open(); p.major(4); p.major(8); assert.equal(p.text('feedback'), CHORD_C);
    p.major(k); assert.equal(p.text('feedback'), NEXT, `key ${k}`); assert.equal(p.text('sr'), NEXT, `key ${k}`);
    assert.equal(p.doc.querySelectorAll('polygon.aug-tri').length, 1);
  }
});
test('1167 A5: the hint stays until the next ACCEPTED tap and then the normal line is back: a right tap clears it, a wrong tap shows its own words, a new round clears it', () => {
  const p = open(); p.outer(3);
  p.major(0); assert.equal(p.text('feedback'), CLOSE('C'), 'the given key is not an accepted tap');
  p.click(p.seg('minor', 0)); assert.equal(p.text('feedback'), CLOSE('C'), 'an inner seat is not one either');
  p.major(3); assert.equal(p.text('feedback'), 'A is nine half steps above C, not four or eight.');
  p.outer(3); assert.equal(p.text('feedback'), CLOSE('C'), 'the hint replaces the wrong-answer line');
  p.major(4); assert.equal(p.text('feedback'), '');
  p.major(8); p.major(2); assert.equal(p.text('feedback'), NEXT);
  p.outer(0); assert.equal(p.text('feedback'), NEXT, 'a named outer seat is not an accepted tap');
  p.outer(1); assert.equal(p.text('feedback'), ''); assert.match(p.text('prompt'), /G is given/);
});
test('1167 A6: a named outer seat while a later chord is open keeps its old behaviour (nothing), and after the finish no tap changes the done line', () => {
  const p = open(); p.major(4); p.major(8); p.outer(1);
  const before = JSON.stringify(p.all()); p.outer(0); assert.equal(JSON.stringify(p.all()), before);
  p.major(5); p.major(9); p.outer(2); p.major(6); p.major(10); p.outer(3); p.major(7); p.major(11);
  const done = JSON.stringify(p.all()); assert.equal(p.text('feedback'), 'Exercise done. Twelve seats, four chords.');
  p.outer(5); p.major(5); p.name('B'); assert.equal(JSON.stringify(p.all()), done);
});
test('1167 B1: a name in the top strip is the same tap as that key\'s middle-ring seat: right, wrong, taken, and the chord it closes', () => {
  const cases: [string, number][] = [['E', 4], ['A', 3], ['C', 0], ['G♯/A♭', 8], ['D', 2], ['F♯/G♭', 6]];
  for (const [label, k] of cases) {
    const a = open(), b = open(); assert.ok(a.tile(label), `the strip has ${label}`);
    a.name(label); b.major(k); same(a.all(), b.all(), `${label} at the start`);
  }
  const a = open(), b = open();
  a.name('E'); a.name('G♯/A♭'); b.major(4); b.major(8); same(a.all(), b.all()); assert.equal(a.text('feedback'), CHORD_C);
});
test('1167 B2: between chords a name in the strip gives the middle ring\'s hint', () => {
  const p = open(); p.major(4); p.major(8); p.name('G'); assert.equal(p.text('feedback'), NEXT); assert.equal(p.text('sr'), NEXT);
});
test('1167 B3: all twelve names reach their own key: each one, tapped at the start, has the same outcome as its seat', () => {
  const p0 = open(); const names = [...p0.doc.querySelectorAll('#notestrip span')].map((t: any) => t.textContent as string);
  same(names, ['A', 'A♯/B♭', 'B', 'C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭']);
  const sector = [3, 10, 5, 0, 7, 2, 9, 4, 11, 6, 1, 8];
  names.forEach((n, i) => { const a = open(), b = open(); a.name(n); b.major(sector[i]); same(a.all(), b.all(), n); });
});
test('1167 B4: this exercise only: a tap on a name in the middle-ring exercise\'s strip still does nothing', () => {
  const p = open(MIDDLE); const html = p.doc.querySelector('.wrap')?.innerHTML ?? p.doc.body.innerHTML;
  for (const t of p.doc.querySelectorAll('#notestrip span')) p.click(t);
  assert.equal(p.doc.querySelector('.wrap')?.innerHTML ?? p.doc.body.innerHTML, html);
});
test('1167 C1: the exercise opens with exactly one gold seat, the outer seat beside C, and that seat says "lit"; nothing on the other two rings is lit', () => {
  const p = open(); same(p.lit('aug'), [0]); same(p.lit('major'), []); same(p.lit('minor'), []);
  assert.equal(p.words(0), 'Empty outer seat at twelve o\'clock, not yet, lit'); assert.equal(p.words(4), 'Empty outer seat at four o\'clock, not yet');
});
test('1167 C2: the gold follows the key counted from: to E after E, staying on C after A-flat first, on the next empty seat between chords (as before), on the new root in a new round, gone at the end', () => {
  const p = open(); p.major(4); same(p.lit('aug'), [4]); assert.match(p.words(4), /, not yet, lit$/); assert.doesNotMatch(p.words(0), /lit/);
  const q = open(); q.major(8); same(q.lit('aug'), [0]);
  p.major(8); same(p.lit('aug'), [1], 'between chords: the first empty seat');
  p.outer(5); same(p.lit('aug'), [5]); p.major(9); same(p.lit('aug'), [9]); p.major(1);
  p.outer(2); p.major(6); p.major(10); p.outer(3); p.major(7); p.major(11); same(p.lit('aug'), []);
});
test('1167 C3 (changed by 1179): no tooltip and nothing new carries a label: no title, and the same 2 elements have an aria-label at the start and with a hint showing (26 before 1179: the 24 seats are named by hidden spans now)', () => {
  const p = open(); assert.equal(p.doc.querySelectorAll('[aria-label]').length, 2); assert.equal(p.doc.querySelectorAll('.seg.major[aria-labelledby], .seg.minor[aria-labelledby]').length, 24);
  p.outer(4); assert.equal(p.doc.querySelectorAll('[aria-label]').length, 2); assert.equal(p.doc.querySelectorAll('.seg.major[aria-labelledby], .seg.minor[aria-labelledby]').length, 24);
  assert.equal(p.doc.querySelectorAll('[title]').length, 0); assert.equal(p.doc.querySelectorAll('svg title').length, 0);
});
test('1167 D: CONTROL - the check can fail: the same page with a wrong key distance in the hint goes red on both the seen line and the announcement; the undamaged page passes', () => {
  const h = read(AUG); const wrong = h.replace('tap the key four half steps above', 'tap the key five half steps above'); assert.notEqual(wrong, h, 'the control\'s premise: the page holds the hint\'s words');
  assert.equal(hintFailures(openHtml(wrong)).length, 2);
  same(hintFailures(openHtml(h)), []);
});
