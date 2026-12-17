  var seatNames = wheelSeatNames($("wheel")); var segs = buildWheel($("wheel"), { labelOf: seatNames.labelOf, counts: false, onPick: function (ring, k) { state = rgCopy(state, { picks: hdPick(state.picks, k) }); mode = "pick"; render(hdAnnounce(state, "pick")); } });
  function marked() { return mode === "A" ? state.q.a : mode === "B" ? state.q.b : state.picks; }
