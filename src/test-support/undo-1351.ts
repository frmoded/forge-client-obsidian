// 2026-12-31-1351: the score editor (score_edit.html) keeps its place through a drawing in free view; the list "Use case" of the circle of fifths (circle_of_fifths.html#menu) is never wider than its frame; src/score-hand-scroll-1351.test.ts
// Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
const EDIT: [string, string][] = [
  ['  // 1351: the box keeps its place. The zoom comes off the paper to measure the staff; then there is nothing to scroll, and the browser puts the box to 0.\n', ''],
  ['var paper = $("paper"), left = sheet.scrollLeft; paper', 'var paper = $("paper"); paper'],
  [' if (left > 0) sheet.scrollLeft = left;\n', '\n'],
], WHEEL: [string, string][] = [['<select id="use" style="max-width: 100%">', '<select id="use">']];
/** The page with 1351 taken back, byte for byte (any other page, and a page without it, comes back as it is). */
export function undo1351(html: string): string {
  const list = html.includes('  // 1351: the box keeps its place') ? EDIT : html.includes(WHEEL[0]![0]) ? WHEEL : [];
  let h = html; for (const [now, was] of list) { if (h.split(now).length !== 2) throw new Error(`undo-1351: not found once: ${now.slice(0, 60)}`); h = h.replace(now, () => was); } return h;
}
