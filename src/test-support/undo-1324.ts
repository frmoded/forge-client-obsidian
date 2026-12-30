// 2026-12-29-1324: the outer ring as a pale picture on the wheels of two exercises, neighbours and hear the distance (scripts/dev/templates/circle/exercise/{neighbours,hear-distance}); src/outer-ring-everywhere-1324.test.ts
// Older tests read the two pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1324 wrote, what stood there before], from the end of the page to its start. */
const PARTS: [string, string][] = [
  ['\n  .seg.aug path { fill: #2D2638; stroke: #5B5070; }   /* 2026-12-23-1234: the grey ring */', ''],
  ['; delete segs.aug;', ';'],
  ['outerRing: "grey", ', ''],
  ['  .seg.aug path { fill: #F1ECF7; stroke: #CFC5DD; }   /* 2026-12-29-1324: the outer ring (the augmented chords) is only a picture here, as in the explorer */\n  .seg.aug.grey { pointer-events: none; cursor: default; }\n', ''],
];
/** An exercise's page with 1324 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1324(html: string): string {
  if (!html.includes('/* 2026-12-29-1324: the outer ring')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1324: not found: ${now.slice(0, 60)}`); h = next; }
  return h;
}
