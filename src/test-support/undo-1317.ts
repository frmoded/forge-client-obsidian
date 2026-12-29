// 2026-12-28-1317: the instruments widget (instruments.html): the piano has the four tunings with the switch too, and `tuning=`, `example=` in its line hold what a tuning lesson holds (src/instruments-tuning-1317.test.ts).
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1317 wrote, what stood there before], from the end of the page to its start. */
const PARTS: [RegExp | string, string][] = [
  ['size && !ASK.example', 'size'],
  ['    [["bT", "nT"], ["bU", "nU"], ["bD", "nD"]].forEach(function (p) { $(p[0]).textContent = $(p[1]).textContent; });\n  }\n', '    [["bT", "nT"], ["bU", "nU"], ["bD", "nD"]].forEach(function (p) { $(p[0]).textContent = $(p[1]).textContent; });\n    if (INSTRUMENTS[curInst].lockedSystems) INSTRUMENTS[curInst].systems = INSTRUMENTS[curInst].lockedSystems;\n  }\n'],
  [/value\.split\(":"\); tuning[\s\S]*?nu then shows its tuning/, 'value;'],
  [' var pick', ' tuningState'],
  [/      if \(I\.kind === "ke[\s\S]*?ild\(o\); \}\); \}\);\n      \}\n/, ''],
  [' if (ASK.tuning) tuningState = ASK.tuning; ', ' '],
  [' tuning: t, example: x, ', ' '],
  [/    var I = INSTRUMENTS\[o\.in[\s\S]*?d = EXAMPLES\[x\]\[0\]\.slice\(\);\n/, ''],
  ['hold, tuning, example', 'hold'],
  ['hold", "tuning", "example', 'hold'],
  ['  //  tuning        the system it opens with (1317)              example    piano only: the keys of a tuning lesson, held at the start (EXAMPLES)\n', ''],
  [/  \/\/ ---- the examples o[\s\S]*?h_d_a", "fifth_e_b"\] \};\n/, ''],
  [/ tuningNote: "Equal temperament:[\s\S]*?ach sounds a little different\.",/, ' lockedSystems: ["equal", "pythagorean", "meantone", "well"],                     // the tuning systems the piano offers when it is locked (1303): as piano_keyboard.html does'],
  ['); 1317: the four tunings with the switch too, not only when it is locked', ')'],
  [': "equal",  ', ': "equal", tuningNote: "",  '],
  [', systems: ["equal", "pythagorean", "meantone", "well"], defaultSystem:', ', systems: [], defaultSystem:'],
  ['keys (1317)', 'keys are always equal-tempered here)'],
  ['lands, and the pitch of ', 'lands ('],
  [' system moves where', ' system only moves where'],
];
/** The page with 1317 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1317(html: string): string {
  if (!html.includes('var EXAMPLE_MENU =')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1317: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
