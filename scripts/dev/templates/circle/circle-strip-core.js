  // ==== circle strip core BEGIN (2026-11-27-1051 in the outer ring, shared since 2026-11-29-1061) ===================================================
  // The SAME block is in the outer and the inner ring exercise (a test pins them identical). Pure: no DOM. The twelve note names in chromatic order from A, for counting half steps by eye. A counting aid only: it is never tapped and shows no answer. A black key carries both names.
  var RG_STRIP = ["A", "A♯/B♭", "B", "C", "C♯/D♭", "D", "D♯/E♭", "E", "F", "F♯/G♭", "G", "G♯/A♭"];
  function rgStripNames() { return RG_STRIP.slice(); }
  function rgStripTile(k) { return scMod(ciPc(k) - 9, 12); }                                                    // the tile of the major key of sector k: tile 0 is A (pitch class 9)
  function rgStripLabel() { return "The twelve note names, a half step apart: " + RG_STRIP.map(function (n) { return n.replace("/", " or ").replace(/♯/g, " sharp").replace(/♭/g, " flat"); }).join(", ") + ". After G sharp comes A again."; }
  // ==== circle strip core END =======================================================================================================================
