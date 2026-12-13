  var segs = buildWheel($("wheel"), { counts: false, onPick: function (ring, k) { if (ring === "minor") apply(i2Pick(state, k), k); } }); rgKeyboardRing(segs, "minor"); var labels = rgLabels(segs);
