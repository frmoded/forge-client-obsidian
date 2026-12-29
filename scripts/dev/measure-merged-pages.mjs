#!/usr/bin/env node
// 2026-12-28-1303 - a page that takes the place of an older one (stage f5): the OLD page and the NEW page with its settings, side by side in real headless Chrome, frame by frame. Per pair (scripts/dev/merged-pages.json), per frame width and per step
// (a click or a choice made on both): the same height, and the same picture, pixel by pixel. A pair may allow a number of different pixels (`allow`, with its reason in `why`): the number is printed. `from`: the narrowest frame it is compared in (under it the new page is mended where the old one stuck out).
//   node scripts/dev/drain-run.mjs --cap-min 20 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-merged -- node scripts/dev/measure-merged-pages.mjs --vault <vault> --out <dir> [--only <word in the pair's name>]
//   2026-12-29-1321: --before <a vault of before> reads the OLD page of each pair there, so a pair may name one page twice; --pairs <file> takes another list beside this script (one-lane-1321.json: the Time board and the pages whose lane stands under a staff).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { pagePath } from './retired-pages.mjs';
const arg = (name, must = true) => { const i = process.argv.indexOf(name); if (i < 0) { if (!must) return null; console.error(`missing ${name}`); process.exit(2); } return process.argv[i + 1]; };
const VAULT = path.resolve(arg('--vault').replace(/^~/, os.homedir())), OUT = path.resolve(arg('--out').replace(/^~/, os.homedir())), ONLY = arg('--only', false), BEFORE = arg('--before', false), OLD = BEFORE ? path.resolve(BEFORE.replace(/^~/, os.homedir())) : VAULT, HIGH = BEFORE ? 1900 : 1400; fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const PAIRS = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, arg('--pairs', false) ?? 'merged-pages.json'), 'utf8')).filter((p) => !ONLY || p.name.includes(ONLY)), WIDTHS = [216, 252, 280, 296, 360, 484, 684, 700, 900];
const pages = [...new Set(PAIRS.flatMap((p) => [`old/${p.old}`, `new/${p.new}`].map((x) => x.split('#')[0])))], spy = '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script>';
const page = await openPage({ scrollbars: true, dir: OUT, width: 1000, height: HIGH + 100, pageHtml: '<!doctype html><title>x</title>', routes: Object.fromEntries(pages.map((f) => [`GET /${f.slice(0, 4)}${path.basename(f)}`, (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(pagePath(path.join(f.startsWith('old/') ? OLD : VAULT, f.slice(4))), 'utf8').replace('<script>', `${spy}<script>`)); }])) });
const src = (x, side) => `/${side}/${path.basename(x.split('#')[0])}${x.includes('#') ? `#${x.split('#').slice(1).join('#')}` : ''}`, NO_MOTION = '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}';
/** One frame, the page loaded in it, its steps done: its height and its picture. */
async function look(which, w, steps, side) {
  await page.ev(`(function () { document.body.style.margin = 0; document.body.innerHTML = ''; window.__ok = 0; var i = document.createElement('iframe'); i.style.cssText = 'border:0;display:block;height:${HIGH}px;width:${w}px'; i.onload = function () { window.__ok = 1; }; i.src = ${JSON.stringify(src(which, side))}; document.body.appendChild(i); })(), 1`);
  for (let i = 0; i < 150 && !await page.ev('window.__ok'); i++) await sleep(20);
  const out = []; for (const js of [null, ...steps]) {
    if (js) await page.ev(`document.querySelector('iframe').contentWindow.eval(${JSON.stringify(`(function () { var d = document, $ = function (s) { return d.querySelector(s); }, $$ = function (s) { return [].slice.call(d.querySelectorAll(s)); }, set = function (s, v) { $(s).value = v; $(s).dispatchEvent(new Event('input', { bubbles: true })); $(s).dispatchEvent(new Event('change', { bubbles: true })); }, tap = function (e) { e.dispatchEvent(new MouseEvent('click', { bubbles: true })); }; ${js}; if (d.activeElement) d.activeElement.blur(); })()`)}), 1`);
    else await page.ev(`(function (d) { var s = d.createElement('style'); s.textContent = ${JSON.stringify(NO_MOTION)}; d.head.appendChild(s); })(document.querySelector('iframe').contentDocument), 1`);
    await sleep(30); const [h, sw, err] = JSON.parse(await page.ev(`(function (i) { var d = i.contentDocument; return JSON.stringify([Math.ceil(d.body.getBoundingClientRect().height), d.documentElement.scrollWidth - d.documentElement.clientWidth, i.contentWindow.__err]); })(document.querySelector('iframe'))`));
    const file = path.join(OUT, 'shot.png'); await page.shot(file, { x: 0, y: 0, width: w, height: Math.min(HIGH, h + 4) }); out.push({ h, sw, err, png: fs.readFileSync(file) });
  }
  return out;
}
/** [pixels that differ by more than 24 of 255 in a channel, the box they stand in]. */
const differ = async (a, b) => { if (a.equals(b)) return [0]; return JSON.parse(await page.ev(`(async function () { var d = []; for (const s of ${JSON.stringify([a, b].map((x) => x.toString('base64')))}) { var i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); var c = document.createElement('canvas'); c.width = i.width; c.height = i.height; var x = c.getContext('2d'); x.drawImage(i, 0, 0); d.push(x.getImageData(0, 0, i.width, i.height)); } if (d[0].width !== d[1].width || d[0].height !== d[1].height) return '[-1]'; var n = 0, W = d[0].width, b = [1e9, 1e9, -1, -1]; for (var p = 0; p < d[0].data.length; p += 4) { if (Math.max(Math.abs(d[0].data[p] - d[1].data[p]), Math.abs(d[0].data[p + 1] - d[1].data[p + 1]), Math.abs(d[0].data[p + 2] - d[1].data[p + 2])) > 24) { n++; var px = p / 4 % W, py = Math.floor(p / 4 / W); b = [Math.min(b[0], px), Math.min(b[1], py), Math.max(b[2], px), Math.max(b[3], py)]; } } return JSON.stringify([n, b]); })()`)); };
try {
  for (const p of PAIRS) { const heights = {}, wrong = [], pixels = []; let shots = 0, most = 0, wide = 0;
    const widths = WIDTHS.filter((w) => w >= (p.from ?? 0)); for (const w of widths) { const a = await look(p.old, w, (p.steps ?? []).map((s) => s.old ?? s), 'old'), b = await look(p.new, w, (p.steps ?? []).map((s) => s.new ?? s), 'new'); heights[w] = b[0].h;
      for (let i = 0; i < a.length; i++) { shots++; for (const [n, x] of [['old', a[i]], ['new', b[i]]]) if (x.err?.length) errors.push(`${p.name} ${n} ${w} step ${i}: ${x.err[0]}`); if (b[i].h !== a[i].h) wrong.push(`${w} step ${i}: ${a[i].h} old, ${b[i].h} new`); if (b[i].sw > Math.max(0, a[i].sw)) wide = Math.max(wide, b[i].sw);
        const [n, box] = await differ(a[i].png, b[i].png); most = Math.max(most, n); if (n !== 0) pixels.push(`${w} step ${i}: ${n} ${box ?? ''}`); if (w === 484 || n > (p.allow ?? 0) || n < 0) { fs.writeFileSync(path.join(OUT, `${p.name}-${w}-${i}-old.png`), a[i].png); fs.writeFileSync(path.join(OUT, `${p.name}-${w}-${i}-new.png`), b[i].png); } } }
    say(`${p.name}: as high as the old page in every frame`, { compared: shots, heights, wrong }, shots === widths.length * (1 + (p.steps ?? []).length) && !wrong.length);
    say(`${p.name}: the same picture as the old page in every frame`, { compared: shots, allowed: p.allow ?? 0, ...(p.why ? { why: p.why } : {}), most, pixels: pixels.slice(0, 12), others: pixels.length }, !pixels.some((x) => /: -1/.test(x)) && most <= (p.allow ?? 0)); say(`${p.name}: no wider than the old page`, wide, wide === 0); }
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { page.close(); }
say('no error on a page', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: 'merged', verdict, numbers, errors });
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, v ? 260 : 900)); for (const e of errors.slice(0, 5)) console.log(e); process.exitCode = errors.length || Object.values(verdict).some((v) => !v) ? 1 : 0;
