#!/usr/bin/env node
// 2026-12-28-1315 - how high a page is and whether anything is cut, in real headless Chrome, for embed lines given by hand: every line at every frame width from 216 to 900, as it opens and (with a "Use case" menu, or the examples in the tuning menu)
// after every pick of that menu. The highest number is what a note's embed must give.
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-lines -- node scripts/dev/measure-use-case-menu-1315.mjs --vault <vault> --lines <file: one `page.html#line` a line> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), LINES = fs.readFileSync(arg('--lines'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')), WIDTHS = [216, 252, 280, 360, 484, 700, 900]; fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; }, base = (l) => path.basename(l.split('#')[0]);
const pages = [...new Set(LINES.map((l) => l.split('#')[0]))]; if (new Set(pages.map(base)).size !== pages.length) throw new Error('two pages with one name');
const page = await openPage({ scrollbars: true, dir: OUT, width: 1000, height: 1100, pageHtml: '<!doctype html><title>x</title>', routes: Object.fromEntries(pages.map((f) => [`GET /${base(f)}`, (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(path.join(VAULT, f), 'utf8').replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>')); }])) });
const inFrame = async (js) => JSON.parse(await page.ev(`document.querySelector('iframe').contentWindow.eval(${JSON.stringify(`JSON.stringify((function () { var d = document, box = function (n) { return n.getBoundingClientRect(); }; ${js} })())`)})`));
// Cut = a button, a menu or a line of text that ends outside the frame and stands in no box that scrolls.
const LOOK = `var cut = [].filter.call(d.querySelectorAll('button, select, .row, p, h1, h2'), function (n) { var r = box(n); if (!r.width || !(r.right > innerWidth + 0.5 || r.left < -0.5)) return false; for (var p = n.parentElement; p && p !== d.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return false; return true; }).map(function (n) { return n.tagName + ' ' + (n.id || n.textContent.slice(0, 24)) + ' ' + Math.round(box(n).right - innerWidth); });
  return { h: Math.ceil(box(d.body).height), wide: d.documentElement.scrollWidth - innerWidth, cut: cut, err: window.__err };`;
const table = [], bad = [];
try {
  for (const [n, line] of LINES.entries()) { const h = {};
    for (const w of WIDTHS) {
      await page.ev(`(function () { document.body.style.margin = 0; document.body.innerHTML = ''; window.__ok = 0; var i = document.createElement('iframe'); i.style.cssText = 'border:0;display:block;height:1000px;width:${w}px'; i.onload = function () { window.__ok = 1; }; i.src = ${JSON.stringify(`/${base(line)}${line.includes('#') ? line.slice(line.indexOf('#')) : ''}`)}; document.body.appendChild(i); })(), 1`);
      for (let i = 0; i < 150 && !await page.ev('window.__ok'); i++) await sleep(20); await sleep(30);
      const picks = await inFrame(`var s = d.getElementById('use'); if (s) return [].map.call(s.options, function (o) { return ['use', o.value]; }); return [].map.call(d.querySelectorAll('#tuning optgroup option'), function (o) { return ['tuning', o.value]; });`);
      for (const p of [null, ...picks]) {
        if (p) { await inFrame(`var s = d.getElementById(${JSON.stringify(p[0])}); s.value = ${JSON.stringify(p[1])}; s.dispatchEvent(new Event('change')); return 1;`); await sleep(30); }
        const m = await inFrame(LOOK), at = `${line}${p ? ` [${p[1]}]` : ''} ${w}`; (h[p ? p[1] : 'opens'] ??= {})[w] = m.h;
        if (m.wide > 0) bad.push(`${at}: ${m.wide} px too wide`); if (m.cut.length) bad.push(`${at}: ${m.cut.slice(0, 3).join('; ')}`); if (m.err.length) errors.push(`${at}: ${m.err[0]}`);
        if (!p && [216, 280, 484, 900].includes(w)) await page.shot(path.join(OUT, `${String(n + 1).padStart(2, '0')}-${base(line).replace('.html', '')}-${w}.png`), { x: 0, y: 0, width: w, height: Math.min(1000, m.h + 6) });
      }
    }
    table.push({ line, highest: Math.max(...Object.values(h).flatMap((x) => Object.values(x))), heights: h });
  }
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { page.close(); }
numbers.table = table; say('every line was opened at every width', table.length, table.length === LINES.length && table.length > 0); say('nothing is cut and no page is wider than its frame', bad.slice(0, 30), !bad.length); say('no error on a page', errors.length, !errors.length);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: 'lines-1315', verdict, numbers, errors });
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 1500)); for (const x of table) console.log(`${x.highest} | ${x.line} | ${JSON.stringify(x.heights)}`); for (const e of errors.slice(0, 5)) console.log(e); process.exitCode = errors.length || Object.values(verdict).some((v) => !v) ? 1 : 0;
