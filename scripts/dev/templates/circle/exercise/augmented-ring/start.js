  tiles.forEach(function (t, i) { t.addEventListener("click", function () { var k = auStripSector(i); apply(auTapNote(state, k), k); try { segs.major[k].focus({ preventScroll: true }); } catch (_) {} }); });   // 2026-12-16-1167: a name in the strip is a tap on that key's middle-ring seat, focus included (as the wheel does)
  state = auStart(); render();
