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
  // "Bar 2: F major, IV, 4 beats" (", selected" when it is; without the numeral when `plain`: an open question of 1240).
  function csBarWords(i, bar, key, selected, drums, plain) {
    var c = csChord(bar.seat, key);
    return "Bar " + (i + 1) + ": " + c.words + ", " + (plain ? "" : c.numeralWords + ", ") + bar.beats + (bar.beats === 1 ? " beat" : " beats") + (selected ? ", selected" : "") + (drums ? ", drums: " + csDrumWords(bar.beats) : "");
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
  // ---- THE DRUM LANE (2026-12-20-1222) ----------------------------------------------------------------------------------------------------------------
  // Three voices, one beat a column. The rule (2026-12-20-1223: the backbeat the driver's picture shows, prototype 2, idea 3: kick on 1 and 3, snare on 2 and 4, hat on the eighths): the KICK on the even beats of a bar (beats 1 and 3), the SNARE on
  // the odd beats (2 and 4), the HAT on every half beat (the picture's hat is every second sixteenth, which is the eighth note and also the arpeggio's pace; 1250: read from the drum bar below). A bar never hits past its end: 2 beats = kick on 1, snare
  // on 2; 1 beat = kick on 1 and no snare. The lane is a bar wide and has one column a beat, so it follows a length change or a new order because it is built from the bar list. (1222 had the kick on the first beat only and the snare on the Block's beats.)
  // THE LEVELS, by arithmetic: DRUM_LEVEL is the whole kit at its loudest instant (all three at once, the first beat of a bar); each voice's output gain peaks at DRUM_LEVEL times its SHARE (the shares add to 1). The piano's loudest instant
  // is a Block chord, CS_CHORD_VOICES voices of peak 0.1 + 0.2 x CS_VELOCITY = 0.26, 1.04 in all; the kit is at most half of that (0.5 of 1.04 = 0.48), and both go through the piano's soft limiter (threshold -10 dB, ratio 12), which turns the
  // sum 1.54 into 0.316 + (1.54 - 0.316) / 12 = 0.42: no clipping, and the kit moves the limited peak by 0.042. One constant to change if the driver wants the kit louder or quieter.
  // 2026-12-21-1226a (driver, listening in the real app: "the drums are a bit too weak"): 0.3 to 0.5. At 0.3 the sum was 1.34, the limited peak 0.40 and the kit moved it by only 0.025, which is why it sounded weak.
  // Measured in an offline render in a real Chrome (C F G C, 100 bpm, Block; scripts/dev/measure-drum-level-1226a.mjs): Chrome's compressor adds make-up gain, so the rendered peaks are higher than the sums above, but the kit's share is what they say: piano alone 0.73, kit plus piano 0.77 at 0.3 and 0.79 at 0.5 (the kit alone, raw: peak 0.18 and 0.30), under 0.9.
  var CS_DRUM_VOICES = ["kick", "snare", "hihat"], DRUM_LEVEL = 0.5, CS_DRUM_SHARE = { kick: 0.5, snare: 0.3, hihat: 0.2 };   // 1250: the engine's names (the hat was "hat")
  // 2026-12-23-1250: THE DRUM BAR, in the data shape of a rhythm note of the playground (bars/): 16 steps, four to a beat, true where a voice hits. It is the ONE statement of the beat: the lane, the sound, the drum line on the score and the copied note all read it.
  function csSteps(s) { return s.split("").map(function (c) { return c === "x"; }); }
  var CS_DRUM_BAR = { time_signature: "4/4", steps: 16, group_size: 4, swing_pct: 0, tempo_bpm: 100, channels: { kick: csSteps("x.......x......."), snare: csSteps("....x.......x..."), hihat: csSteps("x.x.x.x.x.x.x.x.") } };
  var CS_KICK_HZ = 150, CS_SNARE_HZ = 185;                                                                              // where the kick's fall starts, the snare's tone
  function csDrumPeak(voice) { return DRUM_LEVEL * CS_DRUM_SHARE[voice]; }
  // The hits of one bar of `beats` beats, the first beats of the drum bar: { at (beats from the bar's start), voice }, in time order (kick, then snare, then hat at the same time).
  function csBarHits(beats) {
    var d = CS_DRUM_BAR, out = [], i;
    for (i = 0; i < Math.min(d.steps, beats * d.group_size); i++) CS_DRUM_VOICES.forEach(function (v) { if (d.channels[v][i]) out.push({ at: i / d.group_size, voice: v }); });
    return out;
  }
  // The hits of the whole progression: { at (beats from the start of play), voice, bar }, in time order.
  function csDrumPlan(bars) {
    var s = csStarts(bars), out = [];
    bars.forEach(function (b, i) { csBarHits(b.beats).forEach(function (h) { out.push({ at: s.starts[i] + h.at, voice: h.voice, bar: i }); }); });
    return out.map(function (h, i) { return { h: h, i: i }; }).sort(function (a, b) { return a.h.at - b.h.at || CS_DRUM_VOICES.indexOf(a.h.voice) - CS_DRUM_VOICES.indexOf(b.h.voice) || a.i - b.i; }).map(function (x) { return x.h; });
  }
  // The lane's columns for a bar of `beats` beats: one per beat, { kick, snare, hihat } = how many of each fall in that beat.
  function csDrumColumns(beats) {
    var cols = [], k;
    for (k = 0; k < beats; k++) cols.push({ kick: 0, snare: 0, hihat: 0 });
    csBarHits(beats).forEach(function (h) { cols[Math.min(beats - 1, Math.floor(h.at))][h.voice]++; });
    return cols;
  }
  // What the lane says in words, for the bar's name: "kick on beats 1 and 3, snare on beats 2 and 4, hat on every half beat" (a 1-beat bar has no snare).
  function csDrumWords(beats) {
    function on(voice) {
      var b = csBarHits(beats).filter(function (h) { return h.voice === voice; }).map(function (h) { return String(h.at + 1); });
      return b.length ? voice + " on beat" + (b.length > 1 ? "s " + b.slice(0, -1).join(", ") + " and " + b[b.length - 1] : " " + b[0]) + ", " : "";
    }
    return on("kick") + on("snare") + "hat on every half beat";
  }
  // A fixed burst of noise (0.2 s, the same every time: generated, not a sample) for the snare and the hat.
  var csDrumNoiseCache = null;
  function csDrumNoise(ctx) {
    if (!csDrumNoiseCache || csDrumNoiseCache.ctx !== ctx) {
      var n = Math.max(1, Math.round(ctx.sampleRate * 0.2)), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), seed = 7, i;
      for (i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823.5 - 1; }
      csDrumNoiseCache = { ctx: ctx, buffer: b };
    }
    return csDrumNoiseCache.buffer;
  }
  // One drum voice at `when` (seconds on the audio clock) into `destination`: the widget's own synth. The KICK is one sine falling from 150 Hz to 45 Hz in 0.12 s; the SNARE a triangle tone at 185 Hz (0.4 of it) with high-passed noise (0.6);
  // the HAT only noise above 7 kHz. One output gain a voice, which peaks at csDrumPeak(voice); the mix gains inside are shares of 1.
  function csDrumVoice(ctx, destination, voice, when) {
    if (CS_DRUM_VOICES.indexOf(voice) < 0) throw new Error("csDrumVoice: unknown voice " + voice);
    var len = voice === "kick" ? 0.28 : voice === "snare" ? 0.16 : 0.05, out = ctx.createGain(), o, g, ns, hp, ng;
    // 2026-12-22-1229: a GainNode's gain is 1 until an event says otherwise, and a start within float error of a whole frame of the audio clock plays its first samples before the event at `when` takes hold (a one-frame click: the hat's noise at about 0.56, the snare's at about 0.88): the 0 a millisecond early is already in force.
    out.gain.setValueAtTime(0, Math.max(0, when - 0.001));
    out.gain.setValueAtTime(0.0001, when); out.gain.linearRampToValueAtTime(csDrumPeak(voice), when + 0.002); out.gain.exponentialRampToValueAtTime(0.0001, when + len);
    out.connect(destination);
    if (voice === "kick") {
      o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = CS_KICK_HZ; o.frequency.setValueAtTime(CS_KICK_HZ, when); o.frequency.exponentialRampToValueAtTime(45, when + 0.12);
      o.connect(out); o.start(when); o.stop(when + len + 0.02); return;
    }
    if (voice === "snare") {
      o = ctx.createOscillator(); g = ctx.createGain(); o.type = "triangle"; o.frequency.value = CS_SNARE_HZ; g.gain.setValueAtTime(0.4, when);
      o.connect(g); g.connect(out); o.start(when); o.stop(when + len + 0.02);
    }
    ns = ctx.createBufferSource(); hp = ctx.createBiquadFilter(); ng = ctx.createGain();
    ns.buffer = csDrumNoise(ctx); ns.loop = true; hp.type = "highpass"; hp.frequency.value = voice === "snare" ? 1800 : 7000; hp.Q.value = 0.7; ng.gain.setValueAtTime(voice === "snare" ? 0.6 : 1, when);
    ns.connect(hp); hp.connect(ng); ng.connect(out); ns.start(when); ns.stop(when + len + 0.02);
  }
  // The readout: "4 bars, 16 beats, in C major: C – F – G – C".
  function csStatus(bars, key) {
    if (!bars.length) return "No bars yet: touch a seat of the wheel.";
    return bars.length + (bars.length === 1 ? " bar" : " bars") + ", " + csStarts(bars).total + " beats, in " + key.words + ": " + bars.map(function (b) { return csChord(b.seat, key).symbol; }).join(" – ");
  }
  // 2026-12-23-1238: THE SCORE under the bars: the harmony on a treble staff. A bar's TRIAD in root position, the root in octave 4: [{ l, a, pc, pos, midi }], pos the staff position (E4 = 0, the bottom line; middle C = -2) its NAME needs.
  var CS_STAFF_TOP = 11, CS_STAFF_BOTTOM = -4, CS_STAFF_SCALE = 0.8;                                                  // the box of the staff in positions (the G-sharp of a signature, the foot of the clef), and the score block's units to pixels
  var CS_COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
  function csTriad(seat, key) {
    var c = csChord(seat, key);
    return spChord(c.root, c.minor ? [3, 4] : [4, 3]).map(function (n, i) { var pos = c.root.l - 2 + 2 * i; return { l: n.l, a: n.a, pc: n.pc, pos: pos, midi: spPosToMidi(pos, n) }; });
  }
  // The accidental beside a head under the key signature `sig`: "" when the signature already says it, a natural when the note takes the signature back.
  function csMark(n, sig) { var said = 0; sig.forEach(function (s) { if (s.l === n.l) said = s.a; }); return n.a === said ? "" : n.a === 0 ? "♮" : spAccGlyph(n.a); }
  function csNoteValue(beats) { return { name: beats === 1 ? "quarter" : beats === 2 ? "half" : "whole", open: beats > 1, stem: beats < 4 }; }
  // The stem of a stack of positions (low to high): up from the lowest head when the chord sits below the middle line (4), else down from the highest; it ends `reach` positions past the far head: 5, or the look's number (STYLE.stemPos: 7) and then, as Verovio does, a third of a position less for each position that head stands beyond 3 (up) or 5 (down).
  function csStem(pos, reach) { var lo = pos[0], hi = pos[pos.length - 1], up = lo + hi < 8; reach = reach > 5 ? reach - Math.max(0, up ? hi - 3 : 5 - lo) / 3 : 5; return { up: up, from: up ? lo : hi, to: up ? hi + reach : lo - reach }; }
  // How far right (block units) a chord moves in its measure: in a one-beat bar (38 px) half the width of its signs, so that heads and signs together stand in the middle; else 0, under its symbol. A third sign between two others stands one column (13) further out.
  function csSignColumn(marks, i) { return i === 1 && (marks[0] || marks[2]) ? 13 : 0; }
  function csLean(beats, marks) {
    var w = 0; if (beats > 1) return 0;
    marks.forEach(function (t, i) { if (t) w = Math.max(w, 3 + csSignColumn(marks, i) + (t.length > 1 ? 13 : 8)); });
    return w / 2;
  }
  // The clef and the signature of n signs: how wide (block units), and does a row's first bar have room for them beside its chord (a beat is 38 px at a 360 px column)?
  function csLeadUnits(n) { return n ? 40 + 11 * (n - 1) : 28; }
  function csLeadFits(beats, n) { return beats === 4 || (beats === 2 && n <= 1); }
  function csScoreWords(bars, key) {
    if (!bars.length) return "";
    return "Score: " + key.words + ", " + CS_COUNT[bars.length] + (bars.length === 1 ? " bar: " : " bars: ") + bars.map(function (b) { return csChord(b.seat, key).words + " " + csNoteValue(b.beats).name + " note"; }).join(", ") + ".";
  }
  // 2026-12-23-1240: THE FIRST ASK, "name the chords": the chords on the steps of a major key, in order. The wheel has a seat for the first six (I ii iii IV V vi) and none for the seventh, a diminished triad: the question asks for the six and the answer names the seventh.
  function csAskSeats(key) {
    return [["major", 0], ["minor", -1], ["minor", 1], ["major", -1], ["major", 1], ["minor", 0]].map(function (s) { return { ring: s[0], sector: scMod(key.sector + s[1], 12) }; });
  }
  function csAskBars(key) { return csAskSeats(key).map(function (s) { return { seat: s, beats: 4 }; }); }
  function csAskWords(key) { return "Write the chords on the first six steps of " + key.words + ", in order."; }
  function csAskSeventh(key) { return " The seventh chord, vii° (" + spWords(ciScale(key.sector, key.alt)[6]) + " diminished), has no seat on the wheel."; }
  function csAskAnswer(key) { return "The answer: " + csAskSeats(key).map(function (s) { return csChord(s, key).words; }).join(", ") + "." + csAskSeventh(key); }
  // The check: { ok, kind, text }, one message: how many chords, then the right six in a wrong order, then the first wrong place (and how many more). The lengths of the bars do not count.
  function csAskCheck(bars, key) {
    var want = csAskSeats(key), n = want.length, id = function (s) { return s.ring + s.sector; }, wrong = [], c, more;
    if (bars.length !== n) return { ok: false, kind: "count", text: "Six chords, one for each of the first six steps: you have " + (bars.length ? CS_COUNT[bars.length] || bars.length : "none yet") + "." };
    want.forEach(function (s, i) { if (id(s) !== id(bars[i].seat)) wrong.push(i); });
    if (!wrong.length) return { ok: true, kind: "right", text: "Correct: " + want.map(function (s) { return csChord(s, key).numeral; }).join(", ") + " of " + key.words + "." + csAskSeventh(key) };
    if (want.map(id).sort().join() === bars.map(function (b) { return id(b.seat); }).sort().join()) return { ok: false, kind: "order", text: "The right six chords in the wrong order: start on " + csChord(want[0], key).words + " and go up the scale one step at a time." };
    c = csChord(want[wrong[0]], key); more = CS_COUNT[wrong.length - 1];
    return { ok: false, kind: "place", text: "Place " + (wrong[0] + 1) + " should be the chord on " + spWords(c.root) + ", " + (c.minor ? "minor" : "major") + " (" + c.numeral + "); you have " + csChord(bars[wrong[0]].seat, key).words + "." +
      (wrong.length === 1 ? "" : " " + more.charAt(0).toUpperCase() + more.slice(1) + (wrong.length === 2 ? " more place is wrong." : " more places are wrong.")) };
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
  // 2026-12-23-1250: COPY AS NOTE. The board as plain data (what a note needs, nothing of the page), a spelled note as the engine writes it ("F#4", "B--4"), and the text of ONE whole note: a Description and a Recipe. The Recipe calls the engine's own functions; it cannot hold the drum bar itself, so it holds its hits.
  // The note is in 4/4: bars of the board are laid end to end (a chord may cross a bar line), and the drums start again at every bar of the board, as they sound.
  function csPitch(n) { return "CDEFGAB".charAt(n.l) + (n.a > 0 ? "##".slice(0, n.a) : "--".slice(0, -n.a)) + (4 + Math.floor((n.pos + 2) / 7)); }
  function csBoardData(bars, key, tempo, drums) {
    var d = CS_DRUM_BAR;
    return {
      key: key.name, tempo_bpm: tempo, bars: bars.map(function (b) { var c = csChord(b.seat, key); return { chord: c.symbol, numeral: c.numeral, notes: csTriad(b.seat, key).map(csPitch), beats: b.beats }; }),
      drum_bar: drums ? { time_signature: d.time_signature, steps: d.steps, group_size: d.group_size, swing_pct: d.swing_pct, tempo_bpm: tempo, channels: d.channels } : null
    };
  }
  var CS_NOTE_VOICES = { kick: ["kicks", "kick"], snare: ["snares", "snare"], hihat: ["hats", "closed_hihat"] };       // a voice's name in the Recipe, and the engine's instrument
  // 2026-12-23-1253: the stamps of a note whose Recipe comes from its Description, as the plugin writes them (SHA-256 of each part; the app that runs the note adds the Python's own): without them a pasted note is called "out of date". In place, not crypto.subtle: that one answers later, and a copy must happen inside the click.
  function csSha(text) {
    var s = unescape(encodeURIComponent(text)), K = [], H = [], W = [], w, a, i, j, p, t, u, v;
    function frac(x) { return (x - Math.floor(x)) * 4294967296 | 0; }
    function rot(x, n) { return x >>> n | x << (32 - n); }
    for (p = 2; K.length < 64; p++) { for (i = 2; i * i <= p && p % i; i++) {} if (i * i > p) { if (H.length < 8) H.push(frac(Math.sqrt(p))); K.push(frac(Math.pow(p, 1 / 3))); } }
    for (i = 0; i < (s.length + 72 >> 6) * 16; i++) W.push(0);
    for (i = 0; i < s.length; i++) W[i >> 2] |= s.charCodeAt(i) << (24 - i % 4 * 8);
    W[i >> 2] |= 128 << (24 - i % 4 * 8); W[W.length - 1] = i * 8;
    for (j = 0; j < W.length; j += 16) {
      w = W.slice(j, j + 16); a = H.slice();
      for (i = 0; i < 64; i++) {
        if (i > 15) { t = w[i - 15]; u = w[i - 2]; w[i] = w[i - 16] + w[i - 7] + (rot(t, 7) ^ rot(t, 18) ^ t >>> 3) + (rot(u, 17) ^ rot(u, 19) ^ u >>> 10) | 0; }
        u = a[7] + (rot(a[4], 6) ^ rot(a[4], 11) ^ rot(a[4], 25)) + (a[4] & a[5] ^ ~a[4] & a[6]) + K[i] + w[i];
        v = (rot(a[0], 2) ^ rot(a[0], 13) ^ rot(a[0], 22)) + (a[0] & a[1] ^ a[0] & a[2] ^ a[1] & a[2]);
        a = [u + v | 0, a[0], a[1], a[2], a[3] + u | 0, a[4], a[5], a[6]];
      }
      H = H.map(function (x, n) { return x + a[n] | 0; });
    }
    return H.map(function (x) { return ("0000000" + (x >>> 0).toString(16)).slice(-8); }).join("");
  }
  function csNoteText(data) {
    var at = 0, hits = { kick: [], snare: [], hihat: [] }, parts = ["chords"], lines = [], count;
    data.bars.forEach(function (b) { if (data.drum_bar) csBarHits(b.beats).forEach(function (h) { hits[h.voice].push(at + h.at); }); at += b.beats; });
    count = Math.ceil(at / 4);
    function byBar(xs) { var out = [], i; for (i = 0; i < count; i++) out.push("[" + xs.filter(function (x) { return Math.floor(x / 4) === i; }).map(function (x) { return x - 4 * i; }).join(", ") + "]"); return "[" + out.join(", ") + "]"; }
    lines.push("Let chords = Call [[chord_stream]] with chords=[" + data.bars.map(function (b) { return "[" + b.notes.map(function (n) { return JSON.stringify(n); }).join(", ") + "]"; }).join(", ") + "], tempo=" + data.tempo_bpm + ", durations=[" + data.bars.map(function (b) { return b.beats; }).join(", ") + "].");
    CS_DRUM_VOICES.forEach(function (v) {
      if (!hits[v].length) return;
      parts.push(CS_NOTE_VOICES[v][0]);
      lines.push("Let " + CS_NOTE_VOICES[v][0] + " = Call [[play_at_offsets]] with instrument=[[" + CS_NOTE_VOICES[v][1] + "]], offsets=" + byBar(hits[v]) + ", duration=0.5, bars=" + count + ", tempo_bpm=" + data.tempo_bpm + ".");
    });
    lines.push("Return Call [[voices_list]] with sections=[" + parts.join(", ") + "].");
    var words = "A progression in " + data.key + ": " + data.bars.map(function (b) { return b.chord + " for " + b.beats + (b.beats === 1 ? " beat" : " beats"); }).join(", ") + ".", recipe = lines.join("\n"), stamp = csSha(words);
    return "---\ntype: action\nsource_facet: description\ndescription_hash: " + stamp + "\nrecipe_hash: " + csSha(recipe) + "\nrecipe_derived_from_description_hash: " + stamp + "\n---\n\n# Description\n\n" + words + "\n\n# Recipe\n\n" + recipe + "\n";
  }
  // 2026-12-24-1280: COPY AS LANE. The board's key, tempo and chords as a chord lane (plain data, in a fenced block), read by the lane's own reader before it leaves: { ok, text }, or { ok, message }.
  function csLaneText(data) {
    var r = lnRead(JSON.stringify({ kind: "chord_lane", key: data.key, tempo_bpm: data.tempo_bpm, chords: data.bars.map(function (b) { return { chord: b.chord, beats: b.beats }; }) }));
    return r.ok ? { ok: true, text: "```json\n" + lnJson(r.lane) + "\n```\n" } : r;
  }
  // ==== score board core END ==========================================================================================================================
