      var b = document.createElement("button"); b.type = "button"; b.id = "tile-" + id; rgTileText(b, rgMinorSlotName(id));
      b.setAttribute("aria-label", rgMinorTitle(id)); b.addEventListener("click", function () { apply(i2Tap(state, id)); }); bank.appendChild(b);
