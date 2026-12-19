// 2026-12-17-1185 in REAL Chrome (CDP), the five progression wheel gadgets in a sandboxed iframe as the plugin shows them, at 360 and 700 px, in light and in dark:
// how much of a KEY NAME or of a sharps / flats COUNT does a move ARROW cross? (CCQA on d2a4bc43, 2e: on the free wheel with C Am F G the 1 to 2 arrow was a vertical 1.8 px line through the middle of the `C` and of the `0` count under it (read as an O with a slash), and the
// 2 to 3 arrowhead landed on the top bar of the `F` (read as a P).) Every arrow is read as drawn: its stroke is a thick line (the polyline of points along the element, `getPointAtLength`, with the element's stroke width) and its head a triangle; every text.name line (each tspan of a two-line
// name) and every text.count is its INK box (the glyphs' own extent from the canvas metrics of the same font, at the baseline Chrome drew the line on); the share of the box under any arrow is taken by a 32 x 32 grid of points. `head` is the share under the arrowhead alone.
// States: as in measure-progression-arrows-1185.mjs (the four key pages: every key x every preset, then the plus button up to 8 marks; the free page: every seat with 1 to 8 stacked chords, runs of 1 to 8 neighbours on each ring, one chord per seat of a ring, mixed F sharps). As there, the verdicts read the
// states where no seat holds more than two marks (a seat with three or more grows a grid over its own name and count since 1142, and an arrow that starts or ends in that grid starts or ends on a name); the states with a stack of 3 to 8 are numbers.
//   verdict `<file><width>_<theme>_noCountCrossed` (0), `..._noNameCrossedByMoreThan16Percent`, `..._noArrowheadOnAName` (the head alone covers 0 % of every name and count), `<file><width>_noErrors`; numbers: the worst share, which text, which state.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-progression-arrows-1185.mjs [--vault ~/projects/music-theory] [--out <dir>] [--widths 360,700] [--only <file fragment>]        exit 0 = every verdict true
// A heavy run (cdp.mjs takes the heavy lock): one at a time.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
const probeErrors = [];

const verdict = countVerdicts({}), numbers = {};
const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
const VAULT = expand(arg('--vault', '~/projects/music-theory')), OUT = expand(arg('--out', '~/.forge-mem-evidence/measure/progression-arrows-1185')), WIDTHS = arg('--widths', '360,700').split(',').map(Number), only = arg('--only', '');
const LIMIT = 0.16;
fs.mkdirSync(OUT, { recursive: true });
const DIR = 'chord_progressions/resources/html/';
const KEY_FILES = ['progression_on_the_wheel', 'progression_jobs_on_the_wheel', 'progression_play_and_reorder', 'progression_cadences_on_the_wheel'], FREE = 'progression_free_on_the_wheel';
const FILES = [...KEY_FILES, FREE].filter((f) => !only || only.split(',').some((o) => f.includes(o)));
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(name, width) {
  const served = fs.readFileSync(path.join(VAULT, DIR + name + '.html'), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1000px;border:0;display:block"></iframe>
<script>
  window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 10); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 1100, pageHtml: host });
  await sleep(700);
  return { page, probe: trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors), errs: () => page.ev('window.__err.slice()') };
}
/** The reading: the worst share of any name line, and of any count, under any arrow (and under any arrowhead), right now. Returns { name: {share, text}, head: {share, text}, count: {share, text}, moves, marks, maxStack }. */
const READ = `function () {
  var wheel = document.getElementById('wheel'), wr = wheel.getBoundingClientRect(), k = wr.width / 300, cv = document.createElement('canvas').getContext('2d'), strokes = [], heads = [];
  function toScreen(el, x, y) { var pt = wheel.createSVGPoint(); pt.x = x; pt.y = y; var c = pt.matrixTransform(el.getScreenCTM()); return [c.x, c.y]; }
  Array.prototype.forEach.call(document.querySelectorAll('#arrows .move'), function (g) {
    var s = g.querySelector('.arrow'), L = s.getTotalLength(), n = Math.max(8, Math.ceil(L / 1.2)), pts = [], i, p, hd = g.querySelector('.arrowhead'), pp = hd.points, poly = [], hw = (parseFloat(getComputedStyle(s).strokeWidth) || 1.8) * k / 2, segs = [];
    for (i = 0; i <= n; i++) { p = s.getPointAtLength(L * i / n); pts.push(toScreen(s, p.x, p.y)); }
    for (i = 0; i < pts.length - 1; i++) segs.push({ a: pts[i], b: pts[i + 1], hw: hw });
    for (i = 0; i < pp.numberOfItems; i++) poly.push(toScreen(hd, pp.getItem(i).x, pp.getItem(i).y));
    strokes.push.apply(strokes, segs); heads.push(poly);
  });
  function segDist2(px, py, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0, qx, qy; t = Math.max(0, Math.min(1, t)); qx = a[0] + t * dx - px; qy = a[1] + t * dy - py; return qx * qx + qy * qy; }
  function inPoly(px, py, poly) { var i, j, c = false; for (i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > py) !== (poly[j][1] > py) && px < (poly[j][0] - poly[i][0]) * (py - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; }
  /** the share of rect under the strokes and heads (all) or under the heads alone */
  function share(rect, headOnly) {
    var n = 32, hit = 0, i, j, q, px, py, near = [], nearH = [], m = 8, hit1;
    if (!headOnly) strokes.forEach(function (sg) { var x0 = Math.min(sg.a[0], sg.b[0]) - sg.hw - m, x1 = Math.max(sg.a[0], sg.b[0]) + sg.hw + m, y0 = Math.min(sg.a[1], sg.b[1]) - sg.hw - m, y1 = Math.max(sg.a[1], sg.b[1]) + sg.hw + m; if (x1 >= rect.left && x0 <= rect.left + rect.width && y1 >= rect.top && y0 <= rect.top + rect.height) near.push(sg); });
    heads.forEach(function (po) { var xs = po.map(function (p) { return p[0]; }), ys = po.map(function (p) { return p[1]; }); if (Math.max.apply(null, xs) + m >= rect.left && Math.min.apply(null, xs) - m <= rect.left + rect.width && Math.max.apply(null, ys) + m >= rect.top && Math.min.apply(null, ys) - m <= rect.top + rect.height) nearH.push(po); });
    if (!near.length && !nearH.length) return 0;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      px = rect.left + (i + 0.5) / n * rect.width; py = rect.top + (j + 0.5) / n * rect.height; hit1 = false;
      for (q = 0; q < nearH.length && !hit1; q++) if (inPoly(px, py, nearH[q])) hit1 = true;
      for (q = 0; q < near.length && !hit1; q++) if (segDist2(px, py, near[q].a, near[q].b) <= near[q].hw * near[q].hw) hit1 = true;
      if (hit1) hit++;
    }
    return hit / (n * n);
  }
  function ink(e) {
    var cs = getComputedStyle(e), m, p, pt = wheel.createSVGPoint(), c;
    cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; m = cv.measureText(e.textContent);
    p = e.getStartPositionOfChar(0); pt.x = p.x; pt.y = p.y; c = pt.matrixTransform(e.getScreenCTM());
    return { left: c.x - m.actualBoundingBoxLeft * k, top: c.y - m.actualBoundingBoxAscent * k, width: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * k, height: (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * k };
  }
  var out = { name: { share: 0, text: '' }, head: { share: 0, text: '' }, count: { share: 0, text: '' }, moves: heads.length, marks: document.querySelectorAll('#marks .mark').length, maxStack: 0 }, lines = [], stack = {};
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) { var s = g.getAttribute('data-ring') + g.getAttribute('data-sector'); stack[s] = (stack[s] || 0) + 1; if (stack[s] > out.maxStack) out.maxStack = stack[s]; });
  if (!heads.length) return out;
  Array.prototype.forEach.call(document.querySelectorAll('#wheel .seg text.name'), function (t) { var ts = t.querySelectorAll('tspan'); if (ts.length) Array.prototype.forEach.call(ts, function (s) { if (s.textContent) lines.push(s); }); else lines.push(t); });
  lines.forEach(function (e) { var r = ink(e), s = share(r, false), h = share(r, true); if (s > out.name.share) out.name = { share: s, text: e.textContent }; if (h > out.head.share) out.head = { share: h, text: e.textContent }; });
  Array.prototype.forEach.call(document.querySelectorAll('#wheel .seg text.count'), function (e) { var r = ink(e), s = share(r, false), h = share(r, true); if (s > out.count.share) out.count = { share: s, text: e.textContent }; if (h > out.head.share) out.head = { share: h, text: e.textContent }; });
  return out;
}`;
/** The sweep, in the page: fills \`worst\` (the worst name share and where) and counts the states read. */
const SWEEP_KEYS = `(function () {
  var READ = (${READ}), key = document.getElementById('key'), prog = document.getElementById('prog'), more = document.getElementById('more'), less = document.getElementById('less'), seen = 0, worst = { name: { share: 0 }, head: { share: 0 }, count: { share: 0 } };
  function fire(e, type) { e.dispatchEvent(new Event(type, { bubbles: true })); }
  var bySize = {};
  function look(tag) { var r = READ(), b = r.maxStack <= 2 ? worst : (worst.stacked3plus = worst.stacked3plus || { name: { share: 0 }, head: { share: 0 }, count: { share: 0 } }); seen++; ['name', 'head', 'count'].forEach(function (w) { if (r[w].share > b[w].share) b[w] = { share: r[w].share, text: r[w].text, at: tag, marks: r.marks, maxStack: r.maxStack }; var z = bySize[r.maxStack] = bySize[r.maxStack] || { name: 0, head: 0, count: 0 }; if (r[w].share > z[w]) z[w] = r[w].share; }); }
  var presets = Array.prototype.map.call(prog.options, function (o) { return o.value; }).filter(function (v) { return v !== 'own'; }), k, p, i;
  for (k = 0; k < 12; k++) for (p = 0; p < presets.length; p++) {
    key.value = String(k); fire(key, 'change'); prog.value = presets[p]; fire(prog, 'change');
    look('key ' + k + ', ' + presets[p] + ', as set');
    for (i = 0; i < 10 && document.querySelectorAll('#marks .mark').length < 8; i++) { more.click(); look('key ' + k + ', ' + presets[p] + ', ' + document.querySelectorAll('#marks .mark').length + ' marks'); }
  }
  return JSON.stringify({ seen: seen, worst: worst, worstShareByLargestStack: bySize });
})()`;
const SWEEP_FREE = `(function () {
  var READ = (${READ}), own = document.getElementById('own'), seen = 0, worst = { name: { share: 0 }, head: { share: 0 }, count: { share: 0 } };
  var MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F\\u266F', 'D\\u266D', 'A\\u266D', 'E\\u266D', 'B\\u266D', 'F'], MIN = ['Am', 'Em', 'Bm', 'F\\u266Fm', 'C\\u266Fm', 'G\\u266Fm', 'D\\u266Fm', 'B\\u266Dm', 'Fm', 'Cm', 'Gm', 'Dm'];
  MIN[6] = 'E\\u266Dm'; MIN[7] = 'B\\u266Dm';
  var bySize = {};
  function look(tag) { var r = READ(), b = r.maxStack <= 2 ? worst : (worst.stacked3plus = worst.stacked3plus || { name: { share: 0 }, head: { share: 0 }, count: { share: 0 } }); seen++; ['name', 'head', 'count'].forEach(function (w) { if (r[w].share > b[w].share) b[w] = { share: r[w].share, text: r[w].text, at: tag, marks: r.marks, maxStack: r.maxStack }; var z = bySize[r.maxStack] = bySize[r.maxStack] || { name: 0, head: 0, count: 0 }; if (r[w].share > z[w]) z[w] = r[w].share; }); }
  function typed(text, tag) { own.value = text; own.dispatchEvent(new Event('input', { bubbles: true })); look(tag); }
  var seats = MAJ.map(function (c, i) { return { c: c, tag: 'major seat ' + i }; }).concat(MIN.map(function (c, i) { return { c: c, tag: 'minor seat ' + i }; })), n, s;
  seats.push({ c: 'G\\u266D', tag: 'major seat 6 (G flat)' }, { c: 'D\\u266Fm', tag: 'minor seat 6 (D sharp)' });
  for (s = 0; s < seats.length; s++) for (n = 1; n <= 8; n++) typed(new Array(n + 1).join(seats[s].c + ' ').trim(), seats[s].tag + ' x ' + n + ' stacked');
  var rings = { major: MAJ, minor: MIN }, ringName, r0, m;
  for (ringName in rings) for (r0 = 0; r0 < 12; r0++) for (n = 1; n <= 8; n++) { var run = []; for (m = 0; m < n; m++) run.push(rings[ringName][(r0 + m) % 12]); typed(run.join(' '), 'run of ' + n + ' on the ' + ringName + ' ring from seat ' + r0); }
  typed('C Am F G', 'the free page as CCQA saw it: C Am F G'); typed('C G Am F', 'C G Am F'); typed('Dm G C', 'Dm G C'); typed('F C G C', 'F C G C'); typed('G C D G', 'G C D G');
  var all = MAJ.concat(MIN), a, b;
  for (a = 0; a < 24; a++) for (b = 0; b < 24; b++) if (a !== b) typed(all[a] + ' ' + all[b], 'the pair ' + all[a] + ' then ' + all[b]);      // every ordered pair of seats: the arrow geometry is one function of two marks, so this is every arrow a page can draw between two seats
  typed(MAJ.join(' '), 'one chord on each of the 12 major seats'); typed(MIN.join(' '), 'one chord on each of the 12 minor seats');
  typed(MAJ.slice(5, 8).concat(MIN.slice(5, 8)).join(' '), 'F sharp, D flat, A flat, and minors 5 to 7 mixed'); typed('F\\u266F B C\\u266Fm G\\u266Fm F\\u266F', 'F sharp twice with others');
  return JSON.stringify({ seen: seen, worst: worst, worstShareByLargestStack: bySize });
})()`;
const media = (page, scheme) => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
for (const f of FILES) for (const width of WIDTHS) {
  const g = await mount(f, width), tag = `${f}${width}`;
  for (const scheme of ['light', 'dark']) {
    await media(g.page, scheme); await sleep(200);
    const got = JSON.parse(await g.probe(f === FREE ? SWEEP_FREE : SWEEP_KEYS));
    numbers[`${tag}_${scheme}`] = got;
    verdict[`${tag}_${scheme}_noNameCrossedByMoreThan16Percent`] = got.worst.name.share <= LIMIT;
    verdict[`${tag}_${scheme}_noCountCrossed`] = got.worst.count.share === 0;
    verdict[`${tag}_${scheme}_noArrowheadOnAName`] = got.worst.head.share === 0;
  }
  await media(g.page, 'light');
  verdict[`${tag}_noErrors`] = (await g.errs()).length === 0;
  g.page.close();
}
finishMeasure({ tag: 'progression-arrows-1185', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers));
console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true);
console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`);
process.exit(ok ? 0 : 1);
