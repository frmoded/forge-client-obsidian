// 2026-12-28-1303a - CCQA's card 5: the interval widget in a frame under 280 px (an Obsidian pane of 280 px gives a widget 216), and the scrollbar of the circle's history.
// What the rules DO is measured in real Chrome (scripts/dev/measure-narrow-frames-1303a.mjs: every tab at eight widths, every box that scrolls on every page). Here: a frame of 280 px or more has the page of before, the six cells of a Chart row keep a place each, and the timeline is what its template makes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';

const ROOT = path.resolve(import.meta.dirname, '..'), page = (f: string): string => undoTo(fs.readFileSync(path.join(ROOT, 'assets/vaults/music-theory', f), 'utf8'), '1303a');
const INTERVAL = page('music_instruments/resources/html/interval_widget.html'), LINE = page('circle_of_fifths/resources/html/circle_history_timeline.html');

test('1303a: the interval widget changed by one block of rules for a frame under 280 px, and by nothing else', () => {
  const old = undoThrough(INTERVAL, '1303a'), block = /  \/\* A frame under 280 px[^\n]*\n  @media \(max-width: 279px\) \{\n([\s\S]*?)\n  \}\n/.exec(INTERVAL)!; assert.ok(block); assert.equal(INTERVAL.replace(block[0], ''), old);
  assert.ok(block.index > INTERVAL.indexOf('@media (max-width: 519px)'), 'it stands after the rules it goes on from'); assert.ok(block.index < INTERVAL.indexOf('</style>'));
  assert.doesNotMatch(block[1]!, /display: none|visibility|overflow/, 'nothing is hidden');
});

test('1303a: in a narrow row the keys and the song cue have lines of their own, and no two cells share a place', () => {
  const block = /@media \(max-width: 279px\) \{\n([\s\S]*?)\n  \}\n/.exec(INTERVAL)![1]!, area = new Map([...block.matchAll(/nth-child\((\d)\) \{ grid-area: (\d) \/ (\d) \/ (\d) \/ (\d); \}/g)].map((m) => [+m[1]!, m.slice(2).map(Number)]));
  area.set(2, [1, 2, 2, 3]); area.set(3, [1, 3, 2, 4]);          // the name and the symbol: the two places of the first line the others leave free
  assert.deepEqual([...area.keys()].sort(), [1, 2, 3, 4, 5, 6]); const taken = new Map<string, number>();
  for (const [cell, [r0, c0, r1, c1]] of area) for (let r = r0!; r < r1!; r++) for (let c = c0!; c < c1!; c++) { assert.ok(!taken.has(`${r} ${c}`), `cells ${cell} and ${taken.get(`${r} ${c}`)} share ${r} ${c}`); taken.set(`${r} ${c}`, cell); }
  assert.equal(taken.size, 12, 'three lines of four, every place filled');
});

test('1303a: the timeline shows its scrollbar: a height of its own, and no scrollbar-width, which would switch that off in Chrome', () => {
  const strip = /\n  #strip \{[^\n]*\n[^\n]*\n/.exec(LINE)![0]; assert.match(strip, /overflow-x: auto/); assert.match(strip, /#strip::-webkit-scrollbar \{ height: 8px; \}/); assert.match(strip, /#strip::-webkit-scrollbar-thumb \{ background: var\(--axis\)/); assert.doesNotMatch(LINE, /scrollbar-width/);
  assert.match(undoThrough(LINE, '1303a'), /scrollbar-width: thin; \}/);
});
