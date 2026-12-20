    for (r in segs) for (k = 0; k < 12; k++) {
      g = segs[r][k]; role = m[0] === k ? "first key" : m.length > 1 && m[1] === k ? "second key" : "";
      cls = "seg " + r + (m[0] === k ? " lit" : m.length > 1 && m[1] === k ? " second" : "") + (soundingKeys.indexOf(k) >= 0 ? " sounding" : "");
      g.setAttribute("class", cls);
      seatNames.say(g, (r === "major" ? exSeatWords("major", k) : exSeatWords("minor", k) + ", the relative minor of " + exSeatWords("major", k)) + (role ? ", " + role : "") + (r === "major" ? (segs.major[k].querySelector("text.count") ? ", " + exSeatCountWords(k) : "") : ""));   // 2026-12-20-1224: the one rule (exSeatWords): both spellings at six
    }
    $("prompt").textContent = mode === "pick" ? hdPickPrompt(state.picks) : "Pair " + mode + " is on the wheel: " + hdPairText(marked()) + ".";
    var facts = $("facts"); facts.textContent = ""; hdPickRows(state.picks).forEach(function (t) { var d = document.createElement("div"); d.textContent = t; facts.appendChild(d); });
    $("keysA").textContent = hdPairText(state.q.a); $("keysB").textContent = hdPairText(state.q.b);
    $("pairA").setAttribute("class", "pair" + (mode === "A" ? " now" : "")); $("pairB").setAttribute("class", "pair" + (mode === "B" ? " now" : ""));
    $("pairA").setAttribute("aria-label", "Pair A: " + hdPairWords(state.q.a)); $("pairB").setAttribute("aria-label", "Pair B: " + hdPairWords(state.q.b));
    $("play").disabled = playing || state.picks.length < 2; $("playA").disabled = playing; $("playB").disabled = playing;
    $("together").disabled = playing || state.picks.length < 2; $("togetherA").disabled = playing; $("togetherB").disabled = playing;
    ["A", "B"].forEach(function (c) { var b = $("ans" + c); b.disabled = state.right || state.wrong.indexOf(c) >= 0; b.setAttribute("class", state.wrong.indexOf(c) >= 0 ? "wrongbtn" : ""); });
    $("result").textContent = hdResult(state);
