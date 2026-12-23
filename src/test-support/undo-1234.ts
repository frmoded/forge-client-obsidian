// 2026-12-23-1234: the circle explorer (circle_of_fifths.html, the page of `walking the circle of fifths`) mounts its wheel with the grey outer ring (src/outer-ring-grey-1234.test.ts): the mount option, the delete of the ring from the page's own seats, and the ring's
// look in both themes. Tests of earlier steps that pin this page byte for byte, or by what a screen reader says, pin the page as it was BEFORE 1234: they take this change back first (the registry, src/test-support/page-undo-registry.ts). That the undo is exact is pinned in
// outer-ring-grey-1234.test.ts: the SHA-256 of the page it undoes is the pre-1234 one. Each pair is [what 1234 wrote, what stood there before]; a page that does not contain a text (any other page) comes back as it is.
// Generated from the diff of music-theory 8139d4a against the 1234 build.
const PAIRS: [string, string][] = [
  ["  .seg.aug path { fill: #F1ECF7; stroke: #CFC5DD; }   /* 2026-12-23-1234: the grey third ring (the augmented chords) is only a picture (this page only: the diminished page has its own outer ring) */\n  .seg.aug.grey { pointer-events: none; cursor: default; }\n", ""],
  ["  var segs = buildWheel($(\"wheel\"), { counts: true, labelOf: seatNames.labelOf, outerRing: \"grey\", onPick: function (ring, k) { choose(k, k === 6 && k === cur ? !curAlt : false); } }); delete segs.aug;   // 2026-12-23-1234: the grey ring is a picture: the page's seats are the two rings\n", "  var segs = buildWheel($(\"wheel\"), { counts: true, labelOf: seatNames.labelOf, onPick: function (ring, k) { choose(k, k === 6 && k === cur ? !curAlt : false); } });\n"],
  ["  .seg.aug path { fill: #2D2638; stroke: #5B5070; }   /* 2026-12-23-1234: the grey ring */\n", ""],
]
/** The page with 1234 taken back (any other page comes back as it is). */
export function undo1234(html: string): string {
  let h = html;
  for (const [now, before] of PAIRS) h = h.includes(now) ? h.split(now).join(before) : h;
  return h;
}
