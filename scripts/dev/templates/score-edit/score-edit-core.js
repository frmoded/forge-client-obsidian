  // ==== score editor core BEGIN (2026-12-25-1300, 2026-12-28-1307, 2026-12-28-1307a, 2026-12-29-1320b, 2026-12-29-1320c, 2026-12-29-1320d, 2026-12-29-1322b) =================================================================================
  // Pure (goal e, stages e2 and e3): writing and repairing a score with the keys of MuseScore Studio (the checklist e0-musescore-checklist-2026-12-24.md), on the model of e1 (srRead above).
  // The state: { key, time, tempo, fifths, notes, chords, on, at, sel, typing, base, dot, sign, clip, past, future, back }. notes: [{ l, a, midi, len, tie } or { rest: true, len }], len in 32nds of a whole note (a 64th is 0.5). chords: [{ at, text }], at in 32nds from the start.
  // The lines of music (1307a, 1320b): lists[0] and [1] are the first and the second voice of the upper staff, [2] and [3] those of the lower one, [4] is the drum staff. part: which one is worked on; `notes` is always that very list, so whatever a gesture does to one line it does to every other. low: is it the drums? other: the drums, or with them the first line. A hit is { hits: ["kick", "hihat"], len }; `chords` stand over the notes.
  // clefs: one a staff: ["treble"], or two for a grand staff. A second voice or a lower staff may end sooner than the rest: what is missing is drawn as rests, and rests at its end are not kept.
  //   on: writing? at: the note goes before notes[at] (at the end: after the last). sel: [the one chosen first, the one the arrows move], indices of notes, or null; notes.length is the free place after the last. typing: { at, text }, a chord name being typed, or null.
  //   base, dot: the length of the next note (dot: false or 0, 1, 2). sign: 1, 0, -1 for the next note only, else null. clip: what was copied. past, future: the scores before and after, for undo and redo.
  // changes (1320d): the key and the time from a bar on, as srRead has them: [{ bar, key, time }]; key and time themselves are the first bar's; grid: where the bars are (srGrid). A note's marks are on the note, as its tie is: dyn, hairpin, slur (srRead); so they are copied, cut and undone with it. slur (of the state): writing under a slur? bow: Shift and the arrows make the slur longer or shorter, right after S.
  // 1322b: a change may have a clef too: [the upper staff's, the lower one's], null where nothing changes; `clefs` are the first bar's.
  // edKey(state, { key, cmd, shift, alt }): { state, say, sound, no }: say is what is spoken, sound the pitch or the hits to hear (or null), no is true when the key could do nothing (say tells why); or null: not one of our keys, the browser has it.
  // Every change is one thing: notes are put at a place, over what stands there; what is left of a note that was only partly covered becomes a rest (edPut).
  var ED_LENGTHS = { "1": 0.5, "2": 1, "3": 2, "4": 4, "5": 8, "6": 16, "7": 32, "8": 64 }, ED_MAX_BARS = 32, ED_ORDER = [3, 0, 4, 1, 5, 2, 6], ED_SHARPS = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]], ED_FLATS = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
  var ED_SIGN_TEXT = { "-2": "bb", "-1": "b", "0": "", "1": "#", "2": "##" }, ED_LOWEST = 36, ED_HIGHEST = 91, ED_SHORT = "A 64th is the shortest note here", ED_LONG = "A breve is the longest one here", ED_DOT = "A 64th has no dot here: it would need a 128th after it.", ED_SIGN = "That length has no sign of its own.", ED_HITS = { k: "kick", s: "snare", h: "hihat" }, ED_DRUMS = "Drums have no pitch: K is the kick, S the snare, H the hi-hat.";
  /** A new, empty score, or { error } in the reader's own words. */
  function edStart(o) {
    var data = { kind: "score", key: o.key === undefined ? "C" : o.key, tempo_bpm: Math.max(40, Math.min(240, +o.tempo || 100)), time: o.time || { n: 4, d: 4 }, notes: [{ rest: true, length: "1/4" }] }, read = srRead(data); if (read.error) return { error: read.error };
    var key = edKeyOf(read.grid[0]); return edFace({ asked: { key: key, time: read.time }, key: key, time: read.time, tempo: read.tempo, first: read.tempo, changes: [], slur: false, bow: false, lists: [[], [], [], [], []], part: 0, clefs: ["treble"], chords: [], on: false, at: 0, sel: null, typing: null, base: 8, dot: false, sign: null, clip: null, past: [], future: [] });
  }
  function edFace(s) { s.grid = srGrid(s.time, s.key, s.changes); s.notes = s.lists[s.part]; s.low = s.part === 4; s.other = s.lists[s.low ? 0 : 4]; return s; }
  /** The bar a time is in: { k, at, size, time, fifths }; without a time the first one. */
  function edBarAt(s, t) { return srBarAt(s.grid, t || 0); }
  function edMax(s) { return srBarOf(s.grid, ED_MAX_BARS).at; }
  /** A beat: a quarter, a half in 2/2, three eighths in 3/8 to 12/8. */
  function edBeat(s, t) { var d = edBarAt(s, t).time.d; return d === 8 ? 12 : 32 / d; }
  function edMelody(s) { return s.lists[0]; }
  function edDrums(s) { return s.lists[4]; }
  /** A line without the rests at its end, but the first one and the drums as they were written. */
  function edTrim(list, part) { var n = list.length; if (part % 4) while (n && list[n - 1].rest) n--; return list.slice(0, n); }
  function edEmpty(s) { return !s.chords.length && s.lists.every(function (l, i) { return !edTrim(l, i).length; }); }
  /** Nothing written, and the staff as it was at the start. */
  function edPlain(s) { return edEmpty(s) && s.clefs.join() === "treble" && !s.changes.length && s.key === s.asked.key && s.time === s.asked.time; }
  function edSum(list) { return list.reduce(function (t, n) { return t + n.len; }, 0); }
  function edWords(s, n) { return n.rest ? "Rest" : n.hits ? srHits(n.hits).replace(/^./, function (c) { return c.toUpperCase(); }) : edName(n); }
  function edSound(n) { return n.rest ? null : n.hits || n.midi; }
  /** Where notes[i] starts; without i, the end of the last one. */
  function edTime(s, i) { for (var t = 0, k = 0; k < (i === undefined ? s.notes.length : i); k++) t += s.notes[k].len; return t; }
  function edTotal(s) { return edTime(s); }
  function edLen(s) { return s.base * [1, 1.5, 1.75][+s.dot]; }
  /** 1316: "." is one dot, with Shift (> or :) two; again takes them away: { len, dot } of a length after the key, else null. */
  function edDots(k, len) { var n = k === "." ? 1 : k === ">" || k === ":" ? 2 : 0, p = srPlain(len); if (srDots(len) === n) return { len: p, dot: 0 }; return { len: p * [1, 1.5, 1.75][n], dot: n }; }
  function edDotKey(k) { return k === "." || k === ">" || k === ":"; }
  function edOctave(n) { return Math.floor((n.midi - n.a) / 12) - 1; }
  function edStep(n) { return 7 * edOctave(n) + n.l; }
  function edTo(step, a) { var l = step % 7; return { l: l, a: a, midi: 12 * (Math.floor(step / 7) + 1) + SR_PC[l] + a }; }
  function edInside(n) { return n.midi >= ED_LOWEST && n.midi <= ED_HIGHEST; }
  function edName(n) { return n.rest ? "Rest" : noteWords(n) + " " + edOctave(n); }
  function edLong(len) { return SR_NAMES[len] || edLength(len) + " of a whole"; }
  /** The sign a note on this line or space has where the next note goes when nothing is written before it: the last one on it in this bar, in either voice, else the key's. */
  function edReads(s, step) {
    var now = edTime(s, s.at), bar = edBarAt(s, now), first = s.part - s.part % 2, a = null, from = -1, i = ED_ORDER.indexOf(step % 7);
    [first, first + 1].forEach(function (p) { var at = 0; s.lists[p].forEach(function (n) { if (!n.rest && at >= bar.at && (at < now || at === now && p < s.part) && at >= from && edStep(n) === step) { a = n.a; from = at; } at += n.len; }); });
    return a !== null ? a : i < bar.fifths ? 1 : 6 - i < -bar.fifths ? -1 : 0;
  }
  function edOf(o) { var c = {}, k; for (k in o) c[k] = o[k]; return c; }
  function edCopy(s, change) { var out = edOf(s), k; out.lists = s.lists.map(function (l) { return l.map(edOf); }); out.clefs = s.clefs.slice(); out.chords = s.chords.map(edOf); out.changes = s.changes.map(edOf); for (k in change) out[k] = change[k]; return edFace(out); }
  function edPlace(s, t) { var g = edBarAt(s, t); return "bar " + (g.k + 1) + ", beat " + (Math.floor((t - g.at) / (32 / g.time.d)) + 1); }
  /** Puts a list of notes before notes[i], over what stands there. */
  function edPut(notes, i, list) {
    var need = list.reduce(function (t, n) { return t + n.len; }, 0), k = i, rest, end = list[list.length - 1]; while (need > 0 && k < notes.length) need -= notes[k++].len; rest = { rest: true, len: -need }; if (need < 0 && end.hairpin && notes[k - 1].hairpin === end.hairpin) rest.hairpin = end.hairpin;
    notes.splice.apply(notes, [i, k - i].concat(list.map(edOf), need < 0 ? [rest] : []));
    notes.forEach(function (n, j) { var next = notes[j + 1]; if (n.tie && (n.rest || !next || next.midi !== n.midi)) delete n.tie; if (n.slur && (n.rest || !next || next.rest)) delete n.slur; });          // a tie ends where the next note is another one
  }
  /** What stays where a note was: a rest, under the same hairpin. */
  function edSilent(n) { var o = { rest: true, len: n.len }; if (n.hairpin) o.hairpin = n.hairpin; return o; }
  function edScore(s) { return JSON.stringify([s.lists.map(edTrim), s.clefs, s.chords, s.key, s.time, s.changes]); }
  function edWas(s) { return { lists: s.lists, part: s.part, clefs: s.clefs, chords: s.chords, tempo: s.tempo, key: s.key, time: s.time, changes: s.changes, sel: s.sel, at: s.at }; }
  function edKey(s, e) { return edPast(s, edDo(s, e)); }
  /** One step more to undo, when the score is another one. */
  function edPast(s, r) {
    if (!r || r.no || r.kept || edScore(r.state) === edScore(s)) return r;
    r.state.past = s.past.concat([edWas(s)]); r.state.future = []; return r;
  }
  function edDone(next, say, sound) { return { state: next, say: say, sound: sound === undefined ? null : sound, no: false }; }
  function edNo(s, say) { return { state: s, say: say, sound: null, no: true }; }
  /** Chooses notes[i]; with `extend` the range from the one chosen first up to it. */
  function edChoose(s, i, extend) {
    var n = s.notes.length, a = extend && s.sel ? Math.min(s.sel[0], n - 1) : i, next, lo, hi; if (extend) i = Math.min(i, n - 1); next = edCopy(s, { sel: [a, i], at: i }); lo = Math.min(a, i); hi = Math.max(a, i);
    if (i === n) return edDone(next, "The end: " + edPlace(s, edTime(s)) + ".");
    if (lo < hi) return edDone(next, hi - lo + 1 + " chosen: " + edPlace(s, edTime(s, lo)) + " to " + edPlace(s, edTime(s, hi)) + ".");
    return edDone(next, edWords(s, s.notes[i]) + ", " + edLong(s.notes[i].len) + ", " + edPlace(s, edTime(s, i)) + edMarks(s.notes[i]) + ".", edSound(s.notes[i]));
  }
  function edMarks(n) { return (n.dyn ? ", " + SR_DYN_WORDS[n.dyn] : "") + (n.hairpin ? n.hairpin === "<" ? ", getting louder" : ", getting softer" : "") + (n.slur ? ", slurred" : ""); }
  /** Another line of music, at the same place: what is written there, or the free place after it; a second voice gets rests up to there. Back at once, with nothing done there, it is the place one came from (back). */
  function edGo(s, part) {
    var t = s.on ? edTime(s, s.at) : s.sel ? edTime(s, Math.min(s.sel[0], s.sel[1])) : 0, next = edCopy(s, { part: part, sel: null, sign: null, slur: false }), n, i = 0, r, was = s.back; next.lists[s.part] = edTrim(next.lists[s.part], s.part); if (part % 2) edPad(s, next.notes, t);
    n = next.notes.length; while (i < n && edTime(next, i + 1) <= t) i++; if (was && was.part === part && was.on === s.on && was.here === s.at && was.score === edScore(s)) i = Math.min(was.at, n); next.at = i; next.back = { part: s.part, at: s.at, here: i, on: s.on, score: edScore(s) };
    r = s.on ? edDone(next, "The next " + (next.low ? "hit" : "note") + " goes to " + edPlace(next, edTime(next, i)) + ".") : edChoose(next, i); r.say = edPart(next) + r.say; r.kept = true; return r;
  }
  function edPart(s) { return s.low ? "Drums. " : (s.clefs.length < 2 ? s.part ? "" : "Notes. " : s.part < 2 ? "Upper staff. " : "Lower staff. ") + (s.part % 2 ? "Second voice. " : ""); }
  /** Rests at the end of a line, bar by bar, up to the time t. */
  function edPad(s, list, t) { for (var at = edSum(list), g, len; at < t; at += len) { g = edBarAt(s, at); len = Math.min(t, g.at + g.size) - at; list.push({ rest: true, len: len }); } }
  /** The staff above or under this one (down): the notes, with a grand staff the lower one, then the drums. */
  function edStaff(s, down) {
    var all = s.clefs.map(function (c, i) { return 2 * i; }).concat([4]), to = all[all.indexOf(s.low ? 4 : s.part - s.part % 2) + (down ? 1 : -1)];
    return to !== undefined ? edGo(s, to) : edNo(s, s.low ? "This is the drum staff: Option+Up goes back to the notes." : s.clefs.length < 2 ? "This is the staff of the notes: Option+Down goes to the drums." : "This is the upper staff: Option+Down goes to the lower one.");
  }
  function edVoice(s, v) {
    if (s.low) return edNo(s, "The drums have one voice."); if (v > 2) return edNo(s, "A staff has two voices here: 1 and 2."); if (s.part % 2 === v - 1) return edNo(s, "This is voice " + v + " already.");
    var r = edGo(s, s.part - s.part % 2 + v - 1); if (v === 1) r.say = r.say.replace("Notes. ", "First voice. ").replace("staff. ", "staff. First voice. "); return r;
  }
  /** Another clef for the staff that is worked on, from its start: the notes stay what they are and move on the staff. */
  function edClef(s, clef) {
    var i = s.part >> 1, next; if (s.low) return edNo(s, "The drum staff keeps its own clef."); if (s.clefs[i] === clef) return edNo(s, "This staff has the " + clef + " clef already.");
    next = edCopy(s); next.clefs[i] = clef; return edPast(s, edDone(edTidy(next), clef.charAt(0).toUpperCase() + clef.slice(1) + " clef."));
  }
  /** The clefs a page starts with, or { error }. */
  function edClefs(s, clefs) { var read = srRead({ clef: clefs, notes: [{ rest: true, length: "1/4" }] }); return read.error ? { error: read.error } : clefs.length > 2 ? { error: "The score editor has two staves at the most, and the drums." } : edCopy(s, { clefs: clefs }); }
  /** A second staff under the first one, with a bass clef: a grand staff; or away again, as long as nothing is written on it. */
  function edGrand(s) {
    if (s.clefs.length < 2) return edDone(edCopy(s, { clefs: [s.clefs[0], "bass"] }), "Two staves: Option+Down goes to the lower one.");
    if (edTrim(s.lists[2], 2).length || edTrim(s.lists[3], 3).length) return edNo(s, "Notes stand on the lower staff: remove them first.");
    var next = s.part === 2 || s.part === 3 ? edGo(s, 0).state : edCopy(s); next.lists[2] = []; next.lists[3] = []; next.clefs = [s.clefs[0]]; return edDone(edTidy(next), "One staff.");
  }
  /** What is chosen goes to the other staff, at the same place in the same voice; rests stay where it was. */
  function edCross(s, up) {
    var to = s.part + (up ? -2 : 2); if (s.low) return edNo(s, ED_DRUMS); if (s.clefs.length < 2) return edNo(s, "There is one staff: I adds a second one."); if (to < 0 || to > 3) return edNo(s, up ? "This is the upper staff." : "This is the lower staff."); return edCarry(s, to);
  }
  /** What is chosen goes to another line of notes. */
  function edCarry(s, to) {
    var lo, hi, at, end, t = 0, next, list, taken, i, wall = false; function no(say) { return edNo(s, say); }
    if (s.on) return no("Press Esc first, then choose the note.");
    if (!s.sel || Math.min(s.sel[0], s.sel[1]) === s.notes.length) return no("Choose a note first: the arrows Left and Right."); lo = Math.min(s.sel[0], s.sel[1]); hi = Math.max(s.sel[0], s.sel[1]); while (lo > 0 && s.notes[lo - 1].tie) lo--; while (s.notes[hi].tie) hi++;
    next = edCopy(s); taken = next.notes.slice(lo, hi + 1).map(edOf); if (taken.every(function (n) { return n.rest; })) return no("A rest stays where it is: choose a note."); at = edTime(s, lo); end = edTime(s, hi + 1); list = next.lists[to];
    list.forEach(function (n) { if (!n.rest && t < end && t + n.len > at) wall = true; t += n.len; }); if (wall) return no("Notes stand there already " + (to % 2 === s.part % 2 ? "on the other staff." : "in the other voice."));
    for (i = lo; i <= hi; i++) edPut(next.notes, i, [edSilent(s.notes[i])]); next.lists[s.part] = edTrim(next.notes, s.part);
    edPad(s, list, at); for (i = 0, t = 0; i < list.length && t + list[i].len <= at; i++) t += list[i].len; if (t < at) { list.splice(i, 1, { rest: true, len: at - t }, { rest: true, len: t + list[i].len - at }); i++; }
    edPut(list, i, taken); next.part = to; next.sel = [i, i + taken.length - 1]; next.at = i; edFace(next); return edDone(next, "Moved. " + edPart(next) + (taken.length < 2 ? edName(taken[0]) + ", " : "") + edPlace(s, at) + ".");
  }
  /** One drum more in notes[i], or one less when it is there. */
  function edAdd(s, i, hit) {
    var n = s.notes[i], next = edCopy(s), list; if (!n || n.rest) return edNo(s, "Write a hit first: then Shift and K, S or H adds to it."); if (n.hits.length === 1 && n.hits[0] === hit) return edNo(s, "That is the only drum there: Backspace removes it.");
    list = n.hits.indexOf(hit) < 0 ? n.hits.concat([hit]) : n.hits.filter(function (h) { return h !== hit; }); next.notes[i].hits = Object.keys(SR_DRUMS).filter(function (h) { return list.indexOf(h) >= 0; });
    return edDone(next, edWords(s, next.notes[i]) + ", " + edPlace(s, edTime(s, i)) + ".", next.notes[i].hits);
  }
  /** The arrows Left and Right, Home and End: what is chosen, or while writing the place of the next note. */
  function edMove(s, k, bars, extend) {
    var n = s.notes.length, g, right = k === "ArrowRight" || k === "End", h = s.on ? s.at : s.sel ? s.sel[1] : null, i, t, r, last = s.on ? n : n - 1, wide;
    if (!n) return edNo(s, "Nothing is written yet.");
    if (k === "Home" || k === "End") i = right ? last : 0;
    else if (h === null) i = right ? 0 : n - 1;
    else if (right ? h >= (extend ? n - 1 : n) : h === 0) return edNo(s, right ? "That is the end." : "That is the start.");
    else if (!bars) i = h + (right ? 1 : -1);
    else if (right) {
      g = edBarAt(s, edTime(s, extend ? h + 1 : h)); t = g.at + g.size; for (i = h + 1; i < n && edTime(s, i) < t; i++); if (extend) i = Math.max(h + 1, i - 1);
      wide = srUp(s.grid, edTotal(s)) - edTotal(s); if (!extend && i === n && wide) { r = edCopy(s); r.notes.push({ rest: true, len: wide }); s = r; i = n + 1; }          // the rests that fill the last bar are drawn already; to go past them they are written down
    } else { t = edBarAt(s, edTime(s, h) - 0.5).at; for (i = 0; edTime(s, i) < t; i++); if (i >= h) i = h - 1; }
    if (!s.on) { r = edChoose(s, i, extend); r.kept = true; return r; }
    r = edDone(edCopy(s, { at: i, sign: null }), "The next note goes to " + edPlace(s, edTime(s, i)) + "."); r.kept = true; return r;
  }
  /** Another length for notes[i]. */
  function edResize(s, i, len) {
    if (len < 0.5) return edNo(s, ED_SHORT + "."); if (len > 64) return edNo(s, ED_LONG + "."); if (!SR_NAMES[len]) return edNo(s, ED_SIGN);
    if (edTime(s, i) + len > edMax(s)) return edNo(s, "The score is full: " + ED_MAX_BARS + " bars.");
    var next = edCopy(s), n = edOf(s.notes[i]); n.len = len; edPut(next.notes, i, [n]); return edDone(next, edWords(s, n) + ", " + edLong(len) + ".");
  }
  /** The notes from lo to hi, and for a range the chord names over them. */
  function edTake(s, lo, hi) { var from = edTime(s, lo), to = edTime(s, hi + 1), list = s.notes.slice(lo, hi + 1).map(edOf); delete list[hi - lo].slur; return { low: s.low, notes: list, chords: lo === hi || s.part ? [] : s.chords.filter(function (c) { return c.at >= from && c.at < to; }).map(function (c) { return { at: c.at - from, text: c.text }; }), len: to - from }; }
  /** What was taken, put before notes[i]; it is chosen then, or while writing the next note goes after it. Its names take the place of the names there; with no names of its own it leaves them. */
  function edLay(s, i, clip, say) {
    var from = edTime(s, i), next = edCopy(s); if (clip.low !== s.low) return edNo(s, clip.low ? "Drums were copied: Option+Down goes to their staff." : "Notes were copied: Option+Up goes to their staff."); if (from + clip.len > edMax(s)) return edNo(s, "The score is full: " + ED_MAX_BARS + " bars.");
    edPut(next.notes, i, clip.notes); next.at = i + clip.notes.length; if (!s.on) { next.sel = [i, next.at - 1]; next.at = i; }
    if (clip.chords.length) next.chords = next.chords.filter(function (c) { return c.at < from || c.at >= from + clip.len; }).concat(clip.chords.map(function (c) { return { at: c.at + from, text: c.text }; })).sort(function (a, b) { return a.at - b.at; });
    return edDone(next, say + ": " + edPlace(s, from) + ".");
  }
  /** Up and Down: a half step (up spells a sharp, down a flat), or with Cmd an octave, for notes[lo] to notes[hi] with all they are tied to. */
  function edPitch(s, lo, hi, up, octave) {
    if (s.low) return edNo(s, ED_DRUMS);
    var next = edCopy(s), n = next.notes, i, m, w, any = null, one = lo === hi; while (lo > 0 && n[lo - 1].tie) lo--; while (n[hi].tie) hi++;
    for (i = lo; i <= hi; i++) {
      if (n[i].rest) continue; m = n[i].midi + (octave ? 12 : 1) * (up ? 1 : -1); if (m < ED_LOWEST || m > ED_HIGHEST) return edNo(s, "The notes here go from C 2 to G 6.");
      w = octave ? [n[i].l, n[i].a] : (up ? ED_SHARPS : ED_FLATS)[m % 12]; n[i].l = w[0]; n[i].a = w[1]; n[i].midi = m; any = n[i];
    }
    return any ? edDone(next, one ? edName(any) + "." : "Moved.", one ? any.midi : null) : edNo(s, s.on ? "The last one is a rest: the arrows move a note." : "A rest has no pitch: the arrows move a note.");
  }
  /** 1320c: another tempo, in quarters a minute; the notes stay. Changes one after the other are one step to undo. */
  function edTempo(s, bpm) {
    var asks = +bpm || s.tempo, to = Math.max(40, Math.min(240, Math.round(asks))), last = s.past[s.past.length - 1], more = last && last.tempo !== s.tempo && edScore(last) === edScore(s), next, r; if (to === s.tempo) return edNo(s, "Tempo " + to + (asks > 240 ? ": the fastest here." : asks < 40 ? ": the slowest here." : "."));
    next = edCopy(s, { tempo: to }); r = edDone(next, "Tempo " + to + "."); if (!more) next.past = s.past.concat([edWas(s)]); else if (last.tempo === to) next.past = s.past.slice(0, -1); next.future = []; return r;
  }
  function edTurn(s, back) {
    var from = back ? s.past : s.future, to = back ? s.future : s.past, was = from[from.length - 1], now = edWas(s), r; if (!was) return edNo(s, back ? "Nothing to undo." : "Nothing to redo.");
    r = edDone(edCopy(s, { lists: was.lists, part: was.part, clefs: was.clefs, chords: was.chords, tempo: was.tempo, key: was.key, time: was.time, changes: was.changes, slur: false, sel: s.on ? null : was.sel, at: Math.min(was.at, was.lists[was.part].length), past: back ? from.slice(0, -1) : to.concat([now]), future: back ? to.concat([now]) : from.slice(0, -1) }), back ? "Undone." : "Done again."); r.kept = true; return r;
  }
  /** 1320d: what a mark goes on: while writing the last note, else what is chosen: [first, last], or null. */
  function edAim(s) { var lo = s.sel && Math.min(s.sel[0], s.sel[1]); return s.on ? s.at ? [s.at - 1, s.at - 1] : null : s.sel && lo < s.notes.length ? [lo, Math.min(Math.max(s.sel[0], s.sel[1]), s.notes.length - 1)] : null; }
  var ED_NONE = "Choose a note first: the arrows Left and Right.";
  /** The clef a staff (0, 1) has in the bar g (edBarAt). */
  function edClefAt(s, staff, g) { return s.changes.reduce(function (now, c) { return c.bar <= g.k + 1 && c.clef && c.clef[staff] || now; }, s.clefs[staff]); }
  /** Another key ("D major"), time ({ n, d }) or clef of the staff that is worked on, from the bar of what is chosen on, from the first one when nothing is. The notes stay what they are and, with another time, come to stand in new bars; a later change stays over its music, at the next bar line. */
  function edChange(s, key, time, clef) {
    var g = edBarAt(s, s.on ? edTime(s, s.at) : s.sel ? edTime(s, Math.min(s.sel[0], s.sel[1])) : 0), next = edCopy(s), row = s.part >> 1, mine;
    if (g.k >= ED_MAX_BARS) return edNo(s, "The score is full: " + ED_MAX_BARS + " bars."); if (clef && s.low) return edNo(s, "The drum staff keeps its own clef."); if (key ? key === edKeyOf(g) : time ? edSame(time, g.time) : clef === edClefAt(s, row, g)) return edNo(s, "Bar " + (g.k + 1) + " has that " + (key ? "key" : time ? "time" : "clef") + " already.");
    if (!g.k) { if (key) next.key = key; else if (time) next.time = time; else next.clefs[row] = clef; } else { mine = next.changes.filter(function (c) { return c.bar === g.k + 1; })[0]; if (!mine) next.changes.push(mine = { bar: g.k + 1 }); if (key) mine.key = key; else if (time) mine.time = time; else mine.clef = s.clefs.map(function (c, i) { return i === row ? clef : mine.clef && mine.clef[i] || null; }); next.changes.sort(function (a, b) { return a.bar - b.bar; }); }
    edTidy(next, time ? function (c, done) { if (c.bar <= g.k + 1) return; var at = srBarOf(s.grid, c.bar - 1).at, b = srBarAt(srGrid(next.time, next.key, done), at); c.bar = b.k + (b.at === at ? 1 : 2); } : null); if (next.lists.some(function (l) { return edSum(l) > edMax(next); })) return edNo(s, "The score is full: " + ED_MAX_BARS + " bars.");
    return edDone(next, "From bar " + (g.k + 1) + " on: " + (key || (time ? time.n + "/" + time.d : clef + " clef")) + ".");
  }
  function edSame(a, b) { return a.n === b.n && a.d === b.d; }
  /** The changes with nothing in them that is so already; two that have come to one bar are one. move: gives a change its new bar, from those before it. */
  function edTidy(s, move) {
    var now = { key: s.key, time: s.time, clef: s.clefs }, done = [];
    s.changes.forEach(function (c) {
      var last = done[done.length - 1], clef; if (move) move(c, done); if (c.clef) c.clef = c.clef.slice(0, s.clefs.length); if (last && c.bar > last.bar) last = null;
      if (c.key === now.key) delete c.key; if (c.time && edSame(c.time, now.time)) delete c.time; clef = c.clef && c.clef.map(function (n, i) { return n && n !== now.clef[i] ? n : null; }); if (clef && clef.some(Boolean)) c.clef = clef; else delete c.clef; if (!c.key && !c.time && !c.clef) return;
      now = { key: c.key || now.key, time: c.time || now.time, clef: now.clef.map(function (n, i) { return c.clef && c.clef[i] || n; }) }; if (!last) { done.push(c); return; }
      if (c.key) last.key = c.key; if (c.time) last.time = c.time; if (c.clef) last.clef = c.clef.map(function (n, i) { return n || last.clef && last.clef[i] || null; });
    });
    s.changes = done; return edFace(s);
  }
  function edKeyOf(g) { return g.key.name.replace("♯", "#").replace("♭", "b") + (g.key.minor ? " minor" : " major"); }
  /** A dynamic under the first note that is meant; the same one again, or none, takes it away. */
  function edDyn(s, v) {
    var aim = edAim(s), n = aim && s.notes[aim[0]], next = edCopy(s); if (!n) return edNo(s, ED_NONE); if (n.rest) return edNo(s, "A rest is silent: choose a note for a dynamic."); if (v && v !== "none" && !SR_DYN_WORDS[v]) return edNo(s, "A dynamic is pp, p, mp, mf, f or ff.");
    if (!SR_DYN_WORDS[v] || n.dyn === v) delete next.notes[aim[0]].dyn; else next.notes[aim[0]].dyn = v; v = next.notes[aim[0]].dyn; return edDone(next, (v ? SR_DYN_WORDS[v].replace(/^./, function (c) { return c.toUpperCase(); }) : "No dynamic") + ", " + edPlace(s, edTime(s, aim[0])) + ".", v ? edSound(n) : null);
  }
  /** A hairpin over what is chosen (one note: to the next one); the same again takes it away. */
  function edHairpin(s, way) {
    var aim = edAim(s), next = edCopy(s), all = true, i; if (s.on) return edNo(s, "Press Esc first, then choose the notes."); if (!aim) return edNo(s, ED_NONE); if (aim[0] === aim[1] && s.notes[aim[0] + 1]) next.sel = [aim[0], ++aim[1]];
    for (i = aim[0]; i <= aim[1]; i++) if (s.notes[i].hairpin !== way) all = false; for (i = aim[0]; i <= aim[1]; i++) if (all) delete next.notes[i].hairpin; else next.notes[i].hairpin = way;
    return edDone(next, all ? "No hairpin." : (way === "<" ? "Getting louder: " : "Getting softer: ") + edPlace(s, edTime(s, aim[0])) + " to " + edPlace(s, edTime(s, aim[1])) + ".");
  }
  /** A slur over what is chosen (one note: to the next one), or from the last note on while writing; again takes it away, or ends it. */
  function edSlur(s) {
    var aim = edAim(s), next = edCopy(s), all = true, i, last; if (!aim) return edNo(s, s.on ? "A slur needs a note before it." : ED_NONE);
    if (s.on) { if (s.slur) return edDone(edCopy(s, { slur: false }), "The slur ends here."); if (s.notes[aim[0]].rest) return edNo(s, "A slur needs a note before it."); return edDone(edCopy(s, { slur: true }), "Slur: the next notes are under it, S ends it."); }
    last = aim[0] === aim[1] ? ++aim[1] : aim[1]; if (!s.notes[last]) return edNo(s, "A slur needs a note after this one."); for (i = aim[0]; i <= last; i++) if (s.notes[i].rest) return edNo(s, "A slur goes from note to note: a rest stands there.");
    for (i = aim[0]; i < last; i++) if (!s.notes[i].slur) all = false; for (i = aim[0]; i < last; i++) if (all) delete next.notes[i].slur; else next.notes[i].slur = true; next.sel = aim; next.at = last; next.bow = !all; return edDone(next, all ? "No slur." : "Slur to " + edPlace(s, edTime(s, last)) + ". Shift and the arrows change where it ends.");
  }
  /** Right after S: the slur ends a note later or earlier. */
  function edBow(s, right) {
    var hi = s.sel[1], n = s.notes[hi + (right ? 1 : 0)], next = edCopy(s, { bow: true }); if (right ? !n || n.rest : hi - s.sel[0] < 2) return edDone(next, right ? "The slur ends here: no note comes after it." : "A slur has two notes at the least."); if (right) next.notes[hi].slur = true; else delete next.notes[hi - 1].slur;
    hi += right ? 1 : -1; next.sel = [s.sel[0], hi]; next.at = hi; return edDone(next, "Slur to " + edPlace(s, edTime(s, hi)) + ".");
  }
  /** The chosen note is tied to the next one, when that has its pitch; again takes the tie away. */
  function edTie(s) {
    var aim = edAim(s), n = aim && s.notes[aim[1]], q = aim && s.notes[aim[1] + 1], next = edCopy(s); if (!n) return edNo(s, ED_NONE); if (n.rest) return edNo(s, "A tie needs a note."); if (!q || q.midi !== n.midi) return edNo(s, q && !q.rest ? "The next note has another pitch: a slur (S) joins the two." : "No note comes right after this one."); if (n.tie) delete next.notes[aim[1]].tie; else next.notes[aim[1]].tie = true;
    return edDone(next, n.tie ? "No tie." : edName(n) + " tied.");
  }
  /** Another sign for the note that is meant: its letter stays; what it is tied to goes along. */
  function edAccidental(s, a) {
    var aim = edAim(s), next = edCopy(s), n = next.notes, lo, hi, i, m; if (s.low) return edNo(s, ED_DRUMS); if (!aim) return edNo(s, ED_NONE); if (aim[0] !== aim[1] || n[aim[0]].rest) return edNo(s, "Choose one note for a sign."); lo = hi = aim[0]; while (lo > 0 && n[lo - 1].tie) lo--; while (n[hi].tie) hi++;
    m = n[lo].midi - n[lo].a + a; if (m < ED_LOWEST || m > ED_HIGHEST) return edNo(s, "The notes here go from C 2 to G 6."); for (i = lo; i <= hi; i++) { n[i].a = a; n[i].midi = m; } return edDone(next, edName(n[lo]) + ".", m);
  }
  /** What the palettes and the properties do: key ("D major"), time ("3/4"), clef ("bass"), length (32nds), voice, sign (-2 to 2), dyn ("pp" to "ff", "none"), hairpin, slur, tie. */
  function edSet(s, what, v) {
    var t, aim = edAim(s), r; if (s.typing) s = edCopy(s, { typing: null });
    if (what === "time") { t = String(v).split("/"); t = { n: +t[0], d: +t[1] }; }
    r = what === "key" ? edChange(s, v) : what === "time" ? edChange(s, null, t) : what === "clef" ? edChange(s, null, null, v) : what === "dyn" ? edDyn(s, v) : what === "hairpin" ? edHairpin(s, v) : what === "slur" ? edSlur(s) : what === "tie" ? s.on ? edDo(s, { key: "t" }) : edTie(s) : !aim ? edNo(s, ED_NONE) : what === "sign" ? edAccidental(s, +v)
      : what === "voice" ? s.low ? edNo(s, "The drums have one voice.") : +v === s.part % 2 + 1 ? edNo(s, "This is voice " + v + " already.") : edCarry(s, s.part - s.part % 2 + +v - 1) : aim[0] !== aim[1] ? edNo(s, "Choose one note to change its length.") : edResize(s, aim[0], +v);
    return edPast(s, r);
  }
  // A dynamic being typed (Cmd+D): the letters p, m and f; Esc, Return or Space end it. None: it goes.
  function edTypeDyn(s, e) {
    var k = e.key, t = s.typing, text = t.text; if (e.cmd) return k.toLowerCase() === "z" ? edDone(edCopy(s, { typing: null }), "The dynamic is as it was.") : null;
    if (k === "Backspace") text = text.slice(0, -1); else if (/^[pmf]$/i.test(k)) text = (text + k.toLowerCase()).slice(0, 3); else if (k === "Escape" || k === "Enter" || k === " ") { if (text && !SR_DYN_WORDS[text]) return edNo(s, "A dynamic is pp, p, mp, mf, f or ff."); s = edCopy(s, { typing: null }); return text === (s.notes[edAim(s)[0]].dyn || "") ? edDone(s, "Dynamic: " + (text || "none") + ".") : edDyn(s, text || "none"); } else return null;
    return edDone(edCopy(s, { typing: { dyn: true, text: text } }), "Dynamic: " + (text || "none") + ". Esc ends.");
  }
  // A chord name being typed (Cmd+K): Space and ; go on to the next beat, Cmd+Right and Cmd+Left to the next and the last bar, Esc and Return end it. An empty name takes the name away.
  function edType(s, e) {
    var k = e.key, t = s.typing, g = edBarAt(s, t.at), go, next;
    if (!e.cmd && k.length === 1 && /[A-Za-z0-9#+]/.test(k)) return edDone(edCopy(s, { typing: { at: t.at, text: t.text ? t.text + k.toLowerCase() : k.toUpperCase() } }), "Chord: " + (t.text + k) + ".");
    if (!e.cmd && k === "Backspace") return edDone(edCopy(s, { typing: { at: t.at, text: t.text.slice(0, -1) } }), "Chord: " + (t.text.slice(0, -1) || "none") + ".");
    if (e.cmd && k.toLowerCase() === "z") return edDone(edCopy(s, { typing: null }), "The name is as it was.");
    if (k === "Escape" || k === "Enter") go = -1; else if (!e.cmd && (k === " " || k === ";")) go = t.at + edBeat(s, t.at); else if (e.cmd && k === "ArrowRight") go = g.at + g.size; else if (e.cmd && k === "ArrowLeft") go = t.at ? edBarAt(s, t.at - 0.5).at : 0; else return null;
    if (t.text && !srChord(t.text)) return edNo(s, srNoChord(t.text).replace("t", "T")); if (go >= edMax(s)) return edNo(s, "The score is full: " + ED_MAX_BARS + " bars.");
    next = edCopy(s, { typing: null }); next.chords = next.chords.filter(function (c) { return c.at !== t.at; }).concat(t.text ? [{ at: t.at, text: t.text }] : []).sort(function (a, b) { return a.at - b.at; });
    if (go < 0) return edDone(next, "Chord names are off."); next.typing = edTyping(next, go); return edDone(next, edOver(s, go));
  }
  function edTyping(s, at) { var was = s.chords.filter(function (c) { return c.at === at; })[0]; return { at: at, text: was ? was.text : "" }; }
  function edOver(s, at) { return "Chord, " + edPlace(s, at) + ": Space goes on, Esc ends."; }
  function edDo(s, e) {
    var bow = s.bow; if (bow) { s = edCopy(s, { bow: false }); if (e.shift && !e.cmd && !e.alt && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return edBow(s, e.key === "ArrowRight"); }
    var k = String(e.key), low = k.toLowerCase(), last = s.notes[s.at - 1], n, m, i, from, lo = s.sel && Math.min(s.sel[0], s.sel[1]), hi = s.sel && Math.max(s.sel[0], s.sel[1]), free = s.sel && lo === s.notes.length, way = k === "ArrowLeft" || k === "ArrowRight";
    function no(say) { return edNo(s, say); }
    function add(note, words, sound, tied) {
      if (edTime(s, s.at) + note.len > edMax(s)) return no("The score is full: " + ED_MAX_BARS + " bars.");
      var next = edCopy(s, { sign: null, at: s.at + 1 }); if (tied) next.notes[s.at - 1].tie = true; if (s.slur) { if (note.rest || !last || last.rest) next.slur = false; else next.notes[s.at - 1].slur = true; } edPut(next.notes, s.at, [note]); return edDone(next, words + ", " + SR_NAMES[note.len] + ", " + edPlace(s, edTime(s, s.at)) + ".", sound);
    }
    if (e.alt) return s.typing || e.shift ? null : e.cmd ? /^[1-4]$/.test(k) ? edVoice(s, +k) : null : k === "ArrowUp" || k === "ArrowDown" ? edStaff(s, k === "ArrowDown") : null; if (s.typing) return s.typing.dyn ? edTypeDyn(s, e) : edType(s, e);
    if (!e.cmd && (k === "<" || k === ">" && !s.on)) return edHairpin(s, k);
    if (low === "i" && !e.cmd && !e.shift) return edGrand(s); if (e.cmd && e.shift && (k === "ArrowUp" || k === "ArrowDown")) return edCross(s, k === "ArrowUp");
    if (s.low && !e.cmd) {          // the drum staff: K, S and H write a hit, with Shift one is added to the last hit, or to the one that is chosen
      if (ED_HITS[low]) return e.shift ? s.on ? edAdd(s, s.at - 1, ED_HITS[low]) : s.sel && lo === hi ? edAdd(s, lo, ED_HITS[low]) : no("Choose one hit to add a drum to it.") : s.on ? add({ hits: [ED_HITS[low]], len: edLen(s) }, edWords(s, { hits: [ED_HITS[low]] }), [ED_HITS[low]]) : no("Press N to write.");
      if (/^[a-g+=\-t]$/.test(low) && !e.shift) return no(low === "t" ? "A hit is not tied: it sounds once." : ED_DRUMS);
    }
    if (e.cmd) {
      if (low === "z") return edTurn(s, !e.shift);
      if (way || !e.shift && (k === "Home" || k === "End")) return e.shift && s.on ? no("Press Esc first: then Shift and the arrows choose a range.") : edMove(s, k, true, e.shift);
      if (e.shift) return null;
      if (low === "k") { from = s.on ? edTime(s, s.at) : s.sel ? edTime(s, lo) : 0; m = edBarAt(s, from); i = edBeat(s, from); from = Math.min(m.at + Math.floor((from - m.at) / i) * i, edMax(s) - i); return edDone(edCopy(s, { typing: edTyping(s, from) }), edOver(s, from)); }
      if (low === "d") { m = edAim(s); return !m ? no(ED_NONE) : s.notes[m[0]].rest ? no("A rest is silent: choose a note for a dynamic.") : edDone(edCopy(s, { typing: { dyn: true, text: s.notes[m[0]].dyn || "" } }), "Dynamic, " + edPlace(s, edTime(s, m[0])) + ": type pp, p, mp, mf, f or ff, Esc ends."); }
      if (low === "v") return !s.clip ? no("Nothing is copied yet.") : s.on ? edLay(s, s.at, s.clip, "Pasted") : s.sel ? edLay(s, lo, s.clip, "Pasted") : no("Choose a place first: the arrows Left and Right choose a note.");
      if (low === "c" || low === "x") {
        if (!s.sel) return null; if (free) return no("Nothing stands here yet."); n = edCopy(s, { clip: edTake(s, lo, hi) }); i = hi - lo + 1; if (low === "x") for (m = lo; m <= hi; m++) edPut(n.notes, m, [edSilent(s.notes[m])]);
        return edDone(n, (low === "x" ? "Cut: " : "Copied: ") + i + (i === 1 ? " note or rest." : " notes and rests."));
      }
      if (k !== "ArrowUp" && k !== "ArrowDown") return null;
    } else {
      if (low === "n" && !e.shift) { if (s.on) return edDone(edCopy(s, { on: false, sign: null, slur: false }), "Writing is off."); i = s.sel ? lo : s.notes.length; return edDone(edCopy(s, { on: true, sign: null, sel: null, at: i }), "Writing. The next note goes to " + edPlace(s, edTime(s, i)) + "."); }
      if (k === "Escape") return s.on ? edDone(edCopy(s, { on: false, sign: null, slur: false }), "Writing is off.") : s.sel ? edDone(edCopy(s, { sel: null }), "Nothing is chosen.") : null;
      if (way) return e.shift && s.on ? no("Press Esc first: then Shift and the arrows choose a range.") : edMove(s, k, false, e.shift);
    }
    if (!s.on) {
      // what is chosen gets another length, another pitch, goes, or comes again
      if (k === "ArrowUp" || k === "ArrowDown") return e.shift || !s.sel ? null : free ? no("Nothing stands here yet.") : edPitch(s, lo, hi, k === "ArrowUp", e.cmd);
      if ((low === "s" || low === "t") && !e.shift && s.sel) return low === "s" ? edSlur(s) : edTie(s); if (/^[a-g0+=\-t]$/.test(low) && !e.shift) return no("Press N to write.");
      if (e.shift && !edDotKey(k) || !/^[1-9.>:wqr]$/.test(low) && k !== "Delete" && k !== "Backspace") return null;
      if (!s.sel) return no(s.notes.length ? "Choose a note first: the arrows Left and Right." : "Press N to write."); if (free) return no("Nothing stands here yet.");
      if (low === "r") return edLay(s, hi + 1, edTake(s, lo, hi), "Again");
      if (k === "Delete" || k === "Backspace") { n = edCopy(s); for (i = lo; i <= hi; i++) edPut(n.notes, i, [edSilent(s.notes[i])]); return edDone(n, lo === hi ? edWords(s, s.notes[lo]) + " removed." : hi - lo + 1 + " removed."); }
      if (lo !== hi) return no("Choose one note to change its length."); m = s.notes[lo].len;
      if (/[1-9]/.test(k)) return ED_LENGTHS[k] ? edResize(s, lo, ED_LENGTHS[k]) : no(ED_LONG + ": key 8.");
      if (edDotKey(k)) return m === 0.5 ? no(ED_DOT) : edResize(s, lo, edDots(k, m).len);
      return edResize(s, lo, low === "w" ? m * 2 : m / 2);
    }
    if (!e.cmd) {
      if (e.shift && (low === "w" || low === "q")) return last ? edResize(s, s.at - 1, low === "w" ? last.len * 2 : last.len / 2) : no("Nothing is written yet.");
      if (low === "r" && !e.shift) return last ? edLay(s, s.at, edTake(s, s.at - 1, s.at - 1), "Again") : no("Nothing is written yet.");
      if (/^[1-9]$/.test(k)) return ED_LENGTHS[k] ? edDone(edCopy(s, { base: ED_LENGTHS[k], dot: false }), "Next: " + SR_NAMES[ED_LENGTHS[k]] + ".") : no(ED_LONG + ": key 8.");
      if (edDotKey(k)) { m = edDots(k, edLen(s)); return s.base === 0.5 ? no(ED_DOT) : !SR_NAMES[m.len] ? no(ED_SIGN) : edDone(edCopy(s, { dot: m.dot }), "Next: " + SR_NAMES[m.len] + "."); }
      if (k === "+" || k === "-" || k === "=") { i = { "+": 1, "-": -1, "=": 0 }[k]; n = s.sign === i ? null : i; return edDone(edCopy(s, { sign: n }), n === null ? "Next: no sign of its own." : "Next: " + { "1": "sharp", "-1": "flat", "0": "natural" }[n] + "."); }
      if (k === "0") return add({ rest: true, len: edLen(s) }, "Rest");
      if (/^[a-g]$/.test(low) && !e.shift) {          // the nearest note of that name to the one before (to the middle line at the start); where that is off the staff's range, the next one inside
        from = 34 - SR_CLEFS[edClefAt(s, s.part >> 1, edBarAt(s, edTime(s, s.at)))]; for (i = s.at - 1; i >= 0; i--) if (!s.notes[i].rest) { from = edStep(s.notes[i]); break; }
        m = from + ("cdefgab".indexOf(low) - from % 7 + 10) % 7 - 3; n = null;
        [m, m - 7, m + 7].forEach(function (step) { var c = edTo(step, s.sign === null ? edReads(s, step) : s.sign); if (!n && edInside(c)) n = c; });
        n.len = edLen(s); return add(n, edName(n), n.midi);
      }
      if (low === "s" && !e.shift) return edSlur(s);
      if (low === "t" && !e.shift) return !last || last.rest ? no("A tie needs a note before it.") : add({ l: last.l, a: last.a, midi: last.midi, len: edLen(s) }, edName(last) + " tied", null, true);
      if (k === "Backspace" || k === "Delete") {          // the note before the cursor: at the end it goes, in the middle a rest stays
        if (!last) return no("Nothing to remove."); n = edCopy(s, { at: s.at - 1 }); if (s.at === s.notes.length) n.notes.pop(); else edPut(n.notes, s.at - 1, [edSilent(last)]); edPut(n.notes, n.notes.length, []); return edDone(n, edWords(s, last) + " removed.");
      }
      if (k !== "ArrowUp" && k !== "ArrowDown" || e.shift) return null;
    }
    return last ? edPitch(s, s.at - 1, s.at - 1, k === "ArrowUp", e.cmd) : no("Nothing is written yet.");          // while writing the arrows change the note before the cursor
  }
  function edLength(len) { var d = 32; while (len % 1) { len *= 2; d *= 2; } while (d > 1 && len % 2 === 0) { len /= 2; d /= 2; } return len + "/" + d; }
  function edMarked(o, n) { if (n.tie) o.tie = true; if (n.slur) o.slur = true; if (n.dyn) o.dyn = n.dyn; if (n.hairpin) o.hairpin = n.hairpin; return o; }
  /** One line as e1's plain data; staff and voice are said when they are not the first. */
  function edRows(list, part) { return list.map(function (n) { var o = n.rest ? { rest: true } : { pitch: "CDEFGAB".charAt(n.l) + ED_SIGN_TEXT[n.a] + edOctave(n) }; o.length = edLength(n.len); edMarked(o, n); if (part > 1) o.staff = 2; if (part % 2) o.voice = 2; return o; }); }
  /** The score as e1's plain data: what "Copy as score" gives and srRead reads. The chord names are the lane note's list, beats of a quarter; the first line is filled with rests up to the bar where the last one ends (and up to `upto`). whole: with the rests at the end of the other lines, for the drawing. */
  function edData(s, upto, whole) {
    var hits = edDrums(s), end = edSum(edMelody(s)), more = [1, 2, 3].map(function (p) { return whole ? s.lists[p] : edTrim(s.lists[p], p); }), to = Math.max.apply(null, [end, s.chords.length ? s.chords[s.chords.length - 1].at + 1 : 0, edSum(hits), upto || 0].concat(more.map(edSum))), list = edRows(edMelody(s), 0), i, out;
    if (to > end) for (to = srUp(s.grid, to); end < to; end = i) { i = edBarAt(s, end); i = i.at + i.size; list.push({ rest: true, length: edLength(i - end) }); }
    more.forEach(function (l, i) { list = list.concat(edRows(l, i + 1)); });
    out = { kind: "score", key: s.key, tempo_bpm: s.tempo, time: { n: s.time.n, d: s.time.d } }; if (s.clefs.join() !== "treble") out.clef = s.clefs.length > 1 ? s.clefs.slice() : s.clefs[0]; i = s.changes.filter(function (c) { return whole || srBarOf(s.grid, c.bar - 1).at < end; }).map(function (c) { c = edOf(c); if (c.clef && s.clefs.length < 2) c.clef = c.clef[0]; return c; }); if (i.length) out.changes = i; out.notes = list;
    if (hits.length) out.drums = hits.map(function (n) { return edMarked(n.rest ? { rest: true, length: edLength(n.len) } : { hits: n.hits.slice(), length: edLength(n.len) }, n); });
    if (s.chords.length) {
      end = srUp(s.grid, end); out.chords = s.chords[0].at ? [{ rest: true, beats: s.chords[0].at / 8 }] : [];
      s.chords.forEach(function (c, i) { out.chords.push({ chord: c.text, beats: ((s.chords[i + 1] ? s.chords[i + 1].at : end) - c.at) / 8 }); });
    }
    return out;
  }
  function edText(s) { var d = edData(s); function rows(name, list) { return "  \"" + name + "\": [\n" + list.map(function (n) { return "    " + JSON.stringify(n); }).join(",\n") + "\n  ]"; } return "{\n  \"kind\": \"score\",\n  \"key\": " + JSON.stringify(d.key) + ",\n  \"tempo_bpm\": " + d.tempo_bpm + ",\n  \"time\": " + JSON.stringify(d.time) + ",\n" + (d.clef ? "  \"clef\": " + JSON.stringify(d.clef) + ",\n" : "") + (d.changes ? rows("changes", d.changes) + ",\n" : "") + rows("notes", d.notes) + (d.drums ? ",\n" + rows("drums", d.drums) : "") + (d.chords ? ",\n" + rows("chords", d.chords) : "") + "\n}\n"; }
  /** 1320a: what is kept while the page is away (another note, a change between light and dark): the lines of music as they were written, the chord names, the clefs and which line is worked on; not the undo steps. */
  function edKeep(s) {
    var d = edData(s), out = { v: 1, notes: edRows(edMelody(s), 0), drums: (d.drums || []).slice(0, edDrums(s).length), chords: s.chords.map(edOf), low: s.low };
    if (s.part % 4 || s.clefs.join() !== "treble" || s.lists.some(function (l, i) { return i % 4 && l.length; })) { out.part = s.part; out.clefs = s.clefs.slice(); out.more = [1, 2, 3].map(function (p) { return edRows(edTrim(s.lists[p], p), p); }); } if (s.tempo !== s.first) out.tempo = s.tempo; if (s.changes.length || s.key !== s.asked.key || s.time !== s.asked.time) { out.key = s.key; out.time = s.time; out.changes = s.changes.map(edOf); } return out;
  }
  /** The state with what was kept, or null when it is not a score that this page can write. */
  function edBack(s, kept) {
    var ok = !!kept && kept.v === 1 && [kept.notes, kept.drums, kept.chords].every(Array.isArray), last = -1, lists, chords, next, clefs = kept && kept.clefs || ["treble"], more = kept && kept.more || [[], [], []], part = kept && kept.part !== undefined ? kept.part : kept && kept.low ? 4 : 0;
    function row(e, make) { var len = e ? srLength(e.length) : 0, n = !len ? null : e.rest ? { rest: true } : make(e); if (!n) { ok = false; return {}; } n.len = len; ["dyn", "hairpin", "slur"].forEach(function (k) { if (e[k]) n[k] = e[k]; }); return n; }
    if (ok && kept.changes) { s = edOf(s); s.key = kept.key; s.time = kept.time; if (!Array.isArray(kept.changes) || !s.time || srGrid(s.time, s.key, kept.changes).error || kept.changes.some(function (c) { return c.clef && c.clef.length > (kept.clefs || [0]).length; })) return null; s.key = edKeyOf(srGrid(s.time, s.key)[0]); s.changes = kept.changes.map(edOf); edFace(s); } var max = edMax(s);
    ok = ok && [clefs, more].every(Array.isArray) && more.length === 3 && more.every(Array.isArray) && (clefs.length === 1 || clefs.length === 2) && clefs.every(function (c) { return SR_CLEFS.hasOwnProperty(c); }) && [0, 1, 2, 3, 4].indexOf(part) >= 0 && (clefs.length > 1 || part !== 2 && part !== 3 && !more[1].length && !more[2].length); if (!ok) return null;
    lists = [kept.notes].concat(more).map(function (l) { return l.map(function (e) { return row(e, function () { var p = srPitch(e.pitch), n = p && { l: p.l, a: p.a, midi: p.midi }; if (n && e.tie) n.tie = true; return n; }); }); });
    lists[4] = kept.drums.map(function (e) { return row(e, function () { var hits = Object.keys(SR_DRUMS).filter(function (h) { return [].concat(e.hits).indexOf(h) >= 0; }); return hits.length ? { hits: hits } : null; }); });
    chords = kept.chords.map(function (c) { if (!c || !(c.at > last) || c.at % 4 || c.at >= max || !srChord(c.text)) { ok = false; return {}; } last = c.at; return { at: c.at, text: String(c.text) }; });
    if (!ok || lists.some(function (l) { return edSum(l) > max; })) return null;
    next = edCopy(s, { lists: lists, part: part, clefs: clefs.slice(), chords: chords, tempo: kept.tempo >= 40 && kept.tempo <= 240 ? Math.round(kept.tempo) : s.tempo, sel: null, typing: null, on: false }); next.at = next.notes.length;
    return edPlain(next) || srRead(edData(next)).error ? null : next;
  }
  /** What is drawn: { score (srRead's), own (for each entry the note it is a part of, -1 for the rests that fill up), part (for each entry the line of music it is on, counted as in `lists`), split (how many entries stand before those of the drums), cursor (the entry where the next note goes or the free place that is chosen, else -1) }. There is always a place for it: a full bar gets an empty one after it. The drum staff is there when something is written on it, and while it is worked on; a bar of a second voice too. */
  function edShown(s) {
    if (s.typing && s.typing.dyn) { var text = s.typing.text, mine; s = edCopy(s, { typing: null }); mine = s.notes[edAim(s)[0]]; if (SR_DYN_WORDS[text]) mine.dyn = text; else delete mine.dyn; }
    var n = s.notes.length, end = s.on ? s.at === n : !!s.sel && s.sel[1] === n, place = s.on ? edTime(s, s.at) : end ? edTotal(s) : -1, d = edData(s, Math.max(s.typing ? s.typing.at + 1 : 0, s.part && end ? place + 1 : 0), true), len = d.notes.reduce(function (t, x) { return t + (x.staff || x.voice ? 0 : srLength(x.length)); }, 0), cursor = -1, own = [], part = [], split = -1, blank = { rest: true, length: edLength(edBarAt(s).size) };
    if (!len || !s.part && end && place === len && edBarAt(s, len).at === len) d.notes.push({ rest: true, length: edLength(edBarAt(s, len).size) }); if (s.low && !d.drums) d.drums = [blank];
    if (s.part % 2 && !n) d.notes.push(s.part > 1 ? { rest: true, length: blank.length, staff: 2, voice: 2 } : { rest: true, length: blank.length, voice: 2 });
    var score = srRead(d), from = place >= 0 ? place : s.sel ? edTime(s, Math.min(s.sel[0], s.sel[1])) : -1, to = place >= 0 || !s.sel ? from : edTime(s, Math.max(s.sel[0], s.sel[1]) + 1) - 0.5;
    if (s.part % 2 && from >= 0) score.staves[s.part >> 1].voices[1].forEach(function (b, k) { if (k >= edBarAt(s, from).k && k <= edBarAt(s, to).k) b.quiet = false; });
    if (s.typing) score.names = score.names.filter(function (c) { return c.at !== s.typing.at; }).concat([{ at: s.typing.at, len: 0, text: s.typing.text + "_", notes: [], typing: true }]).sort(function (a, b) { return a.at - b.at; });
    srParts(score).forEach(function (p) {
      var id = p.drums ? 4 : 2 * p.staff + p.voice, list = s.lists[id], i = 0, to = list.length ? list[0].len : 0; if (p.drums) split = own.length;
      p.bars.forEach(function (b, k) { var start = srBarOf(s.grid, k).at; b.forEach(function (e) { var at = start + e.at; while (i < list.length && at >= to) { i++; if (i < list.length) to += list[i].len; } own.push(i < list.length ? i : -1); part.push(id); if (id === s.part && place >= 0 && cursor < 0 && at >= place) cursor = own.length - 1; }); });
    });
    return { score: score, own: own, part: part, split: split < 0 ? own.length : split, cursor: cursor };
  }
  /** Which entry is at (x, y)? list: what engrave gives. The line it is on, or the nearest one; on it the last one that begins (with its signs) before x, else the first; of two voices the one whose note is nearer. */
  function edHit(list, x, y) {
    function far(r) { return y < r.top ? r.top - y : Math.max(0, y - r.bottom); }
    var near = Math.min.apply(null, list.map(far)), top = null, best = {}, out = -1;
    list.forEach(function (r, i) { if (far(r) !== near || top !== null && r.top !== top) return; top = r.top; var was = best[r.part]; if (was === undefined || r.left <= x) best[r.part] = i; });
    Object.keys(best).forEach(function (p) { var i = best[p], a = list[i], b = list[out], miss = function (r) { return r.end < x || r.left > x; }; if (!b || miss(b) && !miss(a) || miss(a) === miss(b) && Math.abs(a.y - y) < Math.abs(b.y - y)) out = i; }); return out;
  }
  // ==== score editor core END ====================================================================================================================
