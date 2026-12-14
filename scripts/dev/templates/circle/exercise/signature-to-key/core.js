  // ==== signature to key core BEGIN (2026-11-19-0900) ================================================================================================
  // One exercise, pure. The signature of sector i (spelling alt) is on the staff; two taps are asked: the major key (middle ring) and its relative minor (inner ring), each on the sector whose signature this is. Sector 6 holds both spellings, so either sharp or flat signature points at it.
  // A right tap is free; a tap in the wrong sector uses one of the level's wrong taps (once per sector and ring); the last wrong tap ends the exercise ("gaveup").
  function s2Start(i, alt, level) { return { phase: "playing", i: i, alt: alt, level: level, left: exAttempts(level), major: false, minor: false, wrong: [], outcome: null }; }
  function s2Tap(s, ring, sector) {
    var key = ring + ":" + sector;
    if (s.phase !== "playing" || (ring === "major" && s.major) || (ring === "minor" && s.minor) || s.wrong.indexOf(key) >= 0) return { state: s, event: "ignored", first: false };
    var first = !s.major && !s.minor && s.wrong.length === 0;
    if (ciSector(sector) === ciSector(s.i)) {
      var major = s.major || ring === "major", minor = s.minor || ring === "minor", built = major && minor;
      return { state: exCopy(s, { phase: built ? "done" : "playing", major: major, minor: minor, outcome: built ? "built" : null }), event: built ? "built" : "right", first: first };
    }
    var left = s.left - 1;
    return { state: exCopy(s, { phase: left <= 0 ? "done" : "playing", wrong: s.wrong.concat([key]), left: Math.max(0, left), outcome: left <= 0 ? "gaveup" : null }), event: left <= 0 ? "gaveup" : "wrong", first: first };
  }
  function s2Answer(s) { var sig = ciSignature(s.i, s.alt); return "This signature has " + ciCountWords(s.i, s.alt) + (sig.length ? " (" + sig.map(function (x) { return noteName({ l: x.l, a: x.a }); }).join(", ") + ")" : "") + ": it is " + ciKeyTitle(s.i, s.alt) + (s.i === 6 ? " (or " + ciKeyTitle(6, !s.alt) + ")" : "") + ", and its relative minor is " + ciMinorTitle(s.i, s.alt) + (s.i === 6 ? " (or " + ciMinorTitle(6, !s.alt) + ")" : "") + "."; }
  function s2Prompt(s) {
    if (s.phase === "playing") return "Exercise: what key is this signature? Tap the major key on the middle ring and its relative minor on the inner ring" + (s.major || s.minor ? " (" + (s.major ? "major found" : "minor found") + ")" : "") + ".";
    return (s.outcome === "built" ? "Exercise done. " : "Exercise over: out of wrong taps. ") + s2Answer(s);
  }
  function s2Hint(s) { return s.phase === "done" ? "Press New exercise for another signature." : exLeftText(s.left); }
  function s2Announce(s, event) {
    if (event === "start") return "New exercise: a key signature on the staff. Tap the major key and its relative minor on the wheel. " + exLeftText(s.left) + ".";
    if (event === "right") return "Right. " + (s.major && !s.minor ? "Now the relative minor." : "Now the major key.");
    if (event === "wrong") return "Not that sector. " + exLeftText(s.left) + ".";
    if (event === "built") return "Done. " + s2Answer(s);
    if (event === "gaveup") return "Out of wrong taps. " + s2Answer(s);
    return "";
  }
  // ==== signature to key core END ===================================================================================================================
