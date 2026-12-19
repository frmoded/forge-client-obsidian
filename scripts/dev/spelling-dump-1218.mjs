// 2026-12-19-1218 - the snippet that asks a page's OWN functions for every name, title and words the page can show (see src/test-support/spelling-facts-1218.ts, which runs it in happy-dom, and scripts/dev/measure-spelling-1218.mjs, which runs it in real Chrome).
// It is run INSIDE the page's script closure (direct eval sees the page's functions) and leaves the result in `window.__spelling`: { area: [strings] }. A function a page does not have is skipped.
export const SPELLING_DUMP = `window.__spelling = (function () {
  var out = {}, has = function (n) { try { return typeof eval(n) === "function"; } catch (e) { return false; } };
  var pair = function (n) { return n ? n.l + "/" + n.a : "-"; };
  if (has("noteName") && has("noteWords")) { out.notes = []; for (var l = 0; l < 7; l++) for (var a = -2; a <= 2; a++) out.notes.push(l + "," + a + ":" + noteName({ l: l, a: a }) + "|" + noteWords({ l: l, a: a })); }
  if (has("spellScale") && typeof SC_SCALES !== "undefined") {
    out.scales = []; out.scaleTitles = [];
    SC_SCALES.forEach(function (s) { for (var t = 0; t < 12; t++) { ["up", "down"].forEach(function (form) { out.scales.push(s.id + "@" + t + "/" + form + ":" + spellScale(t, s.id, form).map(function (n) { return n.l + "/" + n.a + "/" + n.pc; }).join(" ")); });
      out.scaleTitles.push(s.id + "@" + t + ":" + tonicName(t, s.id) + "|" + scaleTitle(t, s.id) + "|" + scaleWords(t, s.id)); } });
  }
  if (has("ciScale")) {
    out.circle = [];
    for (var i = 0; i < 12; i++) [false, true].forEach(function (alt) {
      var row = [i + "/" + alt, ciScale(i, alt).map(pair).join(" "), ciSignature(i, alt).map(function (s) { return s.l + "/" + s.a + "/" + s.pos; }).join(" "), ciSigned(i, alt), pair(ciTonic(i, alt)), pair(ciMinorTonic(i, alt))];
      ["ciName", "ciWords", "ciKeyTitle", "ciKeyWords", "ciMinorName", "ciMinorWords", "ciMinorTitle", "ciMinorKeyWords", "ciCountText", "ciCountWords"].forEach(function (f) { if (has(f)) row.push(eval(f)(i, alt)); });
      out.circle.push(row.join("|"));
    });
    if (has("ciChange")) { out.changes = []; for (var j = 0; j < 12; j++) [1, -1].forEach(function (dir) { var c = ciChange(j, dir); out.changes.push(j + "/" + dir + ":" + ciChangeText(c) + "|" + ciChangeWords(c)); }); }
  }
  if (has("spellTriad")) {
    out.triads = [];
    for (var r = 0; r < 12; r++) QUALITIES.forEach(function (q) { out.triads.push(r + "/" + q + ":" + spellTriad(r, q).map(pair).join(" ") + "|" + triadTitle(r, q) + "|" + triadWords(r, q) + "|" + triadNotesText(r, q)); });
  }
  return out;
})();
`;
