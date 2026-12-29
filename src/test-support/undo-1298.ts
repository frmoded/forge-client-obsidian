// 2026-12-25-1298: "Hear it on the wheel" on the two pages with a chord lane (src/on-the-wheel-1298.test.ts). Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
const PIECES: RegExp[] = [
  /  #onwheel \{[^\n]*\n/g,
  /  \/\/ 2026-12-25-1298: "Hear it on the wheel"[^\n]*\n  function wheelLink\([\s\S]*?\n  \}\n/g,
  /    wheelLink\(\$\([^\n]*\n/g,
];
/** The wheel page: with Play it fits the frame the link opens it in. */
const WHEEL = /\n    document\.querySelector\("\.wheelbox"\)\.style\.maxWidth = [^\n]*; \}          \/\/ 1298:[^\n]*/g;
/** The page with 1298 taken back, byte for byte (a page without the link comes back as it is; one with a part of it is refused). */
export function undo1298(html: string): string {
  if (html.includes('<template id="tab-key">')) return html;                          // 2026-12-28-1311: the Triad widget is younger than the link: it was never without it
  const sized = html.match(WHEEL) ?? []; if (sized.length) { if (sized.length !== 1) throw new Error('undo1298: the wheel\'s size once'); return html.replace(WHEEL, ' }'); }
  const found = PIECES.map((p) => (html.match(p) ?? []).length); if (found.every((n) => n === 0)) return html;
  if (found.some((n) => n !== 1)) throw new Error(`undo1298: each piece once, found ${found.join(', ')}`);
  return PIECES.reduce((h, p) => h.replace(p, ''), html);
}
