// 2026-12-13-1147 A.1: the rule the progression-wheel measure (1130) uses for "this mark is drawn in the seat the page says". Pure (numbers in, boolean out), tested in src/measure-mark-seat-1147.test.ts.
// A seat is a 30 degree wedge of one ring (outer = major, inner = minor; the ring is told by the radius, > 100 units outer). A mark belongs to its seat when it is in the right ring AND its dot overlaps the wedge: the angle of its centre
// from the seat's centre line, less the angle the dot itself covers (asin(dot radius / radius)), is at most 15 degrees. The old rule rounded the centre's angle to a seat, which read the outer marks of a crowded inner seat (fanned out 18 units
// apart since 1142, 15.3 degrees off at radius 68) as the NEXT seat. A mark a seat or more away (>= 30 degrees) still fails by a wide margin.
/** @param {{ r: number, ang: number, ring: string, sector: number, rrUnits: number }} m  r: radius of the dot centre in wheel units; ang: its angle in degrees clockwise from the top; ring: 'major' | 'minor'; sector 0..11; rrUnits: the dot's radius in wheel units. */
export function markInOwnSeat(m) {
  const ringOk = (m.r > 100) === (m.ring === 'major');
  const centreOff = Math.abs((((m.ang - m.sector * 30) % 360) + 540) % 360 - 180);
  const edge = m.r > 0 ? (Math.asin(Math.min(1, m.rrUnits / m.r)) * 180) / Math.PI : 180;
  return ringOk && centreOff - edge <= 15;
}
