  // ==== score board core BEGIN (2026-12-20-1221) =====================================================================================================
  // THE TIME BOARD, pure: no DOM, no Web Audio, no clock. A BAR is { seat: { ring: "major" | "minor", sector: 0..11 }, beats: 1 | 2 | 4 }: the chord of a seat of the circle (the major chord on the middle ring, the minor chord of the relative-minor seat on the inner ring).
  // A KEY is one of the 13 the picker offers (the twelve sectors, F-sharp AND G-flat for the sixth: the caller chooses the spelling, spelling rule 1). The lead-sheet lane says each bar's chord SYMBOL and ROMAN NUMERAL for the chosen key, and both are spelled by the spelling block:
  // the numeral comes from the chord's distance to the tonic in half steps (I, ♭II, II, ♭III, III, IV, ♯IV, V, ♭VI, VI, ♭VII, VII; lower case for a minor chord) and the chord's root takes the letter of that scale degree of the key (the key's own spScale), raised or lowered by the numeral's accidental.
  // So in C the lane says what the wheel says (D♭ is ♭II); in G-flat major the chord on D is E♭♭ (♭VI of G-flat is a double flat): that is the rule's answer, not a bug. COMPING is the pattern the chords are struck in (block, arpeggio, clave-like), per bar, in beats from the bar's start; the PLAN is the voices of the whole progression in beats.
  var CS_LENGTHS = [1, 2, 4], CS_MAX_BARS = 8, CS_ROW_BEATS = 8, CS_TEMPO_MIN = 60, CS_TEMPO_MAX = 180, CS_TEMPO = 100, CS_COMPING = ["block", "arpeggio", "clave"];
  var CS_COMPING_LABEL = { block: "Block", arpeggio: "Arpeggio", clave: "Clave-like" };
  var CS_CHORD_VOICES = 4, CS_VELOCITY = 0.8;                                                                          // a struck chord is the bass note and the three notes of the triad above it
  var CS_CLAVE = [0, 3, 6, 10, 12];                                                                                    // the clave-like hits, in sixteenths from the bar's start (a bar of fewer than four beats keeps those inside it)
  var CS_ROMAN = ["I", "♭II", "II", "♭III", "III", "IV", "♯IV", "V", "♭VI", "VI", "♭VII", "VII"];                  // by the half steps above the tonic
  var CS_DEGREE = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6], CS_ALTER = [0, -1, 0, -1, 0, 0, 1, 0, -1, 0, -1, 0];       // the scale degree (0..6) the root is spelled from, and how far it is lowered (-1) or raised (+1) from it
  function csClamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  // The 13 keys of the picker: id "0".."11" by sector, "6g" for G-flat; { id, sector, alt, name ("G♭ major"), words ("G flat major") }.
  function csKeys() {
    var out = [], k;
    for (k = 0; k < 12; k++) {
      out.push({ id: String(k), sector: k, alt: false, name: ciKeyTitle(k, false), words: ciKeyWords(k, false) });
      if (k === 6) out.push({ id: "6g", sector: 6, alt: true, name: ciKeyTitle(6, true), words: ciKeyWords(6, true) });
    }
    return out;
  }
  // A key from what a caller says: an id, a sector number, or { sector, alt }; anything else is C major.
  function csKey(x) {
    var keys = csKeys(), i;
    for (i = 0; i < keys.length; i++) {
      if (x && typeof x === "object" ? keys[i].sector === x.sector && keys[i].alt === (x.alt === true) : keys[i].id === String(x)) return keys[i];
    }
    return keys[0];
  }
  function csSeatPc(seat) { return seat.ring === "minor" ? ciMinorPc(seat.sector) : ciPc(seat.sector); }
  // Is this a bar the board can hold: a seat of the wheel and one of the lengths?
  function csValidBar(b, lengths) {
    return !!b && !!b.seat && (b.seat.ring === "major" || b.seat.ring === "minor") && Math.floor(b.seat.sector) === b.seat.sector && b.seat.sector >= 0 && b.seat.sector < 12 && (lengths || CS_LENGTHS).indexOf(b.beats) >= 0;
  }
  function csCopy(bars) { return bars.map(function (b) { return { seat: { ring: b.seat.ring, sector: b.seat.sector }, beats: b.beats }; }); }
  // The chord of a bar in a key: { pc, minor, rel (half steps above the tonic), root (the spelled note), symbol ("B♭m"), symbolWords ("B flat minor"), numeral ("♭vii"), numeralWords ("flat vii"), words ("B flat minor") }.
  function csChord(seat, key) {
    var pc = csSeatPc(seat), minor = seat.ring === "minor", rel = scMod(pc - ciPc(key.sector), 12), degree = ciScale(key.sector, key.alt)[CS_DEGREE[rel]], root = spTonic(degree.l, degree.a + CS_ALTER[rel]);
    var numeral = minor ? CS_ROMAN[rel].toLowerCase() : CS_ROMAN[rel];
    return {
      pc: pc, minor: minor, rel: rel, root: root, symbol: spNameText(root) + (minor ? "m" : ""), numeral: numeral,
      numeralWords: numeral.replace("♭", "flat ").replace("♯", "sharp "), words: spWords(root) + (minor ? " minor" : " major")
    };
  }
  // "Bar 2: F major, IV, 4 beats" (", selected" when it is).
  function csBarWords(i, bar, key, selected) {
    var c = csChord(bar.seat, key);
    return "Bar " + (i + 1) + ": " + c.words + ", " + c.numeralWords + ", " + bar.beats + (bar.beats === 1 ? " beat" : " beats") + (selected ? ", selected" : "");
  }
  // Where each bar starts, in beats, and how long the whole thing is.
  function csStarts(bars) { var starts = [], t = 0; bars.forEach(function (b) { starts.push(t); t += b.beats; }); return { starts: starts, total: t }; }
  // The bars (as indices) of each row of the strip: a bar goes into the row while it fits in `rowBeats`, else a new row starts.
  function csRows(bars, rowBeats) {
    var rows = [[]], used = 0;
    bars.forEach(function (b, i) {
      if (used + b.beats > rowBeats && rows[rows.length - 1].length) { rows.push([]); used = 0; }
      rows[rows.length - 1].push(i); used += b.beats;
    });
    return bars.length ? rows : [];
  }
  // Which bar sounds at `beat` (from the start of play) and how far through it is (0..1); null before the start and from the end.
  function csPlayhead(bars, beat) {
    var s = csStarts(bars), i;
    if (!(beat >= 0) || !(beat < s.total)) return null;
    for (i = bars.length - 1; i >= 0; i--) if (beat >= s.starts[i]) return { bar: i, progress: (beat - s.starts[i]) / bars[i].beats };
    return null;
  }
  // The voicing of a chord: the bass note and the triad above it (a root of 7 and over sits an octave lower, so the voicing stays in one place).
  function csVoicing(pc, minor) { var sh = pc >= 7 ? -12 : 0; return { bass: 36 + pc, up: [60 + pc + sh, 60 + pc + (minor ? 3 : 4) + sh, 60 + pc + 7 + sh] }; }
  // The hits of one bar of `beats` beats: { at (beats from the bar's start), len (beats), kind: "chord" | "note", step (the arpeggio's place, 0..3) }.
  function csHits(comping, beats) {
    var out = [], t, s;
    if (comping === "arpeggio") { for (s = 0; s < beats * 2; s++) out.push({ at: s / 2, len: Math.min(1.5, beats - s / 2), kind: "note", step: s % 4 }); return out; }
    if (comping === "clave") { CS_CLAVE.forEach(function (c) { if (c < beats * 4) out.push({ at: c / 4, len: Math.min(2, beats - c / 4), kind: "chord", step: 0 }); }); return out; }
    for (t = 0; t < beats; t += 2) out.push({ at: t, len: Math.min(2, beats - t), kind: "chord", step: 0 });          // block: the chord on the bar's first beat and on every second beat after it
    return out;
  }
  // The voices of the whole progression: { at (beats from the start of play), midi, len (beats), vel, bar, hit (the index of the hit in its bar) }, in time order. A chord hit is CS_CHORD_VOICES voices (the bass, then the triad), an arpeggio hit one voice.
  function csPlan(bars, comping) {
    var s = csStarts(bars), out = [];
    bars.forEach(function (b, i) {
      var v = csVoicing(csSeatPc(b.seat), b.seat.ring === "minor");
      csHits(comping, b.beats).forEach(function (h, j) {
        var at = s.starts[i] + h.at;
        if (h.kind === "chord") [v.bass].concat(v.up).forEach(function (m) { out.push({ at: at, midi: m, len: h.len, vel: CS_VELOCITY, bar: i, hit: j }); });
        else out.push({ at: at, midi: [v.up[0], v.up[1], v.up[2], v.up[1] + 12][h.step], len: h.len, vel: CS_VELOCITY, bar: i, hit: j });
      });
    });
    return out;
  }
  // The readout: "4 bars, 16 beats, in C major: C – F – G – C".
  function csStatus(bars, key) {
    if (!bars.length) return "No bars yet: touch a seat of the wheel.";
    return bars.length + (bars.length === 1 ? " bar" : " bars") + ", " + csStarts(bars).total + " beats, in " + key.words + ": " + bars.map(function (b) { return csChord(b.seat, key).symbol; }).join(" – ");
  }
  // THE EDITS, each from a list to a new list (never in place). A touch of a seat: the first touch of a gesture on a SELECTED bar replaces its seat; else the bar goes in after the selected bar (and is selected), or at the end. { bars, sel, did: "replaced" | "added" | "full", index }.
  function csTouch(bars, sel, seat, beats, first, max) {
    var out = csCopy(bars), at = sel;
    if (first && sel >= 0 && sel < out.length) { out[sel].seat = { ring: seat.ring, sector: seat.sector }; return { bars: out, sel: sel, did: "replaced", index: sel }; }
    if (out.length >= (max || CS_MAX_BARS)) return { bars: out, sel: sel, did: "full", index: -1 };
    if (sel >= 0 && sel < out.length) { out.splice(sel + 1, 0, { seat: { ring: seat.ring, sector: seat.sector }, beats: beats }); at = sel + 1; }
    else { out.push({ seat: { ring: seat.ring, sector: seat.sector }, beats: beats }); at = -1; }
    return { bars: out, sel: at, did: "added", index: at >= 0 ? at : out.length - 1 };
  }
  function csRemove(bars, i) { var out = csCopy(bars); if (i >= 0 && i < out.length) out.splice(i, 1); return out; }
  function csSetLength(bars, i, beats) { var out = csCopy(bars); if (i >= 0 && i < out.length) out[i].beats = beats; return out; }
  // The bar at `i` one place earlier (d = -1) or later (d = 1): the new list and where the bar is now.
  function csMove(bars, i, d) {
    var out = csCopy(bars), to = i + d, t;
    if (i < 0 || i >= out.length || to < 0 || to >= out.length) return { bars: out, index: i };
    t = out[i]; out[i] = out[to]; out[to] = t;
    return { bars: out, index: to };
  }
  // ==== score board core END ==========================================================================================================================
