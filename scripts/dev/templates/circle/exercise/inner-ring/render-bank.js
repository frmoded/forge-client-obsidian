    state.bank.forEach(function (id) { var b = $("tile-" + id); b.disabled = done || i2Used(state, id); b.setAttribute("class", state.wrong.indexOf(id) >= 0 ? "wrongbtn" : ""); });
    rgTabStop(segs.minor, next); rgStripMark(tiles, i2StripIndex(state));
    $("prompt").textContent = i2Prompt(state);
    $("feedback").textContent = i2Feedback(state);
