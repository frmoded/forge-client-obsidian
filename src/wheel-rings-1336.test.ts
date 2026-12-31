// 2026-12-30-1336 - the three exercises that build a ring are settings of the circle of fifths page (scripts/dev/wheel-with-rings.mjs). The file names do not match the widgets' names:
//   #exercise=inner_ring   stands for circle_exercise_inner_ring.html,   #exercise=middle_ring  for circle_exercise_outer_ring.html,   #exercise=outer_ring  for circle_exercise_augmented_ring.html
//   * with a setting: the same page as the old one, element for element, after every tap, right and wrong, by mouse and by key, to the end;
//   * without one, and with sharps_flats: the page of before 1336; another exercise is refused in one sentence that names all four; the menu goes to each and back.
// How it LOOKS (the same pixels, the same height) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs --only "ring exercise".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const DIR = path.resolve(import.meta.dirname, '../assets/vaults/music-theory/circle_of_fifths/resources/html'), read = (n: string): string => fs.readFileSync(pagePath(path.join(DIR, n)), 'utf8'), wheel = read('circle_of_fifths.html');
const OLD: Record<string, string> = { inner_ring: read('circle_exercise_inner_ring.html'), middle_ring: read('circle_exercise_outer_ring.html'), outer_ring: read('circle_exercise_augmented_ring.html') }, NAMES = Object.keys(OLD);
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 1; let n = 7; win.__earRandom = () => { n = (n * 48271) % 2147483647; return n / 2147483647; };
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!); return { win, d: win.document, errors };
}
const seen = (p: any): string => p.d.body.innerHTML.replace(/<script data-settings-panel[^>]*>[\s\S]*?<\/script>\n?/, '').replace(/<style>[\s\S]*?<\/style>/g, '').replace(/\n+/g, '\n'), $ = (p: any, s: string): any => p.d.querySelector(s), nth = (p: any, s: string, i: number): any => p.d.querySelectorAll(s)[i];
const tap = (p: any, e: any): void => { assert.ok(e, 'there is something to tap'); e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); }, key = (p: any, e: any, k: string): void => { e.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: k, bubbles: true })); };
/** The old page and the setting, side by side: every step on both, and both the same after it. */
function pair(name: string): { b: any; both: (what: string, f: (p: any) => void) => void } {
  const a = open(OLD[name]!), b = open(wheel, `#exercise=${name}`), both = (what: string, f: (p: any) => void): void => { for (const p of [a, b]) f(p); assert.equal(seen(b), seen(a), `${name}: ${what}`); assert.deepEqual([a.errors, b.errors], [[], []], what); }; both('as it opens', () => {}); return { b, both };
}

for (const [name, ring, given] of [['inner_ring', 'minor', []], ['middle_ring', 'major', [0]]] as [string, string, number[]][]) test(`1336: #exercise=${name} is the old exercise: every slot, in any order, a wrong and the right key, to the end`, () => {
  const { b, both } = pair(name); assert.equal(b.d.querySelectorAll('#bank button').length, 12); assert.equal(b.d.querySelectorAll('#notestrip span').length, 12);
  for (const k of [7, 1, 0, 6, 11, 2, 5, 8, 3, 10, 4, 9].filter((x) => !given.includes(x))) {
    both(`slot ${k}`, (p) => tap(p, nth(p, `.seg.${ring}`, k))); const wrong = [...b.d.querySelectorAll('#bank button')].find((x: any) => !x.disabled && x.id !== `tile-${k}`) as any; if (wrong) both(`a wrong key for ${k}`, (p) => tap(p, $(p, `#${wrong.id}`)));
    both(`the right key for ${k}`, (p) => tap(p, $(p, `#tile-${k}`))); assert.match(nth(b, `.seg.${ring}`, k).getAttribute('class'), /found/, `slot ${k} is filled`);
  }
  assert.equal(b.d.querySelectorAll(`.seg.${ring}.found`).length, 12); assert.ok([...b.d.querySelectorAll('#bank button')].every((x: any) => x.disabled)); assert.notEqual($(b, '#feedback').textContent, '');
});
test('1336: #exercise=outer_ring is the old exercise: the four chords, a wrong note, the names in the strip, the next chord from the outer ring, to the end', () => {
  const { b, both } = pair('outer_ring'); let chords = 0;
  for (const root of [0, 2, 1, 3]) {
    if (root) both(`outer seat ${root}`, (p) => tap(p, nth(p, '.seg.aug', root)));
    both('a wrong note', (p) => tap(p, nth(p, '.seg.major', root + 1))); both('the second note', (p) => tap(p, nth(p, '.seg.major', root + 4)));
    if (root === 1) { const i = [...b.d.querySelectorAll('#notestrip span')].findIndex((t: any) => t.textContent === 'F'); both('the third note, by its name in the strip', (p) => tap(p, nth(p, '#notestrip span', 0))); assert.ok(i >= 0); } both('the third note', (p) => tap(p, nth(p, '.seg.major', root + 8)));
    chords += 1; assert.equal(b.d.querySelectorAll('.aug-tri').length, chords, `a triangle for chord ${chords}`); assert.equal(b.d.querySelectorAll('.seg.aug.found').length, 3 * chords);
  }
  assert.match($(b, '#feedback').textContent, /four chords/);
});
test('1336: the same by keyboard, and when the frame changes its width; nothing of the drawing help is left behind', () => {
  for (const name of NAMES) {
    const { b, both } = pair(name), ring = name === 'inner_ring' ? 'minor' : 'major'; for (const [k, how] of [[1, 'ArrowRight'], [2, 'Enter'], [2, 'ArrowLeft'], [4, ' '], [8, 'Enter'], [5, 'End'], [6, 'Home']] as [number, string][]) both(`${how} on ${k}`, (p) => key(p, nth(p, `.seg.${ring}`, k), how));
    if (name === 'outer_ring') { both('Enter on an outer seat', (p) => key(p, nth(p, '.seg.aug', 1), 'Enter')); assert.match(b.d.activeElement.getAttribute('class'), /major/, 'the keyboard goes on on the middle ring'); }
    both('another width', (p) => p.win.dispatchEvent(new p.win.Event('resize'))); assert.equal($(b, '#staff'), null); assert.equal(b.d.documentElement.className, `counting building ${name}`);
  }
});
test('1336: without the setting, and with sharps_flats, the page is the one of before', () => {
  assert.notEqual(undoThrough(wheel, '1336'), undoTo(wheel, '1336'));
  for (const hash of ['', '#ring=diminished', '#locked', '#exercise=sharps_flats']) {
    const a = open(undoThrough(wheel, '1336'), hash), b = open(undoTo(wheel, '1336'), hash), same = (what: string): void => { assert.equal(seen(b), seen(a), `${hash} ${what}`); assert.deepEqual([a.errors, b.errors], [[], []]); assert.equal(b.d.documentElement.className, a.d.documentElement.className); }; same('as it opens');
    const all = '.seg[role="button"], .wrap button', n = b.d.querySelectorAll(all).length; assert.ok(n > 12); for (let i = 0; i < n; i++) { for (const p of [a, b]) tap(p, nth(p, all, i)); same(`tap ${i}`); }
  }
});
test('1336: the menu goes to each exercise and back, and each begins again', () => {
  const p = open(wheel, '#menu'), menu = (): any => p.d.getElementById('use'), go = (v: string): void => { const m = menu(); m.value = v; m.dispatchEvent(new p.win.Event('change')); assert.deepEqual(p.errors, []); }, bare = (x: any): string => { const c = x.d.body.cloneNode(true); c.querySelector('#use')?.parentNode.remove(); c.querySelector('#rings')?.remove(); return c.innerHTML; };
  assert.deepEqual([...menu().querySelectorAll('option')].map((o: any) => [o.value, o.textContent]), [['', 'Major and minor keys'], ['ring=diminished', 'With the diminished chords'], ['exercise=sharps_flats', 'Exercise: add the sharps and flats'], ['exercise=inner_ring', 'Exercise: build the inner ring'], ['exercise=middle_ring', 'Exercise: build the middle ring'], ['exercise=outer_ring', 'Exercise: build the outer ring']]);
  const plain = seen(p); for (const name of [...NAMES, 'sharps_flats']) { go(`exercise=${name}`); assert.equal(menu().value, `exercise=${name}`); if (name === 'outer_ring' || name === 'sharps_flats') assert.equal(bare(p), bare(open(wheel, `#exercise=${name}`)), name); else assert.equal(p.d.querySelectorAll('#bank button').length, 12); }
  assert.equal(p.d.documentElement.className, 'counting'); go(''); assert.equal(seen(p), plain); assert.equal(p.d.documentElement.className, '');
});
test('1336: an exercise it does not have is refused in one sentence that names the four', () => { for (const h of ['#exercise', '#exercise=', '#exercise=neighbours', '#exercise=augmented_ring', '#menu&exercise=toString', '#exercise=constructor']) { const p = open(wheel, h); assert.equal($(p, '.wrap').textContent, 'This wheel has these exercises to ask for: sharps_flats, inner_ring, middle_ring, outer_ring.', h); assert.deepEqual(p.errors, []); } });
