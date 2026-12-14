    if (state.look !== null) c3DrawScale(state.look, state.lookFlat); else if (done || next < 0) { ciStaffBase(); staff.setAttribute("aria-label", "Treble staff, empty"); } else c3DrawScale(next, state.flat6);
    rgTabStop(segs.major, next);
    C3_COUNTS.forEach(function (n) { var b = countBtns[n]; b.disabled = done; b.setAttribute("class", state.wrong.indexOf(n) >= 0 ? "wrongbtn" : ""); });
    $("prompt").textContent = c3Prompt(state);
    $("feedback").textContent = c3Feedback(state);
