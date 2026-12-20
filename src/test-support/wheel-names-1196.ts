// 2026-12-20-1219: tests no longer chain this helper: they ask the undo registry (src/test-support/page-undo-registry.ts: undoAll / undoTo / undoThrough). A new step adds one line there.
// 2026-12-18-1196: the neighbours and the hear-the-distance exercises print the sharps / flats counts in every middle-ring seat and end each major seat's name with the count words (src/exercise-counts-1196.test.ts). The older tests that pin those two pages
// byte for byte, or by a transcript of what a screen reader says, pin the page as it was BEFORE 1196: they take this change back first, so what they pin is unchanged and the new counts are pinned by 1196's own tests. The pieces the change added:
const COUNT_WORDS = '(segs.major[k].querySelector("text.count") ? ", " + (k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false)) : "")';
const NEIGHBOURS_ON = 'labelOf: seatNames.labelOf, counts: true, onPick: function (ring, k) { var r = n3Tap(';
const NEIGHBOURS_OFF = 'labelOf: seatNames.labelOf, counts: false, onPick: function (ring, k) { var r = n3Tap(';
const HEAR_ON = 'labelOf: seatNames.labelOf, counts: true, onPick: function (ring, k) { state = rgCopy(state, { picks: hdPick(';
const HEAR_OFF = 'labelOf: seatNames.labelOf, counts: false, onPick: function (ring, k) { state = rgCopy(state, { picks: hdPick(';
const NEIGHBOURS_SAY = 'ciKeyTitle(k, false)) + ' + COUNT_WORDS + ' :';
const NEIGHBOURS_SAY_OLD = 'ciKeyTitle(k, false)) :';
const HEAR_SAY = ' + (role ? ", " + role : "") + (r === "major" ? ' + COUNT_WORDS + ' : ""));';
const HEAR_SAY_OLD = ' + (role ? ", " + role : ""));';
const CSS_N = '\n  .seg.lit text.count { fill: var(--ink); }   /* 2026-12-18-1196: the count on the marked seat: muted ink on the dark highlight was 2.95 to 1 */';
const CSS_H = '\n  .seg.lit text.count, .seg.sounding text.count { fill: var(--ink); }   /* 2026-12-18-1196: the count on a marked or sounding seat: muted ink on the dark highlight was 2.95 to 1, on the sounding green 2.8 to 1 */';
/** The page with 1196 taken back (any other page comes back as it is). */
export function undo1196(html: string): string {
  let h = html;
  for (const [a, b] of [[NEIGHBOURS_ON, NEIGHBOURS_OFF], [NEIGHBOURS_SAY, NEIGHBOURS_SAY_OLD], [HEAR_ON, HEAR_OFF], [HEAR_SAY, HEAR_SAY_OLD], [CSS_N, ''], [CSS_H, '']]) h = h.includes(a) ? h.replace(a, b) : h;
  return h;
}
