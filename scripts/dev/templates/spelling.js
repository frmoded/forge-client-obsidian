  // ==== spelling BEGIN (2026-12-19-1210) ============================================================================================================================================
  // THE SPELLING RULE, pure: no DOM, no page, no file, no clock. Since 1218 the generators put it into every page that spells, in the order scale core, spelling, score view (the scale core, the circle core and the triad ear core call it). Tests: src/spelling-rule-1210.test.ts, src/spelling-adoption-1218.test.ts.
  //  1. A key is a spelled tonic { l (letter index 0..6 = C..B), a (accidental, -2..2) } CHOSEN BY THE CALLER: F-sharp and G-flat are two keys, as C-sharp / D-flat and B / C-flat are.
  //  2. Letters are STRUCTURAL: a scale takes one letter per degree from the tonic's letter, a chord takes root, +2, +4 (+6), a signature takes the seven letters in order of fifths. The accidental is whatever makes that letter hit the pitch.
  //  3. A per-note override { l, a } (spOverride) replaces the structural choice for one note; it must name the SAME pitch, and spPosToMidi is the inverse of the staff position the score view computes (staffPos), so it round-trips.
  //  4. Double accidentals are allowed. 5. Keys of more than six accidentals work (the UI offers none).
  var SP_LETTERS = ["C", "D", "E", "F", "G", "A", "B"], SP_LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
  var SP_MAJOR = [2, 2, 1, 2, 2, 2, 1], SP_NATURAL_MINOR = [2, 1, 2, 2, 1, 2, 2], SP_HARMONIC_MINOR = [2, 1, 2, 2, 1, 3, 1];
  var SP_SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6], SP_FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];             // the letters in the order sharps (F C G D A E B) and flats (B E A D G C F) are added
  // The default major tonic of each pitch class (the pages' one spelling; pitch class 6 is F-sharp, G-flat is asked for by name) and the default natural-minor tonic of each pitch class on the SCALE pages (the sixth sector is E-flat).
  var SP_MAJOR_TONICS = [{ l: 0, a: 0 }, { l: 1, a: -1 }, { l: 1, a: 0 }, { l: 2, a: -1 }, { l: 2, a: 0 }, { l: 3, a: 0 }, { l: 3, a: 1 }, { l: 4, a: 0 }, { l: 5, a: -1 }, { l: 5, a: 0 }, { l: 6, a: -1 }, { l: 6, a: 0 }];
  var SP_SCALE_MINOR_TONICS = [{ l: 0, a: 0 }, { l: 0, a: 1 }, { l: 1, a: 0 }, { l: 2, a: -1 }, { l: 2, a: 0 }, { l: 3, a: 0 }, { l: 3, a: 1 }, { l: 4, a: 0 }, { l: 4, a: 1 }, { l: 5, a: 0 }, { l: 6, a: -1 }, { l: 6, a: 0 }];
  function spMod(n, m) { return ((n % m) + m) % m; }
  // The accidental that turns a letter into a pitch class, wrapped into -6..6 (a double sharp is +2).
  function spAcc(letter, pc) { var d = spMod(pc - SP_LETTER_PC[spMod(letter, 7)], 12); return d > 6 ? d - 12 : d; }
  // A spelled note { l, a, pc } from a letter and an accidental.
  function spTonic(l, a) { return { l: spMod(l, 7), a: a, pc: spMod(SP_LETTER_PC[spMod(l, 7)] + a, 12) }; }
  // A seven-note scale: one letter per degree from the tonic's letter, the accidental making each letter hit its pitch. `steps` is the seven intervals in half steps (SP_MAJOR, SP_NATURAL_MINOR, SP_HARMONIC_MINOR).
  function spScale(tonic, steps) {
    var out = [], pc = spTonic(tonic.l, tonic.a).pc, i;
    for (i = 0; i < 7; i++) { out.push({ l: spMod(tonic.l + i, 7), a: spAcc(tonic.l + i, pc), pc: pc }); pc = spMod(pc + steps[i], 12); }
    return out;
  }
  // A chord of stacked thirds on a root: the letters are root, +2, +4 (+6 for a seventh); `thirds` are the half steps between neighbours ([4, 3] major triad, [4, 4] augmented, [4, 3, 3] dominant seventh).
  function spChord(root, thirds) {
    var out = [spTonic(root.l, root.a)], pc = out[0].pc, i;
    for (i = 0; i < thirds.length; i++) { pc = spMod(pc + thirds[i], 12); out.push({ l: spMod(root.l + 2 * (i + 1), 7), a: spAcc(root.l + 2 * (i + 1), pc), pc: pc }); }
    return out;
  }
  // Sharps counted positive, flats negative, of a MAJOR key: the sum of the accidentals of its scale (C-sharp +7, G-sharp +8 with its double sharp, G-flat -6).
  function spSignedCount(majorTonic) { var s = spScale(majorTonic, SP_MAJOR), n = 0, i; for (i = 0; i < 7; i++) n += s[i].a; return n; }
  // The key signature: the accidentals in the order they are written, [{ l, a }]: the seven letters in order of fifths, a second time round with double accidentals past seven.
  function spSignature(majorTonic) {
    var n = spSignedCount(majorTonic), k = Math.abs(n), order = n > 0 ? SP_SHARP_ORDER : SP_FLAT_ORDER, out = [], j;
    for (j = 0; j < k; j++) out.push({ l: order[j % 7], a: (n > 0 ? 1 : -1) * (1 + Math.floor(j / 7)) });
    return out;
  }
  // The relative minor of a major key: its sixth degree (D-sharp for F-sharp major, E-flat for G-flat major).
  function spRelativeMinor(majorTonic) { var t = spScale(majorTonic, SP_MAJOR)[5]; return { l: t.l, a: t.a, pc: t.pc }; }
  function spMajorTonic(pc, alt) { return alt && spMod(pc, 12) === 6 ? { l: 4, a: -1 } : SP_MAJOR_TONICS[spMod(pc, 12)]; }
  // The default natural-minor tonic of a pitch class: on the SCALE pages the table (E-flat minor for pitch class 3); on the CIRCLE pages the relative minor of the major seat (D-sharp minor under F-sharp major, E-flat under G-flat major when `alt`).
  function spMinorTonic(pc, context, alt) {
    var p = spMod(pc, 12);
    if (context === "circle") return spRelativeMinor(spMajorTonic(spMod(p + 3, 12), alt));
    return SP_SCALE_MINOR_TONICS[p];
  }
  // A per-note override: `overrides` is { index: { l, a } }. The override must name the SAME pitch as the structural choice (a different pitch is a different note, not a respelling).
  function spOverride(notes, overrides) {
    return notes.map(function (n, i) {
      var o = overrides && overrides[i];
      if (!o) return n;
      if (spTonic(o.l, o.a).pc !== n.pc) throw new Error("override " + i + " names a different pitch");
      return { l: spMod(o.l, 7), a: o.a, pc: n.pc };
    });
  }
  // The inverse of the staff position (E4 is position 0, the bottom line; middle C is -2): the MIDI note drawn at `pos` for a note spelled { l, a }. staffPos(midi, n) = ((floor((midi - n.a) / 12) - 1) * 7) + n.l - 30.
  function spPosToMidi(pos, n) { var oct = (pos + 30 - n.l) / 7; return (oct + 1) * 12 + SP_LETTER_PC[spMod(n.l, 7)] + n.a; }
  // The vocabulary: a double sharp is DRAWN as the cross sign and SPOKEN "double sharp"; the text of the rule never writes two sharp signs.
  function spAccGlyph(a) {
    if (a === 0) return ""; if (a === 1) return "♯"; if (a === -1) return "♭"; if (a === 2) return "×"; if (a === -2) return "♭♭";
    throw new Error("accidental out of range: " + a);
  }
  function spAccWords(a) {
    if (a === 0) return ""; if (a === 1) return " sharp"; if (a === -1) return " flat"; if (a === 2) return " double sharp"; if (a === -2) return " double flat";
    throw new Error("accidental out of range: " + a);
  }
  function spName(n) { return SP_LETTERS[n.l] + spAccGlyph(n.a); }
  // The VISIBLE text of an accidental, as the pages have always written it (a double sharp is two sharp signs, driver answer 19, 2026-12-19: "keep for now, but might override"): the ONE place that decides it, so an override is a one-line change here. Out of range: nothing.
  function spAccText(a) { return a === 0 ? "" : a === 1 ? "♯" : a === -1 ? "♭" : a === 2 ? "♯♯" : a === -2 ? "♭♭" : ""; }
  function spNameText(n) { return SP_LETTERS[n.l] + spAccText(n.a); }
  function spWords(n) { return SP_LETTERS[n.l] + spAccWords(n.a); }
  // ==== spelling END ================================================================================================================================================================
