// 2026-12-13-1147 A.4 (CCQA note, f0b704a): in Live Preview at 700 px the outer ring exercise once stayed at the note's height HINT (506 px) instead of the 398 its content measures. The figures measure read the frame after 900 ms and
// after a settle, so a frame that was STUCK at its hint, or that did not re-follow its content after the column changed, was not a case it could see. embed-height-core is the rule the measure now judges those two cases by (pure: numbers
// in, booleans out). The controls are the point: a series that stays at the hint, and a resize that leaves the old height, must be FALSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { stuckAtHint, firstOpenOk, resizeOk } from '../scripts/dev/embed-height-core.mjs';

const hint = 506, settled = 398;
const follows = [{ t: 0, h: 506 }, { t: 100, h: 506 }, { t: 400, h: 398 }, { t: 1500, h: 398 }, { t: 3000, h: 398 }];
const stuck = [{ t: 0, h: 506 }, { t: 100, h: 506 }, { t: 400, h: 506 }, { t: 1500, h: 506 }, { t: 3000, h: 506 }];

test('1147 A.4: a frame that starts at its hint and follows its content is fine; one that stays at the hint is stuck', () => {
  assert.equal(stuckAtHint(follows, hint, settled), false);
  assert.equal(stuckAtHint(stuck, hint, settled), true, 'the CCQA case: still at 506 when the content is 398');
  assert.equal(firstOpenOk(follows, hint, settled), true);
  assert.equal(firstOpenOk(stuck, hint, settled), false);
});

test('1147 A.4: when the hint equals the content, staying at the hint is right (not stuck)', () => {
  const same = [{ t: 0, h: 398 }, { t: 1500, h: 398 }];
  assert.equal(stuckAtHint(same, 398, 398), false);
  assert.equal(firstOpenOk(same, 398, 398), true);
});

test('1147 A.4: a series that ends somewhere that is neither the hint nor the settled height is not ok either', () => {
  assert.equal(firstOpenOk([{ t: 0, h: 506 }, { t: 1500, h: 440 }], hint, settled), false);
  assert.equal(firstOpenOk([], hint, settled), false, 'no readings is never ok');
});

test('1147 A.4: after a resize the frame must settle where a fresh open at that column settles', () => {
  assert.equal(resizeOk(398, 398), true);
  assert.equal(resizeOk(398.4, 398), true, 'within 1 px');
  assert.equal(resizeOk(506, 398), false, 'the old, taller height kept after the column got narrower and wider again');
  assert.equal(resizeOk(null, 398), false);
});
