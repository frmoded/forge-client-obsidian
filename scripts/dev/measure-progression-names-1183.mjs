// 2026-12-17-1183 in REAL Chrome (CDP), the five progression wheel gadgets in a sandboxed iframe as the plugin shows them, at 360 and 700 px, in light and in dark:
// how much of a KEY NAME does a numbered chord mark cover? (CCQA on d2a4bc43: a mark covered 56 % of the `G♭` line of `F♯/G♭` whenever a chord was rooted on F♯; every other name 16 % or less.)
// For every state the sweep below reaches, every line of every key name (a text.name, or each of its tspans for the two-line names) is a rectangle as Chrome lays it out (getBoundingClientRect), every mark is a disc (its dot's drawn
// radius plus half its stroke), and the share of the rectangle under any disc is taken by a 32 x 32 grid of points. TWO rectangles per line are read: the LINE BOX (getBoundingClientRect: the font's whole ascent and descent, so a mark that only touches the top
// of a capital already shares it: the top seat's C reads 17 to 18 % on it, before and after) and the INK box (the glyphs' own extent: the baseline Chrome drew the line on, the canvas metrics of the same font for the width, the ascent and the descent). The verdicts read the INK box;
// the line-box worst is a number, and so is the worst line box of every single-line name. The same is read for the sharps and flats counts (text.count): the 1175 rule is that no mark covers a count.
// States: the four key pages: every key (12), every preset, then one step added at a time up to 8 marks (the plus button adds a `I`, so the added marks pile on the tonic's seat); the free page: every seat of both rings (24, as the chord typed for it, and G flat and D sharp
// spelled the other way), with 1 to 8 chords STACKED on it, and with a RUN of 1 to 8 chords on that many neighbouring seats of the ring (so 1 to 8 marks and none on top of another), and one chord on every seat of a ring.
// The page's design since 1142 (`more than two make a small grid that grows from the seat toward the middle of its ring`): a seat holding THREE or more marks grows a grid over its own name and count. That is not what 1183 is about and cannot be 16 % clean, so the verdicts read the states where no seat
// holds more than two marks; the states with a stack of three or more are reported as NUMBERS (the worst share by stack size), not as verdicts.
//   verdict `<file><width>_<theme>_noNameCoveredByMoreThan16Percent` and `..._noCountCovered` (stacks of at most 2); numbers: the worst share, which name, in which state, and the stacks of 3 to 8.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-progression-names-1183.mjs [--vault ~/projects/music-theory] [--out <dir>] [--widths 360,700] [--only <file fragment>]        exit 0 = every verdict true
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
const VAULT = expand(arg('--vault', '~/projects/music-theory')), OUT = expand(arg('--out', '~/.forge-mem-evidence/measure/progression-names-1183')), WIDTHS = arg('--widths', '360,700').split(',').map(Number), only = arg('--only', '');
const LIMIT = 0.16, STROKE = arg('--stroke', '0') === '1';   // a mark's disc: its dot's own radius (default), or with half its stroke (--stroke 1: the whole drawn outline)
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
/** The reading: the worst share of any name line, and of any count, under any mark, right now. Returns { name: {share, text}, count: {share, text}, marks }. */
const READ = `function () {
  var wheel = document.getElementById('wheel'), wr = wheel.getBoundingClientRect(), k = wr.width / 300, discs = [];
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark .dot'), function (d) { var b = d.getBoundingClientRect(), sw = parseFloat(getComputedStyle(d).strokeWidth) || 1.5; discs.push({ x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 + (${STROKE} ? sw * k / 2 : 0) }); });
  function share(rect) { var n = 32, hit = 0, i, j, px, py, q; for (i = 0; i < n; i++) for (j = 0; j < n; j++) { px = rect.left + (i + 0.5) / n * rect.width; py = rect.top + (j + 0.5) / n * rect.height; for (q = 0; q < discs.length; q++) if ((px - discs[q].x) * (px - discs[q].x) + (py - discs[q].y) * (py - discs[q].y) <= discs[q].r * discs[q].r) { hit++; break; } } return hit / (n * n); }
  var cv = document.createElement('canvas').getContext('2d');
  function ink(e) {
    var cs = getComputedStyle(e), m, p, svg = wheel, pt = svg.createSVGPoint(), c, sx, sy, kk;
    cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; m = cv.measureText(e.textContent);
    p = e.getStartPositionOfChar(0); pt.x = p.x; pt.y = p.y; c = pt.matrixTransform(e.getScreenCTM()); sx = c.x; sy = c.y; kk = k;
    return { left: sx - m.actualBoundingBoxLeft * kk, top: sy - m.actualBoundingBoxAscent * kk, width: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * kk, height: (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * kk };
  }
  var out = { name: { share: 0, text: '' }, box: { share: 0, text: '' }, boxSingle: { share: 0, text: '' }, count: { share: 0, text: '' }, marks: discs.length, maxStack: 0 }, lines = [], stack = {};
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) { var s = g.getAttribute('data-ring') + g.getAttribute('data-sector'); stack[s] = (stack[s] || 0) + 1; if (stack[s] > out.maxStack) out.maxStack = stack[s]; });
  Array.prototype.forEach.call(document.querySelectorAll('#wheel .seg text.name'), function (t) { var ts = t.querySelectorAll('tspan'); if (ts.length) Array.prototype.forEach.call(ts, function (s) { if (s.textContent) lines.push({ e: s, single: false }); }); else lines.push({ e: t, single: true }); });
  lines.forEach(function (l) { var e = l.e, sb = share(e.getBoundingClientRect()), si = share(ink(e)); if (si > out.name.share) out.name = { share: si, text: e.textContent }; if (sb > out.box.share) out.box = { share: sb, text: e.textContent }; if (l.single && sb > out.boxSingle.share) out.boxSingle = { share: sb, text: e.textContent }; });
  Array.prototype.forEach.call(document.querySelectorAll('#wheel .seg text.count'), function (e) { var s = share(ink(e)); if (s > out.count.share) out.count = { share: s, text: e.textContent }; });
  return out;
}`;
/** The sweep, in the page: fills \`worst\` (the worst name share and where) and counts the states read. */
const SWEEP_KEYS = `(function () {
  var READ = (${READ}), key = document.getElementById('key'), prog = document.getElementById('prog'), more = document.getElementById('more'), less = document.getElementById('less'), seen = 0, worst = { name: { share: 0 }, box: { share: 0 }, boxSingle: { share: 0 }, count: { share: 0 } };
  function fire(e, type) { e.dispatchEvent(new Event(type, { bubbles: true })); }
  var bySize = {};
  function look(tag) { var r = READ(), b = r.maxStack <= 2 ? worst : (worst.stacked3plus = worst.stacked3plus || { name: { share: 0 }, box: { share: 0 }, boxSingle: { share: 0 }, count: { share: 0 } }); seen++; ['name', 'box', 'boxSingle', 'count'].forEach(function (w) { if (r[w].share > b[w].share) b[w] = { share: r[w].share, text: r[w].text, at: tag, marks: r.marks, maxStack: r.maxStack }; var z = bySize[r.maxStack] = bySize[r.maxStack] || { name: 0, box: 0, boxSingle: 0, count: 0 }; if (r[w].share > z[w]) z[w] = r[w].share; }); }
  var presets = Array.prototype.map.call(prog.options, function (o) { return o.value; }).filter(function (v) { return v !== 'own'; }), k, p, i;
  for (k = 0; k < 12; k++) for (p = 0; p < presets.length; p++) {
    key.value = String(k); fire(key, 'change'); prog.value = presets[p]; fire(prog, 'change');
    look('key ' + k + ', ' + presets[p] + ', as set');
    for (i = 0; i < 10 && document.querySelectorAll('#marks .mark').length < 8; i++) { more.click(); look('key ' + k + ', ' + presets[p] + ', ' + document.querySelectorAll('#marks .mark').length + ' marks'); }
  }
  return JSON.stringify({ seen: seen, worst: worst, worstShareByLargestStack: bySize });
})()`;
const SWEEP_FREE = `(function () {
  var READ = (${READ}), own = document.getElementById('own'), seen = 0, worst = { name: { share: 0 }, box: { share: 0 }, boxSingle: { share: 0 }, count: { share: 0 } };
  var MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F\\u266F', 'D\\u266D', 'A\\u266D', 'E\\u266D', 'B\\u266D', 'F'], MIN = ['Am', 'Em', 'Bm', 'F\\u266Fm', 'C\\u266Fm', 'G\\u266Fm', 'D\\u266Fm', 'B\\u266Dm', 'Fm', 'Cm', 'Gm', 'Dm'];
  MIN[6] = 'E\\u266Dm'; MIN[7] = 'B\\u266Dm';
  var bySize = {};
  function look(tag) { var r = READ(), b = r.maxStack <= 2 ? worst : (worst.stacked3plus = worst.stacked3plus || { name: { share: 0 }, box: { share: 0 }, boxSingle: { share: 0 }, count: { share: 0 } }); seen++; ['name', 'box', 'boxSingle', 'count'].forEach(function (w) { if (r[w].share > b[w].share) b[w] = { share: r[w].share, text: r[w].text, at: tag, marks: r.marks, maxStack: r.maxStack }; var z = bySize[r.maxStack] = bySize[r.maxStack] || { name: 0, box: 0, boxSingle: 0, count: 0 }; if (r[w].share > z[w]) z[w] = r[w].share; }); }
  function typed(text, tag) { own.value = text; own.dispatchEvent(new Event('input', { bubbles: true })); look(tag); }
  var seats = MAJ.map(function (c, i) { return { c: c, tag: 'major seat ' + i }; }).concat(MIN.map(function (c, i) { return { c: c, tag: 'minor seat ' + i }; })), n, s;
  seats.push({ c: 'G\\u266D', tag: 'major seat 6 (G flat)' }, { c: 'D\\u266Fm', tag: 'minor seat 6 (D sharp)' });
  for (s = 0; s < seats.length; s++) for (n = 1; n <= 8; n++) typed(new Array(n + 1).join(seats[s].c + ' ').trim(), seats[s].tag + ' x ' + n + ' stacked');
  var rings = { major: MAJ, minor: MIN }, ringName, r0, m;
  for (ringName in rings) for (r0 = 0; r0 < 12; r0++) for (n = 1; n <= 8; n++) { var run = []; for (m = 0; m < n; m++) run.push(rings[ringName][(r0 + m) % 12]); typed(run.join(' '), 'run of ' + n + ' on the ' + ringName + ' ring from seat ' + r0); }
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
    verdict[`${tag}_${scheme}_noNameCoveredByMoreThan16Percent`] = got.worst.name.share <= LIMIT;
    verdict[`${tag}_${scheme}_noCountCovered`] = got.worst.count.share === 0;
  }
  await media(g.page, 'light');
  verdict[`${tag}_noErrors`] = (await g.errs()).length === 0;
  g.page.close();
}
finishMeasure({ tag: 'progression-names-1183', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers));
console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true);
console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`);
process.exit(ok ? 0 : 1);
