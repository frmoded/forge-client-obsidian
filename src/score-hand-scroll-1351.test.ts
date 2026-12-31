// 2026-12-31-1351 (CCQA card 16, V10) - the score editor: in free view what a person scrolled stays theirs when a drawing follows the zoom. After a zoom the taller drawing makes the frame grow, the frame sends a resize, and the page drew again and stood at its left edge.
// Why: the resize listener measures the staff, which the zoom has stretched, takes that for another size and draws; and each drawing in free view first takes the zoom's width off the paper to measure it, so for a moment nothing is there to scroll and the browser puts the box to 0. Real Chrome: scripts/dev/measure-hand-scroll-1351.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { TUNE, zoomPage } from './test-support/score-zoom-page.ts';

const raw = fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory', SCORE_EDIT_FILE), 'utf8'), now = undoTo(raw, '1351'), before = undoThrough(raw, '1351'), middle = (p: any): number => (p.sheet.scrollLeft + p.sheet.clientWidth / 2) / p.sheet.scrollWidth;
/** The page of 1341's test, and the browser's part in this fault: measuring the staff lays the page out, and a box with nothing to scroll stands at 0. `grow()`: the frame takes the height of the drawing, at the same width. */
function open(html: string, width: number, at?: number): any {
  const p = zoomPage(html, width, at), w = p.d.defaultView, paper = p.d.getElementById('paper'), staff = p.d.getElementById('staff'), own = w.Element.prototype.getBoundingClientRect, one = Math.min(460, width - 8); let drawn = 0;
  w.Element.prototype.getBoundingClientRect = function (this: any): any { if (this !== staff) return own.call(this); const wide = /%$/.test(paper.style.width) ? one * parseInt(paper.style.width, 10) / 100 : one; if (wide <= one) p.sheet.scrollLeft = 0; return { left: 0, right: wide, top: 0, bottom: 80, width: wide, height: 80, x: 0, y: 0 }; };
  new w.MutationObserver(() => { drawn++; }).observe(staff, { childList: true });
  return { ...p, grow: async (): Promise<number> => { drawn = 0; w.dispatchEvent(new w.Event('resize')); assert.deepEqual(w.__errors, []); await new Promise((ok) => setTimeout(ok, 0)); return drawn; } };
}

test('1351: free view, scrolled by hand, then a zoom: the middle of what is seen stays, also after the resize of the frame that grew', async () => {
  for (const width of [280, 700]) for (const [start, step] of [[3, 1], [2, 1], [4, 1], [4, -1]] as const) {
    if (width === 700 && start === 2) continue;          // at 150% the whole paper is in sight there: nothing to scroll
    const p = open(now, width); p.write(`${TUNE} Esc Esc`); p.zoom(start); await p.grow(); assert.equal(p.sheet.scrollLeft, 0, 'at the clef'); p.sheet.scrollLeft = (p.sheet.scrollWidth - p.sheet.clientWidth) * 0.6; const mid = middle(p); p.zoom(step); const left = p.sheet.scrollLeft, tag = `${width}: ${p.d.getElementById('zoom').textContent}`;
    assert.ok(left > 20 && Math.abs(middle(p) - mid) < 0.02, `${tag}: ${left}`); await p.grow(); assert.equal(p.sheet.scrollLeft, left, `${tag}, after the resize`); await p.grow(); assert.equal(p.sheet.scrollLeft, left, `${tag}, after another`);
  }
  const was = open(before, 280); was.write(`${TUNE} Esc Esc`); was.zoom(3); await was.grow(); was.sheet.scrollLeft = 160; was.zoom(1); assert.ok(was.sheet.scrollLeft > 20, 'CONTROL: the zoom itself kept the place'); await was.grow(); assert.equal(was.sheet.scrollLeft, 0, 'CONTROL: the resize lost it');
});
test('1351: what stood at the clef still does after the resize, and a note that is written stays in sight', async () => {
  for (const width of [216, 280, 360, 700]) for (const n of [1, 2, 3, 4]) {
    const p = open(now, width); p.write(`${TUNE} Esc Esc`); p.zoom(n); await p.grow(); assert.equal(p.sheet.scrollLeft, 0, `${width} ${n}`); p.zoom(-n); await p.grow(); assert.equal(p.sheet.scrollLeft, 0, `${width} ${n} and back`);
    const q = open(now, width); q.write(TUNE); q.zoom(n); assert.ok(q.seen()); await q.grow(); assert.ok(q.seen(), `${width} ${n}: the note, after the resize`); q.wide(width + 40); assert.ok(q.seen(), `${width} ${n}: the note, in a wider frame`);
  }
});
test('1351: any other drawing keeps the place too: the time, the key, a panel', async () => {
  const p = open(now, 280); p.write(`${TUNE} Esc Esc`); p.zoom(3); await p.grow(); p.sheet.scrollLeft = 160; const grand = p.d.getElementById('grand'); grand.click(); assert.equal(p.sheet.scrollLeft, 160, 'a second staff'); grand.click(); assert.equal(p.sheet.scrollLeft, 160);
});
test('1351: the registry takes the page back to the one before', () => { assert.notEqual(before, now); assert.doesNotMatch(before, /1351/); assert.match(now, /1351/); });
