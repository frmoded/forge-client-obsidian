// 2026-12-23-1248: CCQA's findings on the write-the-scale page and the Time board (src/ccqa-fixes-1248.test.ts). Older tests read the pages as they were: they take this back first (the registry, src/test-support/page-undo-registry.ts).
// Each change is a pair [what 1248 wrote, what stood there before], the exact edits of the two templates. Any other page comes back as it is.
const WRITE: [string, string][] = [
  ["    else if (spMod(got[0].midi, 12) !== want[0].pc) out.push(\"The half steps are right, but the scale starts on the wrong note: \" + spWords(got[0]) + \", not \" + spWords(want[0]) + \".\");   // 2026-12-23-1248: it is another scale, so nothing is said about the sound\n    else if (out.length) out.push(\"The half steps are right: it sounds like the scale; the names are wrong (\" + wsList(got) + \" against \" + wsList(want) + \").\");\n", "    else if (out.length) out.push(\"The half steps are right: it sounds like the scale; the names are wrong (\" + wsList(got) + \" against \" + wsList(want) + \").\");\n"],
  ["  .signs button { min-width: 38px; font-size: 16px; padding: 2px 6px; }\n  .pair { display: inline-flex; gap: 6px; }\n", "  .signs button { min-width: 38px; font-size: 16px; padding: 2px 6px; }\n"],
  ["  var pair = document.createElement(\"span\"); pair.className = \"pair\"; signs.appendChild(pair);                    // 2026-12-23-1248: the two arrows go to a new row together\n  mkButton(pair, \"up\", \"▲\", ", "  mkButton(signs, \"up\", \"▲\", "],
  ["  mkButton(pair, \"down\", \"▼\", ", "  mkButton(signs, \"down\", \"▼\", "],
  ["function (b) { b.disabled = !c; b.setAttribute(\"aria-pressed\", String(!!c && +b.getAttribute(\"data-acc\") === c.a)); });   // 1248: a sign needs a note\n", "function (b) { b.setAttribute(\"aria-pressed\", String(!!c && +b.getAttribute(\"data-acc\") === c.a)); });\n"],
];
const BOARD: [string, string][] = [
  ["or on a line of their own when that bar is too short for them (2026-12-23-1248: on every row; it was the first row only)\n", "or (the first row only) on a line of their own when that bar is too short for them\n"],
  ["        if (!fits) scoreLead(", "        if (!fits && at === 0) scoreLead("],
  ["      rows.forEach(function (row) {\n", "      rows.forEach(function (row, at) {\n"],
  ["    var x = csLean(bar.beats, marks), box = el(\"svg\", { x: \"50%\" }, svg), g = el(\"g\", { \"class\": \"chord\", transform: SCALED }, x ? el(\"g\", { \"class\": \"fit\", style: \"transform-box: view-box; transform: translateX(min(0px, calc(50% - \" + ((x + ST.headRx + 2.5) * CS_STAFF_SCALE).toFixed(1) + \"px)))\" }, box) : box), side", "    var g = el(\"g\", { \"class\": \"chord\", transform: SCALED }, el(\"svg\", { x: \"50%\" }, svg)), x = csLean(bar.beats, marks), side"],
  ["  // 2026-12-23-1248: a one-beat chord with signs is wrapped in g.fit: in the middle while there is room, else moved left so that its heads stop before the bar line (50% is half the measure).\n  var MARK_R = 7;\n", "  var MARK_R = 7;\n"],
  ["{ if (ask) result(\"The strip is full: six bars, one for each step.\", \"\"); else say(\"The board is full: \" + CS_MAX_BARS + \" bars.\"); return; }", "{ say(ask ? \"The strip is full: six bars, one for each step.\" : \"The board is full: \" + CS_MAX_BARS + \" bars.\"); return; }"],
];
const back = (html: string, pairs: [string, string][]): string => { let h = html; for (const [now, before] of pairs) h = h.split(now).join(before); return h; };
/** The page with 1248 taken back (any other page comes back as it is). */
export function undo1248(html: string): string {
  if (html.includes('.pair { display: inline-flex; gap: 6px; }') && html.includes('function wsCheck(')) return back(html, WRITE);
  if (html.includes('translateX(min(0px, calc(50% - ') && html.includes('function csAskCheck(')) return back(html, BOARD);
  return html;
}
