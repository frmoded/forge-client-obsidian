// 2026-12-23-1251: the name of the staff, and of the 14 things on it you can press, is a hidden text and no longer an aria-label, in the 19 pages that carry the score block (src/staff-names-1251.test.ts). Older tests read the pages as they were: they take this back first (the registry, src/test-support/page-undo-registry.ts).
/** [what stood there before, what 1251 wrote]: the block's nameIt (one of the lines), and the lines of the pages. */
const PAIRS: [string, string][] = [
  ["  function base() {\n", "  // nameIt(node, id, words) (step 5): the name of the staff, or of a thing on it, for a screen reader: a hidden span (class sr) with this id, made once beside the svg, that the node points at (aria-labelledby); never an aria-label. No words: no name.\n  function nameIt(node, id, words) {\n    if (!words) return;\n    var s = $(id), h = node.ownerSVGElement || node;\n    if (!s) { s = document.createElement(\"span\"); s.id = id; s.className = \"sr\"; h.parentNode.insertBefore(s, h.nextSibling); }\n    s.textContent = words; node.setAttribute(\"aria-labelledby\", id);\n  }\n  function base() {\n"],
  ["words = staff.getAttribute(\"aria-label\") + ", "words = $(\"staff-name\").textContent + "],
  [", \"aria-label\": LETTER_NAMES[l] }, staff);", " }, staff); nameIt(g, \"pick-name-\" + l, LETTER_NAMES[l]);"],
  ["    if (state.key) signature(ciSignature(", "    if (!$(\"staff-name\")) nameIt(staff, \"staff-name\", \"Treble staff\");\n    if (state.key) signature(ciSignature("],
  [", \"aria-label\": \"Triad on degree \" + (d + 1) + (state.done[d] ? \": \" + t.words : \"\") }, staff);", " }, staff); nameIt(g, \"chord-name-\" + (d + 1), \"Triad on degree \" + (d + 1) + (state.done[d] ? \": \" + t.words : \"\"));"],
];
/** The page with 1251 taken back, byte for byte (a page without the score block's nameIt comes back as it is). */
export function undo1251(html: string): string {
  if (!html.includes('  // ==== scale view BEGIN') || !html.includes(PAIRS[0][1])) return html;
  let h = html; for (const [before, now] of PAIRS) h = h.split(now).join(before);
  h = h.split('nameIt(staff, "staff-name", ').join('staff.setAttribute("aria-label", ');
  h = h.replace(/(<svg id="staff" role="(?:img|group)")><\/svg>/, '$1 aria-label="Treble staff"></svg>');
  return h.replace('signature(sig, "");', () => 'signature(sig, ""); staff.removeAttribute("aria-label");');          // the Time board took the empty label off again: no words, no name now
}
