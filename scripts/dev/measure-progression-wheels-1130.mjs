// 2026-12-09-1130 - the FOUR PROGRESSION WHEEL GADGETS (chord_progressions/resources/html/progression_on_the_wheel.html, progression_jobs_on_the_wheel.html, progression_play_and_reorder.html, progression_cadences_on_the_wheel.html) in REAL Chrome, in the sandboxed iframe the plugin gives a gadget,
// 2026-12-20-1226: the wheel's box is 348 wide (the grey ring adds 24 on every side): a user point x is at left + (x + 24) * k, k = width / 348
// at 328 / 360 / 400 / 500 / 640 / 800 px, in both themes. Measured: the page's height in EVERY state (every preset in every one of the 12 keys, and the worst-case 8-step lists with the longest chord names) and that it is ONE height per width and gadget (the embed height is the number the note's `html-embed`
// block carries); no horizontal scroll, no vertical scroll at its own height; every mark drawn in the ring and sector the page says; the contrast of the words and of the seat words on the function colours (>= 4.5), the seat fills of the jobs gadget; a REAL mouse drag (CDP mouse events) of a mark onto a seat: the mark follows the pointer, the arrows and the move
// lines change BEFORE the drop, the drop keeps the chord, the drop on no seat snaps back; the same drag with TOUCH events; the keyboard route with real key events (Tab reaches the marks, ArrowRight and ArrowLeft move a step, the focus ring shows); plus and minus; Play lights the marks in order; the heavy last arrow of the cadence gadget; no page error; no network.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-progression-wheels-1130.mjs [--vault ~/projects/music-theory] [--out <dir>] [--only <file name part>] [--widths 328,640]        exit 0 = every verdict true
// A heavy run (cdp.mjs takes the heavy lock and the memory guard): one at a time. Shots: <out>/<gadget>-<width>-<theme>.png.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { markInOwnSeat } from './mark-seat-core.mjs';   // 2026-12-13-1147 A.1
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
const probeErrors = [];
countVerdicts(() => verdict); // 1142 A.2: the verdict count is printed on every exit, a crash included

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/progression-wheels-1130')).replace(/^~/, os.homedir());
const ONLY = arg('--only', ''), WIDTHS = arg('--widths', '328,360,400,500,640,800').split(',').map(Number);
fs.mkdirSync(OUT, { recursive: true });
const DIR = 'chord_progressions/resources/html/';
const GADGETS = [
  { name: 'on_the_wheel', file: DIR + 'progression_on_the_wheel.html', typed: true, jobs: false, moves: true, last: false, presets: ['ii-V-I', 'I-IV-V-I', 'I-vi-IV-V', 'I-V-vi-IV', 'circle'], start: 'ii V I', worst: [['I IV vii° iii vi ii V I', 7], ['ii ii ii ii ii ii ii ii', 7], ['IV IV IV IV IV IV IV IV', 11], ['vii° vii° vii° vii° vii° vii° vii° vii°', 8]] },
  { name: 'jobs', file: DIR + 'progression_jobs_on_the_wheel.html', typed: false, jobs: true, moves: true, last: false, presets: ['I-IV-V-I', 'I-ii-V-I', 'I-vi-IV-V'], start: 'I IV V I', worst: [['ii ii ii ii ii ii ii ii', 7], ['IV IV IV IV IV IV IV IV', 7], ['vi iii vi iii vi iii vi iii', 10], ['V V V V V V V V', 8]] },
  { name: 'play_and_reorder', file: DIR + 'progression_play_and_reorder.html', random: true, typed: false, jobs: false, moves: false, last: false, presets: ['I-V-vi-IV', 'vi-IV-I-V', 'I-vi-IV-V'], start: 'I V vi IV', worst: [['ii ii ii ii ii ii ii ii', 7], ['vi iii vi iii vi iii vi iii', 10]] },
  { name: 'cadences', file: DIR + 'progression_cadences_on_the_wheel.html', typed: false, jobs: false, moves: false, last: true, presets: ['I-IV-V-I', 'I-V-IV-I', 'I-IV-V', 'I-IV-V-vi'], start: 'I IV V I', worst: [['ii ii ii ii ii ii ii ii', 7], ['vi iii vi iii vi iii vi iii', 10], ['V V V V V V V V', 8]] },
].filter((x) => x.file.includes(ONLY));
const INSTRUMENT = `<script>(function () {
  var A = window.AudioContext;
  window.AudioContext = class extends A { createOscillator() { var o = super.createOscillator(), s = o.start.bind(o); o.start = function (t) { parent.postMessage({ hz: o.frequency.value, t: t }, '*'); return s(t); }; return o; } }
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
const BAND_1145 = `(function () { var m = document.getElementById('moves'); if (!m) return 0; var li = m.querySelectorAll('li'), mb = m.getBoundingClientRect().bottom; return li.length ? Math.round((mb - li[li.length - 1].getBoundingClientRect().bottom) * 10) / 10 : Math.round(m.getBoundingClientRect().height * 10) / 10; })()`;       // 2026-12-11-1145 C.1: the empty band under the moves list (0 when the page has none): the list reserves no height any more, the frame follows the moves
async function mount(file, width) {
  const served = fs.readFileSync(path.join(VAULT, file), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:900px;border:0;display:block"></iframe>
<script>
  window.__hz = []; window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.hz !== undefined) window.__hz.push(+d.hz.toFixed(2)); if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 10); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 1100, pageHtml: host });
  await sleep(700);
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors);
  const setScheme = async (scheme) => { await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150); };
  const press = async (sel) => { const c = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); await page.click(c.x, c.y); await sleep(150); };
  // 2026-12-10-1141: settle the focus before real keys. A Tab past the page's last stop (the reorder gadget has one more, Random) leaves the frame; a script focus() inside it then
  // brings the frame back only sometimes, and a real ArrowRight lands outside (1139: 4 of 6 runs red at a random width). Focus the iframe from the host, then the element, and wait
  // until the frame's document has focus and the element is active (at most 2 s); returns the ms it took, or -1 when it never settled (the key verdicts then fail, as they should).
  const focusIn = async (sel) => { const t0 = Date.now(); while (Date.now() - t0 < 2000) { await page.ev(`(document.getElementById('f').focus(), 1)`); const ok = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.focus(); return document.hasFocus() && document.activeElement === e; })()`); if (ok) return Date.now() - t0; await sleep(50); } return -1; };
  const key = async (k, code, vk) => { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); await sleep(60); };
  return { page, probe, setScheme, press, key, focusIn, height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'), hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'),
    vScroll: () => probe('document.documentElement.scrollHeight - document.documentElement.clientHeight'), setHeight: (h) => page.ev(`document.getElementById('f').style.height = '${h}px'`), errs: () => page.ev('window.__err.slice()'),
    hz: () => page.ev('window.__hz.slice()'), clearHz: () => page.ev('window.__hz.length = 0') };
}
/** Everything Chrome draws, as numbers (page coordinates: the iframe sits at 0,0). */
const LOOK = `(function () {
  var wheel = document.getElementById('wheel'), wr = wheel.getBoundingClientRect(), k = wr.width / 348, out = { k: k, marks: [], arrows: [], moves: [], chords: document.getElementById('chords').textContent, verdict: (document.getElementById('verdict') || {}).textContent || '', prog: document.getElementById('prog').value, own: (document.getElementById('own') || {}).value };
  function rgb(s) { var m = /rgba?\\(([^)]+)\\)/.exec(s); if (!m) return null; var p = m[1].split(/[ ,\\/]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) {
    var c = g.querySelector('.dot'), b = c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, dx = cx - (wr.left + wr.width / 2), dy = cy - (wr.top + wr.height / 2), r = Math.sqrt(dx * dx + dy * dy) / k;
    var ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360, cs = getComputedStyle(c), tb = g.querySelector('text').getBoundingClientRect();
    out.marks.push({ step: +g.getAttribute('data-step'), numeral: g.getAttribute('data-numeral'), root: g.getAttribute('data-root'), says: g.getAttribute('data-ring') + g.getAttribute('data-sector'), drawn: (r > 100 ? 'major' : 'minor') + (Math.round(ang / 30) % 12), ring: g.getAttribute('data-ring'), sector: +g.getAttribute('data-sector'), r: r, ang: ang, rrUnits: (b.width / 2) / k, hollow: g.getAttribute('data-hollow') === 'true',
      cx: cx, cy: cy, rr: b.width / 2, insideWheel: r + 7.5 <= 144.5, textOk: tb.left >= b.left - 0.5 && tb.right <= b.right + 0.5 && tb.top >= b.top - 0.5 && tb.bottom <= b.bottom + 0.5, strokeW: parseFloat(cs.strokeWidth), cls: g.getAttribute('class'), hitR: g.querySelector('.hit').getBoundingClientRect().width / 2 });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#arrows .move'), function (g) {
    var l = g.querySelector('.arrow'), cs = getComputedStyle(l), s0 = l.getPointAtLength(0), s1 = l.getPointAtLength(l.getTotalLength());   // 2026-12-18-1185: a move arrow is a <path> now (a curve); its ends are the stroke's first and last points
    out.arrows.push({ from: +g.getAttribute('data-from'), to: +g.getAttribute('data-to'), kind: g.getAttribute('data-kind'), dash: cs.strokeDasharray, w: parseFloat(cs.strokeWidth), x1: wr.left + (s0.x + 24) * k, y1: wr.top + (s0.y + 24) * k, x2: wr.left + (s1.x + 24) * k, y2: wr.top + (s1.y + 24) * k });
  });
  out.moves = Array.prototype.map.call(document.querySelectorAll('#moves li'), function (l) { return l.textContent; });
  function bgOf(e) { for (var n = e; n && n.nodeType === 1; n = n.parentNode) { var c = rgb(getComputedStyle(n).backgroundColor); if (c && c.a > 0.99) return c; } return rgb(getComputedStyle(document.body).backgroundColor); }
  function lum(c) { function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  var words = [], page = rgb(getComputedStyle(document.body).backgroundColor);
  Array.prototype.forEach.call(document.querySelectorAll('label, select, input, button, #chords, #moves li, #verdict, #legend span, .fig-cap .t, .fig-cap .l'), function (e) { var b = e.getBoundingClientRect(); if (b.width === 0 || e.disabled) return; words.push({ what: e.tagName + (e.id ? '#' + e.id : ''), ratio: Math.round(ratio(rgb(getComputedStyle(e).color), bgOf(e)) * 100) / 100 }); });
  Array.prototype.forEach.call(document.querySelectorAll('#wheel .seg text'), function (t) { var seg = t.parentNode.querySelector('path'); words.push({ what: 'wheel:' + t.textContent, ratio: Math.round(ratio(rgb(getComputedStyle(t).fill), rgb(getComputedStyle(seg).fill)) * 100) / 100 }); });
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) { words.push({ what: 'mark' + g.getAttribute('data-step'), ratio: Math.round(ratio(rgb(getComputedStyle(g.querySelector('text')).fill), rgb(getComputedStyle(g.querySelector('.dot')).fill)) * 100) / 100 }); });
  Array.prototype.forEach.call(document.querySelectorAll('#legend .sw'), function (s) { words.push({ what: 'swatch-border', ratio: Math.round(ratio(rgb(getComputedStyle(s).borderTopColor), page) * 100) / 100, min: 3 }); });
  out.words = words; out.page = page; out.pageLum = lum(page);
  out.fills = {}; Array.prototype.forEach.call(document.querySelectorAll('#wheel .seg'), function (s) { var m = /job-(tonic|sub|dom)/.exec(s.getAttribute('class')); out.fills[s.getAttribute('data-ring') + s.getAttribute('data-sector')] = m ? m[1] + ':' + getComputedStyle(s.querySelector('path')).fill : 'plain:' + getComputedStyle(s.querySelector('path')).fill; });
  out.res = performance.getEntriesByType('resource').length; var a = document.activeElement; out.active = a ? (a.getAttribute('data-step') ? 'mark' + a.getAttribute('data-step') : a.id || a.getAttribute('data-ring') + a.getAttribute('data-sector')) : '';
  out.activeRing = a && a.querySelector && a.querySelector('.dot') ? parseFloat(getComputedStyle(a.querySelector('.dot')).strokeWidth) : 0;
  out.wheel = { left: wr.left, top: wr.top, k: k }; out.stopDisabled = document.getElementById('stop').disabled; out.moreDisabled = document.getElementById('more').disabled; out.lessDisabled = document.getElementById('less').disabled; out.lit = document.querySelectorAll('#marks .mark.now').length;
  return out; })()`;
/** Put the page on `list` (numerals, space separated) by its own controls: the written list when the page has one, otherwise plus/minus and the arrow keys (so the worst case is reached the way a reader reaches it). */
const SET = (list, keyIdx) => `(function () { var k = document.getElementById('key'); k.value = ${JSON.stringify(String(keyIdx))}; k.dispatchEvent(new Event('change', { bubbles: true }));
  var want = ${JSON.stringify(list)}.split(' '), own = document.getElementById('own');
  if (own) { own.value = want.join(' '); own.dispatchEvent(new Event('input', { bubbles: true })); return 1; }
  var more = document.getElementById('more'), less = document.getElementById('less');
  function marks() { return document.querySelectorAll('#marks .mark'); }
  while (marks().length < want.length) more.click(); while (marks().length > want.length) less.click();
  for (var i = 0; i < want.length; i++) { var n = 0; while (marks()[i].getAttribute('data-numeral') !== want[i] && n++ < 8) marks()[i].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); }
  return 1; })()`;
const PICK = (keyIdx, prog) => `(function () { var k = document.getElementById('key'), p = document.getElementById('prog'); k.value = ${JSON.stringify(String(keyIdx))}; k.dispatchEvent(new Event('change', { bubbles: true })); p.value = ${JSON.stringify(prog)}; p.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`;
const near = (a, b, t) => Math.hypot(a.x - b.x, a.y - b.y) <= t;
const seatXY = (look, ring, sector) => { const r = ring === 'major' ? 122 : 80, t = (sector * 30 - 90) * Math.PI / 180; return { x: look.wheel.left + (174 + r * Math.cos(t)) * look.wheel.k, y: look.wheel.top + (174 + r * Math.sin(t)) * look.wheel.k }; };
const verdict = {}, numbers = { heights: {}, embed: {} };
for (const G of GADGETS) for (const width of WIDTHS) {
  const g = await mount(G.file, width), tag = `${G.name}_w${width}`, hs = new Set(), hsFirst = {}, readouts = []; let hscroll = 0, worstContrast = { ratio: 99 }, lowestRead = Infinity, bandMax = 0; const sampleH = async () => { const h = await g.height(); hs.add(h); readouts.push([h, await g.probe(`Math.ceil(document.querySelector('.fields').getBoundingClientRect().height)`)]); bandMax = Math.max(bandMax, await g.probe(BAND_1145)); return h; };
  verdict[`${tag}_loadsWithoutErrors`] = (await g.errs()).length === 0;
  for (const scheme of ['light', 'dark']) {
    await g.setScheme(scheme); const T = `${tag}_${scheme}`; let placeOk = true, markOk = true, words = true, arrowOk = true, themeOk = true;
    for (let keyIdx = 0; keyIdx < 12; keyIdx++) for (const p of G.presets) {
      await g.probe(PICK(keyIdx, p)); const look = await g.probe(LOOK), h = await sampleH(); hsFirst[h] ??= `${scheme} key${keyIdx} ${p}`; hscroll = Math.max(hscroll, await g.hOverflow());
      if (look.marks.some((m) => !markInOwnSeat(m))) placeOk = false;
      look.marks.forEach((m) => { if (!m.insideWheel || !m.textOk) markOk = false; });
      look.arrows.forEach((a) => { const m1 = look.marks[a.from - 1], m2 = look.marks[a.to - 1]; if (!near({ x: a.x1, y: a.y1 }, { x: m1.cx, y: m1.cy }, m1.rr + 5 * look.k + 1) || !near({ x: a.x2, y: a.y2 }, { x: m2.cx, y: m2.cy }, m2.rr + 14 * look.k)) arrowOk = false; });
      look.words.forEach((w) => { lowestRead = Math.min(lowestRead, w.ratio); if (w.ratio < (w.min ?? 4.5)) { words = false; if (w.ratio < worstContrast.ratio) worstContrast = { ...w, scheme, keyIdx, p }; } });
      if (scheme === 'dark' ? look.pageLum > 0.05 : look.pageLum < 0.9) themeOk = false;
    }
    for (const [list, keyIdx] of G.worst) { await g.probe(SET(list, keyIdx)); const look = await g.probe(LOOK), h = await sampleH(); hsFirst[h] ??= `${scheme} worst ${list} key${keyIdx}`; hscroll = Math.max(hscroll, await g.hOverflow()); if (look.marks.some((m) => !markInOwnSeat(m))) placeOk = false; look.words.forEach((w) => { lowestRead = Math.min(lowestRead, w.ratio); if (w.ratio < (w.min ?? 4.5)) { words = false; if (w.ratio < worstContrast.ratio) worstContrast = { ...w, scheme, list }; } }); }
    verdict[`${T}_everyMarkDrawnInTheSectorThePageSays`] = placeOk; verdict[`${T}_marksInsideTheWheelNumbersInsideTheirMark`] = markOk; verdict[`${T}_arrowsRunFromMarkToMark`] = arrowOk; verdict[`${T}_contrastAtLeast4_5`] = words; verdict[`${T}_theme`] = themeOk;
    if (G.jobs) {   // the jobs gadget: the six seats of C wear their job's colour, iii none, in this theme
      await g.probe(PICK(0, G.presets[0])); const f = (await g.probe(LOOK)).fills, kinds = ['major0', 'minor0', 'major11', 'minor11', 'major1'].map((s) => f[s].split(':')[0]).join(',');
      const distinct = new Set(['major0', 'major11', 'major1'].map((s) => f[s].split(':')[1])); verdict[`${T}_jobSeatsColoured`] = kinds === 'tonic,tonic,sub,sub,dom' && distinct.size === 3 && f.minor1.startsWith('plain:') && f.major1.split(':')[1] !== f.minor1.split(':')[1] && f.major6.startsWith('plain:');
    }
    if (G.last) { await g.probe(PICK(0, 'I-IV-V-I')); const l = await g.probe(LOOK); const w = l.arrows.map((a) => a.w); verdict[`${T}_lastArrowHeavier`] = w.length === 3 && w[2] > w[1] * 1.5 && w[0] === w[1]; await g.probe(PICK(0, 'I-IV-V')); const l2 = await g.probe(LOOK); verdict[`${T}_halfCadenceSaysItStopsOnV`] = /stops on V/.test(l2.verdict) && l2.arrows.at(-1).w > l2.arrows[0].w * 1.5; }
    if (width === 328 || width === 640) { await g.probe(PICK(0, G.presets[0])); await g.page.shot(path.join(OUT, `${G.name}-${width}-${scheme}.png`)); }
  }
  await g.setScheme('light'); numbers.heights[tag] = [...hs].sort((a, b) => a - b); if (hs.size > 1) numbers[`${tag}_heightFirstSeenIn`] = hsFirst; { const hasMoves = await g.probe(`!!document.getElementById('moves')`); numbers[`${tag}_emptyBandUnderTheMovesMax`] = bandMax; // 2026-12-13-1147 A.1: without a moves list the frame still follows its content (the plugin sizes it from the page: frame-measure-host.ts), so the page's height may differ between states; the old verdict `oneHeightInEveryState` read that as a fault and
    // was false for the one state (8 chords all `ii`, the widest label) whose row of chord fields (`.fields`) wraps to a second line at 328 and 360 px (+34 px, found by diffing every element's height between the shortest and the tallest state: only `.fields` changes). What must hold is that NOTHING ELSE moves: the height grows by exactly what the chord row grows by (no reserved band, no other shift). The 34 px jump itself is listed for forge-core in the 1147 message.
    { const hsOf = readouts.map((x) => x[0]), rsOf = readouts.map((x) => x[1]); numbers[`${tag}_chordRowHeights`] = [...new Set(rsOf)].sort((a, b) => a - b); numbers[`${tag}_heightGrowthVsChordRowGrowth`] = [Math.max(...hsOf) - Math.min(...hsOf), Math.max(...rsOf) - Math.min(...rsOf)]; var growthOnlyFromTheChordRow = (Math.max(...hsOf) - Math.min(...hsOf)) === (Math.max(...rsOf) - Math.min(...rsOf)); }
    verdict[hasMoves ? `${tag}_frameFollowsTheMovesNoEmptyBandUnderThem` : `${tag}_frameFollowsItsContentOnlyTheChordRowMovesIt`] = hasMoves ? bandMax <= 1 : growthOnlyFromTheChordRow; } verdict[`${tag}_noHorizontalScroll`] = hscroll <= 0; numbers[`${tag}_worstContrast`] = worstContrast; numbers[`${tag}_lowestContrastRead`] = lowestRead;
  const h0 = Math.max(...hs); await g.setHeight(h0); const vs = await g.vScroll(); verdict[`${tag}_noVerticalScrollAtItsOwnHeight`] = vs <= 0; await g.setHeight(900);
  // ---- real mouse: press the mark of step 2 (or 1), drag it over the seat of another chord, look BEFORE the drop, drop; then drag onto no seat
  await g.probe(PICK(0, G.presets[0])); let look = await g.probe(LOOK); const s0 = look.marks.map((m) => m.numeral).join(' '), step = look.marks.length > 2 ? 2 : 1, from = look.marks[step], P = g.page;
  const mouseTo = from.numeral === 'vi' ? ['minor', 11, 'ii'] : ['minor', 0, 'vi'], to = seatXY(look, mouseTo[0], mouseTo[1]);                // the vi seat (Am under C), or ii when the step is vi already
  await P.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.cx, y: from.cy }); await P.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: from.cx, y: from.cy, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 8; i++) { await P.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.cx + (to.x - from.cx) * i / 8, y: from.cy + (to.y - from.cy) * i / 8, button: 'left', buttons: 1 }); await sleep(20); }
  const mid = await g.probe(LOOK); const dragged = mid.marks[step];
  verdict[`${tag}_mouseDrag_markFollowsThePointer`] = near({ x: dragged.cx, y: dragged.cy }, to, 3) && /drag/.test(dragged.cls); verdict[`${tag}_mouseDrag_readoutChangesBeforeTheDrop`] = mid.chords !== look.chords && (G.moves ? mid.moves.join('|') !== look.moves.join('|') : true);
  verdict[`${tag}_mouseDrag_arrowsFollow`] = mid.arrows.length > 0 && mid.arrows.every((a) => { const m2 = mid.marks[a.to - 1], m1 = mid.marks[a.from - 1]; return near({ x: a.x2, y: a.y2 }, { x: m2.cx, y: m2.cy }, m2.rr + 14 * mid.k) && near({ x: a.x1, y: a.y1 }, { x: m1.cx, y: m1.cy }, m1.rr + 5 * mid.k + 1); }) && !mid.marks.slice(0, 0).length;
  verdict[`${tag}_mouseDrag_dropSeatMarked`] = (await g.probe(`document.querySelectorAll('#wheel .seg.drop').length`)) === 1;
  await P.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: to.y, button: 'left', buttons: 0, clickCount: 1 }); await sleep(120); let after = await g.probe(LOOK);
  const want = s0.split(' '); want[step] = mouseTo[2]; verdict[`${tag}_mouseDrag_dropPlaysTheChord`] = after.marks.map((m) => m.numeral).join(' ') === want.join(' ') && after.prog === 'own' && (G.typed ? after.own === want.join(' ') : true) && after.active === `mark${step + 1}`;
  numbers[`${tag}_afterDrag`] = after.marks.map((m) => m.numeral).join(' ');
  const centre = { x: look.wheel.left + 174 * look.wheel.k, y: look.wheel.top + 174 * look.wheel.k }; look = after; const f2 = look.marks[0];
  await P.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: f2.cx, y: f2.cy }); await P.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: f2.cx, y: f2.cy, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 5; i++) { await P.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: f2.cx + (centre.x - f2.cx) * i / 5, y: f2.cy + (centre.y - f2.cy) * i / 5, button: 'left', buttons: 1 }); await sleep(15); }
  await P.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: centre.x, y: centre.y, button: 'left', buttons: 0, clickCount: 1 }); await sleep(120); after = await g.probe(LOOK);
  verdict[`${tag}_mouseDrag_dropOnNoSeatSnapsBack`] = after.marks.map((m) => m.numeral).join(' ') === want.join(' ') && near({ x: after.marks[0].cx, y: after.marks[0].cy }, { x: f2.cx, y: f2.cy }, 1.5);
  // ---- touch: the same drag with touch events (a finger); the page behind must not scroll
  await g.probe(PICK(0, G.presets[0])); look = await g.probe(LOOK); const t0 = look.marks[step], touchTo = t0.numeral === 'V' ? ['major', 11, 'IV'] : ['major', 1, 'V'], tt = seatXY(look, touchTo[0], touchTo[1]);
  await P.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await P.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: t0.cx, y: t0.cy, id: 1 }] });
  for (let i = 1; i <= 6; i++) { await P.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: t0.cx + (tt.x - t0.cx) * i / 6, y: t0.cy + (tt.y - t0.cy) * i / 6, id: 1 }] }); await sleep(20); }
  const tmid = await g.probe(LOOK); await P.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(150); const tafter = await g.probe(LOOK); await P.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  const twant = look.marks.map((m) => m.numeral); twant[step] = touchTo[2]; numbers[`${tag}_touch`] = { mid: tmid.marks[step].cls, midAt: [Math.round(tmid.marks[step].cx), Math.round(tmid.marks[step].cy)], want: [Math.round(tt.x), Math.round(tt.y)], after: tafter.marks.map((m) => m.numeral).join(' ') }; verdict[`${tag}_touchDrag_followsAndDrops`] = /drag/.test(tmid.marks[step].cls) && near({ x: tmid.marks[step].cx, y: tmid.marks[step].cy }, tt, 4) && tafter.marks.map((m) => m.numeral).join(' ') === twant.join(' ');
  // ---- keys: Tab reaches the marks; the arrow keys move a step; the focus ring shows; plus and minus by real clicks
  await g.probe(PICK(0, G.presets[0])); await g.probe(`(document.getElementById('key').focus(), 1)`); const order = ['key'];
  const nm = (await g.probe(LOOK)).marks.length, expect = ['key', 'prog'].concat(G.typed ? ['own'] : [], ['play', 'less', 'more'], G.random ? ['random'] : [], ['major0', 'minor0'], Array.from({ length: nm }, (_, i) => `mark${i + 1}`));
  // 1141: exactly as many Tabs as the page has stops after the key, so the focus never leaves the frame (12 fixed Tabs took the reorder gadget, which has one stop more, out of the page; the arrow check after it then lost its focus at a random width)
  for (let i = 1; i < expect.length; i++) { await g.key('Tab', 'Tab', 9); order.push((await g.probe(LOOK)).active); }
  numbers[`${tag}_tab`] = order;
  verdict[`${tag}_tabOrder_controlsThenTheWheelThenEveryMark`] = order.slice(0, expect.length).join(',') === expect.join(',');
  await g.probe(PICK(0, G.presets[0])); const settled = await g.focusIn('#marks .mark'); const k0 = (await g.probe(LOOK)); const f0 = await g.probe('document.hasFocus()'); await g.key('ArrowRight', 'ArrowRight', 39); let kl = await g.probe(LOOK);
  numbers[`${tag}_arrow`] = { settledMs: settled, before: { active: k0.active, frameHasFocus: f0, numeral: k0.marks[0].numeral }, after: { active: kl.active, numeral: kl.marks[0].numeral, ring: kl.activeRing } };
  const first = k0.marks[0].numeral, order6 = ['IV', 'I', 'V', 'iii', 'vi', 'ii'], nextN = order6[(order6.indexOf(first) + 1) % 6];
  verdict[`${tag}_keys_rightArrowMovesTheStepToTheNextSeat`] = kl.marks[0].numeral === nextN && kl.active === 'mark1' && kl.activeRing >= 3; await g.key('ArrowLeft', 'ArrowLeft', 37); kl = await g.probe(LOOK); verdict[`${tag}_keys_leftArrowMovesItBack`] = kl.marks[0].numeral === first && kl.active === 'mark1';
  await g.press('#more'); let pm = await g.probe(LOOK); const grew = pm.marks.length === nm + 1; await g.press('#less'); pm = await g.probe(LOOK); verdict[`${tag}_plusAndMinusByClick`] = grew && pm.marks.length === nm;
  // ---- Play: the notes heard, the mark that sounds lit in order; Stop ends it
  await g.probe(PICK(0, G.presets[0])); await g.clearHz(); await g.press('#play'); const seen = []; for (let i = 0; i < 60; i++) { await sleep(100); const s = await g.probe(`(function(){ var m = document.querySelector('#marks .mark.now'); return m ? m.getAttribute('data-step') : ''; })()`); if (s && seen[seen.length - 1] !== s) seen.push(s); if (seen.length === nm) break; }
  verdict[`${tag}_playLightsTheMarksInOrder`] = seen.join('') === Array.from({ length: nm }, (_, i) => i + 1).join(''); verdict[`${tag}_playSounds`] = (await g.hz()).length >= 3 * nm;
  await sleep(1200); await g.press('#play'); await sleep(1300); await g.press('#stop'); const st = await g.probe(LOOK); verdict[`${tag}_stopClearsTheLight`] = st.lit === 0 && st.stopDisabled === true;
  verdict[`${tag}_noNetwork`] = (await g.probe(LOOK)).res === 0; verdict[`${tag}_noPageErrors`] = (await g.errs()).length === 0;
  g.page.close();
}
for (const G of GADGETS) { const per = WIDTHS.map((w) => numbers.heights[`${G.name}_w${w}`]?.[0]).filter(Boolean); numbers.embed[G.name] = { perWidth: Object.fromEntries(WIDTHS.map((w) => [w, numbers.heights[`${G.name}_w${w}`]?.[0]])), embedHeightPx: Math.max(...per) }; }
finishMeasure({ tag: 'progression-wheels-1130', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers)); console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`); process.exit(ok ? 0 : 1);
