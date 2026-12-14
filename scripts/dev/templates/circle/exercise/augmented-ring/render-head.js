    var done = state.phase === "done", between = state.phase === "between", playing = state.phase === "playing", next = auNext(state), foundNow = [], k, cls;
    for (k = 0; k < 12; k++) foundNow.push(state.named[k] || state.found.indexOf(k) >= 0);
