      labels.name("major", k, "full"); labels.name("minor", k, "full");
      cls = "seg major" + (foundNow[k] ? " found" : state.wrong.indexOf(k) >= 0 ? " wrong" : playing ? " open" : "") + (playing && k === state.root ? " tonic" : "");
      segs.major[k].setAttribute("class", cls); segs.major[k].setAttribute("aria-label", rgMajorTitle(k) + (foundNow[k] ? ", in the chord" : playing ? "" : ", waiting for the next chord") + (segs.major[k].querySelector("text.count") ? ", " + (k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false)) : ""));
      segs.minor[k].setAttribute("class", "seg minor"); segs.minor[k].setAttribute("aria-label", rgMinorTitle(k));   // 2026-12-15-1158: the inner ring (the relative minors) is GIVEN, as the middle ring is: named from the first render, not a button, never "empty"
      segs.aug[k].setAttribute("class", "seg aug" + (state.named[k] ? " found" : "") + (between && !state.named[k] ? " open" : "") + ((between && k === next) || k === auGold(state) ? " lit" : ""));
      wheelAugLabel(segs.aug[k], k, state.named[k]); $("aug-words-" + k).textContent = auSeatWords(state, k);
