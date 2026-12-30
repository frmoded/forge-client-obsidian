  // ==== score files BEGIN (2026-12-29-1320a) ========================================================================================================
  // Pure (goal e, stage e6): what a score sounds, and the two files other music programs open: MusicXML and MIDI. A score is e1's plain data (edData), read by srRead; times are in 32nds of a whole note.
  /** What Play sounds: { melody: [[at, len, midi]] of all staves and voices, lines: the same one by one, chords: [[at, len, midi]], drums: [[at, hit]], end }. */
  function sfSounds(data) { var all = srSounds(srRead(data)), lines = all.lines.map(function (l) { return l.notes; }); return { melody: [].concat.apply([], lines), lines: lines, chords: all.chords, drums: all.drums, end: all.end }; }
  var SF_KEYS = { kick: 36, snare: 38, hihat: 42 }, SF_TICKS = 60;          // ticks of a 32nd: 480 a quarter
  /** The score as a MIDI file, a list of bytes: the tempo, the time and the key; the notes on channel 1, the chords softer on channel 2, the drums on channel 10; a second voice and a lower staff on tracks and channels of their own, from 3 on. */
  function sfMidi(data) {
    var s = srRead(data), all = sfSounds(data), loud = srLoud(s), tempo = Math.round(6e7 / s.tempo);
    function big(n, size) { var out = []; while (size--) out.push(Math.floor(n / Math.pow(256, size)) % 256); return out; }
    function wait(n) { var out = [n % 128]; while ((n = Math.floor(n / 128))) out.unshift(128 + n % 128); return out; }
    function chars(t) { return t.split("").map(function (c) { return c.charCodeAt(0); }); }
    function track(name, events) {          // events: [tick, order, bytes]; at the same moment a note ends before the next begins
      var now = 0, body = [0, 255, 3, name.length].concat(chars(name)); events.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).forEach(function (e) { body = body.concat(wait(e[0] - now), e[2]); now = e[0]; });
      body = body.concat(wait(all.end * SF_TICKS - now), [255, 47, 0]); return chars("MTrk").concat(big(body.length, 4), body);
    }
    function notes(list, channel, most, staff) { var out = []; list.forEach(function (n) { out.push([n[0] * SF_TICKS, 1, [144 + channel, n[2], Math.round(most * (1 + 16 * loud(staff, n[0]) / 90))]], [(n[0] + n[1]) * SF_TICKS, 0, [128 + channel, n[2], 0]]); }); return out; }
    var signs = [[0, 0, [255, 81, 3].concat(big(tempo, 3))]], staffs = srSounds(s).lines.map(function (l) { return l.staff; }); s.grid.forEach(function (g) {
      if (g.at >= all.end) return; if (!g.fresh || g.fresh.time) signs.push([g.at * SF_TICKS, 0, [255, 88, 4, g.time.n, Math.log(g.time.d) / Math.LN2, g.time.d === 8 ? 36 : 24, 8]]); if (!g.fresh || g.fresh.key) signs.push([g.at * SF_TICKS, 0, [255, 89, 2, (g.fifths + 256) % 256, g.key.minor ? 1 : 0]]);
    });
    var tracks = [track("Score", signs)].concat(all.lines.map(function (l, i) { var channel = i ? i + 1 : 0; return i && !l.length ? null : track(i ? "Melody " + (i + 1) : "Melody", [[0, 0, [192 + channel, 0]]].concat(notes(l, channel, 90, staffs[i]))); }).filter(Boolean));
    if (all.chords.length) tracks.push(track("Chords", [[0, 0, [193, 0]]].concat(notes(all.chords, 1, 56, 0))));
    if (all.drums.length) tracks.push(track("Drums", notes(all.drums.map(function (d) { return [d[0], 1, SF_KEYS[d[1]]]; }), 9, 90, s.staves.length)));
    return chars("MThd").concat(big(6, 4), big(1, 2), big(tracks.length, 2), big(8 * SF_TICKS, 2), Array.prototype.concat.apply([], tracks));
  }
  var SF_TYPES = { 64: "breve", 32: "whole", 16: "half", 8: "quarter", 4: "eighth", 2: "16th", 1: "32nd", 0.5: "64th" }, SF_KINDS = { "": "major", m: "minor", dim: "diminished", aug: "augmented" }, SF_LINES = { kick: ["F", 4, "BassDrum", "Bass Drum"], snare: ["C", 5, "SnareDrum", "Snare Drum"], hihat: ["G", 5, "HiHat", "Hi-Hat"] };
  /** The score as MusicXML 3.1: the notes with the chord names over them, and the drums as a second part. A length is counted in 64ths. */
  function sfXml(data) {
    var s = srRead(data), bar, at, staves = s.staves.length, staff = 1, voice = 1, clefs = { treble: ["G", 2], bass: ["F", 4], alto: ["C", 3], tenor: ["C", 4] }, out = ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">', '<score-partwise version="3.1">', "<part-list>", '<score-part id="P1"><part-name>Melody</part-name><score-instrument id="P1-I1"><instrument-name>Piano</instrument-name></score-instrument><midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>1</midi-program></midi-instrument></score-part>'];
    function length(e) { var dots = ""; for (var i = srDots(e.len); i > 0; i--) dots += "<dot/>"; return "<duration>" + 2 * e.len + "</duration>@<voice>" + voice + "</voice>" + (e.whole ? "" : "<type>" + SF_TYPES[srPlain(e.len)] + "</type>" + dots) + "%" + (staves > 1 ? "<staff>" + staff + "</staff>" : ""); }
    function rest(e) { return "<note><rest" + (e.whole ? ' measure="yes"' : "") + "/>" + length(e).replace("@", "").replace("%", "") + "</note>"; }
    function head(k, clef, pitched, tempo) {          // the first bar says everything, a later one what changes there
      var g = srBarOf(s.grid, k), f = k ? g.fresh : { key: true, time: true }; if (!f) return ""; if (k && !clef && !f.time && !(f.key && pitched)) return "";
      return "<attributes>" + (k ? "" : "<divisions>16</divisions>") + (f.key && (pitched || !k) ? "<key><fifths>" + (pitched ? g.fifths : 0) + "</fifths>" + (g.key.minor ? "<mode>minor</mode>" : "<mode>major</mode>") + "</key>" : "") + (f.time ? "<time><beats>" + g.time.n + "</beats><beat-type>" + g.time.d + "</beat-type></time>" : "") + clef + "</attributes>" + (k ? "" : tempo);
    }
    // The dynamic and the hairpin that begin at an entry, the hairpin that ends after it, and its slur.
    function words(x) { return '<direction placement="below"><direction-type>' + x + "</direction-type><voice>" + voice + "</voice>" + (staves > 1 ? "<staff>" + staff + "</staff>" : "") + "</direction>"; }
    function before(e, was) { return (e.dyn ? words("<dynamics><" + e.dyn + "/></dynamics>") : "") + (e.hairpin && e.hairpin !== was ? words('<wedge type="' + (e.hairpin === "<" ? "crescendo" : "diminuendo") + '"/>') : ""); }
    function after(e, next) { return e.hairpin && (!next || next.hairpin !== e.hairpin) ? words('<wedge type="stop"/>') : ""; }
    function next(bars, k, i) { return bars[k][i + 1] || (bars[k + 1] || [])[0]; }
    if (s.drums) out.push('<score-part id="P2"><part-name>Drums</part-name>' + Object.keys(SF_LINES).map(function (h) { return '<score-instrument id="P2-' + h + '"><instrument-name>' + SF_LINES[h][3] + "</instrument-name></score-instrument>"; }).join("") + Object.keys(SF_LINES).map(function (h) { return '<midi-instrument id="P2-' + h + '"><midi-channel>10</midi-channel><midi-unpitched>' + (SF_KEYS[h] + 1) + "</midi-unpitched></midi-instrument>"; }).join("") + "</score-part>");
    out.push("</part-list>", '<part id="P1">'); var parts = srParts(s).filter(function (p) { return !p.drums; });
    s.bars.forEach(function (b, k) {
      bar = srBarOf(s.grid, k).size; at = srBarOf(s.grid, k).at; out.push('<measure number="' + (k + 1) + '">' + head(k, (staves > 1 && !k ? "<staves>" + staves + "</staves>" : "") + s.staves.map(function (t, i) { var c = srClef(s, i, k); return k && c === srClef(s, i, k - 1) ? "" : "<clef" + (staves > 1 ? ' number="' + (i + 1) + '"' : "") + "><sign>" + clefs[c][0] + "</sign><line>" + clefs[c][1] + "</line></clef>"; }).join(""), true, '<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>' + s.tempo + '</per-minute></metronome></direction-type><sound tempo="' + s.tempo + '"/></direction>'));
      var names = s.names.filter(function (c) { return c.at >= at && c.at < at + bar; });
      parts.forEach(function (p, line) { var held = p.held || {}, b = p.bars[k]; if (!b.length) return; staff = p.staff + 1; voice = 4 * p.staff + p.voice + 1; if (line) out.push("<backup><duration>" + 2 * bar + "</duration></backup>"); b.forEach(function (e, i) {
        if (!line) names.filter(function (c) { var here = c.at - at; return here >= e.at && (here < e.at + e.len || i === b.length - 1); }).forEach(function (c) {
          var m = /^(.)([#b]?)(.*)$/.exec(c.text), off = 2 * (c.at - at - e.at); out.push("<harmony><root><root-step>" + m[1] + "</root-step>" + (m[2] ? "<root-alter>" + (m[2] === "#" ? 1 : -1) + "</root-alter>" : "") + "</root><kind>" + SF_KINDS[m[3]] + "</kind>" + (off ? "<offset>" + off + "</offset>" : "") + "</harmony>");
        });
        var follows = next(p.bars, k, i), slur = p.slur, going = {}, bows = ""; out.push(before(e, p.way)); p.way = e.hairpin; if (e.rest) { out.push(rest(e), after(e, follows)); held = {}; return; }
        p.slur = !!e.slur; if (slur && !e.slur) bows = '<slur type="stop" number="1"/>'; if (!slur && e.slur) bows = '<slur type="start" number="1"/>';
        e.notes.forEach(function (n, j) {
          var stop = held[n.midi], ties = (stop ? '<tie type="stop"/>' : "") + (e.tie ? '<tie type="start"/>' : ""); if (e.tie) going[n.midi] = true;
          out.push("<note>" + (j ? "<chord/>" : "") + "<pitch><step>" + "CDEFGAB".charAt(n.l) + "</step>" + (n.a ? "<alter>" + n.a + "</alter>" : "") + "<octave>" + (Math.floor((n.midi - n.a) / 12) - 1) + "</octave></pitch>" + length(e).replace("@", ties).replace("%", "") + (ties || bows && !j ? "<notations>" + ties.replace(/<tie /g, "<tied ") + (j ? "" : bows) + "</notations>" : "") + "</note>");
        }); held = going; out.push(after(e, follows));
      }); p.held = held; }); out.push("</measure>");
    }); out.push("</part>");
    if (s.drums) {
      staves = voice = 1; out.push('<part id="P2">'); s.drums.forEach(function (b, k) {
        out.push('<measure number="' + (k + 1) + '">' + head(k, k ? "" : "<clef><sign>percussion</sign></clef>", false, "")); b.forEach(function (e, i) { out.push(before(e, s.drums.way)); s.drums.way = e.hairpin; if (e.rest) out.push(rest(e)); else e.hits.forEach(function (h, j) { var at = SF_LINES[h]; out.push("<note>" + (j ? "<chord/>" : "") + "<unpitched><display-step>" + at[0] + "</display-step><display-octave>" + at[1] + "</display-octave></unpitched>" + length(e).replace("@", '<instrument id="P2-' + h + '"/>').replace("%", h === "hihat" ? "<notehead>x</notehead>" : "") + "</note>"); }); out.push(after(e, next(s.drums, k, i))); }); out.push("</measure>");
      }); out.push("</part>");
    }
    return out.filter(Boolean).concat("</score-partwise>", "").join("\n");
  }
  // ==== score files END ==============================================================================================================================
