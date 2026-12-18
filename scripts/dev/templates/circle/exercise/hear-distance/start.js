  // ---- sound: the explorer's piano voice: a key's scale up (8 notes), a short pause, the next key's scale up. Nothing plays until a Play button is pressed. A sounding note cannot be taken back, so every Play waits until the one before has ended. ----
  function audio() { if (!ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); } if (ctx.state === "suspended") ctx.resume(); return ctx; }
  function stopMarks() { timers.forEach(function (t) { (window.__unschedule || clearTimeout)(t); }); timers = []; soundingKeys = []; }
  function playKeys(keys, which, words) {                                          // the Play buttons are disabled while a sound is going: a disabled button takes no click
    var c = audio(), t0 = c ? c.currentTime + 0.02 : 0, end = 0;
    stopMarks(); mode = which; playing = true;
    keys.forEach(function (k, idx) {
      var midis = scaleMidis(ciPc(k), "major", "up", BASE), off = idx * (midis.length * STEP_SECONDS + PAUSE_SECONDS), done = off + (midis.length - 1) * STEP_SECONDS + NOTE_LEN;
      if (c) midis.forEach(function (mm, j) { pianoVoice(c, pianoBus(c), midiToHz(mm), t0 + off + j * STEP_SECONDS, NOTE_LEN, 0.8, 1); });
      timers.push(schedule(function () { soundingKeys = [k]; render(); }, Math.round(off * 1000)));
      timers.push(schedule(function () { soundingKeys = []; render(); }, Math.round(done * 1000))); end = done;
    });
    playEnd = schedule(function () { playing = false; playEnd = null; render(); }, Math.round(end * 1000) + 50);
    render("Playing " + words + ".");
  }
  // 2026-12-18-1201c: TOGETHER: the two keys' major scales up at the SAME time, step for step on the one clock (same piano voice, same register, one pitch per voice per step), each voice at TOGETHER_LEVEL; both keys are marked while it sounds.
  function playTogether(keys, which, words) {
    var c = audio(), t0 = c ? c.currentTime + 0.02 : 0, done = 0;
    stopMarks(); mode = which; playing = true;
    keys.forEach(function (k) {
      var midis = scaleMidis(ciPc(k), "major", "up", BASE); done = (midis.length - 1) * STEP_SECONDS + NOTE_LEN;
      if (c) midis.forEach(function (mm, j) { pianoVoice(c, pianoBus(c), midiToHz(mm), t0 + j * STEP_SECONDS, NOTE_LEN, 0.8, TOGETHER_LEVEL); });
    });
    timers.push(schedule(function () { soundingKeys = keys.slice(); render(); }, 0));
    timers.push(schedule(function () { soundingKeys = []; render(); }, Math.round(done * 1000)));
    playEnd = schedule(function () { playing = false; playEnd = null; render(); }, Math.round(done * 1000) + 50);
    render("Playing " + words + ".");
  }
  $("play").addEventListener("click", function () { if (state.picks.length === 2) playKeys(state.picks, "pick", hdWords(state.picks[0]) + ", then " + hdWords(state.picks[1])); });
  $("playA").addEventListener("click", function () { playKeys(state.q.a, "A", "pair A: " + hdPairWords(state.q.a)); });
  $("playB").addEventListener("click", function () { playKeys(state.q.b, "B", "pair B: " + hdPairWords(state.q.b)); });
  $("together").addEventListener("click", function () { if (state.picks.length === 2) playTogether(state.picks, "pick", hdTogetherWords(state.picks) + " together"); });
  $("togetherA").addEventListener("click", function () { playTogether(state.q.a, "A", "pair A together: " + hdTogetherWords(state.q.a)); });
  $("togetherB").addEventListener("click", function () { playTogether(state.q.b, "B", "pair B together: " + hdTogetherWords(state.q.b)); });
  function answer(choice) { var r = hdAnswerTap(state, choice); if (r.event === "ignored") return; state = r.state; render(hdAnnounce(state, r.event)); }
  $("ansA").addEventListener("click", function () { answer("A"); });
  $("ansB").addEventListener("click", function () { answer("B"); });
  $("next").addEventListener("click", function () { stopMarks(); state = hdNext(state, rng); mode = "pick"; render(hdAnnounce(state, "next")); });
  $("startover").addEventListener("click", function () { stopMarks(); state = hdStart(rng, state.q); mode = "pick"; render(hdAnnounce(state, "again")); });
  state = hdStart(rng, null); render(hdAnnounce(state, "start"));
