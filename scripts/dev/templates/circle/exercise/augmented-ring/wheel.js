  var seatNames = wheelSeatNames($("wheel")); var segs = buildWheel($("wheel"), { labelOf: seatNames.labelOf, counts: CFG.counts, outerRing: CFG.outerRing, augBlank: CFG.augBlank, words: $("augwords"), onPick: function (ring, k) { if (ring === "major") apply(auTapNote(state, k), k); else if (ring === "aug") { var r = auTapOuter(state, k); apply(r, k); if (r.event === "round" && byKey) auToMiddle(); } } }); rgKeyboardRing(segs, "major"); var labels = rgLabels(segs);
  segs.aug[6].querySelector("tspan").setAttribute("dy", "-5");                                                    // 2026-12-16-1169: the two-line label at the size of the others: its first line up, so both lines are inside the seat
  // 2026-12-16-1176: no triangle line or point covers a count or a key name (the triangles stay as they are): each count 2 px further out, and the two-line D♯m / E♭m at 10 px and higher up
  segs.major.forEach(function (g, k) { var t = g.querySelector("text.count"), a = k * Math.PI / 6; if (t) { t.setAttribute("x", (+t.getAttribute("x") + 2 * Math.sin(a)).toFixed(1)); t.setAttribute("y", (+t.getAttribute("y") - 2 * Math.cos(a)).toFixed(1)); } });
  (function (t) { var s = t.querySelectorAll("tspan"); t.style.fontSize = "10px"; s[0].setAttribute("dy", "-8"); s[1].setAttribute("dy", "10"); })(segs.minor[6].querySelector("text"));
  // 2026-12-16-1169: a round started with Enter or Space goes on with the keyboard on the MIDDLE ring (its tab stop; the outer ring gives its own up, as at the start). A click or tap keeps the focus on the seat it pressed.
  var byKey = false;
  $("wheel").addEventListener("keydown", function () { byKey = true; }, true);
  ["pointerdown", "click"].forEach(function (t) { $("wheel").addEventListener(t, function () { byKey = false; }, true); });
  function auToMiddle() {
    var to = segs.major.filter(function (g) { return g.getAttribute("tabindex") === "0"; })[0]; if (!to) return;
    segs.aug.forEach(function (g) { g.setAttribute("tabindex", "-1"); }); try { to.focus({ preventScroll: true }); } catch (_) {}
  }
  var tris = [];
  function auDrawTriangles() {                                                                                    // one outline per finished chord through the inner edge of the middle-ring seats of its three keys (under the names, not through them); the newest is drawn heavier
    var i, pts;
    for (i = tris.length; i < state.chords.length; i++) {
      pts = auChord(state.chords[i]).map(function (k) { var p = wheelXY(WHEEL.r1 + 6, k * 30); return p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
      tris.push(el("polygon", { "class": "aug-tri", "data-root": state.chords[i], points: pts }, $("wheel")));
    }
    tris.forEach(function (t, j) { t.setAttribute("class", "aug-tri" + (j === tris.length - 1 ? "" : " old")); });
  }
