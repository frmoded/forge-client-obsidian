#!/usr/bin/env node
// 2026-12-28-1311 - the Triad widget with its tab row (triad_page.html without `locked`), in real headless Chrome: how high each tab is at each width (as it opens and after a question), that nothing is cut or lies over another thing, that every tab can be
// pressed, and that a tab left at one width is fitted again when it is opened at another. The tabs alone (`locked`) are compared with the older pages by measure-merged-pages.mjs.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-triad -- node scripts/dev/measure-triad-page-1311.mjs --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), WIDTHS = [216, 252, 280, 296, 360, 484, 700, 900], TABS = ['kinds', 'scale', 'degree', 'key', 'build', 'ear']; fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const html = () => fs.readFileSync(path.join(VAULT, 'triads/resources/html/triad_page.html'), 'utf8').replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>');
const page = await openPage({ scrollbars: true, dir: OUT, width: 1000, height: 1200, pageHtml: '<!doctype html><title>x</title>', routes: { 'GET /triad_page.html': (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(html()); } } });
const inFrame = async (js) => JSON.parse(await page.ev(`document.querySelector('iframe').contentWindow.eval(${JSON.stringify(`JSON.stringify((function () { var d = document; ${js} })())`)})`));
/** The height, what sticks out of the frame, the tab buttons that a press in their middle does not reach, and the staff's drawn width against its room. */
const LOOK = `var W = d.documentElement.clientWidth, tabs = [].slice.call(d.querySelectorAll('#tabs button')), box = function (n) { return n.getBoundingClientRect(); };
  var out = [].slice.call(d.querySelectorAll('button, select, svg, #prompt, #hint, #board')).filter(function (n) { var b = box(n); return b.width && (b.right > W + 0.5 || b.left < -0.5); }).map(function (n) { return n.id || n.textContent; });
  var cut = [].slice.call(d.querySelectorAll('button')).filter(function (n) { return n.scrollWidth > n.clientWidth + 1; }).map(function (n) { return n.id || n.textContent; });
  var missed = tabs.filter(function (n) { var b = box(n); return d.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) !== n; }).map(function (n) { return n.textContent; });
  var s = d.getElementById('staff'); return { h: Math.ceil(box(d.body).height), wide: d.documentElement.scrollWidth - W, out: out, cut: cut, missed: missed, rows: new Set(tabs.map(function (n) { return Math.round(box(n).top); })).size, gap: Math.round(box(d.getElementById('room')).top - Math.max.apply(null, tabs.map(function (n) { return box(n).bottom; }))), staff: s && s.getAttribute('viewBox'), err: window.__err };`;
const go = (t) => inFrame(`d.querySelector('[data-tab="${t}"]').click(); return 1;`), heights = {}, bad = [], shapes = {};
try {
  for (const w of WIDTHS) {
    await page.ev(`(function () { document.body.style.margin = 0; document.body.innerHTML = ''; window.__ok = 0; var i = document.createElement('iframe'); i.style.cssText = 'border:0;display:block;height:1100px;width:${w}px'; i.onload = function () { window.__ok = 1; }; i.src = '/triad_page.html'; document.body.appendChild(i); })(), 1`);
    for (let i = 0; i < 150 && !await page.ev('window.__ok'); i++) await sleep(20);
    heights[w] = {}; for (const t of TABS) {
      await go(t); await sleep(20); const a = await inFrame(LOOK); await inFrame(`window.__earRandom = function () { return 0.3; }; var n = d.getElementById('next'); if (n) n.click(); return 1;`); await sleep(20); const b = await inFrame(LOOK);
      heights[w][t] = [a.h, b.h]; (shapes[w] ??= {})[t] = b.staff; for (const [n, x] of [['open', a], ['asked', b]]) { if (x.wide > 0 || x.out.length || x.cut.length || x.missed.length || x.gap < 0 || x.rows > 2) bad.push(`${w} ${t} ${n}: ${JSON.stringify(x)}`); if (x.err.length) errors.push(`${w} ${t}: ${x.err[0]}`); }
      if ([216, 280, 484].includes(w)) await page.shot(path.join(OUT, `tabs-${w}-${t}.png`), { x: 0, y: 0, width: w, height: b.h + 6 });
    }
  }
  const top = Math.max(...Object.values(heights).flatMap((x) => Object.values(x).flat())); say('the height of each tab, [as it opens, after a question]', { ...heights, highest: top }, top > 300 && top < 700);
  say('nothing is cut, nothing sticks out, every tab can be pressed, the tab row has at most two lines', { looked: WIDTHS.length * TABS.length * 2, bad: bad.slice(0, 6), others: bad.length }, !bad.length);
  // opened at 900, left, the frame made 280, opened again: the staff is the one of 280
  const width = (w) => page.ev(`document.querySelector('iframe').style.width = '${w}px', 1`), again = {}; for (const t of ['key', 'build', 'scale']) { await width(900); await sleep(60); await go(t); await go('ear'); await width(280); await sleep(60); await go(t); await sleep(20); again[t] = [(await inFrame(LOOK)).staff, shapes[280][t]]; }
  say('a tab left at 900 px and opened again at 280 px is fitted to 280', again, Object.values(again).every(([a, b]) => a && a === b));
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { page.close(); }
say('no error on a page', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: 'triad-page', verdict, numbers, errors });
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 1500)); for (const e of errors.slice(0, 5)) console.log(e); process.exitCode = errors.length || Object.values(verdict).some((v) => !v) ? 1 : 0;
