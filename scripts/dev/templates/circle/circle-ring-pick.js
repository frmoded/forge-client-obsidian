  // ==== circle ring pick BEGIN (2026-11-29-1061) ==================================================================================================
  // The SAME block is in the three ring exercises (a test pins them identical). Pure: no DOM. Which slot is asked, in any order: the one you tapped, while it is empty; with nothing tapped, the first empty one clockwise from C. `done` is one true / false per sector (already answered).
  // A tap on a slot returns "picked" (it is asked now; moving to another slot drops the wrong marks and the sentence about them, which belong to the slot left), "taken" (it is answered: nothing changes) or "ignored" (no such slot, or the exercise is over).
  function rgFirstEmpty(done) { var i; for (i = 0; i < done.length; i++) if (!done[i]) return i; return -1; }
  function rgAsked(done, pick) { return pick !== null && done[pick] === false ? pick : rgFirstEmpty(done); }
  function rgPick(s, done, k) {
    if (s.phase !== "playing" || done[k] === undefined) return { state: s, event: "ignored" };
    if (done[k]) return { state: s, event: "taken" };
    return { state: rgCopy(s, k === rgAsked(done, s.pick) ? { pick: k } : { pick: k, wrong: [], note: "" }), event: "picked" };
  }
  // ==== circle ring pick END =======================================================================================================================
