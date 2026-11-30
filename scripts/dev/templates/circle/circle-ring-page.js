  // ==== circle ring page BEGIN (2026-11-23-1025, one level 2026-11-24-1038) ======================================================================
  // The SAME block is in the three ring exercises (a test pins them identical). Browser only. What the three pages share: the one button, Start over, the wheel's keyboard (2026-11-29-1061: the sectors of ONE ring, the one being built, are buttons with one tab stop; the other ring takes no focus),
  // and the labels of the wheel: a slot is empty until its key is placed. Nothing here reacts to the pointer resting on it.
  function rgStartOver(fn) { $("startover").addEventListener("click", fn); }
  // 2026-11-30-1066: a button's label with two names may break after its slash when the button is narrow (the text is unchanged).
  function rgTileText(b, name) { name.split("/").forEach(function (part, i, all) { if (i) b.appendChild(document.createElement("wbr")); b.appendChild(document.createTextNode(i < all.length - 1 ? part + "/" : part)); }); }
  function rgKeyboardRing(segs, ring) { ["major", "minor"].forEach(function (r) { if (r !== ring) segs[r].forEach(function (g) { g.removeAttribute("tabindex"); g.setAttribute("role", "img"); }); }); }
  // The ring's one tab stop goes to sector k (the one asked), unless the focus is in the ring: then it stays where the person left it.
  function rgTabStop(list, k) { if (k < 0 || list.indexOf(document.activeElement) >= 0) return; list.forEach(function (g, i) { g.setAttribute("tabindex", i === k ? "0" : "-1"); }); }
  // The text of every slot, kept from the wheel's own drawing: name(ring, sector, "none" | "full"), count(sector, shown).
  function rgLabels(segs) {
    var L = { major: [], minor: [] };
    ["major", "minor"].forEach(function (r) {
      segs[r].forEach(function (g, k) {
        var spans = g.querySelectorAll("tspan"), nm = g.querySelector("text.name"), ct = g.querySelector("text.count"), e = { spans: [], full: [], nm: nm, ct: ct, ctFull: ct ? ct.textContent : "" }, i;
        if (spans.length) for (i = 0; i < spans.length; i++) { e.spans.push(spans[i]); e.full.push(spans[i].textContent); } else e.full.push(nm.textContent);
        L[r][k] = e;
      });
    });
    return {
      name: function (r, k, mode) { var e = L[r][k]; if (e.spans.length) e.spans.forEach(function (s, i) { s.textContent = mode === "full" ? e.full[i] : ""; }); else e.nm.textContent = mode === "full" ? e.full[0] : ""; },
      count: function (k, shown) { var e = L.major[k]; if (e.ct) e.ct.textContent = shown ? e.ctFull : ""; }
    };
  }
  // ==== circle ring page END ======================================================================================================================
