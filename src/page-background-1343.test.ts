// 2026-12-31-1343 - every widget page paints its own background. The four ring exercises of the circle page (circle_of_fifths.html#exercise=...) let what is behind the frame show at their edges: on a page that is not dark itself, a light band around a dark exercise.
// They were transparent so that a caption inside the page would sit outside the grey panel (1129); since 1132 the caption is outside the frame. How it looks: scripts/dev/measure-page-background-1343.mjs (real Chrome).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), WHEEL = 'circle_of_fifths/resources/html/circle_of_fifths.html', read = (f: string): string => fs.readFileSync(path.join(VAULT, f), 'utf8');
const PAGES = (fs.readdirSync(VAULT, { recursive: true }) as string[]).filter((f) => f.endsWith('.html'));
/** The backgrounds a page's styles give to html or body, whatever stands before or behind the name (`html:where(.counting)`, `:where(.counting) body`). */
function grounds(html: string): string[] {
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]!).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel]) => sel!.split(/,(?![^(]*\))/).some((s) => /(^|[\s>])(html|body)(:[^\s]*|\.[^\s]*)?$/.test(s.trim()))).flatMap(([, , rules]) => [...rules!.matchAll(/(?:^|;)\s*background(?:-color)?:\s*([^;]+)/g)].map((m) => m[1]!.trim()));
}
test('1343: every widget page of the vault paints its page, and no setting takes the paint away', () => {
  assert.ok(PAGES.length >= 20, `${PAGES.length} pages`);
  for (const f of PAGES) { const g = grounds(read(f)); assert.ok(g.length > 0, `${f}: a background`); assert.deepEqual(g.filter((c) => /transparent|none|rgba\(/.test(c)), [], f); }
  assert.deepEqual(grounds('<style>/* x */ html:where(.a), :where(.a) body { margin: 0; background: transparent; } .body { background: none; }</style>'), ['transparent'], 'CONTROL: the rule of before is seen, a class of that name is not');
});
test('1343: the circle page of before is one rule longer, and nothing else', () => {
  const now = undoTo(read(WHEEL), '1343').split('\n'), was = undoThrough(read(WHEEL), '1343').split('\n'); assert.deepEqual(was.filter((l) => !now.includes(l)), ['  html:where(.counting), :where(.counting) body { background: transparent; }']); assert.equal(was.length, now.length + 1);
});
test('1343: the G major score of `what a scale is` has the height its page needs in a frame with an edge; the other two keep theirs', () => {
  const note = read('scales/what a scale is (the major scale).md'), high = [...note.matchAll(/score_show\.html#locked&notes=(\w+),\S*\n(\d+)\n/g)].map((m) => [m[1], m[2]]); assert.deepEqual(high, [['C4', '106'], ['G4', '113'], ['F4', '106']]);
});
