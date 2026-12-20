      labels.name("minor", k, state.filled[k] ? "full" : "none");
      segs.major[k].setAttribute("class", "seg major" + (!done && k === next ? " tonic" : "")); seatNames.say(segs.major[k], exSeatWords("major", k) + (segs.major[k].querySelector("text.count") ? ", " + exSeatCountWords(k) : ""));
      segs.minor[k].setAttribute("class", "seg minor" + (state.filled[k] ? " found" : done ? " empty" : " empty open") + (!done && k === next ? " lit" : ""));
      seatNames.say(segs.minor[k], state.filled[k] ? exSeatWords("minor", k) : "Empty slot under " + exSeatWords("major", k) + (!done && k === next ? ", lit" : ""));
