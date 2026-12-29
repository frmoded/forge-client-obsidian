// 2026-12-28-1307a: the locked score (score_show.html) carries the reader and the engraver of the score editor (scripts/dev/templates/score-engrave.js), which read and draw a drum staff now (src/score-edit-1307a.test.ts). The locked score draws what it drew before.
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1307a wrote, what stood there before], from the end of the page to its start. */
const PARTS: [RegExp | string, string][] = [
  ['low ? row.split : row.top, bottom: score.drums && !low ? row.split ', 'row.top, bottom'],
  [': low ? row.under ', ''],
  [', low = i >= entries.length', ''],
  ['concat(struck).map(function (o, i', 'map(function (o'],
  ['row.split = y + (8 - split) * ST.half; ', ''],
  [/      var split = 0;\n   [\s\S]*?n; hi = was\[0\];\n      \}\n/, ''],
  [/\n      \/\/ The hi-hat: a [\s\S]*?n \(b\) \{ strokes\(b, g\); \}/, ''],
  ['") }, into);\n', '") }, g);\n'],
  ['if (h.cross) cross(o.x + o.w / 2, h.pos, L, o.g); else ', ''],
  ['function strokes(b, into', 'row.bars.forEach(function (b'],
  ['8, g);\n', '8, g); if (b.list[0].e.whole) b.list[0].x = (from + x) / 2 - 0.6;\n'],
  ['x = b.end = seat(b, b.start, b.from, g, entries)', 'b.start = x;\n        b.list.forEach(function (o, i) { o.x = o.from = x; o.row = r; o.g = el("g", { "class": "entry" + (lit && lit(o.index) ? " sounding" : ""), "data-index": o.index }, g); entries.push(o); x += b.least[i] * stretch; o.to = x; });\n        b.end = x'],
  ['b.from = x; b.start = x +', 'var from = x; x +='],
  [/ \}\n      meter\(g\);\n     [\s\S]*?- 0\.6; return x;\n      \}/, ''],
  ['6, into); ', '6, g); '],
  ['function meter(into) { ', ''],
  ['struck = [], ', ''],
  ['cells.length; i++) { var l = b.cells[i]; if (t < l.at + l.len) return x + l.w * (t - l.at) / l.len; x += l.w', 'list.length; i++) { var e = b.list[i].e; if (t < e.at + e.len) return x + b.least[i] * (t - e.at) / e.len; x += b.least[i]'],
  [/  function sgWide\(cells,[\s\S]*?;\n    return cells;\n  \}\n/, ''],
  [/      \[b, under\]\.forEach[\s\S]*?\(b\.cells, o\.e\); \}\); \}\);\n/, ''],
  ['b.cells.forEach(function (l) { if (l.at < to && l.at + l.len > c.at) l.w', 'list.forEach(function (o, k) { if (o.e.at < to && o.e.at + o.e.len > c.at) b.least[k]'],
  [/at, under = null;\n      [\s\S]*?\.len, w: b\.least\[i\] \}; \}/, 's.bars.indexOf(bar'],
  ['b = ready(bar, list)', 'beams = srBeams(bar, s.time).map(function (run) { return run.map(function (i) { return list[i]; }); });\n      beams.forEach(function (run) { var low = Math.min.apply(null, run.map(function (o) { return o.low; })), high = Math.max.apply(null, run.map(function (o) { return o.high; })); run.forEach(function (o) { o.up = low + high < 8; o.beamed = true; }); });\n      list.forEach(function (o) { var L = o.e.len; if (L < 8 && !o.beamed && !o.e.rest && o.up) o.right += L % 3 ? 0.95 : 0.9; if (L % 3 === 0 && !o.e.whole) o.right += 0.7; });\n      var b = { list: list, beams: beams, least: list.map(function (o, i) { var next = list[i + 1]; return Math.max(SG_AFTER[o.e.len] || 6, o.right + 0.35 + (next ? next.left : 0.5)); }) }'],
  ['fresh(e, n++)', '{ e: e, index: n++, heads: [], left: 0, right: e.rest ? (e.whole ? 1.2 : 1.1) : e.len >= 32 ? 1.62 : 1.26 }'],
  [/function fresh\(e, i\) \{ r[\s\S]*?rs\.map\(function \(bar, at/, 'return s.bars.map(function (bar'],
  [', m = s.bars.reduce(function (t, b) { return t + b.length; }, 0)', ''],
  [', SG_DRUMS = { kick: 1, snare: 5, hihat: 9 }', ''],
  [/  \/\/ With drums \(1307a\) [\s\S]*? in what is given back\.\n/, ''],
  [/ \+ \(s\.drums \? " Drums: "[\s\S]*?\)\.join\("\. "\) \+ "\." : ""\)/, ''],
  ['  function srHits(hits) { return hits.map(function (h) { return SR_DRUMS[h]; }).join(" and "); }\n', ''],
  [', drums: drums', ''],
  [/    if \(drums\) \{ from = [\s\S]*?ts = e\.notes; \}\); \}\); \}\n/, ''],
  [/    var drums = Array\.is[\s\S]*?drums, from\); \}\n    \}\);\n/, ''],
  ['; }\n    if (fill(bars, at) < 0) return { error: FULL }; if (odd(bars)) return { error: SHORT', ') return { error: "A length in this score cannot be written: use lengths that are sixteenths or longer."'],
  [' return at; }\n    function odd(bars) { return ', '\n    if ('],
  ['; if (!s) return -1', ' : bar; if (!s) return { error: "The last bar cannot be filled with rests: its notes end on a part of a sixteenth." }'],
  ['= SR_SIGNS', '= h ? SR_SIGNS'],
  [/      return at;\n    \}\n [\s\S]*?nction fill\(bars, at\) \{ /, '    });\n    '],
  ['function lay(e, bars, at', 'flat.forEach(function (e'],
  [', SR_DRUMS = { kick: "kick", snare: "snare", hihat: "hi-hat" }', ''],
  [/ drums: null, or bars as[\s\S]*? is cut, a rest follows\./, ''],
  [', drums ', ' '],
  [/  \/\/ And `drums` \(1307a\)[\s\S]*?he notes at the latest\.\n/, ''],
];
/** The locked score with 1307a taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1307a(html: string): string {
  if (!html.includes('And `drums` (1307a)') || html.includes('score editor core BEGIN')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1307a: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
