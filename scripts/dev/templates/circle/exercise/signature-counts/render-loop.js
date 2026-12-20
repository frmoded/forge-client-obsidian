      labels.count(k, state.counts[k] !== null);
      cls = (state.counts[k] !== null ? " found" : done ? " empty" : " empty open") + (!done && k === next ? " lit" : "");
      segs.major[k].setAttribute("class", "seg major" + cls); segs.minor[k].setAttribute("class", "seg minor" + cls);
      seatNames.say(segs.major[k], exSeatWords("major", k) + (state.counts[k] !== null ? ", " + exSeatCountWords(k) : ", empty count" + (!done && k === next ? ", lit" : ""))); seatNames.say(segs.minor[k], exSeatWords("minor", k));
