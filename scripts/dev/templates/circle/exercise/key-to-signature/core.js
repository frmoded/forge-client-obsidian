  // ==== key to signature core BEGIN (2026-11-19-0900) ================================================================================================
  // One exercise, pure. Phase "count" (tap how many) -> "notes" (tap the notes that carry them) -> "done". The key is a sector i (and, for sector 6, its spelling alt); the answer to the first part is the signed count (sharps positive, flats negative: 3 sharps is +3), to the second the letters of the signature.
  // A wrong tap uses one of the level's wrong taps (a count that is wrong, a note that is not in the signature); a right tap is free; the last wrong tap ends the exercise ("gaveup"); a key with no sharps or flats is built by the right count alone.
  var LETTER_NAMES = ["C", "D", "E", "F", "G", "A", "B"], PICK_LETTERS = [2, 3, 4, 5, 6, 0, 1];                  // the seven notes on offer, low to high from E4 (staff position 0 .. 6)
  function k1Start(i, alt, level) { return { phase: "count", i: i, alt: alt, level: level, left: exAttempts(level), wrongCounts: [], found: [], wrong: [], outcome: null }; }
  function k1Targets(s) { return ciSignature(s.i, s.alt).map(function (x) { return x.l; }); }
  function k1Tap(s, signed) {
    if (s.phase !== "count" || s.wrongCounts.indexOf(signed) >= 0) return { state: s, event: "ignored", first: false };
    var first = s.wrongCounts.length === 0 && s.found.length === 0 && s.wrong.length === 0;
    if (signed === ciSigned(s.i, s.alt)) { var none = signed === 0; return { state: exCopy(s, { phase: none ? "done" : "notes", outcome: none ? "built" : null }), event: none ? "built" : "count", first: first }; }
    var left = s.left - 1;
    return { state: exCopy(s, { phase: left <= 0 ? "done" : "count", wrongCounts: s.wrongCounts.concat([signed]), left: Math.max(0, left), outcome: left <= 0 ? "gaveup" : null }), event: left <= 0 ? "gaveup" : "wrong", first: first };
  }
  function k1TapNote(s, letter) {
    if (s.phase !== "notes" || s.found.indexOf(letter) >= 0 || s.wrong.indexOf(letter) >= 0) return { state: s, event: "ignored", first: false };
    var targets = k1Targets(s);
    if (targets.indexOf(letter) >= 0) { var found = s.found.concat([letter]), built = found.length === targets.length; return { state: exCopy(s, { phase: built ? "done" : "notes", found: found, outcome: built ? "built" : null }), event: built ? "built" : "right", first: false }; }
    var left = s.left - 1;
    return { state: exCopy(s, { phase: left <= 0 ? "done" : "notes", wrong: s.wrong.concat([letter]), left: Math.max(0, left), outcome: left <= 0 ? "gaveup" : null }), event: left <= 0 ? "gaveup" : "wrong", first: false };
  }
  function k1Words(s) { return ciKeyWords(s.i, s.alt); }
  function k1Prompt(s) {
    if (s.phase === "count") return "Exercise: " + ciKeyTitle(s.i, s.alt) + ". How many sharps or flats does it have?";
    if (s.phase === "notes") return "Right: " + ciCountWords(s.i, s.alt) + ". Now tap the notes on the staff that have " + (ciSigned(s.i, s.alt) > 0 ? "a sharp" : "a flat") + " in " + ciKeyTitle(s.i, s.alt) + ".";
    var sig = ciSignature(s.i, s.alt);
    if (s.outcome === "built") return "Exercise done: " + ciKeyTitle(s.i, s.alt) + " has " + ciCountWords(s.i, s.alt) + (sig.length ? ": " + sig.map(function (x) { return noteName({ l: x.l, a: x.a }); }).join(", ") + "." : ".");
    return "Exercise over: out of wrong taps. " + ciKeyTitle(s.i, s.alt) + " has " + ciCountWords(s.i, s.alt) + (sig.length ? ": " + sig.map(function (x) { return noteName({ l: x.l, a: x.a }); }).join(", ") + "." : ".");
  }
  function k1Hint(s) { return s.phase === "done" ? "Press New exercise for another key." : exLeftText(s.left); }
  function k1Announce(s, event) {
    if (event === "start") return "New exercise: " + k1Words(s) + ". How many sharps or flats? " + exLeftText(s.left) + ".";
    if (event === "count") return "Right: " + ciCountWords(s.i, s.alt) + ". Now tap the notes on the staff that carry them.";
    if (event === "right") return "That note is in the signature.";
    if (event === "wrong") return "Not that one. " + exLeftText(s.left) + ".";
    if (event === "built") return "Done: " + k1Words(s) + " has " + ciCountWords(s.i, s.alt) + ".";
    if (event === "gaveup") return "Out of wrong taps. " + k1Words(s) + " has " + ciCountWords(s.i, s.alt) + ".";
    return "";
  }
  // The count buttons, in the order they are drawn: none, then 1..6 sharps, then 1..6 flats (the key's own spelling decides which 6 is right).
  var K1_COUNTS = [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6];
  function k1CountText(n) { return n === 0 ? "0" : Math.abs(n) + (n > 0 ? "♯" : "♭"); }
  function k1CountWords(n) { var k = Math.abs(n); return n === 0 ? "No sharps or flats" : k + (n > 0 ? " sharp" : " flat") + (k === 1 ? "" : "s"); }
  // ==== key to signature core END ===================================================================================================================
