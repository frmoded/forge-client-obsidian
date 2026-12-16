  // ==== augmented ring core BEGIN (2026-12-14-1149) ===============================================================================================
  // One exercise, pure. The seats are the twelve sectors; sector k + 4 is four seats clockwise = 4 x 7 = 28 = 4 half steps up, so the augmented chord of seat k is seats k, k + 4, k + 8 and the wheel holds four of them (k = 0..3 mod 4). A round: one seat is GIVEN (round 1:
  // C; after that the empty outer seat tapped, or the first empty one clockwise from C), the other two are tapped on the middle ring in any order. A wrong seat says how far above the given one it is and which distances are still missing, and costs nothing. A finished chord names
  // its three outer seats (`named`). `phase` is "playing" (a round is on), "between" (a chord is finished, an empty outer seat starts the next) or "done" (four chords).
  function auChord(root) { return [root, scMod(root + 4, 12), scMod(root + 8, 12)]; }
  function auName(k) { return rgSlotName(k); }
  function auPlus(k) { return k === 6 ? ciName(6, false) + "+/" + ciName(6, true) + "+" : ciName(k, false) + "+"; }
  function auWords(k) { return k === 6 ? ciWords(6, false) + " or " + ciWords(6, true) : ciWords(k, false); }
  function auClock(k) { return (k === 0 ? "twelve" : RG_NUMBER_WORDS[k]) + " o'clock"; }
  function auStart() { var named = [], k; for (k = 0; k < 12; k++) named.push(false); return { root: 0, found: [0], chords: [], named: named, wrong: [], note: "", hint: "", last: -1, phase: "playing" }; }
  function auMissing(s) { return auChord(s.root).filter(function (k) { return s.found.indexOf(k) < 0; }); }
  function auFrom(s) { var m = auMissing(s)[0], i; for (i = 0; i < s.found.length; i++) if (scMod(s.found[i] + 4, 12) === m) return s.found[i]; return s.root; }   // the placed note the next one is four half steps above
  function auDistances(s) { return auMissing(s).map(function (m) { return rgUp(s.root, m); }).sort(function (a, b) { return a - b; }).map(function (n) { return RG_NUMBER_WORDS[n]; }).join(" or "); }
  function auWrongWords(s, k) { return auName(k) + " is " + rgHalfSteps(rgUp(s.root, k)) + " above " + auName(s.root) + ", not " + auDistances(s) + "."; }
  // 2026-12-16-1167: what a tap in the other ring is answered with (seen and announced, until the next accepted tap), and the outer seat lit while a chord is open: the key counted from. "" and -1 = nothing.
  function auHint(s, ring, k) {
    if (k < 0 || k > 11) return "";
    if (ring === "aug" && s.phase === "playing" && !s.named[k]) return "First close this triangle: tap the key four half steps above " + auName(auFrom(s)) + " on the middle ring.";
    if (ring === "major" && s.phase === "between") return "Tap an empty outer seat to start the next chord.";
    return "";
  }
  function auGold(s) { return s.phase === "playing" ? auFrom(s) : -1; }
  function auTapNote(s, k) {
    var hint = auHint(s, "major", k); if (hint) return { state: rgCopy(s, { hint: hint }), event: "hint" };
    if (s.phase !== "playing" || k < 0 || k > 11) return { state: s, event: "ignored" };
    if (s.found.indexOf(k) >= 0) return { state: s, event: "taken" };
    if (s.wrong.indexOf(k) >= 0) return { state: s, event: "ignored" };
    if (auChord(s.root).indexOf(k) < 0) return { state: rgCopy(s, { wrong: s.wrong.concat([k]), note: auWrongWords(s, k), hint: "" }), event: "wrong" };
    var found = s.found.concat([k]);
    if (found.length < 3) return { state: rgCopy(s, { found: found, wrong: [], note: "", hint: "" }), event: "right" };
    var named = s.named.slice(), chords = s.chords.concat([s.root]), done = chords.length === 4;
    auChord(s.root).forEach(function (c) { named[c] = true; });
    return { state: rgCopy(s, { found: found, wrong: [], note: "", hint: "", named: named, chords: chords, last: s.root, phase: done ? "done" : "between" }), event: done ? "built" : "chord" };
  }
  function auTapOuter(s, k) {
    var hint = auHint(s, "aug", k); if (hint) return { state: rgCopy(s, { hint: hint }), event: "hint" };
    if (s.phase !== "between" || k < 0 || k > 11) return { state: s, event: "ignored" };
    if (s.named[k]) return { state: s, event: "taken" };
    return { state: rgCopy(s, { root: k, found: [k], wrong: [], note: "", hint: "", phase: "playing" }), event: "round" };
  }
  function auNext(s) { return s.phase === "between" ? rgFirstEmpty(s.named) : -1; }
  // The notes of the chord on seat k, letter by letter from its root (C+ is C, E, G-sharp), the root of seat six spelled with flats (G-flat); where a double sharp would be needed (B+: B, D-sharp, F double sharp) the seat labels are said instead.
  function auAcc(a) { return a === 0 ? "" : a === 1 ? "♯" : a === -1 ? "♭" : a === 2 ? "𝄪" : a === -2 ? "𝄫" : "?"; }
  function auSpell(k) {
    var t = ciTonic(k, k === 6), c = auChord(k), letters = [t.l, (t.l + 2) % 7, (t.l + 4) % 7], names = [], ok = true, i, a;
    for (i = 0; i < 3; i++) { a = scMod(ciPc(c[i]) - SC_LETTER_PC[letters[i]] + 6, 12) - 6; if (a > 1 || a < -1) ok = false; names.push(SC_LETTERS[letters[i]] + auAcc(a)); }
    return { root: names[0], letters: names.join(", "), bySeats: !ok, text: ok ? names.join(", ") : c.map(auName).join(", ") };
  }
  function auAnswer(s) {
    return "Four chords: " + s.chords.map(function (r) { var w = auSpell(r); return w.root + "+ is " + w.text + (w.bySeats ? " (the seat labels, because " + w.letters + " needs a double sharp)" : ""); }).join("; ") + ". Twelve seats, four chords.";
  }
  function auList(r, f) { var n = auChord(r).map(f); return n[0] + ", " + n[1] + " and " + n[2]; }
  function auAsk(s) {
    if (auMissing(s).length === 2) return "Count four half steps up from " + auName(s.root) + " and tap that key, then count four more.";
    return "Count four half steps up from " + auName(auFrom(s)) + " and tap that key.";
  }
  function auPrompt(s) {
    if (s.phase === "done") return "Exercise done. " + auAnswer(s);
    if (s.phase === "between") return "Exercise: build the outer ring. Tap any empty seat on the outer ring for the next chord.";
    return "Exercise: build the outer ring. " + (s.chords.length === 0 ? "C is given at the top. " : auName(s.root) + " is given. ") + auAsk(s) + (s.note ? " " + s.note : "");
  }
  // What is SEEN (the hidden prompt above is the spoken line): a wrong tap's words; the finished chord's three names; the end.
  function auFeedback(s) {
    if (s.phase === "done") return "Exercise done. Twelve seats, four chords.";
    if (s.hint) return s.hint;
    if (s.phase === "between") return auList(s.last, auPlus) + " are one chord with three names. Tap an empty outer seat for the next chord.";
    return s.note;
  }
  function auAnnounce(s, event, sector) {
    if (event === "start") return "Build the outer ring. C is given at the top. " + auAsk(s);
    if (event === "right") return "Right. " + auAsk(s);
    if (event === "chord") return "Right. " + auList(s.last, auWords) + " are one chord with three names: " + auList(s.last, auPlus) + ". Tap any empty seat on the outer ring for the next chord.";
    if (event === "round") return auName(s.root) + " is given. " + auAsk(s);
    if (event === "wrong") return "Not that one. " + s.note;
    if (event === "taken") return auName(sector) + " is already placed.";
    if (event === "hint") return s.hint;
    if (event === "built") return "Done. " + auAnswer(s);
    return "";
  }
  // The hidden name of an outer seat (the seat points at it with aria-labelledby): its chord when the chord is found, else what a press does.
  function auSeatWords(s, k) {
    if (s.named[k]) return auWords(k) + " augmented, one of the three names of the chord " + auList(auChord(k)[0], auWords);
    if (s.phase === "between") return "Empty outer seat at " + auClock(k) + ", press to start the chord on " + auWords(k) + (k === auNext(s) ? ", lit" : "");
    return "Empty outer seat at " + auClock(k) + ", not yet" + (k === auGold(s) ? ", lit" : "");
  }
  // ==== augmented ring core END =====================================================================================================================
  // ==== augmented ring strip BEGIN (2026-12-14-1149) ================================================================================================
  // The strip (the strip core below, shared with the other ring exercises) marks the note the next four half steps are counted FROM; nothing between chords and at the end. Pure: no DOM.
  function auStripNames() { return rgStripNames(); }
  function auStripSector(i) { var k; for (k = 0; k < 12; k++) if (rgStripTile(k) === i) return k; return -1; }   // 2026-12-16-1167: the key of the strip's name i, for a tap on it
  function auStripIndex(s) { return s.phase === "playing" ? rgStripTile(auFrom(s)) : -1; }
  function auStripAria(s) { return s.phase === "playing" ? rgStripLabel() + " Marked: " + auWords(auFrom(s)) + ", the key you count from." : rgStripLabel(); }
  // ==== augmented ring strip END ====================================================================================================================
@@STRIP_CORE@@
