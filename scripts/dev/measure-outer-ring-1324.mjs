#!/usr/bin/env node
// 2026-12-29-1324 - THE OUTER RING on the wheels of two exercises, neighbours and hear the distance, in real headless Chrome with real mouse presses, before against after, 216 to 700 px, light and dark: twelve pale seats all inside the frame; a press on one reaches nothing; the names and the counts of the wheel do not touch
// each other; nothing is cut; the wheel keeps its size where there is room; the seats and words are the same; and every height, at the start and at the end of an exercise.
//   node scripts/dev/drain-run.mjs --cap-min 6 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1324 -- node scripts/dev/measure-outer-ring-1324.mjs --vault <vault> --old <folder with the two pages before 1324> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OLD = arg('--old'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; }, WIDTHS = [216, 252, 280, 360, 484, 700], PAGES = ['neighbours', 'hear_distance'];
const HOOK = '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); }); window.__earRandom = function () { return 0.5; };</script>', send = (f) => (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f, 'utf8').replace('<script>', `${HOOK}<script>`)); };
const routes = {}; for (const p of PAGES) { routes[`GET /new-${p}.html`] = send(path.join(VAULT, `circle_of_fifths/resources/html/circle_exercise_${p}.html`)); routes[`GET /old-${p}.html`] = send(path.join(OLD, `circle_exercise_${p}.html`)); }
const page = await openPage({ scrollbars: true, dir: OUT, width: 900, height: 1200, pageHtml: '<!doctype html><title>x</title>', routes }), json = async (js) => JSON.parse(await page.ev(`JSON.stringify(${js})`)), origin = await page.ev('location.origin');
const size = (width, dark) => Promise.all([page.send('Emulation.setDeviceMetricsOverride', { width, height: 1200, deviceScaleFactor: 2, mobile: false }), page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] })]);
const open = async (what) => { await page.send('Page.navigate', { url: `${origin}/${what}.html` }); for (let i = 0; i < 100; i++) { await sleep(20); if (await page.ev(`document.readyState === 'complete' && location.pathname === '/${what}.html' && document.querySelectorAll('g.seg').length > 0`)) return; } throw new Error(`not loaded: ${what}`); };
const press = async (js) => { const [x, y] = await json(`(function () { var b = ${js}.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`); for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(20); };
const seat = (r, k) => `document.querySelector('#wheel g.seg.${r}[data-sector="${k}"] path')`;
const LOOK = `(function () {
  var w = document.getElementById('wheel'), W = document.documentElement.clientWidth, box = function (e) { var b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, all = function (s) { return [].slice.call(w.querySelectorAll(s)); };
  var ink = all('text').filter(function (t) { return t.textContent; }).map(function (t) { return { t: t.textContent, b: box(t) }; }), touch = [], ring = all('g.seg.aug path').map(box);
  ink.forEach(function (a, i) { ink.slice(i + 1).forEach(function (c) { if (Math.min(a.b[2], c.b[2]) - Math.max(a.b[0], c.b[0]) > 0.5 && Math.min(a.b[3], c.b[3]) - Math.max(a.b[1], c.b[1]) > 0.5) touch.push(a.t + ' / ' + c.t); }); });
  return { high: Math.ceil(document.body.getBoundingClientRect().height), side: document.documentElement.scrollWidth - W, ring: ring.length, out: ring.filter(function (b) { return b[0] < -0.5 || b[2] > W + 0.5; }).length, fill: ring.length ? getComputedStyle(w.querySelector('g.seg.aug path')).fill : '', touch: touch, counts: all('text.count').length,
    key: Math.round((box(w.querySelector('g.seg.major[data-sector="0"] path'))[2] - box(w.querySelector('g.seg.major[data-sector="0"] path'))[0]) * 10) / 10, words: document.querySelector('.wrap').innerText.replace(/\\s+/g, ' '), seats: all('g.seg:not(.aug)').map(function (g) { return g.getAttribute('class'); }).join(), err: window.__err };
})()`;
try {
  const high = {}, key = {}, bad = [], same = [], dead = [], names = {};
  for (const p of PAGES) for (const dark of [false, true]) for (const w of WIDTHS) {
    await size(w, dark); const at = `${p} ${w}${dark ? ' dark' : ''}`, seen = {};
    for (const v of ['old', 'new']) {
      await open(`${v}-${p}`); const start = await json(LOOK);
      if (v === 'new') { for (const k of [0, 3, 7]) await press(seat('aug', k)); const after = await json(LOOK); if (after.seats !== start.seats || after.words !== start.words) dead.push(at); }
      if (!dark && v === 'new' && [280, 484].includes(w)) await page.shot(path.join(OUT, `${p}-${w}.png`), { x: 0, y: 0, width: w, height: start.high + 4 });
      for (const k of [2, 9, 6, 11, 4]) await press(seat('major', k)); if (p === 'hear_distance') await press(`document.getElementById('ansA')`); const end = await json(LOOK);
      if (dark && v === 'new' && w === 484) await page.shot(path.join(OUT, `${p}-${w}-dark-end.png`), { x: 0, y: 0, width: w, height: end.high + 4 }); seen[v] = [start, end];
    }
    seen.new.forEach((n, i) => { const o = seen.old[i], s = `${at} ${i ? 'end' : 'start'}`; if (n.side > 0 || n.ring !== 12 || n.out || n.fill !== (dark ? 'rgb(45, 38, 56)' : 'rgb(241, 236, 247)') || n.counts !== 12 || n.err.length) bad.push(`${s}: ${JSON.stringify([n.side, n.ring, n.out, n.fill, n.counts, n.err])}`); if (n.words !== o.words || n.seats !== o.seats) same.push(s); if (n.touch.join() !== o.touch.join()) names[s] = [o.touch, n.touch]; });
    if (seen.new[0].words === seen.new[1].words && seen.new[0].seats === seen.new[1].seats) same.push(`${at}: the presses did nothing`);
    if (!dark) { high[at] = [0, 1].flatMap((i) => [seen.old[i].high, seen.new[i].high]); key[at] = [seen.old[0].key, seen.new[0].key]; }
  }
  say('twelve pale seats, all inside the frame, no sideways scroll, twelve counts', { bad }, !bad.length); say('a press on the outer ring does nothing', { dead }, !dead.length); say('the seats, the words and what a press does are the same as before', { same }, !same.length); say('no two labels of the wheel touch that did not before', names, !Object.keys(names).length);
  say('heights [start before, after, end before, after]: at most the 48 px of the ring more, and as much at the end as at the start', high, Object.values(high).length === 12 && Object.values(high).every(([a, b, c, d]) => a > 200 && b - a >= 0 && b - a <= 48 && d - c === b - a));
  say('the C seat [before, after]: the wheel keeps its size where the frame has room for the ring (484, 700)', key, PAGES.every((p) => [484, 700].every((w) => key[`${p} ${w}`][0] > 60 && Math.abs(key[`${p} ${w}`][0] - key[`${p} ${w}`][1]) < 0.3)));
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { page.close(); }
say('no error', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: '1324', verdict, numbers, errors });
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 1500)); process.exitCode = errors.length || Object.values(verdict).some((v) => !v) ? 1 : 0;
