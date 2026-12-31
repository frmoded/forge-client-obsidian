// 2026-12-31-1343: the four exercises on the wheel (circle_of_fifths.html#exercise=...) keep the page's own background; src/page-background-1343.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const CLEAR = '  html:where(.counting), :where(.counting) body { background: transparent; }\n', PANEL = '  :where(.counting) .wrap { background: var(--paper); }\n';
/** The wheel with 1343 taken back, byte for byte (any other page, and a page without it, comes back as it is). */
export function undo1343(html: string): string { return html.includes(PANEL) && !html.includes(CLEAR) ? html.replace(PANEL, () => CLEAR + PANEL) : html; }
