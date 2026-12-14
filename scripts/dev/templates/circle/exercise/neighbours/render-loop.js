    for (r in segs) for (k = 0; k < 12; k++) {
      g = segs[r][k]; cls = "seg " + r;
      if (k === ciSector(state.i)) cls += " tonic lit";
      if (state.found.indexOf(k) >= 0) cls += " found";
      if (state.wrong.indexOf(k) >= 0) cls += " wrong";
      if (done && state.targets.indexOf(k) >= 0 && state.found.indexOf(k) < 0) cls += " reveal";
      g.setAttribute("class", cls);
    }
