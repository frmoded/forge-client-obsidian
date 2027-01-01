// 2026-12-24-1286 (goal d, step 3): the pages draw the playground's look, with the staff as tall as the playground's score (28.8 px) wherever the frame allows it; the look before is there under #look=classic. On the screen: scripts/dev/measure-staff-size-1286.mjs (real Chrome).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { openPage } from './test-support/staff-names-1251.ts';
import { svgWalk } from './test-support/svg-walk-1269.ts';
import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';          // 2026-12-29-1320 (deliberate): the replaced pages are retired; their kept copies are held to the same standard
const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const raw = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8'), now = (f: string): string => undoTo(raw(f), '1286'), was = (f: string): string => undoThrough(raw(f), '1286');
const PAGES = [...fs.readdirSync(BUNDLE, { recursive: true }).map(String), ...RETIRED].filter((f) => f.endsWith('.html') && !/\/(score_edit|scale_build|scale_build_one|scale_build_chosen|triad_page)\.html$/.test(f) && now(f).includes('// ==== scale view BEGIN')).sort();   // 2026-12-25-1300 (deliberate): and the score editor, a page born after this step (score-edit-1300.test.ts); 2026-12-28-1311 (deliberate): and the merged triad page (triad-page-1311.test.ts); 2026-12-28-1310 (deliberate): and the two merged scale-building pages (scale-build-merged-1310.test.ts), with a size of its own per width
const SHOW = 'scales/resources/html/score_show.html', PLAYER = 'scales/resources/html/scale_player.html', BOARD = 'circle_of_fifths/resources/html/circle_to_score.html', WRITE = 'scales/resources/html/scale_write_the_scale.html';
const at = (f: string, word = ''): string => (f === SHOW ? `#locked&chord=F%23dim${word && '&'}` : word && '#') + word;

test('1286.1 #look=classic: all 22 pages draw letter for letter what they drew before, through 40 presses; without the word they draw the playground\'s look', () => {
  assert.equal(PAGES.length, 22); let steps = 0;
  for (const f of PAGES) {
    const a = svgWalk(now(f), 40, at(f, 'look=classic')), b = svgWalk(was(f), 40, at(f)); assert.deepEqual(a.errors, [], f); assert.equal(a.steps.length, b.steps.length, f); a.steps.forEach((s: string, i: number) => assert.ok(s === b.steps[i], `${f}: the drawing after press ${i} moved`)); steps += a.steps.length;
    const c = svgWalk(now(f), 40, at(f)), d = svgWalk(now(f), 40, at(f, 'look=playground')); assert.deepEqual(c.errors, [], f); assert.deepEqual(c.steps, d.steps, f); assert.notDeepEqual(c.steps, a.steps, f);
  }
  assert.ok(steps > 800, `${steps} drawings compared`);
});

/** The page opened with its staff `px` wide: the drawing's half and how tall its five lines stand on the screen. */
const open = (f: string, px: number, word = ''): any => openPage(now(f).replace('<script>', `<script>(window.SVGElement || window.Element).prototype.getBoundingClientRect = function () { return { left: 0, top: 0, right: ${px}, bottom: 10, width: ${px}, height: 10 }; };`), at(f, word));
const five = (doc: any): number => { const y = [...doc.querySelectorAll('#staff .staffline')].slice(0, 5).map((e: any) => +e.getAttribute('y1')); return Math.max(...y) - Math.min(...y); };

test('1286.2 the size: 28.8 px tall at every width that has the room, never a bigger drawing than before in a narrow frame, and full size when the frame has no width yet', () => {
  for (const [px, want] of [[460, 28.8], [420, 28.8], [400, 28.8], [376, 28.8], [352, 35.2 * 352 / 460], [272, 35.2 * 272 / 460], [250, 35.2 * 250 / 460]] as const) for (const f of [PLAYER, SHOW]) { const tall = five(open(f, px).document) * px / 460; assert.ok(Math.abs(tall - want) < 0.05, `${f} at ${px}: ${tall}, not ${want}`); }
  assert.ok(Math.abs(five(open(PLAYER, 0).document) - 28.8) < 0.01); assert.ok(Math.abs(five(open(PLAYER, 460, 'look=classic').document) - 35.2) < 0.01);
  assert.equal(five(open(WRITE, 460).document), 64, 'the page made for tapping keeps its tall staff');
});

test('1286.3 all in proportion: at every size a line, a ledger line, a head, a sign and the clef are the same part of a staff space', () => {
  const parts = (px: number): number[] => { const d = open(SHOW, px).document, space = five(d) / 4, q = (s: string): any => d.querySelector(s), box = (e: any): number => { const n = [...e.getAttribute('d').matchAll(/-?[\d.]+/g)].map((m: any) => Math.abs(+m[0])); return Math.max(...n); }; return [parseFloat(/stroke-width:([\d.]+)/.exec(q('.staffline').getAttribute('style'))![1]!), box(q('g.head path')), box(q('g.acc path')), +/scale\(([\d.]+)/.exec(q('#staff > path').getAttribute('transform'))![1]! * 250].map((n) => n / space); };
  const full = parts(460); for (const px of [420, 390, 352, 280]) parts(px).forEach((n, i) => assert.ok(Math.abs(n / full[i]! - 1) < 0.004, `${px}, part ${i}: ${n} against ${full[i]}`));
});

test('1286.4 the Time board: a chord\'s stem is as long as Verovio 6.3.0 draws it (measured for its seven triads), and stays inside the staff\'s box; its staff is 28.8 px tall', () => {
  const src = /function csStem\(pos, reach\) \{.*\}\n/.exec(now(BOARD))![0], stem = new Function(`${src} return csStem;`)() as (p: number[], reach?: number) => { up: boolean; from: number; to: number };
  const VEROVIO: Record<number, number> = { '-2': 9, '-1': 10, 0: 10.67, 1: 11.33, 2: -4, 3: -3.33, 4: -2.67 };
  for (const [r, to] of Object.entries(VEROVIO)) { const pos = [+r, +r + 2, +r + 4], s = stem(pos, 7); assert.ok(Math.abs(s.to - to) < 0.01, `${r}: ${s.to}`); assert.ok(s.to < 11.5 && s.to > -4.5); const old = stem(pos, 5); assert.deepEqual(old, stem(pos)); assert.equal(Math.abs(old.to - (old.up ? +r + 4 : +r)), 5); }
  const board = (word: string): any => { const w = openPage(now(BOARD).replace('  mount($("app"), { ask: true });', '  window.__b = mount($("app"), { ask: true });'), at(BOARD, word)); w.__b.setBars([4, 2, 1].map((beats, i) => ({ seat: { ring: 'major', sector: i }, beats }))); return w.document; };
  const tall = (word: string): number => { const y = [...board(word).querySelector('.meas:not(.drumline)').querySelectorAll('.staffline')].map((e: any) => +e.getAttribute('y1')); return Math.max(...y) - Math.min(...y); };
  assert.ok(Math.abs(tall('') - 28.8) < 0.01); assert.ok(Math.abs(tall('look=classic') - 28.16) < 0.01);
});

test('1286.6 the chord explorer goes from G sharp 3 to E6: the sharps of its lowest and its two highest black keys stand inside the staff\'s box; the other ways it opens keep the box as it was', () => {
  const EXPLORER = 'chord/resources/html/chord_explorer.html', w = open(EXPLORER, 460, 'free&key=C&scale=major'), d = w.document, tall = (hash: string): number => +open(EXPLORER, 460, hash).document.getElementById('staff').getAttribute('viewBox').split(' ')[3]; let seen = 0;
  for (const midi of [56, 85, 87]) { const key = d.querySelector(`.key[data-midi="${midi}"]`), press = (): void => { key.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); }; press(); for (const g of d.querySelectorAll('#staff .acc[data-sign="♯"]')) { seen++; const y = +/translate\([-\d.]+ ([-\d.]+)\)/.exec(g.innerHTML)![1]!, half = 351 / 250 * 7.2; assert.ok(y - half > 0 && y + half < tall('free&key=C&scale=major'), `${midi}: its sharp stands from ${y - half} to ${y + half}`); } press(); }
  assert.ok(seen >= 3, `${seen} sharps seen`); assert.equal(tall('chord=minor&key=C'), 72); assert.equal(tall('free&key=C&scale=major&look=classic'), 88);
});

test('1286.7 the helper drawing that holds the note heads\' outlines is hidden from a screen reader: the staff is the only picture of its page', () => {
  const d = open(SHOW, 460).document; assert.equal(d.querySelectorAll('#rings').length, 1); assert.equal(d.getElementById('rings').getAttribute('aria-hidden'), 'true'); assert.equal(d.querySelectorAll('svg:not([aria-hidden])').length, 1);
});

test('1286.5 with 1286 taken back every page is the page before; the other pages of the course are untouched by it', () => {
  for (const f of PAGES) { assert.ok(was(f).includes('|| LOOKS.today;'), f); assert.ok(!was(f).includes('sizeStaff'), f); assert.ok(now(f).includes('|| LOOKS.playground;'), f); }
  for (const f of fs.readdirSync(BUNDLE, { recursive: true }).map(String).filter((x) => x.endsWith('.html') && !PAGES.includes(x) && !/\/(score_edit|scale_build|scale_build_one|scale_build_chosen|triad_page)\.html$/.test(x))) assert.equal(now(f), was(f), f);
});
