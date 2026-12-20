      labels.name("major", k, state.placed[k] ? "full" : "none"); labels.name("minor", k, "none");
      cls = "seg major" + (state.placed[k] ? " found" : done ? " empty" : " empty open") + (k === 0 ? " tonic" : "") + (!done && k === next ? " lit" : "");
      segs.major[k].setAttribute("class", cls); seatNames.say(segs.major[k], state.placed[k] ? exSeatWords("major", k) : "Empty slot at " + o1Clock(k) + (!done && k === next ? ", lit" : ""));
      segs.minor[k].setAttribute("class", "seg minor empty"); seatNames.say(segs.minor[k], "Inner ring, empty");
