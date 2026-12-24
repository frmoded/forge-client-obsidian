// 2026-12-24-1268: LOCKED in the score block (src/score-show-1268.test.ts): a page that says so has no key strip. The 19 older pages do not say so: their bytes moved, what they do did not. Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what stood there before, what 1268 wrote]. */
const PAIRS: [string, string][] = [
  ["", "  // LOCKED (goal c): a page that says `var LOCKED = true` above this block is a picture: it has no strip, so there is no key to tap. The staff, its names and its heads come from the same functions as in every other page.\n"],
  ["  var strip = $(\"strip\"); strip.setAttribute(\"viewBox\", \"0 0 \" + (wi * WW + 2 * PAD) + \" \" + (WH + 2 * PAD));\n", "  var strip = typeof LOCKED !== \"undefined\" && LOCKED ? null : $(\"strip\"); if (strip) strip.setAttribute(\"viewBox\", \"0 0 \" + (wi * WW + 2 * PAD) + \" \" + (WH + 2 * PAD));\n"],
  ["  whites.forEach(function (k) { makeKey(k, false); }); blacks.forEach(function (k) { makeKey(k, true); });\n", "  if (strip) { whites.forEach(function (k) { makeKey(k, false); }); blacks.forEach(function (k) { makeKey(k, true); }); }\n"],
];
/** The page with 1268 taken back, byte for byte (a page without the block comes back as it is). */
export function undo1268(html: string): string {
  if (!html.includes(PAIRS[0]![1])) return html;
  let h = html; for (const [before, now] of PAIRS) { if (h.split(now).length !== 2) throw new Error(`undo 1268: not found once: ${now.slice(0, 60)}`); h = h.replace(now, () => before); }
  return h;
}
