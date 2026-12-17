  // ==== circle wheel BEGIN (2026-11-19-0900) =========================================================================================================
  // The SAME block is in the explorer and in the two exercises that use the wheel (a test pins them identical). The wheel as SVG: twelve sectors, the major keys on the middle ring (C at the top, clockwise), the relative minors on the inner ring. Nothing here
  // changes when the pointer rests on it: a sector is a button (click, Enter or Space) and the arrow keys move between sectors. `opts.counts` prints the sharps / flats count in each sector; `opts.onPick(ring, sector)` is told what was chosen.
  // 2026-12-14-1149 (the ring model: inner = relative minors, middle = major keys, outer = augmented triads): `opts.outerRing` is 'off' (the default: the wheel draws exactly what it drew before), 'grey' (twelve pale seats outside the middle ring: no label, not a button,
  // not in the tab order, aria-hidden) or 'on' (twelve seats named C+, G+ ... that are buttons: onPick("aug", sector), named by a hidden span in `opts.words`; `opts.augBlank` starts them without a label, `wheelAugLabel` names one). With a ring the viewBox grows round the 300 wheel
  // and its box takes the new width, so the wheel itself keeps its size.
  var WHEEL = { size: 300, cx: 150, cy: 150, r0: 144, r1: 100, r2: 60 };
  function wheelXY(r, deg) { var t = (deg - 90) * Math.PI / 180; return { x: WHEEL.cx + r * Math.cos(t), y: WHEEL.cy + r * Math.sin(t) }; }
  function wheelPath(rOut, rIn, a0, a1) {
    var p0 = wheelXY(rOut, a0), p1 = wheelXY(rOut, a1), p2 = wheelXY(rIn, a1), p3 = wheelXY(rIn, a0);
    return "M" + p0.x.toFixed(1) + " " + p0.y.toFixed(1) + " A" + rOut + " " + rOut + " 0 0 1 " + p1.x.toFixed(1) + " " + p1.y.toFixed(1) + " L" + p2.x.toFixed(1) + " " + p2.y.toFixed(1) + " A" + rIn + " " + rIn + " 0 0 0 " + p3.x.toFixed(1) + " " + p3.y.toFixed(1) + " Z";
  }
  var AUG = { r0: 168, r1: 148, pad: 24 };
  function wheelAugNames(k) { return k === 6 ? [ciName(6, false) + "+", ciName(6, true) + "+"] : [ciName(k, false) + "+"]; }
  function wheelAugLabel(g, k, shown) {
    var t = g.querySelector("text.name"), n = wheelAugNames(k), s = t.querySelectorAll("tspan"), i;
    if (s.length) for (i = 0; i < s.length; i++) s[i].textContent = shown ? n[i] : ""; else t.textContent = shown ? n[0] : "";
  }
  function wheelAugSeats(svg, mode, opts) {
    var segs = [], words = opts.words || svg.parentNode, i;
    function arrows(g, k) {
      g.addEventListener("click", function () { opts.onPick("aug", k); try { g.focus({ preventScroll: true }); } catch (_) {} });
      g.addEventListener("keydown", function (e) {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opts.onPick("aug", k); return; }
        var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (d === 0) return;
        e.preventDefault(); var to = segs[scMod(k + d, 12)]; segs[k].setAttribute("tabindex", "-1"); to.setAttribute("tabindex", "0"); to.focus();
      });
    }
    for (i = 0; i < 12; i++) (function (k) {
      var g = el("g", { "class": "seg aug" + (mode === "grey" ? " grey" : ""), "data-sector": k, "data-ring": "aug" }, svg);
      el("path", { d: wheelPath(AUG.r0, AUG.r1, k * 30 - 15, k * 30 + 15) }, g);
      if (mode === "grey") g.setAttribute("aria-hidden", "true");
      else {
        var w = document.createElement("span"); w.id = "aug-words-" + k; w.textContent = (k === 6 ? ciWords(6, false) + " or " + ciWords(6, true) : ciWords(k, false)) + " augmented"; words.appendChild(w);
        g.setAttribute("role", "button"); g.setAttribute("tabindex", k === 0 ? "0" : "-1"); g.setAttribute("aria-labelledby", w.id);
        var lab = wheelXY((AUG.r0 + AUG.r1) / 2, k * 30), t = el("text", { "class": "name aug" + (k === 6 ? " both" : ""), x: lab.x.toFixed(1), y: (lab.y + 4).toFixed(1) }, g);
        if (k === 6) { el("tspan", { x: lab.x.toFixed(1), dy: "-3" }, t); el("tspan", { x: lab.x.toFixed(1), dy: "9" }, t); }
        if (!opts.augBlank) wheelAugLabel(g, k, true);
        arrows(g, k);
      }
      segs[k] = g;
    })(i);
    return segs;
  }
  function buildWheel(svg, opts) {
    var ringMode = opts.outerRing === "grey" || opts.outerRing === "on" ? opts.outerRing : "off", box = WHEEL.size + 2 * AUG.pad;
    if (ringMode === "off") svg.setAttribute("viewBox", "0 0 " + WHEEL.size + " " + WHEEL.size);
    else { svg.setAttribute("viewBox", -AUG.pad + " " + -AUG.pad + " " + box + " " + box); if (svg.parentNode && svg.parentNode.style) svg.parentNode.style.maxWidth = box + "px"; }
    var segs = { major: [], minor: [] }, order = [], ring, i;
    function pick(r, k) { opts.onPick(r, k); }
    for (ring in segs) (function (r) {
      for (i = 0; i < 12; i++) (function (k) {
        var rOut = r === "major" ? WHEEL.r0 : WHEEL.r1, rIn = r === "major" ? WHEEL.r1 : WHEEL.r2, a0 = k * 30 - 15, a1 = k * 30 + 15, mid = (rOut + rIn) / 2;
        var g = el("g", { "class": "seg " + r, "data-sector": k, "data-ring": r, role: "button", tabindex: "-1" }, svg), wid = opts.labelOf ? opts.labelOf(r, k) : null;
        if (wid) g.setAttribute("aria-labelledby", wid);
        el("path", { d: wheelPath(rOut, rIn, a0, a1) }, g);
        var both = k === 6, name = r === "major" ? (both ? ciName(6, false) + " " + ciName(6, true) : ciName(k, false)) : (both ? ciMinorName(6, false) + " " + ciMinorName(6, true) : ciMinorName(k, false));
        var lab = r === "major" ? (opts.counts ? wheelXY(mid + 8, k * 30) : wheelXY(mid, k * 30)) : wheelXY(mid, k * 30);
        var t = el("text", { "class": "name" + (both ? " both" : "") + (r === "minor" ? " small" : ""), x: lab.x.toFixed(1), y: (lab.y + 5).toFixed(1) }, g);
        if (both) { var t1 = el("tspan", { x: lab.x.toFixed(1), dy: "-3" }, t); t1.textContent = name.split(" ")[0]; var t2 = el("tspan", { x: lab.x.toFixed(1), dy: "11" }, t); t2.textContent = name.split(" ")[1]; } else t.textContent = r === "minor" ? name + "m" : name;
        if (both && r === "minor") { t1.textContent = name.split(" ")[0] + "m"; t2.textContent = name.split(" ")[1] + "m"; }
        if (opts.counts && r === "major") { var c = wheelXY(mid - 10, k * 30), ct = el("text", { "class": "count", x: c.x.toFixed(1), y: (c.y + 4).toFixed(1) }, g); ct.textContent = both ? ciCountText(6, false) + " " + ciCountText(6, true) : ciCountText(k, false); }
        g.addEventListener("click", function () { pick(r, k); try { g.focus({ preventScroll: true }); } catch (_) {} });
        g.addEventListener("keydown", function (e) {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(r, k); return; }
          var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (d === 0) return;
          e.preventDefault(); var to = segs[r][scMod(k + d, 12)]; segs[r][k].setAttribute("tabindex", "-1"); to.setAttribute("tabindex", "0"); to.focus();
        });
        segs[r][k] = g;
      })(i);
    })(ring);
    segs.major[0].setAttribute("tabindex", "0"); segs.minor[0].setAttribute("tabindex", "0");
    if (ringMode !== "off") segs.aug = wheelAugSeats(svg, ringMode, opts);
    return segs;
  }
  // 2026-12-17-1179 (circle-family step 5): the NAMING HOOK. `opts.labelOf(ring, k)` returns the id of a hidden span for the seat of that ring ("major" or "minor") and sector (nothing: the seat is left as it is); the seat points at it with aria-labelledby, so no
  // seat of a wheel carries an aria-label (an aria-label is drawn as a tooltip by some browsers: zero tooltips). A page that gives no hook gets exactly the wheel it always got. `wheelSeatNames(svg)` is the usual supplier: one span per seat in a hidden box
  // (`sr`) next to the wheel's box; `labelOf` is the hook, `say(g, text)` sets what the seat reads (the page calls it wherever it used to set the aria-label), `words(g)` gives the words back.
  function wheelSeatNames(svg) {
    var box = document.createElement("div"); box.className = "sr"; box.id = "seatwords"; svg.parentNode.parentNode.insertBefore(box, svg.parentNode.nextSibling);
    function span(g) { return document.getElementById(g.getAttribute("aria-labelledby")); }
    return {
      labelOf: function (ring, k) { var s = document.createElement("span"); s.id = "seat-words-" + ring + "-" + k; box.appendChild(s); return s.id; },
      say: function (g, text) { var s = span(g); if (s.textContent !== text) s.textContent = text; },
      words: function (g) { return span(g).textContent; }
    };
  }
  // ==== circle wheel END ===========================================================================================================================
