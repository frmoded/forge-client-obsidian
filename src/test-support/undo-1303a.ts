// 2026-12-28-1303a: the interval widget in a frame under 280 px (interval_widget.html) and the scrollbar of the circle's history (circle_history_timeline.html); src/narrow-frames-1303a.test.ts. Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
const NARROW = /  \/\* A frame under 280 px \(1303a: [\s\S]*?\n  \}\n/, BAR = /  #strip::-webkit-scrollbar [^\n]*1303a:[^\n]*\n/;
/** The page with 1303a taken back, byte for byte (a page without it comes back as it is). */
export function undo1303a(html: string): string { return BAR.test(html) ? html.replace(BAR, '').replace('scroll-snap-type: x mandatory; }\n', 'scroll-snap-type: x mandatory; scrollbar-width: thin; }\n') : html.replace(NARROW, ''); }
