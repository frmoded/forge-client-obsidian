      labels.name("major", k, "full"); labels.name("minor", k, "none");
      cls = "seg major" + (foundNow[k] ? " found" : state.wrong.indexOf(k) >= 0 ? " wrong" : playing ? " open" : "") + (playing && k === state.root ? " tonic" : "");
      segs.major[k].setAttribute("class", cls); segs.major[k].setAttribute("aria-label", rgMajorTitle(k) + (foundNow[k] ? ", in the chord" : playing ? "" : ", waiting for the next chord"));
      segs.minor[k].setAttribute("class", "seg minor empty"); segs.minor[k].setAttribute("aria-label", "Inner ring, empty");
      segs.aug[k].setAttribute("class", "seg aug" + (state.named[k] ? " found" : "") + (between && !state.named[k] ? " open" : "") + (between && k === next ? " lit" : ""));
      wheelAugLabel(segs.aug[k], k, state.named[k]); $("aug-words-" + k).textContent = auSeatWords(state, k);
