// 2026-12-13-1147 A: mechanism pins for the repairs of the measures that were false or crashed for weeks. The measures themselves need real Chrome (run under the guard); these pins keep the repairs from being undone by a tidy-up.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const DEV = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'dev');
const src = (f: string) => fs.readFileSync(path.join(DEV, f), 'utf8');

test('1147 A.1: the progression-wheel measure judges a mark by the seat rule, not by rounding its centre; its height verdict is about the chord row (`.fields`) wrapping, not one height', () => {
  const s = src('measure-progression-wheels-1130.mjs');
  assert.match(s, /import \{ markInOwnSeat \} from '\.\/mark-seat-core\.mjs'/);
  assert.equal((s.match(/markInOwnSeat\(m\)/g) ?? []).length >= 2, true, 'both the presets loop and the worst-state loop use it');
  assert.doesNotMatch(s, /m\.says !== m\.drawn\)\) placeOk = false/, 'the old rounding rule is not the placement verdict any more');
  assert.match(s, /frameFollowsItsContentOnlyTheChordRowMovesIt/);
  assert.doesNotMatch(s, /\$\{tag\}_oneHeightInEveryState/);
});

test('1147 A.1: the circle-gadgets measure moves off the key on screen before it seeds the key it wants (a new question never repeats the key shown)', () => {
  const s = src('measure-circle-gadgets.mjs');
  assert.match(s, /await seed\(5, false\); await g\.press\('#again'\); await seed\(2, false\); await g\.press\('#again'\);/);
  assert.match(s, /seededKeyIsTheOneOnScreen/);
  // 2026-12-14-1154 (deliberate): signature to key's flow had the same flaw (seed E-flat while E-flat was the random first question 1 time in 12: "realFlowNamesKeyAndRelativeMinor" false once, in the 1154 run); it moves off the key on screen first too
  assert.match(s, /await seed\(5, false\); await g\.press\('#again'\); await seed\(9, false\); await g\.press\('#again';?\);\n      await g\.press\('\.seg\.major\[data-sector="9"\]'\)/);
  assert.match(s, /FILLS_ITS_BLOCK = \['circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_augmented_ring', 'circle_history_timeline'\]/);   // 2026-12-14-1149 (deliberate): the augmented ring fills its block too
  assert.match(s, /offTheEdgesCentredAndFillsItsBlock/);
  assert.match(s, /_lookBox/);
});

test('1147 A.4: the ring-captions measure has a fixed seed (default 1147, `--seed random` to vary) and the recorded worst-state embed heights as verdicts', () => {
  const s = src('measure-ring-captions-1129.mjs');
  assert.match(s, /--seed/);
  assert.match(s, /seededRandom\(/);
  assert.match(s, /RECORDED_WORST = \{/);
  assert.match(s, /worstStateEmbedHeightIsTheRecorded/);
  // 2026-12-19-1215 (the 1211 finding): 1149 (the outer ring, the inner ring) and 1154 (the signature counts) made the wheel box 348 px (the viewBox: 300 + 2 x the 24 px pad) and the three embeds 48 px taller on purpose; the table moves with them.
  assert.match(s, /RECORDED_WORST = \{ outer_ring: \{ 360: 492, 500: 466, 700: 466 \}, inner_ring: \{ 360: 510, 500: 484, 700: 484 \}, signature_counts: \{ 360: 524, 500: 477, 700: 477 \} \}/);          // 2026-12-30-1338: 493 became 477 with 1286 (a staff 16 px lower)
  assert.doesNotMatch(s, /wheelKeepsItsOwn300px/, 'the old 300 px verdict is gone: it said the opposite of the design since 1149');
  assert.match(s, /wheelBoxIsTheViewBoxSize/); assert.match(s, /WHEEL_BOX = 348/);
});

test('1147 A.4 (CCQA note): the figures measure judges every ring exercise embed at first open (before first paint) and after a resize, with the embed-height core, and writes the heights the notes should declare', () => {
  const s = src('measure-figures-1132.mjs');
  assert.match(s, /import \{ stuckAtHint, firstOpenOk, resizeOk \} from '\.\/embed-height-core\.mjs'/);
  assert.match(s, /firstOpen_\$\{name\}_\$\{col\}_followsItsContentNeverStuckAtTheHint/);
  assert.match(s, /afterResize_\$\{name\}_to\$\{col\}_settlesWhereAFreshOpenDoes/);
  assert.match(s, /for \(const col of \[700, 500, 360\]\)/);
  assert.match(s, /embed-heights-1147\.json/);
  assert.match(s, /--heights-only/);
});
// 2026-12-14-1150 D: the test 'the captions measure says false for a figure with no caption rows' was removed with scripts/dev/measure-captions.mjs (retired; measure-figures-1132.mjs is its successor).
