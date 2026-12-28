#!/usr/bin/env node
// 2026-12-28-1303a - CCQA's card 5, in real headless Chrome. The interval widget, its four tabs in frames of 216 to 700 px (an Obsidian pane of 280 px gives a widget 216): nothing past the right edge outside a strip that scrolls, no two texts or cells of a row on each other, every tab in sight.
// Every page the notes embed, 216 to 900 px: a box that scrolls sideways shows its scrollbar (listed, and the timeline of the circle's history is held to it).
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-narrow -- node scripts/dev/measure-narrow-frames-1303a.mjs --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const list = (dir = '') => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).filter((e) => !e.name.startsWith('.')).flatMap((e) => e.isDirectory() ? list(path.posix.join(dir, e.name)) : [path.posix.join(dir, e.name)]);
const files = list(), read = (f) => fs.readFileSync(path.join(VAULT, f), 'utf8'), embeds = new Map();
for (const n of files.filter((f) => f.endsWith('.md'))) { const L = read(n).split('\n'); L.forEach((l, i) => { const m = /^(?:> )?([^\s#]+\.html)(#\S*)?$/.exec(L[i + 1] ?? ''); if (m && /^(?:> )?```html-embed$/.test(l)) { const k = m[1] + (m[2] ?? ''); if (!embeds.has(k)) embeds.set(k, []); embeds.get(k).push(`${n}:${i + 2}`); } }); }
const page = await openPage({ scrollbars: true, dir: OUT, width: 1000, height: 1500, pageHtml: '<!doctype html><title>x</title>', routes: Object.fromEntries([...new Set([...embeds.keys()].map((k) => k.split('#')[0]))].map((f) => [`GET /${path.basename(f)}`, (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(read(f).replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>')); }])) });
const src = (k) => `/${path.basename(k.split('#')[0])}${k.includes('#') ? k.slice(k.indexOf('#')) : ''}`;
const host = async (frames) => { await page.ev(`(function () { document.body.style.margin = 0; document.body.innerHTML = ''; window.__n = 0; ${JSON.stringify(frames)}.forEach(function (x) { var i = document.createElement('iframe'); i.style.cssText = 'border:0;display:block;height:1300px;width:' + x[0] + 'px'; i.onload = function () { window.__n++; }; i.src = x[1]; document.body.appendChild(i); }); })(), 1`); for (let i = 0; i < 200 && await page.ev('window.__n') < frames.length; i++) await sleep(20); await sleep(40); };
const all = async (body) => JSON.parse(await page.ev(`JSON.stringify([].map.call(document.querySelectorAll('iframe'), function (f) { var w = f.contentWindow, d = w.document; ${body} }))`));
const WIDE = [216, 252, 279, 280, 296, 360, 484, 700], TABS = ['Explore', 'Chart', 'Trainer', 'Shift'], IV = 'music_instruments/resources/html/interval_widget.html';
// the texts (each run of text by its own drawn box) and controls that are in sight, outside a strip that scrolls: past the right edge, or on one another
const LOOK = `var W = d.documentElement.clientWidth, past = [], boxes = [], on = [], t, k = d.createTreeWalker(d.body, 4);
  function strip(e) { for (; e && e !== d.body; e = e.parentElement) if (/auto|scroll/.test(w.getComputedStyle(e).overflowX)) return true; return false; }
  while ((t = k.nextNode())) { var e = t.parentElement; if (!t.data.trim() || /SCRIPT|STYLE|OPTION/.test(e.tagName) || !e.getClientRects().length || strip(e) || e.closest('svg')) continue; var r = d.createRange(); r.selectNodeContents(t); [].forEach.call(r.getClientRects(), function (b) { boxes.push([e, t.data.trim().slice(0, 16), b]); }); }
  [].forEach.call(d.querySelectorAll('button, select, svg'), function (e) { if (e.getClientRects().length && !strip(e.parentElement)) boxes.push([e, e.id || e.tagName + ' ' + e.textContent.trim().slice(0, 10), e.getBoundingClientRect()]); });
  boxes.forEach(function (b) { if (b[2].width > 1 && b[2].right > W + 0.5) past.push(b[1] + ' ' + Math.round(b[2].right)); });
  for (var i = 0; i < boxes.length; i++) for (var j = i + 1; j < boxes.length; j++) { var a = boxes[i], b = boxes[j]; if (a[0].contains(b[0]) || b[0].contains(a[0])) continue; var x = Math.min(a[2].right, b[2].right) - Math.max(a[2].left, b[2].left), y = Math.min(a[2].bottom, b[2].bottom) - Math.max(a[2].top, b[2].top); if (x > 0.5 && y > 1.5) on.push(a[1] + ' / ' + b[1]); }
  return { side: d.documentElement.scrollWidth - W, past: past.slice(0, 4), on: on.slice(0, 4), h: Math.ceil(d.body.getBoundingClientRect().height), seen: boxes.length, err: w.__err };`;
try {
  const wrong = [], heights = {}; let looks = 0;
  for (const tab of TABS) { await host(WIDE.map((w) => [w, src(IV)])); await page.ev(`[].forEach.call(document.querySelectorAll('iframe'), function (f) { f.contentDocument.getElementById('tab${tab}').click(); }), 1`); await sleep(40);
    (await all(LOOK)).forEach((r, i) => { looks += r.seen > 8 ? 1 : 0; (heights[tab] ??= {})[WIDE[i]] = r.h; if (r.side > 0 || r.past.length || r.on.length) wrong.push(`${tab} ${WIDE[i]}: ${r.side} px sideways, past the edge ${r.past.join(', ') || 'none'}, on each other ${r.on.join(', ') || 'none'}`); errors.push(...r.err); });
    for (const w of [216, 280, 360]) { await host([[w, src(IV)]]); await page.ev(`document.querySelector('iframe').contentDocument.getElementById('tab${tab}').click(), 1`); await sleep(30); await page.shot(path.join(OUT, `${tab}-${w}.png`), { x: 0, y: 0, width: w, height: 900 }); } }
  numbers['interval widget: heights'] = heights; say('the interval widget fits its frame, tab by tab, and nothing stands on anything else', { looked_at: looks, wrong }, looks === TABS.length * WIDE.length && !wrong.length);
  const ALL = [216, 280, 360, 484, 700, 900], silent = {}, bars = {}; let boxes = 0;
  for (const [k, at] of embeds) { await host(ALL.map((w) => [w, src(k)])); (await all(`return [w.__err, [].filter.call(d.querySelectorAll('body, body *'), function (e) { return e.getClientRects().length && /auto|scroll/.test(w.getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1; }).map(function (e) { return [e.id || e.className || e.tagName, e.scrollWidth - e.clientWidth, e.offsetHeight - e.clientHeight]; })];`)).forEach(([err, s], i) => { errors.push(...err); for (const [n, over, bar] of s) { boxes++; const o = bar >= 8 ? bars : silent; (o[path.basename(k.split('#')[0])] ??= { box: n, notes: at.slice(0, 3), over: {} }).over[ALL[i]] = `${over} px, bar ${bar}`; } }); }
  numbers['boxes that scroll sideways without a scrollbar'] = silent; numbers['boxes that scroll sideways with one'] = Object.keys(bars);
  say('the timeline of the circle\'s history shows its scrollbar wherever it is wider than its frame', { embeds: embeds.size, boxes, timeline: silent['circle_history_timeline.html'] ?? 'shown' }, boxes > 20 && !silent['circle_history_timeline.html'] && !!bars['circle_history_timeline.html']);
  await host([[484, src('circle_of_fifths/resources/html/circle_history_timeline.html')], [216, src('circle_of_fifths/resources/html/circle_history_timeline.html')]]); numbers['timeline height'] = (await all('return Math.ceil(d.body.getBoundingClientRect().height);')); await page.shot(path.join(OUT, 'timeline-484.png'), { x: 0, y: 0, width: 484, height: 130 });
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { page.close(); }
say('no error on a page', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: 'narrow', verdict, numbers, errors });
for (const [k, v] of Object.entries(numbers)) console.log(verdict[k] === undefined ? '     ' : verdict[k] ? 'true ' : 'FALSE', k, JSON.stringify(v).slice(0, 1800)); process.exitCode = errors.length || Object.values(verdict).some((v) => !v) ? 1 : 0;
