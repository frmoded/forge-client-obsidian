      labels.name("minor", k, state.filled[k] ? "full" : "none");
      segs.major[k].setAttribute("class", "seg major" + (!done && k === next ? " tonic" : "")); segs.major[k].setAttribute("aria-label", ciKeyTitle(k, false) + (segs.major[k].querySelector("text.count") ? ", " + (k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false)) : ""));
      segs.minor[k].setAttribute("class", "seg minor" + (state.filled[k] ? " found" : done ? " empty" : " empty open") + (!done && k === next ? " lit" : ""));
      segs.minor[k].setAttribute("aria-label", state.filled[k] ? ciMinorTitle(k, false) : "Empty slot under " + rgMajorTitle(k) + (!done && k === next ? ", lit" : ""));
