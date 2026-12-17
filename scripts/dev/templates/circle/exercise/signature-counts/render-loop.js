      labels.count(k, state.counts[k] !== null);
      cls = (state.counts[k] !== null ? " found" : done ? " empty" : " empty open") + (!done && k === next ? " lit" : "");
      segs.major[k].setAttribute("class", "seg major" + cls); segs.minor[k].setAttribute("class", "seg minor" + cls);
      seatNames.say(segs.major[k], ciKeyTitle(k, false) + (state.counts[k] !== null ? ", " + (k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false)) : ", empty count" + (!done && k === next ? ", lit" : ""))); seatNames.say(segs.minor[k], ciMinorTitle(k, false));
