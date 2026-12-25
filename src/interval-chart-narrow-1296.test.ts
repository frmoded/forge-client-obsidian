// 2026-12-25-1296: the Chart tab of the interval widget was 505 px wide at least, so in a narrower frame its Play buttons were out of sight to the right. Under 520 px each row is two lines now. The change is one block of style rules inside two frame-width conditions:
// a frame of 520 px or more, the script and the text of the page are byte for byte what they were. (What the rules do in a frame is measured in real Chrome: the FEEDBACK of 1296.)
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { undoTo } from './test-support/page-undo-registry.ts';
import { undo1296 } from './test-support/undo-1296.ts';

const PAGE = undoTo(fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory/music_instruments/resources/html/interval_widget.html'), 'utf8'), '1296');          // the page as 1296 left it
const BEFORE = 'e91619f32cf8da3c08140bbc175fa94eed2fdba2b4e2e42de235d02756438b47';
const sha = (t: string): string => crypto.createHash('sha256').update(t).digest('hex');

test('1296: taking the block back gives the page of before, byte for byte; the block is style rules under a frame-width condition and nothing else', () => {
  const old = undo1296(PAGE); assert.notEqual(old, PAGE); assert.equal(sha(old), BEFORE); assert.equal(undo1296(old), old);
  let at = 0; while (PAGE[at] === old[at]) at++; const start = PAGE.lastIndexOf('\n', at) + 1, block = PAGE.slice(start, start + PAGE.length - old.length);
  assert.equal(PAGE.slice(0, start) + PAGE.slice(start + block.length), old, 'one piece'); assert.ok(start < PAGE.indexOf('</style>'));
  let rest = block.replace(/\/\*[\s\S]*?\*\//g, '').trim(); const widths: number[] = [];
  while (rest) { const m = /^@media \(max-width: (\d+)px\) \{/.exec(rest); assert.ok(m, `not under a width condition: ${rest.slice(0, 60)}`); let depth = 0, i = 0; for (; i < rest.length; i++) { if (rest[i] === '{') depth++; if (rest[i] === '}' && --depth === 0) break; } widths.push(+m[1]); rest = rest.slice(i + 1).trim(); }
  assert.deepEqual(widths, [519, 299]);
});

test('1296: every row still has its six cells in the order the narrow rows place: count, name, symbol, keys, Play, song cue', () => {
  const head = [.../<table class="chart"[\s\S]*?<\/thead>/.exec(PAGE)![0].matchAll(/<th\b[^>]*>([^<]*)</g)].map((m) => m[1]); assert.deepEqual(head, ['Half steps', 'Interval', 'Symbol', 'From C', 'Play', 'Song cue']);
  const rules = /@media \(max-width: 519px\) \{[\s\S]*?\n  \}/.exec(PAGE)![0]; assert.match(rules, /nth-child\(5\) \{ grid-area: 1 \/ 5 \/ 3 \/ 6; \}/); assert.match(rules, /nth-child\(6\) \{ grid-area: 2 \/ 2 \/ 3 \/ 5;/); assert.doesNotMatch(rules, /display: none|visibility|overflow/, 'nothing is hidden');
});
