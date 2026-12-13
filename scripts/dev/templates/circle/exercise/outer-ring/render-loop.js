      labels.name("major", k, state.placed[k] ? "full" : "none"); labels.name("minor", k, "none");
      cls = "seg major" + (state.placed[k] ? " found" : done ? " empty" : " empty open") + (k === 0 ? " tonic" : "") + (!done && k === next ? " lit" : "");
      segs.major[k].setAttribute("class", cls); segs.major[k].setAttribute("aria-label", state.placed[k] ? ciKeyTitle(k, false) : "Empty slot at " + o1Clock(k) + (!done && k === next ? ", lit" : ""));
      segs.minor[k].setAttribute("class", "seg minor empty"); segs.minor[k].setAttribute("aria-label", "Inner ring, empty");
