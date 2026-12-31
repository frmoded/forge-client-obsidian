// 2026-12-31-1354: the wheel that "Hear it on the wheel" opens has a link back (chords_of_a_key.html, triad_page.html, wheel_show.html); src/way-back-1354.test.ts
// Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
const LINK = [/ *\/\/ 1354: the wheel opens in this page's frame[^\n]*\n *function wayBack\([^\n]*\n/, / *wayBack\([^\n]*\);\n/];
const WHEEL = [/  \.row \{ display: flex; [^\n]*#back \{[^\n]*\n/, /  \/\/ 1354: a page whose link opened the wheel[^\n]*\n  if \(settings\.play && [^\n]*\n[^\n]*\n/];
/** The page with 1354 taken back, byte for byte (any other page, and a page without it, comes back as it is). */
export function undo1354(html: string): string {
  const list = LINK[0]!.test(html) ? LINK : WHEEL[1]!.test(html) ? WHEEL : [];
  let h = html; for (const now of list) { if (h.split(now).length !== 2) throw new Error(`undo-1354: not found once: ${String(now).slice(0, 60)}`); h = h.replace(now, ''); } return h;
}
