// 2026-12-24-1280 (goal b, stage b5): THE CHORD LANE AS A NOTE. The one text of what a chord lane is: the plugin imports this file ("New progression from clipboard"), and scripts/dev/make-circle-to-score.mjs pastes the lines between BEGIN and END into the Time board ("Copy as lane").
// So they are plain old JavaScript (var, no import), pure (no page, no vault), and never throw. Its types: chord-lane-core.d.mts. The shape was settled by 1262:
//   { kind: "chord_lane", key: "Gb major", tempo_bpm: 90, chords: [{ chord: "Abm", beats: 2 }, ...] }
  // ==== chord lane BEGIN (2026-12-24-1280) ===========================================================================================================
  // A chord lane as plain data, the same text in this page and in the plugin that reads it: key, tempo, and triads by name with their beats. lnRead reads one ({ ok, lane } or { ok, message }), lnJson writes one.
  var LN_FIELDS = { kind: "kind", key: "key", tempo_bpm: "tempo", chords: "chords" }, LN_MAX_CHORDS = 64, LN_MAX_BEATS = 16, LN_TEMPO = [40, 240];
  var LN_LETTERS = "CDEFGAB", LN_PCS = [0, 2, 4, 5, 7, 9, 11], LN_THIRDS = { "": [4, 7], m: [3, 7], dim: [3, 6], aug: [4, 8] };
  function lnPlain(s) { return s.replace(/♯/g, "#").replace(/♭/g, "b").replace(/°/g, "dim").replace(/\+/g, "aug"); }
  // A triad's name read: { name: "Gbm", pitches: ["G-4", "B--4", "D-5"] } (the root in octave 4, spelled in thirds), or null.
  function lnChord(text) {
    var m = /^([A-G])(##|bb|#|b|)(m|dim|aug|)$/.exec(lnPlain(text)), l, a, bad = false, out;
    if (!m) return null;
    l = LN_LETTERS.indexOf(m[1]); a = m[2].charAt(0) === "#" ? m[2].length : -m[2].length;
    out = [0].concat(LN_THIRDS[m[3]]).map(function (up, i) {
      var step = l + 2 * i, sign = LN_PCS[l] + a + up - LN_PCS[step % 7] - 12 * Math.floor(step / 7);
      if (Math.abs(sign) > 2) bad = true;
      return LN_LETTERS.charAt(step % 7) + (sign > 0 ? "##".slice(0, sign) : "--".slice(0, -sign)) + (4 + Math.floor(step / 7));
    });
    return bad ? null : { name: m[0], pitches: out };
  }
  function lnKey(text) { var m = /^[A-G][#b]? (major|minor)$/.exec(lnPlain(text)); return m ? m[0] : null; }
  // The json alone, a fenced json block, or a whole note that holds one.
  function lnRead(text) {
    var fence = /```json[ \t]*\r?\n([\s\S]*?)\r?\n```/.exec(text), raw, bad = "", lane, key;
    function no(why) { return { ok: false, message: why }; }
    function whole(v, from, to) { return typeof v === "number" && Math.floor(v) === v && v >= from && v <= to; }
    function thing(v) { return typeof v === "object" && v !== null && !Array.isArray(v); }
    function said(v) { var s = JSON.stringify(v); return s.length > 26 ? s.slice(0, 25) + "…" : s; }
    function extra(o, known) { return Object.keys(o).filter(function (f) { return known.indexOf(f) < 0; })[0]; }
    try { raw = JSON.parse(fence ? fence[1] : text); } catch (_) { return no("this text is not a chord lane."); }
    if (!thing(raw)) return no("this text is not a chord lane.");
    if ("channels" in raw && !("chords" in raw)) return no("this is a drum bar, not a chord lane.");
    Object.keys(LN_FIELDS).forEach(function (f) { if (!bad && !Object.prototype.hasOwnProperty.call(raw, f)) bad = "this is not a chord lane: it does not say its " + LN_FIELDS[f] + "."; });
    if (bad) return no(bad);
    key = extra(raw, Object.keys(LN_FIELDS)); if (key !== undefined) return no("the lane has a field that no chord lane has: " + said(key) + ".");
    if (raw.kind !== "chord_lane") return no("the kind must be \"chord_lane\", not " + said(raw.kind) + ".");
    key = typeof raw.key === "string" ? lnKey(raw.key) : null; if (!key) return no("the key must be a note and major or minor, such as \"Gb major\", not " + said(raw.key) + ".");
    if (!whole(raw.tempo_bpm, LN_TEMPO[0], LN_TEMPO[1])) return no("the tempo must be a whole number from " + LN_TEMPO[0] + " to " + LN_TEMPO[1] + ", not " + said(raw.tempo_bpm) + ".");
    if (!Array.isArray(raw.chords) || !raw.chords.length) return no("the lane has no chords in it.");
    if (raw.chords.length > LN_MAX_CHORDS) return no("the lane has " + raw.chords.length + " chords, and " + LN_MAX_CHORDS + " is the most.");
    lane = { kind: "chord_lane", key: key, tempo_bpm: raw.tempo_bpm, chords: [] };
    raw.chords.forEach(function (c, i) {
      var who = "chord " + (i + 1), more, triad; if (bad) return;
      if (!thing(c) || !("chord" in c) || !("beats" in c)) { bad = who + " must say its chord and its beats."; return; }
      more = extra(c, ["chord", "beats"]); if (more !== undefined) { bad = who + " has a field that no chord has: " + said(more) + "."; return; }
      triad = typeof c.chord === "string" ? lnChord(c.chord) : null; if (!triad) { bad = who + " is " + said(c.chord) + ", and a lane holds triads only, such as C, F#m, Bdim or Caug."; return; }
      if (!whole(c.beats, 1, LN_MAX_BEATS)) { bad = who + " must last a whole number of beats from 1 to " + LN_MAX_BEATS + ", not " + said(c.beats) + "."; return; }
      lane.chords.push({ chord: triad.name, beats: c.beats });
    });
    return bad ? no(bad) : { ok: true, lane: lane };
  }
  function lnJson(lane) {
    return "{\n  \"kind\": \"chord_lane\",\n  \"key\": " + JSON.stringify(lane.key) + ",\n  \"tempo_bpm\": " + lane.tempo_bpm + ",\n  \"chords\": [\n" +
      lane.chords.map(function (c) { return "    { \"chord\": " + JSON.stringify(c.chord) + ", \"beats\": " + c.beats + " }"; }).join(",\n") + "\n  ]\n}";
  }
  // ==== chord lane END ================================================================================================================================
export { lnChord, lnJson, lnRead };
