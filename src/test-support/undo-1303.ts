// 2026-12-28-1303: the instruments widget (instruments.html) takes settings from its embed line: one instrument alone, with notes held (src/instruments-locked-1303.test.ts). Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1303 wrote, what stood there before]. */
const PARTS: [RegExp | string, string][] = [
  [/  \/\* One instrument from its embed line \(1303[\s\S]*?\n(?=<\/style>)/, ''],
  ['midiToHz(m, INSTRUMENTS[inst].systems.indexOf(system) >= 0 ? system : "equal")', 'midiToHz(m, "equal")'],
  [/      lockedSystems: [^\n]*\n/, ''],
  [/  \/\/ ---- the settings in the embed line \(1303\)[\s\S]*?\n(?=  \/\/ --- end pure math)/, ''],
  ['      seSplit: seSplit, nameToMidi: nameToMidi, inAsk: inAsk,\n', ''],
  [/  \/\/ A page with settings in its line \(1303\)[\s\S]*?\n(?=  var framed)/, ''],
  ['window.parent !== window && !ASK;', 'window.parent !== window;'],
  [/, whole = LOCKED && [^\n]*\n[^\n]*(?=\n)/, ';'],
  ['y1: whole ? TOP - 10 : wy - half2', 'y1: wy - half2'],
  ['y2: whole ? wy + 10 : wy + half2', 'y2: wy + half2'],
  [/  if \(LOCKED\) \{\n    document\.body[\s\S]*?\n(?=  mount\(\); controls\(\); render\(\);\n)/, ''],
  [/  if \(LOCKED && curInst === "piano"[\s\S]*?\n(?=  send\(\{ type: "widget-state-get")/, ''],
];
/** The page with 1303 taken back, byte for byte (a page without it comes back as it is). */
export function undo1303(html: string): string {
  if (!html.includes('(1303, `#locked&instrument=')) return html;
  let h = html;
  for (const [now, before] of PARTS) { if (h.split(now).length !== 2) throw new Error(`undo 1303: not found once: ${String(now).slice(0, 60)}`); h = h.replace(now, () => before); }
  return h;
}
