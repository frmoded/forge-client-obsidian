// 2026-12-30-1327: a bar of the Time board (circle_to_score.html) moves by buttons and by dragging; src/move-selected-chord-1327.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1327 wrote, what stood there before], from the end of the page to its start. */
const PARTS: [string | RegExp, string][] = [
  [/\n    \/\/ ---- moving a bar \(2026-12-30-13[\s\S]*?The bar stays where it was\."\); \}, true\);/, ""],
  ["moved(csMove(bars, i, d), i, sel === i", "var m = csMove(bars, i, d); if (m.index === i) return; focusIdx = m.index; commit(m.bars, sel === i ? m.index : -1, \"Bar moved to place \" + (m.index + 1) + \".\""],
  ["; earlierBtn.disabled = sel < 1; laterBtn.disabled = sel < 0 || sel >= bars.length - 1", ""],
  [", e); });\n          cell.addEventListener(\"pointerdown\", function (e) { hold(i, cell", ""],
  ["if (heldClick) { heldClick = false; return; } ", ""],
  [" letGo();", ""],
  ["\"), earlierBtn = $(\"cs-earlier\"), laterBtn = $(\"cs-later", ""],
  ["move it, change its length or remove it, or touch another seat to put the chord there. You can also drag a bar (Esc cancels)", "replace it with the next seat you touch, to change its length, or to remove it"],
  ["</button><button type=\"button\" id=\"cs-earlier\" disabled>Move earlier</button><button type=\"button\" id=\"cs-later\" disabled>Move later", ""],
  ["d edit", "d"],
  ["held = null, heldClick = false, ", ""],
  [", csMoveTo: csMoveTo, csDropAt: csDropAt", ""],
  [/2026-12-30-1327: the bar at `i` taken ou[\s\S]*?op: b\.top, bottom: b\.bottom \};\n  \}\n  \/\/ /, ""],
  [/; \}\n  \/\* 2026-12-30-1327: a bar can be d[\s\S]*?\n  \.edit \{ flex-wrap: wrap; gap: 4px 6px/, ""],
];
/** The page with 1327 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1327(html: string): string {
  if (!html.includes('/* 2026-12-30-1327: a bar can be dragged')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1327: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
