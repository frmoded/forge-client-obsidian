  // ==== circle ring core BEGIN (2026-11-23-1025, one level 2026-11-24-1038) ======================================================================
  // The SAME block is in the three ring exercises (circle_exercise_outer_ring, _inner_ring and _signature_counts; a test pins them identical). Pure: no DOM. The helpers they share: a copy of a state with a change, a shuffle that takes the page's random source
  // (so a test can inject one), the sector names the wheel prints (both names at six o'clock), and the words for how far one key is above another. Names come from the circle core above. The climb is always the twelve sectors clockwise from C.
  var RG_UP_WORDS = ["", "a half step", "a whole step", "a minor third", "a major third", "a fourth", "a tritone", "a fifth", "a minor sixth", "a major sixth", "a minor seventh", "a major seventh"];
  var RG_NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
  function rgCopy(s, patch) { var o = {}, k; for (k in s) o[k] = s[k]; for (k in patch) o[k] = patch[k]; return o; }
  function rgShuffle(list, rng) { var a = list.slice(), i, j, t; for (i = a.length - 1; i > 0; i--) { j = Math.min(i, Math.floor(rng() * (i + 1))); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rgUp(from, to) { return scMod(ciPc(to) - ciPc(from), 12); }                                           // half steps from the key of sector `from` up to the key of sector `to`
  function rgIntervalWords(n) { return RG_UP_WORDS[n] || "the same note"; }
  function rgSlotName(k) { return k === 6 ? ciName(6, false) + "/" + ciName(6, true) : ciName(k, false); }       // "F♯/G♭" at six o'clock
  function rgMinorSlotName(k) { return k === 6 ? ciMinorName(6, false) + "m/" + ciMinorName(6, true) + "m" : ciMinorName(k, false) + "m"; }
  function rgMajorTitle(k) { return k === 6 ? ciName(6, false) + "/" + ciName(6, true) + " major" : ciKeyTitle(k, false); }
  function rgMinorTitle(k) { return k === 6 ? ciMinorName(6, false) + "/" + ciMinorName(6, true) + " minor" : ciMinorTitle(k, false); }
  // 2026-12-20-1224: ONE rule for what a seat of a wheel says (the driver, 2026-12-19, on 1220): WORDS ("D flat major"), and the sixth seat names BOTH spellings ("F sharp major or G flat major"; "6 sharps or 6 flats"). The ring exercises ask these two (the exercise core carries the same two lines for the older exercises); the glyphs stay on the seats, only the accessible names are words.
  function exSeatWords(ring, k) { return ring === "major" ? ciKeyWords(k, false) + (k === 6 ? " or " + ciKeyWords(6, true) : "") : ciMinorKeyWords(k, false) + (k === 6 ? " or " + ciMinorKeyWords(6, true) : ""); }
  function exSeatCountWords(k) { return k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false); }
  function rgHalfSteps(n) { return RG_NUMBER_WORDS[n] + (n === 1 ? " half step" : " half steps"); }
  // ==== circle ring core END =======================================================================================================================
