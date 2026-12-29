// 2026-12-22-1232 (CCQA finding F1 of the step 3 check): on `triad_build_the_triads_of_a_key` the seventh triad's top head in B major and B-flat major sits at staff position 14 (E6), the block's ST.top, so its center is 2.2 px below the svg's top edge and its top 1.7 px is outside the svg (the svg
// hides overflow): the head is cut. 40 presses were measured by CCQA, only those two keys. The fix is on THIS page only (the block `score-view.js` is not touched: 13 pages keep their bytes): the page's staff is one step taller, ST.top = TK_STAFF_TOP = 15. This file pins the number from the page's own pure core:
// the top position the page needs for every one of its 13 keys is computed here INDEPENDENTLY of the block (the staff position of a note spelled { l, a } at a MIDI pitch is ((floor((midi - a) / 12) - 1) * 7) + l - 30, E4 = 0) and the page's TK_STAFF_TOP must leave one step above the highest head and be no taller than that (the smallest change).
// The real-Chrome verdict (no mark of the staff outside the svg, every key, 360 and 700 px, light and dark) is scripts/dev/measure-triad-clip-1232.mjs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';   // 2026-12-23-1251: the older pages come from the registry
import { TRIAD_FILES, buildTriadGadget } from '../scripts/dev/make-triad-gadgets.mjs';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const FILE = 'triads/resources/html/triad_build_the_triads_of_a_key.html';
const html = (): string => buildTriadGadget(BUNDLE, TRIAD_FILES.find((x: { file: string }) => x.file === FILE));      // the page as the generator writes it from the template today
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const core = (): any => pureOf(scriptOf(html()));
const plain = (x: unknown): any => JSON.parse(JSON.stringify(x));
const posOf = (midi: number, n: { l: number; a: number }): number => (Math.floor((midi - n.a) / 12) - 1) * 7 + n.l - 30;
const BOTTOM = -5;

/** The highest and the lowest head position of every key the page asks, with the key's name. */
function reach(): { key: string; high: number; low: number }[] {
  const c = core();
  return (plain(c.tkKeys()) as { sector: number; alt: boolean }[]).map((k) => {
    const triads = plain(c.tkTriads(k)) as { notes: { l: number; a: number }[]; midis: number[] }[];
    const all = triads.flatMap((t) => t.notes.map((n, i) => posOf(t.midis[i], n)));
    return { key: `${plain(c.ciKeyTitle(k.sector, k.alt))}`, high: Math.max(...all), low: Math.min(...all) };
  });
}

test('1232.1 the page asks 13 keys, and its seventh triad in B major and B-flat major reaches staff position 14 (the cases CCQA measured), no other key higher than 13', () => {
  const r = reach(); assert.equal(r.length, 13);
  const high = r.filter((x) => x.high >= 14).map((x) => x.key).sort();
  assert.equal(high.length, 2, `keys with a head at position 14 or more: ${JSON.stringify(r.filter((x) => x.high >= 14))}`);
  assert.deepEqual(high, ['B major', 'B♭ major'].sort(), 'exactly B major and B-flat major');
  assert.equal(Math.max(...r.map((x) => x.high)), 14);
});

test('1232.2 THE FIX: TK_STAFF_TOP leaves one step above the highest head of every key (a head is 3.9 units high against a step of 4.4: the center must be at least half a step inside, so top >= highest + 1)', () => {
  const top = core().TK_STAFF_TOP, r = reach();
  for (const x of r) assert.ok(top >= x.high + 1, `${x.key}: its highest head is at position ${x.high}, the staff's top is ${top}: the head's upper edge is ${(top - x.high + 0.5) * 4.4 - 3.9 < 0 ? 'outside' : 'inside'} the svg`);
});

test('1232.3 THE SMALLEST CHANGE: TK_STAFF_TOP is exactly the highest head plus one (15), not taller, and the lowest head stays above the block\'s bottom (the bottom is not touched)', () => {
  const top = core().TK_STAFF_TOP, r = reach();
  assert.equal(top, Math.max(...r.map((x) => x.high)) + 1);
  for (const x of r) assert.ok(x.low >= BOTTOM + 1, `${x.key}: lowest head ${x.low}`);
});

test('1232.4 the page part applies it to THIS page\'s staff only: ST.top and ST.height are set from TK_STAFF_TOP and the viewBox with them; the block score-view.js still says ST.top 14', () => {
  const h = html();
  assert.match(h, /ST\.top = TK_STAFF_TOP; ST\.height = \(ST\.top - ST\.bottom \+ 1\) \* ST\.half; staff\.setAttribute\("viewBox", "0 0 " \+ ST\.width \+ " " \+ ST\.height\);/);
  assert.match(h, /var ST = \{ half: STYLE\.half, top: 14, bottom: -5,/, 'the block\'s own constants are unchanged');
});

test('1232.5 NOTHING ELSE MOVED: with 1232 taken back (undo-1232) the bundle\'s page is the page as music-theory 0.11.225 shipped it, byte for byte (58,302 B, SHA-256 8a9a4279ab749c51); today\'s page is exactly what the template builds', () => {
  const now = fs.readFileSync(pagePath(path.join(BUNDLE, FILE)), 'utf8');
  assert.equal(now, html(), 'the bundle copy is what the generator writes');
  const before = undoThrough(now, '1232'), left = undoTo(now, '1232');
  assert.equal(Buffer.byteLength(before), 58302);
  assert.equal(createHash('sha256').update(before).digest('hex'), '8a9a4279ab749c51a79810492556aef578e88764d1300868dab28cab4d17dd9d');
  assert.ok(Buffer.byteLength(left) > 58302 && Buffer.byteLength(left) < 58302 + 900, 'a few lines longer, no more');
});
