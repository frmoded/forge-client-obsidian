  // ==== circle dim ring BEGIN (2026-12-10-1140) ===================================================================================================
  // The diminished ring, drawn OUTSIDE the major ring of the wheel block above; that block is not changed, so every other gadget draws exactly as before. The viewBox grows round the 300 wheel so the three rings fit
  // the same box: the frame is no wider than before and the wheel draws a little smaller. A seat is a button like the others (click, Enter or Space; the arrow keys walk the ring); its name is a hidden span the seat
  // points at (aria-labelledby; zero tooltips). `opts.onPick(sector)` is told which seat was pressed; `link(sector)` outlines that seat together with its key's seat on the major ring (-1: no outline).
  var DIM_RING = { r0: 176, r1: 148, pad: 32 };
  function buildDimRing(svg, opts) {
    var p = DIM_RING.pad, size = WHEEL.size + 2 * p, segs = [], i;
    svg.setAttribute("viewBox", -p + " " + -p + " " + size + " " + size);
    for (i = 0; i < 12; i++) (function (k) {
      var a0 = k * 30 - 15, a1 = k * 30 + 15, mid = (DIM_RING.r0 + DIM_RING.r1) / 2, both = k === 6;
      var w = document.createElement("span"); w.id = "dim-words-" + k; w.textContent = ciDimSeatWords(k); opts.words.appendChild(w);
      var g = el("g", { "class": "seg dim", "data-sector": k, "data-ring": "dim", role: "button", tabindex: k === 0 ? "0" : "-1", "aria-labelledby": w.id }, svg);
      el("path", { d: wheelPath(DIM_RING.r0, DIM_RING.r1, a0, a1) }, g);
      var lab = wheelXY(mid, k * 30), t = el("text", { "class": "name dim" + (both ? " both" : ""), x: lab.x.toFixed(1), y: (lab.y + 4).toFixed(1) }, g);
      if (both) { var t1 = el("tspan", { x: lab.x.toFixed(1), dy: "-3" }, t); t1.textContent = ciDimName(6, false); var t2 = el("tspan", { x: lab.x.toFixed(1), dy: "10" }, t); t2.textContent = ciDimName(6, true); } else t.textContent = ciDimName(k, false);
      g.addEventListener("click", function () { opts.onPick(k); try { g.focus({ preventScroll: true }); } catch (_) {} });
      g.addEventListener("keydown", function (e) {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opts.onPick(k); return; }
        var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (d === 0) return;
        e.preventDefault(); var to = segs[scMod(k + d, 12)]; segs[k].setAttribute("tabindex", "-1"); to.setAttribute("tabindex", "0"); to.focus();
      });
      segs[k] = g;
    })(i);
    var link = el("path", { "class": "dimlink off" }, svg);
    return { segs: segs, link: function (k) {
      if (k < 0) { link.setAttribute("class", "dimlink off"); link.removeAttribute("data-sector"); return; }
      link.setAttribute("d", wheelPath(DIM_RING.r0, WHEEL.r1, k * 30 - 15, k * 30 + 15)); link.setAttribute("class", "dimlink"); link.setAttribute("data-sector", String(k));
    } };
  }
  // ==== circle dim ring END ========================================================================================================================
