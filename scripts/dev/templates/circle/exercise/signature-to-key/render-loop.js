    for (r in segs) for (k = 0; k < 12; k++) {
      g = segs[r][k]; cls = "seg " + r;
      if (state[r] && k === ciSector(state.i)) cls += " found";
      if (state.wrong.indexOf(r + ":" + k) >= 0) cls += " wrong";
      if (done && !state[r] && k === ciSector(state.i)) cls += " reveal";
      g.setAttribute("class", cls);
    }
