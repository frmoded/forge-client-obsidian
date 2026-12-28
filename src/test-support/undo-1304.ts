// 2026-12-28-1304: the interval widget (interval_widget.html) takes settings from its embed line: a tab alone, and Explore alone as Two notes or Whole steps and half steps (src/interval-locked-1304.test.ts). Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1304 wrote, what stood there before]. */
const PARTS: [RegExp | string, string][] = [
  [/  \/\* A tab alone from its embed line \(1304[\s\S]*?\n(?=<\/style>)/, ''],
  [/  \/\/ ---- the settings in the embed line \(1304\)[\s\S]*?\n(?=  \/\/ --- end pure functions)/, ''],
  [',\n      ivAsk: ivAsk, pairClick: pairClick, pairText: pairText, pairPlan: pairPlan };', ' };'],
  ['y: (black ? dims.BH - 6 : dims.WH - 7) + (dims.low || 0),', 'y: black ? dims.BH - 6 : dims.WH - 7,'],
  [/  \/\/ --- a page with settings in its line \(1304\)[\s\S]*?\n(?=  \/\/ --- tabs ---)/, ''],
  ['  if (ASK) setTab(ASK.tab);\n', ''],
];
/** The page with 1304 taken back, byte for byte (a page without it comes back as it is). */
export function undo1304(html: string): string {
  if (!html.includes('(1304, `#tab=')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, before); if (next === h) throw new Error(`undo-1304: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
