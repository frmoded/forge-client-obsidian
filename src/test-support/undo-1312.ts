// 2026-12-28-1312: the Play button of the locked score stands over the staff (score_show.html), and the tuning menu of the interval widget has room for its name (interval_widget.html) and stays inside a narrow frame in the tuning keyboard (tuning_keyboard.html) and in a locked instrument (instruments.html), and the Random button inside it in the page with chosen scales (scale_build_chosen.html); src/play-button-1312.test.ts. Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1312 wrote, what stood there before], page by page. */
const PAGES: [RegExp | string, string][][] = [
  [['button { display: block; margin: 0 0 6px;', 'button { display: block; margin: 6px auto 0;'], [/\$\("wrap"\)\.insertBefore\(b, staff\); \} {10}\/\/ 1312:[^\n]*/, '$("wrap").appendChild(b); }']],
  [[/  \/\* 1312: beside the tabs[^\n]*\n[^\n]*\n/, ''], ['  @media (max-width: 279px) {\n', '  @media (max-width: 279px) {\n    .top { flex-wrap: wrap; } .top select { flex-basis: 100px; }\n']],
  [[/  @media \(max-width: 279px\) \{ select \{ max-width: 100%; \} \} {10}\/\* 1312:[^\n]*\n/, '']],
  [[/  @media \(max-width: 279px\) \{ \.locked select \{ max-width: 100%; \} \} {10}\/\* 1312:[^\n]*\n/, '']],
  [[/  @media \(max-width: 279px\) \{ #choose label \{ display: none; \} \} {10}\/\* 1312:[^\n]*\n/, '']],
];
/** The page with 1312 taken back, byte for byte (a page without it comes back as it is; one with a part of it is refused). */
export function undo1312(html: string): string {
  const parts = PAGES.find(([[first]]) => (typeof first === 'string' ? html.includes(first!) : first!.test(html))); if (!parts || !/1312:/.test(html)) return html;
  return parts.reduce((h, [now, before]) => { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1312: not found: ${String(now).slice(0, 60)}`); return next; }, html);
}
