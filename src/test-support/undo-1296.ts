// 2026-12-25-1296: the Chart tab of the interval widget fits a frame from 280 px (interval_widget.html; src/interval-chart-narrow-1296.test.ts). Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const BLOCK = /  \/\* A frame narrower than the table: [\s\S]*?\n  @media \(max-width: 299px\) \{ \.tab \{ padding: 6px; \} \}[^\n]*\n/;
/** The page with 1296 taken back, byte for byte (a page without it comes back as it is). */
export function undo1296(html: string): string { return html.replace(BLOCK, ''); }
