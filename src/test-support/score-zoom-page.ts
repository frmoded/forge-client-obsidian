// 2026-12-31-1341: the score editor for the tests of its zoom (1339, 1341): happy-dom lays nothing out, so the widths of the box and the paper are given here.
import assert from 'node:assert/strict';

import { openPage } from './staff-names-1251.ts';

/** The editor with the widths of its box and paper as the browser lays them out (1332's rule): a frame `size.w` wide, a paper as wide as the zoom, a cursor at `size.at` of the paper's width. */
export const zoomPage = (html: string, width: number, at = 0.8): any => {
  const w: any = openPage(html), d = w.document, sheet = d.getElementById('sheet'), size = { w: width }; let left = 0; const zoom = (): number => parseInt(d.getElementById('zoom').textContent, 10) / 100, one = (): number => Math.min(460, size.w - 8), box = (): number => (zoom() > 1 ? Math.min(size.w - 2, one() * zoom() + 6) : one() + 6);
  const far = (): number => Math.max(0, one() * zoom() - box()), rect = (l: number, r: number): any => ({ left: l, right: r, top: 10, bottom: 60, width: r - l, height: 50, x: l, y: 10 }), own = w.Element.prototype.getBoundingClientRect;
  Object.defineProperties(sheet, { clientWidth: { get: box }, scrollWidth: { get: () => Math.max(box(), one() * zoom()) }, scrollLeft: { get: () => Math.min(left, far()), set: (v: number) => { left = Math.max(0, Math.min(v, far())); } } }); Object.defineProperty(w, 'innerWidth', { get: () => size.w, configurable: true });
  w.Element.prototype.getBoundingClientRect = function (this: any): any { if (this === sheet) return rect(1, 1 + box()); if (this.id === 'cursor') { const x = 1 + one() * zoom() * at - sheet.scrollLeft; return rect(x, x + 12); } return own.call(this); };
  const click = (q: string): void => { d.querySelector(q).click(); assert.deepEqual(w.__errors, []); };
  return { d, sheet, page: () => click('#page'), zoom: (n: number) => { for (let i = 0; i < Math.abs(n); i++) click(`[data-zoom="${Math.sign(n)}"]`); }, wide: (n: number): void => { size.w = n; w.dispatchEvent(new w.Event('resize')); assert.deepEqual(w.__errors, []); },
    write: (keys: string): void => { for (const k of keys.split(' ')) sheet.dispatchEvent(new w.KeyboardEvent('keydown', { key: k === 'Esc' ? 'Escape' : k.toLowerCase(), bubbles: true, cancelable: true })); }, seen: (): boolean => { const c = d.getElementById('cursor').getBoundingClientRect(), s = sheet.getBoundingClientRect(); return c.left >= s.left && c.right <= s.right; } };
};
/** Eight bars, still being written. */
export const TUNE = `N 5${' C D E F G F E D'.repeat(4)}`;
