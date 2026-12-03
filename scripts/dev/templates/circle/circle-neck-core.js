  // ==== circle neck core BEGIN (2026-12-03-1090) ===================================================================================================
  // Pure: no DOM. The fretted necks of the explorer's instrument switch: the plugin's tunings (src/guitar-core.ts INSTRUMENT_TUNINGS, open strings low to high, MIDI) and where a set of pitch classes lies on a neck, every position from the open string to fret
  // NK_FRETS. Courses are numbered as players say them: 1 = the highest. src/circle-explorer-instruments-1090.test.ts pins that these positions are exactly the plugin's positionsOf for every instrument and every key (the gadget is a sandboxed page: it cannot import the plugin's code, so the
  // generator copies this block in and the test keeps it the same as the plugin's).
  var NK_TUNINGS = { guitar: [40, 45, 50, 55, 59, 64], mandolin: [55, 62, 69, 76], lute: [43, 48, 53, 57, 62, 67] };
  var NK_INSTRUMENTS = ["piano", "guitar", "mandolin", "lute"];
  var NK_LABELS = { piano: "Piano", guitar: "Guitar", mandolin: "Mandolin", lute: "Lute" };
  var NK_FRETS = 12;
  function nkPositions(inst, pcs, rootPc) {
    var tuning = NK_TUNINGS[inst], out = [], idx, fret, midi, pc;
    for (idx = 0; idx < tuning.length; idx++) for (fret = 0; fret <= NK_FRETS; fret++) {
      midi = tuning[idx] + fret; pc = midi % 12;
      if (pcs.indexOf(pc) < 0) continue;
      out.push({ course: tuning.length - idx, fret: fret, midi: midi, pc: pc, root: pc === rootPc });
    }
    return out;
  }
  function nkOpenNames(inst) { return NK_TUNINGS[inst].map(function (m) { return ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"][m % 12]; }); }
  // ==== circle neck core END =======================================================================================================================
