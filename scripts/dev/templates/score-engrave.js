  // ==== score reader BEGIN (2026-12-24-1288) ====================================================================================================
  // Pure (goal e, stage e1). THE DATA MODEL, one family with the lane note of 1262. A score: { kind: "score", key: "G major", tempo_bpm: 100, time: { n: 3, d: 4 }, notes: [{ pitch: "F#4", length: "3/8", tie: true, voice: 1 }, { pitch: ["C4", "E4"], length: "1/4" }, { rest: true, length: "1/8" }] }.
  // length: a part of a whole note. tie: held into the next entry, which has the same pitch. The lane note ({ kind: "chord_lane", key, tempo_bpm, chords: [{ chord: "Gb", beats: 4 }] }) is read too: a beat is a quarter, a chord its three notes.
  // A score may have the lane's list too, `chords`, beside its notes (1307): chord names over the staff, one after the other from the start, { rest: true, beats: 2 } where there is none; a beat is a quarter there too, and 1.5 is allowed (6/8).
  // And `drums` (1307a), beside its notes too: { hits: ["kick", "hihat"], length: "1/8" } or { rest: true, length: "1/8" }, one after the other from the start; the names are those of a bar note (kick, snare, hihat). They end with the notes at the latest.
  // srRead(o): { time, fifths, minor, tempo, bars, names, drums } or { error: one plain sentence }. bars: a list of entries { at, len, notes, tie, rest, whole }: at and len in 32nds of a whole note from the start of the bar; an entry that goes over a bar line, or has no sign of its own (5/8), is cut in pieces that are tied; the last bar is filled with rests. notes: { l, a, pc, midi } from low to high. names: { at, len, text, notes }, at from the start of the score. drums: null, or bars as those of the notes, each entry with `hits` for its notes; a hit is not tied: where its length is cut, a rest follows.
  var SR_TIMES = ["2/2", "4/2", "2/4", "3/4", "4/4", "3/8", "6/8", "9/8", "12/8"], SR_SIGNS = [64, 48, 32, 28, 24, 16, 14, 12, 8, 7, 6, 4, 3, 2, 1.5, 1, 0.5], SR_NAMES = { 64: "breve", 28: "double dotted half", 14: "double dotted quarter", 7: "double dotted eighth", 1.5: "dotted 32nd", 1: "32nd", 0.5: "64th", 48: "dotted whole", 32: "whole", 24: "dotted half", 16: "half", 12: "dotted quarter", 8: "quarter", 6: "dotted eighth", 4: "eighth", 3: "dotted sixteenth", 2: "sixteenth" };
  var SR_PC = [0, 2, 4, 5, 7, 9, 11], SR_FIFTHS = [0, 2, 4, -1, 1, 3, 5], SR_KINDS = { "": [4, 7], m: [3, 7], dim: [3, 6], aug: [4, 8] }, SR_DRUMS = { kick: "kick", snare: "snare", hihat: "hi-hat" };
  function srLength(t) { var m = /^(\d+)\/(\d+)$/.exec(String(t).trim()), n = m && +m[2] ? 32 * m[1] / m[2] : 0; return n > 0 && 2 * n % 1 === 0 ? n : 0; }
  function srDots(len) { return len % 7 ? 2 * len % 3 ? 0 : 1 : 2; }          // 1316: how many dots a sign of this length has
  function srPlain(len) { return [len, len / 1.5, len / 1.75][srDots(len)]; }
  function srPitch(t) {
    var m = /^([A-Ga-g])(##|bb|x|[#b♯♭]?)([1-7])$/.exec(String(t).trim()); if (!m) return null;
    var l = "CDEFGAB".indexOf(m[1].toUpperCase()), a = { "": 0, "#": 1, "♯": 1, b: -1, "♭": -1, "##": 2, x: 2, bb: -2 }[m[2]], midi = 12 * (+m[3] + 1) + SR_PC[l] + a;
    return midi < 36 || midi > 91 ? null : { l: l, a: a, pc: midi % 12, midi: midi };
  }
  function srChord(t) {          // a triad by its plain name, its root from C4 to B4
    var m = /^([A-G])([#b]?)(m|dim|aug|)$/.exec(String(t).trim()), root = m && srPitch(m[1] + m[2] + "4"); if (!root) return null;
    return [root].concat(SR_KINDS[m[3]].map(function (up, i) { var l = root.l + 2 * i + 2, midi = root.midi + up; return { l: l % 7, a: midi - (12 * (5 + Math.floor(l / 7)) + SR_PC[l % 7]), pc: midi % 12, midi: midi }; }));
  }
  function srNoChord(t) { return "there is no chord \"" + t + "\" here: write a letter with # or b, then nothing, m, dim or aug."; }
  function srCut(room, here, time, rest) { var three = time.d === 8 && here % 12 === 0 && room >= 12; return SR_SIGNS.filter(function (s) { return s <= room && (s % 7 || s === room && !rest && time.d !== 8) && (s === room || room - s >= 2 || room % 1) && (!three || s === room || s % 12 === 0); })[0] || room; }
  function srRead(o) {
    var time = o.time || { n: 4, d: 4 }, name = time.n + "/" + time.d, bar = 32 * time.n / time.d, key = /^([A-G])([#b♯♭]?)(m| major| minor|)$/.exec(String(o.key === undefined ? "C major" : o.key).trim()), lane = Array.isArray(o.chords) && !Array.isArray(o.notes), list = lane ? o.chords : o.notes, error = null, fifths, minor, flat = [], at = 0;
    if (SR_TIMES.indexOf(name) < 0) return { error: "There is no time signature \"" + name + "\" here. There are: " + SR_TIMES.join(", ") + "." };
    if (!key) return { error: "There is no key \"" + o.key + "\": write a letter from A to G, with # or b, then m for minor (G, Bb, F#m)." };
    minor = key[3] === "m" || key[3] === " minor"; fifths = SR_FIFTHS["CDEFGAB".indexOf(key[1])] + (key[2] ? (/[#♯]/.test(key[2]) ? 7 : -7) : 0) - (minor ? 3 : 0);
    if (Math.abs(fifths) > 7) return { error: "The key \"" + o.key + "\" would need more than seven signs: choose its other name." };
    if (!Array.isArray(list) || !list.length) return { error: "The score has no notes." };
    list.forEach(function (e, i) {
      if (error) return; e = e || {};
      var who = (lane ? "Chord " : "Note ") + (i + 1), len = lane ? (e.beats >= 1 && e.beats <= 16 && e.beats % 1 === 0 ? 8 * e.beats : 0) : srLength(e.length), names = e.rest ? [] : lane ? [e.chord] : [].concat(e.pitch), notes = lane && !e.rest ? srChord(e.chord) : names.map(srPitch);
      if (!len) error = who + " has no length that can be read: " + (lane ? "write beats from 1 to 16." : "write a part of a whole note, such as 1/4 (a quarter) or 3/8 (a dotted quarter).");
      else if (!notes || notes.indexOf(null) >= 0) error = who + ": there is no " + (lane ? "chord" : "pitch") + " \"" + (lane ? e.chord : names[notes.indexOf(null)]) + "\" here: " + (lane ? "write a letter with # or b, then nothing, m, dim or aug." : "write a letter, # or b, and an octave, from C2 to G6 (F#4, Bb3).");
      else if (notes.some(function (n) { return Math.abs(n.a) > 2; })) error = who + " needs a sharp or flat past the double one: choose its other name.";
      else if (e.voice !== undefined && e.voice !== 1) error = who + " is in voice " + e.voice + ": only one voice can be drawn so far.";
      else flat.push({ len: len, tie: !!e.tie && !e.rest, rest: !!e.rest, notes: notes.sort(function (p, q) { return p.midi - q.midi; }) });
    });
    if (error) return { error: error };
    for (var k = 0; k < flat.length; k++) { var e = flat[k], next = flat[k + 1]; if (e.tie && (!next || next.rest || !e.notes.some(function (n) { return next.notes.some(function (q) { return q.midi === n.midi; }); }))) return { error: "Note " + (k + 1) + " is tied, but the next one has none of its pitches." }; }
    var bars = [];
    function lay(e, bars, at) {
      for (var left = e.len; left > 0;) {
        var b = Math.floor(at / bar), here = at % bar, room = Math.min(left, bar - here), len = e.rest && room === bar ? bar : srCut(room, here, time, e.rest);
        (bars[b] = bars[b] || []).push({ at: here, len: len, notes: e.notes, rest: e.rest, tie: !e.rest && (e.tie || len < left), whole: e.rest && len === bar });
        at += len; left -= len;
      }
      return at;
    }
    flat.forEach(function (e) { at = lay(e, bars, at); });
    function fill(bars, at) { for (var last = bars[bars.length - 1]; at % bar;) { var h = at % bar, s = SR_SIGNS.filter(function (v) { return (time.d === 8 ? v === 12 || srDots(v) < 1 && v <= 12 - h % 12 : srDots(v) < 1) && v <= bar - h && h % v === 0; })[0]; last.push({ at: h, len: s, notes: [], rest: true, tie: false, whole: false }); at += s; } return at; }
    fill(bars, at);
    var names = [], from = 0;
    if (!lane && Array.isArray(o.chords)) o.chords.forEach(function (c, i) {
      if (error) return; c = c || {}; var len = 8 * c.beats, notes = c.rest ? [] : srChord(c.chord), who = "Chord " + (i + 1);
      if (!(len >= 4) || len % 4) error = who + " has no length that can be read: write beats, such as 4 or 1.5."; else if (!notes) error = who + ": " + srNoChord(c.chord); else if (!c.rest && from >= bars.length * bar) error = who + " stands after the last bar.";
      else { if (!c.rest) names.push({ at: from, len: len, text: String(c.chord).trim(), notes: notes }); from += len; }
    });
    var drums = Array.isArray(o.drums) && o.drums.length ? [] : null, end = bars.length * bar; from = 0;
    if (drums) o.drums.forEach(function (d, i) {
      if (error) return; d = d || {}; var len = srLength(d.length), hits = d.rest ? [] : [].concat(d.hits), who = "Drums " + (i + 1), piece;
      if (!len) error = who + " has no length that can be read: write a part of a whole note, such as 1/8."; else if (!d.rest && (!hits.length || hits.some(function (h, k) { return !SR_DRUMS.hasOwnProperty(h) || hits.indexOf(h) < k; }))) error = who + ": there is no such hit here: write kick, snare or hihat, each once.";
      else if (from + len > end) error = who + " goes on after the last bar.";
      else { piece = Math.min(len, bar - from % bar); piece = hits.length ? srCut(piece, from % bar, time) : 0; if (piece) from = lay({ len: piece, notes: hits, rest: false, tie: false }, drums, from); if (len > piece) from = lay({ len: len - piece, notes: [], rest: true }, drums, from); }
    });
    if (error) return { error: error };
    if (drums) { from = fill(drums, from); lay({ len: end - from, notes: [], rest: true }, drums, from); drums.forEach(function (b) { b.forEach(function (e) { e.hits = e.notes; }); }); }
    return { time: time, fifths: fifths, minor: minor, key: key[1] + (key[2] ? (/[#♯]/.test(key[2]) ? "♯" : "♭") : ""), tempo: o.tempo_bpm || 100, bars: bars, names: names, drums: drums };
  }
  // srBeams(bar, time): which notes of a bar share a beam: lists of indices. Eighths and sixteenths side by side with no rest between them: in 6/8, 9/8, 12/8 and 3/8 by three eighths; else by half a bar of 4/4 (2/4 and 3/4: the bar) when all are eighths, and by the beat when a shorter or a dotted one is among them.
  function srBeams(bar, time) {
    var three = time.d === 8, wide = three ? 12 : time.n === 3 ? 24 : 16, out = [];
    function runs(from, to, step) {
      for (var a = from; a < to; a += step) {
        var run = []; bar.forEach(function (e, i) { var inside = e.at >= a && e.at < a + step; if (inside && !e.rest && e.len < 8) run.push(i); else { if (inside && run.length > 1) out.push(run); if (inside) run = []; } }); if (run.length > 1) out.push(run);
      }
    }
    for (var w = 0; w < 32 * time.n / time.d; w += wide) runs(w, w + wide, three || bar.every(function (e) { return e.at < w || e.at >= w + wide || e.len >= 8 || e.len === 4; }) ? wide : 8);
    return out;
  }
  function srHits(hits) { return hits.map(function (h) { return SR_DRUMS[h]; }).join(" and "); }
  // srWords(score): what a screen reader hears: the time, the key, then every bar with each note or rest and its length.
  function srWords(s) {
    return "Treble staff, " + s.time.n + " " + s.time.d + " time, " + s.key.replace("♯", " sharp").replace("♭", " flat") + (s.minor ? " minor" : " major") + ". " + s.bars.map(function (b, i) {
      return "Bar " + (i + 1) + ": " + b.map(function (e) { return (e.rest ? (e.whole ? "whole bar rest" : SR_NAMES[e.len] + " rest") : e.notes.map(noteWords).join(" and ") + " " + SR_NAMES[e.len]) + (e.tie ? " tied" : ""); }).join(", ");
    }).join(". ") + "." + (s.names.length ? " Chords: " + s.names.map(function (c) { var m = /^(.)([#b]?)(.*)$/.exec(c.text); return m[1] + ({ "#": " sharp", b: " flat" }[m[2]] || "") + ({ m: " minor", dim: " diminished", aug: " augmented" }[m[3]] || "") + " over bar " + (Math.floor(c.at * s.time.d / (32 * s.time.n)) + 1); }).join(", ") + "." : "") + (s.drums ? " Drums: " + s.drums.map(function (b, i) { return "bar " + (i + 1) + ": " + b.map(function (e) { return e.rest ? (e.whole ? "whole bar rest" : SR_NAMES[e.len] + " rest") : srHits(e.hits) + " " + SR_NAMES[e.len]; }).join(", "); }).join(". ") + "." : "");
  }
  // ==== score reader END ==========================================================================================================================
  // ==== score engraver BEGIN (2026-12-24-1288) ==================================================================================================
  // Draws what srRead gives, with the score block's own line, head, sign and STYLE; every measure below is Verovio's (6.3.0), in staff spaces. The outlines are of the font Leipzig (SIL Open Font License 1.1), 250 to a space: rests by length, flags (up, down), the figures of the time: [how wide, outline].
  // 1316: a 32nd and a 64th (flags, rests, a third and a fourth beam), a second dot, a breve (a whole head between two lines), and notes down to C2 on ledger lines. Their flags down are the flags up, mirrored.
  // engrave(score, lit): the whole picture in `staff`: as many bars to a line as fit, each line as wide as the drawing (the last one may end sooner). lit(i): is entry i (counted through the score) sounding?
  // With drums (1307a) a second staff of five lines stands under each line, on the same beats, the bar lines through both: its places are those of every drum book (kick under the lowest line but one, snare in the third space, hi-hat a cross over the top line), its stems go up. Its entries are counted on after the notes', and come after them in what is given back.
  // It gives back where each entry stands, in the drawing's own measure: { g, system, x (its head), left, right, end (where the next begins), top, bottom (of its line) }.
  var SG = { "rest1": "M69 -54c44 -9 49 -10 63 -50c0 -14 -1 -24 -4 -29c-7 -11 -23 -20 -47 -26c6 -3 15 -4 25 -4c18 0 39 7 61 22c18 12 30 26 30 26l61 187c-22 -12 -48 -21 -81 -21c-18 0 -34 3 -46 9c-36 9 -54 29 -54 61c8 34 31 58 68 58c34 0 63 -24 63 -57c0 -11 -4 -21 -10 -30c-4 -5 -16 -12 -39 -18c8 -3 16 -5 24 -5c35 0 71 25 88 45l66 198c-12 -11 -33 -12 -55 -17c-18 -4 -29 -8 -35 -8h-15l-28 2c-10 1 -17 3 -23 6c-37 7 -56 26 -56 59c9 33 33 59 72 59c33 0 53 -21 61 -49c0 -37 -17 -47 -51 -55c5 -4 13 -6 24 -6c14 0 29 3 45 8c47 15 89 43 101 92l18 2l4 -1l-288 -889h-37l106 318c-17 -10 -43 -15 -72 -15c-22 0 -40 3 -52 9c-35 8 -55 23 -55 61c8 35 31 54 68 58z", "rest0.5": "M270 413c40 0 56 -15 65 -47c-1 -39 -13 -49 -50 -57c3 -1 5 -2 7 -2s4 -1 6 -2l14 -1c28 1 57 10 85 26s49 41 63 73h6l7 4l7 -1c-78 -235 -154 -472 -231 -708c-10 -32 -21 -63 -32 -95c-36 -107 -71 -214 -107 -321h-34c36 108 70 218 108 324c-27 -14 -47 -19 -84 -19c-20 0 -34 2 -43 7c-30 6 -55 24 -55 58c0 37 29 57 68 61c41 -8 51 -13 64 -49c0 -39 -16 -45 -51 -56c8 -3 16 -5 23 -5c30 0 60 15 90 46l63 189c-26 -14 -43 -19 -78 -19c-21 0 -34 5 -49 9c-34 9 -53 27 -53 58c0 35 29 55 68 60c41 -8 51 -14 63 -51c0 -15 -1 -25 -5 -30c-6 -9 -22 -17 -45 -25c8 -3 16 -3 25 -3c39 2 65 22 89 46l61 187c-28 -12 -56 -18 -84 -18c-18 0 -32 3 -41 7c-37 7 -56 27 -56 61c10 35 33 54 69 58c45 -5 51 -12 64 -50c0 -37 -15 -44 -48 -55c8 -2 15 -3 23 -3c41 0 67 25 91 50l62 191c-19 -10 -81 -24 -112 -24c-18 0 -34 1 -45 8c-36 8 -54 28 -54 60c0 33 33 58 66 58z", "up1": "M248 -463c4 18 7 38 7 57c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c36 -33 71 -74 94 -122zM206 -748c32 48 49 100 49 149c0 89 -55 168 -168 203c-18 5 -47 9 -87 16v190v190v190h22c8 0 33 -61 71 -95c4 -3 -2 3 61 -56c61 -57 122 -134 122 -235v-6c-1 -59 -10 -80 -19 -91c12 -30 19 -63 19 -99c0 -32 -7 -65 -17 -96c11 -29 17 -60 17 -94c0 -71 -32 -148 -67 -190c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 6 8 11 16zM247 -270c4 11 8 28 8 54c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c35 -33 70 -72 93 -119z", "up0.5": "M247 -79c4 11 8 28 8 53c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c35 -32 69 -72 93 -118zM248 -463c4 18 7 38 7 57c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c36 -33 71 -74 94 -122zM206 -748c32 48 49 100 49 149c0 89 -55 168 -168 203c-18 5 -47 9 -87 16v190v190v190v190h34c8 0 21 -61 59 -95c4 -3 -2 3 61 -56c61 -57 122 -134 122 -235v-6c-1 -57 -9 -78 -18 -90c12 -29 18 -60 18 -94v-6c-1 -59 -10 -80 -19 -91c12 -30 19 -63 19 -99c0 -32 -7 -65 -17 -96c11 -29 17 -60 17 -94c0 -71 -32 -148 -67 -190c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 6 8 11 16zM247 -270c4 11 8 28 8 54c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c35 -33 70 -72 93 -119z", rest32: "M0 -115v105c0 9 1 10 10 10h280c9 0 10 -1 10 -10v-105c0 -9 -1 -10 -10 -10h-280c-9 0 -10 1 -10 10z", rest16: "M0 10v105c0 9 1 10 10 10h280c9 0 10 -1 10 -10v-105c0 -9 -1 -10 -10 -10h-280c-9 0 -10 1 -10 10z", rest8: "M107 292c-13 24 -30 49 -52 71c-1 1 0 2 0 3l-2 2c3 3 4 4 6 4c12 0 26 -7 40 -20s44 -40 89 -81c26 -24 28 -29 46 -47c4 -4 8 -9 10 -14c6 -8 8 -16 8 -27c0 -19 -12 -40 -36 -61c-28 -23 -49 -38 -61 -73c-4 -11 -7 -27 -10 -50c13 -43 34 -83 59 -121c31 -47 59 -79 101 -129c-8 0 -26 7 -54 20l-62 29l-21 6l-23 1c-25 0 -45 -10 -60 -30l-4 -14l-1 -12c0 -33 20 -56 39 -78c8 -9 17 -18 26 -26c17 -15 27 -24 28 -30l-3 -3c-11 5 -19 10 -25 15c-9 3 -37 21 -45 26c-24 14 -45 32 -63 51c-19 21 -37 44 -37 71c0 63 27 95 80 95c41 0 86 -18 136 -52c-19 26 -37 48 -55 66c-23 23 -48 44 -73 65c-28 23 -47 40 -58 53s-17 26 -18 39c75 64 113 125 113 183c0 27 -7 48 -18 68z", rest4: "M0 123c7 34 33 56 69 60c29 -3 43 -9 53 -29c4 -8 7 -15 10 -22c0 -21 -1 -25 -11 -35c-5 -8 -18 -14 -40 -20l12 -3l15 -1c44 0 97 26 122 56c10 11 18 26 24 42c7 1 15 2 22 3l-140 -424h-36l111 330c-10 -6 -27 -12 -53 -16l-52 -8h-10l-20 1c-1 0 -8 3 -21 6c-37 9 -55 28 -55 60z", rest2: "M133 -111c0 -33 -21 -50 -52 -55c10 -3 18 -4 25 -4c40 0 69 24 90 47l66 197c-36 -18 -64 -25 -112 -25c-23 0 -38 3 -45 8c-37 7 -55 27 -55 59c8 35 30 54 68 58c45 -6 49 -13 64 -48c0 -3 1 -5 1 -7c0 -27 -25 -46 -52 -49c6 -4 15 -6 26 -6c32 2 62 14 88 29c32 19 44 36 59 71l7 1l10 2h4c-72 -220 -143 -439 -215 -659h-37l108 324c-20 -13 -51 -20 -82 -20c-21 0 -35 4 -43 10c-37 6 -55 26 -55 58c8 35 31 56 68 60c43 -8 48 -13 64 -51z", up4: "M179 -646c15 29 29 55 46 102c18 49 30 108 30 138c0 105 -80 173 -168 200c-18 5 -47 9 -87 16v190h22c8 0 33 -61 71 -95c4 -3 -2 3 61 -56c62 -58 122 -137 122 -241c0 -38 -13 -106 -35 -163c-20 -51 -43 -99 -66 -132c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 14 25 18 33z", up2: "M206 -748c32 48 49 100 49 149c0 89 -55 168 -168 203c-18 5 -47 9 -87 16v190v190h22c8 0 33 -61 71 -95c4 -3 -2 3 61 -56c62 -58 122 -137 122 -241c0 -32 -7 -65 -17 -96c11 -29 17 -60 17 -94c0 -71 -32 -148 -67 -190c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 6 8 11 16zM248 -463c4 18 7 38 7 57c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c36 -33 71 -74 94 -122z", down4: "M179 646c-4 8 -17 30 -18 33l-4 10c0 3 2 5 5 5s7 -2 13 -7c23 -33 46 -81 66 -132c22 -57 35 -125 35 -163c0 -104 -60 -183 -122 -241c-63 -59 -57 -53 -61 -56c-38 -34 -63 -95 -71 -95h-22v190c40 7 69 11 87 16c88 27 168 95 168 200c0 30 -12 89 -30 138c-17 47 -31 73 -46 102z", down2: "M216 730c-5 8 -10 13 -11 16l-4 10c0 3 2 5 5 5s7 -2 13 -7c35 -42 57 -101 57 -172c0 -34 -6 -65 -17 -94c10 -31 17 -64 17 -96c0 -104 -60 -183 -122 -241c-63 -59 -57 -53 -61 -56c-38 -34 -63 -95 -71 -95h-22v190v190c40 7 69 11 87 16c116 36 175 111 175 197c0 44 -15 91 -46 137zM248 463c-23 -48 -58 -89 -94 -122c-63 -59 -57 -53 -61 -56c-30 -27 -44 -71 -53 -88c20 3 36 6 47 9c88 27 168 95 168 200c0 19 -3 39 -7 57z", figures: { 1: [316, "M68 -250v36c23 0 40 6 49 18c8 14 12 33 12 57v250l-82 -129l-27 13l107 255h128v-394c0 -24 5 -42 14 -53s25 -17 47 -17v-36h-248z"], 2: [422, "M124 -185c-18 0 -55 -14 -65 -65h-36l-3 30c0 25 6 45 18 63c11 19 22 30 39 43l121 82l37 29c15 11 27 29 38 54c12 24 18 47 18 70c0 40 -19 88 -94 88c-25 0 -32 0 -50 -8c-14 -5 -23 -12 -26 -22c3 -9 7 -15 10 -18l24 -17c12 -7 17 -11 27 -21c5 -7 7 -16 7 -27c0 -12 0 -57 -79 -74c-30 0 -76 26 -76 94c0 66 81 135 197 135c72 0 181 -32 181 -150c0 -53 -32 -95 -113 -133l-91 -41c-26 -11 -45 -23 -57 -37l49 7c84 0 115 -41 148 -41c20 0 33 20 39 61h35c0 -152 -68 -168 -114 -168c-17 0 -65 0 -79 7h10l-28 17c-49 37 -69 40 -87 42z"], 3: [392, "M208 250c97 0 177 -52 177 -116c0 -69 -40 -111 -118 -125c56 -5 125 -44 125 -116c0 -31 -10 -57 -31 -78c-19 -21 -45 -38 -78 -49l-50 -11c-15 -3 -36 -7 -55 -7c-50 0 -86 16 -113 38c-16 10 -23 18 -34 34c-7 13 -11 25 -11 38c0 43 27 83 68 83l3 -2c61 0 75 -42 75 -70c0 -19 -24 -42 -26 -57c7 -17 20 -25 37 -25c44 0 94 29 94 78c0 75 -34 125 -138 125v36c84 0 131 22 131 98c0 54 -37 88 -87 88c-26 0 -43 -7 -51 -22c15 -22 44 -16 44 -70c0 -37 -37 -62 -71 -62c-22 0 -69 15 -69 76c0 79 101 116 178 116z"], 4: [407, "M20 -78c84 97 114 180 134 329h170c-13 -32 -82 -132 -99 -151l-84 -97c-33 -36 -59 -63 -80 -81h162v102l127 123v-225h57v-39h-57v-34c0 -43 19 -65 57 -65v-34h-244v36c48 0 60 26 60 70v27h-203v39z"], 6: [402, "M284 -91c0 37 -28 92 -67 92c-35 0 -65 -54 -65 -111c0 -52 22 -104 68 -104c47 0 64 68 64 123zM230 214c-36 0 -90 -33 -90 -184l2 -36c40 24 81 36 120 36c80 0 140 -48 140 -121c0 -99 -99 -159 -182 -159c-160 0 -200 173 -200 244c0 21 2 43 7 71l10 35c26 85 73 115 98 126c41 19 74 24 103 24c93 0 142 -63 142 -105c0 -58 -52 -72 -73 -72c-33 0 -59 24 -65 35c-3 5 -6 14 -7 25l11 30c6 15 9 27 9 35c0 11 -9 16 -25 16z"], 8: [384, "M195 -214c76 0 88 58 90 68c0 34 -35 60 -57 73l-52 29c-21 10 -32 17 -34 20c-39 -33 -58 -54 -62 -92c5 -23 23 -98 115 -98zM301 135c0 61 -72 76 -113 76c-40 0 -77 -17 -77 -51c3 -21 15 -38 26 -50c17 -15 33 -26 48 -34l65 -28c34 27 51 56 51 87zM176 -250c-57 0 -166 26 -166 132c0 47 30 86 89 116c-33 15 -79 60 -79 119c0 79 85 132 178 132h18c5 0 21 1 28 -1c25 0 126 -30 126 -110c0 -37 -23 -76 -69 -116c43 -25 83 -71 83 -119c0 -101 -118 -153 -208 -153z"], 9: [405, "M139 107c0 -51 22 -104 66 -104c38 0 64 48 64 110c0 50 -31 100 -64 100c-40 0 -66 -56 -66 -106zM114 -74c40 0 72 -27 72 -65c0 -8 -3 -19 -9 -34l-7 -16l-5 -15c2 -8 12 -12 31 -12c56 0 84 73 84 219c-32 -24 -71 -36 -119 -36c-29 0 -56 6 -79 20c-51 26 -57 78 -62 108c0 64 56 155 188 155c158 0 197 -151 197 -237c0 -145 -92 -263 -207 -263c-109 0 -155 68 -155 101c0 46 33 75 71 75z"] } };
  var SG_AFTER = { 64: 13.4, 28: 8.2, 14: 5.4, 7: 3.6, 48: 9.5, 32: 7.4, 24: 7.4, 16: 5.8, 12: 4.9, 8: 3.8, 6: 3.4, 4: 2.6, 3: 2.4, 2: 1.9, 1.5: 2.3, 1: 1.9, 0.5: 1.9 }, SG_SHARPS = [8, 5, 9, 6, 3, 7, 4], SG_FLATS = [4, 7, 3, 6, 2, 5, 1], SG_DRUMS = { kick: 1, snare: 5, hihat: 9 };
  function sgSign(a) { return a === 0 ? "♮" : signOf(a); }
  function sgWidth(a) { return { "♯": 0.79, "♭": 0.79, "♮": 0.63, "×": 1.03, "♭♭": 1.4 }[sgSign(a)]; }
  // sgPlan(score): per bar its entries with all that does not depend on the line they come to stand on: signs (the key and the bar remember), stem, beams, and how much room each needs (before, after).
  function sgPlan(s) {
    var keyed = [0, 0, 0, 0, 0, 0, 0], held = [], n = 0, m = s.bars.reduce(function (t, b) { return t + b.length; }, 0);
    (s.fifths > 0 ? SG_SHARPS : SG_FLATS).slice(0, Math.abs(s.fifths)).forEach(function (p) { keyed[(p + 2) % 7] = s.fifths > 0 ? 1 : -1; });
    function fresh(e, i) { return { e: e, index: i, heads: [], left: 0, right: e.rest ? (e.whole ? 1.2 : srPlain(e.len) < 1 ? 1.8 : srPlain(e.len) < 2 ? 1.4 : 1.1) : e.len >= 32 ? 1.62 : 1.26 }; }
    // The beams of a bar, and the room each entry needs.
    function ready(bar, list, up) {
      var beams = srBeams(bar, s.time).map(function (run) { return run.map(function (i) { return list[i]; }); });
      beams.forEach(function (run) { var low = Math.min.apply(null, run.map(function (o) { return o.low; })), high = Math.max.apply(null, run.map(function (o) { return o.high; })); run.forEach(function (o) { o.up = up || low + high < 8; o.beamed = true; }); });
      list.forEach(function (o) { var L = o.e.len; if (L < 8 && !o.beamed && !o.e.rest && o.up) o.right += srDots(L) ? 0.9 : 0.95; if (!o.e.whole) o.right += [0, 0.7, 1.45][srDots(L)]; });
      return { list: list, beams: beams, least: list.map(function (o, i) { var next = list[i + 1]; return Math.max(SG_AFTER[o.e.len] || 6, o.right + 0.35 + (next ? next.left : 0.5)); }) };
    }
    return s.bars.map(function (bar, at) {
      var known = {}, list = bar.map(function (e) {
        var o = fresh(e, n++), taken = [];
        e.notes.forEach(function (nt) { o.heads.push({ note: nt, pos: staffPos(nt.midi, nt), aside: 0, sign: null }); });
        o.heads.forEach(function (h) { var was = known[h.pos] === undefined ? keyed[h.note.l] : known[h.pos]; h.sign = held.indexOf(h.note.midi) < 0 && was !== h.note.a; if (h.sign) known[h.pos] = h.note.a; });
        held = e.tie ? e.notes.map(function (q) { return q.midi; }) : [];
        if (!e.rest) {
          o.low = o.heads[0].pos; o.high = o.heads[o.heads.length - 1].pos; o.up = o.low + o.high < 8;
          (o.up ? o.heads : o.heads.slice().reverse()).forEach(function (h, i, all) { if (i && Math.abs(h.pos - all[i - 1].pos) === 1 && !all[i - 1].aside) h.aside = o.up ? 1.156 : -1.156; });
          if (o.heads.some(function (h) { return h.aside > 0; })) o.right += 1.156; if (o.heads.some(function (h) { return h.aside < 0; })) o.left = 1.156;
          var signed = o.heads.filter(function (h) { return h.sign; }).reverse(), base = o.left; if (signed.length > 2) signed.splice(1, 0, signed.pop());
          signed.forEach(function (h) { var c = 0; while (taken.some(function (t) { return t.c === c && Math.abs(t.pos - h.pos) < 6; })) c++; taken.push({ c: c, pos: h.pos }); h.column = base + 0.25 + 0.95 * c; o.left = Math.max(o.left, h.column + sgWidth(h.note.a)); });
        }
        return o;
      });
      var b = ready(bar, list), size = 32 * s.time.n / s.time.d, start = size * at, under = null;
      if (s.drums) {
        b.under = under = ready(s.drums[at], s.drums[at].map(function (e) { var o = fresh(e, m++), all = e.hits.map(function (h) { return SG_DRUMS[h]; }).sort(function (p, q) { return p - q; }); o.up = true; o.low = all[0]; o.high = all[all.length - 1]; o.heads = all.map(function (p) { return { pos: p, aside: 0, sign: null, cross: p === 9 }; }); return o; }), true);
      }
      // The columns of the bar: one an entry; with drums one from each start on either staff to the next, as wide as the entries of both need it.
      b.cells = under ? sgCells([b, under], size) : list.map(function (o, i) { return { at: o.e.at, len: o.e.len, w: b.least[i] }; });
      // The chord names of the bar; notes stand further apart where two names would touch.
      b.names = s.names.filter(function (c) { return c.at >= start && c.at < start + size; }).map(function (c) { return { at: c.at - start, text: sgName(c.text), typing: c.typing }; });
      b.names.forEach(function (c, i) {
        var to = b.names[i + 1] ? b.names[i + 1].at : size, more = (1.14 * c.text.length + 0.6) / (sgSpot(b, to) - sgSpot(b, c.at));
        if (more > 1) b.cells.forEach(function (l) { if (l.at < to && l.at + l.len > c.at) l.w *= more; });
      });
      [b, under].forEach(function (p) { if (p) p.least = p.list.map(function (o) { return sgWide(b.cells, o.e); }); });
      return b;
    });
  }
  function sgWide(cells, e) { return cells.reduce(function (t, l) { return l.at >= e.at && l.at < e.at + e.len ? t + l.w : t; }, 0); }
  function sgCells(parts, size) {
    var starts = [], all = [], cells;
    parts.forEach(function (p) { p.list.forEach(function (o, i) { if (starts.indexOf(o.e.at) < 0) starts.push(o.e.at); all.push({ e: o.e, w: p.least[i] }); }); }); starts.sort(function (a, b) { return a - b; });
    cells = starts.map(function (t, i) { return { at: t, len: (i + 1 < starts.length ? starts[i + 1] : size) - t, w: 0 }; });
    all.sort(function (a, b) { return a.e.len - b.e.len; }).forEach(function (a) { var more = a.w - sgWide(cells, a.e); if (more > 0) cells.forEach(function (l) { if (l.at >= a.e.at && l.at < a.e.at + a.e.len) l.w += more * l.len / a.e.len; }); });
    return cells;
  }
  function sgName(t) { return t.replace("#", "♯").replace(/^(.)b/, "$1♭"); }
  // How far into a bar the time t (from its start) stands, in spaces.
  function sgSpot(b, t) { for (var x = 0, i = 0; i < b.cells.length; i++) { var l = b.cells[i]; if (t < l.at + l.len) return x + l.w * (t - l.at) / l.len; x += l.w; } return x; }
  function engrave(score, lit) {
    var u = 2 * ST.half, W = ST.width / u, plan = sgPlan(score), signs = Math.abs(score.fifths), keySigns = (score.fifths > 0 ? SG_SHARPS : SG_FLATS).slice(0, signs), time = [String(score.time.n).split(""), [String(score.time.d)]], rows = [], entries = [], struck = [], top = 0.6;
    function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }
    function wide(figures) { return sum(figures.map(function (f) { return SG.figures[f][0]; })) / 250; }
    var timeWidth = Math.max(wide(time[0]), wide(time[1])), noteAt = function (first) { return (signs ? 3.98 + signs : 3.3) + (first ? 0.75 + timeWidth : 0) + 1.6; }, need = function (b, first) { return (first ? 0 : 1.05) + b.list[0].left + sum(b.least); };
    // A bar that has no room on a line of its own: the whole drawing gets as much smaller as it takes.
    var most = Math.max.apply(null, plan.map(function (b, i) { return noteAt(i === 0) + need(b, true); })); if (most > W) { sizeStaff(ST.half * W / most); if (FIT) FIT = { half: 0, at: ST.half }; u = 2 * ST.half; W = ST.width / u; }
    plan.forEach(function (b) {
      var row = rows[rows.length - 1]; if (!row || row.start + row.need + need(b, false) > W) { row = { start: noteAt(!rows.length), need: 0, bars: [] }; rows.push(row); }
      row.need += need(b, !row.bars.length); row.bars.push(b);
    });
    while (staff.firstChild) staff.removeChild(staff.firstChild);
    rows.forEach(function (row, r) {
      var g = el("g", { "class": "system" }, staff), ruled = el("g", {}, g), stretch = (W - row.start) / row.need, hi = 10, lo = -3, x = row.start; if (r === rows.length - 1) stretch = Math.min(stretch, 1.25);
      // From here x is in spaces from the left, a position (pos) in half spaces from the bottom line, as everywhere in the block.
      function X(v) { return +(v * u).toFixed(2); }
      function Y(pos) { return +((8 - pos) * ST.half).toFixed(2); }
      function seen(pos) { hi = Math.max(hi, pos); lo = Math.min(lo, pos); }
      function rule(cls, x1, p1, x2, p2, parent) { return line(cls, X(x1), Y(p1), X(x2), Y(p2), parent); }
      function filled(tag, cls, a, parent) { a["class"] = cls; a.style = "fill:var(--ink);stroke:none"; return el(tag, a, parent); }
      function shape(cls, d, at, pos, parent) { return filled("path", cls, { d: outline(d, u / 250), transform: "translate(" + X(at) + " " + Y(pos) + ")" }, parent); }
      function mark(cls, a, right, pos, parent) { if (STYLE.shapes) { signAt(cls, sgSign(a), X(right), Y(pos), parent); return; } el("text", { "class": cls, x: X(right - 0.4), y: Y(pos) + STYLE.signDy, "text-anchor": "middle" }, parent).textContent = sgSign(a); }
      function dot(at, pos, parent) { filled("circle", "dot", { cx: X(at), cy: Y(pos), r: X(0.2) }, parent); }
      function stem(o, end) { rule("stem", o.stemX, o.up ? o.low + 0.3 : o.high - 0.3, o.stemX, end, o.g); seen(end); }
      if (STYLE.shapes) shape("clef", STYLE.shapes.clef, 0.5, 2, g); else el("path", { "class": "clef", d: CLEF_D, transform: "translate(" + X(0.5) + " " + Y(2) + ") scale(" + CLEF_SCALE + " " + -CLEF_SCALE + ")" }, g);
      keySigns.forEach(function (p, k) { mark("acc sig", score.fifths > 0 ? 1 : -1, 4.87 + k, p, g); });
      function meter(into) { if (!r) time.forEach(function (figures, k) { var at = row.start - 1.6 - timeWidth + (timeWidth - wide(figures)) / 2; figures.forEach(function (f) { shape("time", SG.figures[f][1], at, k ? 2 : 6, into); at += SG.figures[f][0] / 250; }); }); }
      meter(g);
      // The entries of a bar take their places from x on; where the last one ends is given back.
      function seat(part, x, from, into, all) {
        part.list.forEach(function (o, i) { o.x = o.from = x; o.row = r; o.g = el("g", { "class": "entry" + (lit && lit(o.index) ? " sounding" : ""), "data-index": o.index }, into); all.push(o); x += part.least[i] * stretch; o.to = x; });
        if (part.list[0].e.whole) part.list[0].x = (from + x) / 2 - 0.6; return x;
      }
      row.bars.forEach(function (b, bi) {
        b.from = x; b.start = x + ((bi ? 1.05 : 0) + b.list[0].left) * stretch; x = b.end = seat(b, b.start, b.from, g, entries); rule("barline", x, 0, x, 8, g);
      });
      for (var p = 0; p <= 8; p += 2) rule("staffline", 0, p, x, p, ruled);
      row.end = x; row.g = g; row.X = X; row.Y = Y;
      function strokes(b, into) {
        b.list.forEach(function (o) {
          var e = o.e, L = e.len, dotted = e.whole ? 0 : srDots(L), plain = e.whole ? 32 : srPlain(L), kind = L >= 32 ? "whole" : L >= 16 ? "half" : "quarter", flagged = !e.rest && L < 8 && !o.beamed, spots = [];
          if (e.rest) { o.g.setAttribute("data-rest", L); shape("rest", SG["rest" + plain], o.x, plain === 32 ? 6 : 4, o.g); if (dotted) dot(o.x + { 32: 1.75, 16: 1.75, 8: 1.72, 4: 1.6, 2: 1.8, 1: 2.1 }[plain], 5, o.g); return; }
          o.w = STYLE.shapes ? STYLE.shapes[kind][0] / 250 : 1.27; o.stemX = o.x + (o.up ? 1.205 : 0.05);
          ledgersOf(o.low).concat(ledgersOf(o.high)).filter(function (q, i, all) { return all.indexOf(q) === i; }).forEach(function (q) { rule("ledger", o.x + o.w / 2 - 1.07, q, o.x + o.w / 2 + 1.07, q, o.g); });
          o.heads.forEach(function (h) {
            if (h.cross) cross(o.x + o.w / 2, h.pos, L, o.g); else head({ "class": "head" + (kind === "quarter" ? " solid" : ""), "data-len": L, "data-pos": h.pos }, X(o.x + h.aside + o.w / 2), Y(h.pos), o.g, kind);
            if (h.sign) mark("acc", h.note.a, o.x - h.column, h.pos, o.g); seen(h.pos + (h.sign ? 3.5 : 1)); seen(h.pos - (h.sign ? 3 : 1));
            if (dotted) { var at = h.pos % 2 ? h.pos : h.pos + 1; while (spots.indexOf(at) >= 0) at -= 2; spots.push(at); for (var n = 0; n < dotted; n++) dot(o.x + 0.75 * n + (flagged && o.up ? 2.63 : o.w + 0.5) + (o.up && o.heads.some(function (k) { return k.aside; }) ? 1.156 : 0), at, o.g); }
          });
          if (L >= 64) o.heads.forEach(function (h) { [-0.25, o.w + 0.25].forEach(function (at) { rule("breve", o.x + h.aside + at, h.pos - 1.3, o.x + h.aside + at, h.pos + 1.3, o.g).setAttribute("style", "stroke:var(--ink);stroke-width:" + X(0.2)); }); });
          if (L >= 32 || o.beamed) return;
          // The stem: 3.5 spaces past the last head, less when that head is past the middle (3 at the least), and always to the middle line.
          var tip = o.up ? o.high : 8 - o.low, end = Math.max(tip + 7 - Math.max(0, Math.min(3, tip - 3)) / 3, flagged && L < 4 ? (o.up ? 5 : 4.5) : 4); if (flagged && plain < 2 && !o.up) end = Math.max(tip + 7 + (tip > 3 ? 2 / 3 : 0.5), 4.5); if (!o.up) end = 8 - end; stem(o, end);
          if (flagged) { var f = shape("flag", SG[(o.up || plain < 2 ? "up" : "down") + plain], o.x + (o.up ? 1.155 : 0), end, o.g); if (!o.up && plain < 2) f.setAttribute("transform", f.getAttribute("transform") + " scale(1 -1)"); }
        });
        b.beams.forEach(function (run) {
          // near: each note's last head, in spaces from the line where the stems start (the bottom line for stems up, the top line for stems down); start: the outer edge of the beam over the first stem; slope: how far it climbs to the last.
          var up = run[0].up, n = run.length, near = run.map(function (o) { return (up ? o.high : 8 - o.low) / 2; }), beams = function (o) { var p = srPlain(o.e.len); return p > 2 ? 1 : p > 1 ? 2 : p > 0.5 ? 3 : 4; }, more = Math.max.apply(null, run.map(beams)), a = near[0], z = near[n - 1], first = run[0].stemX, width = run[n - 1].stemX - first, d = up ? -1 : 1;
          var bulge = near.slice(1, -1).some(function (v) { return v >= Math.max(a, z); }), even = near.every(function (v, i) { return !i || (v - near[i - 1]) * (z - a) > 0; }), flat = n === 3 && a - z === 1 && run[0].e.len > 3 && run[1].e.len < 4 && run[2].e.len < 4, slope = z === a || bulge || flat ? 0 : n === 2 || !even && Math.abs(z - a) < 1.5 ? 0.25 : !even ? 1 : Math.abs(z - a) >= 3 ? 2 : Math.min(1, Math.abs(z - a)); if (z < a) slope = -slope;
          var start = Math.ceil(Math.max.apply(null, near.map(function (v, i) { return Math.max(v + (v % 1 ? 3.5 : 3.25) - (v >= 2.5 && more < 3 ? 0.5 : 0) + (more < 3 ? 0 : v % 1 ? more - 2 : more - 2.25), 2) - slope * (run[i].stemX - first) / width; })) * 4 - 0.01) / 4;
          function edge(at) { var v = 2 * (start + slope * (at - first) / width); return up ? v : 8 - v; }
          function beam(x1, x2, level) {
            var off = d * (more > 3 ? 5 / 3 : 1.5) * level, corners = [[x1, edge(x1) + off], [x2, edge(x2) + off], [x2, edge(x2) + off + d], [x1, edge(x1) + off + d]]; corners.forEach(function (c) { seen(c[1]); });
            filled("polygon", "beam", { "data-level": level, points: corners.map(function (c) { return X(c[0]) + "," + Y(c[1]); }).join(" ") }, into);
          }
          run.forEach(function (o) { stem(o, edge(o.stemX) + d * 0.2); });
          beam(first - 0.05, run[n - 1].stemX + 0.05, 0);
          // The second beam, of the sixteenths of one beat, and the third and fourth of what is shorter; one alone gets a stub, a head wide, towards the note it shares the beat with.
          for (var k = 1; k < more; k++) for (var i = 0; i < n; i++) {
            if (beams(run[i]) <= k) continue; var j = i, at = run[i].stemX; while (j + 1 < n && beams(run[j + 1]) > k && Math.floor(run[j + 1].e.at / 8) === Math.floor(run[i].e.at / 8)) j++;
            if (j > i) beam(at - 0.05, run[j].stemX + 0.05, k); else if (i && run[i].e.at % (8 >> k)) beam(at - 1.206, at + 0.05, k); else beam(at - 0.05, at + 1.206, k); i = j;
          }
        });
      }
      // The hi-hat: a cross; from a half note on its middle is open.
      function cross(at, pos, L, into) {
        var w = 0.52, h = 1, i = 0.24, k = 0.46, a = function (x, y) { return X(at + x) + " " + Y(pos + y); }, open = L >= 16;
        el("path", { "class": "head cross", "data-len": L, "data-pos": pos, d: open ? "M" + a(-i - 0.14, 0) + "L" + a(0, k + 0.28) + "L" + a(i + 0.14, 0) + "L" + a(0, -k - 0.28) + "Z" + [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(function (q) { return "M" + a(q[0] * w, q[1] * h) + "L" + a(q[0] * 0.2, q[1] * 0.38); }).join("") : "M" + a(-w, h) + "L" + a(w, -h) + "M" + a(-w, -h) + "L" + a(w, h), style: "fill:none;stroke-width:" + X(0.2) }, into);
      }
      row.bars.forEach(function (b) { strokes(b, g); });
      var over = hi + 1.6; row.bars.forEach(function (b) { b.names.forEach(function (c) { seen(over + 3.2); el("text", { "class": "chord" + (c.typing ? " typing" : ""), x: X(b.start + sgSpot(b, c.at) * stretch), y: Y(over), style: "font-size:" + X(1.9) + "px;font-weight:600;stroke:none;fill:var(" + (c.typing ? "--accent" : "--ink") + ")" }, g).textContent = c.text; }); });
      var split = 0;
      if (score.drums) {
        var was = [hi, lo], under = row.under = el("g", { "class": "drums" }, g), down; hi = 10; lo = -3;
        for (p = 0; p <= 8; p += 2) rule("staffline", 0, p, x, p, under);
        [1.25, 2.05].forEach(function (at) { filled("rect", "clef", { x: X(at), y: Y(6), width: X(0.45), height: X(2) }, under); }); meter(under);
        row.bars.forEach(function (b) { seat(b.under, b.start, b.from, under, struck); }); row.bars.forEach(function (b) { strokes(b.under, under); });
        // How far under the staff it stands: a space and a half between what is lowest there and highest here, seven and a half at the least.
        down = Math.max(15, hi - was[1] + 1.5); under.setAttribute("transform", "translate(0 " + X(down / 2) + ")"); split = (was[1] + hi - down) / 2; [0].concat(row.bars.map(function (b) { return b.end; })).forEach(function (at, i) { rule("barline", at || 0.06, -down, at || 0.06, i ? 0 : 8, g); });
        lo -= down; hi = was[0];
      }
      var y = top * u + (hi + 1.4 - 8) * ST.half; g.setAttribute("transform", "translate(0 " + y.toFixed(2) + ")"); row.top = top * u; row.split = y + (8 - split) * ST.half; top = (y + (9.4 - lo) * ST.half) / u; row.bottom = top * u;
    });
    // Ties: in a chord the upper heads' above, the lower ones' below; the middle head's, and a note's of its own, on the side away from the stem; it keeps clear of a dot; over the end of a line in two parts.
    entries.forEach(function (o, i) {
      if (!o.e.tie) return; var next = entries[i + 1];
      o.heads.forEach(function (h, k) {
        if (!next.heads.some(function (q) { return q.note.midi === h.note.midi; })) return;
        var half = 2 * k - o.heads.length + 1, side = half > 0 || (!half && !o.up) ? 1 : -1, outer = !o.heads[k + side], dotted = srDots(o.e.len) > 0, from = o.x + h.aside + o.w + 0.25 + (dotted && !outer ? 0.75 : 0), lift = dotted && outer ? (h.pos % 2 ? 0.744 : side > 0 ? 1.744 : 0) : 0;
        function arc(row, x1, x2) { var w = (x2 - x1) * 0.26, p = h.pos + side * (0.5 + lift), at = function (x, q) { return row.X(x) + " " + row.Y(q); }; el("path", { "class": "tie", d: "M" + at(x1, p) + "C" + at(x1 + w, p + side * 1.18) + " " + at(x2 - w, p + side * 1.18) + " " + at(x2, p) + "C" + at(x2 - w, p + side * 1.72) + " " + at(x1 + w, p + side * 1.72) + " " + at(x1, p), style: "fill:var(--ink);stroke:none" }, row.g); }
        if (next.row === o.row) arc(rows[o.row], from, next.x - 0.25); else { arc(rows[o.row], from, Math.max(rows[o.row].end - 0.3, from + 1)); arc(rows[next.row], next.x - 1.6, next.x - 0.25); }
      });
    });
    staff.setAttribute("viewBox", "0 0 " + ST.width + " " + (top * u).toFixed(2)); nameIt(staff, "staff-name", srWords(score));
    return entries.concat(struck).map(function (o, i) { var row = rows[o.row], low = i >= entries.length; return { g: o.g, system: low ? row.under : row.g, x: row.X(o.from), left: row.X(o.from - o.left - 0.4), right: row.X(o.e.whole ? o.to - 0.4 : Math.min(o.to - 0.2, o.from + o.right + 0.4)), end: row.X(o.to), top: low ? row.split : row.top, bottom: score.drums && !low ? row.split : row.bottom }; });
  }
  // ==== score engraver END ========================================================================================================================
