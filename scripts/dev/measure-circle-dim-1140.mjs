#!/usr/bin/env node
// 2026-12-10-1140 - the circle explorer with the diminished ring (circle_of_fifths_with_diminished.html) next to the explorer as shipped (circle_of_fifths.html), in REAL headless Chrome, in the shipped mount (a sandboxed
// iframe holding the file from a blob, as the renderer does), at 360, 500 and 700 px, light and dark: the content height in every state is ONE height per width (no key; a key; each of the twelve diminished seats pressed
// by a REAL mouse click; the sixth seat's two spellings; while the scale plays); nothing scrolls sideways, nothing scrolls at its own height; every ring label lies inside the wheel's box and the frame; a press on a
// diminished seat asks the real Web Audio graph for its three notes (root, minor third, diminished fifth) and writes its sentence; REAL keys (Tab, the arrows, Enter) reach and walk the ring; the words on the rose
// seats are readable (contrast at least 4.5 in both themes); no page error. Shots at 360.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what circle-dim-measure -- node scripts/dev/measure-circle-dim-1140.mjs [--vault ~/projects/music-theory] [--out <dir>]        exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
import { pagePath } from './retired-pages.mjs';
const probeErrors = [];
countVerdicts(() => verdict); // 1142 A.2: the verdict count is printed on every exit, a crash included

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/circle-dim-1140')).replace(/^~/, os.homedir());
fs.mkdirSync(OUT, { recursive: true });
const DIR = 'circle_of_fifths/resources/html/';
const FILES = { explorer: DIR + 'circle_of_fifths.html', dim: DIR + 'circle_of_fifths_with_diminished.html' };
const SEATS = ['B°', 'F♯°', 'C♯°', 'G♯°', 'D♯°', 'A♯°', 'E♯°', 'C°', 'G°', 'D°', 'A°', 'E°'];
const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const PCS = [11, 6, 1, 8, 3, 10, 5, 0, 7, 2, 9, 4];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const INSTRUMENT = `<script>(function () {
  var A = window.AudioContext;
  window.AudioContext = class extends A { createOscillator() { var o = super.createOscillator(), s = o.start.bind(o); o.start = function (t) { parent.postMessage({ hz: o.frequency.value }, '*'); return s(t); }; return o; } };
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(file, width) {
  const served = fs.readFileSync(pagePath(path.join(VAULT, file)), 'utf8').replace('<script>', INSTRUMENT + '<script>');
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
  const key = async (k, code, vk) => { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); await sleep(60); };
  return { page, probe, press, key, height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'), hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth') };
}
// The contrast of a seat's label on its fill (WCAG), read from the computed styles.
const CONTRAST = `(function (sel) { function rgb(s) { var m = s.match(/[\\d.]+/g).map(Number); return m.slice(0, 3); } function lum(c) { var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  var g = document.querySelector(sel), f = rgb(getComputedStyle(g.querySelector('path')).fill), t = rgb(getComputedStyle(g.querySelector('text')).fill), a = lum(f), b = lum(t); return Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100; })`;
const verdict = {}, numbers = { heights: {} };
for (const width of [360, 500, 700]) for (const [which, file] of Object.entries(FILES)) {
  const g = await mount(file, width); const tag = `${which}_w${width}`; const hs = {};
  const sample = async (label) => { hs[label] = await g.height(); if ((await g.hOverflow()) > 0) verdict[`${tag}_${label}_noSidewaysScroll`] = false; };
  await sample('idle');
  await g.press('.seg.major[data-sector="0"] path'); await sample('C');
  await g.press('.seg.major[data-sector="6"] path'); await g.press('.seg.major[data-sector="6"] path'); await sample('Gb');
  if (which === 'dim') {
    const box = await g.probe(`(function () { var s = document.getElementById('wheel').getBoundingClientRect(), w = document.documentElement.clientWidth, bad = []; [].forEach.call(document.querySelectorAll('#wheel .seg text'), function (t) { var b = t.getBoundingClientRect(); if (b.left < s.left - 0.5 || b.right > s.right + 0.5 || b.top < s.top - 0.5 || b.bottom > s.bottom + 0.5 || b.left < 0 || b.right > w) bad.push(t.textContent); }); return { n: document.querySelectorAll('#wheel .seg text').length, bad: bad.join(' '), w: Math.round(s.width) }; })()`);
    verdict[`${tag}_every_ring_label_inside_the_wheel_and_the_frame (${box.n} labels: 36 names and the 12 counts, wheel ${box.w} px)${box.bad ? ': ' + box.bad : ''}`] = box.n === 48 && box.bad === '';
    numbers[`${tag}_wheelWidth`] = box.w;
    let sounds = 0, sentences = 0, outlines = 0;
    for (let k = 0; k < 12; k++) {
      await g.page.ev('window.__hz.length = 0');
      await g.press(`.seg.dim[data-sector="${k}"] path`); await sample(`dim${k}`);
      const got = (await g.page.ev('window.__hz.slice()')).map((f) => Math.round(f * 10) / 10), want = [60, 63, 66].map((m) => Math.round(hz(m + PCS[k]) * 10) / 10);
      if (want.every((w) => got.includes(w)) && got.length >= 3) sounds++;
      const st = await g.probe(`(function () { var l = document.querySelector('#wheel .dimlink'); return { text: document.getElementById('change').textContent, lit: document.querySelector('.seg.major[data-sector="${k}"]').getAttribute('class'), dim: document.querySelector('.seg.dim[data-sector="${k}"]').getAttribute('class'), link: l.getAttribute('class'), at: l.getAttribute('data-sector') }; })()`);
      if (st.text === `${SEATS[k]} is the vii° of ${KEYS[k]} major. It wants to go home to ${KEYS[k]}.`) sentences++;
      if (/\blit\b/.test(st.lit) && /\bpicked\b/.test(st.dim) && st.link === 'dimlink' && st.at === String(k)) outlines++;
    }
    verdict[`${tag}_real_clicks_on_the_12_diminished_seats_ask_the_audio_graph_for_root_minor_third_diminished_fifth (${sounds}/12)`] = sounds === 12;
    verdict[`${tag}_each_press_writes_its_sentence (${sentences}/12)`] = sentences === 12;
    verdict[`${tag}_each_press_lights_its_key_and_outlines_the_two_seats (${outlines}/12)`] = outlines === 12;
    await g.press('.seg.dim[data-sector="6"] path'); await g.press('.seg.dim[data-sector="6"] path'); await sample('dim6-twice');                  // from another key, the first press is E♯°; the second switches
    verdict[`${tag}_the_sixth_seat_pressed_again_says_F°_of_G♭`] = (await g.probe(`document.getElementById('change').textContent`)) === 'F° is the vii° of G♭ major. It wants to go home to G♭.';
    // real keys: from the Play button, Tab reaches the major ring, the minor ring and then the diminished ring; the arrows walk its 12 seats; Enter presses
    await g.probe(`(document.getElementById('play').focus(), 1)`); const stops = [];
    for (let i = 0; i < 4; i++) { await g.key('Tab', 'Tab', 9); stops.push(await g.probe(`(function () { var a = document.activeElement; return a && a.getAttribute('data-ring') ? a.getAttribute('data-ring') + a.getAttribute('data-sector') : (a ? a.id || a.tagName : ''); })()`)); }
    const at = stops.indexOf(stops.find((s) => /^dim/.test(s)));
    verdict[`${tag}_Tab_reaches_the_diminished_ring_after_the_major_and_minor_rings (${stops.join(' ')})`] = at === 2 && /^major/.test(stops[0]) && /^minor/.test(stops[1]);
    await g.probe(`(document.querySelector('.seg.dim[tabindex="0"]').focus(), 1)`);
    const seen = new Set();
    for (let i = 0; i < 12; i++) { seen.add(await g.probe(`document.activeElement.getAttribute('data-sector')`)); await g.key('ArrowRight', 'ArrowRight', 39); }
    verdict[`${tag}_the_right_arrow_walks_all_12_diminished_seats (${seen.size})`] = seen.size === 12;
    await g.page.ev('window.__hz.length = 0'); await g.probe(`(document.querySelector('.seg.dim[data-sector="1"]').focus(), 1)`); await g.key('Enter', 'Enter', 13); await sleep(150);
    verdict[`${tag}_Enter_on_F♯°_sounds_three_notes_and_says_so`] = (await g.page.ev('window.__hz.length')) >= 3 && (await g.probe(`document.getElementById('change').textContent`)) === 'F♯° is the vii° of G major. It wants to go home to G.';
    await sample('after-keys');
    for (const scheme of ['light', 'dark']) {
      await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(200);
      const plain = await g.probe(`${CONTRAST}('.seg.dim[data-sector="5"]')`), vii = await g.probe(`${CONTRAST}('.seg.dim[data-sector="1"]')`);
      numbers[`${tag}_${scheme}_contrast`] = { plain, vii };
      verdict[`${tag}_${scheme}_the_words_on_the_rose_seats_are_readable (${plain}, chosen ${vii})`] = plain >= 4.5 && vii >= 4.5;
    }
    await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  }
  await g.press('.seg.major[data-sector="0"] path'); await g.press('#play'); await sleep(450); await sample('playing'); await sleep(4000);
  const set = new Set(Object.values(hs)); numbers.heights[tag] = [...set];
  verdict[`${tag}_oneHeightInEveryState (${[...set].join(', ')} px)`] = set.size === 1;
  const tallest = Math.max(...set); numbers[`${tag}_tallest`] = tallest;
  await g.page.ev(`document.getElementById('f').style.height = '${tallest}px'`); await sleep(150);
  verdict[`${tag}_noScrollAtItsHeight`] = (await g.probe('document.documentElement.scrollHeight - document.documentElement.clientHeight')) <= 0;
  verdict[`${tag}_noPageError`] = (await g.page.ev('window.__err.length')) === 0;
  if (width === 360) {
    await g.press(which === 'dim' ? '.seg.dim[data-sector="0"] path' : '.seg.major[data-sector="0"] path');
    for (const scheme of ['light', 'dark']) { await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(200); await g.page.shot(path.join(OUT, `${which}-360-${scheme}.png`), { x: 0, y: 0, width: 360, height: tallest }); }
  }
  g.page.close();
}
finishMeasure({ tag: 'circle-dim-1140', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers)); for (const [k, v] of Object.entries(verdict)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
const ok = Object.values(verdict).length > 0 && Object.values(verdict).every((v) => v === true);
console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`);
process.exit(ok ? 0 : 1);
