// 2026-12-31-1346: the Settings panel of the pages with settings (scripts/dev/dev-panel.mjs); src/dev-panel-1346.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const BEGIN = '<body>\n<script data-settings-panel>', END = '</script>\n';
/** The page with 1346 taken back, byte for byte (a page without the panel comes back as it is). */
export function undo1346(html: string): string { const a = html.indexOf(BEGIN); return a < 0 ? html : `${html.slice(0, a)}<body>\n${html.slice(html.indexOf(END, a) + END.length)}`; }
