// 2026-12-30-1326: the Time board (circle_to_score.html) in a frame of 216 to 279 px: names inside their bars, buttons that hold their words (scripts/dev/templates/circle-to-score); src/narrow-board-1326.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1326 wrote, what stood there before], from the end of the page to its start. */
const PARTS: [string | RegExp, string][] = [
  [" long\" : \" mid\")", "lane long\" : \"lane\""],
  ["\"lane\" + (b.beats > 1 || c.symbol.length < 3 ? \"\" :", "b.beats === 1 &&"],
  [/ \*\/\n  @media \(max-width: 279px\) \{   \/\* 2[\s\S]*? -0\.6px; \} \}   \/\* a beat is 24 px at 216/, ""],
];
/** The page with 1326 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1326(html: string): string {
  if (!html.includes('/* 2026-12-30-1326: a frame of 216')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1326: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
