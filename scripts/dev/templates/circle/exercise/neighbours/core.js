  // ==== neighbours core BEGIN (2026-11-19-0900) ======================================================================================================
  // One exercise, pure. The key (sector i) is given and marked; the three sectors to find are its two neighbours and its opposite, in either ring. A right tap is free; a tap on any other sector uses one of the level's wrong taps (once per sector); the given sector is ignored; the last wrong tap ends the exercise ("gaveup").
  function n3Start(i, alt, level) { var nb = ciNeighbours(i); return { phase: "playing", i: i, alt: alt, level: level, left: exAttempts(level), targets: [nb[0], nb[1], ciOpposite(i)], found: [], wrong: [], outcome: null }; }
  function n3Tap(s, sector) {
    var k = ciSector(sector);
    if (s.phase !== "playing" || k === ciSector(s.i) || s.found.indexOf(k) >= 0 || s.wrong.indexOf(k) >= 0) return { state: s, event: "ignored", first: false };
    var first = s.found.length === 0 && s.wrong.length === 0;
    if (s.targets.indexOf(k) >= 0) { var found = s.found.concat([k]), built = found.length === s.targets.length; return { state: exCopy(s, { phase: built ? "done" : "playing", found: found, outcome: built ? "built" : null }), event: built ? "built" : "right", first: first }; }
    var left = s.left - 1;
    return { state: exCopy(s, { phase: left <= 0 ? "done" : "playing", wrong: s.wrong.concat([k]), left: Math.max(0, left), outcome: left <= 0 ? "gaveup" : null }), event: left <= 0 ? "gaveup" : "wrong", first: first };
  }
  function n3Remaining(s) { return s.targets.length - s.found.length; }
  function n3Title(k, alt) { return k === 6 ? ciName(6, false) + "/" + ciName(6, true) + " major" : ciKeyTitle(k, alt); }
  function n3Answer(s) {
    var nb = ciNeighbours(s.i), op = ciOpposite(s.i);
    return "The neighbours of " + ciKeyTitle(s.i, s.alt) + " are " + n3Title(nb[0], false) + " (one fifth down) and " + n3Title(nb[1], false) + " (one fifth up): each shares " + ciShared(s.i, nb[0]) + " of its 7 notes. The opposite is " + n3Title(op, false) + ", which shares " + ciShared(s.i, op) + ".";
  }
  function n3Prompt(s) {
    if (s.phase === "playing") return "Exercise: " + ciKeyTitle(s.i, s.alt) + " is marked. Tap its two neighbours and its opposite on the wheel.";
    return (s.outcome === "built" ? "Exercise done. " : "Exercise over: out of wrong taps. ") + n3Answer(s);
  }
  function n3Hint(s) { return s.phase === "done" ? "Press New exercise for another key." : n3Remaining(s) + " to find, " + exLeftText(s.left); }
  function n3Announce(s, event) {
    if (event === "start") return "New exercise: " + ciKeyWords(s.i, s.alt) + " is marked. Tap its two neighbours and its opposite. " + exLeftText(s.left) + ".";
    if (event === "right") return "Right. " + n3Remaining(s) + " to find.";
    if (event === "wrong") return "Not that one. " + exLeftText(s.left) + ".";
    if (event === "built") return "Done. " + n3Answer(s);
    if (event === "gaveup") return "Out of wrong taps. " + n3Answer(s);
    return "";
  }
  // ==== neighbours core END =========================================================================================================================
