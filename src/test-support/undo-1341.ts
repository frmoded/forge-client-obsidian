// 2026-12-31-1341: the score editor (score_edit.html): free view stands at its left edge after a zoom too, as page view does since 1339; src/score-free-zoom-1341.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const EDIT: [string, string][] = [
  ['  // 1339: where the box stands when no person scrolled it (1341: in free view too): at', '  // 1339: where the box stands in page view when no person scrolled it: at'],
  ['  // Another zoom: the box stands as above. Scrolled by a person, or while it plays:', '  // Another zoom: in page view the box stands as above. In free view, scrolled by a person, or while it plays:'],
  ['    if (mine) rest();\n', '    if (mine) { if (view.page) rest(); else put = sheet.scrollLeft; }\n'],
  ['draw(); if (mine) rest(); keep();', 'draw(); if (mine && view.page) rest(); keep();'],
  ['across = window.innerWidth; if (ours()) rest(); });', 'across = window.innerWidth; if (view.page && ours()) rest(); });'],
];
/** The page with 1341 taken back, byte for byte (any other page, and a page without it, comes back as it is). */
export function undo1341(html: string): string {
  if (!html.includes('(1341: in free view too)')) return html;
  let h = html; for (const [now, was] of EDIT) { if (h.split(now).length !== 2) throw new Error(`undo-1341: not found once: ${now.slice(0, 60)}`); h = h.replace(now, () => was); } return h;
}
