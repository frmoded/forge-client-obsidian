// 2026-12-10-1137 (Part A) - the RANDOM button of the "Play and reorder a progression" gadget (chord_progressions/resources/html/progression_play_and_reorder.html) in REAL Chrome (CDP, real mouse clicks), the page in a sandboxed iframe as the plugin shows it.
// BEFORE = the gadget as it was (--before <vault root with the old file>, from git: `git show 65a862d:<path>`), AFTER = the new one (--vault, default ~/projects/music-theory). At 328 / 360 / 400 / 500 / 640 / 700 / 800 px, light and dark:
//  - the Random button sits in the control row (the row of Play, Stop, minus, plus): at the width it wraps or not (rows before and after), the page's height before and after (the plugin sizes the frame to the content; the note's declared 505 is
//    only the first paint), nothing scrolls sideways, no title and no aria-label, the word is "Random", it looks like its neighbours (font, size, colours) and its words have contrast >= 4.5;
//  - 40 REAL presses: the number of steps stays, every step one of the seven chords, no equal neighbours, every mark drawn in the ring and sector the page says, the readout names the chords the marks show, the select says a preset or "Your own" (1142 C.1; before 1142 "Your own (dragged)"),
//    the key is untouched, the page's height after each press (the set of heights), a worst case of 8 steps; silent (no oscillator started by any press); a press while a chord sounds stops it (Stop off, no mark lit, nothing more started).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-progression-random-1137.mjs --before <dir> [--vault ~/projects/music-theory] [--out <dir>] [--widths 328,700]        exit 0 = every verdict true
// A heavy run (cdp.mjs takes the heavy lock and the memory guard): one at a time. Shots: <out>/random-<width>-<theme>.png.
import { resolveBefore } from './before-vault.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
const probeErrors = [];
countVerdicts(() => verdict); // 1142 A.2: the verdict count is printed on every exit, a crash included

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
const AFTER = expand(arg('--vault', '~/projects/music-theory')), BEFORE_ARG = arg('--before', '');
const OUT = expand(arg('--out', '~/.forge-mem-evidence/measure/progression-random-1137')), WIDTHS = arg('--widths', '328,360,400,500,640,700,800').split(',').map(Number);
// 2026-12-13-1147 A.3: --before is a directory OR a commit of the vault (the commit before the drain under test): scripts/dev/before-vault.mjs
let BEFORE; try { BEFORE = resolveBefore(BEFORE_ARG, { vault: AFTER }); } catch (e) { console.error(e.message); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const FILE = 'chord_progressions/resources/html/progression_play_and_reorder.html';
const SEVEN = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
const INSTRUMENT = `<script>(function () {
  var A = window.AudioContext;
  window.AudioContext = class extends A { createOscillator() { var o = super.createOscillator(), s = o.start.bind(o); o.start = function (t) { parent.postMessage({ hz: o.frequency.value, t: t }, '*'); return s(t); }; return o; } }
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(root, width) {
  const served = fs.readFileSync(path.join(root, FILE), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:900px;border:0;display:block"></iframe>
<script>
  window.__hz = []; window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.hz !== undefined) window.__hz.push(+d.hz.toFixed(2)); if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 20); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: root, width: width + 20, height: 1100, pageHtml: host });
  await sleep(700);
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors);
  const setScheme = async (scheme) => { await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150); };
  const press = async (sel) => { const c = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); if (!c) return false; await page.click(c.x, c.y); await sleep(120); return true; };
  return { page, probe, setScheme, press, height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'), hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'),
    errs: () => page.ev('window.__err.slice()'), hz: () => page.ev('window.__hz.slice()'), clearHz: () => page.ev('window.__hz.length = 0') };
}
/** The control row and the state, as numbers (the iframe sits at 0,0). */
const LOOK = `(function () {
  function rgb(s) { var m = /rgba?\\(([^)]+)\\)/.exec(s); if (!m) return null; var p = m[1].split(/[ ,\\/]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  function lum(c) { function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function bgOf(e) { for (var n = e; n && n.nodeType === 1; n = n.parentNode) { var c = rgb(getComputedStyle(n).backgroundColor); if (c && c.a > 0.99) return c; } return rgb(getComputedStyle(document.body).backgroundColor); }
  var wheel = document.getElementById('wheel'), wr = wheel.getBoundingClientRect(), k = wr.width / 300, out = { marks: [], chords: document.getElementById('chords').textContent, key: document.getElementById('key').value };
  var sel = document.getElementById('prog'); out.prog = sel.value; out.progText = sel.options[sel.selectedIndex].textContent;
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) {
    var c = g.querySelector('.dot'), b = c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, dx = cx - (wr.left + wr.width / 2), dy = cy - (wr.top + wr.height / 2), r = Math.sqrt(dx * dx + dy * dy) / k, ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
    out.marks.push({ step: +g.getAttribute('data-step'), numeral: g.getAttribute('data-numeral'), root: g.getAttribute('data-root'), ring: g.getAttribute('data-ring'), hollow: g.getAttribute('data-hollow') === 'true', says: g.getAttribute('data-ring') + g.getAttribute('data-sector'), drawn: (r > 100 ? 'major' : 'minor') + (Math.round(ang / 30) % 12), inside: r + 7.5 <= 144.5, cls: g.getAttribute('class') });
  });
  var ids = ['play', 'stop', 'less', 'more', 'random'], rects = {};
  ids.forEach(function (id) { var e = document.getElementById(id); if (e) { var b = e.getBoundingClientRect(); rects[id] = { left: b.left, top: b.top, right: b.right, bottom: b.bottom, w: b.width, h: b.height }; } });
  out.rects = rects; out.rowTops = Object.keys(rects).map(function (i) { return Math.round(rects[i].top); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
  var rb = document.getElementById('random'); out.hasRandom = !!rb;
  if (rb) { var cs = getComputedStyle(rb), pl = getComputedStyle(document.getElementById('play')), bg = bgOf(rb); out.random = { text: rb.textContent, title: rb.getAttribute('title'), aria: rb.getAttribute('aria-label'), labelledby: rb.getAttribute('aria-labelledby'), type: rb.getAttribute('type'), inRow: rb.closest('.fields') === document.getElementById('play').closest('.fields'),
    like: ['fontSize', 'fontFamily', 'fontWeight', 'color', 'backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderRadius', 'paddingTop', 'paddingLeft', 'lineHeight'].filter(function (p) { return cs[p] !== pl[p]; }), ratio: Math.round(ratio(rgb(cs.color), bg) * 100) / 100, h: rb.getBoundingClientRect().height, playH: document.getElementById('play').getBoundingClientRect().height }; }
  out.stopDisabled = document.getElementById('stop').disabled; out.lit = document.querySelectorAll('#marks .mark.now').length; out.height = Math.ceil(document.body.getBoundingClientRect().height); out.res = performance.getEntriesByType('resource').length;
  return out; })()`;
const titleOf = (m) => m.root + (m.ring === 'minor' ? 'm' : '') + (m.hollow ? '°' : '');
const verdict = {}, numbers = { widths: {} };
for (const width of WIDTHS) {
  const before = await mount(BEFORE, width), after = await mount(AFTER, width), tag = `w${width}`;
  verdict[`${tag}_loadsWithoutErrors`] = (await before.errs()).length === 0 && (await after.errs()).length === 0;
  for (const scheme of ['light', 'dark']) {
    await before.setScheme(scheme); await after.setScheme(scheme); const T = `${tag}_${scheme}`;
    const b0 = await before.probe(LOOK), a0 = await after.probe(LOOK);
    verdict[`${T}_theOldGadgetHasNoRandomButton`] = b0.hasRandom === false;
    verdict[`${T}_oneRandomButtonNamedByItsWord`] = a0.hasRandom === true && a0.random.text === 'Random' && a0.random.title === null && a0.random.aria === null && a0.random.labelledby === null && a0.random.type === 'button';
    verdict[`${T}_inTheControlRowOfPlayAndTheStepButtons`] = a0.random.inRow === true && (await after.probe(`document.querySelectorAll('#random').length`)) === 1;
    verdict[`${T}_looksLikeItsNeighbours_sameFontSizeColoursAndHeight`] = a0.random.like.length === 0 && Math.abs(a0.random.h - a0.random.playH) < 0.6; numbers[`${T}_lookDiff`] = a0.random.like;
    verdict[`${T}_itsWordHasContrast_4_5`] = a0.random.ratio >= 4.5; numbers[`${T}_contrast`] = a0.random.ratio;
    verdict[`${T}_nothingScrollsSideways`] = (await before.hOverflow()) <= 0 && (await after.hOverflow()) <= 0;
    // where the row wraps: the distinct tops of the row's controls, before (no Random) and after
    numbers.widths[`${T}`] = { rowsBefore: b0.rowTops.length, rowsAfter: a0.rowTops.length, heightBefore: b0.height, heightAfter: a0.height, deltaPx: a0.height - b0.height, randomLeft: Math.round(a0.rects.random.left), randomTop: Math.round(a0.rects.random.top), randomRight: Math.round(a0.rects.random.right), frame: width };
    verdict[`${T}_theRandomButtonIsInsideTheFrame`] = a0.rects.random.right <= width + 0.5 && a0.rects.random.left >= -0.5;
    if (scheme === 'light' && [328, 700].includes(width)) await after.page.shot(path.join(OUT, `random-${width}-${scheme}.png`));
    // 40 REAL presses
    await after.clearHz(); const heights = new Set(), seen = new Set(), starts = new Set(); let ok = { steps: true, seven: true, neigh: true, seats: true, readout: true, select: true, key: true, inside: true, differs: false }, prev = a0.marks.map((m) => m.numeral).join(' ');
    for (let i = 0; i < 40; i++) {
      await after.press('#random'); const L = await after.probe(LOOK), ns = L.marks.map((m) => m.numeral); heights.add(L.height);
      if (ns.length !== 4) ok.steps = false; if (ns.some((n) => !SEVEN.includes(n))) ok.seven = false; for (let j = 1; j < ns.length; j++) if (ns[j] === ns[j - 1]) ok.neigh = false;
      if (L.marks.some((m) => m.says !== m.drawn)) ok.seats = false; if (L.marks.some((m) => !m.inside)) ok.inside = false;
      if (L.chords !== L.marks.map(titleOf).join(', ') + '.') ok.readout = false;
      const text = ns.join(' '), presetIds = { 'I V vi IV': 'I-V-vi-IV', 'vi IV I V': 'vi-IV-I-V', 'I vi IV V': 'I-vi-IV-V' }; if (L.prog !== (presetIds[text] ?? 'own') || (!presetIds[text] && L.progText !== 'Your own')) ok.select = false;   // 1142 C.1 (deliberate)
      if (L.key !== '0') ok.key = false; if (text !== prev) ok.differs = true; prev = text; ns.forEach((n) => seen.add(n)); starts.add(ns[0]);
    }
    verdict[`${T}_40presses_stepsStayFour`] = ok.steps; verdict[`${T}_40presses_everyStepIsOneOfTheSeven`] = ok.seven && seen.size >= 6; verdict[`${T}_40presses_noEqualNeighbours`] = ok.neigh;
    verdict[`${T}_40presses_everyMarkIsDrawnWhereThePageSaysAndInsideTheWheel`] = ok.seats && ok.inside; verdict[`${T}_40presses_theReadoutNamesTheChordsOfTheMarks`] = ok.readout;
    verdict[`${T}_40presses_theSelectIsAPresetOrYourOwnDragged`] = ok.select; verdict[`${T}_40presses_theKeyIsUntouched`] = ok.key; verdict[`${T}_40presses_theProgressionChanges`] = ok.differs;
    verdict[`${T}_40presses_silent_noOscillatorWasStarted`] = (await after.hz()).length === 0; numbers[`${T}_heightsAcrossPresses`] = [...heights].sort((x, y) => x - y); numbers[`${T}_distinctChordsSeen`] = [...seen].length; numbers[`${T}_distinctStarts`] = [...starts].length;
    // the key follows: G major, then press: the marks and the readout are G's
    await after.probe(`(function () { var k = document.getElementById('key'); k.value = '1'; k.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`); await after.press('#random'); const G = await after.probe(LOOK);
    verdict[`${T}_inGMajorTheMarksAndTheReadoutAreG`] = G.key === '1' && G.marks.every((m) => m.says === m.drawn) && G.chords === G.marks.map(titleOf).join(', ') + '.' && G.marks.length === 4;
    await after.probe(`(function () { var k = document.getElementById('key'); k.value = '0'; k.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
    // 8 steps (the worst case for the readout line), then Random keeps 8
    for (let i = 0; i < 4; i++) await after.press('#more'); await after.press('#random'); const E = await after.probe(LOOK);
    verdict[`${T}_eightStepsStayEight_andNoEqualNeighbours`] = E.marks.length === 8 && E.marks.every((m, i) => i === 0 || m.numeral !== E.marks[i - 1].numeral) && E.chords === E.marks.map(titleOf).join(', ') + '.' && E.marks.every((m) => m.says === m.drawn);
    numbers.widths[T].heightEightSteps = E.height; numbers.widths[T].heightEightStepsBefore = (await (async () => { for (let i = 0; i < 4; i++) await before.press('#more'); const x = (await before.probe(LOOK)).height; for (let i = 0; i < 4; i++) await before.press('#less'); return x; })());
    for (let i = 0; i < 4; i++) await after.press('#less'); const one = (async () => { for (let i = 0; i < 3; i++) await after.press('#less'); await after.press('#random'); return after.probe(LOOK); })(); const O = await one;
    verdict[`${T}_oneStepStaysOne`] = O.marks.length === 1 && SEVEN.includes(O.marks[0].numeral); for (let i = 0; i < 3; i++) await after.press('#more');
    // a press while a chord sounds stops it
    await after.clearHz(); await after.press('#play'); await sleep(350); const sounding = await after.hz(), mid = await after.probe(LOOK); await after.press('#random'); await sleep(400); const stopped = await after.probe(LOOK), later = await after.hz();
    verdict[`${T}_aPressWhileItSoundsStopsIt`] = sounding.length >= 3 && mid.stopDisabled === false && stopped.stopDisabled === true && stopped.lit === 0 && later.length === sounding.length && mid.marks.some((m) => / now/.test(m.cls));
    verdict[`${T}_noNetwork`] = (await after.probe(LOOK)).res === 0; verdict[`${T}_noPageErrors`] = (await after.errs()).length === 0;
  }
  before.page.close(); after.page.close();
}
finishMeasure({ tag: 'progression-random-1137', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers)); console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`); process.exit(ok ? 0 : 1);
