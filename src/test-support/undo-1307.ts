// 2026-12-28-1307: the locked score (score_show.html) reads and draws chord names over the staff; its reader and its engraver are the score editor's own (scripts/dev/templates/score-engrave.js, src/score-edit-1307.test.ts).
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts). The score editor (score_edit.html) has no older reader: its tests of 1300 moved with it.
/** [what 1307 wrote, what stood there before]. */
const PARTS: [RegExp | string, string][] = [
  [/  return entries\.map\(function [\s\S]*?tom: row\.bottom \}; \}\);\n  /, ''],
  [/over = hi \+ 1\.6; row\.bars\.forE[\s\S]*?\) \/ u; row\.bottom = top \*/, 'y = top * u + (hi + 1.4 - 8) * ST.half; g.setAttribute("transform", "translate(0 " + y.toFixed(2) + ")"); top = (y + (9.4 - lo) * ST.half) /'],
  ['o.to = x; ', ''],
  [' b.start = x;\n        b.list.forEach(function (o, i) { o.x = o.from', '\n        b.list.forEach(function (o, i) { o.x'],
  [/var b = \{ list: list, beams: b[\s\S]*?= b\.least\[i\]; \} return x;/, 'return { list: list, beams: beams, least: list.map(function (o, i) { var next = list[i + 1]; return Math.max(SG_AFTER[o.e.len] || 6, o.right + 0.35 + (next ? next.left : 0.5)); }) };\n    });\n '],
  [/  \/\/ It gives back where each [\s\S]*? bottom \(of its line\) \}\.\n/, ''],
  [/ \+ \(s\.names\.length \? " Chords:[\s\S]*?\}\)\.join\(", "\) \+ "\." : ""\)/, ''],
  ['NoChord(t) { return "there is no chord \\"" + t + "\\" here: write a letter with # or b, then nothing, m, dim or aug."; }\n  function sr', ''],
  [', names: names', ''],
  [/var names = \[\], from = 0;\n    [\s\S]*?rn \{ error: error \};\n    /, ''],
  [' && !Array.isArray(o.notes)', ''],
  [' names: { at, len, text, notes }, at from the start of the score.', ''],
  [/A score may have the lane's li[\s\S]*? minor, tempo, bars, name/, 'srRead(o): { time, fifths, minor, tempo, bar'],
];
/** The locked score with 1307 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1307(html: string): string {
  if (!html.includes('beside its notes (1307)') || html.includes('score editor core BEGIN')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1307: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
