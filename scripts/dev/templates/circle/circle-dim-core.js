  // ==== circle dim core BEGIN (2026-12-10-1140) ===================================================================================================
  // The diminished ring of circle_of_fifths_with_diminished.html: the seat at sector i is the triad on the LEADING TONE of the major key of sector i (the key's 7th degree, spelled as the scale core spells the key), so
  // it sits right above the key whose vii° it is: B° over C, F♯° over G … E♯° (or F°) over F♯ (or G♭) … E° over F. Pure: no DOM, no Web Audio. It uses the scale core and the circle core above.
  function ciDimRoot(i, alt) { return ciScale(i, alt)[6]; }
  function ciDimPc(i) { return scMod(ciPc(i) - 1, 12); }                                                         // one half step under the tonic
  function ciDimName(i, alt) { return noteName(ciDimRoot(i, alt)) + "°"; }                                     // "B°"
  function ciDimWords(i, alt) { return noteWords(ciDimRoot(i, alt)) + " diminished"; }                         // "B diminished"
  function ciDimMidis(i) { var r = 60 + ciDimPc(i); return [r, r + 3, r + 6]; }                                  // root, minor third, diminished fifth, from the octave of C4 (where the explorer's scales start)
  // "B° is the vii° of C major. It wants to go home to C."
  function ciDimText(i, alt) { return ciDimName(i, alt) + " is the vii° of " + ciKeyTitle(i, alt) + ". It wants to go home to " + ciName(i, alt) + "."; }
  function ciDimSpoken(i, alt) { return ciDimWords(i, alt) + " is the seventh chord of " + ciKeyWords(i, alt) + ". It wants to go home to " + ciWords(i, alt) + "."; }
  // A seat's name for a screen reader; the sixth has both spellings, as its key has.
  function ciDimSeatWords(i) { return i === 6 ? ciDimWords(6, false) + " or " + ciDimWords(6, true) + ", the seventh chord of " + ciKeyWords(6, false) + " or " + ciKeyWords(6, true) : ciDimWords(i, false) + ", the seventh chord of " + ciKeyWords(i, false); }
  // ==== circle dim core END ========================================================================================================================
