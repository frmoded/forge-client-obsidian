// 2026-12-20-1226: the THIRD RING, in grey, on the five progression pages and the circle-to-score widget (the driver, 2026-12-19, "[q1/R1]" and "[4] accept recommendation"): each wheel is mounted with `outerRing: "grey"` (the wheel block's own option, 1149):
// twelve pale seats outside the middle ring that are only a picture (no label, not a button, no tab stop, hidden from the screen reader, no pointer). Nothing else: no sound, no text, no new control; the wheel's box grows by its margin (the viewBox is
// -24 -24 348 348) and the pages' pointer conversion (a drag of a chord, a draw across the seats) follows the new box. The frame heights and the embed numbers of the notes are in the second half of this file (and scripts/dev/measure-outer-ring-1226.mjs
// reads them in a real Chrome, before and after). Written before the change (red first); the older tests that pin these pages read them through the registry's undo of step 1226.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { names, open } from './test-support/wheel-names-1179.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const CP = 'chord_progressions/resources/html/';
const PAGES: Array<{ file: string; wheel: string; tabStops: number }> = [   // tabStops: the tab stops of the page BEFORE this step (recorded from the bundle at 0.11.220, ~/.forge-mem-evidence/1226/baseline-before.txt)
  { file: CP + 'progression_free_on_the_wheel.html', wheel: 'wheel', tabStops: 4 }, { file: CP + 'progression_play_and_reorder.html', wheel: 'wheel', tabStops: 6 }, { file: CP + 'progression_on_the_wheel.html', wheel: 'wheel', tabStops: 5 },
  { file: CP + 'progression_jobs_on_the_wheel.html', wheel: 'wheel', tabStops: 6 }, { file: CP + 'progression_cadences_on_the_wheel.html', wheel: 'wheel', tabStops: 6 }, { file: 'circle_of_fifths/resources/html/circle_to_score.html', wheel: 'cs-wheel', tabStops: 2 },
];
const read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8');

test('1226.1 each of the six pages mounts its wheel with the grey outer ring: twelve seats, a picture only (hidden, no role, no tab stop, no name, no pointer), the viewBox grown by its margin, the box 348 wide', () => {
  for (const p of PAGES) {
    const pg = open(read(p.file)), d = pg.doc, w = d.getElementById(p.wheel), grey = [...w.querySelectorAll('g.seg.aug.grey')];
    assert.equal(grey.length, 12, p.file); assert.equal(w.querySelectorAll('g.seg.aug').length, 12, p.file); assert.equal(w.getAttribute('viewBox'), '-24 -24 348 348', p.file); assert.equal(w.parentNode.style.maxWidth, '348px', p.file);
    for (const g of grey) {
      assert.equal(g.getAttribute('aria-hidden'), 'true', p.file); for (const a of ['role', 'tabindex', 'aria-label', 'aria-labelledby', 'title']) assert.equal(g.getAttribute(a), null, `${p.file}: a grey seat has no ${a}`);
      assert.equal(g.querySelectorAll('text').length, 0, `${p.file}: no text on a grey seat`);
    }
    assert.equal(pg.errors.length, 0, pg.errors.join('\n'));
  }
});

test('1226.2 no new tab stop and no new name: the tab stops of each page are the number they were, and every seat, mark and arrow of the page is named as before (the grey seats are not in the accessibility tree)', () => {
  for (const p of PAGES) {
    const now = open(read(p.file)), was = open(undoThrough(read(p.file), '1226')), tabs = (d: any): number => [...d.querySelectorAll('[tabindex]')].filter((e: any) => +e.getAttribute('tabindex') >= 0).length;
    assert.equal(tabs(now.doc), p.tabStops, `${p.file}: tab stops now`); assert.equal(tabs(was.doc), p.tabStops, `${p.file}: tab stops before`);
    const rows = (pg: { doc: any }): string[] => names(pg.doc).filter((r: string) => !r.startsWith('aug:'));
    assert.deepEqual(rows(now), rows(was), `${p.file}: the names are what they were`);
    assert.equal(now.doc.querySelectorAll('g.seg.aug').length, 12, p.file); assert.equal(was.doc.querySelectorAll('g.seg.aug').length, 0, `${p.file}: none before`);
    if (p.wheel === 'wheel') assert.equal(names(now.doc).filter((r: string) => r.startsWith('aug:')).length, 12, p.file);   // (the names helper reads #wheel; the Time board's #cs-wheel is checked by 1226.1 and the measure)
  }
});

test('1226.3 the pages carry the grey ring\'s look in both themes and it takes no pointer (the pale fill and the dark fill; pointer-events none)', () => {
  for (const p of PAGES) {
    const h = read(p.file), dark = h.slice(h.lastIndexOf('prefers-color-scheme: dark'));
    assert.match(h, /\.seg\.aug path \{ fill: #F1ECF7; stroke: #CFC5DD; \}/, p.file); assert.match(h, /\.seg\.aug\.grey \{ pointer-events: none; cursor: default; \}/, p.file);
    assert.match(dark, /\.seg\.aug path \{ fill: #2D2638; stroke: #5B5070; \}/, `${p.file}: dark`);
  }
});

/** A page of the bundle with the wheel's box the size the browser gives it with the ring (348 wide, at the page's origin): a client point is the wheel's point plus 24. */
function pageAt(file: string): { win: any; doc: any } {
  const html = read(file), win: any = new Window({ url: 'https://localhost/', settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, ''));
  win.AudioContext = audioStub().Ctx; win.__schedule = () => 1; win.__unschedule = () => {}; win.__random = () => 0.5;
  new Function('window', 'document', 'module', /<script>([\s\S]*?)<\/script>/.exec(html)![1]).call(win, win, win.document, undefined);
  const w = win.document.getElementById('wheel') ?? win.document.getElementById('cs-wheel'); w.getBoundingClientRect = () => ({ left: 0, top: 0, width: 348, height: 348, right: 348, bottom: 348 });   // (the Time board builds its wheel in its script)
  return { win, doc: win.document };
}
const wheelPoint = (ring: 'major' | 'minor', sector: number): { x: number; y: number } => { const rr = ring === 'major' ? 122 : 80, t = (sector * 30 - 90) * Math.PI / 180; return { x: 150 + rr * Math.cos(t) + 24, y: 150 + rr * Math.sin(t) + 24 }; };   // the wheel's point in client coordinates (the box starts 24 before the wheel)
const fire = (win: any, el: any, type: string, p: { x: number; y: number }): void => { const e = new win.MouseEvent(type, { clientX: p.x, clientY: p.y, button: 0, bubbles: true, cancelable: true }); Object.defineProperty(e, 'pointerId', { value: 7 }); el.dispatchEvent(e); };

test('1226.4 the pointer follows the bigger box: a mark dragged onto a seat lands on THAT seat (the conversion takes the 24 of margin and the 348 into account)', () => {
  const { win, doc } = pageAt(CP + 'progression_play_and_reorder.html'), marks = (): any[] => [...doc.querySelectorAll('#marks .mark')], numerals = (): string => marks().map((m: any) => m.getAttribute('data-numeral')).join(' ');
  assert.equal(numerals(), 'I V vi IV');
  const m = marks()[1], c = m.querySelector('circle'), home = { x: +c.getAttribute('cx') + 24, y: +c.getAttribute('cy') + 24 };
  fire(win, m, 'pointerdown', home); fire(win, m, 'pointermove', wheelPoint('major', 11)); fire(win, m, 'pointerup', wheelPoint('major', 11));   // V dragged onto the IV seat (C major's sector 11)
  assert.equal(numerals(), 'I IV vi IV');
  const m2 = marks()[1], c2 = m2.querySelector('circle'); fire(win, m2, 'pointerdown', { x: +c2.getAttribute('cx') + 24, y: +c2.getAttribute('cy') + 24 }); fire(win, m2, 'pointermove', wheelPoint('minor', 0)); fire(win, m2, 'pointerup', wheelPoint('minor', 0));
  assert.equal(numerals(), 'I vi vi IV', 'dropped on the minor ring: the vi seat of C major (minor sector 0)');
});

test('1226.5 the circle-to-score widget: a draw across the seats puts the chords it passes into the strip, at the seats the finger is on (the same conversion)', () => {
  const { win, doc } = pageAt('circle_of_fifths/resources/html/circle_to_score.html'), wheel = doc.getElementById('cs-wheel'), syms = (): string[] => [...doc.querySelectorAll('.cell .symbol')].map((e: any) => e.textContent);
  fire(win, wheel, 'pointerdown', wheelPoint('major', 0)); fire(win, wheel, 'pointermove', wheelPoint('major', 0)); fire(win, wheel, 'pointermove', wheelPoint('major', 11)); fire(win, wheel, 'pointermove', wheelPoint('minor', 11)); fire(win, wheel, 'pointerup', wheelPoint('minor', 11));
  assert.deepEqual(syms(), ['C', 'F', 'Dm']);
});

// 2026-12-23-1234 (deliberate): `walking the circle of fifths` carries two pages; its explorer embed went 746 to 794 (the explorer's own grey ring, +48), so the pinned list reads [794, 828] (outer-ring-1226-embeds.json).
// 2026-12-23-1238 (deliberate): the Time board's embed went 1178 to 1472: its score lane (a staff under each row of bars, + a line for the clef when the first bar is short); its tallest state is 1468 at 360 (measure-score-lane-1238.mjs), + 4.
// 2026-12-23-1248 (deliberate): the Time board's embed went 1472 to 1585: every row that has no room for the clef has a line for it (it was the first row only); its tallest state is 1581 at 360 (measure-ccqa-fixes-1248.mjs), + 4.
// 2026-12-23-1250 (deliberate): the Time board's embed went 1585 to 1887: a drum line under each row of bars (46 px a row) and the text of Copy as note; its tallest state is 1883 at 280 (measure-drum-line-1250.mjs), + 4.
// 2026-12-24-1258 (deliberate): the Time board's embed went 1887 to 1904: the readout says that the drums play your bar, one line more in a narrow frame; its tallest state is 1900 at 280 and 360 (measure-shared-bar-1258.mjs), + 4.
// 2026-12-24-1267 (deliberate): and back, 1904 to 1887: the bar sharing of 1258 left the page; its tallest state is 1883 at 280 again (measure-drum-line-1250.mjs), + 4.
// 2026-12-24-1286 (deliberate): the wizard's 1887 to 1890 (1280's second button). The staff of 1286 makes the tallest state 1895 at 312, so the wizard's next number is 1899; until then the plugin's frame follows its page (1132).
// 2026-12-23-1244 (deliberate): `the three jobs of a chord` and `hearing triads` carry one more embed each (1243's `chords_of_a_key` 340 and `triad_kinds` 262, where a `forge-scale` block stood: the wizard's TASK cp); no height of 1226 moved.
// 2026-12-24-1263 (deliberate): `chords_of_a_key` went 340 to 355: the chord lane's row; its tallest state is 351 at every frame from 484 (measure-chord-lane-1263.mjs), + 4.
// 2026-12-24-1286a (deliberate): the wizard set the heights 1286 measured with the playground's look (the table in 1286's FEEDBACK): 794 to 778, 355 to 339, 262 to 258, 486 to 473, the Time board 1899.
// 2026-12-30-1330 (deliberate): the wizard's heights of task 485: the Time board 1899 to 1947, `hearing triads` 258 to 390 and 320 to 356.
test('1226.6 the frame heights the notes carry: every `html-embed` of the five notes holds the number it held before plus the 48 px the box of the wheel grew (measured in real Chrome: every tallest state grew by exactly 48), and 1178 of the Time board is its tallest 1174 + 4', () => {
  const EMBED: Record<string, number[]> = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'test-support/outer-ring-1226-embeds.json'), 'utf8'));
  for (const [note, heights] of Object.entries(EMBED)) {
    const t = read(note), got = [...t.matchAll(/```html-embed\n([^\n]+)\n(\d+)\n/g)].map((m) => Number(m[2]));
    assert.deepEqual(got, heights, `${note}: the embed heights`);
  }
  assert.equal(Object.keys(EMBED).length, 6);   // 2026-12-28-1303 (deliberate): `the three jobs of a chord` has a third embed, the wizard's wheel that plays the seven chords (wizard 466, 396); the five notes of the prompt and `hearing triads` (one number: the same page carries one height in every note, captions-inside-figure.test.ts; the driver, 2026-12-20: change it too)
});

test('1226.7 the undo is exact: every page it takes back is, byte for byte, the page 1225 left (SHA-256 recorded from music-theory 68aa649)', () => {
  const before = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'test-support/wheel-before-1226-shas.json'), 'utf8')) as Record<string, string>;
  assert.equal(Object.keys(before).length, 6);
  for (const p of PAGES) {
    const name = path.basename(p.file), now = read(p.file), back = undoThrough(now, '1226');
    assert.equal(crypto.createHash('sha256').update(back).digest('hex').slice(0, 16), before[name], `${name}: the 1226 undo restores the 1225 page`); assert.notEqual(back, now, `${name}: it really changed`);
  }
});
