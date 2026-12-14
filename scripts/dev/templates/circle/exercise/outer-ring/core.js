  // ==== outer ring core BEGIN (2026-11-23-1025, one level 2026-11-24-1038) =======================================================================
  // One exercise, pure. The climb is the twelve sectors clockwise from C (sector 0 to 11); a sector is "placed" when its key is on the wheel (C, given, and the keys you tapped). The tiles are the sector numbers 0..11, shuffled (the one at six o'clock reads F-sharp/G-flat: one tile,
  // one tap). The slot asked is the ring pick block's: the one tapped (`pick`), else the first empty one. A right tile is free and goes into the slot asked (`last` = the key placed last); a wrong tile says why and costs nothing; every slot placed = "done".
  function o1Start(rng) {
    var placed = [], ids = [], k;
    for (k = 0; k < 12; k++) { placed.push(k === 0); ids.push(k); }
    return { placed: placed, bank: rgShuffle(ids, rng), wrong: [], mine: 0, note: "", pick: null, last: 0, phase: "playing" };
  }
  function o1Next(s) { return rgAsked(s.placed, s.pick); }
  function o1Pick(s, k) { return rgPick(s, s.placed, k); }
  function o1Used(s, tile) { return s.placed[tile]; }
  function o1TileName(tile) { return tile === 6 ? rgSlotName(6) : ciName(tile, false); }
  function o1From(s) { var c = o1Next(s), j = c - 1; while (j > 0 && !s.placed[j]) j--; return { from: j, times: c - j }; }   // the nearest placed key going back (C, sector 0, is always placed) and how many sevens of half steps lead from it to the slot asked
  function o1Times(n) { return n === 2 ? "twice" : RG_NUMBER_WORDS[n] + " times"; }
  function o1CountWords(s) { var f = o1From(s); return "seven half steps up" + (f.times === 1 ? " " : ", " + o1Times(f.times) + ", ") + "from " + o1TileName(f.from); }
  function o1WrongWords(s, tile) { var f = o1From(s); if (f.times > 1) return o1TileName(tile) + " is not " + o1CountWords(s) + "."; return o1TileName(tile) + " is " + rgHalfSteps(rgUp(f.from, tile)) + " above " + o1TileName(f.from) + ", not seven."; }
  function o1Tap(s, tile) {
    if (s.phase !== "playing" || o1Used(s, tile) || s.wrong.indexOf(tile) >= 0) return { state: s, event: "ignored" };
    var c = o1Next(s);
    if (tile === c) {
      var placed = s.placed.slice(); placed[c] = true;
      var ns = rgCopy(s, { placed: placed, wrong: [], mine: s.mine + 1, note: "", pick: null, last: c }), done = o1Next(ns) < 0;
      return { state: rgCopy(ns, { phase: done ? "done" : "playing" }), event: done ? "built" : "right" };
    }
    return { state: rgCopy(s, { wrong: s.wrong.concat([tile]), note: o1WrongWords(s, tile) }), event: "wrong" };
  }
  function o1Answer() { var all = [], k; for (k = 0; k < 12; k++) all.push(rgSlotName(k)); return "The middle ring, clockwise from C: " + all.join(", ") + ". Each key is seven half steps above the one before it, and " + ciName(6, false) + " and " + ciName(6, true) + " are one key under two names."; }
  function o1Ask(s) { return "Count " + o1CountWords(s) + " and tap that key."; }
  function o1Prompt(s) {
    if (s.phase === "done") return "Exercise done. " + o1Answer();
    return "Exercise: build the middle ring. " + (s.mine === 0 ? "C is given at the top. " : "") + o1Ask(s) + (s.note ? " " + s.note : "");
  }
  // 2026-12-09-1129: what is SEEN (the standing line of o1Prompt is only spoken now): a wrong tap's words, and the done text; nothing otherwise. 2026-12-09-1131: the done text SEEN is one short line (the whole answer stays in the hidden o1Prompt and in the spoken "Done." announcement).
  function o1Feedback(s) { return s.phase === "done" ? "Exercise done. " + ciName(6, false) + " and " + ciName(6, true) + " are one key." : s.note; }
  function o1Announce(s, event, sector) {
    var start = "Build the middle ring. C is given at the top. Count seven half steps up from C and tap that key.";
    if (event === "start") return start;
    if (event === "right") return "Right. Next: count " + o1CountWords(s) + ".";
    if (event === "picked") return o1Ask(s);
    if (event === "taken") return o1TileName(sector) + " is already placed.";
    if (event === "wrong") return "Not that one. " + s.note;
    if (event === "built") return "Done. " + o1Answer();
    return "";
  }
  // ==== outer ring core END =========================================================================================================================
  // ==== outer ring strip BEGIN (2026-11-27-1051, the counted-from key since 2026-11-29-1065) ========================================================
  // What the strip (the strip core below, shared with the inner ring) marks HERE: the key THE QUESTION COUNTS FROM (o1From: the nearest placed key going back from the slot asked), the same key the words name; nothing once no slot is asked. Its spoken label names that key. Pure: no DOM.
  function o1StripNames() { return rgStripNames(); }
  function o1StripIndex(s) { return o1Next(s) < 0 ? -1 : rgStripTile(o1From(s).from); }
  function o1StripAria(s) { if (o1Next(s) < 0) return rgStripLabel(); var k = o1From(s).from; return rgStripLabel() + " Marked: " + (k === 6 ? ciWords(6, false) + " or " + ciWords(6, true) : ciWords(k, false)) + ", the key you count from."; }
  // ==== outer ring strip END ========================================================================================================================
@@STRIP_CORE@@
