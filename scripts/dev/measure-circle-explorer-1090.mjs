#!/usr/bin/env node
// 2026-12-03-1090 - the circle explorer's instrument switch (piano, guitar, mandolin, lute) in REAL headless Chrome, in the shipped mount (a sandboxed iframe holding the file from a blob, as the renderer does), at 328, 360, 400, 700 and 800 px:
// the CONTENT HEIGHT in every state (no key, each instrument with no key, a key on each instrument, both spellings of the sixth sector, while a note sounds) is ONE height per width (the embed height the wizard writes); nothing scrolls either way
// at that height; REAL mouse clicks (DevTools Input.dispatchMouseEvent at the box of each sector and button) choose the key and the instrument; the neck has the instrument's courses and the scale's dots; Play asks the real Web Audio graph
// for the notes and lights the sounding note's dots on the neck; no page error. The four instrument buttons stay on one row. Light and dark shots at 360.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what circle-explorer-measure -- node scripts/dev/measure-circle-explorer-1090.mjs [--vault ~/projects/music-theory] [--out <dir>]        exit 0 = every verdict true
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
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/circle-explorer-1090')).replace(/^~/, os.homedir());
fs.mkdirSync(OUT, { recursive: true });
const FILE = 'circle_of_fifths/resources/html/circle_of_fifths.html';
// 2026-12-17-1182 (deliberate): the notes `triads in a key` (merged into `names for triads`, which embeds no explorer) and `fun with the fifths` (deleted in 1129) are gone; the only note that embeds this file now is `walking the circle of fifths` (746, the diminished-ring variant sits in `triads and the circle of fifths`). These heights only feed the `fits` numbers below, not a verdict.
const EMBEDS = { 'chord_progressions/walking the circle of fifths': 746 };
const INSTRUMENT = `<script>(function () {
  var A = window.AudioContext;
  window.AudioContext = class extends A { createOscillator() { var o = super.createOscillator(), s = o.start.bind(o); o.start = function (t) { parent.postMessage({ hz: o.frequency.value }, '*'); return s(t); }; return o; } };
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(width) {
  const served = fs.readFileSync(path.join(VAULT, FILE), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1400px;border:0;display:block"></iframe>
<script>
  window.__hz = []; window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.hz !== undefined) window.__hz.push(d.hz); if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 20); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 1500, pageHtml: host });
  await sleep(800);
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors);
  const press = async (sel) => { const c = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); if (!c) throw new Error(`no ${sel}`); await page.click(c.x, c.y); await sleep(150); };
  return { page, probe, press, height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'), hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth') };
}
const verdict = {}, numbers = { heights: {} };
for (const width of [328, 360, 400, 700, 800]) {
  const g = await mount(width); const tag = `w${width}`; const hs = {};
  const sample = async (label) => { hs[label] = await g.height(); if ((await g.hOverflow()) > 0) verdict[`${tag}_${label}_noSidewaysScroll`] = false; };
  const neck = () => g.probe(`(function(){ var n = document.getElementById('neck'); return { off: n.getAttribute('class') === 'off', strings: n.querySelectorAll('line.nstring').length, dots: n.querySelectorAll('circle.ndot').length, tonic: n.querySelectorAll('circle.ndot.tonic').length, sounding: n.querySelectorAll('circle.ndot.sounding').length, open: [].map.call(n.querySelectorAll('text.nopen'), function (t) { return t.textContent; }).join(' '), pcs: Array.from(new Set([].map.call(n.querySelectorAll('circle.ndot'), function (d) { return +d.getAttribute('data-midi') % 12; }))).sort(function (a, b) { return a - b; }).join(' ') }; })()`);
  await sample('idlePiano');
  for (const inst of ['guitar', 'mandolin', 'lute']) { await g.press(`#inst button[data-inst="${inst}"]`); await sample(`idle-${inst}`); }
  await g.press('.seg.major[data-sector="3"] path'); await sample('A-lute');
  const lute = await neck();
  verdict[`${tag}_lute_A_major: ${lute.strings} courses, open ${lute.open}, pitch classes ${lute.pcs}`] = lute.strings === 6 && lute.open === 'G D A F C G' && lute.pcs === '1 2 4 6 8 9 11' && lute.tonic > 0 && !lute.off;
  await g.press('#inst button[data-inst="mandolin"]'); await sample('A-mandolin');
  const man = await neck();
  verdict[`${tag}_mandolin_A_major: ${man.strings} courses, open ${man.open}`] = man.strings === 4 && man.open === 'E A D G' && man.pcs === '1 2 4 6 8 9 11';
  await g.press('#inst button[data-inst="guitar"]');
  for (const k of [6, 6, 0, 11]) { await g.press(`.seg.major[data-sector="${k}"] path`); await sample(`guitar-${k}-${Object.keys(hs).length}`); }
  const gu = await neck();
  verdict[`${tag}_guitar_F_major_after_real_taps: ${gu.dots} dots, pitch classes ${gu.pcs}`] = gu.strings === 6 && gu.pcs === '0 2 4 5 7 9 10' && gu.dots > 30;
  await g.page.ev('window.__hz.length = 0'); await g.press('#play'); await sleep(450); await sample('playing-guitar');
  const playing = await neck();
  verdict[`${tag}_realClickOnPlay_asksTheAudioGraph_(${await g.page.ev('window.__hz.length')} oscillators)_and_the_neck_lights_${playing.sounding}_dots`] = (await g.page.ev('window.__hz.length')) > 0 && playing.sounding > 0;
  await sleep(4200);
  await g.press('#inst button[data-inst="piano"]'); await sample('F-piano');
  const back = await g.probe(`(function(){ return { stripOn: document.getElementById('strip').getAttribute('class') !== 'off', neckOff: document.getElementById('neck').getAttribute('class') === 'off', lit: document.querySelectorAll('.key.lit').length }; })()`);
  verdict[`${tag}_piano_again: the strip shows F major (${back.lit} keys lit), the neck is off`] = back.stripOn && back.neckOff && back.lit === 8;
  const rows = await g.probe(`(function(){ return Array.from(new Set([].map.call(document.querySelectorAll('#inst button'), function (b) { return Math.round(b.getBoundingClientRect().top); }))).length; })()`);
  verdict[`${tag}_the_four_instrument_buttons_on_one_row (${rows})`] = rows === 1;
  const set = new Set(Object.values(hs)); numbers.heights[width] = hs;
  verdict[`${tag}_oneHeightInEveryState (${[...set].join(', ')} px)`] = set.size === 1;
  const tallest = Math.max(...set);
  await g.page.ev(`document.getElementById('f').style.height = '${tallest}px'`); await sleep(150);
  verdict[`${tag}_noScrollAtItsHeight`] = (await g.probe('document.documentElement.scrollHeight - document.documentElement.clientHeight')) <= 0;
  verdict[`${tag}_noPageError`] = (await g.page.ev('window.__err.length')) === 0;
  numbers[`${tag}_tallest`] = tallest;
  for (const [note, h] of Object.entries(EMBEDS)) numbers[`${tag}_fits_${note}_(${h})`] = tallest <= h;
  if (width === 360) {
    await g.press('#inst button[data-inst="guitar"]');
    for (const scheme of ['light', 'dark']) { await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(200); await g.page.shot(path.join(OUT, `explorer-guitar-360-${scheme}.png`), { x: 0, y: 0, width: 360, height: tallest }); }
    await g.press('#inst button[data-inst="mandolin"]'); await g.page.shot(path.join(OUT, 'explorer-mandolin-360-dark.png'), { x: 0, y: 0, width: 360, height: tallest });
  }
  g.page.close();
}
finishMeasure({ tag: 'circle-explorer-1090', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers)); for (const [k, v] of Object.entries(verdict)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
const ok = Object.values(verdict).length > 0 && Object.values(verdict).every((v) => v === true);
console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`);
process.exit(ok ? 0 : 1);
