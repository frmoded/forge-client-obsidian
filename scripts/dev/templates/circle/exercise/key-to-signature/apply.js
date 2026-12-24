  function apply(r) { if (r.event === "ignored") return; state = r.state; if (r.first) scores = exTried(scores, level); if (r.event === "built") scores = exBuilt(scores, level); render(k1Announce(state, r.event)); }
  function tapCount(n) { apply(k1Tap(state, n)); }
  // the staff of the notes phase: the seven notes on offer as heads on the treble staff, E4 up to D5; a found one shows its sharp or flat, a wrong one a cross, the missed ones are dashed at the end
  function drawPick() {
    base();
    var room = ST.width - ST.left - ST.right, gap = room / 7, sig = ciSignature(state.i, state.alt), done = state.phase === "done";
    PICK_LETTERS.forEach(function (l, idx) {
      var x = ST.left + gap * idx + gap / 2 + 6, y = yOf(idx), isTarget = k1Targets(state).indexOf(l) >= 0, got = state.found.indexOf(l) >= 0, bad = state.wrong.indexOf(l) >= 0, show = got || (done && isTarget);
      var g = el("g", { "class": "pick", "data-letter": l, role: "button", tabindex: state.phase === "notes" ? "0" : "-1" }, staff); nameIt(g, "pick-name-" + l, LETTER_NAMES[l]);
      el("rect", { "class": "hit", x: x - 16, y: 0, width: 32, height: ST.height }, g);
      if (STYLE.shapes) head({ "class": "head" + (got ? " found" : "") + (bad ? " wrong" : "") + (done && isTarget && !got ? " ghost" : "") }, x, y, g); else el("ellipse", { "class": "head" + (got ? " found" : "") + (bad ? " wrong" : "") + (done && isTarget && !got ? " ghost" : ""), cx: x, cy: y, rx: ST.headRx, ry: ST.headRy }, g);
      var lt = el("text", { "class": "lett", x: x, y: ST.height - 1 }, g); lt.textContent = LETTER_NAMES[l];
      if (show) { var s = sig.filter(function (q) { return q.l === l; })[0], c = "acc" + (got ? "" : " ghost"), t; if (STYLE.shapes) sign(c, s.a, x - ST.headRx - STYLE.signDx, y, g); else { t = el("text", { "class": c, x: x - ST.headRx - 9, y: y + 4.5, "text-anchor": "middle" }, g); t.textContent = s.a === 1 ? "♯" : "♭"; } }
      if (bad) { var m = el("text", { "class": "mark", x: x, y: y + 4.5 }, g); m.textContent = "×"; }
      g.addEventListener("click", function () { apply(k1TapNote(state, l)); });
      g.addEventListener("keydown", function (e) { if (e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); apply(k1TapNote(state, l)); } });
    });
    nameIt(staff, "staff-name", "Treble staff: the seven notes E F G A B C D, to tap");
  }
