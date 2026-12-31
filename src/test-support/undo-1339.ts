// 2026-12-30-1339: the score editor (score_edit.html) stands at its left edge after a zoom in page view, and the later of two dots on one spot of the Time board's wheel (circle_to_score.html) goes to a free place of its seat; src/score-page-zoom-1339.test.ts, src/path-dots-1332.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
type Part = [RegExp | string, string];
const DOTS = /      \/\/ 1339: two neighbouring chords can put their dots on one spot[^\n]*\n      function hidden\(p, n\) [^\n]*\n      bars\.forEach\(function \(b, n\) \{ if \(!hidden\(pos\[n\], n\)\) return; [^\n]*\n/;
const EDIT: Part[] = [
  ['var e = eye(), at = sheet.scrollLeft, r, s; if (!e', 'var e = eye(), r, s; if (!e'],
  ['    if (sheet.scrollLeft !== at) { put = sheet.scrollLeft; hand = false; }\n', ''],
  [/  \/\/ 1339: where the box stands in page view [^\n]*\n  var put = 0, hand = false;\n  function ours\(\) [^\n]*\n  function rest\(\) [^\n]*\n  \/\/ Another zoom: [^\n]*\n/, '  // Another zoom: the cursor stays where it is on the screen, as far as the paper goes; with no cursor the middle of what is seen.\n'],
  ['var mine = ours(), e = eye(), was', 'var e = eye(), was'],
  ['    if (mine) { if (view.page) rest(); else put = sheet.scrollLeft; }\n', ''],
  ['function turnPage() { var mine = ours(); view.page = !view.page; draw(); if (mine && view.page) rest(); keep();', 'function turnPage() { view.page = !view.page; draw(); keep();'],
  [/  var across = window\.innerWidth; window\.addEventListener\("resize", [^\n]*\n/, ''],
];
/** The page with 1339 taken back, byte for byte (any other page, and a page without it, comes back as it is). */
export function undo1339(html: string): string {
  if (DOTS.test(html)) return html.replace(DOTS, ''); if (!html.includes('  // 1339: where the box stands in page view')) return html;
  let h = html; for (const [now, was] of EDIT) { const next = h.replace(now, () => was); if (next === h) throw new Error(`undo-1339: not found: ${String(now).slice(0, 60)}`); h = next; } return h;
}
