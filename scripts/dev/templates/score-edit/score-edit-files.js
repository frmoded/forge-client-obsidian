  // ==== score files BEGIN (2026-12-29-1320a) ========================================================================================================
  // Pure (goal e, stage e6): what a score sounds, and the two files other music programs open: MusicXML and MIDI. A score is e1's plain data (edData), read by srRead; times are in 32nds of a whole note.
  /** What Play sounds: { melody: [[at, len, midi]], chords: [[at, len, midi]], drums: [[at, hit]], end }: a tied note once, for all its parts; a chord an octave under its name. */
  function sfSounds(data) {
    var s = srRead(data), bar = 32 * s.time.n / s.time.d, out = { melody: [], chords: [], drums: [], end: s.bars.length * bar }, open = {};
    s.bars.forEach(function (b, k) { b.forEach(function (e) {
      var next = {}, at = k * bar + e.at; e.notes.forEach(function (n) { var on = open[n.midi]; if (on) on[1] += e.len; else out.melody.push(on = [at, e.len, n.midi]); if (e.tie) next[n.midi] = on; }); open = next;
    }); });
    s.names.forEach(function (c) { c.notes.forEach(function (n) { out.chords.push([c.at, Math.min(c.len, out.end - c.at), n.midi - 12]); }); });
    (s.drums || []).forEach(function (b, k) { b.forEach(function (e) { e.hits.forEach(function (h) { out.drums.push([k * bar + e.at, h]); }); }); });
    return out;
  }
  var SF_KEYS = { kick: 36, snare: 38, hihat: 42 }, SF_TICKS = 60;          // ticks of a 32nd: 480 a quarter
  /** The score as a MIDI file, a list of bytes: the tempo, the time and the key; the notes on channel 1, the chords softer on channel 2, the drums on channel 10. */
  function sfMidi(data) {
    var s = srRead(data), all = sfSounds(data), tempo = Math.round(6e7 / s.tempo);
    function big(n, size) { var out = []; while (size--) out.push(Math.floor(n / Math.pow(256, size)) % 256); return out; }
    function wait(n) { var out = [n % 128]; while ((n = Math.floor(n / 128))) out.unshift(128 + n % 128); return out; }
    function chars(t) { return t.split("").map(function (c) { return c.charCodeAt(0); }); }
    function track(name, events) {          // events: [tick, order, bytes]; at the same moment a note ends before the next begins
      var now = 0, body = [0, 255, 3, name.length].concat(chars(name)); events.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).forEach(function (e) { body = body.concat(wait(e[0] - now), e[2]); now = e[0]; });
      body = body.concat(wait(all.end * SF_TICKS - now), [255, 47, 0]); return chars("MTrk").concat(big(body.length, 4), body);
    }
    function notes(list, channel, loud) { var out = []; list.forEach(function (n) { out.push([n[0] * SF_TICKS, 1, [144 + channel, n[2], loud]], [(n[0] + n[1]) * SF_TICKS, 0, [128 + channel, n[2], 0]]); }); return out; }
    var tracks = [track("Score", [[0, 0, [255, 81, 3].concat(big(tempo, 3))], [0, 0, [255, 88, 4, s.time.n, Math.log(s.time.d) / Math.LN2, s.time.d === 8 ? 36 : 24, 8]], [0, 0, [255, 89, 2, (s.fifths + 256) % 256, s.minor ? 1 : 0]]]), track("Melody", [[0, 0, [192, 0]]].concat(notes(all.melody, 0, 90)))];
    if (all.chords.length) tracks.push(track("Chords", [[0, 0, [193, 0]]].concat(notes(all.chords, 1, 56))));
    if (all.drums.length) tracks.push(track("Drums", notes(all.drums.map(function (d) { return [d[0], 1, SF_KEYS[d[1]]]; }), 9, 90)));
    return chars("MThd").concat(big(6, 4), big(1, 2), big(tracks.length, 2), big(8 * SF_TICKS, 2), Array.prototype.concat.apply([], tracks));
  }
  var SF_TYPES = { 64: "breve", 32: "whole", 16: "half", 8: "quarter", 4: "eighth", 2: "16th", 1: "32nd", 0.5: "64th" }, SF_KINDS = { "": "major", m: "minor", dim: "diminished", aug: "augmented" }, SF_LINES = { kick: ["F", 4, "BassDrum", "Bass Drum"], snare: ["C", 5, "SnareDrum", "Snare Drum"], hihat: ["G", 5, "HiHat", "Hi-Hat"] };
  /** The score as MusicXML 3.1: the notes with the chord names over them, and the drums as a second part. A length is counted in 64ths. */
  function sfXml(data) {
    var s = srRead(data), bar = 32 * s.time.n / s.time.d, out = ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">', '<score-partwise version="3.1">', "<part-list>", '<score-part id="P1"><part-name>Melody</part-name><score-instrument id="P1-I1"><instrument-name>Piano</instrument-name></score-instrument><midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>1</midi-program></midi-instrument></score-part>'];
    function length(e) { var dots = ""; for (var i = srDots(e.len); i > 0; i--) dots += "<dot/>"; return "<duration>" + 2 * e.len + "</duration>@<voice>1</voice>" + (e.whole ? "" : "<type>" + SF_TYPES[srPlain(e.len)] + "</type>" + dots); }
    function rest(e) { return "<note><rest" + (e.whole ? ' measure="yes"' : "") + "/>" + length(e).replace("@", "") + "</note>"; }
    function head(k, clef, fifths, tempo) { return k ? "" : "<attributes><divisions>16</divisions><key><fifths>" + fifths + "</fifths>" + (s.minor ? "<mode>minor</mode>" : "<mode>major</mode>") + "</key><time><beats>" + s.time.n + "</beats><beat-type>" + s.time.d + "</beat-type></time>" + clef + "</attributes>" + tempo; }
    if (s.drums) out.push('<score-part id="P2"><part-name>Drums</part-name>' + Object.keys(SF_LINES).map(function (h) { return '<score-instrument id="P2-' + h + '"><instrument-name>' + SF_LINES[h][3] + "</instrument-name></score-instrument>"; }).join("") + Object.keys(SF_LINES).map(function (h) { return '<midi-instrument id="P2-' + h + '"><midi-channel>10</midi-channel><midi-unpitched>' + (SF_KEYS[h] + 1) + "</midi-unpitched></midi-instrument>"; }).join("") + "</score-part>");
    out.push("</part-list>", '<part id="P1">'); var held = {};
    s.bars.forEach(function (b, k) {
      out.push('<measure number="' + (k + 1) + '">' + head(k, "<clef><sign>G</sign><line>2</line></clef>", s.fifths, '<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>' + s.tempo + '</per-minute></metronome></direction-type><sound tempo="' + s.tempo + '"/></direction>'));
      var names = s.names.filter(function (c) { return c.at >= k * bar && c.at < (k + 1) * bar; });
      b.forEach(function (e, i) {
        names.filter(function (c) { var here = c.at - k * bar; return here >= e.at && (here < e.at + e.len || i === b.length - 1); }).forEach(function (c) {
          var m = /^(.)([#b]?)(.*)$/.exec(c.text), off = 2 * (c.at - k * bar - e.at); out.push("<harmony><root><root-step>" + m[1] + "</root-step>" + (m[2] ? "<root-alter>" + (m[2] === "#" ? 1 : -1) + "</root-alter>" : "") + "</root><kind>" + SF_KINDS[m[3]] + "</kind>" + (off ? "<offset>" + off + "</offset>" : "") + "</harmony>");
        });
        if (e.rest) { out.push(rest(e)); held = {}; return; } var next = {};
        e.notes.forEach(function (n, j) {
          var stop = held[n.midi], ties = (stop ? '<tie type="stop"/>' : "") + (e.tie ? '<tie type="start"/>' : ""); if (e.tie) next[n.midi] = true;
          out.push("<note>" + (j ? "<chord/>" : "") + "<pitch><step>" + "CDEFGAB".charAt(n.l) + "</step>" + (n.a ? "<alter>" + n.a + "</alter>" : "") + "<octave>" + (Math.floor((n.midi - n.a) / 12) - 1) + "</octave></pitch>" + length(e).replace("@", ties) + (ties ? "<notations>" + ties.replace(/<tie /g, "<tied ") + "</notations>" : "") + "</note>");
        }); held = next;
      }); out.push("</measure>");
    }); out.push("</part>");
    if (s.drums) {
      out.push('<part id="P2">'); s.drums.forEach(function (b, k) {
        out.push('<measure number="' + (k + 1) + '">' + head(k, "<clef><sign>percussion</sign></clef>", 0, "")); b.forEach(function (e) { if (e.rest) out.push(rest(e)); else e.hits.forEach(function (h, j) { var at = SF_LINES[h]; out.push("<note>" + (j ? "<chord/>" : "") + "<unpitched><display-step>" + at[0] + "</display-step><display-octave>" + at[1] + "</display-octave></unpitched>" + length(e).replace("@", '<instrument id="P2-' + h + '"/>') + (h === "hihat" ? "<notehead>x</notehead>" : "") + "</note>"); }); }); out.push("</measure>");
      }); out.push("</part>");
    }
    return out.concat("</score-partwise>", "").join("\n");
  }
  // ==== score files END ==============================================================================================================================
