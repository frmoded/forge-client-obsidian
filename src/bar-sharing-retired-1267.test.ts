// 2026-12-24-1267 (driver, standing answers 47 and 48): combining a drum bar with the chords is a prompt in the playground, not a widget of music-theory. What 1258 gave the Time board ("Use a bar", "Copy as bar", swing and levels, which only a loaded bar had) is gone, whole:
// the page is, byte for byte, the one of music-theory 0.11.244 with the score block's lane of 1263. Its own drum bar (1250), its line, its sound and "Copy as note" are the ones their own tests ask for. The command "Copy bar for the board" is asked for in src/bar-clipboard-1258.test.ts.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { undoThrough } from './test-support/page-undo-registry.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), PAGE = path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html'), BUILT = buildCircleToScore(VAULT);

test('1267.1 the Time board without 1263\'s lane is the page music-theory 0.11.244 shipped, byte for byte; the bundled page is the built one', () => {
  const was = undoThrough(BUILT, '1263'); assert.notEqual(was, BUILT); assert.deepEqual([Buffer.byteLength(was), crypto.createHash('sha256').update(was).digest('hex').slice(0, 16)], [130599, '285614d662042d25']);
  assert.equal(fs.readFileSync(PAGE, 'utf8'), BUILT);
});

test('1267.2 no page and no note of the vault offers a bar in or out, and the frame is as high as before 1258', () => {
  const files = fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(html|md)$/.test(f)); assert.ok(files.length > 60, String(files.length));
  for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(VAULT, f), 'utf8'), /Use a bar|Copy as bar|cs-bar(copy|box|-)|csReadBar|csBarJson|csDrumGain/, f);
  assert.match(fs.readFileSync(path.join(VAULT, 'chord_progressions/drawing a progression on the wheel.md'), 'utf8'), /circle_to_score\.html\n1947\n/);          // 2026-12-30-1330 (deliberate): the wizard's height of task 485
});
