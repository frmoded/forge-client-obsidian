// 2026-12-30-1333: the circle of fifths page (circle_of_fifths.html) is also the exercise "add the sharps and flats", asked for with #exercise=sharps_flats (scripts/dev/wheel-with-exercise.mjs); src/wheel-exercise-1333.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const PARTS: [RegExp | string, string][] = [
  [/  :where\(html:not\(\.counting\)\) (\.seg:focus path \{[^}]*\}).*\n/, '  $1\n'],
  [/  \/\* 1333: #exercise=sharps_flats, [^\n]*\n(?:[^\n]*:where\(\.counting\)[^\n]*\n)+/, ''],
  [/(?:  :where\(\.counting\) \.seg[^\n]*\n){4}(?=\}\n<\/style>)/, ''],
  [/  \/\/ 1333: circle_of_fifths\.html#exercise=sharps_flats is the exercise [^\n]*\n  var ASKS = [^\n]*\n  if \(COUNTS\) [^\n]*\n/, ''],
  [/  \/\/ ---- 1333: the exercise "add the sharps and flats", all of it[\s\S]*?\n  if \(COUNTS\) \{ render = [^\n]*\n/, ''],
  ['\n  menu();\n  function menu() {\n    if (!MENU) return;\n', '\n  if (MENU) {\n'],
  ['<option value="exercise=sharps_flats">Exercise: add the sharps and flats</option>', ''],
];
/** The wheel with 1333 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1333(html: string): string {
  if (!html.includes('// 1333: circle_of_fifths.html#exercise=sharps_flats')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, before); if (next === h) throw new Error(`undo-1333: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
