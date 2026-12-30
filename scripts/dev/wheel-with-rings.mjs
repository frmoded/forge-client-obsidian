// 2026-12-30-1336 - the circle of fifths page (circle_of_fifths.html) is also the three exercises that build a ring: `#exercise=inner_ring`, `#exercise=middle_ring`, `#exercise=outer_ring`. The values are the widgets' names; the pages they come from are named otherwise:
// circle_exercise_inner_ring.html (inner), circle_exercise_outer_ring.html (MIDDLE), circle_exercise_augmented_ring.html (OUTER). It goes on from 1333 (wheel-with-exercise.mjs) in the same way: the exercise's own parts are taken from its page as the generator builds it, its rules stand behind
// `:where(...)`, which adds no weight, and without the setting nothing of it runs. The three blocks the four exercises share move out of 1333's function, so they are in the page once. Inverse: src/test-support/undo-1336.ts. Tests: src/wheel-rings-1336.test.ts.
import { between, block, css, once, only } from './wheel-with-exercise.mjs';
/** The settings, in the order of the menu and of the refusal: the value, the page it comes from, its menu line, its own blocks. */
export const RINGS = [
  { set: 'inner_ring', ask: 'inner-ring', menu: 'Exercise: build the inner ring', fn: 'buildInnerRing', own: ['inner ring core'] },
  { set: 'middle_ring', ask: 'outer-ring', menu: 'Exercise: build the middle ring', fn: 'buildMiddleRing', own: ['outer ring core', 'outer ring strip'] },
  { set: 'outer_ring', ask: 'augmented-ring', menu: 'Exercise: build the outer ring', fn: 'buildOuterRing', own: ['augmented ring core', 'augmented ring strip'] },
];
export const RING_USES = RINGS.map((r) => [`exercise=${r.set}`, r.menu]);
const SHARED = ['circle ring core', 'circle ring pick', 'circle ring page'], LINE = '-'.repeat(20);
/** `page`: the wheel with 1333's exercise; `pages`: the three exercises' own pages, in the order of RINGS. */
export function withRings(page, pages) {
  const [a, b, c] = pages.map(css), here = new Set([...css(page), ...css(page).map((l) => l.replace(/^(\s*(?:@media [^{]*\{ )?):where\(\.counting\) /, '$1'))]), counting = new Set(css(page));
  const known = (l) => here.has(l) || counting.has(only(l, '.counting')), all = a.filter((l) => !known(l) && b.includes(l) && c.includes(l)), mine = (rules) => rules.filter((l) => !known(l) && !all.includes(l));
  const scoped = (rules, on) => rules.map((l) => only(l, on)).filter((l) => l !== null);
  const rules = ['  :where(.building) .seg.found { cursor: default; }', ...RINGS.flatMap((r, i) => scoped(mine([a, b, c][i]), `.${r.set}`)), ...scoped(all, '.building')];
  const strip = pages.map((h) => h.split('\n').filter((l) => l.endsWith('/*strip*/'))); if (strip.some((x) => x.length !== 1 || x[0] !== strip[0][0])) throw new Error('wheel-with-rings: not one dark rule of the note strip');
  let h = once(page, '</style>\n</head>', `  /* 1336: the three exercises that build a ring (the page is .counting too, for the rules all four exercises share) */\n${rules.join('\n')}\n</style>\n</head>`);
  const lastDark = h.lastIndexOf('\n}\n</style>'); h = `${h.slice(0, lastDark)}\n${only(strip[0][0], '.building')}${h.slice(lastDark)}`;
  // the words of the setting; the shared drawing code asks for a staff, which these pages do not have: it gets one that is taken out again before the exercise draws
  const old = /, COUNTS = !!ASKS && ASKS\[1\] === "sharps_flats"; if \(ASKS && !COUNTS\) \{ [^\n]*? return; \}\n/.exec(h); if (!old) throw new Error('wheel-with-rings: no line of the setting');
  const html = RINGS.map((r, i) => `${r.set}: ${JSON.stringify(`\n${between(pages[i], '<div class="wrap">\n', '</div>\n<script>', 'markup')}`).replace(/<\//g, '<\\/')}`).join(',\n    ');
  h = once(h, old[0], `, COUNTS = !!ASKS && ASKS[1] === "sharps_flats", BUILD = "";
  var RING_HTML = {
    ${html} };
  if (ASKS && Object.prototype.hasOwnProperty.call(RING_HTML, ASKS[1])) BUILD = ASKS[1]; if (ASKS && !COUNTS && !BUILD) { document.querySelector(".wrap").textContent = "This wheel has these exercises to ask for: sharps_flats, ${RINGS.map((r) => r.set).join(', ')}."; return; }
`);
  const view = block(h, 'scale view'); h = once(h, view, `  if (BUILD) { document.documentElement.className = "counting building " + BUILD; document.querySelector(".wrap").innerHTML = RING_HTML[BUILD] + '<svg id="staff" style="display:none"></svg>'; }          // 1336\n${view}`);
  const shared = SHARED.map((n) => block(h, n)); for (const s of shared) h = once(h, s, '');
  const head = '  // ---- 1333: the exercise "add the sharps and flats"'; if (h.split(head).length !== 2) throw new Error('wheel-with-rings: no exercise of 1333');
  h = h.replace(head, () => `  // ---- 1336: what the four exercises share ${LINE}\n${shared.join('')}${head}`);
  const code = (r, i) => `  function ${r.fn}() {\n    var state = null;\n${r.own.map((n) => block(pages[i], n)).join('')}${between(pages[i], block(pages[i], 'circle strip view'), '\n})();\n</script>', 'page code').replace(/^ {2}\/\/ .*\n/gm, '')}\n    return render;\n  }\n`;
  const run = '  if (COUNTS) { render = countSharpsAndFlats(); menu(); return; }\n';
  return once(h, run, `${run}  // ---- 1336: the three exercises that build a ring, each whole in its own function ${LINE}
  var rng = function () { return (window.__earRandom || Math.random)(); };                                   // an injected random source for tests
${block(pages[0], 'circle strip core')}${block(pages[0], 'circle strip view')}${RINGS.map(code).join('')}  if (BUILD) { staff.remove(); render = { ${RINGS.map((r) => `${r.set}: ${r.fn}`).join(', ')} }[BUILD](); menu(); return; }
`);
}
