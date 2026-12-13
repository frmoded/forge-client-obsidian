  var segs = buildWheel($("wheel"), { counts: false, onPick: function (ring, k) { if (ring === "major") apply(o1Pick(state, k), k); } }); rgKeyboardRing(segs, "major"); var labels = rgLabels(segs);
