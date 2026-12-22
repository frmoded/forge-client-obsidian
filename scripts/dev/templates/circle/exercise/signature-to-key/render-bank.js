    signature(ciSignature(state.i, state.alt), "Treble staff: a key signature with " + ciCountWords(state.i, state.alt) + (done ? "" : " (name the key on the wheel)"));
    $("prompt").textContent = s2Prompt(state); $("hint").textContent = s2Hint(state);
    EX_LEVELS.forEach(function (l) { $("level-" + l).setAttribute("aria-pressed", l === level ? "true" : "false"); });
    $("counter").textContent = exCounterText(scores, level);
    var board = $("board"), parts = exBoardText(scores); board.textContent = "";
    parts.forEach(function (p, idx) { var n = document.createElement(EX_LEVELS[idx] === level ? "b" : "span"); n.textContent = p; board.appendChild(n); if (idx < parts.length - 1) board.appendChild(document.createTextNode(" · ")); });
    board.setAttribute("aria-label", "Score of each level: " + parts.join(", "));
