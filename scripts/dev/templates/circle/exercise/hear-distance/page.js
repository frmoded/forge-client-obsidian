  var schedule = function (fn, ms) { return (window.__schedule || setTimeout)(fn, ms); };                 // an injected scheduler for tests; the page's own is setTimeout
  var PAUSE_SECONDS = 0.6;
  var TOGETHER_LEVEL = 0.5;                                                                                 // 2026-12-18-1201c: each voice of Together plays at half the level of a Play voice, so the two voices peak where one did
  var state = null, mode = "pick", timers = [], playEnd = null, playing = false, soundingKeys = [], ctx = null;
