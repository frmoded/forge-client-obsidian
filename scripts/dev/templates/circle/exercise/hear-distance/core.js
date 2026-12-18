@@PIANO_VOICE@@
@@RING_CORE@@
  // ==== hear the distance core BEGIN (2026-11-25-1041) =============================================================================================
  // A key is a sector 0..11 (C at the top, clockwise); six o'clock is spelled F-sharp here (one tap, one key). Its seven notes come from the circle core (the spelling) and the scale core (the pitch classes); everything that counts notes counts PITCH CLASSES.
  function hdName(k) { return ciName(k, false); }
  function hdTitle(k) { return ciKeyTitle(k, false); }
  function hdWords(k) { return ciKeyWords(k, false); }
  function hdNotes(k) { var sp = ciScale(k, false), pcs = scaleNotes(ciPc(k), "major", "up"); return sp.map(function (n, d) { return { name: noteName(n), words: noteWords(n), pc: pcs[d] }; }); }
  function hdShown(n) { return n.name === "E♯" ? "E♯ (F)" : n.name; }                                          // E-sharp is the note the other keys call F
  function hdList(items) { return items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1]; }
  // The two keys' notes by pitch class: the ones both have (each as that key spells it), and the ones only one of them has.
  function hdCompare(i, j) {
    var a = hdNotes(i), b = hdNotes(j), pa = {}, pb = {}, shared = [], onlyA = [], onlyB = [];
    a.forEach(function (n) { pa[n.pc] = n; }); b.forEach(function (n) { pb[n.pc] = n; });
    a.forEach(function (n) { if (pb[n.pc]) shared.push({ a: n, b: pb[n.pc] }); else onlyA.push(n); });
    b.forEach(function (n) { if (!pa[n.pc]) onlyB.push(n); });
    return { i: i, j: j, steps: ciSteps(i, j), shared: shared, onlyA: onlyA, onlyB: onlyB, count: shared.length };
  }
  // A shared note spelled two ways is written with the sharp spelling first and the other in brackets, whichever key comes first: F♯ major's E♯ against the F of F major, D♭ major or C major is "E♯ (F)", F♯ against G♭ is "F♯ (G♭)"; the same spelling in both: the name.
  function hdSharedName(s) { var x = s.a.name, y = s.b.name, t; if (x === y) return hdShown(s.a); if (y.indexOf("♯") >= 0 && x.indexOf("♯") < 0) { t = x; x = y; y = t; } return x + " (" + y + ")"; }
  function hdStepsWords(d) { return d === 0 ? "the same key" : RG_NUMBER_WORDS[d] + (d === 1 ? " step" : " steps") + " apart"; }
  function hdNotesRow(k) { return hdTitle(k) + ": " + hdNotes(k).map(hdShown).join(" "); }
  function hdSharesRow(c) { return hdTitle(c.i) + " shares " + c.count + " of 7 notes with " + hdTitle(c.j) + (c.steps === 0 ? ": the same key." : ", " + hdStepsWords(c.steps) + "."); }
  function hdDifferText(c) {
    if (c.onlyA.length === 0) return "No notes differ.";
    var one = c.onlyA.length === 1, x = hdName(c.i) + " has " + hdList(c.onlyA.map(hdShown)), y = hdName(c.j) + " has " + hdList(c.onlyB.map(hdShown));
    return one ? x + ", " + y + "." : x + "; " + y + ".";
  }
  function hdSharedRow(c) { return "Shared: " + hdList(c.shared.map(hdSharedName)) + ". Different: " + hdDifferText(c).replace(/^No notes differ\.$/, "none."); }
  // The pick: the keys tapped so far (a third tap starts a new pair).
  function hdPick(picks, k) { return picks.length === 1 ? [picks[0], k] : [k]; }
  function hdPickRows(picks) { if (picks.length < 2) return picks.length ? [hdNotesRow(picks[0])] : []; var c = hdCompare(picks[0], picks[1]); return [hdNotesRow(picks[0]), hdNotesRow(picks[1]), hdSharesRow(c), hdSharedRow(c)]; }
  function hdPickPrompt(picks) {
    if (picks.length === 0) return "Pick two keys on the wheel to compare them.";
    if (picks.length === 1) return hdTitle(picks[0]) + " is marked. Tap a second key (the same one again is fine).";
    return hdTitle(picks[0]) + " and " + hdTitle(picks[1]) + " are marked. Tap a key to start a new pair.";
  }
  function hdPickWords(picks) {                                                                                         // for a screen reader: the signs spelled out
    var c = hdCompare(picks[0], picks[1]), w = function (n) { return n.words; }, one = c.onlyA.length === 1;
    var diff = c.onlyA.length === 0 ? "No notes differ." : hdWords(c.i).replace(/ major$/, "") + " has " + hdList(c.onlyA.map(w)) + (one ? ", " : "; ") + hdWords(c.j).replace(/ major$/, "") + " has " + hdList(c.onlyB.map(w)) + ".";
    return hdWords(picks[0]) + " and " + hdWords(picks[1]) + ". " + hdWords(c.i) + " shares " + c.count + " of 7 notes with " + hdWords(c.j) + (c.steps === 0 ? ": the same key. " : ", " + hdStepsWords(c.steps) + ". ") + diff;
  }
  // The question: two pairs of keys. The distances (steps round the wheel, 1 to 6) are never equal, and never two that share the same number of notes (5 and 6 both share 2), so the closer pair is always the one that shares more.
  var HD_DISTANCES = (function () { var out = [], a, b; for (a = 1; a <= 6; a++) for (b = 1; b <= 6; b++) if (a !== b && ciShared(0, a) !== ciShared(0, b)) out.push([a, b]); return out; })();
  function hdPairAt(d, rng) { var x = Math.min(11, Math.floor(rng() * 12)), dir = rng() < 0.5 ? 1 : -1; return [x, ciSector(x + dir * d)]; }
  function hdSameQuestion(p, q) { return !!p && !!q && JSON.stringify([p.a, p.b]) === JSON.stringify([q.a, q.b]); }
  function hdDraw(rng, prev) {
    var q, n, ds;
    for (n = 0; n < 30; n++) {
      ds = rgShuffle(HD_DISTANCES, rng)[0];
      q = { a: hdPairAt(ds[0], rng), b: hdPairAt(ds[1], rng), closer: ds[0] < ds[1] ? "A" : "B" };
      if (!hdSameQuestion(prev, q)) break;
    }
    return q;
  }
  function hdPairText(p) { return hdName(p[0]) + " and " + hdName(p[1]); }
  function hdTogetherWords(p) { return hdWords(p[0]) + " and " + hdWords(p[1]); }                                           // 2026-12-18-1201c: "D major and A major" (the pair words say "then")
  function hdPairWords(p) { return hdWords(p[0]) + ", then " + hdWords(p[1]); }
  // "A is one step apart: they share six notes. B is four steps apart: they share three." (the word `notes` once, after the first number)
  function hdWhy(q) {
    function one(label, p, tail) { var c = hdCompare(p[0], p[1]); return label + " is " + hdStepsWords(c.steps) + ": they share " + RG_NUMBER_WORDS[c.count] + tail + "."; }
    return one("A", q.a, " notes") + " " + one("B", q.b, "");
  }
  function hdStart(rng, prev) { return { picks: [], q: hdDraw(rng, prev), wrong: [], right: false, note: "" }; }
  function hdNext(s, rng) { return rgCopy(s, { q: hdDraw(rng, s.q), wrong: [], right: false, note: "" }); }
  function hdAnswerTap(s, choice) {
    if (s.right || s.wrong.indexOf(choice) >= 0) return { state: s, event: "ignored" };
    if (choice === s.q.closer) return { state: rgCopy(s, { right: true, note: "Right. " + hdWhy(s.q) }), event: "right" };
    return { state: rgCopy(s, { wrong: s.wrong.concat([choice]), note: "Not that one. " + hdWhy(s.q) + " The pair that shares more notes sounds closer." }), event: "wrong" };
  }
  var HD_ASK = "Play both pairs, then tap A or B for the pair that sounds closer.";
  function hdResult(s) { return s.note || HD_ASK; }
  function hdAnnounce(s, event) {
    if (event === "start") return hdPickPrompt([]) + " Then listen to two pairs and tap the one that sounds closer.";
    if (event === "again") return "Started over. " + hdPickPrompt([]);
    if (event === "pick") return s.picks.length === 2 ? hdPickWords(s.picks) : hdWords(s.picks[0]) + " is marked. Tap a second key.";
    if (event === "next") return "Next pair. " + HD_ASK;
    if (event === "right" || event === "wrong") return s.note.replace(/♯/g, " sharp").replace(/♭/g, " flat");
    return "";
  }
  // ==== hear the distance core END =================================================================================================================
