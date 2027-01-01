// 2026-12-13-1147 B: ONE table of the generated gadgets' SHA-256 (src/test-support/gadget-shas.json, moved by `node scripts/dev/update-gadget-shas.mjs`). Before this, four tests (1140, 1141, circle-of-fifths-gadget, 1146) each held
// the same constants and every step of the circle-family migration edited all four by hand (FEEDBACK 1146, risk 5). These tests say: the table lists exactly the generated gadgets, the bundle is what it pins (whole file and minus the
// header line), the updater names what moved, and NO test of src/ keeps a private copy of a pin (a guard that can fail: it is shown red on a synthetic copy).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { GENERATED_GADGETS, HEADERLESS_STAFF_PAGES, differences, tableFrom } from '../scripts/dev/update-gadget-shas.mjs';
import { GADGET_SHAS, gadgetSha } from './test-support/gadget-shas.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');

test('1147 B.1: the table lists exactly the generated gadgets of the circle family (11 circle, 3 triad, 5 progression and the one that took their place) and the 7 header-less staff pages, each with a whole-file and a minus-header pin', () => {
  assert.deepEqual(Object.keys(GADGET_SHAS).sort(), [...GENERATED_GADGETS].sort());
  assert.equal(Object.keys(GADGET_SHAS).length, 37);   // 2026-12-31-1356 (deliberate): + the one progression page, 36 to 37; 2026-12-24-1279 (deliberate): + the rhythm page (make-rhythm-show.mjs), 35 to 36; 2026-12-24-1278 (deliberate): + the chord explorer (make-chord-explorer.mjs), 34 to 35; 2026-12-24-1277 (deliberate): + the locked wheel (make-wheel-show.mjs), 33 to 34; 2026-12-24-1268 (deliberate): + the locked score (make-score-show.mjs), 32 to 33; 2026-12-23-1243 (deliberate): + the four triad and chord player pages (make-triad-player.mjs) = 32; 2026-12-23-1235 (deliberate): + scale_write_the_scale.html (the write-the-scale page) = 28; 2026-12-20-1221 (deliberate): + circle_to_score.html (the Time board, make-circle-to-score.mjs) = 27; 2026-12-14-1149 (deliberate): 18 + circle_exercise_augmented_ring = 19; 2026-12-19-1209 (deliberate): + the 7 staff pages that had no row (Scales player, 5 scale exercises, tune_shifter) = 26
  for (const [f, v] of Object.entries(GADGET_SHAS)) {
    assert.match(v.whole, /^[0-9a-f]{64}$/, f); assert.match(v.minusHeader, /^[0-9a-f]{64}$/, f);
    if (HEADERLESS_STAFF_PAGES.includes(f)) assert.equal(v.whole, v.minusHeader, `${f}: no generator header line, so the two pins are the same`);   // 1209
    else assert.notEqual(v.whole, v.minusHeader, `${f}: the header line is part of the whole file`);
  }
});

test('1147 B.2: the bundle (the files the plugin ships) is byte for byte what the table pins, whole file and minus the header line', () => {
  assert.deepEqual(differences(GADGET_SHAS, tableFrom(BUNDLE)), []);
});

test('1147 B.3: the updater names what moved: a changed pin, a gadget missing from the table, a row that is not a generated gadget', () => {
  const want = tableFrom(BUNDLE);
  const moved = structuredClone(want); const first = Object.keys(moved)[0];
  moved[first].minusHeader = '0'.repeat(64);
  assert.deepEqual(differences(moved, want), [`${first}: minusHeader ${'0'.repeat(12)} -> ${want[first].minusHeader.slice(0, 12)}`]);
  const missing = structuredClone(want); delete missing[first];
  assert.deepEqual(differences(missing, want), [`${first}: not in the table`]);
  const extra = structuredClone(want); extra['x/y.html'] = { whole: 'a', minusHeader: 'b' };
  assert.deepEqual(differences(extra, want), ['x/y.html: in the table, not a generated gadget']);
  assert.deepEqual(differences(want, want), []);
});

test('1147 B.4: the reader refuses a gadget that is not in the table (a skipped check would pass for ever) and takes a circle file by its bare name', () => {
  assert.throws(() => gadgetSha('circle_of_nothing.html'), /no entry for circle_of_fifths\/resources\/html\/circle_of_nothing\.html/);
  assert.equal(gadgetSha('circle_of_fifths.html'), GADGET_SHAS['circle_of_fifths/resources/html/circle_of_fifths.html']);
});

/** The pins of the table that a source text repeats as a literal (a private copy: the next step would have to move it by hand). */
export function privateCopies(source: string): string[] {
  const values = new Set(Object.values(GADGET_SHAS).flatMap((v) => [v.whole, v.minusHeader]));
  return [...source.matchAll(/[0-9a-f]{64}/g)].map((m) => m[0]).filter((h) => values.has(h));
}
function testFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? testFiles(path.join(dir, e.name)) : /\.test\.(ts|mjs)$/.test(e.name) ? [path.join(dir, e.name)] : []);
}

test('1147 B.5: no test keeps a private copy of a pin of the table (the guard is shown red on a synthetic copy)', () => {
  const some = Object.values(GADGET_SHAS)[3].minusHeader;
  assert.deepEqual(privateCopies(`const SHA = { 'a.html': '${some}' };`), [some], 'control: a copy IS found');
  assert.deepEqual(privateCopies("const SHA = { 'a.html': '" + 'f'.repeat(64) + "' };"), [], 'a hash of something else is not');
  const holders: string[] = [];
  for (const dir of [path.join(ROOT, 'src'), path.join(ROOT, 'scripts')]) for (const f of testFiles(dir)) {
    if (f === import.meta.filename) continue;
    const found = privateCopies(fs.readFileSync(f, 'utf8'));
    if (found.length) holders.push(`${path.relative(ROOT, f)}: ${found.length} copies`);
  }
  assert.deepEqual(holders, [], 'read the pin with gadgetSha() from src/test-support/gadget-shas.ts');
});
