    $("prompt").textContent = n3Prompt(state); $("hint").textContent = n3Hint(state);
    EX_LEVELS.forEach(function (l) { $("level-" + l).setAttribute("aria-pressed", l === level ? "true" : "false"); });
    $("counter").textContent = exCounterText(scores, level);
    var board = $("board"), parts = exBoardText(scores); board.textContent = "";
    parts.forEach(function (p, idx) { var n = document.createElement(EX_LEVELS[idx] === level ? "b" : "span"); n.textContent = p; board.appendChild(n); if (idx < parts.length - 1) board.appendChild(document.createTextNode(" · ")); });
    board.setAttribute("aria-label", "Score of each level: " + parts.join(", "));
