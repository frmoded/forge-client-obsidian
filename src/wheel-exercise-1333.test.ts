// 2026-12-30-1333 - the exercise "add the sharps and flats" is a setting of the circle of fifths page: `circle_of_fifths.html#exercise=sharps_flats` stands for circle_exercise_signature_counts.html (scripts/dev/wheel-with-exercise.mjs).
//   * with the setting: the same page as the old one, element for element, after every key, every count, right and wrong, by mouse and by key; the same score for all twelve major keys;
//   * without it: the wheel of before, element for element, with and without the diminished ring and the menu;
//   * the menu of use cases goes to the exercise and back; another exercise is refused in one sentence;
//   * `widgets/all widgets`: the number in "There are N widgets" is the number of its bullets.
// How it LOOKS (the same pixels, the same height) is measured in real Chrome: scripts/dev/measure-wheel-exercise-1333.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), DIR = path.join(VAULT, 'circle_of_fifths/resources/html'), read = (n: string): string => fs.readFileSync(pagePath(path.join(DIR, n)), 'utf8'), wheel = read('circle_of_fifths.html'), old = read('circle_exercise_signature_counts.html'), SET = '#exercise=sharps_flats';
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 1;
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!); return { win, d: win.document, errors, stub };
}
const seen = (p: any): string => p.d.body.innerHTML.replace(/<script data-settings-panel[^>]*>[\s\S]*?<\/script>/, '').replace(/<style>[\s\S]*?<\/style>/g, '').replace(/\n+/g, '\n'), score = (p: any): string => p.d.getElementById('staff').outerHTML, seat = (p: any, k: number): any => p.d.querySelectorAll('.seg.major')[k], tap = (p: any, e: any): void => { e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); }, key = (p: any, e: any, k: string): void => { e.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: k, bubbles: true })); };
/** The signed count of sector k, clockwise from C: 0 to 6 sharps, then 5 to 1 flats. */
const COUNT = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1], button = (n: number): string => `count-${n < 0 ? `f${-n}` : n > 0 ? `s${n}` : '0'}`;

test('1333: with the setting the page is the old exercise: the same after every tap on all twelve keys, a wrong and the right count, to the end and after it', () => {
  const a = open(old), b = open(wheel, SET), both = (what: string, f: (p: any) => void): void => { for (const p of [a, b]) f(p); assert.equal(seen(b), seen(a), what); assert.deepEqual([a.errors, b.errors], [[], []], what); };
  both('as it opens', () => {}); const scores = new Set<string>();
  for (const k of [0, 7, 1, 6, 11, 2, 5, 8, 3, 10, 4, 9]) {
    both(`key ${k}`, (p) => tap(p, seat(p, k))); scores.add(score(b)); assert.equal(b.d.querySelectorAll('#staff .head').length >= 7, true, `key ${k}: seven notes`);
    if (k === 6) both('the other spelling at six', (p) => tap(p, seat(p, 6)));
    const n = k === 6 ? -6 : COUNT[k]!; both(`a wrong count for ${k}`, (p) => tap(p, p.d.getElementById(button(n === 3 ? 4 : 3)))); both(`the right count for ${k}`, (p) => tap(p, p.d.getElementById(button(n)))); assert.match(seat(b, k).getAttribute('class'), /found/, `key ${k} is counted`);
  }
  assert.equal(scores.size, 12, 'twelve keys, twelve scores'); assert.equal(b.d.querySelectorAll('.seg.major.found').length, 12); assert.ok([...b.d.querySelectorAll('#counts button')].every((x: any) => x.disabled)); for (const k of [3, 6, 6, 9]) both(`a counted key again, ${k}`, (p) => tap(p, seat(p, k)));
});
test('1333: the same by keyboard, and when the frame changes its width', () => {
  const a = open(old), b = open(wheel, SET);
  for (const [k, how] of [[0, 'ArrowRight'], [1, 'Enter'], [1, 'ArrowLeft'], [0, ' '], [6, 'Enter'], [6, 'Enter'], [11, 'End'], [5, 'Home']] as [number, string][]) { for (const p of [a, b]) key(p, seat(p, k), how); assert.equal(seen(b), seen(a), `${how} on ${k}`); }
  for (const p of [a, b]) p.win.dispatchEvent(new p.win.Event('resize')); assert.equal(seen(b), seen(a)); assert.deepEqual([a.errors, b.errors], [[], []]); assert.equal(b.d.documentElement.className, 'counting');
});
test('1333: without the setting the wheel is the one of before, with and without its ring of diminished chords', () => {
  assert.notEqual(undoThrough(wheel, '1333'), undoTo(wheel, '1333'));
  for (const hash of ['', '#ring=diminished', '#locked']) {
    const a = open(undoThrough(wheel, '1333'), hash), b = open(undoTo(wheel, '1333'), hash), same = (what: string): void => { assert.equal(seen(b), seen(a), `${hash} ${what}`); assert.deepEqual([a.errors, b.errors], [[], []]); }; same('as it opens'); assert.equal(b.d.documentElement.className, '');
    const seats = b.d.querySelectorAll('.seg[role="button"]').length; for (let i = 0; i < seats; i++) { for (const p of [a, b]) tap(p, p.d.querySelectorAll('.seg[role="button"]')[i]); same(`seat ${i}`); } for (const p of [a, b]) { tap(p, p.d.querySelectorAll('#inst button')[1]); tap(p, p.d.getElementById('play')); } same('Play'); assert.deepEqual(b.stub.all, a.stub.all); assert.ok(b.stub.all.length > 10);
  }
});
test('1333: the menu of use cases goes to the exercise and back; its two older choices are what they were', () => {
  const page = undoTo(wheel, '1333');          // 1336: three more choices, and their own test (wheel-rings-1336.test.ts)
  const p = open(page, '#menu'), menu = (): any => p.d.getElementById('use'), go = (v: string): void => { const m = menu(); m.value = v; m.dispatchEvent(new p.win.Event('change')); assert.deepEqual(p.errors, []); }; assert.deepEqual([...menu().querySelectorAll('option')].map((o: any) => o.value), ['', 'ring=diminished', 'exercise=sharps_flats']);
  const plain = seen(p); go('exercise=sharps_flats'); assert.equal(menu().value, 'exercise=sharps_flats'); { const q = open(page, SET), row = menu().parentNode, bare = (x: any): string => { const c = x.d.body.cloneNode(true); c.querySelector('#use')?.parentNode.remove(); c.querySelector('#rings')?.remove(); return c.innerHTML; }; assert.ok(row); assert.equal(bare(p), bare(q), 'the exercise from the menu is the exercise of the line'); } assert.equal(p.d.querySelectorAll('#counts button').length, 13); assert.equal(p.d.getElementById('play'), null); assert.equal(p.d.documentElement.className, 'counting'); tap(p, seat(p, 2)); tap(p, p.d.getElementById('count-s2')); assert.match(seat(p, 2).getAttribute('class'), /found/);
  go(''); assert.equal(seen(p), plain); assert.equal(p.d.documentElement.className, ''); go('ring=diminished'); assert.equal(p.d.querySelectorAll('.seg.dim').length, 12); go('exercise=sharps_flats'); assert.equal(p.d.querySelectorAll('.seg.found').length, 0, 'it begins again');
  assert.equal(open(page, `${SET}&menu&locked`).d.getElementById('use'), null); assert.ok(open(page, `${SET}&menu`).d.getElementById('use'));
});
test('1333: an exercise it does not have is refused in one sentence', () => { for (const h of ['#exercise', '#exercise=', '#exercise=neighbours', '#menu&exercise=toString']) { const p = open(wheel, h); assert.equal(p.d.querySelector('.wrap').textContent, 'This wheel has these exercises to ask for: sharps_flats, inner_ring, middle_ring, outer_ring.', h); assert.deepEqual(p.errors, []); } });
test('1333: `widgets/all widgets` says how many widgets there are: the number of its bullets', () => {
  const note = fs.readFileSync(path.join(VAULT, 'widgets/all widgets.md'), 'utf8'), said = [...note.matchAll(/^There are (\d+) widgets\b/gm)]; assert.equal(said.length, 1, 'one line says it'); const bullets = note.split(/^## Count log$/m)[0]!.match(/^\s*- /gm)?.length ?? 0; assert.equal(+said[0]![1]!, bullets);
});
