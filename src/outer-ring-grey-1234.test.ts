// 2026-12-23-1234: the explorer wheel (circle_of_fifths/resources/html/circle_of_fifths.html, the page of `walking the circle of fifths`) shows the pale grey outer ring, as the five progression pages and the Time board did after 1226 (the driver, 2026-12-22,
// "[5] add it"): the wheel is mounted with `outerRing: "grey"` (the wheel block's own option, 1149): twelve pale seats outside the middle ring that are only a picture (no label, no button, no tab stop, hidden from the screen reader, no pointer). Nothing else changes
// but the wheel's box (the viewBox grows by its 24 px margin: 348 wide) and the note's embed height (+48). The diminished page (circle_of_fifths_with_diminished.html) is built from the SAME template and must stay byte for byte what it was: its own outer ring is the
// diminished one. Written before the change (red first); the older tests that pin the explorer read it through the registry's undo of step 1234.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test } from 'node:test';

import { names, open } from './test-support/wheel-names-1179.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const CF = 'circle_of_fifths/resources/html/circle_of_fifths.html', DIM = 'circle_of_fifths/resources/html/circle_of_fifths_with_diminished.html';
const read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8');
const tabs = (d: any): number => [...d.querySelectorAll('[tabindex]')].filter((e: any) => +e.getAttribute('tabindex') >= 0).length;

test('1234.1 the explorer mounts its wheel with the grey outer ring: twelve seats, a picture only (hidden, no role, no tab stop, no name, no text), the viewBox grown by its margin, the box 348 wide', () => {
  const pg = open(read(CF)), d = pg.doc, w = d.getElementById('wheel'), grey = [...w.querySelectorAll('g.seg.aug.grey')];
  assert.equal(grey.length, 12); assert.equal(w.querySelectorAll('g.seg.aug').length, 12); assert.equal(w.getAttribute('viewBox'), '-24 -24 348 348'); assert.equal(w.parentNode.style.maxWidth, '348px');
  for (const g of grey) {
    assert.equal(g.getAttribute('aria-hidden'), 'true'); for (const a of ['role', 'tabindex', 'aria-label', 'aria-labelledby', 'title']) assert.equal(g.getAttribute(a), null, `a grey seat has no ${a}`);
    assert.equal(g.querySelectorAll('text').length, 0, 'no text on a grey seat');
  }
  assert.equal(pg.errors.length, 0, pg.errors.join('\n'));
});

test('1234.2 no new tab stop and no new name: the tab stops are the number they were, every seat is named as before (the grey seats are not in the accessibility tree), and a press on a seat still chooses its key', () => {
  const now = open(read(CF)), was = open(undoThrough(read(CF), '1234'));
  assert.equal(tabs(now.doc), tabs(was.doc), 'tab stops'); assert.ok(tabs(was.doc) >= 1);
  const rows = (pg: { doc: any }): string[] => names(pg.doc).filter((r: string) => !r.startsWith('aug:'));
  assert.equal(rows(now).length, 24); assert.deepEqual(rows(now), rows(was), 'the names are what they were');
  assert.equal(now.doc.querySelectorAll('#wheel g.seg.aug').length, 12); assert.equal(was.doc.querySelectorAll('#wheel g.seg.aug').length, 0, 'none before');
  assert.equal(names(now.doc).filter((r: string) => r.startsWith('aug:')).length, 12);
  for (const pg of [now, was]) { pg.doc.querySelector('#wheel g.seg.major[data-sector="1"]').dispatchEvent(new pg.win.MouseEvent('click', { bubbles: true })); assert.equal(pg.errors.length, 0, pg.errors.join('\n')); }
  assert.deepEqual(rows(now), rows(was), 'after a press on the G seat the names are what they were'); assert.equal(now.doc.getElementById('title').textContent, was.doc.getElementById('title').textContent, 'the same title');
});

test('1234.3 the page carries the grey ring\'s look in both themes and it takes no pointer (the pale fill and the dark fill; pointer-events none)', () => {
  const h = read(CF), dark = h.slice(h.lastIndexOf('prefers-color-scheme: dark'));
  assert.match(h, /\.seg\.aug path \{ fill: #F1ECF7; stroke: #CFC5DD; \}/); assert.match(h, /\.seg\.aug\.grey \{ pointer-events: none; cursor: default; \}/);
  assert.match(dark, /\.seg\.aug path \{ fill: #2D2638; stroke: #5B5070; \}/, 'dark');
});

test('1234.4 the diminished page, built from the same template, is untouched: no grey ring, its own box, none of the new lines, the same bytes (SHA-256 recorded from music-theory 8139d4a)', () => {
  const h = undoTo(read(DIM), '1234'), pg = open(h);   // 2026-12-23-1251: the page as 1234 left it
  assert.equal(pg.doc.querySelectorAll('#wheel g.seg.aug').length, 0); assert.equal(pg.doc.getElementById('wheel').getAttribute('viewBox'), '-32 -32 364 364', 'its own margin (the diminished ring), not the grey ring\'s -24');   // (first written as "0 0 300 300": a wrong guess of mine, found red on the first run after the change)
  assert.equal(crypto.createHash('sha256').update(h).digest('hex').slice(0, 16), '1cff2645fb7fe4b3'); assert.equal(Buffer.byteLength(h), 79543);
  assert.doesNotMatch(h, /outerRing: "grey"|\.seg\.aug\.grey|\.seg\.aug path \{ fill: #F1ECF7/); assert.equal(undoThrough(h, '1234'), h, 'the undo leaves the diminished page as it is');
});

test('1234.5 the one note that embeds the page carries its height plus the 48 px the wheel\'s box grew (measured in real Chrome, scripts/dev/measure-outer-ring-1234.mjs): 746 to 794', () => {
  const embeds = (note: string): Array<[string, number]> => [...read(note).matchAll(/```html-embed\n([^\n]+)\n(\d+)\n/g)].map((m) => [m[1], Number(m[2])] as [string, number]);
  const walking = embeds('chord_progressions/walking the circle of fifths.md').filter(([f]) => f === CF);
  assert.deepEqual(walking, [[CF, 778]]);   // 2026-12-24-1286a (deliberate): 794 to 778, the height 1286 measured with the playground's look
  const all: string[] = []; const walk = (dir: string): void => { for (const e of fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true })) { const rel = path.join(dir, e.name); if (e.isDirectory()) walk(rel); else if (e.name.endsWith('.md')) all.push(rel); } }; walk('.');
  const carriers = all.filter((n) => embeds(n).some(([f]) => f === CF)); assert.deepEqual(carriers, ['chord_progressions/walking the circle of fifths.md'], 'the only note that embeds the explorer page');
});

test('1234.6 the undo is exact: the explorer with 1234 taken back is, byte for byte, the page 1233 left (SHA-256 recorded from music-theory 8139d4a), 71,563 bytes', () => {
  const now = read(CF), back = undoThrough(now, '1234');
  assert.equal(crypto.createHash('sha256').update(back).digest('hex').slice(0, 16), '393bb16e61956755'); assert.equal(Buffer.byteLength(back), 71563); assert.notEqual(back, now, 'it really changed');
});
