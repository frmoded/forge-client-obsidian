// 2026-12-29-1322b: the locked score (score_show.html) reads and draws another clef from a bar on (scripts/dev/templates/score-engrave.js, score-show.template.html; src/score-page-clef-1322b.test.ts). A score without one is drawn as before.
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts), made from the two pages by a script.
/** [what 1322b wrote, what stood there before], from the end of the page to its start. */
const PARTS: [RegExp | string, string][] = [
  ["i + 1, under); turns(i + 1", "clef, under); turns(clef"],
  ["s(0,", "s(clefs[0],"],
  ["; b.end = x += b.shut", ""],
  [" = sea", " = b.end = sea"],
  ["n(0,", "n(clefs[0],"],
  [/, clef = clefs\[i\] && b\.clefs\[i\], last = [\s\S]*?S\[clef\], at - last\.shut, SG_SMALL, into\)/, "; if (!t) return"],
  ["s(i,", "s(clef,"],
  ["sign(c, 0.5, 1, into);\n        ", "if (c.d) shape(\"clef\", c.d, 0.5, c.at, into);\n        else if (STYLE.shapes) shape(\"clef\", STYLE.shapes.clef, 0.5, 2, into); else el(\"path\", { \"class\": \"clef\", d: CLEF_D, transform: \"translate(\" + X(0.5) + \" \" + Y(2) + \") scale(\" + CLEF_SCALE + \" \" + -CLEF_SCALE + \")\" }, into);\n        var b = row.bars[0]; "],
  ["i, into) {\n        var b = row.bars[0], clef = clefs[i] && b.clefs[i],", "clef, into) {\n        var"],
  [/function sign\(c, at, k, into\) \{\n        [\s\S]*?\+ " scale\(" \+ k \+ "\)"\); \}\n      \}\n      /, ""],
  ["; row.fixed += b.shut", ""],
  ["se) + b.shut + lead(", "se) + lead("],
  ["b.shut + ", ""],
  ["[].concat.apply(score.drums ? [null] : [], plan.map(function (b) { return b.clefs; }))", "clefs"],
  ["b.clefs[staff]", "t.clef"],
  [/, clefs: s\.staves\.map\(function \(t, i\) \{ [\s\S]*?ext bar's clef takes before the bar line/, " }, cols = [];"],
  ["before = null, ", ""],
  ["SG_SMALL = 0.66;          // a clef that changes is that much of a whole one\n  var ", ""],
  [/1322b: another clef from a bar on stands[\s\S]*? that begins there begins with it\.\n  \/\/ /, ""],
  ["; else if (/^\\/|^[a-z]{3}/.test(w)) c.clef = w.split(\"/\").map(function (n) { return n || null; })", ""],
  ["(t, i);", "(t);"],
  ["r \", i) :", "r \") :"],
  ["\", i", "\""],
  ["s(t, i) ", "s(t) "],
  ["\"; }\n    function turned(staff, i) { var c = staff === undefined || !i ? null : srClef(s, staff, i); return c && c !== srClef(s, staff, i - 1) ? \", \" + c + \" clef\" : \"", ""],
  [") + turned(staff, i", ""],
  ["r, staff", "r"],
  [/;\n    grid\.forEach\(function \(g, i\) \{ if [\s\S]*?; \}\); if \(error\) return \{ error: error \}/, ""],
  ["var c, bad = srNoClef(clefs); if (bad) return { error: bad", "for (var c = 0; c < clefs.length; c++) if (!SR_CLEFS.hasOwnProperty(clefs[c])) return { error: \"There is no clef \\\"\" + clefs[c] + \"\\\" here. There are: \" + Object.keys(SR_CLEFS).join(\", \") + \".\""],
  ["; }\n  function srClef(s, staff, k) { return s.grid.reduce(function (now, g) { return g.k <= k && g.clef[staff] || now; }, s.staves[staff].clef)", ""],
  [", clef: clef", ""],
  [") || srNoClef(clef, true", ""],
  [", a time or a clef", " or a time"],
  [" && !clef.length", ""],
  ["), clef = c.clef === undefined ? [] : [].concat(c.clef", ""],
  ["clef: [], ", ""],
  [/srNoClef\(list, gaps\) \{ var bad = list\.fi[\s\S]*?\)\.join\(", "\) \+ "\." : null; \}\n  function /, ""],
  [".\n  // srClef(score, staff, k): the clef a staff has in bar k", ""],
  [" 1322b: `clef` too, another clef from that bar on: a name (the first staff's), or a list of them, one a staff from the top, null where nothing changes.", ""],
  [", or another clef (1322b): 3:bass; 3:/treble, that of the second staff", ""],
];
/** The locked score with 1322b taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1322b(html: string): string {
  if (!html.includes('function srNoClef(') || html.includes('score editor core BEGIN')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1322b: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
