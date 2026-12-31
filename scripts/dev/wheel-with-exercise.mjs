// 2026-12-30-1333 - the circle of fifths page (circle_of_fifths.html) is also the exercise "add the sharps and flats": `#exercise=sharps_flats`. The exercise's own parts are taken from its page as the generator builds it (circle_exercise_signature_counts.html, one template with seven others),
// so there is one source for both; the blocks the two pages share (scale core, spelling, circle core, scale view, wheel) are in the page once. Without the setting nothing of it runs and no rule of it applies: its rules stand behind `:where(.counting)`, which adds no weight, so among themselves and
// against the shared rules they win and lose as on the page they come from. Tests: src/wheel-exercise-1333.test.ts; real Chrome: scripts/dev/measure-wheel-exercise-1333.mjs.
export const EXERCISE = 'exercise=sharps_flats';
export const once = (html, part, now) => { const n = html.split(part).length - 1; if (n !== 1) throw new Error(`wheel-with-exercise: ${n} times ${JSON.stringify(part.slice(0, 80))}`); return html.replace(part, () => now); };
export const between = (html, a, b, what) => { const i = html.indexOf(a), j = html.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`wheel-with-exercise: no ${what}`); return html.slice(i + a.length, j); };
export const block = (html, name) => { const m = new RegExp(`  // ==== ${name} BEGIN[^\\n]*\\n[^]*?  // ==== ${name} END[^\\n]*\\n`).exec(html); if (!m) throw new Error(`wheel-with-exercise: no block ${name}`); return m[0]; };
/** A rule for the exercise alone: every selector of it behind `:where(.counting)`; `html` and `body` keep their own weight. */
export const only = (line, on) => {
  if (/^\s*\/\*.*\*\/\s*$/.test(line)) return null;
  const media = /^(\s*@media [^{]*\{ )(.*)( \}.*)$/.exec(line); if (media) return media[1] + only(media[2], on) + media[3];
  const m = /^(\s*)([^{]+?)( \{.*)$/.exec(line); if (!m) throw new Error(`wheel-with-exercise: not a rule in one line: ${line.slice(0, 80)}`);
  return m[1] + m[2].split(', ').map((s) => s === 'html' ? `html:where(${on})` : `:where(${on}) ${s}`).join(', ') + m[3].replace(/\s*\/\*.*?\*\/\s*$/, '');
};
/** 1343: the exercises' own pages let what is behind the frame show (ring.css), for a caption inside the page (1129); since 1132 the caption is outside the frame, so as settings they keep the wheel's own background. */
const CLEAR = '  html, body { background: transparent; }';
export const css = (h) => between(h, '<style>\n', '</style>', 'style').split('\n').slice(0, -1).filter((l) => l !== CLEAR);
const RED_FOCUS = '  .seg:focus path { stroke: var(--accent); stroke-width: 3; }\n', LINE = '-'.repeat(20);
/** `page`: the wheel with its menu of use cases; `ex`: the exercise's own page. */
export function withExercise(page, ex) {
  const here = new Set(css(page)), rules = css(ex).filter((l) => !here.has(l)).map((l) => only(l, '.counting')).filter((l) => l !== null);
  const dark = ex.split('\n').filter((l) => l.endsWith('/*ring*/')); if (dark.length !== 4) throw new Error(`wheel-with-exercise: ${dark.length} dark rules of the exercise's own, not 4`);
  const markup = between(ex, '<div class="wrap">\n', '</div>\n<script>', 'markup'), view = block(ex, 'circle ring page'), glue = between(ex, view, '\n})();\n</script>', 'page code').replace(/^ {2}\/\/ .*\n/gm, '');
  let h = once(page, RED_FOCUS, `  :where(html:not(.counting)) .seg:focus path { stroke: var(--accent); stroke-width: 3; }          /* 1333: not in the exercise, where red marks the asked key alone */\n`);
  h = once(h, '</style>\n</head>', `  /* 1333: #${EXERCISE}, the exercise "add the sharps and flats": its own rules, and only there */\n${rules.join('\n')}\n</style>\n</head>`);
  const lastDark = h.lastIndexOf('\n}\n</style>'); if (lastDark < 0) throw new Error('wheel-with-exercise: no dark block'); h = `${h.slice(0, lastDark)}\n${dark.map((l) => only(l, '.counting')).join('\n')}${h.slice(lastDark)}`;
  // the words of the setting, and the exercise's markup in the place of the wheel's, before the shared drawing code looks for its elements
  const view0 = block(h, 'scale view'); h = once(h, view0, `  // 1333: circle_of_fifths.html#${EXERCISE} is the exercise "add the sharps and flats" (wheel-with-exercise.mjs)
  var ASKS = /[#&]exercise(?:=([^&]*))?(?=&|$)/.exec(HASH), COUNTS = !!ASKS && ASKS[1] === "sharps_flats"; if (ASKS && !COUNTS) { document.querySelector(".wrap").textContent = "This wheel has one exercise to ask for: ${EXERCISE}."; return; }
  if (COUNTS) { document.documentElement.className = "counting"; document.querySelector(".wrap").innerHTML = ${JSON.stringify(`\n${markup}`).replace(/<\//g, '<\\/')}; } else if (document.documentElement.className) document.documentElement.className = "";
${view0}`);
  const part = `  // ---- 1333: the exercise "add the sharps and flats", all of it; it gives back its own render(), which a change of the frame's width calls ${LINE}
  function countSharpsAndFlats() {
    var state = null;
${[block(ex, 'circle ring core'), block(ex, 'circle ring pick'), block(ex, 'signature counts core'), view].join('')}${glue}
    return render;
  }
  if (COUNTS) { render = countSharpsAndFlats(); menu(); return; }
`;
  const first = '  var seatNames = wheelSeatNames($("wheel"));'; if (h.split(first).length !== 2) throw new Error('wheel-with-exercise: the wheel\'s first line'); h = h.replace(first, () => part + first);
  h = once(h, '\n  if (MENU) {\n', '\n  menu();\n  function menu() {\n    if (!MENU) return;\n');
  return h;
}
