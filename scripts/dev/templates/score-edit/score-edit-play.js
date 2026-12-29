  // ==== score playback BEGIN (2026-12-29-1320c) =================================================================================================
  // Pure (goal e, stage e5): what stands around the notes when a score is played: the clicks of the count-in and the metronome, the tapped tempo, the mixer. Times are in 32nds of a whole note, as in the reader.
  /** The clicks from one place up to another: [[at, how strong]]: 1 the first beat of a bar, 0.6 another beat, 0.3 the eighths between the beats of 3/8 to 12/8. */
  function spClicks(time, from, to) {
    var step = 32 / time.d, bar = step * time.n, beat = time.d === 8 ? 12 : step, out = []; for (var t = Math.ceil(from / step) * step; t < to; t += step) out.push([t, t % bar === 0 ? 1 : t % bar % beat === 0 ? 0.6 : 0.3]); return out;
  }
  /** The same over the bars of a whole score, whose time may change (1320d). */
  function spBars(grid, from, to) { return grid.reduce(function (out, g, i) { var end = Math.min(to, grid[i + 1] ? grid[i + 1].at : to), a = Math.max(from, g.at); return a < end ? out.concat(spClicks(g.time, a - g.at, end - g.at).map(function (c) { return [c[0] + g.at, c[1]]; })) : out; }, []); }
  /** Quarters a minute from the times (ms) at which the beat was tapped, the last eight at the most; a pause of more than two seconds starts again; null: one tap says nothing. beat: its length. */
  function spTap(taps, beat) {
    for (var i = taps.length - 1; i > 0 && i > taps.length - 8 && taps[i] - taps[i - 1] <= 2000;) i--; var n = taps.length - 1 - i; return n > 0 && taps[taps.length - 1] > taps[i] ? Math.round(60000 * n / (taps[taps.length - 1] - taps[i]) * beat / 8) : null;
  }
  // The mixer: a strip for each staff, the chord names, the drums, and the master: { db, mute, solo }. db: 0 (as loud as it is made) down to -40, which is off.
  var SP_STRIPS = ["upper", "lower", "chords", "drums", "master"], SP_OFF = -40;
  function spDesk() { var d = { loop: false, count: false, click: false, strips: {} }; SP_STRIPS.forEach(function (k) { d.strips[k] = { db: 0, mute: false, solo: false }; }); return d; }
  /** What was kept of a mixer, each value inside its range. */
  function spDeskOf(raw) {
    var d = spDesk(); if (!raw || typeof raw !== "object") return d; ["loop", "count", "click"].forEach(function (k) { d[k] = raw[k] === true; });
    SP_STRIPS.forEach(function (k) { var s = raw.strips && raw.strips[k]; if (!s) return; d.strips[k] = { db: typeof s.db === "number" && s.db <= 0 && s.db >= SP_OFF ? Math.round(s.db) : 0, mute: s.mute === true, solo: s.solo === true && k !== "master" }; }); return d;
  }
  /** How much of a strip is heard, 0 to 1. With a solo anywhere only the strips with one are; mute is stronger. */
  function spGain(desk, k, shown) { var s = desk.strips[k], solo = k !== "master" && (shown || SP_STRIPS).some(function (q) { return desk.strips[q].solo; }); return s.mute || s.db <= SP_OFF || solo && !s.solo ? 0 : Math.pow(10, s.db / 20); }
  function spDb(db) { return db <= SP_OFF ? "off" : (db < 0 ? "\u2212" : "") + Math.abs(db) + " dB"; }
  // ==== score playback END ======================================================================================================================
