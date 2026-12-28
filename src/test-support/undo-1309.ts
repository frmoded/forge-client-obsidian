// 2026-12-28-1309: the wheel (circle_of_fifths.html) carries the ring of diminished chords too, and shows it when its line says `#ring=diminished` (src/circle-ring-1309.test.ts). Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1309 wrote, what stood there before]. */
const PARTS: [RegExp | string, string][] = [
  [/  \/\* 2026-12-10-1140: the diminished ring \(circle_of_fifths_[\s\S]*?events: none; \}\n  \.dimlink\.off \{ display: none; \}\n/, ""],
  ["<div id=\"dimwords\" class=\"sr\"></div>\n", ""],
  [/  \/\/ ==== circle dim core BEGIN \(2026-12-10-1140\) ==================================================[\s\S]*?=========================================================================================\n/, ""],
  ["    Object.assign(module.exports, { ciDimRoot: ciDimRoot, ciDimPc: ciDimPc, ciDimName: ciDimName, ciDimWords: ciDimWords, ciDimMidis: ciDimMidis, ciDimText: ciDimText, ciDimSpoken: ciDimSpoken, ciDimSeatWords: ciDimSeatWords });\n", ""],
  [/  \/\/ ==== circle dim ring BEGIN \(2026-12-10-1140\) ==================================================[\s\S]*?=========================================================================================\n/, ""],
  [/  \/\/ 1309: the ring from the embed line: circle_of_fifths\.ht[\s\S]*? is a picture: the page's seats are the two rings\n/, "  var segs = buildWheel($(\"wheel\"), { counts: true, labelOf: seatNames.labelOf, outerRing: \"grey\", onPick: function (ring, k) { choose(k, k === 6 && k === cur ? !curAlt : false); } }); delete segs.aug;   // 2026-12-23-1234: the grey ring is a picture: the page's seats are the two rings\n"],
  [/  \/\/ 2026-12-10-1140: the diminished ring \(this variant only[\s\S]*?idiToHz\(mm\), t0, NOTE_LEN \* 2, 0\.8, 1\); \}\); \}\n  \}\n/, ""],
  ["    paintDim();\n", ""],
  ["  .seg.dim path { fill: #3B2A2E; }   /*dim*/\n  .seg.dim.vii path { fill: #7C4753; stroke: var(--ink); }   /*dim*/\n", ""],
];
/** The wheel with 1309 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1309(html: string): string {
  if (!html.includes('// 1309: the ring from the embed line')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1309: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
