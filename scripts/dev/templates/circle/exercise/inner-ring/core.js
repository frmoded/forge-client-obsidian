@@STRIP_CORE@@
  // ==== inner ring core BEGIN (2026-11-23-1025, one level 2026-11-24-1038) ========================================================================
  // One exercise, pure. The slots are the twelve sectors clockwise from C (0 to 11); the tile of sector j is the relative minor of the major key of sector j (the one at six o'clock reads D-sharp/E-flat minor: either spelling is that tile), shuffled. The slot asked is the ring pick block's:
  // the one tapped (`pick`), else the first empty one. A right tile is free and goes into the slot asked; a wrong tile says how far below the major it is and costs nothing; every slot filled = "done".
  function i2Start(rng) {
    var filled = [], ids = [], k;
    for (k = 0; k < 12; k++) { filled.push(false); ids.push(k); }
    return { filled: filled, bank: rgShuffle(ids, rng), wrong: [], note: "", pick: null, phase: "playing" };
  }
  function i2Next(s) { return rgAsked(s.filled, s.pick); }
  function i2Pick(s, k) { return rgPick(s, s.filled, k); }
  function i2Used(s, tile) { return s.filled[tile]; }
  function i2WrongWords(s, tile) {
    var c = i2Next(s), n = scMod(ciPc(c) - ciMinorPc(tile), 12);
    if (n === 0) return rgMinorTitle(tile) + " starts on the same note as " + rgMajorTitle(c) + ", not three half steps below it: a relative minor is three half steps below its major.";
    return rgMinorTitle(tile) + " is " + rgHalfSteps(n) + " below " + rgMajorTitle(c) + ", not three: a relative minor is three half steps below its major.";
  }
  function i2Tap(s, tile) {
    if (s.phase !== "playing" || i2Used(s, tile) || s.wrong.indexOf(tile) >= 0) return { state: s, event: "ignored" };
    var c = i2Next(s);
    if (tile === c) {
      var filled = s.filled.slice(); filled[c] = true; var ns = rgCopy(s, { filled: filled, wrong: [], note: "", pick: null }), done = i2Next(ns) < 0;
      return { state: rgCopy(ns, { phase: done ? "done" : "playing" }), event: done ? "built" : "right" };
    }
    return { state: rgCopy(s, { wrong: s.wrong.concat([tile]), note: i2WrongWords(s, tile) }), event: "wrong" };
  }
  function i2Answer() { var all = [], k; for (k = 0; k < 12; k++) all.push(rgMinorSlotName(k) + " under " + rgSlotName(k)); return "Each relative minor is three half steps below its major: " + all.join(", ") + "."; }
  function i2Ask(s) { var c = i2Next(s); return "Tap the relative minor of " + rgMajorTitle(c) + ": it goes under " + rgSlotName(c) + "."; }
  function i2StripIndex(s) { var c = i2Next(s); return c < 0 ? -1 : rgStripTile(c); }                          // the strip marks the MAJOR key to count down from (never the minor asked for); nothing when the ring is built
  function i2Prompt(s) {
    if (s.phase === "done") return "Exercise done. " + i2Answer();
    return "Exercise: build the inner ring. " + i2Ask(s) + (s.note ? " " + s.note : "");
  }
  // 2026-12-09-1129: what is SEEN (the standing line of i2Prompt is only spoken now): a wrong tap's words, and the done text; nothing otherwise. 2026-12-09-1131: the done text SEEN is one short line (the whole answer stays in the hidden i2Prompt and in the spoken "Done." announcement).
  function i2Feedback(s) { return s.phase === "done" ? "Exercise done. " + ciMinorName(6, false) + "m and " + ciMinorName(6, true) + "m are one key." : s.note; }
  function i2Announce(s, event, sector) {
    var start = "Build the inner ring. The middle ring is complete.";
    if (event === "start") return start;
    if (event === "right") return "Right. Next: the relative minor of " + rgMajorTitle(i2Next(s)) + ".";
    if (event === "picked") return i2Ask(s);
    if (event === "taken") return rgMinorTitle(sector) + " is already placed.";
    if (event === "wrong") return "Not that one. " + s.note;
    if (event === "built") return "Done. " + i2Answer();
    return "";
  }
  // ==== inner ring core END =========================================================================================================================
