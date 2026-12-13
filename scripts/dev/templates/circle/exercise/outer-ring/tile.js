      var b = document.createElement("button"); b.type = "button"; b.id = "tile-" + id; rgTileText(b, o1TileName(id));
      b.setAttribute("aria-label", id === 6 ? ciWords(6, false) + " or " + ciWords(6, true) + " major" : ciWords(id, false) + " major");
      b.addEventListener("click", function () { apply(o1Tap(state, id)); }); bank.appendChild(b);
