// 2026-12-30-1339 (CCQA card 11, F1) - the score editor: page view on, then zoom. The page moved the enlarged paper to the right (the middle of what was seen), the plugin's frame follows the right edge of what the page draws, and that edge had moved left with the paper: the frame stayed
// narrow and the first bar was hidden. Now a frame measures what lies in a scrolled box as if it stood at its left edge (frame-measure-core.ts), and in page view the editor stands at the left edge after a zoom, unless a person scrolled it or a note is written. Real Chrome: scripts/dev/measure-score-page-zoom-1339.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { frameMeasureScript, frameSize } from './frame-measure-core.ts';
import { undoTo } from './test-support/page-undo-registry.ts';
import { TUNE, zoomPage } from './test-support/score-zoom-page.ts';

const html = undoTo(fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory', SCORE_EDIT_FILE), 'utf8'), '1339');          // 1341 gave free view the same rule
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

const page = (width: number, at?: number): any => zoomPage(html, width, at);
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
