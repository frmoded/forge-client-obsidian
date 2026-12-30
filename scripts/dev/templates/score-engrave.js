  // ==== score reader BEGIN (2026-12-24-1288) ====================================================================================================
  // Pure (goal e, stage e1). THE DATA MODEL, one family with the lane note of 1262. A score: { kind: "score", key: "G major", tempo_bpm: 100, time: { n: 3, d: 4 }, notes: [{ pitch: "F#4", length: "3/8", tie: true, voice: 1 }, { pitch: ["C4", "E4"], length: "1/4" }, { rest: true, length: "1/8" }] }.
  // length: a part of a whole note. tie: held into the next entry, which has the same pitch. The lane note ({ kind: "chord_lane", key, tempo_bpm, chords: [{ chord: "Gb", beats: 4 }] }) is read too: a beat is a quarter, a chord its three notes.
  // A score may have the lane's list too, `chords`, beside its notes (1307): chord names over the staff, one after the other from the start, { rest: true, beats: 2 } where there is none; a beat is a quarter there too, and 1.5 is allowed (6/8).
  // And `drums` (1307a), beside its notes too: { hits: ["kick", "hihat"], length: "1/8" } or { rest: true, length: "1/8" }, one after the other from the start; the names are those of a bar note (kick, snare, hihat). They end with the notes at the latest.
  // More staves and voices (1320b): `clef`: "treble" (none said), "bass", "alto" or "tenor", or a list of them, one a staff from the top; a note may say its `staff` (1 to 4, none: 1) and its `voice` (1 or 2, none: 1). The entries of one voice of one staff stand one after the other from the start, whatever stands between them in the list. Drums may stand alone: no notes, one staff.
  // Marks around the notes (1320d): an entry may say `dyn`: "pp" to "ff", the loudness from there on, on its staff; `hairpin`: "<" or ">", on every entry under it, so that neighbours with the same one are under one; `slur`: true, on every note but the last one under it: slurred into the next, as a tie is held into it.
  // `changes`: another key or time from a bar on (bars counted from 1, bar 2 at the least, in order): [{ bar: 3, key: "D major", time: { n: 3, d: 4 } }], one of the two or both. One after the last bar is not there. 1322b: `clef` too, another clef from that bar on: a name (the first staff's), or a list of them, one a staff from the top, null where nothing changes.
  // grid: where the bars are: a list of stretches with one time and one key. srBarOf(grid, k): bar k (from 0): { k, at, size, time, fifths, fresh }, fresh: what changes there, { key, time }, or null; srBarAt(grid, t): the bar the time t is in.
  // srClef(score, staff, k): the clef a staff has in bar k.
  // srLoud(score): a function (staff, t): how loud a note there is, in steps from mf (pp -3 to ff 2); srGain: how much of the sound that is.
  // srRead(o): { time, fifths, minor, tempo, bars, staves, names, drums } or { error: one plain sentence }. bars: a list of entries { at, len, notes, tie, rest, whole }: at and len in 32nds of a whole note from the start of the bar; an entry that goes over a bar line, or has no sign of its own (5/8), is cut in pieces that are tied; the last bar is filled with rests. notes: { l, a, pc, midi } from low to high. names: { at, len, text, notes }, at from the start of the score. drums: null, or bars as those of the notes, each entry with `hits` for its notes; a hit is not tied: where its length is cut, a rest follows. staves: [{ clef, voices: [bars] or [bars, bars of the second voice] }] from the top, the drums not among them; `bars` are those of the first voice of the first one. A bar of a second voice with no note in it is `quiet`: it is not drawn.
  // srParts(score): every line of music in the order it is drawn and counted: [{ staff, voice, clef, bars }], a quiet bar as []; the drums last ({ drums: true }).
  var SR_TIMES = ["2/2", "4/2", "2/4", "3/4", "4/4", "3/8", "6/8", "9/8", "12/8"], SR_SIGNS = [64, 48, 32, 28, 24, 16, 14, 12, 8, 7, 6, 4, 3, 2, 1.5, 1, 0.5], SR_NAMES = { 64: "breve", 28: "double dotted half", 14: "double dotted quarter", 7: "double dotted eighth", 1.5: "dotted 32nd", 1: "32nd", 0.5: "64th", 48: "dotted whole", 32: "whole", 24: "dotted half", 16: "half", 12: "dotted quarter", 8: "quarter", 6: "dotted eighth", 4: "eighth", 3: "dotted sixteenth", 2: "sixteenth" };
  var SR_PC = [0, 2, 4, 5, 7, 9, 11], SR_FIFTHS = [0, 2, 4, -1, 1, 3, 5], SR_KINDS = { "": [4, 7], m: [3, 7], dim: [3, 6], aug: [4, 8] }, SR_DRUMS = { kick: "kick", snare: "snare", hihat: "hi-hat" };
  var SR_CLEFS = { treble: 0, bass: 12, alto: 6, tenor: 8 };          // how much further up a note stands than with a treble clef, in half spaces
  var SR_DYNS = ["pp", "p", "mp", "mf", "f", "ff"], SR_DYN_WORDS = { pp: "pianissimo", p: "piano", mp: "mezzo piano", mf: "mezzo forte", f: "forte", ff: "fortissimo" };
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
  function srTime(t) { var name = t.n + "/" + t.d; return SR_TIMES.indexOf(name) < 0 ? "There is no time signature \"" + name + "\" here. There are: " + SR_TIMES.join(", ") + "." : null; }
  function srKey(t) {          // { name, minor, fifths } or { error }
    var key = /^([A-G])([#b♯♭]?)(m| major| minor|)$/.exec(String(t).trim()), minor, fifths; if (!key) return { error: "There is no key \"" + t + "\": write a letter from A to G, with # or b, then m for minor (G, Bb, F#m)." };
    minor = key[3] === "m" || key[3] === " minor"; fifths = SR_FIFTHS["CDEFGAB".indexOf(key[1])] + (key[2] ? (/[#♯]/.test(key[2]) ? 7 : -7) : 0) - (minor ? 3 : 0);
    if (Math.abs(fifths) > 7) return { error: "The key \"" + t + "\" would need more than seven signs: choose its other name." };
    return { name: key[1] + (key[2] ? (/[#♯]/.test(key[2]) ? "♯" : "♭") : ""), minor: minor, fifths: fifths };
  }
  function srNoClef(list, gaps) { var bad = list.filter(function (c) { return !(gaps && c === null) && !SR_CLEFS.hasOwnProperty(c); }); return bad.length ? "There is no clef \"" + bad[0] + "\" here. There are: " + Object.keys(SR_CLEFS).join(", ") + "." : null; }
  function srGrid(time, key, changes) {          // or { error }
    var error = srTime(time), k = srKey(key), out; if (error || k.error) return { error: error || k.error }; out = [{ k: 0, at: 0, size: 32 * time.n / time.d, time: time, key: k, fifths: k.fifths, clef: [], fresh: null }];
    (changes || []).forEach(function (c, i) {
      if (error) return; c = c || {}; var last = out[out.length - 1], bar = c.bar - 1, t = c.time || last.time, who = "Change " + (i + 1), clef = c.clef === undefined ? [] : [].concat(c.clef); k = c.key === undefined ? last.key : srKey(c.key);
      if (!(bar >= 1) || bar % 1 || bar <= last.k) error = who + " must say its bar: 2 at the least, and one after the other."; else if (c.key === undefined && !c.time && !clef.length) error = who + " must say a key, a time or a clef."; else error = k.error || srTime(t) || srNoClef(clef, true);
      if (!error) out.push({ k: bar, at: last.at + (bar - last.k) * last.size, size: 32 * t.n / t.d, time: t, key: k, fifths: k.fifths, clef: clef, fresh: { key: k.name !== last.key.name || k.minor !== last.key.minor, time: t.n !== last.time.n || t.d !== last.time.d } });
    }); return error ? { error: error } : out;
  }
  function srBarOf(grid, k) { for (var i = grid.length - 1; i && grid[i].k > k;) i--; var g = grid[i]; return { k: k, at: g.at + (k - g.k) * g.size, size: g.size, time: g.time, key: g.key, fifths: g.fifths, fresh: g.k === k ? g.fresh : null }; }
  function srClef(s, staff, k) { return s.grid.reduce(function (now, g) { return g.k <= k && g.clef[staff] || now; }, s.staves[staff].clef); }
  function srBarAt(grid, t) { for (var i = grid.length - 1; i && grid[i].at > t;) i--; return srBarOf(grid, grid[i].k + Math.floor((t - grid[i].at) / grid[i].size)); }
  function srUp(grid, t) { var g = srBarAt(grid, t); return g.at === t ? t : g.at + g.size; }          // the bar line at or after a time
  function srMark(e, who, next) {          // what is wrong with the marks of an entry, or null
    return e.dyn !== undefined && (e.rest || SR_DYNS.indexOf(e.dyn) < 0) ? who + (e.rest ? " is a rest: a dynamic stands under a note." : ": there is no dynamic \"" + e.dyn + "\" here: write pp, p, mp, mf, f or ff.") : e.hairpin !== undefined && e.hairpin !== "<" && e.hairpin !== ">" ? who + ": a hairpin is written \"<\" or \">\"." : e.slur && (e.rest || !next || next.rest) ? who + " has a slur, but no note comes right after it." : null;
  }
  function srRead(o) {
    var time = o.time || { n: 4, d: 4 }, grid = srGrid(time, o.key === undefined ? "C major" : o.key, o.changes), lane = Array.isArray(o.chords) && !Array.isArray(o.notes), list = lane ? o.chords : o.notes, error = null, clefs = o.clef === undefined ? [] : [].concat(o.clef), rows = [], alone = !lane && !Array.isArray(o.notes) && Array.isArray(o.drums) && o.drums.length > 0;
    if (grid.error) return { error: grid.error };
    var c, bad = srNoClef(clefs); if (bad) return { error: bad };
    if (clefs.length > 4) return { error: "A score has four staves at the most, and the drums." };
    if (alone) list = []; else if (!Array.isArray(list) || !list.length) return { error: "The score has no notes." };
    function row(staff, voice) { var v = rows[staff - 1] = rows[staff - 1] || []; return v[voice - 1] = v[voice - 1] || []; }
    list.forEach(function (e, i) {
      if (error) return; e = e || {};
      var on = e.staff === undefined ? 1 : e.staff, voice = e.voice === undefined ? 1 : e.voice, who = (lane ? "Chord " : "Note ") + (i + 1), len = lane ? (e.beats >= 1 && e.beats <= 16 && e.beats % 1 === 0 ? 8 * e.beats : 0) : srLength(e.length), names = e.rest ? [] : lane ? [e.chord] : [].concat(e.pitch), notes = lane && !e.rest ? srChord(e.chord) : names.map(srPitch);
      if (!len) error = who + " has no length that can be read: " + (lane ? "write beats from 1 to 16." : "write a part of a whole note, such as 1/4 (a quarter) or 3/8 (a dotted quarter).");
      else if (!notes || notes.indexOf(null) >= 0) error = who + ": there is no " + (lane ? "chord" : "pitch") + " \"" + (lane ? e.chord : names[notes.indexOf(null)]) + "\" here: " + (lane ? "write a letter with # or b, then nothing, m, dim or aug." : "write a letter, # or b, and an octave, from C2 to G6 (F#4, Bb3).");
      else if (notes.some(function (n) { return Math.abs(n.a) > 2; })) error = who + " needs a sharp or flat past the double one: choose its other name.";
      else if (voice !== 1 && voice !== 2) error = who + " is in voice " + voice + ": a staff has two voices here, 1 and 2.";
      else if ([1, 2, 3, 4].indexOf(on) < 0) error = who + " is on staff " + on + ": a score has four staves at the most.";
      else row(on, voice).push({ who: i, len: len, tie: !!e.tie && !e.rest, dyn: e.dyn, slur: e.slur, hairpin: e.hairpin, rest: !!e.rest, notes: notes.sort(function (p, q) { return p.midi - q.midi; }) });
    });
    if (error) return { error: error };
    if (!alone) for (c = Math.max(rows.length, clefs.length); c > 0; c--) row(c, 1);
    grid.forEach(function (g, i) { if (g.clef.length > rows.length) error = "Change " + i + " has a clef for staff " + g.clef.length + ", but the score has " + (rows.length || "none") + "."; }); if (error) return { error: error };
    rows.forEach(function (v) { v.forEach(function (flat) { flat.forEach(function (e, k) { var next = flat[k + 1]; if (!error && e.tie && (!next || next.rest || !e.notes.some(function (n) { return next.notes.some(function (q) { return q.midi === n.midi; }); }))) error = "Note " + (e.who + 1) + " is tied, but the next one has none of its pitches."; if (!error) error = srMark(e, "Note " + (e.who + 1), next); }); }); });
    if (error) return { error: error };
    function lay(e, bars, at) {
      for (var left = e.len; left > 0;) {
        var g = srBarAt(grid, at), here = at - g.at, room = Math.min(left, g.size - here), len = e.rest && room === g.size ? g.size : srCut(room, here, g.time, e.rest), x = { at: here, len: len, notes: e.notes, rest: e.rest, tie: !e.rest && (e.tie || len < left), whole: e.rest && len === g.size };
        if (e.dyn && left === e.len) x.dyn = e.dyn; if (e.slur) x.slur = true; if (e.hairpin) x.hairpin = e.hairpin; (bars[g.k] = bars[g.k] || []).push(x); at += len; left -= len;
      }
      return at;
    }
    function fill(bars, at) { for (var last = bars[bars.length - 1], g = srBarAt(grid, at), bar = g.size; at > g.at && at < g.at + bar;) { var h = at - g.at, s = SR_SIGNS.filter(function (v) { return (g.time.d === 8 ? v === 12 || srDots(v) < 1 && v <= 12 - h % 12 : srDots(v) < 1) && v <= bar - h && h % v === 0; })[0]; last.push({ at: h, len: s, notes: [], rest: true, tie: false, whole: false }); at += s; } return at; }
    var end = 0, ends, staves = rows.map(function (v, i) { return { clef: clefs[i] || (i === 1 ? "bass" : "treble"), voices: v.map(function (flat) { var bars = [], at = 0; flat.forEach(function (e) { at = lay(e, bars, at); }); bars.end = fill(bars, at); end = Math.max(end, bars.end); return bars; }) }; });
    staves.forEach(function (t) { t.voices.forEach(function (bars, v) { if (bars.end < end) lay({ len: end - bars.end, notes: [], rest: true }, bars, bars.end); delete bars.end; if (v) bars.forEach(function (b) { b.quiet = b.every(function (e) { return e.rest; }); }); }); });
    var names = [], from = 0, drums = Array.isArray(o.drums) && o.drums.length ? [] : null; if (alone) { ends = o.drums.reduce(function (t, d) { return t + srLength((d || {}).length); }, 0); end = srUp(grid, ends); }
    if (!lane && Array.isArray(o.chords)) o.chords.forEach(function (c, i) {
      if (error) return; c = c || {}; var len = 8 * c.beats, notes = c.rest ? [] : srChord(c.chord), who = "Chord " + (i + 1);
      if (!(len >= 4) || len % 4) error = who + " has no length that can be read: write beats, such as 4 or 1.5."; else if (!notes) error = who + ": " + srNoChord(c.chord); else if (!c.rest && from >= end) error = who + " stands after the last bar.";
      else { if (!c.rest) names.push({ at: from, len: len, text: String(c.chord).trim(), notes: notes }); from += len; }
    });
    from = 0;
    if (drums) o.drums.forEach(function (d, i) {
      if (error) return; d = d || {}; var len = srLength(d.length), hits = d.rest ? [] : [].concat(d.hits), who = "Drums " + (i + 1), piece, g = srBarAt(grid, from);
      if (!len) error = who + " has no length that can be read: write a part of a whole note, such as 1/8."; else if (!d.rest && (!hits.length || hits.some(function (h, k) { return !SR_DRUMS.hasOwnProperty(h) || hits.indexOf(h) < k; }))) error = who + ": there is no such hit here: write kick, snare or hihat, each once.";
      else if (from + len > end) error = who + " goes on after the last bar."; else if (d.slur || srMark(d, who)) error = srMark(d, who) || who + ": a hit has no slur.";
      else { piece = Math.min(len, g.at + g.size - from); piece = hits.length ? srCut(piece, from - g.at, g.time) : 0; if (piece) from = lay({ len: piece, notes: hits, rest: false, tie: false, dyn: d.dyn, hairpin: d.hairpin }, drums, from); if (len > piece) from = lay({ len: len - piece, notes: [], rest: true, hairpin: d.hairpin }, drums, from); }
    });
    if (error) return { error: error };
    if (drums) { from = fill(drums, from); lay({ len: end - from, notes: [], rest: true }, drums, from); drums.forEach(function (b) { b.forEach(function (e) { e.hits = e.notes; }); }); }
    return { time: time, fifths: grid[0].fifths, minor: grid[0].key.minor, key: grid[0].key.name, grid: grid, tempo: o.tempo_bpm || 100, bars: alone ? drums : staves[0].voices[0], staves: staves, names: names, drums: drums };
  }
  function srParts(s) {
    var out = []; s.staves.forEach(function (t, i) { t.voices.forEach(function (bars, v) { out.push({ staff: i, voice: v, clef: t.clef, bars: v ? bars.map(function (b) { return b.quiet ? [] : b; }) : bars }); }); });
    if (s.drums) out.push({ staff: s.staves.length, voice: 0, drums: true, bars: s.drums }); return out;
  }
  // srSounds(score, from, to): what Play sounds, from a place on and up to one (none: all of it): { lines: [{ staff, voice, notes: [[at, len, midi]] }], chords: [[at, len, midi]], drums: [[at, hit]], steps: [{ at, on }], end }: a tied note once, for all its parts; a chord an octave under its name. on: which entries (counted as srParts counts them) are lit from there on, one of each line of music.
  function srSounds(s, from, to) {
    var n = 0, all = [], now = [], out = { lines: [], chords: [], drums: [], steps: [], end: Math.min(to === undefined ? Infinity : to, srBarOf(s.grid, s.bars.length).at) }; from = from || 0;
    srParts(s).forEach(function (p, line) {
      var open = {}, notes = []; if (!p.drums) out.lines.push({ staff: p.staff, voice: p.voice, notes: notes });
      p.bars.forEach(function (b, k) { var start = srBarOf(s.grid, k).at; b.forEach(function (e) {
        var i = n++, at = start + e.at, next = {}; if (at < from || at >= out.end) return; all.push({ at: at, line: line, i: i }); if (p.drums) { e.hits.forEach(function (h) { out.drums.push([at, h]); }); return; }
        e.notes.forEach(function (q) { var on = open[q.midi]; if (on) on[1] += e.len; else notes.push(on = [at, e.len, q.midi]); if (e.tie) next[q.midi] = on; }); open = next;
      }); });
    });
    s.names.forEach(function (c) { var a = Math.max(c.at, from), z = Math.min(c.at + c.len, out.end); if (z > a) c.notes.forEach(function (q) { out.chords.push([a, z - a, q.midi - 12]); }); });
    all.sort(function (p, q) { return p.at - q.at; }).forEach(function (a) { var last = out.steps[out.steps.length - 1]; now[a.line] = a.i; if (!last || last.at !== a.at) out.steps.push(last = { at: a.at }); last.on = now.filter(function (i) { return i !== undefined; }); });
    return out;
  }
  function srLoud(s) {
    var rows = {}; srParts(s).forEach(function (p) {
      var run = null, list = rows[p.staff] = rows[p.staff] || []; p.bars.forEach(function (b, k) { var start = srBarOf(s.grid, k).at; b.forEach(function (e) {
        var at = start + e.at; if (e.dyn) list.push({ at: at, level: SR_DYNS.indexOf(e.dyn) - 3 }); if (!e.hairpin) { run = null; return; } if (!run || run.way !== e.hairpin) list.push(run = { at: at, way: e.hairpin }); run.to = at + e.len;
      }); });
    });
    // A hairpin goes to the first mark inside or at the end of it, when that is further in its way; else one step.
    Object.keys(rows).forEach(function (k) { rows[k].sort(function (a, b) { return a.at - b.at || (a.way ? 1 : -1); }); });
    return function (staff, t) {
      var level = 0, list = rows[staff] || []; list.forEach(function (m) {
        if (m.at > t) return; if (!m.way) { level = m.level; return; } var up = m.way === "<" ? 1 : -1, mark = list.filter(function (q) { return !q.way && q.at > m.at && q.at <= m.to && (q.level - level) * up > 0; })[0], aim = mark ? mark.level : Math.max(-3, Math.min(2, level + up));
        level += (aim - level) * Math.min(1, (t - m.at) / ((mark ? mark.at : m.to) - m.at));
      }); return level;
    };
  }
  function srGain(level) { return Math.pow(1 + 16 * level / 90, 2); }          // a MIDI velocity of 90 is mf, 16 a step; the sound goes with its square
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
    function keyed(k) { return k.name.replace("♯", " sharp").replace("♭", " flat") + (k.minor ? " minor" : " major"); }
    function entry(e, i, all) { var way = e.hairpin && !(i && all[i - 1].hairpin === e.hairpin); return (e.dyn ? SR_DYN_WORDS[e.dyn] + ", " : "") + (way ? (e.hairpin === "<" ? "getting louder, " : "getting softer, ") : "") + plain(e) + (e.slur ? " slurred" : ""); }
    function plain(e) { return e.rest ? (e.whole ? "whole bar rest" : SR_NAMES[e.len] + " rest") : (e.hits ? srHits(e.hits) : e.notes.map(noteWords).join(" and ")) + " " + SR_NAMES[e.len] + (e.tie ? " tied" : ""); }
    function said(bars, bar, staff) { return bars.map(function (b, i) { return b.quiet ? "" : bar + (i + 1) + turned(staff, i) + turn(i) + ": " + b.map(entry).join(", "); }).filter(Boolean).join(". ") + "."; }
    function turned(staff, i) { var c = staff === undefined || !i ? null : srClef(s, staff, i); return c && c !== srClef(s, staff, i - 1) ? ", " + c + " clef" : ""; }
    function turn(i) { var g = srBarOf(s.grid, i), f = g.fresh; return f ? (f.time ? ", " + g.time.n + " " + g.time.d + " time" : "") + (f.key ? ", " + keyed(g.key) : "") : ""; }
    function staff(t) { return t.clef.charAt(0).toUpperCase() + t.clef.slice(1) + " staff"; }
    function voices(t, i) { var low = t.voices[1] && t.voices[1].some(function (b) { return !b.quiet; }); return said(t.voices[0], "Bar ", i) + (low ? " Second voice: " + said(t.voices[1], "bar ", i) : ""); }
    return (s.staves.length ? staff(s.staves[0]) : "Drum staff") + ", " + s.time.n + " " + s.time.d + " time" + (s.staves.length ? ", " + keyed(s.grid[0].key) : "") + "." + s.staves.map(function (t, i) { return (i ? " " + staff(t) + ": " : " ") + voices(t, i); }).join("") +
      (s.names.length ? " Chords: " + s.names.map(function (c) { var m = /^(.)([#b]?)(.*)$/.exec(c.text); return m[1] + ({ "#": " sharp", b: " flat" }[m[2]] || "") + ({ m: " minor", dim: " diminished", aug: " augmented" }[m[3]] || "") + " over bar " + (srBarAt(s.grid, c.at).k + 1); }).join(", ") + "." : "") + (s.drums ? " Drums: " + said(s.drums, "bar ") : "");
  }
  // ==== score reader END ==========================================================================================================================
  // ==== score engraver BEGIN (2026-12-24-1288) ==================================================================================================
  // Draws what srRead gives, with the score block's own line, head, sign and STYLE; every measure below is Verovio's (6.3.0), in staff spaces. The outlines are of the font Leipzig (SIL Open Font License 1.1), 250 to a space: rests by length, flags (up, down), the figures of the time: [how wide, outline].
  // 1316: a 32nd and a 64th (flags, rests, a third and a fourth beam), a second dot, a breve (a whole head between two lines), and notes down to C2 on ledger lines. Their flags down are the flags up, mirrored.
  // engrave(score, lit): the whole picture in `staff`: as many bars to a line as fit, each line as wide as the drawing (the last one may end sooner). lit(i): is entry i (counted through the score) sounding?
  // With drums (1307a) a second staff of five lines stands under each line, on the same beats, the bar lines through both: its places are those of every drum book (kick under the lowest line but one, snare in the third space, hi-hat a cross over the top line), its stems go up. Its entries are counted on after the notes', and come after them in what is given back.
  // 1320b: any number of staves, each with its clef; two of them are a grand staff: a brace, and ten spaces from staff to staff. Two voices on a staff: the first one's stems go up, the second's down, their rests step aside, and a head that would touch the other voice's stands next to it. Everything on one beat stands in one column.
  // 1320d: a key or a time that changes stands after its bar line, or, when a new line of music begins there, at the end of the line above and at the start of its own; naturals only where the new key has no signs. Dynamics and hairpins stand on one line under their staff; a slur bends over (or, with all stems up, under) everything between its ends, over the end of a line in two parts.
  // 1322b: another clef from a bar on stands small before the bar line, at the end of the bar before it; the notes after it stand where the new clef has them, and a line of music that begins there begins with it.
  // It gives back where each entry stands, in the drawing's own measure and in srParts' order: { g, system, part, x (its head), left, right, end (where the next begins), top, bottom (of its line), y (its heads) }.
  var SG = { "rest1": "M69 -54c44 -9 49 -10 63 -50c0 -14 -1 -24 -4 -29c-7 -11 -23 -20 -47 -26c6 -3 15 -4 25 -4c18 0 39 7 61 22c18 12 30 26 30 26l61 187c-22 -12 -48 -21 -81 -21c-18 0 -34 3 -46 9c-36 9 -54 29 -54 61c8 34 31 58 68 58c34 0 63 -24 63 -57c0 -11 -4 -21 -10 -30c-4 -5 -16 -12 -39 -18c8 -3 16 -5 24 -5c35 0 71 25 88 45l66 198c-12 -11 -33 -12 -55 -17c-18 -4 -29 -8 -35 -8h-15l-28 2c-10 1 -17 3 -23 6c-37 7 -56 26 -56 59c9 33 33 59 72 59c33 0 53 -21 61 -49c0 -37 -17 -47 -51 -55c5 -4 13 -6 24 -6c14 0 29 3 45 8c47 15 89 43 101 92l18 2l4 -1l-288 -889h-37l106 318c-17 -10 -43 -15 -72 -15c-22 0 -40 3 -52 9c-35 8 -55 23 -55 61c8 35 31 54 68 58z", "rest0.5": "M270 413c40 0 56 -15 65 -47c-1 -39 -13 -49 -50 -57c3 -1 5 -2 7 -2s4 -1 6 -2l14 -1c28 1 57 10 85 26s49 41 63 73h6l7 4l7 -1c-78 -235 -154 -472 -231 -708c-10 -32 -21 -63 -32 -95c-36 -107 -71 -214 -107 -321h-34c36 108 70 218 108 324c-27 -14 -47 -19 -84 -19c-20 0 -34 2 -43 7c-30 6 -55 24 -55 58c0 37 29 57 68 61c41 -8 51 -13 64 -49c0 -39 -16 -45 -51 -56c8 -3 16 -5 23 -5c30 0 60 15 90 46l63 189c-26 -14 -43 -19 -78 -19c-21 0 -34 5 -49 9c-34 9 -53 27 -53 58c0 35 29 55 68 60c41 -8 51 -14 63 -51c0 -15 -1 -25 -5 -30c-6 -9 -22 -17 -45 -25c8 -3 16 -3 25 -3c39 2 65 22 89 46l61 187c-28 -12 -56 -18 -84 -18c-18 0 -32 3 -41 7c-37 7 -56 27 -56 61c10 35 33 54 69 58c45 -5 51 -12 64 -50c0 -37 -15 -44 -48 -55c8 -2 15 -3 23 -3c41 0 67 25 91 50l62 191c-19 -10 -81 -24 -112 -24c-18 0 -34 1 -45 8c-36 8 -54 28 -54 60c0 33 33 58 66 58z", "up1": "M248 -463c4 18 7 38 7 57c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c36 -33 71 -74 94 -122zM206 -748c32 48 49 100 49 149c0 89 -55 168 -168 203c-18 5 -47 9 -87 16v190v190v190h22c8 0 33 -61 71 -95c4 -3 -2 3 61 -56c61 -57 122 -134 122 -235v-6c-1 -59 -10 -80 -19 -91c12 -30 19 -63 19 -99c0 -32 -7 -65 -17 -96c11 -29 17 -60 17 -94c0 -71 -32 -148 -67 -190c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 6 8 11 16zM247 -270c4 11 8 28 8 54c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c35 -33 70 -72 93 -119z", "up0.5": "M247 -79c4 11 8 28 8 53c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c35 -32 69 -72 93 -118zM248 -463c4 18 7 38 7 57c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c36 -33 71 -74 94 -122zM206 -748c32 48 49 100 49 149c0 89 -55 168 -168 203c-18 5 -47 9 -87 16v190v190v190v190h34c8 0 21 -61 59 -95c4 -3 -2 3 61 -56c61 -57 122 -134 122 -235v-6c-1 -57 -9 -78 -18 -90c12 -29 18 -60 18 -94v-6c-1 -59 -10 -80 -19 -91c12 -30 19 -63 19 -99c0 -32 -7 -65 -17 -96c11 -29 17 -60 17 -94c0 -71 -32 -148 -67 -190c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 6 8 11 16zM247 -270c4 11 8 28 8 54c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c35 -33 70 -72 93 -119z", rest32: "M0 -115v105c0 9 1 10 10 10h280c9 0 10 -1 10 -10v-105c0 -9 -1 -10 -10 -10h-280c-9 0 -10 1 -10 10z", rest16: "M0 10v105c0 9 1 10 10 10h280c9 0 10 -1 10 -10v-105c0 -9 -1 -10 -10 -10h-280c-9 0 -10 1 -10 10z", rest8: "M107 292c-13 24 -30 49 -52 71c-1 1 0 2 0 3l-2 2c3 3 4 4 6 4c12 0 26 -7 40 -20s44 -40 89 -81c26 -24 28 -29 46 -47c4 -4 8 -9 10 -14c6 -8 8 -16 8 -27c0 -19 -12 -40 -36 -61c-28 -23 -49 -38 -61 -73c-4 -11 -7 -27 -10 -50c13 -43 34 -83 59 -121c31 -47 59 -79 101 -129c-8 0 -26 7 -54 20l-62 29l-21 6l-23 1c-25 0 -45 -10 -60 -30l-4 -14l-1 -12c0 -33 20 -56 39 -78c8 -9 17 -18 26 -26c17 -15 27 -24 28 -30l-3 -3c-11 5 -19 10 -25 15c-9 3 -37 21 -45 26c-24 14 -45 32 -63 51c-19 21 -37 44 -37 71c0 63 27 95 80 95c41 0 86 -18 136 -52c-19 26 -37 48 -55 66c-23 23 -48 44 -73 65c-28 23 -47 40 -58 53s-17 26 -18 39c75 64 113 125 113 183c0 27 -7 48 -18 68z", rest4: "M0 123c7 34 33 56 69 60c29 -3 43 -9 53 -29c4 -8 7 -15 10 -22c0 -21 -1 -25 -11 -35c-5 -8 -18 -14 -40 -20l12 -3l15 -1c44 0 97 26 122 56c10 11 18 26 24 42c7 1 15 2 22 3l-140 -424h-36l111 330c-10 -6 -27 -12 -53 -16l-52 -8h-10l-20 1c-1 0 -8 3 -21 6c-37 9 -55 28 -55 60z", rest2: "M133 -111c0 -33 -21 -50 -52 -55c10 -3 18 -4 25 -4c40 0 69 24 90 47l66 197c-36 -18 -64 -25 -112 -25c-23 0 -38 3 -45 8c-37 7 -55 27 -55 59c8 35 30 54 68 58c45 -6 49 -13 64 -48c0 -3 1 -5 1 -7c0 -27 -25 -46 -52 -49c6 -4 15 -6 26 -6c32 2 62 14 88 29c32 19 44 36 59 71l7 1l10 2h4c-72 -220 -143 -439 -215 -659h-37l108 324c-20 -13 -51 -20 -82 -20c-21 0 -35 4 -43 10c-37 6 -55 26 -55 58c8 35 31 56 68 60c43 -8 48 -13 64 -51z", up4: "M179 -646c15 29 29 55 46 102c18 49 30 108 30 138c0 105 -80 173 -168 200c-18 5 -47 9 -87 16v190h22c8 0 33 -61 71 -95c4 -3 -2 3 61 -56c62 -58 122 -137 122 -241c0 -38 -13 -106 -35 -163c-20 -51 -43 -99 -66 -132c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 14 25 18 33z", up2: "M206 -748c32 48 49 100 49 149c0 89 -55 168 -168 203c-18 5 -47 9 -87 16v190v190h22c8 0 33 -61 71 -95c4 -3 -2 3 61 -56c62 -58 122 -137 122 -241c0 -32 -7 -65 -17 -96c11 -29 17 -60 17 -94c0 -71 -32 -148 -67 -190c-6 -5 -10 -7 -13 -7s-5 2 -5 5l4 10c1 3 6 8 11 16zM248 -463c4 18 7 38 7 57c0 105 -80 173 -168 200c-11 3 -27 6 -47 9c9 -17 23 -61 53 -88c4 -3 -2 3 61 -56c36 -33 71 -74 94 -122z", down4: "M179 646c-4 8 -17 30 -18 33l-4 10c0 3 2 5 5 5s7 -2 13 -7c23 -33 46 -81 66 -132c22 -57 35 -125 35 -163c0 -104 -60 -183 -122 -241c-63 -59 -57 -53 -61 -56c-38 -34 -63 -95 -71 -95h-22v190c40 7 69 11 87 16c88 27 168 95 168 200c0 30 -12 89 -30 138c-17 47 -31 73 -46 102z", down2: "M216 730c-5 8 -10 13 -11 16l-4 10c0 3 2 5 5 5s7 -2 13 -7c35 -42 57 -101 57 -172c0 -34 -6 -65 -17 -94c10 -31 17 -64 17 -96c0 -104 -60 -183 -122 -241c-63 -59 -57 -53 -61 -56c-38 -34 -63 -95 -71 -95h-22v190v190c40 7 69 11 87 16c116 36 175 111 175 197c0 44 -15 91 -46 137zM248 463c-23 -48 -58 -89 -94 -122c-63 -59 -57 -53 -61 -56c-30 -27 -44 -71 -53 -88c20 3 36 6 47 9c88 27 168 95 168 200c0 19 -3 39 -7 57z", figures: { 1: [316, "M68 -250v36c23 0 40 6 49 18c8 14 12 33 12 57v250l-82 -129l-27 13l107 255h128v-394c0 -24 5 -42 14 -53s25 -17 47 -17v-36h-248z"], 2: [422, "M124 -185c-18 0 -55 -14 -65 -65h-36l-3 30c0 25 6 45 18 63c11 19 22 30 39 43l121 82l37 29c15 11 27 29 38 54c12 24 18 47 18 70c0 40 -19 88 -94 88c-25 0 -32 0 -50 -8c-14 -5 -23 -12 -26 -22c3 -9 7 -15 10 -18l24 -17c12 -7 17 -11 27 -21c5 -7 7 -16 7 -27c0 -12 0 -57 -79 -74c-30 0 -76 26 -76 94c0 66 81 135 197 135c72 0 181 -32 181 -150c0 -53 -32 -95 -113 -133l-91 -41c-26 -11 -45 -23 -57 -37l49 7c84 0 115 -41 148 -41c20 0 33 20 39 61h35c0 -152 -68 -168 -114 -168c-17 0 -65 0 -79 7h10l-28 17c-49 37 -69 40 -87 42z"], 3: [392, "M208 250c97 0 177 -52 177 -116c0 -69 -40 -111 -118 -125c56 -5 125 -44 125 -116c0 -31 -10 -57 -31 -78c-19 -21 -45 -38 -78 -49l-50 -11c-15 -3 -36 -7 -55 -7c-50 0 -86 16 -113 38c-16 10 -23 18 -34 34c-7 13 -11 25 -11 38c0 43 27 83 68 83l3 -2c61 0 75 -42 75 -70c0 -19 -24 -42 -26 -57c7 -17 20 -25 37 -25c44 0 94 29 94 78c0 75 -34 125 -138 125v36c84 0 131 22 131 98c0 54 -37 88 -87 88c-26 0 -43 -7 -51 -22c15 -22 44 -16 44 -70c0 -37 -37 -62 -71 -62c-22 0 -69 15 -69 76c0 79 101 116 178 116z"], 4: [407, "M20 -78c84 97 114 180 134 329h170c-13 -32 -82 -132 -99 -151l-84 -97c-33 -36 -59 -63 -80 -81h162v102l127 123v-225h57v-39h-57v-34c0 -43 19 -65 57 -65v-34h-244v36c48 0 60 26 60 70v27h-203v39z"], 6: [402, "M284 -91c0 37 -28 92 -67 92c-35 0 -65 -54 -65 -111c0 -52 22 -104 68 -104c47 0 64 68 64 123zM230 214c-36 0 -90 -33 -90 -184l2 -36c40 24 81 36 120 36c80 0 140 -48 140 -121c0 -99 -99 -159 -182 -159c-160 0 -200 173 -200 244c0 21 2 43 7 71l10 35c26 85 73 115 98 126c41 19 74 24 103 24c93 0 142 -63 142 -105c0 -58 -52 -72 -73 -72c-33 0 -59 24 -65 35c-3 5 -6 14 -7 25l11 30c6 15 9 27 9 35c0 11 -9 16 -25 16z"], 8: [384, "M195 -214c76 0 88 58 90 68c0 34 -35 60 -57 73l-52 29c-21 10 -32 17 -34 20c-39 -33 -58 -54 -62 -92c5 -23 23 -98 115 -98zM301 135c0 61 -72 76 -113 76c-40 0 -77 -17 -77 -51c3 -21 15 -38 26 -50c17 -15 33 -26 48 -34l65 -28c34 27 51 56 51 87zM176 -250c-57 0 -166 26 -166 132c0 47 30 86 89 116c-33 15 -79 60 -79 119c0 79 85 132 178 132h18c5 0 21 1 28 -1c25 0 126 -30 126 -110c0 -37 -23 -76 -69 -116c43 -25 83 -71 83 -119c0 -101 -118 -153 -208 -153z"], 9: [405, "M139 107c0 -51 22 -104 66 -104c38 0 64 48 64 110c0 50 -31 100 -64 100c-40 0 -66 -56 -66 -106zM114 -74c40 0 72 -27 72 -65c0 -8 -3 -19 -9 -34l-7 -16l-5 -15c2 -8 12 -12 31 -12c56 0 84 73 84 219c-32 -24 -71 -36 -119 -36c-29 0 -56 6 -79 20c-51 26 -57 78 -62 108c0 64 56 155 188 155c158 0 197 -151 197 -237c0 -145 -92 -263 -207 -263c-109 0 -155 68 -155 101c0 46 33 75 71 75z"] } };
  // The clefs besides the treble one (that one is the block's own): where each stands, how much wider than it, and its outline. A second voice's or a first one's rests, by length: where they stand, how far they reach up and down.
  var SG_CLEFS = { treble: { at: 2, wide: 0 }, bass: { at: 6, wide: 0.19, d: "M582 -120c0 32 26 58 58 58s58 -26 58 -58s-26 -58 -58 -58s-58 26 -58 58zM582 120c0 32 26 58 58 58s58 -26 58 -58s-26 -58 -58 -58s-58 26 -58 58zM158 96c51 0 73 -14 88 -49l16 -39c0 -17 -2 -30 -7 -40c-3 -11 -10 -21 -19 -31c-17 -18 -49 -43 -84 -43 c-55 0 -77 13 -112 44c-24 21 -35 55 -35 100c0 46 14 81 32 112c30 52 71 79 137 93l36 6l26 2c154 0 235 -68 274 -182c11 -32 18 -68 18 -107c0 -103 -26 -182 -68 -250c-89 -145 -234 -230 -412 -288l-30 -5c-9 0 -14 3 -14 8c3 10 5 11 10 16c35 15 70 30 96 44l78 43 c96 57 162 136 197 258c9 33 17 60 22 100c3 22 5 35 6 39c-7 69 -16 115 -23 140s-4 22 -16 40c-8 12 -19 23 -31 34c-24 21 -62 44 -118 44c-48 0 -84 -8 -113 -28c-28 -19 -42 -44 -42 -73v-16c2 -5 3 -9 4 -11c24 22 52 39 84 39z" }, alto: { at: 4, wide: -0.16, d: "M175 502h43v-456c10 5 18 12 37 29c16 19 22 27 27 38s8 24 14 49c3 22 5 43 5 62c7 -34 31 -54 73 -60c73 18 99 61 100 165c0 46 -10 78 -31 100c-18 23 -41 35 -69 35c-40 0 -65 -32 -66 -84c6 12 11 16 39 24c5 0 2 1 16 -4l17 -10l10 -14l7 -18 c-4 -32 -23 -48 -56 -48c-51 0 -77 33 -77 98c10 35 16 47 30 61c9 9 15 14 23 17c3 3 22 9 27 11l34 3l35 2c123 0 192 -64 192 -178l1 -33c0 -52 -20 -97 -60 -134c-18 -15 -42 -28 -74 -39c-30 -9 -63 -13 -101 -13l-93 -88v-34l93 -88c38 0 71 -4 101 -13 c32 -11 56 -24 74 -39c40 -37 60 -82 60 -134l-3 -33c0 -115 -68 -178 -190 -178l-35 2l-34 3c-5 2 -24 8 -27 11c-26 11 -40 32 -53 78c0 65 26 98 77 98c33 0 52 -16 56 -48l-7 -18l-10 -14l-17 -10c-14 -5 -11 -4 -16 -4c-28 8 -33 12 -39 24c1 -52 26 -84 66 -84 c28 0 51 12 69 35c21 22 31 54 31 100c-1 104 -27 147 -100 165c-42 -6 -66 -26 -73 -60c0 19 -2 40 -5 62c-6 25 -9 38 -14 49s-11 19 -27 38c-19 17 -27 24 -37 29v-456h-43v1004zM0 502h118v-1004h-118v1004z" } }; SG_CLEFS.tenor = { at: 6, wide: -0.16, d: SG_CLEFS.alto.d };
  var SG_SMALL = 0.66;          // a clef that changes is that much of a whole one
  var SG_KEYS = { bass: [[6, 3, 7, 4, 1, 5, 2], [2, 5, 1, 4, 0, 3, -1]], alto: [[7, 4, 8, 5, 2, 6, 3], [3, 6, 2, 5, 1, 4, 0]], tenor: [[2, 6, 3, 7, 4, 8, 5], [5, 8, 4, 7, 3, 6, 2]] }, SG_RESTS = { 64: [6, 2, 2, 0], 32: [6, 2, 0, 1], 16: [6, 2, 1, 0], 8: [8, 0, 3, 3], 4: [6, 2, 1.5, 2], 2: [8, 2, 1.6, 3.8], 1: [8, 0, 3.5, 3.8], 0.5: [10, 0, 3.4, 5.7] };
  var SG_AFTER = { 64: 13.4, 28: 8.2, 14: 5.4, 7: 3.6, 48: 9.5, 32: 7.4, 24: 7.4, 16: 5.8, 12: 4.9, 8: 3.8, 6: 3.4, 4: 2.6, 3: 2.4, 2: 1.9, 1.5: 2.3, 1: 1.9, 0.5: 1.9 }, SG_SHARPS = [8, 5, 9, 6, 3, 7, 4], SG_FLATS = [4, 7, 3, 6, 2, 5, 1], SG_DRUMS = { kick: 1, snare: 5, hihat: 9 };
  var SG_LETTERS = { p: [1.2, "M23 124h-23c22 43 43 76 62 101s45 37 76 38c6 0 12 -4 18 -13c7 -7 10 -16 10 -27l24 14l25 13c12 5 24 7 37 7c24 0 43 -9 58 -28s22 -44 23 -77c0 -14 -1 -27 -3 -38s-5 -21 -10 -29s-11 -17 -19 -27c-14 -18 -30 -32 -47 -42s-35 -15 -54 -15c-9 0 -20 3 -33 10c-5 3 -10 7 -15 10s-9 8 -13 14l-56 -158l-3 -4c3 -7 7 -10 12 -11h32v-29h-173v29h21c4 0 9 2 14 5c4 4 7 9 9 14l119 331v6l-3 10l-6 3c-9 0 -17 -4 -25 -12s-16 -18 -23 -31l-11 -17l-10 -20zM197 201c-12 -21 -22 -45 -29 -72c-7 -30 -10 -51 -10 -62c0 -24 7 -36 22 -36c13 0 23 2 31 7s15 11 21 20c10 17 15 26 16 28c5 11 8 26 10 44s3 31 4 39c0 7 -1 13 -2 18s-3 9 -6 14c-5 9 -15 14 -28 14c-14 0 -24 -5 -29 -14z"], m: [1.61, "M337 262c21 0 43 -14 43 -35v-7l-63 -183c0 -13 4 -20 12 -21c8 0 17 5 26 15s15 16 16 17c4 7 19 32 20 35l14 41h23l-24 -63c-8 -22 -31 -45 -44 -58s-29 -20 -46 -21c-18 0 -34 5 -49 14l-16 15c-3 7 -5 12 -5 17c20 63 44 124 65 186c0 7 -5 12 -15 13c-16 0 -31 -15 -44 -45l-64 -182h-71l77 214c0 9 -6 13 -17 13c-9 0 -17 -4 -22 -11s-12 -19 -20 -34l-64 -182h-69l77 210v4c0 10 -5 12 -12 16c-25 0 -52 -47 -66 -73c-5 -9 -12 -23 -21 -42h-22c19 39 40 76 64 107c21 27 47 40 79 40c21 0 31 -19 34 -41c19 17 34 27 45 32c11 6 24 9 39 9c21 0 32 -19 35 -41c22 17 49 41 85 41z"], f: [0.92, "M-91 -179c-2 -3 -3 -5 -2 -7s4 -3 11 -4c19 0 34 14 47 41c7 14 13 30 20 48s12 35 15 52l14 61l44 208h-58v38h70c7 21 13 36 18 47c7 18 15 33 22 44c21 30 42 53 65 69s48 24 75 24c9 0 17 -1 23 -3s12 -7 19 -16c5 -7 8 -13 9 -19l4 -16c0 -15 -1 -25 -2 -32s-5 -16 -11 -28c-3 -6 -9 -13 -18 -21c-4 -3 -8 -5 -13 -6s-10 -1 -17 0c-6 1 -10 5 -13 11s-5 13 -6 20c0 12 2 23 7 32s12 17 22 24l14 10c0 9 -6 14 -18 16h-6c-11 0 -20 -2 -28 -8c-9 -7 -19 -21 -29 -43c-5 -12 -10 -30 -17 -53s-11 -40 -14 -50h77v-40h-85c-12 -69 -29 -137 -51 -206c-18 -55 -35 -99 -52 -131c-13 -26 -27 -47 -41 -63c-25 -29 -50 -43 -76 -43c-25 0 -43 10 -56 29c-10 15 -15 33 -15 54c0 17 4 33 12 48c5 7 10 13 17 17s13 6 20 6c9 0 16 -4 21 -12s9 -15 11 -22s3 -12 3 -17c0 -9 -2 -17 -7 -24s-9 -14 -14 -21s-8 -12 -11 -14z"] };          // a dynamic, letter by letter: how far on the next one stands, and its outline
  function sgSign(a) { return a === 0 ? "♮" : signOf(a); }
  function sgWidth(a) { return { "♯": 0.79, "♭": 0.79, "♮": 0.63, "×": 1.03, "♭♭": 1.4 }[sgSign(a)]; }
  function sgSigns(clef, fifths) { return (SG_KEYS[clef] || [SG_SHARPS, SG_FLATS])[fifths > 0 ? 0 : 1].slice(0, Math.abs(fifths)); }
  // sgPlan(score): per bar its lines of music ({ part, staff, list, beams, least }) with all that does not depend on the line they come to stand on: signs (the key and the bar remember), stem, beams, and how much room each needs (before, after).
  function sgPlan(s) {
    var keyed, n = 0, time, before = null, parts = srParts(s); parts.forEach(function (p) { p.held = []; p.n = n; n += p.bars.reduce(function (t, b) { return t + b.length; }, 0); });
    function fresh(e, i) { return { e: e, index: i, off: 0, heads: [], left: 0, right: e.rest ? (e.whole ? 1.2 : srPlain(e.len) < 1 ? 1.8 : srPlain(e.len) < 2 ? 1.4 : 1.1) : e.len >= 32 ? 1.62 : 1.26 }; }
    // The beams of a bar, and the room each entry needs. up: the way of all stems, undefined: each as its heads stand.
    function ready(b, up) {
      var list = b.list; b.beams = srBeams(list.map(function (o) { return o.e; }), time).map(function (run) { return run.map(function (i) { return list[i]; }); });
      b.beams.forEach(function (run) { var low = Math.min.apply(null, run.map(function (o) { return o.low; })), high = Math.max.apply(null, run.map(function (o) { return o.high; })); run.forEach(function (o) { o.up = up === undefined ? low + high < 8 : up; o.beamed = true; }); });
      list.forEach(function (o) { var L = o.e.len; o.right += o.off; if (L < 8 && !o.beamed && !o.e.rest && o.up) o.right += srDots(L) ? 0.9 : 0.95; if (!o.e.whole) o.right += [0, 0.7, 1.45][srDots(L)] + (o.beside && srDots(L) ? 1.156 : 0); });
      b.least = list.map(function (o, i) { var next = list[i + 1]; return Math.max(SG_AFTER[o.e.len] || 6, o.right + 0.35 + (next ? next.left : 0.5)); });
    }
    // Two voices on one beat: how far the first and the second one step to the right, so that no two heads touch and each stem is free. The same head in both is one head.
    function aside(a, z) {
      var gap = Math.min.apply(null, a.heads.map(function (h) { return Math.min.apply(null, z.heads.map(function (q) { return Math.abs(h.pos - q.pos); })); })), wide = Math.max(a.e.len, z.e.len) >= 32 ? 1.62 : 1.26; function kind(o) { var p = srPlain(o.e.len); return p >= 32 ? 2 : p >= 16 ? 1 : 0; }
      if (a.low >= z.high) { if (gap === 0 && (kind(a) !== kind(z) || srDots(a.e.len) !== srDots(z.e.len))) z.off = wide; else if (gap === 1) z.off = 1.11; }
      else a.off = gap === 0 ? wide : gap === 1 ? 0.92 : 0.3;
    }
    return s.bars.map(function (bar, at) {
      var here = srBarOf(s.grid, at), was = at && srBarOf(s.grid, at - 1).fifths, start = here.at, size = here.size, b = { lines: [], fifths: here.fifths, time: time = here.time, turn: null, clefs: s.staves.map(function (t, i) { return srClef(s, i, at); }), shut: 0 }, cols = [];
      if (before) b.clefs.forEach(function (c, i) { if (c !== before.clefs[i]) before.shut = Math.max(before.shut, SG_SMALL * (2.7 + SG_CLEFS[c].wide) + 0.55); }); before = b;          // shut: the room the next bar's clef takes before the bar line
      keyed = [0, 0, 0, 0, 0, 0, 0]; sgSigns("treble", b.fifths).forEach(function (p) { keyed[(p + 2) % 7] = b.fifths > 0 ? 1 : -1; });
      if (here.fresh) b.turn = { signs: !s.staves.length || was === b.fifths ? 0 : Math.abs(b.fifths || was), of: b.fifths || was, a: b.fifths ? b.fifths / Math.abs(b.fifths) : 0, time: here.fresh.time };          // what stands at its beginning: signs, or the naturals of the signs before
      s.staves.concat(s.drums ? [null] : []).forEach(function (t, staff) {
        var lines = parts.filter(function (p) { return p.staff === staff && p.bars[at].length; }).map(function (p) { return { part: parts.indexOf(p), staff: staff, voice: p.voice, list: p.bars[at].map(function (e) { return fresh(e, p.n++); }) }; }), two = lines.length > 1, known = {}, times = [], all = [];
        if (!t) {
          lines[0].list.forEach(function (o) { var hits = o.e.hits.map(function (h) { return SG_DRUMS[h]; }).sort(function (p, q) { return p - q; }); o.up = true; o.low = hits[0]; o.high = hits[hits.length - 1]; o.heads = hits.map(function (p) { return { pos: p, aside: 0, sign: null, cross: p === 9 }; }); });
          ready(lines[0], true); b.lines.push(lines[0]); return;
        }
        lines.forEach(function (l) { l.list.forEach(function (o) {
          if (times.indexOf(o.e.at) < 0) times.push(o.e.at); all.push(o); o.voice = l.voice; o.two = two; o.part = parts[l.part]; if (o.e.rest) { if (two) o.pos = SG_RESTS[srPlain(o.e.whole ? 32 : o.e.len)][l.voice]; return; }
          o.e.notes.forEach(function (nt) { o.heads.push({ note: nt, pos: staffPos(nt.midi, nt) + SR_CLEFS[b.clefs[staff]], aside: 0, sign: null }); });
          o.low = o.heads[0].pos; o.high = o.heads[o.heads.length - 1].pos; o.up = two ? !l.voice : o.low + o.high < 8;
          (o.up ? o.heads : o.heads.slice().reverse()).forEach(function (h, i, all) { if (i && Math.abs(h.pos - all[i - 1].pos) === 1 && !all[i - 1].aside) h.aside = o.up ? 1.156 : -1.156; });
          if (o.heads.some(function (h) { return h.aside > 0; })) o.right += 1.156; if (o.heads.some(function (h) { return h.aside < 0; })) o.left = 1.156;
        }); });
        // Beat by beat, both voices together: a sign holds for both, and their signs stand in one set of columns.
        times.sort(function (p, q) { return p - q; }).forEach(function (when) {
          var here = all.filter(function (o) { return o.e.at === when; }), taken = [], signed = [], base, seen = {};
          here.forEach(function (o) { o.heads.forEach(function (h) { var was = known[h.pos] === undefined ? keyed[h.note.l] : known[h.pos]; h.sign = o.part.held.indexOf(h.note.midi) < 0 && was !== h.note.a; if (h.sign) known[h.pos] = h.note.a; }); o.part.held = o.e.tie ? o.e.notes.map(function (q) { return q.midi; }) : []; });
          if (here.length > 1 && !here[0].e.rest && !here[1].e.rest) aside(here[0], here[1]);
          here.forEach(function (o) { o.beside = here.some(function (q) { return q.off > o.off; }); o.heads.forEach(function (h) { if (h.sign) signed.push({ h: h, o: o }); }); });
          base = Math.max.apply(null, here.map(function (o) { return o.left; })); signed.sort(function (p, q) { return q.h.pos - p.h.pos; }); if (signed.length > 2) signed.splice(1, 0, signed.pop());
          signed.forEach(function (q) { var h = q.h, c = 0; while (taken.some(function (t) { return t.c === c && Math.abs(t.pos - h.pos) < 6; })) c++; taken.push({ c: c, pos: h.pos }); h.column = base + 0.25 + 0.95 * c; q.o.left = Math.max(q.o.left, h.column + sgWidth(h.note.a)); h.column += q.o.off; });
        });
        // A rest of one voice keeps clear of the other one's heads.
        if (two) all.forEach(function (o) {
          if (!o.e.rest) return; var r = SG_RESTS[srPlain(o.e.whole ? 32 : o.e.len)], near = all.filter(function (q) { return q.voice !== o.voice && !q.e.rest && (o.e.whole || q.e.at === o.e.at); });
          near.forEach(function (q) { if (o.voice) while (o.pos + r[2] > q.low - 1.4) o.pos -= 2; else while (o.pos - r[3] < q.high + 1.4) o.pos += 2; });
        });
        lines.forEach(function (l) { ready(l, two ? !l.voice : undefined); b.lines.push(l); });
        // The two voices as one line: from each beat to the next there is room for what stands on both.
        if (two) cols.push({ list: times.map(function (when, i) { return { e: { at: when, len: (i + 1 < times.length ? times[i + 1] : size) - when } }; }), least: times.map(function (when, i) { function most(t, of) { return Math.max.apply(null, all.filter(function (o) { return o.e.at === t; }).map(function (o) { return o[of]; })); } return most(when, "right") + 0.35 + (i + 1 < times.length ? most(times[i + 1], "left") : 0.5); }) });
      });
      b.left = Math.max.apply(null, b.lines.map(function (l) { return l.list[0].left; }));
      // The columns of the bar: one an entry; with more than one line of music one from each start on any of them to the next, as wide as the entries of all need it.
      b.cells = b.lines.length > 1 ? sgCells(b.lines.concat(cols), size) : b.lines[0].list.map(function (o, i) { return { at: o.e.at, len: o.e.len, w: b.lines[0].least[i] }; });
      // The chord names of the bar; notes stand further apart where two names would touch.
      b.names = s.names.filter(function (c) { return c.at >= start && c.at < start + size; }).map(function (c) { return { at: c.at - start, text: sgName(c.text), typing: c.typing }; });
      b.names.forEach(function (c, i) {
        var to = b.names[i + 1] ? b.names[i + 1].at : size, more = (1.14 * c.text.length + 0.6) / (sgSpot(b, to) - sgSpot(b, c.at));
        if (more > 1) b.cells.forEach(function (l) { if (l.at < to && l.at + l.len > c.at) l.w *= more; });
      });
      b.lines.forEach(function (p) { p.least = p.list.map(function (o) { return sgWide(b.cells, o.e); }); });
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
    var u = 2 * ST.half, W = ST.width / u, plan = sgPlan(score), parts = srParts(score), pitched = score.staves.length, clefs = score.staves.map(function (t) { return t.clef; }).concat(score.drums ? [null] : []), braced = pitched === 2, pad = braced ? 1.5 : 0, extra = Math.max.apply(null, [].concat.apply(score.drums ? [null] : [], plan.map(function (b) { return b.clefs; })).map(function (c) { return c ? SG_CLEFS[c].wide : pitched ? -1 : -1.2; })), rows = [], lines = parts.map(function () { return []; }), top = 0.6; W -= pad;
    function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }
    function wide(figures) { return sum(figures.map(function (f) { return SG.figures[f][0]; })) / 250; }
    function figures(t) { return [String(t.n).split(""), [String(t.d)]]; }
    function across(t) { var f = figures(t); return Math.max(wide(f[0]), wide(f[1])); }
    function timed(b) { return b === plan[0] || !!b.turn && b.turn.time; }
    function lead(b) { return b && b.turn ? (b.turn.signs ? b.turn.signs + 0.3 : 0) + (b.turn.time ? across(b.time) + 0.6 : 0) : 0; }          // the room a change takes
    var noteAt = function (b) { var signs = pitched ? Math.abs(b.fifths) : 0; return (signs ? 3.98 + signs : 3.3) + extra + (timed(b) ? 0.75 + across(b.time) : 0) + 1.6; }, need = function (b, first) { return (first ? 0 : 1.05) + b.left + sum(b.lines[0].least); };
    // A bar that has no room on a line of its own: the whole drawing gets as much smaller as it takes.
    var most = Math.max.apply(null, plan.map(function (b, i) { return noteAt(b) + need(b, true) + b.shut + lead(plan[i + 1]); })); if (most > W) { sizeStaff(ST.half * (W + pad) / (most + pad)); if (FIT) FIT = { half: 0, at: ST.half }; u = 2 * ST.half; W = ST.width / u - pad; }
    plan.forEach(function (b, i) {
      var row = rows[rows.length - 1]; if (!row || row.start + row.fixed + row.need + lead(b) + need(b, false) + b.shut + lead(plan[i + 1]) > W) { if (row) row.next = b; row = { start: noteAt(b), need: 0, fixed: 0, bars: [] }; rows.push(row); } else row.fixed += lead(b);
      row.need += need(b, !row.bars.length); row.fixed += b.shut; row.bars.push(b);
    });
    while (staff.firstChild) staff.removeChild(staff.firstChild);
    rows.forEach(function (row, r) {
      var g = el("g", { "class": "system" }, staff), ruled = el("g", {}, g), tail = lead(row.next), stretch = (W - row.start - row.fixed - tail) / row.need, hi = 10, lo = -3, x = row.start; if (r === rows.length - 1) stretch = Math.min(stretch, 1.25); row.g = g; row.stretch = stretch;
      // From here x is in spaces from the left end of the lines (a brace stands before it), a position (pos) in half spaces from the bottom line, as everywhere in the block.
      function X(v) { return +((v + pad) * u).toFixed(2); }
      function Z(v) { return +(v * u).toFixed(2); }          // a length
      function Y(pos) { return +((8 - pos) * ST.half).toFixed(2); }
      function seen(pos) { hi = Math.max(hi, pos); lo = Math.min(lo, pos); }
      function rule(cls, x1, p1, x2, p2, parent) { return line(cls, X(x1), Y(p1), X(x2), Y(p2), parent); }
      function filled(tag, cls, a, parent) { a["class"] = cls; a.style = "fill:var(--ink);stroke:none"; return el(tag, a, parent); }
      function shape(cls, d, at, pos, parent) { return filled("path", cls, { d: outline(d, u / 250), transform: "translate(" + X(at) + " " + Y(pos) + ")" }, parent); }
      function mark(cls, a, right, pos, parent) { if (STYLE.shapes) { signAt(cls, sgSign(a), X(right), Y(pos), parent); return; } el("text", { "class": cls, x: X(right - 0.4), y: Y(pos) + STYLE.signDy, "text-anchor": "middle" }, parent).textContent = sgSign(a); }
      function dot(at, pos, parent) { filled("circle", "dot", { cx: X(at), cy: Y(pos), r: Z(0.2) }, parent); }
      function stem(o, end) { rule("stem", o.stemX, o.up ? o.low + 0.3 : o.high - 0.3, o.stemX, end, o.g); seen(end); o.tip = end; }
      function sign(c, at, k, into) {
        var d = c.d || STYLE.shapes && STYLE.shapes.clef, g = d ? shape("clef", d, at, c.at, into) : el("path", { "class": "clef", d: CLEF_D, transform: "translate(" + X(at) + " " + Y(2) + ") scale(" + CLEF_SCALE * k + " " + -CLEF_SCALE * k + ")" }, into);
        if (k !== 1) { g.setAttribute("class", "clef small"); if (d) g.setAttribute("transform", g.getAttribute("transform") + " scale(" + k + ")"); }
      }
      // The beginning of a staff: its clef (no clef: the drums' two bars), the signs of the key, and on the first line the time.
      function begin(i, into) {
        var b = row.bars[0], clef = clefs[i] && b.clefs[i], c = SG_CLEFS[clef]; if (!c) [1.25, 2.05].forEach(function (at) { filled("rect", "clef", { x: X(at - (pitched ? 0 : 0.75)), y: Y(6), width: Z(0.45), height: Z(2) }, into); }); else sign(c, 0.5, 1, into);
        if (c) sgSigns(clef, b.fifths).forEach(function (p, k) { mark("acc sig", b.fifths > 0 ? 1 : -1, 4.87 + extra + k, p, into); }); if (timed(b)) meter(b.time, row.start - 1.6 - across(b.time), into);
      }
      function meter(t, from, into) { figures(t).forEach(function (list, k) { var at = from + (across(t) - wide(list)) / 2; list.forEach(function (f) { shape("time", SG.figures[f][1], at, k ? 2 : 6, into); at += SG.figures[f][0] / 250; }); }); }
      // What changes at a bar of this line, and at the first one of the next.
      function turns(i, into) {
        row.bars.slice(1).concat(row.next || []).forEach(function (b) {
          var t = b.turn, at = b === row.next ? row.end : b.from - lead(b), clef = clefs[i] && b.clefs[i], last = plan[plan.indexOf(b) - 1]; if (!t) return; if (clef && clef !== last.clefs[i]) sign(SG_CLEFS[clef], at - last.shut, SG_SMALL, into); if (clef && t.signs) sgSigns(clef, t.of).forEach(function (p, k) { mark("acc sig", t.a, at + 1.3 + k, p, into); }); if (t.time) meter(b.time, at + 0.5 + (t.signs ? t.signs + 0.3 : 0), into);
        });
      }
      begin(0, g);
      // The entries of a bar take their places from x on; where the last one ends is given back.
      function seat(part, x, from, into) {
        var all = lines[part.part];
        part.list.forEach(function (o, i) { o.from = x; o.x = x + o.off; o.row = r; o.sys = into; o.line = part.part; o.g = el("g", { "class": "entry" + (lit && lit(o.index) ? " sounding" : ""), "data-index": o.index }, into); all.push(o); x += part.least[i] * stretch; o.to = x; });
        if (part.list[0].e.whole) part.list[0].x = (from + x) / 2 - 0.6; return x;
      }
      function on(b, staff) { return b.lines.filter(function (l) { return l.staff === staff; }); }
      row.bars.forEach(function (b, bi) {
        if (bi) x += lead(b); b.from = x; b.start = x + ((bi ? 1.05 : 0) + b.left) * stretch; on(b, 0).forEach(function (l) { x = seat(l, b.start, b.from, g); }); b.end = x += b.shut; rule("barline", x, 0, x, 8, g);
      });
      for (var p = 0; p <= 8; p += 2) rule("staffline", 0, p, x + tail, p, ruled);
      row.end = x; row.X = X; row.Y = Y; turns(0, g);
      // The marks of a staff, when its notes stand: the slurs, then under all of it the dynamics and the hairpins, on one line.
      function marks(staff, into) {
        var under = [], spots = [], base;
        lines.forEach(function (all, part) {
          if (parts[part].staff !== staff) return; var from = 0, i, j, a; while (from < all.length && all[from].row < r) from++;
          for (i = from && all[from - 1].e.slur ? from - 1 : from; i < all.length; i = Math.max(j, i + 1)) { j = i; while (all[j] && all[j].e.slur) j++; if (j > i) bow(all.slice(Math.max(i, from), j + 1), i < from, j >= all.length); }
          for (i = from; i < all.length; i++) if (all[i].e.dyn && spots.indexOf(all[i].e.at + r + all[i].from) < 0) { spots.push(all[i].e.at + r + all[i].from); under.push(all[i]); }
          for (i = from; i < all.length; i = j) { a = all[i].e.hairpin; j = i + 1; if (!a) continue; while (all[j] && all[j].e.hairpin === a) j++; under.push({ way: a, a: all[i], z: all[j - 1], next: all[j], before: i === from && from > 0 && all[from - 1].e.hairpin === a, after: j === all.length && goes(all[j - 1], part) }); }
        });
        if (!under.length) return; base = lo - 3.2; seen(base - 1.6);
        function wideOf(d) { return d.split("").reduce(function (t, c) { return t + SG_LETTERS[c][0]; }, 0); }
        function left(o) { return o.x + (o.w || 1.2) / 2 - wideOf(o.e.dyn) / 2; }
        under.forEach(function (o) {
          if (!o.way) { var at = left(o), all = el("g", { "class": "dynam", "data-dyn": o.e.dyn }, o.g); o.e.dyn.split("").forEach(function (c) { shape("letter", SG_LETTERS[c][1], at, base, all); at += SG_LETTERS[c][0]; }); return; }
          var x1 = o.a.e.dyn ? left(o.a) + wideOf(o.a.e.dyn) + 0.7 : o.a.x, x2 = Math.max(x1 + 1.2, o.next && o.next.e.dyn ? left(o.next) - 0.9 : Math.min(o.z.to - 0.4, row.end - 0.3)), wide = [o.before ? 0.5 : 0, o.after ? 0.5 : 1]; if (o.way === ">") wide = [1 - wide[0], 1 - wide[1]];
          el("path", { "class": "hairpin", "data-way": o.way, d: [1, -1].map(function (d) { return "M" + X(x1) + " " + Y(base + 1 + 1.3 * d * wide[0]) + "L" + X(x2) + " " + Y(base + 1 + 1.3 * d * wide[1]); }).join(""), style: "fill:none;stroke:var(--ink);stroke-width:" + Z(0.14) }, into);
        });
      }
      function goes(o, part) { var bars = parts[part].bars, k = plan.indexOf(row.next); return k > 0 && !!bars[k][0] && bars[k][0].hairpin === o.e.hairpin; }
      // A slur over these notes; open: it comes from the line above, or goes on to the next one.
      function bow(list, before, after) {
        var notes = list.filter(function (o) { return !o.e.rest; }), first = notes[0], last = notes[notes.length - 1], d = first.two ? first.voice ? -1 : 1 : notes.some(function (o) { return !o.up; }) ? 1 : -1;
        function edge(o) { var tip = o.tip === undefined || o.up !== (d > 0) ? null : o.tip, e = d > 0 ? o.high : o.low; return (tip === null ? e : d > 0 ? Math.max(tip, e) : Math.min(tip, e)) + d * (tip === null ? 1.7 : 0.9); }
        function mid(o) { return o.x + 0.63; }
        var x1 = before ? row.start - 1.4 : mid(first), x2 = after ? Math.max(row.end - 0.3, x1 + 1) : mid(last), y1 = edge(first), y2 = edge(last), w = x2 - x1, h = Math.max(1.6, Math.min(4, w * 0.22));
        notes.forEach(function (o) { var t = (mid(o) - x1) / w, k = 3 * t * (1 - t); if (t > 0.06 && t < 0.94) h = Math.max(h, Math.min(16, (edge(o) - y1 - (y2 - y1) * t * t * (3 - 2 * t)) * d / k)); });
        function at(x, y) { return X(x) + " " + Y(y); }
        el("path", { "class": "slur", d: "M" + at(x1, y1) + "C" + at(x1 + w / 4, y1 + d * h) + " " + at(x2 - w / 4, y2 + d * h) + " " + at(x2, y2) + "C" + at(x2 - w / 4, y2 + d * (h + 0.6)) + " " + at(x1 + w / 4, y1 + d * (h + 0.6)) + " " + at(x1, y1), style: "fill:var(--ink);stroke:none" }, into(first));
        [y1, y2, (y1 + y2) / 2 + d * (0.75 * h + 0.6)].forEach(seen);
      }
      function into(o) { return o.sys; }
      function strokes(b, into) {
        b.list.forEach(function (o) {
          var e = o.e, L = e.len, dotted = e.whole ? 0 : srDots(L), plain = e.whole ? 32 : srPlain(L), kind = L >= 32 ? "whole" : L >= 16 ? "half" : "quarter", flagged = !e.rest && L < 8 && !o.beamed, spots = [];
          if (e.rest) {
            var p = o.two ? o.pos : plain === 32 ? 6 : 4, r = SG_RESTS[plain]; o.g.setAttribute("data-rest", L); shape("rest", SG["rest" + plain], o.x, p, o.g); if (dotted) dot(o.x + { 32: 1.75, 16: 1.75, 8: 1.72, 4: 1.6, 2: 1.8, 1: 2.1 }[plain], o.two ? p + (plain === 32 ? -1 : 1) : 5, o.g);
            if (o.two) { seen(p + r[2] + 0.5); seen(p - r[3] - 0.5); if (plain >= 16 && (p < 0 || p > 8)) rule("ledger", o.x - 0.3, p, o.x + 1.5, p, o.g); } o.mid = p; return;
          }
          o.mid = (o.low + o.high) / 2;
          o.w = STYLE.shapes ? STYLE.shapes[kind][0] / 250 : 1.27; o.stemX = o.x + (o.up ? 1.205 : 0.05);
          ledgersOf(o.low).concat(ledgersOf(o.high)).filter(function (q, i, all) { return all.indexOf(q) === i; }).forEach(function (q) { rule("ledger", o.x + o.w / 2 - 1.07, q, o.x + o.w / 2 + 1.07, q, o.g); });
          o.heads.forEach(function (h) {
            if (h.cross) cross(o.x + o.w / 2, h.pos, L, o.g); else head({ "class": "head" + (kind === "quarter" ? " solid" : ""), "data-len": L, "data-pos": h.pos }, X(o.x + h.aside + o.w / 2), Y(h.pos), o.g, kind);
            if (h.sign) mark("acc", h.note.a, o.x - h.column, h.pos, o.g); seen(h.pos + (h.sign ? 3.5 : 1)); seen(h.pos - (h.sign ? 3 : 1));
            if (dotted) { var at = h.pos % 2 ? h.pos : h.pos + (o.two && o.voice ? -1 : 1); while (spots.indexOf(at) >= 0) at -= 2; spots.push(at); for (var n = 0; n < dotted; n++) dot(o.x + 0.75 * n + (flagged && o.up ? 2.63 : o.w + 0.5) + (o.up && o.heads.some(function (k) { return k.aside; }) || o.beside ? 1.156 : 0), at, o.g); }
          });
          if (L >= 64) o.heads.forEach(function (h) { [-0.25, o.w + 0.25].forEach(function (at) { rule("breve", o.x + h.aside + at, h.pos - 1.3, o.x + h.aside + at, h.pos + 1.3, o.g).setAttribute("style", "stroke:var(--ink);stroke-width:" + Z(0.2)); }); });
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
        el("path", { "class": "head cross", "data-len": L, "data-pos": pos, d: open ? "M" + a(-i - 0.14, 0) + "L" + a(0, k + 0.28) + "L" + a(i + 0.14, 0) + "L" + a(0, -k - 0.28) + "Z" + [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(function (q) { return "M" + a(q[0] * w, q[1] * h) + "L" + a(q[0] * 0.2, q[1] * 0.38); }).join("") : "M" + a(-w, h) + "L" + a(w, -h) + "M" + a(-w, -h) + "L" + a(w, h), style: "fill:none;stroke-width:" + Z(0.2) }, into);
      }
      row.bars.forEach(function (b) { on(b, 0).forEach(function (l) { strokes(l, g); }); }); marks(0, g);
      var over = hi + 1.6; row.bars.forEach(function (b) { b.names.forEach(function (c) { seen(over + 3.2); el("text", { "class": "chord" + (c.typing ? " typing" : ""), x: X(b.start + sgSpot(b, c.at) * stretch), y: Y(over), style: "font-size:" + Z(1.9) + "px;font-weight:600;stroke:none;fill:var(" + (c.typing ? "--accent" : "--ink") + ")" }, g).textContent = c.text; }); });
      // The staves under the first one, each in a group of its own, as far down as what is lowest on the one above and highest on this one need it: a space and a half between them, seven and a half from line to line at the least, ten in a grand staff.
      var first = hi, was = lo, total = 0, tops = [], joined = [0].concat(row.bars.map(function (b) { return b.end; })); row.shift = [0];
      clefs.slice(1).forEach(function (clef, i) {
        var under = el("g", { "class": clef ? "lower" : "drums" }, g), down, before = total; hi = 10; lo = -3; for (p = 0; p <= 8; p += 2) rule("staffline", 0, p, x + tail, p, under);
        begin(i + 1, under); turns(i + 1, under); row.bars.forEach(function (b) { on(b, i + 1).forEach(function (l) { seat(l, b.start, b.from, under); }); }); row.bars.forEach(function (b) { on(b, i + 1).forEach(function (l) { strokes(l, under); }); }); marks(i + 1, under);
        down = Math.max(clef && braced ? 20 : 15, hi - was + 1.5); total += down; under.setAttribute("transform", "translate(0 " + Z(total / 2) + ")"); tops.push((was - before + hi - total) / 2); row.shift.push(total); was = lo;
        if (clef && braced) { var t = total, half = (8 + t) / 2, q = function (at, v) { return X(at) + " " + Y(8 - half + v * half); }; [1, -1].forEach(function (d) { el("path", { "class": "brace", d: "M" + q(-0.4, d) + "C" + q(-2.4, 0.565 * d) + " " + q(0.1, 0.145 * d) + " " + q(-1.4, 0) + "C" + q(0.45, 0.145 * d) + " " + q(-2.05, 0.565 * d) + " " + q(-0.4, d), style: "fill:var(--ink);stroke:var(--ink);stroke-width:" + Z(0.1) }, g); }); }
      });
      if (total) joined.forEach(function (at, i) { rule("barline", at || 0.06, -total, at || 0.06, i ? 0 : 8, g); });
      lo = was - total; hi = first;
      var y = top * u + (hi + 1.4 - 8) * ST.half; g.setAttribute("transform", "translate(0 " + y.toFixed(2) + ")"); row.y = y; row.edges = [top * u].concat(tops.map(function (p) { return y + (8 - p) * ST.half; })); top = (y + (9.4 - lo) * ST.half) / u; row.edges.push(top * u);
    });
    // Ties: in a chord the upper heads' above, the lower ones' below; the middle head's, and a note's of its own, on the side away from the stem; of two voices the first one's above, the second's below; it keeps clear of a dot; over the end of a line in two parts.
    lines.forEach(function (all) { all.forEach(function (o, i) {
      if (!o.e.tie || o.e.hits) return; var next = all[i + 1];
      o.heads.forEach(function (h, k) {
        if (!next.heads.some(function (q) { return q.note.midi === h.note.midi; })) return;
        var half = 2 * k - o.heads.length + 1, side = o.two ? (o.voice ? -1 : 1) : half > 0 || (!half && !o.up) ? 1 : -1, outer = !o.heads[k + side], dotted = srDots(o.e.len) > 0, from = o.x + h.aside + o.w + 0.25 + (dotted && !outer ? 0.75 : 0), lift = dotted && outer ? (h.pos % 2 ? 0.744 : side > 0 ? 1.744 : 0) : 0;
        function arc(row, x1, x2, into) { var w = (x2 - x1) * 0.26, p = h.pos + side * (0.5 + lift), at = function (x, q) { return row.X(x) + " " + row.Y(q); }; el("path", { "class": "tie", d: "M" + at(x1, p) + "C" + at(x1 + w, p + side * 1.18) + " " + at(x2 - w, p + side * 1.18) + " " + at(x2, p) + "C" + at(x2 - w, p + side * 1.72) + " " + at(x1 + w, p + side * 1.72) + " " + at(x1, p), style: "fill:var(--ink);stroke:none" }, into); }
        if (next.row === o.row) arc(rows[o.row], from, next.x - 0.25, o.sys); else { arc(rows[o.row], from, Math.max(rows[o.row].end - 0.3, from + 1), o.sys); arc(rows[next.row], next.x - 1.6, next.x - 0.25, next.sys); }
      });
    }); });
    staff.setAttribute("viewBox", "0 0 " + ST.width + " " + (top * u).toFixed(2)); nameIt(staff, "staff-name", srWords(score));
    var out = [].concat.apply([], lines).map(function (o) { var row = rows[o.row], k = parts[o.line].staff; return { g: o.g, system: o.sys, part: o.line, x: row.X(o.from + o.off), left: row.X(o.from - o.left - 0.4), right: row.X(o.e.whole ? o.to - 0.4 : Math.min(o.to - 0.2, o.from + o.right + 0.4)), end: row.X(o.to), top: row.edges[k], bottom: row.edges[k + 1], y: row.y + (8 + row.shift[k] - (o.mid === undefined ? 4 : o.mid)) * ST.half }; });
    // Where a time stands (32nds from the start), for the line that moves while the score plays (1320c).
    out.spot = function (t) { var at = srBarAt(score.grid, t), k = Math.min(at.k, plan.length - 1), row = rows.filter(function (q) { return q.bars.indexOf(plan[k]) >= 0; })[0]; return { system: row.g, x: row.X(plan[k].start + sgSpot(plan[k], t - srBarOf(score.grid, k).at) * row.stretch), top: row.Y(10), bottom: row.Y(-2 - row.shift[row.shift.length - 1]) }; };
    return out;
  }
  // The moving line of a score that plays: at the time t of what engrave gave back; true when it went to another system.
  function playhead(drawn, t) {
    var p = drawn.spot(t), l = $("playhead"), turned = !l || l.parentNode !== p.system; if (turned) { if (l) l.parentNode.removeChild(l); l = el("line", { id: "playhead" }, p.system); }
    l.setAttribute("x1", p.x); l.setAttribute("x2", p.x); l.setAttribute("y1", p.top); l.setAttribute("y2", p.bottom); return turned;
  }
  // The last stop before the loudspeaker (1320d): with everything at ff the staves, the chords and the drums together would pass full scale; what is over 0.8 is bent, what is under it is as it was.
  function softTop(c) {
    if (!c.createWaveShaper) return c.destination; var g = c.createGain(), w = c.createWaveShaper(), curve = new Float32Array(4001); for (var i = 0; i <= 4000; i++) { var x = (i - 2000) / 500, a = Math.abs(x); curve[i] = (x < 0 ? -1 : 1) * (a <= 0.8 ? a : 0.8 + 0.18 * (1 - Math.exp((0.8 - a) / 0.18))); }
    g.gain.value = 0.25; w.curve = curve; g.connect(w); w.connect(c.destination); return g;
  }
  // ==== score engraver END ========================================================================================================================
