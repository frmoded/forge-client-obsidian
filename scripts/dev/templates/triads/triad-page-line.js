  // The settings of a tab with a triad in it (Kinds, Scale, Degree), from the embed line; null when a word in it is not there.
  var CFG = (function () {
    var MODES = {
@@MODES@@
    }, page = MODES[tab], cfg = page.cfg, k;
    if (tab === "kinds") cfg.kind = one("kind", ["major", "minor", "diminished", "augmented"], cfg.kind);
    else cfg.scale = one("scale", ["major", "dorian", "phrygian", "lydian", "mixolydian", "minor", "locrian", "harmonic", "melodic"], cfg.scale);
    if (tab === "degree" && "degree" in LINE) { if (/^[1-7]$/.test(LINE.degree)) cfg.degree = LINE.degree - 1; else wrong = wrong || "There is no degree \"" + LINE.degree + "\" here. Write a number from 1 to 7."; }
    if ("key" in LINE) { k = /^([A-G])([#b♯♭]?)$/.exec(LINE.key); if (k) cfg.tonic = ["CDEFGAB".indexOf(k[1]), k[2] === "" ? 0 : /[#♯]/.test(k[2]) ? 1 : -1]; else wrong = wrong || "There is no key \"" + LINE.key + "\" here. Write a letter from A to G, with # or b."; }
    if (wrong) return null;
    page.out.forEach(function (id) { var n = document.getElementById(id); if (n.parentNode.className === "field") n = n.parentNode; n.parentNode.removeChild(n); });
    return cfg;
  })();
  if (!CFG) return;
