// 2026-12-29-1323b: a string sounds one note at a time: the two triad pages with a neck (retired; scripts/dev/templates/triads/triad-player.template.html) and the instruments widget (instruments.html); src/one-note-per-string-1323b.test.ts
// Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts), made from the pages by a script.
/** [what 1323b wrote, what stood there before], from the end of the page to its start. */
const TRIAD: [RegExp | string, string][] = [
  [").join(\", \") + \"; played: \" + voicing.map(function (p) { return \"string \" + (p.string + 1) + \" fret \" + p.fret; }", ""],
  ["{ finger(d)", "{ sound([d.midi], true)"],
  [" + (lit ? \" on\" : \"\"), \"data-midi\": d.midi, \"data-string\": d.string, \"data-fret\": d.fret", ", \"data-midi\": d.midi"],
  [/                                                          \/\/ every pla[\s\S]*?\(function \(p\) \{ return p\.string === d\.string && p\.fret === d\.fret; \}\);/, ""],
  ["voicing = tpVoicing(tuning, TP_FRETS, pcs) || []; fingers = {}; steps = false;\n    ", ""],
  ["(+h.g", "(+h.getAttribute(\"data-midi\")) >= 0); });\n    Array.prototype.forEach.call(document.querySelectorAll(\"#neck .dot\"), function (d) { d.classList.toggle(\"sounding\", sounding.indexOf(+d.g"],
  [/if \(S\.instrument !== "piano"\) \{         [\s\S]*?=== i; \}\)\); \}\);\n      return;\n    \}\n    /, ""],
  ["DS;\n ", "DS;\n      // 2026-12-23-1249: the guitar, the mandolin and the lute are plucked, each with its own kind of string; notes plucked together are softer, 1 over the root of their number, as on the instrument pages\n      if (ctx && S.instrument !== \"piano\") pluckedVoice(ctx, pluckedBus(ctx), midiToHz(m), t0 + at, together ? TOGETHER_LEN : NOTE_LEN, 0.8, S.instrument, together ? 1 / Math.sqrt(midis.length) : 1); else\n "],
  ["\n    if (S.instrument !== \"piano\") { strum(together); return; }", ""],
  [/\/\/ 2026-12-29-1323b: the neck\. voicing: [\s\S]*?\); context\(\); pluck\(d, 0, true, 1\); \}\n  /, ""],
  [/\}\n  \/\/ 2026-12-29-1323b: a string sounds[\s\S]*?\n    \}\n    place\(0, \[\]\); return best;\n  /, ""],
  ["; }\n  .dot { opacity: 0.35; } .dot.on, .dot.sounding { opacity: 1", ""],
];
const WIDGET: [RegExp | string, string][] = [
  ["e), fingers[curInst])", "e))"],
  ["              // a held pitch is let go from any of its places", ""],
  [/, p, at, mine;                   \/\/ a pi[\s\S]*?\.delete\(at\[p\.s\]\); mine\[p\.s\] = m; \}\n    \}/, ";                                // a pitch: every position with it follows"],
  [", here)", ", on)"],
  [", here = on && (!neck || at[parseKey(k).s] === pointMidi(curInst, k));\n      board.pts[k].classList.toggle(\"twin\", on && !here)", ""],
  [/\/\/ Where the held pitches stand on the s[\s\S]*? "keys", at = neck \? placesNow\(\) : null;/, "function render() {"],
  ["placesOf: placesOf, ", ""],
  ["zAt(inst, s, f, system),", "zAt(inst, p[0], p[1], system),"],
  ["s, f: f", "p[0], f: p[1]"],
  ["s = at.indexOf(m), f = m - I.tuning[s]; if (s < 0", "p = lowestPosition(inst, m); if (!p"],
  [", I = INSTRUMENTS[inst], at = I.kind === \"keys\" ? [] : placesOf(I.tuning, I.frets, ms, fingers)", ""],
  ["m, fingers", "m"],
  [", or that finds no string free,", ""],
  ["the string placesOf gives it (fingers: where the reader put it by hand)", "its lowest string"],
  [/---- one note per string \(2026-12-29-132[\s\S]*?ay the pitch at all: its lowest position/, "The position a pitch SOUNDS on: the lowest string that reaches it"],
  ["; the one that sounds is lit, the others faint, 1323b", ""],
  [/ \.dot \{ opacity: 0; \}\n  \/\* 2026-12-29-13[\s\S]*?\.twin text \{ opacity: 0\.55; \}\n  \.pt\.twin/, ""],
];
/** A page with 1323b taken back, byte for byte (any other page, and a page without it, comes back as it is). The Triad widget with its tabs is in no older test. */
export function undo1323b(html: string): string {
  const parts = html.includes('function placesOf(') ? WIDGET : html.includes('function tpVoicing(') && !html.includes('<template id="tab-') ? TRIAD : null; if (!parts) return html;
  let h = html;
  for (const [now, before] of parts) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1323b: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
