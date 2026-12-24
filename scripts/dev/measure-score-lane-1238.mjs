// 2026-12-23-1238 - THE SCORE under the bars of the Time board (circle_of_fifths/resources/html/circle_to_score.html) in real headless Chrome, on the shipped mount (a sandboxed `allow-scripts` iframe on a Blob URL), with real mouse clicks, at 360 and 700 px, light and dark.
// Measured on the page in --vault, and against the page in --before (the same clicks on both): the existing lanes (every bar's column, symbol, numeral, bar and drum boxes inside its row, their words, the bars' names), the controls above them and the tab stops are the same except the Score button; each measure stands on its bar's columns
// (0 px); in each of the 13 keys, a C F G C strip and eight 4-beat bars over the wheel: every head on the staff position its SPELLED name needs (worked out here from the symbol the lane writes, not by the page's core), a ledger line where one is needed, the accidentals the signature leaves to write, everything inside the staff's box
// and its own measure; the signature's count; the lit measure is the lit bar during Play; the name is one hidden span; the tallest state with the lane on and off, and the embed height (tallest + the plugin's 4 px), which does not scroll. A verdict names its number (standing answer 3).
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1238 -- node scripts/dev/measure-score-lane-1238.mjs --vault <after> --before <before> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, readingChecker, trackProbe } from './probe-errors-core.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve((i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const AFTER = arg('--vault', '~/projects/music-theory'), BEFORE = arg('--before', '~/.forge-mem-evidence/1238/vault-before'), OUT = arg('--out', '~/.forge-mem-evidence/1238/measure');
fs.mkdirSync(OUT, { recursive: true });
const FILE = 'circle_of_fifths/resources/html/circle_to_score.html', verdict = {}, numbers = {}, errors = [];
countVerdicts(() => verdict);
const R = readingChecker(verdict, numbers), js = JSON.stringify;
const KEYS = [['0', 0], ['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5', 5], ['6', 6], ['6g', -6], ['7', -5], ['8', -4], ['9', -3], ['10', -2], ['11', -1]];       // the picker's ids and their signatures (sharps +, flats -)
const LET = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11], mod = (n) => ((n % 12) + 12) % 12;
/** What a symbol must look like on a treble staff in a key: the three positions and the accidentals to write, low to high. */
function oracle(symbol, signs) {
  const minor = symbol.endsWith('m'), name = minor ? symbol.slice(0, -1) : symbol, l = LET.indexOf(name[0]), a = [...name.slice(1)].reduce((s, c) => s + (c === '♯' ? 1 : -1), 0), out = { pos: [], acc: [] };
  const inSig = (x) => (signs > 0 && 'FCGDAEB'.indexOf(LET[x]) < signs ? 1 : signs < 0 && 'BEADGCF'.indexOf(LET[x]) < -signs ? -1 : 0);
  for (const [k, half] of [[0, 0], [2, minor ? 3 : 4], [4, 7]]) { const x = (l + k) % 7; let d = mod(PC[l] + a + half - PC[x]); if (d > 6) d -= 12; out.pos.push(l - 2 + k); out.acc.push(d === inSig(x) ? '' : { '-2': '♭♭', '-1': '♭', 0: '♮', 1: '♯', 2: '×' }[d]); }
  return out;
}
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  var ce = console.error; console.error = function () { parent.postMessage({ err: 'console.error ' + [].join.call(arguments, ' ') }, '*'); return ce.apply(console, arguments); };
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(vault, width, scheme, tag) {
  const served = fs.readFileSync(path.join(vault, FILE), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1700px;border:0;display:block"></iframe><script>
  window.__err = []; window.__ans = {}; var n = 0; window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 3); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${js(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));</script>`;
  const page = await openPage({ dir: vault, width: width + 20, height: 1720, pageHtml: host });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(700);
  const probe = trackProbe((q) => page.ev(`window.probe(${js(q)})`), errors, () => tag);
  const press = async (sel) => { const r = await probe(`(function () { var b = document.querySelector(${js(sel)}).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); await page.click(r.x, r.y); await sleep(12); };
  const setKey = (id) => probe(`(function () { var s = document.getElementById('cs-key'); s.value = '${id}'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
  /** A strip by real clicks: [ring, sector, beats] each. */
  const draw = async (bars) => { if (await probe(`!document.getElementById('cs-clear').disabled`)) await press('#cs-clear'); let len = 0; for (const [ring, k, beats] of bars) { if (beats !== len) { await press(`.len[data-n="${beats}"]`); len = beats; } await press(`#cs-wheel g.seg.${ring}[data-sector="${k}"]`); } };
  const height = () => probe('Math.ceil(document.body.getBoundingClientRect().height)');
  return { page, probe, press, setKey, draw, height };
}
// the lanes that were there before: each cell's boxes inside its row, its words, the bar's name; and the controls, by their place on the page
const LANES = `(function () { var r1 = function (x) { return Math.round(x * 10) / 10; }, box = function (e, o) { var b = e.getBoundingClientRect(); return [r1(b.left), r1(b.top - o), r1(b.width), r1(b.height)]; };
  return JSON.stringify([].map.call(document.querySelectorAll('.srow'), function (row) { var o = row.getBoundingClientRect().top; return [].map.call(row.querySelectorAll('.cell'), function (c) { return ['.sym', '.num', '.bar', '.drm'].map(function (s) { var e = c.querySelector(s); return box(e, o).concat(e.textContent, e.getAttribute('aria-label')); }); }); })); })()`;
const CONTROLS = `(function () { return JSON.stringify([].filter.call(document.querySelectorAll('.fields button, .fields select, .fields input, .wheelbox'), function (e) { return e.id !== 'cs-score'; }).map(function (e) { var b = e.getBoundingClientRect(); return [e.id || e.className + e.textContent, Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; })); })()`;
// 2026-12-23-1250 (deliberate): the ask (1240) and Copy as note (1250) added controls and moved others on purpose. They are left out of the lists, and the verdict about the controls is that the older ones are all there, in their order; how far they moved is a number.
// 2026-12-24-1258 (deliberate): Use a bar and Copy as bar, and the bar box's two buttons, are later controls too.
const LATER = ['cs-ask', 'cs-check', 'cs-show', 'cs-next', 'cs-copy', 'cs-bar', 'cs-barcopy', 'cs-bar-use', 'cs-bar-reset'], older = (list) => list.filter((e) => !LATER.includes(Array.isArray(e) ? e[0] : e));
const STOPS = `JSON.stringify([].filter.call(document.querySelectorAll('button, select, input, [tabindex]'), function (e) { return e.tabIndex >= 0 && !e.disabled; }).map(function (e) { return e.id || (e.getAttribute('aria-label') || e.textContent).slice(0, 60); }))`;
const SCORE = `(function () { var bad = [], off = 0, out = [], cells = document.querySelectorAll('.cell'), box = function (e) { return e.getBoundingClientRect(); };
  [].forEach.call(document.querySelectorAll('.sco'), function (s, i) {
    var c = box(cells[i]), b = box(s), bar = box(cells[i].querySelector('.bar')), meas = s.querySelector('.meas'), lines = [].map.call(meas.querySelectorAll('.staffline'), function (l) { return box(l).top; }).sort(function (x, y) { return y - x; }), half = (lines[0] - lines[4]) / 8, lead = s.querySelector('.lead'), sym = box(cells[i].querySelector('.sym'));
    var end = meas.querySelector('.barline').getBoundingClientRect(), chord = meas.querySelector('.chord'), heads = [].map.call(chord.querySelectorAll('.head'), box);
    off = Math.max(off, Math.abs(b.left - c.left), Math.abs(b.width - c.width), Math.abs(end.left + end.width / 2 - bar.right)); if (!lead && !(cells[i].style.gridColumn === 'span 1' && chord.querySelector('.acc'))) off = Math.max(off, Math.abs(heads[0].left + heads[0].width / 2 - sym.left - sym.width / 2));
    [].forEach.call(chord.querySelectorAll('.head, .stem, .ledger'), function (e) { var q = box(e); if (q.top < b.top - 0.5 || q.bottom > b.bottom + 0.5 || q.left < b.left - 0.5 || q.right > b.right + 0.5) bad.push(i + e.getAttribute('class')); });
    [].forEach.call(s.querySelectorAll('.acc'), function (e) { var q = box(e), pad = q.height * 0.2; if (q.top + pad < b.top - 0.5 || q.bottom - pad > b.bottom + 0.5 || q.left < b.left - 0.5 || q.right > b.right + 0.5) bad.push(i + 'sign'); });
    if (lead) { var L = 0, C = 1e9; [].forEach.call(lead.querySelectorAll('path, .sig'), function (e) { L = Math.max(L, box(e).right); }); [].forEach.call(chord.querySelectorAll('.head, .acc'), function (e) { C = Math.min(C, box(e).left); }); if (C < L) bad.push(i + 'chord over the signature ' + Math.round(L - C)); }
    var ys = heads.map(function (h) { return (lines[0] - h.top - h.height / 2) / half; });
    out.push({ sym: cells[i].querySelector('.sym').textContent, pos: ys.map(function (v) { return Math.round(v); }), offPos: Math.max.apply(null, ys.map(function (v) { return Math.abs(v - Math.round(v)); })), ledgers: [].map.call(chord.querySelectorAll('.ledger'), function (l) { return Math.round((lines[0] - box(l).top) / half); }), acc: [].map.call(chord.querySelectorAll('.acc'), function (t) { return t.textContent; }), full: chord.querySelectorAll('.head.full').length, stems: chord.querySelectorAll('.stem').length });
  });
  return JSON.stringify({ bad: bad, off: Math.round(off * 100) / 100, out: out, sig: document.querySelectorAll('.lead')[0] ? document.querySelectorAll('.lead')[0].querySelectorAll('.sig').length : -1, side: document.documentElement.scrollWidth - document.documentElement.clientWidth }); })()`;

const CFGC = (n) => [['major', 0, n], ['major', 11, n], ['major', 1, n], ['major', 0, n]], WHEEL8 = [['major', 2, 4], ['minor', 11, 4], ['major', 3, 4], ['minor', 4, 4], ['major', 8, 4], ['minor', 9, 4], ['major', 6, 4], ['minor', 1, 4]];
// 1 + 4, 4 + 4, 1 + 4, 4 + 4 beats: four rows AND a first bar too short for the clef (the line of its own), the longest symbol of all (E double flat minor in G flat major) in every bar: the tallest state
const TALLEST = [1, 4, 4, 4, 1, 4, 4, 4].map((n) => ['minor', 11, n]);
for (const width of [360, 700]) for (const scheme of ['light', 'dark']) {
  const t = `${width}${scheme[0]}`, [a, b] = await Promise.all([mount(AFTER, width, scheme, t), mount(BEFORE, width, scheme, t + ' before')]);
  try {
    const both = (f) => Promise.all([f(a), f(b)]), same = { lanes: [], controls: [], cells: 0 }, h = {};
    const compare = async (what) => { const [x, y] = await both((m) => m.probe(LANES)); if (x !== y) same.lanes.push(what); same.cells += JSON.parse(x).flat().length; const [c, d] = await both((m) => m.probe(CONTROLS)); const now = older(JSON.parse(c)), was = JSON.parse(d); if (!was.length || js(now.map((e) => e[0])) !== js(was.map((e) => e[0]))) same.controls.push(`${what}: ${now.map((e) => e[0]).join(',')}`); same.wheel = Math.max(same.wheel ?? 0, now.at(-1)[2] - was.at(-1)[2]); };
    [h.freshAfter, h.freshBefore] = await both((m) => m.height()); await compare('fresh');
    let cut = [], wrong = [], off = 0, side = 0, heads = 0, worst = 0;
    const look = async (what, signs) => {
      const s = JSON.parse(await a.probe(SCORE)); off = Math.max(off, s.off); side = Math.max(side, s.side); if (s.bad.length) cut.push(`${what}: ${s.bad.join(' ')}`); if (s.sig !== Math.abs(signs)) wrong.push(`${what}: ${s.sig} signs`);
      for (const m of s.out) { const o = oracle(m.sym, signs); heads += m.pos.length; worst = Math.max(worst, m.offPos); if (js(m.pos) !== js(o.pos) || js(m.acc) !== js(o.acc.filter(Boolean)) || js(m.ledgers) !== js(o.pos.filter((p) => p < -1 && p % 2 === 0))) wrong.push(`${what} ${m.sym}: ${js(m)}`); }
      return s;
    };
    for (const [name, strip] of [['C F G C', CFGC(4)], ['eight', WHEEL8]]) {
      await both((m) => m.draw(strip)); for (const [id, signs] of KEYS) { await both((m) => m.setKey(id)); await look(`${name} key ${id}`, signs); if (['0', '6', '6g'].includes(id)) await compare(`${name} key ${id}`); }
      if (name === 'C F G C') { await a.setKey('0'); await b.setKey('0'); [h.fourBarsAfter, h.fourBarsBefore] = await both((m) => m.height()); R.check(`${t}_nameIsOneHiddenSpan`, await a.probe(`(function () { var n = document.querySelectorAll('#cs-score-name'), q = n[0].getBoundingClientRect(); return n.length + '|' + q.width + '|' + n[0].textContent + '|' + document.querySelectorAll('.scrow [aria-label], .scrow [tabindex], [title]').length; })()`), (v) => v === '1|1|Score: C major, four bars: C major whole note, F major whole note, G major whole note, C major whole note.|0', {});
        const shot = await a.page.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `four-${t}.png`), Buffer.from(shot.result.data, 'base64')); }
    }
    await both((m) => m.setKey('6g')); [h.eightAfter, h.eightBefore] = await both((m) => m.height());
    for (const n of [2, 1]) { await both((m) => m.draw(CFGC(n))); for (const id of ['0', '1', '6', '6g']) { await both((m) => m.setKey(id)); const s = await look(`${n}-beat key ${id}`, Object.fromEntries(KEYS)[id]); if (s.out.some((m) => m.stems !== 1 || m.full !== (n === 1 ? 3 : 0))) wrong.push(`${n}-beat note value`); } await compare(`${n}-beat bars`); }
    await both((m) => m.draw(TALLEST)); await look('tallest', -6); await compare('tallest'); [h.tallestAfter, h.tallestBefore] = await both((m) => m.height());
    { const shot = await a.page.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `tallest-${t}.png`), Buffer.from(shot.result.data, 'base64')); }
    const [sa, sb] = (await both((m) => m.probe(STOPS))).map((x) => JSON.parse(x)); R.check(`${t}_tabStopsAreThoseBeforePlusTheScoreButton`, older(sa).filter((x) => !sb.includes(x)).join(), (v) => v === 'cs-score', {}); R.check(`${t}_tabStopsCountAfterMinusBefore`, older(sa).length - sb.length, (v) => v === 1, { atLeast: 0 });
    { const c = JSON.parse(await a.probe(`JSON.stringify([getComputedStyle(document.querySelector('.lead path')).fill, getComputedStyle(document.body).backgroundColor])`)).map((x) => { const v = x.match(/\d+/g).slice(0, 3).map((n) => { n /= 255; return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; });
      R.check(`${t}_clefOnPaperContrast`, Math.round(((Math.max(...c) + 0.05) / (Math.min(...c) + 0.05)) * 100) / 100, (v) => v >= 4.5, { atLeast: 1 }); }
    await a.press('#cs-score'); h.tallestLaneOff = await a.height(); R.check(`${t}_laneOffHasNoScore`, await a.probe(`document.querySelectorAll('.sco, .kline').length`), (v) => v === 0, { atLeast: 0 }); await compare('lane off'); await a.press('#cs-score');
    R.check(`${t}_existingLanesDifferIn`, same.lanes.join('; '), (v) => v === '', {}); numbers[`${t}_cellsCompared`] = same.cells; R.check(`${t}_controlsMissingOrOutOfOrder`, same.controls.length, (v) => v === 0, { atLeast: 0 }); numbers[`${t}_controlsMoved`] = same.controls.slice(0, 2); numbers[`${t}_wheelLowerThanBefore1238Px`] = same.wheel;
    R.check(`${t}_measureAgainstItsBar_largestPx`, off, (v) => v <= 0.5, { atLeast: 0 }); R.check(`${t}_headsLookedAt`, heads, (v) => v >= 400, { atLeast: 1 }); R.check(`${t}_wrongPositionsSignsOrLedgers`, wrong.slice(0, 4).join('; '), (v) => v === '', {}); R.check(`${t}_headOffItsLineOrSpace_inSteps`, Math.round(worst * 1000) / 1000, (v) => v < 0.1, { atLeast: 0 });
    R.check(`${t}_cutOrOutside`, cut.slice(0, 4).join('; '), (v) => v === '', {}); R.check(`${t}_sidewaysScrollPx`, side, (v) => v <= 0, { atLeast: 0 });
    // Play: the lit measure is the lit bar
    await a.draw(CFGC(1)); await a.press('#cs-play'); const seen = []; for (let i = 0; i < 70 && seen.length < 4; i++) { const x = await a.probe(`(function () { var f = function (s) { return [].findIndex.call(document.querySelectorAll(s), function (e) { return e.classList.contains('now'); }); }; return f('button.bar') + ':' + f('.sco'); })()`); if (x !== '-1:-1' && seen[seen.length - 1] !== x) seen.push(x); await sleep(40); }
    R.check(`${t}_litBarAndLitMeasure`, seen.join(' '), (v) => v === '0:0 1:1 2:2 3:3', {}); await sleep(900); R.check(`${t}_litAfterTheEnd`, await a.probe(`document.querySelectorAll('.now').length`), (v) => v === 0, { atLeast: 0 });
    numbers[`${t}_heights`] = h; const embed = h.tallestAfter + 4; numbers[`${t}_embed`] = embed; await a.draw(TALLEST); await a.page.ev(`document.getElementById('f').style.height = '${embed}px'`); await sleep(80);
    R.check(`${t}_scrollsInItsEmbedHeightPx`, await a.probe('document.documentElement.scrollHeight - document.documentElement.clientHeight'), (v) => v <= 0, { atLeast: 0 });
    const errs = [...await a.page.ev('window.__err.slice()'), ...await b.page.ev('window.__err.slice()')]; R.check(`${t}_pageErrors`, errs.length, (v) => v === 0, { atLeast: 0 });
  } finally { a.page.close(); b.page.close(); }
}
finishMeasure({ tag: 'score-lane-1238', verdict, numbers, errors });
console.log(js(numbers)); console.log(js(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`); process.exit(ok ? 0 : 1);
