  var segs = buildWheel($("wheel"), { counts: false, outerRing: CFG.outerRing, augBlank: CFG.augBlank, words: $("augwords"), onPick: function (ring, k) { if (ring === "major") apply(auTapNote(state, k), k); else if (ring === "aug") apply(auTapOuter(state, k), k); } }); rgKeyboardRing(segs, "major"); var labels = rgLabels(segs);
  var tris = [];
  function auDrawTriangles() {                                                                                    // one outline per finished chord through the inner edge of the middle-ring seats of its three keys (under the names, not through them); the newest is drawn heavier
    var i, pts;
    for (i = tris.length; i < state.chords.length; i++) {
      pts = auChord(state.chords[i]).map(function (k) { var p = wheelXY(WHEEL.r1 + 6, k * 30); return p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
      tris.push(el("polygon", { "class": "aug-tri", "data-root": state.chords[i], points: pts }, $("wheel")));
    }
    tris.forEach(function (t, j) { t.setAttribute("class", "aug-tri" + (j === tris.length - 1 ? "" : " old")); });
  }
