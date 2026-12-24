// 2026-12-24-1254: two of CCQA's findings: the four kind buttons of triad_kinds.html fit a narrow frame, and an emptied staff of triad_build_the_triads_of_a_key.html is "Treble staff" again (src/ccqa-fixes-1254.test.ts). Older tests read the pages as they were (the registry, page-undo-registry.ts).
/** [what stood there before, what 1254 wrote]. */
const PAIRS: [string, string][] = [
  ['', '  /* 2026-12-24-1254: the four kinds stand in one row that takes 295 px; under 303 px that is more than the frame has, so they stand closer */\n  @media (max-width: 303px) { #kinds { gap: 4px; } #kinds button { padding: 4px 5px; } }\n'],
  ['    if (!$("staff-name")) nameIt(staff, "staff-name", "Treble staff");\n', ''],
  ['under its key signature"); else base();\n', 'under its key signature"); else { base(); nameIt(staff, "staff-name", "Treble staff"); }      // 2026-12-24-1254: also when a new level empties the staff, not only on opening\n'],
];
/** The page with 1254 taken back, byte for byte (another page comes back as it is). */
export function undo1254(html: string): string {
  if (html.includes(PAIRS[0][1])) return html.replace(PAIRS[0][1], '');
  if (!html.includes(PAIRS[2][1])) return html;
  const at = '    if (state.key) signature(ciSignature(state.key.sector, state.key.alt), "Treble staff: the seven triads of ';
  return html.replace(PAIRS[2][1], () => PAIRS[2][0]).replace(at, () => PAIRS[1][0] + at);
}
