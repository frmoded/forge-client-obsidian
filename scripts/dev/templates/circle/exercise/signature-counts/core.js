  // ==== signature counts core BEGIN (2026-11-23-1025, one level 2026-11-24-1038) =================================================================
  // One exercise, pure. The slots are the twelve sectors clockwise from C (0 to 11); each takes a signed count (sharps positive, flats negative: 3 sharps is +3). The slot asked is the ring pick block's: the one tapped (`pick`), else the first empty one. A right count is free and goes into
  // the slot asked; a wrong count points at the major scale on the staff and costs nothing; every count in = "done". Six o'clock takes 6 sharps (F-sharp) or 6 flats (G-flat): one key, two names; `flat6` = the staff shows the G-flat spelling.
  var C3_COUNTS = [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6];
  function c3Start() {
    var counts = [], k;
    for (k = 0; k < 12; k++) counts.push(null);
    return { counts: counts, wrong: [], note: "", say: "", pick: null, flat6: false, look: null, lookFlat: false, phase: "playing" };
  }
  function c3Filled(s) { return s.counts.map(function (c) { return c !== null; }); }
  function c3Next(s) { return rgAsked(c3Filled(s), s.pick); }
  // A tap on a sector of the wheel. A COUNTED key (also after the end) is looked at ("taken": `look` is that key; the question, its marks and the counts stay); a second tap on a looked-at six o'clock switches its spelling ("spelling"). On six o'clock while it is the one asked and shown:
  // the other spelling ("spelling"; the wrong counts stay wrong, the sentences about the other scale go). Else the ring pick block; asking a key ends the look; a new key asked drops the last sentence and goes back to F-sharp.
  function c3Pick(s, k) {
    if (typeof s.counts[k] === "number") {
      if (k === 6 && s.look === 6) return { state: rgCopy(s, { lookFlat: !s.lookFlat }), event: "spelling" };
      return { state: rgCopy(s, { look: k, lookFlat: false }), event: "taken" };
    }
    var asked = c3Next(s);
    if (s.phase === "playing" && k === 6 && asked === 6 && s.look === null) return { state: rgCopy(s, { pick: 6, flat6: !s.flat6, note: "", say: "" }), event: "spelling" };
    var r = rgPick(s, c3Filled(s), k);
    if (r.event !== "picked") return r;
    return { state: rgCopy(r.state, k === asked ? { look: null, lookFlat: false } : { say: "", flat6: false, look: null, lookFlat: false }), event: "picked" };
  }
  // The scale on the staff: the seven notes of the major key's scale going up (the circle core spells them, one letter per degree), the first in the octave from middle C.
  function c3StaffNotes(c, alt) { return { notes: ciScale(c, alt), midis: scaleMidis(ciPc(c), "major", "up", BASE).slice(0, 7) }; }
  function c3StaffLabel(c, alt) { return "Treble staff: the " + ciKeyWords(c, alt) + " scale, going up: " + ciScale(c, alt).map(noteWords).join(", "); }
  function c3Wrong(s, signed) {
    var c = c3Next(s), n = ciSigned(c, s.flat6), scale = "the " + ciKeyTitle(c, s.flat6) + " scale", thing = n > 0 ? "sharp" : "flat";
    if (n === 0) return "Look at " + scale + " on the staff: count the notes that carry a sharp or a flat.";
    if (signed === 0) return "Some notes of " + scale + " carry a " + thing + ". Count them on the staff.";
    if ((signed > 0) !== (n > 0)) return "No note of " + scale + " carries a " + (n > 0 ? "flat" : "sharp") + ". Count the notes that carry a " + thing + ".";
    return "Count again: the notes of " + scale + " that carry a " + thing + ".";
  }
  // The right count, explained by the notes of the scale that carry a sharp or a flat, in the order of the scale.
  function c3Said(c, signed) {
    var alt = c === 6 && signed < 0, marked = ciScale(c, alt).filter(function (n) { return n.a !== 0; }).map(noteName), words = "The " + ciKeyTitle(c, alt) + " scale has " + ciCountWords(c, alt) + (marked.length ? ": " + marked.join(", ") : "") + ".";
    return c === 6 ? words + " " + ciKeyTitle(6, !alt) + ", the same key, has " + ciCountWords(6, !alt) + "." : words;
  }
  function c3Tap(s, signed) {
    if (s.phase !== "playing" || s.wrong.indexOf(signed) >= 0) return { state: s, event: "ignored" };
    var c = c3Next(s);
    if (c === 6 ? Math.abs(signed) === 6 : signed === ciSigned(c, false)) {
      var counts = s.counts.slice(); counts[c] = signed; var ns = rgCopy(s, { counts: counts, wrong: [], note: "", say: c3Said(c, signed), pick: null, flat6: false, look: null, lookFlat: false }), done = c3Next(ns) < 0;
      return { state: rgCopy(ns, { phase: done ? "done" : "playing" }), event: done ? "built" : "right" };
    }
    return { state: rgCopy(s, { wrong: s.wrong.concat([signed]), note: c3Wrong(s, signed), say: "", look: null, lookFlat: false }), event: "wrong" };
  }
  function c3Answer() {
    var sharps = [], flats = [], k;
    for (k = 1; k <= 6; k++) sharps.push(ciName(k, false) + " " + k);
    for (k = 1; k <= 6; k++) flats.push(ciName(12 - k, k === 6) + " " + k);
    return "Sharps and flats come from the scale: count the notes of a key's major scale that carry one. " + ciName(0, false) + " has none. Sharps: " + sharps.join(", ") + ". Flats: " + flats.join(", ") + ". " + ciName(6, false) + " and " + ciName(6, true) + " are the same key. Notice: round the wheel from C, the counts step by one.";
  }
  function c3Ask(s) {
    var c = c3Next(s);
    return rgMajorTitle(c) + " is lit. Count the sharps or flats in its scale on the staff, then tap the count." + (c === 6 ? " The staff shows " + ciKeyTitle(6, s.flat6) + "; tap that sector again for " + ciKeyTitle(6, !s.flat6) + "." : "");
  }
  // What is said of a counted key that is looked at: its scale's count (the same sentence as after the right answer) and, at six o'clock, how to see the other spelling.
  function c3LookWords(k, flat) { return c3Said(k, flat ? -6 : 6) + (k === 6 ? " Tap that sector again for " + ciKeyTitle(6, !flat) + "." : ""); }
  function c3Prompt(s) {
    if (s.phase === "done") return "Exercise done. " + (s.look === null ? c3Answer() : c3LookWords(s.look, s.lookFlat));
    if (s.look !== null) return "Exercise: add the number of sharps or flats. " + c3LookWords(s.look, s.lookFlat) + " " + rgMajorTitle(c3Next(s)) + " is still lit.";
    return "Exercise: add the number of sharps or flats. " + c3Ask(s) + (s.note ? " " + s.note : s.say ? " " + s.say : "");
  }
  // 2026-12-09-1129: what is SEEN (the standing question of c3Prompt is only spoken now): the sentence after a right count, a wrong count's words, what is said of a key looked at (and which key is still lit), the done text; nothing otherwise.
  function c3Feedback(s) {
    if (s.phase === "done") return "Exercise done. " + (s.look === null ? "From " + ciName(0, false) + " the counts step by one." : c3LookWords(s.look, s.lookFlat));          // 2026-12-09-1131: one short line SEEN (the whole answer c3Answer() stays in the hidden c3Prompt and the spoken announcement); a key looked at keeps its words
    if (s.look !== null) return c3LookWords(s.look, s.lookFlat) + " " + rgMajorTitle(c3Next(s)) + " is still lit.";
    return s.note || s.say || "";
  }
  function c3Announce(s, event, sector) {
    var start = function () { return "Add the number of sharps or flats. " + c3Ask(s); };
    if (event === "start") return start();
    if (event === "right") return "Right. " + s.say + " Next: " + rgMajorTitle(c3Next(s)) + ".";
    if (event === "picked") return c3Ask(s);
    if (event === "spelling") return "The staff shows " + ciKeyTitle(6, s.look === 6 ? s.lookFlat : s.flat6) + ".";
    if (event === "taken") return rgMajorTitle(sector) + " already has its count. " + c3LookWords(sector, s.look === 6 && s.lookFlat);
    if (event === "wrong") return "Not that count. " + s.note;
    if (event === "built") return "Done. " + c3Answer();
    return "";
  }
  // ==== signature counts core END ===================================================================================================================
