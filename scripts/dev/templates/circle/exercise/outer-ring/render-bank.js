    state.bank.forEach(function (id) { var b = $("tile-" + id); b.disabled = done || o1Used(state, id); b.setAttribute("class", state.wrong.indexOf(id) >= 0 ? "wrongbtn" : ""); });
    rgTabStop(segs.major, next); rgStripMark(tiles, o1StripIndex(state)); $("notestrip").setAttribute("aria-label", o1StripAria(state));
    $("prompt").textContent = o1Prompt(state);
    $("feedback").textContent = o1Feedback(state);
