  // ==== scale view BEGIN (2026-11-17-2003) =========================================================================================================
  // The SAME block is in scale_player.html and in the five scale exercise widgets (scale_build_major / _natural_minor / _modes_and_minor / _other_scales and scale_ear_build_the_scale; a test pins them identical): the piano strip (C4..C6) and the treble staff. A note given to drawStaff may be `hidden` (not drawn: the exercise has not found it yet) or `ghost` (drawn dashed: the exercise shows what was missed); the player never sets either.
  // base() (1216): the empty treble staff in `staff`: clears it, draws the five lines and the clef (geometry: ST, yOf); returns nothing. drawStaff and signature() start from it.
  // heads(notes, midis, x, parent, cls, slots, shape) (1217): one chord's heads at x, in `parent` (a falsy note is skipped): each one's ledger lines, then the head (class cls); slots true adds data-slot and the accidental beside it (offset by slot). The triad builder's and triads of a key's loops are this.
  // LOCKED (goal c): a page that says `var LOCKED = true` above this block is a picture: it has no strip, so there is no key to tap. The staff, its names and its heads come from the same functions as in every other page.
  // signature(sig, label) (1228): the key signature on the treble staff: base(), then each mark of sig ({ l, a, pos }: letter, accidental, staff position; the circle core's ciSignature gives it) after the clef, left to right, a sharp when a is 1 and a flat otherwise; label is the staff's text for a screen reader (the caller says it: an exercise must not name the key). sigWords(sig): the marks in words, "F sharp, C sharp". The explorer, the signature-to-key exercise and triads of a key call it.
  var NS = "http://www.w3.org/2000/svg";
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, parent) { var n = document.createElementNS(NS, tag); for (var a in attrs) n.setAttribute(a, attrs[a]); if (parent) parent.appendChild(n); return n; }
  var soundingIndex = -1;
  // The strip: C4..C6, 15 white keys, black keys on top.
  var WW = 22, WH = 56, BW = 13, BH = 34, PAD = 1, keys = {}, whites = [], blacks = [], wi = 0, m;
  for (m = LOW; m <= HIGH; m++) { if (isBlack(m)) blacks.push({ m: m, x: PAD + wi * WW - BW / 2 }); else { whites.push({ m: m, x: PAD + wi * WW }); wi++; } }
  var strip = typeof LOCKED !== "undefined" && LOCKED ? null : $("strip"); if (strip) strip.setAttribute("viewBox", "0 0 " + (wi * WW + 2 * PAD) + " " + (WH + 2 * PAD));
  function makeKey(k, black) {
    var g = el("g", { "class": "key " + (black ? "black" : "white"), "data-midi": k.m }, strip);
    el("rect", { x: k.x, y: PAD, width: black ? BW : WW, height: black ? BH : WH, rx: black ? 2 : 3 }, g);
    keys[k.m] = g;
  }
  if (strip) { whites.forEach(function (k) { makeKey(k, false); }); blacks.forEach(function (k) { makeKey(k, true); }); }
  // The staff: a treble clef, notes as open heads left to right with their accidentals before them, ledger lines. A fixed height for every scale.
  // STYLE (goal d): how the staff looks, in one place: change a look here, not in the functions below. Lengths are units of the drawing (a space between two lines is 2 * half). null: the page's own CSS decides (a page's colours for right, wrong or playing are always its CSS).
  // half: the staff's size. line, ledger, head, stem, bar: how thick each is drawn. lineInk: the colour of staff, ledger and bar lines. headRx, headRy, headTilt: the note head. ledgerHalf: half a ledger line's length. clefX, clefInk: where the clef starts, its colour. signDx, signDy: a sign before its head; signSize: its size; keyDx: the step from one sign of a key signature to the next.
  // shapes: null (the head is an ellipse, a sign is a letter of the page's font), or outlines: heads [width, outer line, hole], signs [width, line], the clef. Their units: 250 to a space, y up.
  // LOOKS: "playground", the pages' look: as the playground's score draws (Verovio 6.3.0; its outlines are of the font Leipzig, SIL Open Font License 1.1); and "classic", the look before 1286: an embed line that ends in #look=classic shows it. The page's own look is the word at the end of the next statement but one.
  // px: how tall the five lines stand on the screen (the playground's score: 28.8 px). null: the drawing keeps its half, so the staff is as tall as its frame makes it. stemPos: how far a stem reaches past its last head, in positions (2 to a space).
  var LOOKS = {
    classic: { half: 4.4, px: null, stemPos: 5, line: null, lineInk: null, ledger: null, head: null, headRx: 5.6, headRy: 3.9, headTilt: -20, ledgerHalf: 9, stem: null, bar: null, clefX: 5, clefInk: "#2B2B2B", signDx: 9, signDy: 4.5, signSize: null, keyDx: 11, shapes: null },
    playground: { half: 4.4, px: 28.8, stemPos: 7, line: 0.64, lineInk: "var(--ink)", ledger: 1.07, head: null, headRx: 5.6, headRy: 4.7, headTilt: 0, ledgerHalf: 9.42, stem: 0.88, bar: 1.32, clefX: 4.4, clefInk: "#2B2B2B", signDx: 7.2, signDy: 4.5, signSize: null, keyDx: 8.8, shapes: {
      whole: [405, "M198 133c102 0 207 -45 207 -133c0 -92 -118 -133 -227 -133c-101 0 -178 46 -178 133c0 88 93 133 198 133z", "M293 -21c0 14 -3 29 -8 44c-7 20 -18 38 -33 54c-20 21 -43 31 -68 31l-20 -2c-15 -5 -27 -14 -36 -28c-4 -9 -6 -17 -8 -24s-3 -16 -3 -27c0 -15 3 -34 9 -57s18 -41 34 -55c15 -15 36 -23 62 -23c4 0 10 1 18 2c19 5 32 15 40 30s13 34 13 55z"],
      half: [314, "M0 -36c0 68 73 174 200 174c66 0 114 -39 114 -97c0 -84 -106 -173 -218 -173c-64 0 -96 32 -96 96z", "M278 64c0 22 -17 39 -43 39c-12 0 -26 -3 -41 -10c-85 -43 -165 -94 -165 -156c5 -25 15 -32 49 -32c67 11 200 95 200 159z"],
      quarter: [314, "M0 -39c0 68 73 172 200 172c66 0 114 -37 114 -95c0 -84 -106 -171 -218 -171c-64 0 -96 30 -96 94z", ""],
      "♯": [197, "M136 186v169h17v-164l44 14v-91l-44 -14v-165l44 12v-91l-44 -13v-155h-17v150l-76 -22v-155h-17v149l-43 -13v90l43 14v167l-43 -14v92l43 13v169h17v-163zM60 73v-167l76 22v168z"], "♭": [198, "M20 110c32 16 54 27 93 27c26 0 35 -3 54 -13c13 -7 24 -20 27 -38l4 -25c0 -28 -16 -57 -45 -89c-23 -25 -39 -44 -65 -68l-88 -79v644h20v-359zM90 106c-32 0 -48 -10 -70 -29v-194c31 31 54 59 71 84c21 32 32 59 32 84c0 9 1 16 1 20c0 14 -3 21 -11 30l-8 3z"], "♮": [157, "M0 -188v539h18v-191l139 22v-533h-17v186zM18 -100l122 17v176l-122 -19v-174z"], "×": [257, "M0 120h74v-54l15 -17h79l15 16v55h74v-72h-59l-25 -28v-38l25 -32h59v-70h-75v55l-14 15h-80l-14 -15v-55h-74v72h60l26 30v38l-28 29h-58v71z"], "♭♭": [388, "M280 106c-32 0 -48 -10 -70 -29v-194c31 31 54 59 71 84c21 32 32 59 32 84c1 9 1 16 1 20c0 14 -3 21 -11 30l-8 3zM113 137c38 0 65 -13 77 -41v373h20v-359c32 16 54 27 93 27c26 0 35 -3 54 -13c13 -7 24 -20 27 -38l4 -25c0 -28 -16 -57 -45 -89c-23 -25 -39 -44 -65 -68l-88 -79v199c-12 -28 -46 -63 -67 -87c-9 -11 -21 -22 -35 -33l-88 -79v644h20v-359c32 16 54 27 93 27zM90 106c-32 0 -48 -10 -70 -29v-194c31 31 54 59 71 84c21 32 32 59 32 84c1 9 1 16 1 20c0 14 -3 21 -11 30l-8 3z"],
      clef: "M441 -245c-23 -4 -48 -6 -76 -6c-59 0 -102 7 -130 20c-88 42 -150 93 -187 154c-26 44 -43 103 -48 176c0 6 -1 13 -1 19c0 54 15 111 45 170c29 57 65 106 110 148s96 85 153 127c-3 16 -8 46 -13 92c-4 43 -5 73 -5 89c0 117 16 172 69 257c34 54 64 82 89 82c21 0 43 -30 69 -92s39 -115 41 -159v-15c0 -109 -21 -162 -67 -241c-13 -20 -63 -90 -98 -118c-13 -9 -25 -19 -37 -29l31 -181c8 1 18 2 28 2c58 0 102 -12 133 -35c59 -43 92 -104 98 -184c1 -7 1 -15 1 -22c0 -123 -87 -209 -181 -248c8 -57 17 -110 25 -162c5 -31 6 -58 6 -80c0 -30 -5 -53 -14 -70c-35 -64 -88 -99 -158 -103c-5 0 -11 -1 -16 -1c-37 0 -72 10 -108 27c-50 24 -77 59 -80 105v11c0 29 7 55 20 76c18 28 45 42 79 44h6c49 0 93 -42 97 -87v-9c0 -51 -34 -86 -105 -106c17 -24 51 -36 102 -36c62 0 116 43 140 85c9 16 13 41 13 74c0 20 -1 42 -5 67c-8 53 -18 106 -26 159zM461 939c-95 0 -135 -175 -135 -286c0 -24 2 -48 5 -71c50 39 92 82 127 128c40 53 60 100 60 140v8c-4 53 -22 81 -55 81h-2zM406 119l54 -326c73 25 110 78 110 161c0 7 0 15 -1 23c-7 95 -57 142 -151 142h-12zM382 117c-72 -2 -128 -47 -128 -120v-7c2 -46 43 -99 75 -115c-3 -2 -7 -5 -10 -10c-70 33 -116 88 -123 172v11c0 68 44 126 88 159c23 17 49 29 78 36l-29 170c-21 -13 -52 -37 -92 -73c-50 -44 -86 -84 -109 -119c-45 -69 -67 -130 -67 -182v-13c5 -68 35 -127 93 -176s125 -73 203 -73c25 0 50 3 75 9c-19 111 -36 221 -54 331z" } }
  };
  var asked = /[#&]look=(\w+)/.exec(typeof location === "undefined" ? "" : location.hash), STYLE = LOOKS[asked && asked[1]] || LOOKS.playground;
  function css(width, ink) { return (width === null ? "" : "stroke-width:" + width + ";") + (ink ? "stroke:" + ink + ";" : ""); }
  // line(cls, x1, y1, x2, y2, parent, scale): a line of the score with its class (staffline, ledger, stem, barline) and STYLE's thickness for it (times scale, where a page draws a line outside its scaled group).
  function line(cls, x1, y1, x2, y2, parent, scale) {
    var a = { "class": cls, x1: x1, y1: y1, x2: x2, y2: y2 }, w = STYLE[{ staffline: "line", barline: "bar" }[cls] || cls], s = css(w === null ? null : w * (scale || 1), cls === "stem" ? null : STYLE.lineInk);
    if (s) a.style = s;
    return el("line", a, parent);
  }
  var ST = { half: STYLE.half, top: 14, bottom: -5, left: 44, right: 12, width: 460, headRx: STYLE.headRx, headRy: STYLE.headRy, ledgerHalf: STYLE.ledgerHalf };
  ST.height = (ST.top - ST.bottom + 1) * ST.half;
  function yOf(pos) { return (ST.top - pos + 0.5) * ST.half; }
  var staff = $("staff"), CLEF_SCALE = (2 * ST.half) / 250;
  // sizeStaff(half) (1286): the staff, its heads, signs and lines at another half, all in proportion. A page whose look has px is sized by the width its staff has: 28.8 px tall wherever the frame allows it. In a narrow frame the staff's half stops at STYLE.half (the room between the notes is made for that size), so there it is lower. No width (a frame that is not shown yet): as at full width.
  function sizeStaff(half) {
    var k = half / STYLE.half;
    ["half", "line", "ledger", "stem", "bar", "headRx", "headRy", "ledgerHalf", "clefX", "signDx", "signDy", "keyDx"].forEach(function (n) { if (STYLE[n] !== null) STYLE[n] = +(STYLE[n] * k).toFixed(3); if (n in ST) ST[n] = STYLE[n]; });
    ST.height = (ST.top - ST.bottom + 1) * ST.half; CLEF_SCALE = (2 * ST.half) / 250;
  }
  // fitStaff() (1302): that size for the width the staff has now, always from the look's own numbers. True: it is another size, so the page has to draw again. The page does so when its frame gets its first width, or another one. A page that gave its staff a size of its own keeps it: then the size is not the one set here.
  var SIZES = {}, FIT = null; Object.keys(STYLE).forEach(function (n) { SIZES[n] = STYLE[n]; });
  function fitStaff() {
    var w = staff.getBoundingClientRect().width, half = Math.min(SIZES.half, +(SIZES.px / 8 * ST.width / (w || ST.width)).toFixed(2));
    if (!SIZES.px || FIT && (ST.half !== FIT.at || !w || half === FIT.half)) return false;
    Object.keys(SIZES).forEach(function (n) { STYLE[n] = SIZES[n]; }); sizeStaff(half); FIT = { half: half, at: ST.half }; if ($("rings")) $("rings").remove();          // the rings (head() below) are outlines at the old size
    staff.setAttribute("viewBox", "0 0 " + ST.width + " " + ST.height); return true;
  }
  if (!fitStaff()) staff.setAttribute("viewBox", "0 0 " + ST.width + " " + ST.height);
  window.addEventListener("resize", function () { if (fitStaff()) (typeof render === "function" ? render : draw)(); });
  var CLEF_D = "M376 415l25 -145c3 -18 3 -18 29 -18c147 0 241 -113 241 -241c0 -113 -67 -198 -168 -238c-14 -6 -15 -5 -13 -17c11 -62 29 -157 29 -214c0 -170 -130 -200 -197 -200c-151 0 -190 98 -190 163c0 62 40 115 107 115c61 0 96 -47 96 -102c0 -58 -36 -85 -67 -94 c-23 -7 -32 -10 -32 -17c0 -13 26 -29 80 -29c59 0 159 18 159 166c0 47 -15 134 -27 201c-2 12 -4 11 -15 9c-20 -4 -46 -6 -69 -6c-245 0 -364 165 -364 339c0 202 153 345 297 464c12 10 11 12 9 24c-7 41 -14 106 -14 164c0 104 24 229 98 311c20 22 51 48 65 48 c11 0 37 -28 52 -50c41 -60 65 -146 65 -233c0 -153 -82 -280 -190 -381c-6 -6 -8 -7 -6 -19zM470 943c-61 0 -133 -96 -133 -252c0 -32 2 -66 6 -92c2 -13 6 -14 13 -8c79 69 174 159 174 270c0 55 -27 82 -60 82zM361 262l-21 128c-2 11 -4 12 -14 4 c-47 -38 -93 -75 -153 -142c-83 -94 -93 -173 -93 -232c0 -139 113 -236 288 -236c20 0 40 2 56 5c15 3 16 3 14 14l-50 298c-2 11 -4 12 -20 8c-61 -17 -100 -60 -100 -117c0 -46 30 -89 72 -107c7 -3 15 -6 15 -13c0 -6 -4 -11 -12 -11c-7 0 -19 3 -27 6 c-68 23 -115 87 -115 177c0 85 57 164 145 194c18 6 18 5 15 24zM430 103l49 -285c2 -12 4 -12 16 -6c56 28 94 79 94 142c0 88 -67 156 -148 163c-12 1 -13 -2 -11 -14z";
  var LETTER_STEP = [0, 1, 2, 3, 4, 5, 6];
  function staffPos(midi, n) { var oct = Math.floor((midi - n.a) / 12) - 1; return oct * 7 + n.l - 30; }          // E4 (octave 4, letter E = 2): 28 + 2 - 30 = 0, the bottom line; middle C = -2
  function ledgersOf(pos) { var out = [], p; for (p = -2; p >= pos; p -= 2) out.push(p); for (p = 10; p <= pos; p += 2) out.push(p); return out; }
  // nameIt(node, id, words) (step 5): the name of the staff, or of a thing on it, for a screen reader: a hidden span (class sr) with this id, made once beside the svg, that the node points at (aria-labelledby); never an aria-label. No words: no name.
  function nameIt(node, id, words) {
    if (!words) return;
    var s = $(id), h = node.ownerSVGElement || node;
    if (!s) { s = document.createElement("span"); s.id = id; s.className = "sr"; h.parentNode.insertBefore(s, h.nextSibling); }
    s.textContent = words; node.setAttribute("aria-labelledby", id);
  }
  function base() {
    while (staff.firstChild) staff.removeChild(staff.firstChild);
    for (var p = 0; p <= 8; p += 2) line("staffline", 0, yOf(p), ST.width, yOf(p), staff);
    el("path", { fill: STYLE.clefInk, stroke: "none", "pointer-events": "none", transform: "translate(" + STYLE.clefX + " " + yOf(2) + ") scale(" + CLEF_SCALE + " " + (-CLEF_SCALE) + ")", d: STYLE.shapes ? STYLE.shapes.clef : CLEF_D }, staff);
  }
  // head(attrs, x, y, parent), sign(cls, a, x, y, parent): one note head, one accidental (a: 1, -1, 2, -2) in the look of STYLE; every head and sign of the block is one of these.
  // With outlines a head is a group: the hole carries the head's fill (what the page's CSS says of chosen, right, wrong, playing), the ring its stroke, painted broad and cut to the ring; shape: "whole" (or nothing), "half", "quarter" (all fill). A sign is a group with one outline; its right edge stands where a flat's would.
  function outline(d, u) { return d.replace(/([a-zA-Z])([^a-zA-Z]*)/g, function (all, c, rest) { var i = 0; return c + rest.replace(/-?\d+/g, function (n) { var up = c === "v" || (c !== "h" && i++ % 2 === 1); return +(n * (up ? -u : u)).toFixed(3); }); }); }
  function shaped(a, x, y, parent, shape) {
    var u = 2 * ST.half / 250, s = STYLE.shapes[shape], id = "ring-" + shape, at = "translate(" + (x - s[0] * u / 2) + " " + y + ")", ring = outline(s[1] + s[2], u), g = el("g", a, parent), defs = $("rings");
    if (!s[2]) { el("path", { d: ring, transform: at, style: "fill:inherit;stroke:none" }, g); return g; }
    if (!defs) defs = el("svg", { id: "rings", width: 0, height: 0, style: "position:absolute", "aria-hidden": "true" }, document.body);
    if (!$(id)) el("path", { d: ring, "clip-rule": "evenodd" }, el("clipPath", { id: id }, defs));
    el("path", { d: outline(s[2], u), transform: at, style: "fill:inherit;stroke:none" }, g);
    el("path", { d: ring, transform: at, "clip-path": "url(#" + id + ")", style: "fill:none;stroke-width:" + 170 * u }, g);
    return g;
  }
  function head(a, x, y, parent, shape) {
    a.cx = x; a.cy = y; if (STYLE.shapes) return shaped(a, x, y, parent, shape || "whole");
    a.rx = ST.headRx; a.ry = ST.headRy; a.transform = "rotate(" + STYLE.headTilt + " " + x + " " + y + ")";
    var s = css(STYLE.head, null); if (s) a.style = s;
    return el("ellipse", a, parent);
  }
  function signOf(a) { return a === 1 ? "♯" : a === -1 ? "♭" : a === 2 ? "×" : "♭♭"; }
  function sign(cls, a, x, y, parent) {
    if (STYLE.shapes) return signAt(cls, signOf(a), x + 99 * 2 * ST.half / 250, y, parent);
    var t = { "class": cls, x: x, y: y + STYLE.signDy, "text-anchor": "middle" }; if (STYLE.signSize !== null) t.style = "font-size:" + STYLE.signSize + "px";
    t = el("text", t, parent); t.textContent = signOf(a); return t;
  }
  function signAt(cls, text, right, y, parent) { var u = 2 * ST.half / 250, s = STYLE.shapes[text], g = el("g", { "class": cls, "data-sign": text }, parent); el("path", { d: outline(s[1], u), transform: "translate(" + (right - s[0] * u) + " " + y + ")", style: "fill:inherit;stroke:none" }, g); return g; }
  function heads(notes, midis, x, parent, cls, slots, shape) {
    notes.forEach(function (n, i) {
      if (!n) return;
      var pos = staffPos(midis[i], n), y = yOf(pos);
      ledgersOf(pos).forEach(function (lp) { line("ledger", x - ST.ledgerHalf, yOf(lp), x + ST.ledgerHalf, yOf(lp), parent); });
      var a = { "class": cls }; if (slots) a["data-slot"] = i;
      head(a, x, y, parent, shape);
      if (slots && n.a !== 0) sign("acc", n.a, x - ST.headRx - STYLE.signDx - (i % 2) * 10, y, parent);
    });
  }
  // lane(chords, show, words, own) (goal b): the chord lane under the staff, in the page's <div id="lane">: a row of names, a row of numerals, both or none (show: "symbols", "numerals", "both", "off"). chords: [{ x, symbol, numeral, role }]: x as given to heads(), role "" or a class of the page's. A label starts where its heads start. It is text of the page, not of the drawing, so a narrow frame does not shrink it. words: what a screen reader hears ("" for nothing). own (1321): a box of the page's to draw in instead, hidden from a screen reader; a chord without x stands where the page's style puts it.
  function lane(chords, show, words, own) {
    var box = own || $("lane"), rows = { symbols: ["symbol"], numerals: ["numeral"], both: ["symbol", "numeral"], off: [] }[show]; if (!rows) throw new Error("no lane " + show);
    box.textContent = "";
    rows.forEach(function (r) {
      var row = document.createElement("div"); row.className = r; box.appendChild(row);
      chords.forEach(function (c) { var s = document.createElement("span"); s.className = c.role; s.textContent = c[r]; if (c.x !== undefined) s.style.left = (c.x - ST.headRx - 0.5) / ST.width * 100 + "%"; row.appendChild(s); });
    });
    if (own) { own.setAttribute("aria-hidden", "true"); return; }
    box.setAttribute("role", "img"); box.setAttribute("aria-hidden", String(!words)); nameIt(box, "lane-name", words || " ");
  }
  function signature(sig, label) {
    base();
    sig.forEach(function (s, k) { sign("acc sig", s.a === 1 ? 1 : -1, ST.left - 6 + k * STYLE.keyDx, yOf(s.pos), staff); });
    nameIt(staff, "staff-name", label);
  }
  function sigWords(sig) { return sig.map(function (s) { return noteWords({ l: s.l, a: s.a }); }).join(", "); }
  function drawStaff(notes, midis) {
    base();
    var count = notes.length, room = ST.width - ST.left - ST.right, gap = room / count;
    notes.forEach(function (n, i) {
      if (n.hidden) return;
      var x = ST.left + gap * i + gap / 2 + 6, pos = staffPos(midis[i], n), y = yOf(pos);
      ledgersOf(pos).forEach(function (lp) { line("ledger", x - ST.ledgerHalf, yOf(lp), x + ST.ledgerHalf, yOf(lp), staff); });
      head({ "class": "head" + (i === 0 || i === count - 1 ? " tonic" : "") + (i === soundingIndex ? " sounding" : "") + (n.ghost ? " ghost" : ""), "data-index": i }, x, y, staff);
      if (n.a !== 0) sign("acc" + (n.ghost ? " ghost" : ""), n.a, x - ST.headRx - STYLE.signDx, y, staff);
    });
    nameIt(staff, "staff-name", "Treble staff: " + notes.filter(function (n) { return !n.hidden; }).map(noteWords).join(", "));
  }
  // ==== scale view END ============================================================================================================================