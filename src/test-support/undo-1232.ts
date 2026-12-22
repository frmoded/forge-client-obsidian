// 2026-12-22-1232: the triads-of-a-key page's own staff top (TK_STAFF_TOP = 15: one step above the highest head, so B major's and B-flat major's seventh triad is not cut). A test of an earlier step that pins triad_build_the_triads_of_a_key.html byte for byte takes this first (the registry,
// src/test-support/page-undo-registry.ts). The pairs are [what 1232 wrote, what stood there before].
const PAIRS: [string, string][] = [
  [`  // 2026-12-22-1232: the staff's top position (the block's ST.top is 14: E6, the page's own limit). The seventh triad's top head in B and B-flat major sits AT position 14, its center 2.2 px below the svg's top edge and its top 1.7 px outside it (the svg hides overflow). The page's staff is one step taller (see the page part).
  var TK_STAFF_TOP = 15;
`, ''],
  [`TK_STAFF_TOP: TK_STAFF_TOP, `, ''],
  [`  ST.top = TK_STAFF_TOP; ST.height = (ST.top - ST.bottom + 1) * ST.half; staff.setAttribute("viewBox", "0 0 " + ST.width + " " + ST.height);      // 2026-12-22-1232: this page's staff only: the block's own ST.top is not touched
`, ''],
];
/** The page with 1232 taken back (any other page comes back as it is). */
export function undo1232(html: string): string {
  let h = html;
  for (const [now, before] of PAIRS) h = h.includes(now) ? h.split(now).join(before) : h;
  return h;
}
