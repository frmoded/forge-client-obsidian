  // ==== circle neck view BEGIN (2026-12-03-1090) ===================================================================================================
  // Browser only. One neck drawing in svg#neck, in the SAME box as the piano strip (the viewBox of the strip's width and the neck's height; the strip sits in the middle of the same box), so the page keeps one height whichever instrument is chosen.
  // The courses run top (highest) to bottom (lowest), the nut on the left, frets 1 to 12, inlays at 3 5 7 9 and two at 12, the open names on the left. A dot for every position of the scale's notes: lit (yellow) like a key of the strip,
  // the tonic ringed in red, the sounding note green. Nothing on it is tapped.
  var NK = { w: 332, h: 84, left: 30, right: 4, top: 9, gap: 12, r: 4.8 };     // left: the open names (x 2) clear the open dots (x 22)
  function nkFretX(f) { var fw = (NK.w - NK.left - NK.right) / NK_FRETS; return f === 0 ? NK.left - 8 : NK.left + (f - 0.5) * fw; }
  function nkCourseY(course, count) { var span = (count - 1) * NK.gap, top = NK.top + ((5 * NK.gap) - span) / 2; return top + (course - 1) * NK.gap; }
  function nkDraw(svg, inst, pcs, rootPc, soundingPc) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("viewBox", "0 0 " + NK.w + " " + NK.h);
    var tuning = NK_TUNINGS[inst], n = tuning.length, names = nkOpenNames(inst), fw = (NK.w - NK.left - NK.right) / NK_FRETS, c, f;
    var yTop = nkCourseY(1, n), yBot = nkCourseY(n, n), mid = (yTop + yBot) / 2;
    [3, 5, 7, 9].forEach(function (f) { el("circle", { "class": "inlay", cx: NK.left + (f - 0.5) * fw, cy: mid, r: 2.4 }, svg); });
    el("circle", { "class": "inlay", cx: NK.left + 11.5 * fw, cy: mid - NK.gap, r: 2.4 }, svg); el("circle", { "class": "inlay", cx: NK.left + 11.5 * fw, cy: mid + NK.gap, r: 2.4 }, svg);
    for (c = 1; c <= n; c++) { el("line", { "class": "nstring", x1: NK.left, y1: nkCourseY(c, n), x2: NK.w - NK.right, y2: nkCourseY(c, n) }, svg); var t = el("text", { "class": "nopen", x: 2, y: nkCourseY(c, n) + 3 }, svg); t.textContent = names[n - c]; }
    el("line", { "class": "nnut", x1: NK.left, y1: yTop - 4, x2: NK.left, y2: yBot + 4 }, svg);
    for (f = 1; f <= NK_FRETS; f++) el("line", { "class": "nfret", x1: NK.left + f * fw, y1: yTop - 4, x2: NK.left + f * fw, y2: yBot + 4 }, svg);
    [3, 5, 7, 9, 12].forEach(function (f) { var t = el("text", { "class": "nnum", x: NK.left + (f - 0.5) * fw, y: NK.h - 2, "text-anchor": "middle" }, svg); t.textContent = String(f); });
    nkPositions(inst, pcs, rootPc).forEach(function (p) {
      el("circle", { "class": "ndot" + (p.root ? " tonic" : "") + (p.pc === soundingPc ? " sounding" : ""), "data-course": p.course, "data-fret": p.fret, "data-midi": p.midi, cx: nkFretX(p.fret), cy: nkCourseY(p.course, n), r: NK.r }, svg);
    });
    svg.setAttribute("aria-label", NK_LABELS[inst] + " neck: the scale's notes on every course, frets 0 to " + NK_FRETS);
  }
  // ==== circle neck view END =======================================================================================================================
