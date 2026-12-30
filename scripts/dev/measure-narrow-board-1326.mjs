#!/usr/bin/env node
// 2026-12-30-1326 (CCQA card 8, C10) - THE TIME BOARD IN A NARROW FRAME, in real headless Chrome, before against after: every key of the picker, bars of 1, 2 and 4 beats, all 24 seats of the wheel, frames of 216 to 700 px. Every chord name stands inside its own bar's share of the row and touches no other name; nothing scrolls
// sideways; every button holds its label; and from 280 px on the page is drawn exactly as before (every box, every font size).
//   node scripts/dev/drain-run.mjs --cap-min 8 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1326 -- node scripts/dev/measure-narrow-board-1326.mjs --vault <vault> --old <folder with circle_to_score.html before 1326> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OLD = arg('--old'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; }, WIDTHS = [216, 252, 279, 280, 360, 484, 700], NARROW = WIDTHS.filter((w) => w < 280);
const MOUNT = 'mount($("app"), { ask: true })', send = (f) => (q, r) => { const t = fs.readFileSync(f, 'utf8'); if (t.split(MOUNT).length !== 2) throw new Error('the page does not mount as expected'); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(t.replace(MOUNT, `window.__cs = ${MOUNT}`).replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script>\n<script>')); };
const routes = { 'GET /new.html': send(path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html')), 'GET /old.html': send(path.join(OLD, 'circle_to_score.html')) };
const page = await openPage({ scrollbars: true, dir: OUT, width: 900, height: 2600, pageHtml: '<!doctype html><title>x</title>', routes }), json = async (js) => JSON.parse(await page.ev(`JSON.stringify(${js})`)), origin = await page.ev('location.origin');
const size = (width, dark) => Promise.all([page.send('Emulation.setDeviceMetricsOverride', { width, height: 2600, deviceScaleFactor: 2, mobile: false }), page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] })]);
const open = async (v) => { await page.send('Page.navigate', { url: `${origin}/${v}.html` }); for (let i = 0; i < 100; i++) { await sleep(20); if (await page.ev(`document.readyState === 'complete' && location.pathname === '/${v}.html' && !!window.__cs`)) return; } throw new Error(`not loaded: ${v}`); };
// in the page: every key, every length, the 24 seats on boards of eight (four beats: two rows of a board of eight are four); the ink of each name (a Range, so what is drawn and not its box) against its bar and its neighbours
const LOOK = `(function () {
  var W = document.documentElement.clientWidth, keys = [].map.call(document.getElementById('cs-key').options, function (o) { return o.value; }), out = { boards: 0, names: 0, over: {}, touch: {}, cut: {}, side: {}, tight: 99, small: 99, shape: '', wide: {} }, shape = [];
  function ink(e) { var r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }
  keys.forEach(function (k) { var s = document.getElementById('cs-key'); s.value = k; s.dispatchEvent(new Event('change'));
    [1, 2, 4].forEach(function (beats) { for (var b = 0; b < 3; b++) {
      window.__cs.setBars([0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { var n = b * 8 + i; return { seat: { ring: n < 12 ? 'major' : 'minor', sector: n % 12 }, beats: beats }; })); out.boards++;
      var last = null, side = document.documentElement.scrollWidth - W; if (side > 0) out.side[k + ' ' + beats] = side;
      [].forEach.call(document.querySelectorAll('#cs-strip .cell'), function (c) { var n = c.querySelector('.symbol'), i = ink(n), m = ink(c.querySelector('.numeral')), box = c.getBoundingClientRect(), nb = n.getBoundingClientRect(), t = n.textContent; out.names++;
        if (beats === 1) out.wide[t] = [Math.round(i.width * 10) / 10, Math.round(box.width * 10) / 10]; var over = Math.max(i.width, m.width) - box.width; if (over > 0.5) out.over[t + ' ' + beats] = Math.round(over * 10) / 10; if (i.width > nb.width + 0.5) out.cut[t + ' ' + beats] = Math.round((i.width - nb.width) * 10) / 10;
        if (last && Math.abs(last.top - i.top) < 8) { var gap = i.left - last.right; out.tight = Math.min(out.tight, gap); if (gap < 1) out.touch[last.t + ' ' + t + ' ' + beats] = Math.round(gap * 10) / 10; } last = { top: i.top, right: i.right, t: t };
        out.small = Math.min(out.small, parseFloat(getComputedStyle(n).fontSize)); });
      shape.push([].map.call(document.querySelectorAll('#app *'), function (e) { var r = e.getBoundingClientRect(); return [e.tagName, r.left, r.top, r.width, r.height, getComputedStyle(e).fontSize].join(); }).join(';'));
    } }); });
  out.buttons = [].filter.call(document.querySelectorAll('button:not(.bar)'), function (b) { return b.offsetWidth; }).map(function (b) { var i = ink(b), r = b.getBoundingClientRect(); return [b.textContent, Math.round((r.width - i.width) * 10) / 10, i.left >= r.left - 0.1 && i.right <= r.right + 0.1 && r.right <= W + 0.1]; });
  var bs = [].filter.call(document.querySelectorAll('button:not(.bar)'), function (b) { return b.offsetWidth; }).map(function (b) { return [b.textContent, b.getBoundingClientRect()]; }); out.over2 = [];
  bs.forEach(function (a, i) { bs.slice(i + 1).forEach(function (c) { if (Math.min(a[1].right, c[1].right) - Math.max(a[1].left, c[1].left) > 0.5 && Math.min(a[1].bottom, c[1].bottom) - Math.max(a[1].top, c[1].top) > 0.5) out.over2.push(a[0] + ' / ' + c[0]); }); });
  var h = 0, all = shape.join('|'); for (var i = 0; i < all.length; i++) h = (h * 31 + all.charCodeAt(i)) | 0; out.shape = h + ' ' + all.length; out.high = Math.ceil(document.body.getBoundingClientRect().height); out.err = window.__err; return out;
})()`;
try {
  const seen = {};
  for (const w of WIDTHS) { await size(w, false); seen[w] = {}; for (const v of ['old', 'new']) { await open(v); seen[w][v] = await json(LOOK);
    if (w <= 280) { await page.ev(`(function () { var s = document.getElementById('cs-key'); s.value = '6g'; s.dispatchEvent(new Event('change')); window.__cs.setBars([['major', 6], ['minor', 6], ['minor', 7], ['major', 5], ['major', 7], ['minor', 8], ['minor', 5], ['major', 7]].map(function (x) { return { seat: { ring: x[0], sector: x[1] }, beats: 1 }; })); })()`); const h = (await json('{ h: Math.ceil(document.body.getBoundingClientRect().height) }')).h; await page.shot(path.join(OUT, `gflat-${w}-${v}.png`), { x: 0, y: 0, width: w, height: h + 4 }); } } }
  const pick = (v, f, ws = WIDTHS) => Object.fromEntries(ws.map((w) => [w, f(seen[w][v])])), brief = (o) => { const k = Object.keys(o); return k.length ? `${k.length}: ${k.slice(0, 6).map((x) => `${x} ${o[x]}`).join(', ')}` : 0; };
  for (const v of ['old', 'new']) console.log(v, JSON.stringify(pick(v, (s) => ({ boards: s.boards, names: s.names, 'name wider than its bar': brief(s.over), touch: brief(s.touch), cut: brief(s.cut), sideways: brief(s.side), 'smallest gap': Math.round(s.tight * 10) / 10, 'smallest font': s.small, 'label out of its button': s.buttons.filter((b) => !b[2]), 'buttons on each other': s.over2, high: s.high })), null, 1));
  for (const w of [...NARROW, 280]) numbers[`${w} px, one beat: the name's width [before, after] in its bar's [before, after]`] = Object.fromEntries(['E♭m', 'B♭m', 'A♭m', 'G♯m', 'E♭♭m', 'B♭♭m'].filter((n) => seen[w].old.wide[n]).map((n) => [n, [seen[w].old.wide[n][0], seen[w].new.wide[n][0], seen[w].old.wide[n][1], seen[w].new.wide[n][1]]]));
  const clean = (s) => s.boards === 117 && s.names === 936 && ![s.over, s.touch, s.cut, s.side].some((o) => Object.keys(o).length) && !s.over2.length && s.buttons.length >= 14 && s.buttons.every((b) => b[2]) && !s.err.length;
  for (const w of NARROW) say(`${w} px: every name in its bar, none touches another, nothing cut, no sideways scroll, every button holds its label`, { gap: seen[w].new.tight, font: seen[w].new.small }, clean(seen[w].new) && seen[w].new.small >= 9);
  say('before 1326 a frame of 216 px had the fault', { over: brief(seen[216].old.over), side: brief(seen[216].old.side) }, !clean(seen[216].old));
  const wide = WIDTHS.filter((w) => w >= 280); say('from 280 px on every box and every font size is the one before', wide.map((w) => [w, seen[w].old.shape, seen[w].new.shape]), wide.every((w) => seen[w].old.shape === seen[w].new.shape && seen[w].new.boards === 117)); say('heights [before, after]: the same from 280 px on, at most 8 px more below', Object.fromEntries(WIDTHS.map((w) => [w, [seen[w].old.high, seen[w].new.high]])), WIDTHS.every((w) => seen[w].old.high > 300 && seen[w].new.high - seen[w].old.high <= (w < 280 ? 8 : 0) && (w < 280 || seen[w].new.high === seen[w].old.high)));
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { page.close(); }
say('no error', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: '1326', verdict, numbers, errors });
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 900)); process.exitCode = errors.length || Object.values(verdict).some((v) => !v) ? 1 : 0;
