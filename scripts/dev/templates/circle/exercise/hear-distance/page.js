  var schedule = function (fn, ms) { return (window.__schedule || setTimeout)(fn, ms); };                 // an injected scheduler for tests; the page's own is setTimeout
  var PAUSE_SECONDS = 0.6;
  var state = null, mode = "pick", timers = [], playEnd = null, playing = false, soundingKey = -1, ctx = null;
