// 2026-12-28-1316: the locked score (score_show.html): notes down to C2, a 32nd and a 64th, a second dot, a breve, the time 4/2 (scripts/dev/templates/score-engrave.js; src/score-lengths-1316.test.ts). Every line that a note had before draws what it drew.
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1316 wrote, what stood there before], from the end of the page to its start. */
const PARTS: [RegExp | string, string][] = [
  [' srDots(o.e.len) >', ' o.e.len % 3 ==='],
  ['206, k);', '206, 1);'],
  [' 0.05, k); else beam', ' 0.05, 1); else beam'],
  [' (8 >> k)', ' 4'],
  [' 0.05, k); else if', ' 0.05, 1); else if'],
  [']) > k', '].e.len <= 3'],
  [' beams(', ' '],
  ['(beams(run[i]) <= k', '(run[i].e.len > 3'],
  ['  for (var k = 1; k < more; k++)', ' '],
  ['beat, and the third and fourth of what is shorter', 'beat'],
  [' (more > 3 ? 5 / 3 : 1.5)', ' 1.5'],
  ['0) + (more < 3 ? 0 : v % 1 ? more - 2 : more - 2.25', '0'],
  [' && more < 3 ', ' '],
  [' beams = function (o) { var p = srPlain(o.e.len); return p > 2 ? 1 : p > 1 ? 2 : p > 0.5 ? 3 : 4; }, more = Math.max.apply(null, run.map(beams)), ', ' '],
  ['; if (!o.up && plain < 2) f.setAttribute("transform", f.getAttribute("transform") + " scale(1 -1)"); }', ';'],
  [') + plain], ', ') + (L > 3 ? 4 : 2)], '],
  ['up || plain < 2', 'up'],
  [' { var f = shape', ' shape'],
  ['(flagged && plain < 2 && !o.up) end = Math.max(tip + 7 + (tip > 3 ? 2 / 3 : 0.5), 4.5); if (', '('],
  [/          if \(L >= 64\) o[\s\S]*?th:" \+ X\(0\.2\)\); \}\); \}\);\n/, ''],
  [' for (var n = 0; n < dotted; n++) dot(o.x + 0.75 * n', ' dot(o.x'],
  ['8, 1: 2.1', '8'],
  [' srPlain(L)', ' dotted ? L / 3 * 2 : L'],
  [' e.whole ? 0 : srDots(L)', ' L % 3 === 0 && !e.whole'],
  [' [0, 0.7, 1.45][srDots(L)]', ' 0.7'],
  [' srDots(L) ? 0.9 : 0.95; if (', ' L % 3 ? 0.95 : 0.9; if (L % 3 === 0 && '],
  [' srPlain(e.len) < 1 ? 1.8 : srPlain(e.len) < 2 ? 1.4 : ', ' '],
  ['2: 1.9, 1.5: 2.3, 1: 1.9, 0.5', '2'],
  ['{ 64: 13.4, 28: 8.2, 14: 5.4, 7: 3.6,', '{'],
  [/\{ "rest1": "M69 -54c44 -9 49 -10 63 -50c0 -14 -1 -24 -4 -29c-7 -11 -23 -20 -47 -26c6 -3 15 -4 25 -4c18 0 39 7 61 22c18 12 30 26 30 26l61 187c-22 -12 -48 -21 -81 -21c-18 0 -34 3 -46 9c-36 9 -54 29 -54 61c8 34 31 58 68 58c34 0 63 -24 63 -57c0 -11 -4 -21 -10 -30c-4 -5 -16 -12 -39 -18c8 -3 16 -5[\s\S]*?94v-6c-1 -59 -10 -80 -19 -91c12 -30 19 -63 19 -99c0 -32 -7 -65 -17 -96c11 -29 17 -60 17 -94c0 -71 -32 -148 -67 -190c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 6 8 11 16zM247 -270c4 11 8 28 8 54c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c35 -33 70 -72 93 -119z",/, '{'],
  [/  \/\/ 1316: a 32nd and a [\s\S]*?the flags up, mirrored\.\n/, ''],
  [' from); drums', ' from); if (odd(drums)) return { error: SHORT }; drums'],
  [' from); lay', ' from); if (from < 0) return { error: FULL }; lay'],
  [' fill(bars, at);', ' function odd(bars) { return bars.some(function (b) { return b.some(function (e) { return SR_SIGNS.indexOf(e.len) < 0 && !e.whole; }); }); }\n    if (fill(bars, at) < 0) return { error: FULL }; if (odd(bars)) return { error: SHORT };'],
  ['[0]; last', '[0]; if (!s) return -1; last'],
  [' srDots(v) < 1)', ' v % 3)'],
  [' srDots(v) < 1 ', ' v % 3 '],
  ['    function fill(', '    var FULL = "The last bar cannot be filled with rests: its notes end on a part of a sixteenth.", SHORT = "A length in this score cannot be written: use lengths that are sixteenths or longer.";\n    function fill('],
  ['time, e.rest', 'time'],
  ['from C2 ', 'from F3 '],
  ['2 || room % 1', '2'],
  [' % 7 || s === room && !rest && time.d !== 8) && (s ', ' '],
  ['time, rest', 'time'],
  ['< 36 ', '< 53 '],
  ['[1-', '[2-'],
  [/\}\n  function srDots\(len\)[\s\S]*? \/ 1\.75\]\[srDots\(len\)\]; \}/, '}'],
  ['> 0 && 2 *', '>= 2 &&'],
  ['{ 64: "breve", 28: "double dotted half", 14: "double dotted quarter", 7: "double dotted eighth", 1.5: "dotted 32nd", 1: "32nd", 0.5: "64th",', '{'],
  ['2, 1.5, 1, 0.5', '2'],
  [' 14, 12, 8, 7', ' 12, 8'],
  ['[64, 48, 32, 28', '[48, 32'],
  ['2/2", "4', '2'],
];
/** The locked score with 1316 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1316(html: string): string {
  if (!html.includes('function srDots(len)') || html.includes('score editor core BEGIN')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1316: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
