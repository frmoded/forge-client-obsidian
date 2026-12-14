  // ==== circle strip view BEGIN (2026-11-29-1061) =================================================================================================
  // The SAME block is in the middle and the inner ring exercise (a test pins them identical). Browser only. The strip's tiles (plain text, nothing to tap) in `box`, and the one tile marked (`now` = its place, or -1 for none).
  function rgStripBuild(box) {
    box.setAttribute("aria-label", rgStripLabel());
    return rgStripNames().map(function (n) { var t = document.createElement("span"); t.textContent = n; box.appendChild(t); return t; });
  }
  function rgStripMark(tiles, now) { tiles.forEach(function (t, i) { if (i === now) t.setAttribute("class", "now"); else t.removeAttribute("class"); }); }
  // ==== circle strip view END ======================================================================================================================
