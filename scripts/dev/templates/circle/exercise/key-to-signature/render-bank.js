    if (phase === "count") { ciStaffBase(); staff.setAttribute("aria-label", "Treble staff, empty: first say how many sharps or flats"); } else drawPick();
    K1_COUNTS.forEach(function (n) { var b = countBtns[n]; b.disabled = phase !== "count"; b.setAttribute("class", state.wrongCounts.indexOf(n) >= 0 ? "wrongbtn" : (phase !== "count" && n === ciSigned(state.i, state.alt) ? "rightbtn" : "")); });
    $("prompt").textContent = k1Prompt(state); $("hint").textContent = k1Hint(state);
    EX_LEVELS.forEach(function (l) { $("level-" + l).setAttribute("aria-pressed", l === level ? "true" : "false"); });
    $("counter").textContent = exCounterText(scores, level);
    var board = $("board"), parts = exBoardText(scores); board.textContent = "";
    parts.forEach(function (p, idx) { var n = document.createElement(EX_LEVELS[idx] === level ? "b" : "span"); n.textContent = p; board.appendChild(n); if (idx < parts.length - 1) board.appendChild(document.createTextNode(" · ")); });
    board.setAttribute("aria-label", "Score of each level: " + parts.join(", "));
