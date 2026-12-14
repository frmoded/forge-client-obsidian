      labels.count(k, state.counts[k] !== null);
      cls = (state.counts[k] !== null ? " found" : done ? " empty" : " empty open") + (!done && k === next ? " lit" : "");
      segs.major[k].setAttribute("class", "seg major" + cls); segs.minor[k].setAttribute("class", "seg minor" + cls);
      segs.major[k].setAttribute("aria-label", ciKeyTitle(k, false) + (state.counts[k] !== null ? ", " + (k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false)) : ", empty count" + (!done && k === next ? ", lit" : ""))); segs.minor[k].setAttribute("aria-label", ciMinorTitle(k, false));
