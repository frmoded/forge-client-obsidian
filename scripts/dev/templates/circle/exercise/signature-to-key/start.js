  function fresh(announce) { var k = exRandomKey(rng, state ? state.i : null); state = s2Start(k.i, k.alt, level); render(announce === false ? undefined : s2Announce(state, "start")); }
  $("again").addEventListener("click", function () { fresh(); });
  $("reset").addEventListener("click", function () { scores = exEmptyScores(); render("Score cleared."); });
  EX_LEVELS.forEach(function (l) {
    var b = document.createElement("button"); b.type = "button"; b.id = "level-" + l; b.textContent = exLevelName(l); b.setAttribute("aria-description", exLevelName(l) + ": " + EX_ATTEMPTS[l] + (EX_ATTEMPTS[l] === 1 ? " wrong tap" : " wrong taps") + " allowed");
    b.addEventListener("click", function () { if (l === level) return; level = l; fresh(); });         // a new level starts a fresh exercise; each level keeps its own score
    $("levels").appendChild(b);
  });
  fresh(false);
