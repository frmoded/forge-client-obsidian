// 2026-12-24-1280 - "Copy as lane" on the Time board (circle_to_score.html), in real headless Chrome, before and after. Frame widths 280 to 900, light and dark: the new button whole, in the frame, on no other button; every other control, the wheel and the bars the size they were; how high the page is in its tallest states
// against the note's frame; and the copy by a real click inside the plugin's sandbox flags, read back by the lane's own reader. A verdict names its number (standing answer 3).
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1280 -- node scripts/dev/measure-copy-as-lane-1280.mjs --before <the page before> --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { lnRead } from '../../src/chord-lane-core.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve((i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const VAULT = arg('--vault', '~/projects/music-theory'), OUT = arg('--out', '~/.forge-mem-evidence/1280/m'), BEFORE = arg('--before', '~/.forge-mem-evidence/1280/circle_to_score.before.html'), PAGE = path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html');
fs.mkdirSync(OUT, { recursive: true });
const verdict = {}, numbers = {}, errors = []; countVerdicts(() => verdict);
const say = (name, ok, n) => { numbers[name] = n; verdict[name] = ok; console.log(`${ok ? 'true  ' : 'FALSE '} ${name}: ${JSON.stringify(n)}`); };
const MOUNT = '  mount($("app"), { ask: true });', WIDTHS = []; for (let w = 280; w <= 500; w += 10) WIDTHS.push(w); WIDTHS.push(296, 304, 306, 308, 312, 560, 600, 620, 640, 660, 680, 700, 720, 740, 760, 800, 840, 900);
const WATCH = '<script>window.__err = []; window.addEventListener("error", function (e) { window.__err.push(e.message); });</script>';
const load = async (file) => { const h = fs.readFileSync(file, 'utf8').replace(MOUNT, '  window.__b = mount($("app"), { ask: true });').replace('<script>', WATCH + '<script>'); if (!h.includes('window.__b = mount')) throw new Error('the mount line was not found'); const p = await openPage({ dir: OUT, width: 900, height: 2300, pageHtml: h }); await sleep(500); return p; };
const seat = (n, i) => ({ seat: { ring: i % 3 ? 'major' : 'minor', sector: (i * 5 + 11) % 12 }, beats: n }), BOARDS = [[4, 4, 4, 4], [1, 4, 4, 4, 1, 4, 4, 4], [4, 4, 4, 4, 4, 4, 4, 4], [2, 2, 2, 2, 2, 1, 1, 2]].map((b) => b.map(seat));
const a = await load(PAGE), b = await load(BEFORE), H = 'Math.ceil(document.body.getBoundingClientRect().height)';
const look = (open) => `(function () { var X = function (e) { var r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, was = document.execCommand; document.execCommand = function () { return false; }; ${open ? `document.getElementById('${open}').click();` : ''} document.execCommand = was;
  return JSON.stringify({ h: ${H}, side: document.documentElement.scrollWidth - document.documentElement.clientWidth, buttons: [].slice.call(document.querySelectorAll('#app .fields button, #app .fields select, #app .fields input')).filter(function (e) { return e.getClientRects().length; }).map(function (e) { return [e.id || e.className + e.textContent, X(e), e.scrollWidth - e.clientWidth]; }),
    rest: ['cs-wheel', 'cs-strip', 'readout'].map(function (id) { var r = X(document.getElementById(id)); return [r[0], r[2] - r[0], r[3] - r[1]].map(function (v) { return Math.round(v * 10) / 10; }); }) }); })()`;
const NOTED = await b.ev(`!!document.getElementById('cs-copy')`);          // 2026-12-29-1321: a page before without "Copy as note"
const LANED = await b.ev(`!!document.getElementById('cs-lane')`);          // 2026-12-25-1301: "Copy as note" is gone from the page; the page before may be one with both buttons
let boxes = 0, over = [], out = [], cut = [], moved = [], side = 0, tallBefore = 0, tallAfter = 0; const grew = {};
for (const dark of [false, true]) { for (const p of [a, b]) await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
  for (const w of [...new Set(WIDTHS)].sort((x, y) => x - y)) { for (const p of [a, b]) await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 2300, deviceScaleFactor: 1, mobile: false }); await sleep(30); let max = 0, was = 0;
    for (const bars of BOARDS) { const put = `window.__b.setBars(${JSON.stringify(bars)}); 1`; await a.ev(put); await b.ev(put);
      const shut = JSON.parse(await a.ev(look(''))), old = JSON.parse(await b.ev(look(''))), lane = JSON.parse(await a.ev(look('cs-lane'))), oldNote = NOTED ? JSON.parse(await b.ev(look('cs-copy'))) : old, oldLane = LANED ? JSON.parse(await b.ev(look('cs-lane'))) : oldNote;
      if (JSON.stringify(shut.rest) !== JSON.stringify(old.rest)) moved.push(`${w}`); max = Math.max(max, shut.h, lane.h); was = Math.max(was, old.h, oldNote.h, oldLane.h); side = Math.max(side, shut.side, lane.side);
      const now = new Map(shut.buttons.map((x) => [x[0], x])); for (const [id, r] of old.buttons) { if (id === 'cs-copy') continue; const n = now.get(id); if (!n || Math.abs(n[1][2] - n[1][0] - r[2] + r[0]) > 0.1 || Math.abs(n[1][3] - n[1][1] - r[3] + r[1]) > 0.1) moved.push(`${id} at ${w}`); }
      shut.buttons.forEach(([id, r, c], i) => { boxes++; if (r[0] < 0 || r[2] > w) out.push(`${id} at ${w}`); if (id === 'cs-lane' && c > 0) cut.push(w); shut.buttons.slice(i + 1).forEach(([id2, q]) => { if (r[0] < q[2] - 0.5 && q[0] < r[2] - 0.5 && r[1] < q[3] - 0.5 && q[1] < r[3] - 0.5) over.push(`${id}/${id2} at ${w}`); }); }); }
    if (max !== was) grew[w] = max - was; tallBefore = Math.max(tallBefore, was); tallAfter = Math.max(tallAfter, max); }
}
say('no control on another, none outside the frame, the new button\'s words whole', boxes > 0 && !over.length && !out.length && !cut.length, { boxes, over: over.slice(0, 5), out: out.slice(0, 5), cut: cut.slice(0, 5) }); say('nothing sideways', side <= 0, side); say('every other control, the wheel, the bars and the readout are the size they were', !moved.length, { moved: moved.slice(0, 6) });
const note = +/circle_to_score\.html\n(\d+)/.exec(fs.readFileSync(path.join(VAULT, 'chord_progressions/drawing a progression on the wheel.md'), 'utf8'))[1]; say('the note\'s frame is as high as the page needs in its tallest state', tallAfter > 0 && tallAfter <= note, { note, before: tallBefore, after: tallAfter, higherAt: grew });
for (const [w, dark] of [[280, false], [360, true], [480, false], [700, true], [900, false]]) { await a.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1100, deviceScaleFactor: 1, mobile: false }); await a.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] }); await a.ev(`window.__b.setBars(${JSON.stringify(BOARDS[0])}); document.getElementById('cs-lane').click(); window.scrollTo(0, 0); 1`); await sleep(120); await a.shot(path.join(OUT, `lane-${w}${dark ? '-dark' : ''}.png`)); }
errors.push(...JSON.parse(await a.ev('JSON.stringify(window.__err)'))); a.close(); b.close();
{ // ---- the copy, by a real click, in a frame with the plugin's and the site's sandbox flags ----
  const html = fs.readFileSync(PAGE, 'utf8').replace(MOUNT, '  mount($("app"), { ask: true, key: "6g", tempo: 90, bars: [{ seat: { ring: "major", sector: 6 }, beats: 4 }, { seat: { ring: "minor", sector: 8 }, beats: 2 }] });');
  const spy = '<script>addEventListener("copy",function(e){var t=document.getElementById("cs-note");window.__c=t.value.slice(t.selectionStart,t.selectionEnd);e.preventDefault()});addEventListener("click",function(){setTimeout(function(){parent.postMessage({said:document.getElementById("cs-copied").textContent,text:window.__c||""},"*")},50)});setTimeout(function(){var r=document.getElementById("cs-lane").getBoundingClientRect();parent.postMessage({x:r.left+r.width/2,y:r.top+r.height/2},"*")},600)<\/script>';
  const host = '<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><iframe id="f" sandbox="allow-scripts" style="border:0;width:700px;height:1900px"></iframe><script>window.got=[];addEventListener("message",function(e){got.push(e.data)});f.src=URL.createObjectURL(new Blob([' + JSON.stringify(html.slice(0, html.lastIndexOf('</body>')) + spy + '</body></html>').replace(/<\//g, '<\\/') + '],{type:"text/html"}))</script>';
  const p = await openPage({ dir: OUT, width: 700, height: 1900, pageHtml: host }); await sleep(1500); const spot = JSON.parse(await p.ev('JSON.stringify(got.find(function (g) { return g && g.x; }) || null)')); await p.click(spot.x, spot.y); await sleep(600);
  const got = JSON.parse(await p.ev('JSON.stringify(got.find(function (g) { return g && g.said !== undefined; }) || null)')), lane = got ? lnRead(got.text) : { ok: false };
  say('a real click copies the whole lane in the sandboxed frame', lane.ok && lane.lane.key === 'Gb major' && lane.lane.tempo_bpm === 90 && lane.lane.chords.length === 2 && got.said.startsWith('Copied'), { said: got?.said, lane: lane.lane?.chords ?? null }); p.close();
}
verdict['no error on the page'] = errors.length === 0; numbers['no error on the page'] = errors.length; finishMeasure({ tag: '1280', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(errors.join('\n')); process.exit(ok ? 0 : 1);
