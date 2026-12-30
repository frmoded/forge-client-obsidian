// 2026-12-30-1332: the marks of the path on the Time board's wheel (circle_to_score.html) stand clear of the names on seven seats of the inner ring; src/path-dots-1332.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const PARTS: [RegExp, string][] = [
  [/    \/\/ 1332: on seven seats of the inner ring [^\n]*\n    var MARK_AT = [^\n]*\n/, ''],
  [/own = seat\.ring === "minor" && MARK_AT\[seat\.sector\], shift = own \? own\[slot\]\[1\] : /, 'shift = '],
  [/wheelXY\(own \? own\[slot\]\[0\] : place\.r\[slot >> 1\], deg\)/, 'wheelXY(place.r[slot >> 1], deg)'],
];
/** The Time board with 1332 taken back, byte for byte (any other page comes back as it is). */
export function undo1332(html: string): string {
  if (!html.includes('// 1332: on seven seats of the inner ring')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, before); if (next === h) throw new Error(`undo-1332: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
