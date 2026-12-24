#!/usr/bin/env node
// 2026-12-24-1278 - THE CHORD EXPLORER (chord_explorer.html) in real headless Chrome, with the five lines the chord notes get. (1) At 11 frame widths from 280 to 900, light and dark: nothing outside the frame, no sideways scroll, no two drawn signs or heads on one another, the heights a note must give.
// (2) A real mouse: every key of the strip answers at 280 and at 700; every note of the scale's staff picks its triad; every chord of the row sounds; the dropdowns. The page does not jump while the words change. (3) The settings reach the page through the plugin's own frame and survive a theme change.
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1278 -- node scripts/dev/measure-chord-explorer-1278.mjs --vault <vault> --harness <harness.js> --out <dir>
//   (the harness: OUT=<dir>/harness.js EDITION=music ENTRY=entry-embed-hash-1268.ts node scripts/dev/browser/build.mjs)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), HARNESS = arg('--harness'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const RAW = fs.readFileSync(path.join(VAULT, 'chord/resources/html/chord_explorer.html'), 'utf8'), PAGE = RAW.replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>');
const FRAMES = [280, 300, 320, 340, 360, 400, 440, 484, 560, 700, 900], verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const LINES = { diatonic_chord: '#free&key=C&scale=major&diatonic', Chord: '#chord=major&key=C&guitar', triad: '#triad&key=C&scale=major', chord_quality: '#chord=minor&key=C', inversion: '#free&key=C&scale=major' };
/** What each frame is also measured with: the states with most ink. */
const FULL = { diatonic_chord: `press('sevenths'); chip(6)`, Chord: `pick('kind', 'dom13'); pick('tonic', '1')`, triad: `pick('tonic', '6'); chip(6)`, chord_quality: `pick('kind', 'dim7'); pick('tonic', '3')`, inversion: `[60, 61, 62, 63, 64, 65, 66].forEach(key)` };
const HELP = `window.press = function (id) { document.getElementById(id).click(); }; window.chip = function (d) { document.querySelector('#chords [data-degree="' + d + '"]').click(); }; window.pick = function (id, v) { var s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }; window.key = function (m) { document.querySelector('#strip .key[data-midi="' + m + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); }; 1`;
let page; const json = async (js) => JSON.parse(await page.ev(`JSON.stringify(${js})`));
const size = async (width, height = 620) => { await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(25); };
const theme = (value) => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
const go = async (hash) => { await page.ev(`location.hash = ${JSON.stringify(hash)}`); await page.send('Page.reload'); await sleep(300); await page.ev(HELP); };
const BOX = `(function () {
  var r = function (n) { var b = n.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, all = [].filter.call(document.querySelectorAll('#wrap button, #wrap select, #wrap label, #wrap svg, #staff .head, #staff .acc, #staff .ledger, #staff .role, #staff .clef, #strip .key, #neck .dot, .chip span, #name, #also, #where'), function (n) { return n.getClientRects().length; });
  var ink = [].map.call(document.querySelectorAll('#staff .acc, #staff .head'), r), hits = 0, wide = [].filter.call(document.querySelectorAll('.chip, button, #name, #also, #where'), function (n) { return n.scrollWidth > n.clientWidth + 1; }).length;
  for (var i = 0; i < ink.length; i++) for (var j = i + 1; j < ink.length; j++) { var a = ink[i], b = ink[j], w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w > 2 && h > 2 && w * h > 0.35 * Math.min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))) hits++; }
  return { side: document.documentElement.scrollWidth - innerWidth, body: Math.ceil(document.body.getBoundingClientRect().height), boxes: all.map(r), hits: hits, wide: wide, err: window.__err.length, state: window.__cx.state(), name: document.getElementById('name').textContent };
})()`;
const mouse = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); };
const photo = async (name, w, h) => { const r = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 2 } }); fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.data ?? r.result?.data, 'base64')); };
const middle = (sel, low = 0.5) => json(`[].map.call(document.querySelectorAll(${JSON.stringify(sel)}), function (n) { var b = n.getBoundingClientRect(); return [(b.left + b.right) / 2, b.top + b.height * ${low}, +(n.getAttribute('data-midi') || n.getAttribute('data-index') || n.getAttribute('data-degree')), b.width]; })`);
try {
  page = await openPage({ dir: os.tmpdir(), width: 700, height: 620, pageHtml: PAGE }); await sleep(300);
  // (1) the frames
  const heights = {}, full = {};
  for (const s of ['light', 'dark']) {
    await theme(s); const a = { side: 0, out: 0, boxes: 0, hits: 0, wide: 0, err: 0, at: [] };
    for (const [k, hash] of Object.entries(LINES)) for (const [into, act] of [[heights, null], [full, FULL[k]]]) {
      await go(hash); if (act) await page.ev(`${act}; 1`);
      for (const w of FRAMES) {
        await size(w); const r = await json(BOX); a.side = Math.max(a.side, r.side); a.err += r.err; a.hits += r.hits; a.wide += r.wide; if (r.hits || r.wide) a.at.push(`${k}${act ? ' full' : ''} ${w}: ${r.hits}/${r.wide}`);
        for (const b of r.boxes) { a.boxes++; if (b[0] < -0.5 || b[2] > w + 0.5 || b[1] < -0.5 || b[3] > r.body + 0.5) { a.out++; if (a.at.length < 40) a.at.push(`${k}${act ? ' full' : ''} ${w}: ${b.map(Math.round)}`); } } (into[k] ??= {})[w] = r.body;
        if (w === 280 || w === 700) await photo(`${k}${act ? '-full' : ''}-${w}-${s}`, w, r.body);
      }
    }
    say(`${s}_boxesOutsideTheFrame`, `${a.out} of ${a.boxes}`, a.out === 0 && a.boxes > 5000); say(`${s}_sidewaysScrollPx`, a.side, a.side <= 0); say(`${s}_headsAndSignsOnOneAnother`, a.hits, a.hits === 0); say(`${s}_wordsWiderThanTheirBox`, a.wide, a.wide === 0); say(`${s}_pageErrors`, a.err, a.err === 0); if (a.at.length) numbers[`${s}_where`] = a.at;
  }
  numbers.heightByFrame = heights; numbers.heightWithMostInk = full; const top = (o, k) => Math.max(...Object.values(o[k])), tall = Object.fromEntries(Object.keys(LINES).map((k) => [k, top(heights, k)])), jump = Object.fromEntries(Object.keys(LINES).map((k) => [k, Math.max(...FRAMES.map((w) => full[k][w] - heights[k][w]))])); say('tallestPx', tall, Object.values(tall).every((h) => h > 200 && h < 520)); numbers.growsByPx = jump;
  // (2) the mouse
  await theme('light');
  for (const w of [280, 700]) {
    await go(LINES.inversion); await size(w); const keys = await middle('#strip .key', 0.85), black = await middle('#strip .key', 0.3); let right = 0; const wrong = [];
    for (let i = 0; i < keys.length; i++) { const m = keys[i][2], p = [1, 3, 6, 8, 10].includes(m % 12) ? black[i] : keys[i]; await mouse(p[0], p[1]); const st = await json('window.__cx.state().picked'); if (st.length === 1 && st[0] === m) right++; else wrong.push([m, st]); await page.ev(`document.getElementById('clear').click(); 1`); }
    say(`keysAnswerAt${w}`, `${right} of ${keys.length}`, right === keys.length && right === 34); if (wrong.length) numbers[`wrongAt${w}`] = wrong; numbers[`narrowestKeyPxAt${w}`] = Math.min(...keys.map((k) => k[3]));
    await go(LINES.triad); await size(w); const spots = await middle('#staff .hit'); let ok = 0; for (const [x, y, i] of spots) { await mouse(x, y); if ((await json('window.__cx.state()')).degree === i % 7) ok++; } say(`staffNotesAnswerAt${w}`, `${ok} of ${spots.length}`, ok === 8 && spots.length === 8);
    await go(LINES.diatonic_chord); await size(w); const chips = await middle('#chords .chip'); let row = 0; const was = (await json(BOX)).body, moved = []; for (const [x, y] of chips) { await mouse(x, y); const r = await json(BOX); if (r.state.picked.length === 3) row++; moved.push(r.body - was); } say(`rowChordsAnswerAt${w}`, `${row} of ${chips.length}`, row === 7); say(`pageJumpsPxAt${w}`, Math.max(...moved.map(Math.abs)), moved.every((m) => m === 0));
  }
  await go(LINES.inversion); await size(700); const words = []; for (const m of [64, 67, 72]) { await page.ev(`key(${m}); 1`); words.push((await json(BOX)).name); } say('inversionRead', words, words[2] === 'C major/E'); await page.ev(`press('clear'); [67, 72, 76].forEach(key); 1`); say('secondInversionRead', (await json(BOX)).name, (await json(BOX)).name === 'C major/G');
  // (3) through the plugin's frame
  const probe = '<script>parent.postMessage({ probe1268: 1, hash: location.hash, heads: document.querySelectorAll("#staff .head").length, said: document.querySelector("svg") ? "" : document.body.textContent.trim().slice(0, 60), paper: getComputedStyle(document.body).backgroundColor }, "*")</script></body>';
  page.close(); fs.copyFileSync(HARNESS, path.join(OUT, 'harness.js')); page = await openPage({ dir: OUT, width: 600, height: 700, pageHtml: '<!doctype html><body><div id="host"></div><script src="/harness.js"></script></body>' }); await sleep(300);
  const widget = JSON.stringify(RAW.replace('</body>', () => probe)).replace(/<\//g, '<\\/'); await page.ev(`window.__mount(${widget}, ${JSON.stringify(LINES.triad)}, 340)`); await sleep(500); const one = await json('window.__said'); say('frameReadsItsSettings', one, one.length === 1 && one[0].hash === LINES.triad && one[0].heads === 11);
  await page.ev('window.__theme(true)'); await sleep(500); const two = await json('window.__said'); say('afterAThemeChange', two[1], two.length === 2 && two[1].hash === LINES.triad && two[1].heads === 11 && two[1].paper !== one[0].paper);
  await page.ev(`window.__mount(${widget}, '#chord=blue', 340)`); await sleep(500); const three = await json('window.__said'); say('aWrongLineSaysWhy', three[2], three.length === 3 && three[2].heads === 0 && /no chord "blue"/.test(three[2].said));
} catch (e) { errors.push(String(e?.stack ?? e)); }
page?.close?.(); finishMeasure({ tag: 'measure-1278', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
for (const [k, v] of Object.entries(numbers)) console.log(verdict[k] === undefined ? '       ' : verdict[k] ? 'true   ' : 'FALSE  ', k, JSON.stringify(v)); if (errors.length) console.log(errors);
process.exit(Object.values(verdict).every(Boolean) && !errors.length ? 0 : 1);
