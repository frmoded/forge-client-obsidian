#!/usr/bin/env node
// 2026-12-20-1226: the wheel's box is 348 wide (the grey ring adds 24 on every side): a user point x is at left + (x + 24) * k, k = width / 348
// 2026-12-10-1139 (Part A2) - the FREE progression gadget (chord_progressions/resources/html/progression_free_on_the_wheel.html: no key, the 24 seats of the wheel are the chords) in REAL Chrome (CDP), the page in a sandboxed iframe as the plugin
// shows it, at 360 / 500 / 700 px (--widths), light and dark:
//  - the page's height in every state (the three presets, 20 Random presses, the worst lists: 8 chords on one seat, 8 different minor chords, two chords, an unreadable list) - the plugin sizes the frame to the content, so these are
//    the numbers the frame follows; one height in every state is the verdict (as the four key variants); no sideways scroll; no vertical scroll at its own height;
//  - every mark drawn in the ring and sector the page says; the words' contrast >= 4.5; no aria-label and no title anywhere in the page, before or after the interactions;
//  - a REAL mouse drag (CDP mouse events) of step 1 onto C minor (inner ring, sector 9) and onto F sharp (middle ring, sector 6): seats no key of C has; a drop on no seat snaps back;
//  - REAL arrow keys on a focused mark walk to the next seat of the 24 and back; Play sounds three notes a chord and lights the marks in order; Random is silent and keeps the number of steps, with no equal neighbours.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-progression-free-1139.mjs [--vault ~/projects/music-theory] [--out <dir>] [--widths 360,500,700]        exit 0 = every verdict true
// A heavy run (cdp.mjs takes the heavy lock and the memory guard): one at a time. Shots: <out>/free-<width>-<theme>.png.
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
const VAULT = expand(arg('--vault', '~/projects/music-theory')), OUT = expand(arg('--out', '~/.forge-mem-evidence/measure/progression-free-1139'));
const WIDTHS = arg('--widths', '360,500,700').split(',').map(Number);
fs.mkdirSync(OUT, { recursive: true });
const FILE = 'chord_progressions/resources/html/progression_free_on_the_wheel.html';
const ALL24 = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m', 'D♯m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm'];
const INSTRUMENT = `<script>(function () {
  var A = window.AudioContext;
  window.AudioContext = class extends A { createOscillator() { var o = super.createOscillator(), s = o.start.bind(o); o.start = function (t) { parent.postMessage({ hz: o.frequency.value, t: t }, '*'); return s(t); }; return o; } }
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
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
  const setScheme = async (scheme) => { await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150); };
  const press = async (sel) => { const c = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); await page.click(c.x, c.y); await sleep(120); };
  const key = async (k, code, vk) => { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); await sleep(60); };
  return { page, probe, setScheme, press, key, height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'), hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'),
    vScroll: () => probe('document.documentElement.scrollHeight - document.documentElement.clientHeight'), setHeight: (h) => page.ev(`document.getElementById('f').style.height = '${h}px'`), errs: () => page.ev('window.__err.slice()'),
    hz: () => page.ev('window.__hz.slice()'), clearHz: () => page.ev('window.__hz.length = 0') };
}
/** What Chrome draws, as numbers (the iframe sits at 0,0). */
const LOOK = `(function () {
  var wheel = document.getElementById('wheel'), wr = wheel.getBoundingClientRect(), k = wr.width / 348, out = { marks: [], chords: document.getElementById('chords').textContent, prog: document.getElementById('prog').value, own: document.getElementById('own').value, wheel: { left: wr.left, top: wr.top, k: k } };
  function rgb(s) { var m = /rgba?\\(([^)]+)\\)/.exec(s); if (!m) return null; var p = m[1].split(/[ ,\\/]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) {
    var c = g.querySelector('.dot'), b = c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, dx = cx - (wr.left + wr.width / 2), dy = cy - (wr.top + wr.height / 2), r = Math.sqrt(dx * dx + dy * dy) / k, ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
    out.marks.push({ chord: g.getAttribute('data-numeral'), says: g.getAttribute('data-ring') + g.getAttribute('data-sector'), drawn: (r > 100 ? 'major' : 'minor') + (Math.round(ang / 30) % 12), cx: cx, cy: cy, cls: g.getAttribute('class') });
  });
  function bgOf(e) { for (var n = e; n && n.nodeType === 1; n = n.parentNode) { var c = rgb(getComputedStyle(n).backgroundColor); if (c && c.a > 0.99) return c; } return rgb(getComputedStyle(document.body).backgroundColor); }
  function lum(c) { function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  out.contrast = 99; Array.prototype.forEach.call(document.querySelectorAll('label, select, input, button, #chords'), function (e) { var b = e.getBoundingClientRect(); if (b.width === 0 || e.disabled) return; out.contrast = Math.min(out.contrast, Math.round(ratio(rgb(getComputedStyle(e).color), bgOf(e)) * 100) / 100); });
  out.tooltips = document.querySelectorAll('[aria-label], [title]').length; out.lit = document.querySelectorAll('#marks .mark.now').length; out.active = document.activeElement && document.activeElement.getAttribute('data-step');
  return out;
})()`;
const PICK = (id) => `(function () { var p = document.getElementById('prog'); p.value = ${JSON.stringify(id)}; p.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`;
const TYPE = (text) => `(function () { var o = document.getElementById('own'); o.value = ${JSON.stringify(text)}; o.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`;
const near = (a, b, t) => Math.hypot(a.x - b.x, a.y - b.y) <= t;
const seatXY = (look, ring, sector) => { const r = ring === 'major' ? 122 : 80, t = (sector * 30 - 90) * Math.PI / 180; return { x: look.wheel.left + (174 + r * Math.cos(t)) * look.wheel.k, y: look.wheel.top + (174 + r * Math.sin(t)) * look.wheel.k }; };
const STATES = [['preset', 'C-Am-F-G'], ['preset', 'C-E♭-B♭-F'], ['preset', 'Am-G-F-E'], ['typed', 'C C C C C C C C'], ['typed', 'C♯m D♯m G♯m F♯m B♭m E♭ A♭ D♭'], ['typed', 'C G'], ['typed', 'C Xyzzy'], ['typed', 'C Bdim']];

const verdict = {}, numbers = { heights: {}, contrast: {} };
for (const width of WIDTHS) {
  const g = await mount(width), tag = `w${width}`, hs = new Set(), first = {}; let hscroll = 0, placeOk = true, contrast = 99, tooltips = 0;
  verdict[`${tag}_loadsWithoutErrors`] = (await g.errs()).length === 0;
  for (const scheme of ['light', 'dark']) {
    await g.setScheme(scheme);
    for (const [kind, v] of STATES) {
      await g.probe(kind === 'preset' ? PICK(v) : TYPE(v)); const look = await g.probe(LOOK), h = await g.height(); hs.add(h); first[h] ??= `${scheme} ${v}`; hscroll = Math.max(hscroll, await g.hOverflow());
      if (look.marks.some((m) => m.says !== m.drawn)) placeOk = false; contrast = Math.min(contrast, look.contrast); tooltips += look.tooltips;
    }
    await g.probe(PICK('C-Am-F-G'));
    for (let i = 0; i < 10; i++) { await g.press('#random'); const look = await g.probe(LOOK), h = await g.height(); hs.add(h); first[h] ??= `${scheme} random ${look.own}`; hscroll = Math.max(hscroll, await g.hOverflow()); if (look.marks.some((m) => m.says !== m.drawn)) placeOk = false; }
    await g.probe(PICK('C-Am-F-G')); await g.page.shot(path.join(OUT, `free-${width}-${scheme}.png`));
  }
  await g.setScheme('light');
  numbers.heights[tag] = [...hs].sort((a, b) => a - b); numbers[`${tag}_heightFirstSeenIn`] = first; numbers.contrast[tag] = contrast;
  verdict[`${tag}_oneHeightInEveryState`] = hs.size === 1; verdict[`${tag}_noHorizontalScroll`] = hscroll <= 0; verdict[`${tag}_everyMarkDrawnInTheSectorThePageSays`] = placeOk; verdict[`${tag}_contrastAtLeast4_5`] = contrast >= 4.5; verdict[`${tag}_noAriaLabelNoTitle`] = tooltips === 0;
  const h0 = Math.max(...hs); await g.setHeight(h0); verdict[`${tag}_noVerticalScrollAtItsOwnHeight`] = (await g.vScroll()) <= 0; await g.setHeight(900);
  // ---- real mouse: step 1 (C) onto C minor (inner ring, sector 9), then onto F sharp (outer, 6): seats no key of C has; then onto the middle: it snaps back
  const P = g.page, drag = async (step, to) => {
    const look = await g.probe(LOOK), from = look.marks[step];
    await P.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.cx, y: from.cy }); await P.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: from.cx, y: from.cy, button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 8; i++) { await P.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.cx + (to.x - from.cx) * i / 8, y: from.cy + (to.y - from.cy) * i / 8, button: 'left', buttons: 1 }); await sleep(20); }
    const mid = await g.probe(LOOK); await P.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: to.y, button: 'left', buttons: 0, clickCount: 1 }); await sleep(120);
    return { mid, after: await g.probe(LOOK) };
  };
  await g.probe(PICK('C-Am-F-G')); let base = await g.probe(LOOK);
  let d = await drag(0, seatXY(base, 'minor', 9)); verdict[`${tag}_mouseDrag_ontoCminor`] = d.after.marks[0].chord === 'Cm' && d.after.marks[0].says === 'minor9' && d.after.own === 'Cm Am F G' && /drag/.test(d.mid.marks[0].cls) && near({ x: d.mid.marks[0].cx, y: d.mid.marks[0].cy }, seatXY(base, 'minor', 9), 3);
  d = await drag(0, seatXY(base, 'major', 6)); verdict[`${tag}_mouseDrag_ontoFsharp`] = d.after.marks[0].chord === 'F♯' && d.after.marks[0].says === 'major6';
  d = await drag(0, { x: base.wheel.left + 174 * base.wheel.k, y: base.wheel.top + 174 * base.wheel.k }); verdict[`${tag}_mouseDrag_offTheRingsSnapsBack`] = d.after.marks[0].chord === 'F♯';
  // ---- real keys: focus step 1, ArrowRight walks to the next of the 24, ArrowLeft back
  await g.probe(PICK('C-Am-F-G')); await g.probe(`document.querySelector('#marks .mark').focus()`);
  await g.key('ArrowRight', 'ArrowRight', 39); let k1 = await g.probe(LOOK); await g.key('ArrowLeft', 'ArrowLeft', 37); const k2 = await g.probe(LOOK); await g.key('ArrowLeft', 'ArrowLeft', 37); const k3 = await g.probe(LOOK);
  verdict[`${tag}_keys_rightLeftWalkThe24`] = k1.marks[0].chord === 'G' && k1.active === '1' && k2.marks[0].chord === 'C' && k3.marks[0].chord === 'Am' && k3.marks[0].says === 'minor0';
  // ---- Random: silent, same number of steps, no equal neighbours, every chord one of the 24
  await g.probe(PICK('C-Am-F-G')); await g.clearHz(); let rOk = true;
  for (let i = 0; i < 20; i++) { await g.press('#random'); const l = await g.probe(LOOK), c = l.marks.map((m) => m.chord); if (c.length !== 4 || c.some((x, j) => !ALL24.includes(x) || (j > 0 && x === c[j - 1]))) rOk = false; }
  verdict[`${tag}_random_sameLengthNoEqualNeighboursAllFromThe24`] = rOk; verdict[`${tag}_random_silent`] = (await g.hz()).length === 0;
  // ---- Play: three notes a chord, the marks light in order; Stop clears
  await g.probe(PICK('C-Am-F-G')); await g.clearHz(); await g.press('#play'); const seen = [];
  for (let i = 0; i < 60; i++) { await sleep(100); const s = await g.probe(`(function(){ var m = document.querySelector('#marks .mark.now'); return m ? m.getAttribute('data-step') : ''; })()`); if (s && seen.at(-1) !== s) seen.push(s); }
  verdict[`${tag}_playLightsTheMarksInOrder`] = seen.join('') === '1234'; verdict[`${tag}_playSoundsThreeNotesAChord`] = (await g.hz()).length >= 12;
  await g.press('#play'); await sleep(500); await g.press('#stop'); verdict[`${tag}_stopClearsTheLight`] = (await g.probe(LOOK)).lit === 0;
  verdict[`${tag}_noTooltipAfterTheInteractions`] = (await g.probe(LOOK)).tooltips === 0; verdict[`${tag}_noPageErrors`] = (await g.errs()).length === 0;
  P.close();
}
finishMeasure({ tag: 'progression-free-1139', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers)); console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`); process.exit(ok ? 0 : 1);
