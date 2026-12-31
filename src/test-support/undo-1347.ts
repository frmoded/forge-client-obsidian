// 2026-12-31-1347: the instruments page (instruments.html) is also the interval ear trainer: #exercise=ear_sequence, ear_together, ear_triads; src/ear-exercises-1347.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1347 wrote, what stood there before]. */
const PARTS: [RegExp | string, string][] = [
  [/<style data-ear media="not all">\n[\s\S]*?<\/style>\n/, ''],
  ['["locked","on"],["exercise","one","the instruments",["ear_sequence","ear_together","ear_triads"]]', '["locked","on"]'],
  [/  \/\/  exercise      ear_sequence[^\n]*\n/, ''],
  ['"example", "exercise"]', '"example"]'],
  ['tuning, example, exercise.', 'tuning, example.'],
  [/    if \(o\.exercise !== undefined\) \{\n[\s\S]*?\n    \}\n/, ''],
  [/\n  \/\/ ---- 1347: the interval ear trainer[\s\S]*?\n    \$\("levels"\)\.appendChild\(b\);\n  \}\);\n  render\(\);\n  \}\n/, ''],
  [' EXERCISES: EXERCISES, earExercise: earExercise,', ''],
  [/  if \(ASK && ASK\.exercise\) \{[^\n]*\n[\s\S]*?\n  \}\n/, ''],
];
/** The page with 1347 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1347(html: string): string {
  if (!html.includes('<style data-ear ')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1347: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
