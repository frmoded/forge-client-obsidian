  // ==== score editor core BEGIN (2026-12-25-1300) ===============================================================================================
  // Pure (goal e, stage e2): writing a score with the keys of MuseScore Studio (the checklist e0-musescore-checklist-2026-12-24.md), on the model of e1 (srRead above).
  // The state: { key, time, tempo, fifths, notes, on, base, dot, sign }. notes: [{ l, a, midi, len, tie } or { rest: true, len }], len in 32nds of a whole note. on: writing? base, dot: the length of the next note. sign: 1, 0, -1 for the next note only, else null.
  // edKey(state, { key, cmd, shift, alt }): { state, say, sound, no }: say is what is spoken, sound the pitch to hear (or null), no is true when the key could do nothing (say tells why); or null: not one of our keys, the browser has it.
  var ED_LENGTHS = { "3": 2, "4": 4, "5": 8, "6": 16, "7": 32 }, ED_MAX_BARS = 32, ED_ORDER = [3, 0, 4, 1, 5, 2, 6], ED_SHARPS = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]], ED_FLATS = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
  var ED_SIGN_TEXT = { "-2": "bb", "-1": "b", "0": "", "1": "#", "2": "##" }, ED_LOWEST = 53, ED_HIGHEST = 91;
  /** A new, empty score, or { error } in the reader's own words. */
  function edStart(o) {
    var data = { kind: "score", key: o.key === undefined ? "C" : o.key, tempo_bpm: Math.max(40, Math.min(240, +o.tempo || 100)), time: o.time || { n: 4, d: 4 }, notes: [{ rest: true, length: "1/4" }] }, read = srRead(data); if (read.error) return { error: read.error };
    return { key: read.key.replace("♯", "#").replace("♭", "b") + (read.minor ? " minor" : " major"), time: read.time, tempo: read.tempo, fifths: read.fifths, notes: [], on: false, base: 8, dot: false, sign: null };
  }
  function edBar(s) { return 32 * s.time.n / s.time.d; }
  function edTotal(s) { return s.notes.reduce(function (t, n) { return t + n.len; }, 0); }
  function edLen(s) { return s.dot ? s.base * 1.5 : s.base; }
  function edOctave(n) { return Math.floor((n.midi - n.a) / 12) - 1; }
  function edStep(n) { return 7 * edOctave(n) + n.l; }
  function edAt(step, a) { var l = step % 7; return { l: l, a: a, midi: 12 * (Math.floor(step / 7) + 1) + SR_PC[l] + a }; }
  function edInside(n) { return n.midi >= ED_LOWEST && n.midi <= ED_HIGHEST; }
  function edName(n) { return noteWords(n) + " " + edOctave(n); }
  /** The sign a note on this line or space has when nothing is written before it: the last one on it in this bar, else the key's. */
  function edReads(s, step) {
    var bar = edBar(s), here = Math.floor(edTotal(s) / bar), at = 0, a = null, i = ED_ORDER.indexOf(step % 7);
    s.notes.forEach(function (n) { if (!n.rest && Math.floor(at / bar) === here && edStep(n) === step) a = n.a; at += n.len; });
    return a !== null ? a : s.fifths > 0 && i < s.fifths ? 1 : s.fifths < 0 && 6 - i < -s.fifths ? -1 : 0;
  }
  function edCopy(s, change) { var out = {}, k; for (k in s) out[k] = s[k]; out.notes = s.notes.map(function (n) { var c = {}, j; for (j in n) c[j] = n[j]; return c; }); for (k in change) out[k] = change[k]; return out; }
  function edPlace(s) { var bar = edBar(s), t = edTotal(s), beat = 32 / s.time.d; return "bar " + (Math.floor(t / bar) + 1) + ", beat " + (Math.floor(t % bar / beat) + 1); }
  function edKey(s, e) {
    var k = e.key, low = String(k).toLowerCase(), last = s.notes[s.notes.length - 1], n, m, i, from;
    function done(next, say, sound) { return { state: next, say: say, sound: sound === undefined ? null : sound, no: false }; }
    function no(say) { return { state: s, say: say, sound: null, no: true }; }
    function add(note, words, sound) {
      if (edTotal(s) + note.len > ED_MAX_BARS * edBar(s)) return no("The score is full: " + ED_MAX_BARS + " bars.");
      var next = edCopy(s, { sign: null }); note.len = edLen(s); next.notes.push(note); return done(next, words + ", " + SR_NAMES[note.len] + ", " + edPlace(s) + ".", sound);
    }
    if (e.alt) return null;
    if (e.cmd) {
      if (!s.on || e.shift || (k !== "ArrowUp" && k !== "ArrowDown")) return null;
    } else {
      if (low === "n" && !e.shift) return done(edCopy(s, { on: !s.on, sign: null }), s.on ? "Writing is off." : "Writing. The next note goes to " + edPlace(s) + ".");
      if (k === "Escape") return s.on ? done(edCopy(s, { on: false, sign: null }), "Writing is off.") : null;
      if (!s.on) return /^[a-g0-9.+=\-t]$/.test(low) && !e.shift || k === "Backspace" ? no("Press N to write.") : null;
      if (/^[1-9]$/.test(k)) return ED_LENGTHS[k] ? done(edCopy(s, { base: ED_LENGTHS[k], dot: false }), "Next: " + SR_NAMES[ED_LENGTHS[k]] + ".") : no(k < "3" ? "A sixteenth is the shortest note here: key 3." : "A whole note is the longest one here: key 7.");
      if (k === ".") { if (s.base === 2) return no("A sixteenth has no dot here: it would need a 32nd after it."); return done(edCopy(s, { dot: !s.dot }), "Next: " + SR_NAMES[s.dot ? s.base : s.base * 1.5] + "."); }
      if (k === "+" || k === "-" || k === "=") { i = { "+": 1, "-": -1, "=": 0 }[k]; n = s.sign === i ? null : i; return done(edCopy(s, { sign: n }), n === null ? "Next: no sign of its own." : "Next: " + { "1": "sharp", "-1": "flat", "0": "natural" }[n] + "."); }
      if (k === "0") return add({ rest: true, len: edLen(s) }, "Rest");
      if (/^[a-g]$/.test(low) && !e.shift) {          // the nearest note of that name to the last one (to the middle line at the start); where that is off the staff's range, the next one inside
        from = 34; for (i = s.notes.length - 1; i >= 0; i--) if (!s.notes[i].rest) { from = edStep(s.notes[i]); break; }
        m = from + ("cdefgab".indexOf(low) - from % 7 + 10) % 7 - 3; n = null;
        [m, m - 7, m + 7].forEach(function (step) { var c = edAt(step, s.sign === null ? edReads(s, step) : s.sign); if (!n && edInside(c)) n = c; });
        return add({ l: n.l, a: n.a, midi: n.midi, len: edLen(s) }, edName(n), n.midi);
      }
      if (low === "t" && !e.shift) {
        if (!last || last.rest) return no("A tie needs a note before it."); m = add({ l: last.l, a: last.a, midi: last.midi, len: edLen(s) }, edName(last) + " tied", null); if (!m.no) m.state.notes[m.state.notes.length - 2].tie = true; return m;
      }
      if (k === "Backspace") {
        if (!last) return no("Nothing to remove."); n = edCopy(s); n.notes.pop(); if (n.notes.length) delete n.notes[n.notes.length - 1].tie; return done(n, (last.rest ? "Rest" : edName(last)) + " removed.");
      }
      if (k !== "ArrowUp" && k !== "ArrowDown" || e.shift) return null;
    }
    // the arrows change the note written last, with all it is tied to: a half step (up spells a sharp, down a flat), or with Cmd an octave
    if (!last) return no("Nothing is written yet."); if (last.rest) return no("The last one is a rest: the arrows move a note.");
    m = last.midi + (e.cmd ? 12 : 1) * (k === "ArrowUp" ? 1 : -1); if (m < ED_LOWEST || m > ED_HIGHEST) return no("The notes here go from F 3 to G 6.");
    from = e.cmd ? [last.l, last.a] : (k === "ArrowUp" ? ED_SHARPS : ED_FLATS)[m % 12]; n = edCopy(s);
    for (i = n.notes.length - 1; i >= 0; i--) { n.notes[i].l = from[0]; n.notes[i].a = from[1]; n.notes[i].midi = m; if (!i || !n.notes[i - 1].tie) break; }
    return done(n, edName(n.notes[n.notes.length - 1]) + ".", m);
  }
  function edLength(len) { var d = 32; while (d > 1 && len % 2 === 0) { len /= 2; d /= 2; } return len + "/" + d; }
  /** The score as e1's plain data: what "Copy as score" gives and srRead reads. */
  function edData(s) {
    return { kind: "score", key: s.key, tempo_bpm: s.tempo, time: { n: s.time.n, d: s.time.d }, notes: s.notes.map(function (n) { var o = n.rest ? { rest: true } : { pitch: "CDEFGAB".charAt(n.l) + ED_SIGN_TEXT[n.a] + edOctave(n) }; o.length = edLength(n.len); if (n.tie) o.tie = true; return o; }) };
  }
  function edText(s) { var d = edData(s); return "{\n  \"kind\": \"score\",\n  \"key\": " + JSON.stringify(d.key) + ",\n  \"tempo_bpm\": " + d.tempo_bpm + ",\n  \"time\": " + JSON.stringify(d.time) + ",\n  \"notes\": [\n" + d.notes.map(function (n) { return "    " + JSON.stringify(n); }).join(",\n") + "\n  ]\n}\n"; }
  /** What is drawn: { score (srRead's), cursor (the entry where the next note goes, -1 when not writing) }. While writing there is always a place for it: a full bar gets an empty one after it. */
  function edShown(s) {
    var d = edData(s), total = edTotal(s), bar = edBar(s), at = 0, cursor = -1, n = 0; if (!s.notes.length || s.on && total % bar === 0) d.notes.push({ rest: true, length: edLength(bar) });
    var score = srRead(d); score.bars.forEach(function (b) { b.forEach(function (e) { if (cursor < 0 && at >= total) cursor = n; at += e.len; n++; }); });
    return { score: score, cursor: s.on ? cursor : -1 };
  }
  // ==== score editor core END ====================================================================================================================
