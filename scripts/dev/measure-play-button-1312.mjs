#!/usr/bin/env node
// 2026-12-28-1312 - in real headless Chrome, for the embed lines the notes hold: (1) where the Play button of every locked score sits against the frame and against the staff; (2) how high each locked score and each tuning keyboard is, frame by frame, so
// that a note can give its exact height; (3) how much of the chosen tuning's name the tuning menu shows, in every page that has the menu, for each of the four tunings.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-play -- node scripts/dev/measure-play-button-1312.mjs --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { pagePath } from './retired-pages.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), WIDTHS = [216, 252, 280, 360, 484, 700, 900], MENU_WIDTHS = [216, 252, 280, 296, 340, 360, 425, 460, 484, 700, 900]; fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const SCORE = 'scales/resources/html/score_show.html', KEYS = 'tuning/resources/html/tuning_keyboard.html', MENUS = [`${KEYS}#tuning=equal&example=scale`, `${KEYS}#tuning=equal&example=scale&locked`, 'music_instruments/resources/html/instruments.html', 'music_instruments/resources/html/instruments.html#locked&instrument=piano', 'music_instruments/resources/html/interval_widget.html'];
const notes = (dir = '.') => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? notes(path.posix.join(dir, e.name)) : e.name.endsWith('.md') ? [path.posix.join(dir, e.name)] : [])).sort();
const LINES = notes().flatMap((note) => { const l = fs.readFileSync(path.join(VAULT, note), 'utf8').split('\n'); return l.flatMap((x, i) => { const m = /^(?:> )?(\S+\.html)(#\S*)?$/.exec(x); return m && [SCORE, KEYS].includes(m[1]) ? [{ note, line: i + 1, page: m[1], hash: m[2] ?? '', given: Number(l[i + 1].replace(/^> /, '')) }] : []; }); });
const pages = [...new Set([...LINES.map((x) => x.page), ...MENUS.map((x) => x.split('#')[0])])];
const page = await openPage({ scrollbars: true, dir: OUT, width: 1000, height: 1000, pageHtml: '<!doctype html><title>x</title>', routes: Object.fromEntries(pages.map((f) => [`GET /${path.basename(f)}`, (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8').replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>')); }])) });
const inFrame = async (js) => JSON.parse(await page.ev(`document.querySelector('iframe').contentWindow.eval(${JSON.stringify(`JSON.stringify((function () { var d = document, box = function (n) { return n.getBoundingClientRect(); }; ${js} })())`)})`));
async function open(src, w) {
  await page.ev(`(function () { document.body.style.margin = 0; document.body.innerHTML = ''; window.__ok = 0; var i = document.createElement('iframe'); i.style.cssText = 'border:0;display:block;height:900px;width:${w}px'; i.onload = function () { window.__ok = 1; }; i.src = ${JSON.stringify(`/${path.basename(src.split('#')[0])}${src.includes('#') ? src.slice(src.indexOf('#')) : ''}`)}; document.body.appendChild(i); })(), 1`);
  for (let i = 0; i < 150 && !await page.ev('window.__ok'); i++) await sleep(20); await sleep(20);
  const err = await inFrame('return window.__err;'); if (err.length) errors.push(`${src} ${w}: ${err[0]}`);
}
const table = [], heights = {}, places = {};
try {
  for (const x of LINES) { const at = {}, h = {}; for (const w of WIDTHS) { await open(x.page + x.hash, w);
    const m = await inFrame(`var b = d.getElementById('play'), s = d.getElementById('staff'), r = b && box(b), t = s && box(s); return { h: Math.ceil(box(d.body).height), wide: d.documentElement.scrollWidth - innerWidth, play: r && t ? [r.left, r.top, r.left - t.left, r.bottom <= t.top + 0.5 ? r.bottom - t.top : r.top - t.bottom].map(function (n) { return Math.round(n * 10) / 10; }) : null, above: r && t ? r.bottom <= t.top + 0.5 : null };`);
    h[w] = m.h; if (m.play) at[w] = m.play; if (m.wide > 0) errors.push(`${x.note} ${x.line} ${w}: ${m.wide} px too wide`); if (m.play) (places[w] ??= new Set()).add(m.play.join(' ')); }
    table.push({ note: x.note, line: x.line, hash: x.hash, given: x.given, highest: Math.max(...Object.values(h)), heights: h, play: at }); }
  say('Play stands in one place: the same distance from the frame and from the staff in every locked score, at every width', Object.fromEntries(Object.entries(places).map(([w, s]) => [w, [...s]])), Object.values(places).every((s) => s.size === 1));
  numbers.table = table; heights.wrong = table.filter((x) => x.given !== x.highest).map((x) => `${x.note} ${x.line}: ${x.given} -> ${x.highest}`); numbers.exact = heights.wrong;
  const menus = {}, small = []; for (const src of MENUS) { menus[src] = {}; for (const w of MENU_WIDTHS) { await open(src, w);
    const m = await inFrame(`var s = d.getElementById('tuning'), c = d.createElement('canvas').getContext('2d'), k = getComputedStyle(s), out = []; c.font = k.fontWeight + ' ' + k.fontSize + ' ' + k.fontFamily; var room = s.clientWidth - parseFloat(k.paddingLeft) - parseFloat(k.paddingRight) - 16;
      [].forEach.call(s.options, function (o) { var full = c.measureText(o.textContent).width, name = c.measureText(o.textContent.replace(/ \\(.*$/, '')).width; out.push([o.textContent, Math.round(full), Math.round(name), Math.round(room)]); }); return { h: Math.ceil(box(d.body).height), w: Math.round(box(s).width), row: Math.round(box(s).top - box(s.parentNode).top), out: Math.round(box(s).right - innerWidth), names: out };`);
    menus[src][w] = { h: m.h, w: m.w, row: m.row }; for (const [n, , name, room] of m.names) if (name > room + 0.5 || m.out > 0) small.push(`${path.basename(src)} ${w}: "${n}" needs ${name}, has ${room}${m.out > 0 ? `; ${m.out} px outside` : ''}`); if ([216, 280, 360].includes(w)) await page.shot(path.join(OUT, `menu-${path.basename(src.split('#')[0], '.html')}${/locked/.test(src) ? '-locked' : ''}-${w}.png`), { x: 0, y: 0, width: w, height: Math.min(900, m.h + 6) }); } }
  numbers.menus = menus; say('the tuning menu shows the name of the tuning at every width', { small: small.slice(0, 12), others: small.length }, !small.length);
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { page.close(); }
say('no error on a page, nothing wider than its frame', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: 'play-1312', verdict, numbers, errors });
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 1200)); for (const x of table) console.log(`${x.note} ${x.line} | ${x.given} -> ${x.highest} | ${JSON.stringify(x.heights)} | ${JSON.stringify(x.play)}`); console.log(JSON.stringify(numbers.menus)); for (const e of errors.slice(0, 5)) console.log(e); process.exitCode = errors.length || Object.values(verdict).some((v) => !v) ? 1 : 0;
