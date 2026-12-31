// 2026-12-30-1339 (CCQA card 11, F1) - the score editor: page view on, then zoom. The page moved the enlarged paper to the right (the middle of what was seen), the plugin's frame follows the right edge of what the page draws, and that edge had moved left with the paper: the frame stayed
// narrow and the first bar was hidden. Now a frame measures what lies in a scrolled box as if it stood at its left edge (frame-measure-core.ts), and in page view the editor stands at the left edge after a zoom, unless a person scrolled it or a note is written. Real Chrome: scripts/dev/measure-score-page-zoom-1339.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { frameMeasureScript, frameSize } from './frame-measure-core.ts';
import { openPage } from './test-support/staff-names-1251.ts';

const html = fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory', SCORE_EDIT_FILE), 'utf8');
/** The box the plugin's script posts for a paper of 692 px in a box of 490 px that is scrolled `left` px (the widths of the incident). */
async function posted(left: number): Promise<any> {
  const w: any = new Window({ url: 'http://localhost/', width: 492, height: 900 }), told: any[] = []; w.parent = { postMessage: (m: unknown) => told.push(m) }; w.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  w.document.write('<html><body><div id="sheet"><div id="paper"><p id="note">x</p></div></div></body></html>'); const at = (id: string, l: number, r: number): void => { w.document.getElementById(id).getBoundingClientRect = () => ({ left: l, right: r, top: 0, bottom: 200, width: r - l, height: 200 }); };
  at('sheet', 1, 491); at('paper', 4 - left, 696 - left); at('note', 104 - left, 140 - left); Object.defineProperty(w.document.getElementById('sheet'), 'scrollLeft', { value: left }); Object.defineProperty(w.document.documentElement, 'clientWidth', { value: 492 });
  w.eval(frameMeasureScript()); await new Promise((r) => setTimeout(r, 60)); return told.at(-1);
}
test('1339: the box a frame reports does not depend on how far a box in it is scrolled', async () => {
  const still = await posted(0); assert.deepEqual([still.l, still.r], [1, 696]); assert.equal(frameSize(still, 700).widthPx, null, 'a column of 700 is filled');
  for (const left of [44, 120, 206]) assert.equal(JSON.stringify(await posted(left)), JSON.stringify(still), `scrolled ${left} px`);
});

/** The editor with the widths of its box and paper as the browser lays them out (1332's rule): a frame `size.w` wide, a paper as wide as the zoom, a cursor at `size.at` of the paper's width. */
const page = (width: number, at = 0.8): any => {
  const w: any = openPage(html), d = w.document, sheet = d.getElementById('sheet'), size = { w: width }; let left = 0; const zoom = (): number => parseInt(d.getElementById('zoom').textContent, 10) / 100, one = (): number => Math.min(460, size.w - 8), box = (): number => (zoom() > 1 ? Math.min(size.w - 2, one() * zoom() + 6) : one() + 6);
  const far = (): number => Math.max(0, one() * zoom() - box()), rect = (l: number, r: number): any => ({ left: l, right: r, top: 10, bottom: 60, width: r - l, height: 50, x: l, y: 10 }), own = w.Element.prototype.getBoundingClientRect;
  Object.defineProperties(sheet, { clientWidth: { get: box }, scrollWidth: { get: () => Math.max(box(), one() * zoom()) }, scrollLeft: { get: () => Math.min(left, far()), set: (v: number) => { left = Math.max(0, Math.min(v, far())); } } }); Object.defineProperty(w, 'innerWidth', { get: () => size.w, configurable: true });
  w.Element.prototype.getBoundingClientRect = function (this: any): any { if (this === sheet) return rect(1, 1 + box()); if (this.id === 'cursor') { const x = 1 + one() * zoom() * at - sheet.scrollLeft; return rect(x, x + 12); } return own.call(this); };
  const click = (q: string): void => { d.querySelector(q).click(); assert.deepEqual(w.__errors, []); };
  return { d, sheet, page: () => click('#page'), zoom: (n: number) => { for (let i = 0; i < Math.abs(n); i++) click(`[data-zoom="${Math.sign(n)}"]`); }, wide: (n: number): void => { size.w = n; w.dispatchEvent(new w.Event('resize')); assert.deepEqual(w.__errors, []); },
    write: (keys: string): void => { for (const k of keys.split(' ')) sheet.dispatchEvent(new w.KeyboardEvent('keydown', { key: k === 'Esc' ? 'Escape' : k.toLowerCase(), bubbles: true, cancelable: true })); }, seen: (): boolean => { const c = d.getElementById('cursor').getBoundingClientRect(), s = sheet.getBoundingClientRect(); return c.left >= s.left && c.right <= s.right; } };
};
const TUNE = `N 5${' C D E F G F E D'.repeat(4)}`;
test('1339: nothing chosen: the box stands at its left edge after every zoom, in page view, in and back out; free view keeps the middle of what is seen, as before', () => {
  const p = page(492); p.write(`${TUNE} Esc Esc`); p.page(); for (const step of [1, 1, 1, 1, 1, -1, -1, -1]) { p.zoom(step); assert.equal(p.sheet.scrollLeft, 0, p.d.getElementById('zoom').textContent); }
  const f = page(492); f.write(`${TUNE} Esc Esc`); for (let i = 0; i < 4; i++) { f.zoom(1); assert.ok(Math.abs((f.sheet.scrollLeft + f.sheet.clientWidth / 2) / f.sheet.scrollWidth - 0.5) < 0.04, f.d.getElementById('zoom').textContent); }
});
test('1339: while a note is written it stays in sight, and the place does not depend on the order of the presses or on when the frame grew', () => {
  for (const at of [0.1, 0.5, 0.8, 0.97]) for (const n of [1, 2, 3, 4]) {
    const left = [['page', 'zoom', 'wide'], ['zoom', 'wide', 'page'], ['zoom', 'page', 'wide']].map((order) => { const p = page(492, at); p.write(TUNE); for (const what of order) p[what](what === 'zoom' ? n : 700); assert.ok(p.seen(), `${at} ${n} ${order}: in sight`); return p.sheet.scrollLeft; });          // one page at a time: the windows share the stubbed prototype
    assert.deepEqual(left, [left[0], left[0], left[0]], `${at} ${n}`); if (at === 0.1) assert.equal(left[0], 0);
  }
});
test('1339: what a person scrolled is not taken back: the middle of what they see stays; at the left edge again the page stands there', () => {
  const p = page(492); p.write(`${TUNE} Esc Esc`); p.page(); p.zoom(3); p.sheet.scrollLeft = 200; const mid = (200 + p.sheet.clientWidth / 2) / p.sheet.scrollWidth; p.zoom(1); assert.ok(Math.abs((p.sheet.scrollLeft + p.sheet.clientWidth / 2) / p.sheet.scrollWidth - mid) < 0.01); const was = p.sheet.scrollLeft; p.wide(600); assert.equal(p.sheet.scrollLeft, was);
  p.sheet.scrollLeft = 0; p.zoom(1); assert.equal(p.sheet.scrollLeft, 0);
});
