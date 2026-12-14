    function stops(list, at) { if (at >= 0) rgTabStop(list, at); else if (list.indexOf(document.activeElement) < 0) list.forEach(function (g) { g.setAttribute("tabindex", "-1"); }); }
    stops(segs.major, playing ? rgFirstEmpty(foundNow) : -1); stops(segs.aug, between ? next : -1); auDrawTriangles();
    rgStripMark(tiles, auStripIndex(state)); $("notestrip").setAttribute("aria-label", auStripAria(state));
    $("prompt").textContent = auPrompt(state);
    $("feedback").textContent = auFeedback(state);
