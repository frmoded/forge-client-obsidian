// 2026-12-29-1321: one chord lane (src/one-chord-lane-1321.test.ts): the score block's lane() can draw in a box of the page's, and the Time board (circle_to_score.html) uses it for the names and numerals over its bars. Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1321 wrote, what stood there before]: the score block of every page that has it. */
const BLOCK: [string, string][] = [
  ["  // lane(chords, show, words, own) (goal b)", "  // lane(chords, show, words) (goal b)"],
  ["words: what a screen reader hears (\"\" for nothing). own (1321): a box of the page's to draw in instead, hidden from a screen reader; a chord without x stands where the page's style puts it.\n", "words: what a screen reader hears (\"\" for nothing).\n"],
  ["  function lane(chords, show, words, own) {\n    var box = own || $(\"lane\"), rows", "  function lane(chords, show, words) {\n    var box = $(\"lane\"), rows"],
  ["s.textContent = c[r]; if (c.x !== undefined) s.style.left = (c.x", "s.textContent = c[r]; s.style.left = (c.x"],
  ["    if (own) { own.setAttribute(\"aria-hidden\", \"true\"); return; }\n    box.setAttribute(\"role\", \"img\"); box.setAttribute(\"aria-hidden\", String(!words)); nameIt(box, \"lane-name\"", "    box.setAttribute(\"role\", \"img\"); box.setAttribute(\"aria-hidden\", String(!words)); nameIt(box, \"lane-name\""]
];
/** The same for the Time board. */
const BOARD: [string, string][] = [
  ["  .symbol { min-height: 22px;", "  .sym { min-height: 22px;"],
  ["  .numeral { min-height: 17px;", "  .num { min-height: 17px;"],
  [".ghost .lane,", ".ghost .sym, .ghost .num,"],
  [".hint { min-height: 51px; } .symbol { font-size: 14px; }", ".hint { min-height: 51px; } .sym { font-size: 14px; }"],
  ["@media (max-width: 350px) { .symbol { margin: 0 -2px; } .long .symbol { font-size: 12px; } }", "@media (max-width: 350px) { .sym { margin: 0 -2px; } .sym.long { font-size: 12px; } }"],
  ["          lane([{ symbol: c.symbol, numeral: hide ? \"?\" : c.numeral, role: \"\" }], lanes.symbols ? lanes.numerals ? \"both\" : \"symbols\" : lanes.numerals ? \"numerals\" : \"off\", \"\", html(\"div\", { \"class\": b.beats === 1 && c.symbol.length > 3 ? \"lane long\" : \"lane\" }, cell));   // 2026-12-29-1321: the score block's chord lane, a box in each bar\n", "          if (lanes.symbols) html(\"div\", { \"class\": b.beats === 1 && c.symbol.length > 3 ? \"sym long\" : \"sym\", \"aria-hidden\": \"true\" }, cell, c.symbol);\n          if (lanes.numerals) html(\"div\", { \"class\": \"num\", \"aria-hidden\": \"true\" }, cell, hide ? \"?\" : c.numeral);\n"]
];
/** The page with 1321 taken back, byte for byte (a page without it comes back as it is). */
export function undo1321(html: string): string {
  let h = html; for (const part of [BLOCK, BOARD]) if (html.includes(part[part.length - 1]![0])) for (const [now, before] of part) { if (h.split(now).length !== 2) throw new Error(`undo 1321: not found once: ${now.slice(0, 60)}`); h = h.replace(now, () => before); }
  return h;
}
