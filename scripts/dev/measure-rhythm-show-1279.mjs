#!/usr/bin/env node
// 2026-12-24-1279 - THE RHYTHM PAGE (rhythm_show.html) in real headless Chrome, with the lines the rhythm notes get. (1) At 11 frame widths from 280 to 900, light and dark: nothing outside the frame, no sideways scroll, no two boxes of the grid on one another, the heights a note must give; the same with `&locked`.
// (2) A real mouse on every cell and dot, at 280 and 700; Play walks the steps in order at the line's tempo. (3) The settings reach the page through the plugin's own frame and survive a theme change.
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1279 -- node scripts/dev/measure-rhythm-show-1279.mjs --vault <vault> --harness <harness.js> --out <dir>
//   (the harness: OUT=<dir>/harness.js EDITION=music ENTRY=entry-embed-hash-1268.ts node scripts/dev/browser/build.mjs)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { rhythmLine } from './make-rhythm-show.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), HARNESS = arg('--harness'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const RAW = fs.readFileSync(path.join(VAULT, 'music_instruments/resources/html/rhythm_show.html'), 'utf8'), PAGE = RAW.replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>');
const lineOf = (n) => rhythmLine(JSON.parse(/```json\n([\s\S]*?)```/.exec(fs.readFileSync(path.resolve(import.meta.dirname, `../../test/fixtures/removed-notes/music-theory/rhythm_data/rhythm_pattern_${n}.md`), 'utf8'))[1]));
const FRAMES = [280, 300, 320, 340, 360, 400, 440, 484, 560, 700, 900], verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const LINES = { tresillo: lineOf('tresillo'), hemiola: lineOf('hemiola'), bell: lineOf('bell_12_8'), clave: lineOf('clave_son_3_2'), clave_circle: `${lineOf('clave_son_3_2')}&view=circle`, tha: lineOf('tha_dhi_gi_na_thom') };
for (const k of Object.keys(LINES)) LINES[`${k}_locked`] = `${LINES[k]}&locked`;
let page; const json = async (js) => JSON.parse(await page.ev(`JSON.stringify(${js})`));
const size = async (width, height = 760) => { await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(25); };
const theme = (value) => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
const go = async (hash) => { await page.ev(`location.hash = ${JSON.stringify(hash)}`); await page.send('Page.reload'); await sleep(300); };
const BOX = `(function () {
  var r = function (n) { var b = n.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, seen = function (n) { return n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden' && !n.closest('.sr-only'); }, all = [].filter.call(document.querySelectorAll('#wrap button, #wrap select, #wrap input, #wrap .val, #wrap .step-pos, #circle, #circle .dot, #circle .step-label, #circle .tick'), seen);
  var cells = [].filter.call(document.querySelectorAll('.step, .transport > *, .rhythm-tools > *, .mini-btn, .row-pick'), seen).map(r), hits = 0; for (var i = 0; i < cells.length; i++) for (var j = i + 1; j < cells.length; j++) { var a = cells[i], b = cells[j]; if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.6 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.6) hits++; }
  return { side: document.documentElement.scrollWidth - innerWidth, body: Math.ceil(document.body.getBoundingClientRect().height), boxes: all.map(r), hits: hits, err: window.__err.length, data: JSON.stringify(window.__rs.data()), step: Math.min.apply(null, [].filter.call(document.querySelectorAll('.step'), seen).map(function (n) { return n.getBoundingClientRect().width; }).concat(999)) };
})()`;
const mouse = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); };
const photo = async (name, w, h) => { const r = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 2 } }); fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.data ?? r.result?.data, 'base64')); };
const middle = (sel) => json(`[].filter.call(document.querySelectorAll(${JSON.stringify(sel)}), function (n) { return n.getClientRects().length; }).map(function (n) { var b = n.getBoundingClientRect(); return [(b.left + b.right) / 2, (b.top + b.bottom) / 2]; })`);
try {
  page = await openPage({ dir: os.tmpdir(), width: 700, height: 760, pageHtml: PAGE }); await sleep(300); const heights = {}, narrow = {};
  for (const s of ['light', 'dark']) {
    await theme(s); const a = { side: 0, out: 0, boxes: 0, hits: 0, err: 0, at: [] };
    for (const [k, hash] of Object.entries(LINES)) { await go(hash); for (const w of FRAMES) {
      await size(w); const r = await json(BOX); a.side = Math.max(a.side, r.side); a.err += r.err; a.hits += r.hits; if (r.hits) a.at.push(`${k} ${w}: ${r.hits} on one another`);
      for (const b of r.boxes) { a.boxes++; if (b[0] < -0.5 || b[2] > w + 0.5 || b[1] < -0.5 || b[3] > r.body + 0.5) { a.out++; if (a.at.length < 30) a.at.push(`${k} ${w}: ${b.map(Math.round)}`); } } (heights[k] ??= {})[w] = r.body; if (r.step < 999) (narrow[k] ??= {})[w] = Math.round(r.step * 10) / 10;
      if (w === 280 || w === 700) await photo(`${k}-${w}-${s}`, w, r.body);
    } }
    say(`${s}_boxesOutsideTheFrame`, `${a.out} of ${a.boxes}`, a.out === 0 && a.boxes > 3000); say(`${s}_sidewaysScrollPx`, a.side, a.side <= 0); say(`${s}_boxesOnOneAnother`, a.hits, a.hits === 0); say(`${s}_pageErrors`, a.err, a.err === 0); if (a.at.length) numbers[`${s}_where`] = a.at;
  }
  numbers.heightByFrame = heights; numbers.stepWidthAt280 = Object.fromEntries(Object.entries(narrow).map(([k, v]) => [k, v[280]])); const top = Object.fromEntries(Object.keys(LINES).map((k) => [k, Math.max(...Object.values(heights[k]))])); say('tallestPx', top, Object.values(top).every((h) => h > 60 && h < 700)); say('narrowestStepPx', Math.min(...Object.values(numbers.stepWidthAt280)), Math.min(...Object.values(numbers.stepWidthAt280)) >= 10);
  await theme('light');
  for (const w of [280, 700]) for (const [k, sel] of [['tha', '.step'], ['hemiola', '.step'], ['clave_circle', '#circle .cell .target'], ['tha_locked', '.step'], ['clave_circle_locked', '#circle .cell .target']]) {
    await go(LINES[k]); await size(w); const spots = await middle(sel), was = (await json(BOX)).data; let changed = 0; for (const [x, y] of spots) { await mouse(x, y); const r = (await json(BOX)).data; if (r !== was) changed++; await mouse(x, y); if ((await json(BOX)).data !== was) await page.ev(`document.getElementById('bReset').click(); 1`); }
    say(`${k}_pressesThatChangeAt${w}`, `${changed} of ${spots.length}`, spots.length >= 16 && changed === (/locked/.test(k) ? 0 : spots.length));
  }
  await go(LINES.tresillo); await size(700); const b = (await middle('#bPlay'))[0]; await page.ev(`(function () { window.__walk = []; new MutationObserver(function () { var t = document.getElementById('stepPos').textContent; if (/^\\d/.test(t)) window.__walk.push([parseInt(t, 10), performance.now()]); }).observe(document.getElementById('stepPos'), { childList: true, characterData: true, subtree: true }); return 1; })()`);
  await mouse(b[0], b[1]); await sleep(4200); await mouse(b[0], b[1]); const walk = await json('window.__walk'), order = walk.map((x) => x[0]), pace = (walk.at(-1)[1] - walk[0][1]) / (walk.length - 1); say('playWalksTheStepsInOrder', order.join(' '), order.length > 20 && order.every((n, i) => n === (i % 16) + 1)); say('msPerStepAt100', Math.round(pace * 10) / 10, Math.abs(pace - 150) < 4);
  const probe = '<script>parent.postMessage({ probe1268: 1, hash: location.hash, heads: document.querySelectorAll(".step.on").length, said: document.querySelector("svg") ? "" : document.body.textContent.trim().slice(0, 60), paper: getComputedStyle(document.body).backgroundColor }, "*")</script></body>';
  page.close(); fs.copyFileSync(HARNESS, path.join(OUT, 'harness.js')); page = await openPage({ dir: OUT, width: 600, height: 700, pageHtml: '<!doctype html><body><div id="host"></div><script src="/harness.js"></script></body>' }); await sleep(300);
  const widget = JSON.stringify(RAW.replace('</body>', () => probe)).replace(/<\//g, '<\\/'); await page.ev(`window.__mount(${widget}, ${JSON.stringify(LINES.hemiola)}, 340)`); await sleep(500); const one = await json('window.__said'); say('frameReadsItsSettings', one, one.length === 1 && one[0].heads === 5);
  await page.ev('window.__theme(true)'); await sleep(500); const two = await json('window.__said'); say('afterAThemeChange', two[1], two.length === 2 && two[1].heads === 5 && two[1].paper !== one[0].paper); await page.ev(`window.__mount(${widget}, '#meter=7/8&kick=x', 340)`); await sleep(500); const three = await json('window.__said'); say('aWrongLineSaysWhy', three[2], three.length === 3 && three[2].heads === 0 && /no meter "7\/8"/.test(three[2].said));
} catch (e) { errors.push(String(e?.stack ?? e)); }
page?.close?.(); finishMeasure({ tag: 'measure-1279', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
for (const [k, v] of Object.entries(numbers)) console.log(verdict[k] === undefined ? '       ' : verdict[k] ? 'true   ' : 'FALSE  ', k, JSON.stringify(v)); if (errors.length) console.log(errors);
process.exit(Object.values(verdict).every(Boolean) && !errors.length ? 0 : 1);
