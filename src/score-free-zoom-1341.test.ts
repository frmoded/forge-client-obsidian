// 2026-12-31-1341 - the score editor: free view follows the rule of page view (1339): after a zoom, a change of the view or a new width of the frame the box stands at its left edge, so the clef shows; a note that is written stays in sight; what a person scrolled stays theirs.
// Before, a column of 252 at 150% stood 61 px to the right and the clef was cut by 55 px. Real Chrome: scripts/dev/measure-score-page-zoom-1339.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { TUNE, zoomPage } from './test-support/score-zoom-page.ts';

const raw = fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory', SCORE_EDIT_FILE), 'utf8'), now = undoTo(raw, '1341'), page = (width: number, at?: number): any => zoomPage(now, width, at), middle = (p: any): number => (p.sheet.scrollLeft + p.sheet.clientWidth / 2) / p.sheet.scrollWidth;
test('1341: free view, nothing chosen: the box stands at its left edge after every zoom, in and back out, at every width', () => {
  for (const width of [216, 252, 280, 360, 484, 700]) { const p = page(width); p.write(`${TUNE} Esc Esc`); for (const step of [1, 1, 1, 1, 1, -1, -1, -1]) { p.zoom(step); assert.equal(p.sheet.scrollLeft, 0, `${width}: ${p.d.getElementById('zoom').textContent}`); } }
  const was = zoomPage(undoThrough(raw, '1341'), 252); was.write(`${TUNE} Esc Esc`); was.zoom(2); assert.ok(was.sheet.scrollLeft > 40, 'CONTROL: the page of before stands further to the right');
});
test('1341: free view, while a note is written: it is in sight at every zoom, the box is scrolled no further than it needs, and the clef shows when the note is near it', () => {
  for (const width of [216, 252, 360, 700]) for (const at of [0.1, 0.5, 0.8, 0.95]) for (const n of [1, 2, 3, 4]) {
    const p = page(width, at); p.write(TUNE); p.zoom(n); assert.ok(p.seen(), `${width} ${at} ${n}: in sight`); const c = p.d.getElementById('cursor').getBoundingClientRect(), s = p.sheet.getBoundingClientRect(), left = p.sheet.scrollLeft;
    if (left > 0) assert.ok(s.right - c.right <= 24.5, `${width} ${at} ${n}: no further than the note needs (${s.right - c.right})`); if (at === 0.1 && n < 3) assert.equal(left, 0, `${width} ${n}`);
  }
});
test('1341: the place is the same whether the frame grew before or after the zoom, and after a change of the view and back', () => {
  for (const at of [0.1, 0.8]) for (const n of [1, 2, 3, 4]) { const left = [['zoom', 'wide'], ['wide', 'zoom'], ['page', 'zoom', 'page', 'wide']].map((order) => { const p = page(252, at); p.write(TUNE); for (const what of order) p[what](what === 'zoom' ? n : 360); assert.ok(p.seen(), `${at} ${n} ${order}`); return p.sheet.scrollLeft; }); assert.deepEqual(left, [left[0], left[0], left[0]], `${at} ${n}`); }
});
test('1341: free view, scrolled by a person: the middle of what they see stays, also when the frame grows or the view changes; at the left edge again the page stands there', () => {
  const p = page(360); p.write(`${TUNE} Esc Esc`); p.zoom(3); p.sheet.scrollLeft = 100; const mid = middle(p); p.zoom(1); assert.ok(Math.abs(middle(p) - mid) < 0.01, `${middle(p)} ${mid}`); const was = p.sheet.scrollLeft; assert.ok(was > 0); p.wide(400); assert.equal(p.sheet.scrollLeft, was); p.page(); assert.ok(p.sheet.scrollLeft > 0);
  p.sheet.scrollLeft = 0; p.zoom(-1); assert.equal(p.sheet.scrollLeft, 0);
});
test('1341: the registry takes the page back to the one of 1339', () => {
  const was = undoThrough(raw, '1341'); assert.notEqual(was, now); assert.doesNotMatch(was, /1341/); assert.equal(was, undoTo(raw, '1339')); assert.match(was, /if \(mine && view\.page\) rest\(\);/);
});
