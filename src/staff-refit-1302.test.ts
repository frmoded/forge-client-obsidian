// 2026-12-25-1302, CCQA's F1 on 1286 (report 2026-12-25-1001): at narrow widths one page drew its staffs at two sizes: the score block sized its staff once, from the width at load, and a frame that is not laid out yet has none. Now the block sizes again when the frame gets its first width or another one, and the page draws again.
// Every page is walked with 25 seeded presses; then its width changes: it must be, svg for svg, the page that had that width from the start, and back at the old width the whole document must be what it was. Real Chrome: scripts/dev/measure-staff-refit-1302.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { openPage, rng } from './test-support/staff-names-1251.ts';
import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), raw = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8');
const PAGES = [...fs.readdirSync(BUNDLE, { recursive: true }).map(String), ...RETIRED].filter((f) => f.endsWith('.html') && raw(f).includes('// ==== scale view BEGIN')).sort(), name = (f: string): string => path.basename(f, '.html');
/** The three pages whose staff has a size of its own at every width: the Time board (28.8 px whatever the frame), write the scale (a big staff) and the Tune Shifter (a small one, for 64 notes). */
const OWN = ['circle_to_score', 'scale_write_the_scale', 'tune_shifter'];
const HASH: Record<string, string> = { score_show: '#locked&chord=F%23dim', chord_explorer: '#free&key=C&scale=major&diatonic' };
const PRESS = 'button, #staff [role="button"], #wheel [role="button"], #strip [role="button"], select';
const at = (f: string, px: number, hash = HASH[name(f)] ?? ''): any => { const win = openPage(raw(f).replace('<script>', `<script>window.__w = ${px}; (window.SVGElement || window.Element).prototype.getBoundingClientRect = function () { var w = this.ownerDocument.defaultView.__w; return { left: 0, top: 0, right: w, bottom: 10, width: w, height: 10 }; };`), hash); return win; };
const walk = (win: any, presses: number): void => {
  const rand = rng(777), doc = win.document;
  for (let i = 0; i < presses; i++) {
    const can = [...doc.querySelectorAll(PRESS)].filter((e: any) => !e.disabled && !/play|stop|hear|copy/i.test(`${e.id} ${e.textContent.slice(0, 12)}`)); if (!can.length) return;
    const e: any = can[Math.floor(rand() * can.length)], r = rand(); if (e.tagName === 'SELECT') { e.selectedIndex = Math.floor(r * e.options.length); e.dispatchEvent(new win.Event('change', { bubbles: true })); } else e.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
  }
};
/** Pages are let go before the next ones open (1303): a run of 126 pages kept in one tick stood at the 2048 MB the matrix gives a test file. */
const letGo = async (...wins: any[]): Promise<void> => { for (const w of wins) await w.happyDOM.close(); await new Promise((r) => setImmediate(r)); };
const resize = (win: any, px: number): void => { win.__w = px; win.dispatchEvent(new win.Event('resize')); };
/** The hidden outlines behind the open heads are made when a head needs them; one that no head points at is not drawn. */
const drawn = (win: any): any => { const b = win.document.body.cloneNode(true), text = b.innerHTML; for (const c of [...b.querySelectorAll('clipPath')]) if (!text.includes(`url(#${c.id})`)) c.remove(); const r = b.querySelector('#rings'); if (r && !r.children.length) r.remove(); return b; };
const svgs = (win: any): string => [...drawn(win).querySelectorAll('svg')].map((s: any) => s.outerHTML).join('\n'), body = (win: any): string => drawn(win).innerHTML.replace(/\n+/g, '\n');
/** How wide the staff is drawn, in its own units (460; the Tune Shifter has a wider one). */
const wide = (win: any): number => +win.document.getElementById('staff').getAttribute('viewBox').split(' ')[2];
const gap = (win: any): number => { const y = [...win.document.querySelectorAll('#staff .staffline')].slice(0, 5).map((e: any) => +e.getAttribute('y1')); return (Math.max(...y) - Math.min(...y)) / 4 * win.__w / wide(win); };

test('1302.1 a page that had no width at load, or another one, draws after the resize what it draws when it has that width from the start; back at the old width the document is what it was; no error', async () => {
  assert.equal(PAGES.length, 27);   // 26 until 1357's one page that builds a scale, 23 until 1310's two merged scale-building pages, 25 until 1311's triad page
  let moved = 0;
  for (const f of PAGES) for (const [from, to] of [[0, 252], [460, 272], [272, 460]]) {
    const a = at(f, from), b = at(f, to); walk(a, 25); walk(b, 25); const was = body(a), old = svgs(a);
    resize(a, to); if (OWN.includes(name(f))) { assert.ok(body(a) === was, `${name(f)} keeps its own size`); await letGo(a, b); continue; } assert.ok(svgs(a) === svgs(b), `${name(f)} ${from} to ${to}: not the page of that width`); if (svgs(a) !== old) moved++; if (from) { resize(a, from); assert.ok(body(a) === was, `${name(f)}: back at ${from} the document is another one`); }
    assert.deepEqual([...a.__errors, ...b.__errors], [], f); await letGo(a, b);
  }
  assert.equal(moved, (PAGES.length - OWN.length) * 3, 'every page but the three with a size of their own did draw again');
});

test('1302.2 the line gap of a staff follows the width of now: 252, 280, 360, 460, 684 and back, on every page; a hidden frame (no width) changes nothing', () => {
  for (const f of PAGES.filter((p) => !OWN.includes(name(p)))) {
    const w = at(f, 0); for (const px of [252, 280, 360, 460, 684, 252]) { resize(w, px); const want = Math.min(28.8 / 4, 8.8 * px / wide(w)); assert.ok(Math.abs(gap(w) - want) < 0.06, `${name(f)} at ${px}: ${gap(w)}, not ${want}`); } const was = body(w); w.__w = 0; w.dispatchEvent(new w.Event('resize')); assert.ok(body(w) === was, f);
  }
});

test('1302.3 a hundred changes of width leave no trace: the sizes come from the look, not from the last size', () => {
  for (const f of PAGES.filter((p) => /score_show|scale_player|score_edit|triad_kinds/.test(p))) { const a = at(f, 300), was = body(a); for (let i = 0; i < 100; i++) resize(a, 252 + (i * 37) % 209); resize(a, 300); assert.ok(body(a) === was, f); }
});

test('1302.4 a score whose fullest bar made the drawing smaller gets its size back when there is room; the look before 1286 (#look=classic) is one size at every width', () => {
  const f = 'scales/resources/html/score_show.html', full = `#locked&notes=${Array(16).fill('C%235:1/16').join(',')}`, a = at(f, 280, full), b = at(f, 460, full); resize(a, 460); assert.equal(svgs(a), svgs(b)); resize(a, 280); assert.equal(svgs(a), svgs(at(f, 280, full)));
  const c = at(f, 280, '#locked&chord=C&look=classic'), was = body(c); resize(c, 460); assert.equal(body(c), was);
});
