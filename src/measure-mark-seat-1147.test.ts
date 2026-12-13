// 2026-12-13-1147 A.1: the progression-wheel measure (1130) said "every mark drawn in the sector the page says" by rounding the angle of a mark's CENTRE to a seat, which assumed one mark per seat centre. Since 1142 marks that share a
// seat are fanned out 18 px apart along the ring, so on the narrow inner ring (radius ~68 units) the outer marks of a crowded seat sit at 15.3 degrees from the seat's centre line: just over the 15 degree wedge edge, and the check read
// them as the NEXT seat (48 false verdicts: every gadget, 6 widths, 2 themes, in the one worst state of 8 equal chords). A mark belongs to its seat when its DOT overlaps the seat's wedge and it is in the right ring.
// markInOwnSeat is the rule; it must still reject a mark that really is in another seat or ring (the control: the cases below).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { markInOwnSeat } from '../scripts/dev/mark-seat-core.mjs';

const deg = (a: number) => a;
test('1147 A.1: a mark on the centre line of its seat is in its seat, in either ring', () => {
  assert.equal(markInOwnSeat({ r: 120, ang: deg(180), ring: 'major', sector: 6, rrUnits: 7.5 }), true);
  assert.equal(markInOwnSeat({ r: 68, ang: deg(180), ring: 'minor', sector: 6, rrUnits: 7.5 }), true);
  assert.equal(markInOwnSeat({ r: 68, ang: deg(0), ring: 'minor', sector: 0, rrUnits: 7.5 }), true, 'the wrap at 0 / 360');
  assert.equal(markInOwnSeat({ r: 68, ang: deg(359), ring: 'minor', sector: 0, rrUnits: 7.5 }), true, 'one degree before 0');
});

test('1147 A.1: the fanned-out marks of a crowded inner seat (18 units along the ring: 15.3 degrees off at radius 68, which the old rounding read as the next seat) are still in their own seat', () => {
  const off = (Math.atan2(18, 68) * 180) / Math.PI;           // 14.8 degrees; with the row offsets the measure saw 15.3
  assert.equal(markInOwnSeat({ r: 69, ang: 180 + off + 0.5, ring: 'minor', sector: 6, rrUnits: 7.5 }), true);
  assert.equal(markInOwnSeat({ r: 69, ang: 180 - off - 0.5, ring: 'minor', sector: 6, rrUnits: 7.5 }), true);
});

test('1147 A.1 (the control: it can still FAIL): a mark whose dot is in the next seat, a seat further away, or the other ring is NOT in its seat', () => {
  assert.equal(markInOwnSeat({ r: 68, ang: 210, ring: 'minor', sector: 6, rrUnits: 7.5 }), false, 'a whole seat (30 degrees) along');
  assert.equal(markInOwnSeat({ r: 68, ang: 150, ring: 'minor', sector: 6, rrUnits: 7.5 }), false);
  assert.equal(markInOwnSeat({ r: 120, ang: 240, ring: 'major', sector: 6, rrUnits: 7.5 }), false, 'two seats along');
  assert.equal(markInOwnSeat({ r: 68, ang: 180, ring: 'major', sector: 6, rrUnits: 7.5 }), false, 'the inner ring where the page says the outer');
  assert.equal(markInOwnSeat({ r: 120, ang: 180, ring: 'minor', sector: 6, rrUnits: 7.5 }), false, 'the outer ring where the page says the inner');
  assert.equal(markInOwnSeat({ r: 68, ang: 180 + 15 + 7.5 / 68 * 57.3 + 1, ring: 'minor', sector: 6, rrUnits: 7.5 }), false, 'a dot that no longer touches the wedge');
});
