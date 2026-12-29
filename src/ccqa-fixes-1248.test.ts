// 2026-12-23-1248: CCQA's findings on two pages (its reports of 2026-12-23). WRITE THE SCALE: "it sounds like the scale" is said only of a scale that starts on the right pitch; the two arrows are one group that never splits; the sign buttons wait for a note. THE TIME BOARD: every row of the score has its clef and signature;
// the chord of a one-beat bar never crosses the bar line; a seventh seat in the ask says so where it can be read. Written and run red before the pages changed. Real Chrome (widths 280 to 900, heights, clicks): scripts/dev/measure-ccqa-fixes-1248.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { undoThrough } from './test-support/page-undo-registry.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { open } from './test-support/wheel-names-1179.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const WRITE = 'scales/resources/html/scale_write_the_scale.html', BOARD = 'circle_of_fifths/resources/html/circle_to_score.html';
const read = (f: string): string => fs.readFileSync(path.join(BUNDLE, f), 'utf8');
const coreOf = (f: string): any => pureOf(/<script>([\s\S]*?)<\/script>/.exec(read(f))![1]);
const sha = (t: string): string => crypto.createHash('sha256').update(t).digest('hex');
const mod = (n: number): number => ((n % 12) + 12) % 12;
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];

test('1248.1 "it sounds like the scale" only from the right pitch: in all 25 keys, the same steps from each of the twelve starts, in two octaves; another start is named, and nothing is said about the sound', () => {
  const g = coreOf(WRITE), keys = [...g.wsKeys()]; let same = 0, other = 0; assert.equal(keys.length, 25);
  for (const key of keys) for (let start = 60; start < 84; start++) for (const lean of [-1, 1]) {
    // the right steps from this start, a black key named by one sign or the other: names are right only by luck
    const placed = (key.kind === 'major' ? MAJOR : MINOR).map((s) => { const m = start + s, black = [1, 3, 6, 8, 10].includes(mod(m)), a = black ? lean : 0, l = [0, 2, 4, 5, 7, 9, 11].indexOf(mod(m - a)); return { pos: g.wsPos(m, { l, a }), a }; });
    const r = g.wsCheck(key, placed), want = g.wsAnswer(key)[0], where = `${g.wsKeyName(key)} from ${start}: ${r.text}`; if (r.good) { assert.equal(mod(start), want.pc, where); continue; }
    if (mod(start) === want.pc) { same++; assert.match(r.text, /The half steps are right: it sounds like the scale; the names are wrong \(/, where); assert.doesNotMatch(r.text, /wrong note/, where); }
    else { other++; assert.doesNotMatch(r.text, /sounds/, where); assert.match(r.text, /The half steps are right, but the scale starts on the wrong note: .+, not .+\.$/, where); }
  }
  assert.ok(same > 20 && other === 25 * 22 * 2, `${same} and ${other}`);
  const flat = keys[3]; assert.equal(g.wsCheck(flat, [-2, -1, 0, 1, 2, 3, 4].map((pos) => ({ pos, a: 0 }))).text, 'Start: the scale starts on E flat; place 1 is C. Each letter once, in order: the letters from E go E, F, G, A, B, C, D. The half steps are right, but the scale starts on the wrong note: C, not E flat.');
});

test('1248.2 the two arrows are one group that does not break, and the seven buttons keep their order; the sign buttons wait for a note in the chosen place', () => {
  const p = open(read(WRITE)), d = p.doc, $ = (id: string): any => d.getElementById(id), signs = (): any[] => [...d.querySelectorAll('#signs [data-acc]')], press = (e: any): void => { e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
  assert.equal($('up').parentNode, $('down').parentNode); assert.equal($('up').parentNode.className, 'pair'); assert.match(read(WRITE), /\n  \.pair \{ display: inline-flex; gap: 6px; \}/); assert.deepEqual([...d.querySelectorAll('#signs button')].map((b: any) => b.id), ['sign0', 'sign1', 'sign2', 'sign3', 'sign4', 'up', 'down']);
  assert.deepEqual(signs().map((b) => b.disabled), Array(5).fill(true), 'fresh'); press(d.querySelector('#strip .key[data-midi="63"]')); assert.deepEqual(signs().map((b) => b.disabled), Array(5).fill(false), 'a note is chosen');
  const key = (k: string): void => { $('staff').dispatchEvent(new p.win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); };
  key('ArrowRight'); assert.ok(signs().every((b) => b.disabled), 'an empty place'); key('ArrowLeft'); assert.ok(signs().every((b) => !b.disabled)); key('Delete'); assert.ok(signs().every((b) => b.disabled), 'deleted'); press($('clear')); assert.ok(signs().every((b) => b.disabled), 'Clear');
  key('ArrowUp'); assert.equal(d.querySelector('#staff .slot').getAttribute('data-pos'), '0', 'by design: an arrow key on an empty place starts on the bottom line'); assert.deepEqual(p.errors, []);
});

const board = () => { const p = open(read(BOARD).replace('  mount($("app"), { ask: true });', '  window.__b = mount($("app"), { ask: true });')); return { ...p, b: (p.win as any).__b, key: (k: string): void => { const s = p.doc.getElementById('cs-key'); s.value = k; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); } }; };
test('1248.3 every row of the score has its clef and the whole signature: in its first measure, or on a line of their own right above it, also on a later row', () => {
  const p = board(), set = (l: number[]): void => p.b.setBars(l.map((beats) => ({ seat: { ring: 'major', sector: 6 }, beats }))), rows = (): any[] => [...p.doc.querySelectorAll('.scrow')];
  const signs = (): number[] => rows().map((r) => { const inside = r.querySelector('.lead'), up = r.previousElementSibling, own = up.className === 'kline' ? up.querySelector('.lead') : null; assert.ok(!(inside && own), 'one clef a row'); const l = inside || own; return l ? l.querySelectorAll('.sig').length * 10 + l.querySelectorAll('path').length : -1; });
  p.key('6g'); set([1, 4, 4, 4, 1, 4, 4, 4]); assert.deepEqual(signs(), [67, 67, 67, 67]); assert.equal(p.doc.querySelectorAll('.kline').length, 2);
  set([4, 4, 2, 4]); assert.deepEqual(signs(), [67, 67]); set([1, 1, 1, 1, 1, 1, 1, 1]); assert.deepEqual(signs(), [67]);   // 2026-12-24-1286 (deliberate): 6 signs and 7 outlines (the clef and the six signs; a sign was a letter: 61)
  p.key('0'); set([4, 4, 2, 4, 2, 1, 4]); assert.ok(signs().every((n) => n === 1)); assert.deepEqual(p.errors, []);
});

test('1248.4 the chord of a one-beat bar stands in the middle with its signs, and moves left only when its heads would reach the bar line; a chord without signs and a longer bar are as they were', () => {
  const p = board(), at = (beats: number, key: string, sector: number): any => { p.key(key); p.b.setBars([{ seat: { ring: 'minor', sector }, beats }]); return p.doc.querySelector('.sco .chord').parentNode; };
  const flat = at(1, '7', 1); assert.equal(p.doc.querySelector('.cell .symbol').textContent, 'F♭m'); assert.equal(flat.getAttribute('class'), 'fit'); assert.equal(flat.parentNode.getAttribute('x'), '50%', 'the middle, also in a browser that does not know the rule');
  const m = /^transform-box: view-box; transform: translateX\(min\(0px, calc\(50% - ([\d.]+)px\)\)\)$/.exec(flat.getAttribute('style') ?? ''); assert.ok(m, flat.getAttribute('style')); assert.ok(+m[1] >= (14.5 + 5.6 + 1) * 0.8 && +m[1] < 19, `${m[1]} px hold the shift, half a head and a gap; no move at a 38 px beat`);
  assert.equal(at(2, '7', 1).tagName.toLowerCase(), 'svg'); assert.equal(at(4, '7', 1).tagName.toLowerCase(), 'svg'); assert.equal(at(1, '0', 0).tagName.toLowerCase(), 'svg', 'A minor in C needs no sign'); assert.deepEqual(p.errors, []);
});

test('1248.5 the ask: a seventh seat says "The strip is full" in the message place, once; the next edit takes it away; the free board does not use that place', () => {
  const p = board(), d = p.doc, tap = (k: number): void => { d.querySelector(`#cs-wheel g.seg[data-ring="major"][data-sector="${k}"]`).dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); }, press = (id: string): void => { d.getElementById(id).dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); }, said = (): string => d.getElementById('cs-result').textContent;
  press('cs-ask'); for (let k = 0; k < 6; k++) tap(k); assert.equal(said(), ''); tap(6); assert.equal(said(), 'The strip is full: six bars, one for each step.'); assert.equal(d.querySelectorAll('button.bar').length, 6); assert.equal(d.getElementById('cs-result').className, ''); assert.notEqual(d.getElementById('cs-sr').textContent, said(), 'not said twice');
  press('cs-check'); assert.match(said(), /^Place|^The right six/); tap(7); assert.equal(said(), 'The strip is full: six bars, one for each step.', 'it takes the place of an old result'); press('cs-undo'); assert.equal(said(), ''); assert.equal(d.querySelectorAll('button.bar').length, 5); assert.deepEqual(p.errors, []);
});

test('1248.6 with 1248 taken back the two pages are the ones music-theory 0.11.238 shipped, and both really changed', () => {
  for (const [f, was] of [[WRITE, '80c1407917d02d5e3649c827e2c4439d696cf93982db8d69229adbba85c82c69'], [BOARD, 'd17c01f4a5cab7f975d98b8d4203868eb14983c1f25b0452eefe3112bd1763df']]) { const now = read(f), back = undoThrough(now, '1248'); assert.equal(sha(back), was, f); assert.notEqual(now, back, f); }
});

test('1248.7 the notes give the pages room: both embeds hold the tallest state measured in real Chrome (the measure prints them)', () => {
  const h = (note: string, page: string): number => Number(new RegExp('```html-embed\\n' + page.replaceAll('.', '\\.') + '\\n(\\d+)\\n').exec(read(note))![1]);
  assert.ok(h('scales/writing a scale on the staff.md', WRITE) >= 500); assert.ok(h('chord_progressions/drawing a progression on the wheel.md', BOARD) > 1472);
});
