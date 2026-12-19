// 2026-12-08-1128 - A PROGRESSION ON THE WHEEL (chord_progressions/resources/html/progression_on_the_wheel.html) in REAL Chrome, in the sandboxed iframe the plugin gives a gadget, at 328 / 400 / 640 / 800 px, in both themes (prefers-color-scheme emulated, as
// the circle gadgets are measured). Measured: the page's height in every state (every preset in every one of the 12 keys, an own list, an unreadable one) and that it is ONE height per width, no horizontal scroll, no vertical scroll at its own height; where each mark
// is DRAWN (its centre turned into a ring and a sector of the 300 x 300 wheel, against the sector the page says and the hand-written seats of C and G); the arrows (solid or dashed as Chrome computes it, from mark to mark); the hollow vii° mark; contrast of every
// word and of each mark's number against what is behind it (>= 4.5); a real click on Play (the notes heard, the mark that sounds lit in order) and on Stop; keys (Tab order); no page error; no network (no resource entries, no request from the frame).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-progression-wheel-1128.mjs [--vault ~/projects/music-theory] [--out <dir>]        exit 0 = every verdict true
// A heavy run (cdp.mjs takes the heavy lock and the memory guard): one at a time. Shots: <out>/<name>-<width>-<theme>.png.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
const probeErrors = [];
countVerdicts(() => verdict); // 1142 A.2: the verdict count is printed on every exit, a crash included

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/progression-wheel-1128')).replace(/^~/, os.homedir());
fs.mkdirSync(OUT, { recursive: true });
const FILE = 'chord_progressions/resources/html/progression_on_the_wheel.html';
const INSTRUMENT = `<script>(function () {
  var A = window.AudioContext;
  window.AudioContext = class extends A { createOscillator() { var o = super.createOscillator(), s = o.start.bind(o); o.start = function (t) { parent.postMessage({ hz: o.frequency.value, t: t }, '*'); return s(t); }; return o; } };
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
const BAND_1145 = `(function () { var m = document.getElementById('moves'); if (!m) return 0; var li = m.querySelectorAll('li'), mb = m.getBoundingClientRect().bottom; return li.length ? Math.round((mb - li[li.length - 1].getBoundingClientRect().bottom) * 10) / 10 : Math.round(m.getBoundingClientRect().height * 10) / 10; })()`;       // 2026-12-11-1145 C.1: the empty band under the moves list (0 when the page has none): the list reserves no height any more, the frame follows the moves
async function mount(width) {
  const served = fs.readFileSync(path.join(VAULT, FILE), 'utf8').replace('<script>', INSTRUMENT + '<script>');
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
  const centre = async (sel) => { const r = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`); if (!r || typeof r !== 'object') throw new Error(`no visible ${sel}`); return r; };
  const press = async (sel) => { const c = await centre(sel); await page.click(c.x, c.y); await sleep(150); };
  const setScheme = async (scheme) => { await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150); };
  return { page, probe, press, centre, setScheme, height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'), hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'),
    vScroll: () => probe('document.documentElement.scrollHeight - document.documentElement.clientHeight'), setHeight: (h) => page.ev(`document.getElementById('f').style.height = '${h}px'`), errs: () => page.ev('window.__err.slice()'), hz: () => page.ev('window.__hz.slice()'), clearHz: () => page.ev('window.__hz.length = 0') };
}
// ---- what the page itself is asked, written into the frame as one function ----------------------------------------------------------------------------------
const PICK = (key, prog, own) => `(function () { var k = document.getElementById('key'), p = document.getElementById('prog'), o = document.getElementById('own');
  ${key !== null ? `k.value = ${JSON.stringify(String(key))}; k.dispatchEvent(new Event('change', { bubbles: true }));` : ''}
  ${prog !== null ? `p.value = ${JSON.stringify(prog)}; p.dispatchEvent(new Event('change', { bubbles: true }));` : ''}
  ${own !== null ? `o.value = ${JSON.stringify(own)}; o.dispatchEvent(new Event('input', { bubbles: true }));` : ''}
  return 1; })()`;
/** Everything Chrome draws, as numbers: each mark's ring and sector from the pixel position of its circle, the arrows, the colours. */
const LOOK = `(function () {
  var wheel = document.getElementById('wheel'), wr = wheel.getBoundingClientRect(), k = wr.width / 300, out = { k: k, marks: [], arrows: [], moves: [], chords: document.getElementById('chords').textContent, verdict: document.getElementById('verdict').textContent };
  function rgb(s) { var m = /rgba?\\(([^)]+)\\)/.exec(s); if (!m) return null; var p = m[1].split(/[ ,\\/]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) {
    var c = g.querySelector('circle'), b = c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, dx = cx - (wr.left + wr.width / 2), dy = cy - (wr.top + wr.height / 2), r = Math.sqrt(dx * dx + dy * dy) / k;
    var ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360, cs = getComputedStyle(c), ts = getComputedStyle(g.querySelector('text'));
    var tb = g.querySelector('text').getBoundingClientRect();
    out.marks.push({ step: +g.getAttribute('data-step'), root: g.getAttribute('data-root'), says: g.getAttribute('data-ring') + g.getAttribute('data-sector'), drawn: (r > 100 ? 'major' : 'minor') + (Math.round(ang / 30) % 12), hollow: g.getAttribute('data-hollow') === 'true', fill: cs.fill, stroke: cs.stroke, strokeW: parseFloat(cs.strokeWidth),
      text: ts.fill, textOk: tb.left >= b.left - 0.5 && tb.right <= b.right + 0.5 && tb.top >= b.top - 0.5 && tb.bottom <= b.bottom + 0.5, cx: cx, cy: cy, rr: b.width / 2, insideWheel: r + 7.5 <= 144.5, radius: Math.round(r * 10) / 10 });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#arrows .move'), function (g) {
    var l = g.querySelector('.arrow'), cs = getComputedStyle(l), s0 = l.getPointAtLength(0), s1 = l.getPointAtLength(l.getTotalLength()), x1 = wr.left + s0.x * k, y1 = wr.top + s0.y * k, x2 = wr.left + s1.x * k, y2 = wr.top + s1.y * k;
    out.arrows.push({ from: +g.getAttribute('data-from'), to: +g.getAttribute('data-to'), kind: g.getAttribute('data-kind'), dash: cs.strokeDasharray, stroke: cs.stroke, w: parseFloat(cs.strokeWidth), x1: x1, y1: y1, x2: x2, y2: y2 });
  });
  out.moves = Array.prototype.map.call(document.querySelectorAll('#moves li'), function (l) { return l.textContent; });
  // contrast: the words of the page against what is behind them
  function bgOf(e) { for (var n = e; n && n.nodeType === 1; n = n.parentNode) { var c = rgb(getComputedStyle(n).backgroundColor); if (c && c.a > 0.99) return c; } return rgb(getComputedStyle(document.body).backgroundColor); }
  function lum(c) { function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  var words = [], page = rgb(getComputedStyle(document.body).backgroundColor);
  Array.prototype.forEach.call(document.querySelectorAll('label, select, input, button, #chords, #moves li, #verdict, .fig-cap .t, .fig-cap .l'), function (e) { var b = e.getBoundingClientRect(); if (b.width === 0 || (e.disabled)) return; words.push({ what: (e.id || e.tagName.toLowerCase()) + ':' + (e.textContent || e.value || '').slice(0, 14), ratio: Math.round(ratio(rgb(getComputedStyle(e).color), bgOf(e)) * 100) / 100 }); });
  Array.prototype.forEach.call(document.querySelectorAll('#wheel .seg text'), function (t) { var seg = t.parentNode.querySelector('path'); words.push({ what: 'wheel:' + t.textContent, ratio: Math.round(ratio(rgb(getComputedStyle(t).fill), rgb(getComputedStyle(seg).fill)) * 100) / 100 }); });
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) { words.push({ what: 'mark' + g.getAttribute('data-step'), ratio: Math.round(ratio(rgb(getComputedStyle(g.querySelector('text')).fill), rgb(getComputedStyle(g.querySelector('circle')).fill)) * 100) / 100 }); });
  Array.prototype.forEach.call(document.querySelectorAll('#arrows .arrow'), function (l, i) { words.push({ what: 'arrow' + (i + 1) + '(non-text, 3)', ratio: Math.round(ratio(rgb(getComputedStyle(l).stroke), page) * 100) / 100, min: 3 }); });
  out.words = words; out.page = page; out.pageLum = lum(page); out.doc = { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
  out.res = performance.getEntriesByType('resource').length; out.focus = document.activeElement ? document.activeElement.id || document.activeElement.getAttribute('data-ring') + document.activeElement.getAttribute('data-sector') : '';
  return out; })()`;
const SEATS = { C: { 'ii-V-I': 'minor11 major1 major0', 'I-IV-V-I': 'major0 major11 major1 major0', 'I-vi-IV-V': 'major0 minor0 major11 major1', 'I-V-vi-IV': 'major0 major1 minor0 major11', circle: 'major0 major11 major5 minor1 minor0 minor11 major1 major0' },
  G: { 'ii-V-I': 'minor0 major2 major1', 'I-IV-V-I': 'major1 major0 major2 major1', 'I-vi-IV-V': 'major1 minor1 major0 major2', 'I-V-vi-IV': 'major1 major2 minor1 major0', circle: 'major1 major0 major6 minor2 minor1 minor0 major2 major1' } };
const FALL = { 'ii-V-I': 'SS', 'I-IV-V-I': 'SDS', 'I-vi-IV-V': 'DDD', 'I-V-vi-IV': 'DDD', circle: 'SDSSSSS' };       // S solid (a falling fifth), D dashed
const PRESETS = ['ii-V-I', 'I-IV-V-I', 'I-vi-IV-V', 'I-V-vi-IV', 'circle'], verdict = {}, numbers = { heights: {}, embed: {} };
const near = (a, b, t) => Math.hypot(a.x - b.x, a.y - b.y) <= t;
for (const width of [328, 400, 640, 800]) {
  const g = await mount(width); const tag = `w${width}`; const hs = new Set(), byState = {}; let worstContrast = { ratio: 99 }, lowestRead = Infinity, hscroll = 0, bandMax = 0; const sampleH = async () => { const h = await g.height(); hs.add(h); bandMax = Math.max(bandMax, await g.probe(BAND_1145)); return h; };
  verdict[`${tag}_loadsWithoutErrors`] = (await g.errs()).length === 0;
  for (const scheme of ['light', 'dark']) {
    await g.setScheme(scheme); const T = `${tag}_${scheme}`; let placeOk = true, seatOk = true, arrowOk = true, hollowOk = true, markOk = true, ends = true, words = true, fell = [];
    for (const keyIdx of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) for (const p of PRESETS) {
      await g.probe(PICK(keyIdx, p, null)); const look = await g.probe(LOOK), h = await sampleH(); byState[`${scheme}-${keyIdx}-${p}`] = h; hscroll = Math.max(hscroll, await g.hOverflow());
      if (look.marks.some((m) => m.says !== m.drawn)) { placeOk = false; fell.push(`${keyIdx}-${p}: ${look.marks.map((m) => m.says + '/' + m.drawn).join(' ')}`); }
      const key = keyIdx === 0 ? 'C' : keyIdx === 1 ? 'G' : null; if (key && look.marks.map((m) => m.says).join(' ') !== SEATS[key][p]) seatOk = false;
      const kinds = look.arrows.map((a) => (a.dash === 'none' ? 'S' : 'D')).join(''); if (keyIdx === 0 || keyIdx === 1) { if (kinds !== FALL[p] || look.arrows.map((a) => (a.kind === 'fifth' ? 'S' : 'D')).join('') !== FALL[p]) arrowOk = false; }
      look.arrows.forEach((a) => { const m1 = look.marks[a.from - 1], m2 = look.marks[a.to - 1]; if (!near({ x: a.x1, y: a.y1 }, { x: m1.cx, y: m1.cy }, m1.rr + 5 * look.k + 1) || !near({ x: a.x2, y: a.y2 }, { x: m2.cx, y: m2.cy }, m2.rr + 14 * look.k)) ends = false; });
      look.marks.forEach((m) => { if (!m.insideWheel || !m.textOk) markOk = false; if (m.hollow) { const pageFill = look.page; if (m.fill !== `rgb(${pageFill.r}, ${pageFill.g}, ${pageFill.b})` || !(m.strokeW > 1.5)) hollowOk = false; } else if (m.fill === `rgb(${look.page.r}, ${look.page.g}, ${look.page.b})`) hollowOk = false; });
      if (p === 'circle') hollowOk = hollowOk && look.marks.filter((m) => m.hollow).length === 1 && /no seat/.test(look.chords);
      look.words.forEach((w) => { lowestRead = Math.min(lowestRead, w.ratio); const need = w.min ?? 4.5; if (w.ratio < need) { words = false; if (w.ratio < worstContrast.ratio) worstContrast = { ...w, scheme, key: keyIdx, p }; } });
      if (scheme === 'dark' ? look.pageLum > 0.05 : look.pageLum < 0.9) verdict[`${T}_theme`] = false;
    }
    verdict[`${T}_everyMarkDrawnInTheSectorThePageSays`] = placeOk; if (!placeOk) numbers[`${T}_misplaced`] = fell.slice(0, 4);
    verdict[`${T}_handWrittenSeatsOfCAndG`] = seatOk; verdict[`${T}_arrowsSolidOnlyForAFallingFifth`] = arrowOk; verdict[`${T}_arrowsRunFromMarkToMark`] = ends; verdict[`${T}_marksInsideTheWheelNumbersInsideTheirMark`] = markOk;
    verdict[`${T}_viiHollowMarkAndNoSeatWords`] = hollowOk; verdict[`${T}_contrastAtLeast4_5`] = words;
    // an own list, and one that cannot be read
    await g.probe(PICK(null, null, 'I-V-vi-IV-I')); let look = await g.probe(LOOK); verdict[`${T}_ownListDrawn`] = look.marks.length === 5 && look.moves.length === 4; await sampleH();
    await g.probe(PICK(null, null, 'I V7 IV')); look = await g.probe(LOOK); await sampleH(); verdict[`${T}_unreadableIsOnePlainSentence`] = look.marks.length === 0 && /^I could not read/.test(look.chords) && (await g.probe(`document.querySelectorAll('[role="alert"], .error').length`)) === 0 && look.words.every((w) => w.ratio >= (w.min ?? 4.5));
    await g.probe(PICK(0, 'ii-V-I', null));
    if (width === 328 || width === 640) for (const [name, key, p] of [['iiVI', 0, 'ii-V-I'], ['circle', 0, 'circle'], ['circleG', 1, 'circle'], ['fourFive', 0, 'I-IV-V-I']]) { await g.probe(PICK(key, p, null)); const h = await g.height(); await g.page.shot(path.join(OUT, `${name}-${width}-${scheme}.png`), { x: 0, y: 0, width, height: h }); }
    await g.probe(PICK(0, 'ii-V-I', null));
  }
  await g.setScheme('light');
  numbers[`${tag}_lowestContrastRead`] = lowestRead; numbers.heights[tag] = [...hs].sort((a, b) => a - b); { const hasMoves = await g.probe(`!!document.getElementById('moves')`); numbers[`${tag}_emptyBandUnderTheMovesMax`] = bandMax; verdict[hasMoves ? `${tag}_frameFollowsTheMovesNoEmptyBandUnderThem` : `${tag}_oneHeightInEveryState`] = hasMoves ? bandMax <= 1 : hs.size === 1; } verdict[`${tag}_noHorizontalScroll`] = hscroll <= 0; numbers[`${tag}_worstContrast`] = worstContrast;
  const h0 = Math.max(...hs); await g.setHeight(h0); const vs = await g.vScroll(); numbers[`${tag}_vScrollAtItsOwnHeight`] = vs; verdict[`${tag}_noVerticalScrollAtItsOwnHeight`] = vs <= 0; await g.setHeight(900);
  // a real click on Play: the notes heard, the mark that sounds lit in order; Stop ends it
  await g.probe(PICK(0, 'ii-V-I', null)); await g.clearHz(); await g.press('#play'); const seen = []; for (let i = 0; i < 40; i++) { await sleep(100); const s = await g.probe(`(function(){ var m = document.querySelector('#marks .mark.now'); return m ? m.getAttribute('data-step') : ''; })()`); if (s && seen[seen.length - 1] !== s) seen.push(s); }
  const hz = await g.hz(); verdict[`${tag}_playLightsTheMarksInOrder`] = seen.join('') === '123'; numbers[`${tag}_lit`] = seen;
  const want = [293.66, 349.23, 440, 196, 246.94, 293.66, 261.63, 329.63, 392].map((x) => Math.round(x * 100) / 100);          // Dm, G, C: the first partial of each note
  verdict[`${tag}_playSoundsTheThreeChords`] = want.every((w) => hz.some((x) => Math.abs(x - w) < 0.6)) && hz.length >= 9; numbers[`${tag}_hzCount`] = hz.length;
  await g.press('#play'); await sleep(1500); await g.press('#stop'); const afterStop = await g.probe(`document.querySelectorAll('#marks .mark.now').length + ':' + document.getElementById('stop').disabled`); verdict[`${tag}_stopClearsTheLight`] = afterStop === '0:true';
  // keys: Tab goes through key, progression, own list, Play (Stop is off), minus and plus (since 1130), then the two sectors that take the tab stop (1141: the expectation said key, prog, own, play, a seat)
  await g.probe(`(document.getElementById('key').focus(), 1)`); const order = ['key']; for (let i = 0; i < 7; i++) { await g.page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await g.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await sleep(60); order.push((await g.probe(LOOK)).focus); }
  verdict[`${tag}_tabOrder`] = order.slice(0, 8).join(',') === 'key,prog,own,play,less,more,major0,minor0'; numbers[`${tag}_tab`] = order;
  verdict[`${tag}_noNetwork`] = (await g.probe(LOOK)).res === 0; verdict[`${tag}_noPageErrors`] = (await g.errs()).length === 0;
  g.page.close();
}
const hm = Object.values(numbers.heights).flat(); numbers.embedHeightPx = Math.max(...hm);
finishMeasure({ tag: 'progression-wheel-1128', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers)); console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`); process.exit(ok ? 0 : 1);
