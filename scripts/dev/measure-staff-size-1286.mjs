#!/usr/bin/env node
// 2026-12-24-1286 (goal d, step 3): the pages draw the playground's look at the playground's size. Real headless Chrome. Every page with the score block, with every `#` line the course's notes embed it with, before (the page with 1286 taken back) and now:
// how tall the five lines stand, whether the drawing or the page leaves its frame, how tall a frame the page needs (the plugin's own frame-measure script), at 13 frames from 280 to 900, at rest and through 30 presses; and `#look=classic` against the page before, picture by picture.
//   node scripts/dev/drain-run.mjs --cap-min 30 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1286 -- node scripts/dev/measure-staff-size-1286.mjs [--out <dir>]        exit 0 = every verdict true; <dir>/rows.json holds every number
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { undoThrough, undoTo } from '../../src/test-support/page-undo-registry.ts';
import { widgetFrameHtml } from '../../src/widget-iframe-core.ts';
import { frameSize } from '../../src/frame-measure-core.ts';

const ROOT = path.resolve(import.meta.dirname, '../..'), VAULT = path.join(ROOT, 'assets/vaults/music-theory'), at = process.argv.indexOf('--out'), OUT = at > 0 ? path.resolve(process.argv[at + 1].replace(/^~/, os.homedir())) : path.join(os.homedir(), '.forge-mem-evidence/1286/m'); fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, say = (k, n, ok) => { numbers[k] = n; verdict[k] = ok === true; };
const files = fs.readdirSync(VAULT, { recursive: true }).map(String), read = (f) => fs.readFileSync(path.join(VAULT, f), 'utf8');
const PAGES = files.filter((f) => f.endsWith('.html') && read(f).includes('// ==== scale view BEGIN')).sort();
const EMBEDS = files.filter((f) => f.endsWith('.md')).sort().flatMap((note) => { const L = read(note).split('\n'); return L.flatMap((l, i) => { const m = /^(\S+\.html)(#\S*)?$/.exec(l.trim()); return m && /html-embed/.test(L[i - 1] ?? '') && PAGES.includes(m[1]) ? [{ note, line: i + 2, page: m[1], hash: m[2] ?? '', height: Number(L[i + 1]) }] : []; }); });
const ONLY = process.env.ONLY, VIEWS = [...new Set([...PAGES.map((p) => `${p} `), ...EMBEDS.map((e) => `${e.page} ${e.hash}`)])].map((s) => ({ page: s.split(' ')[0], hash: s.split(' ')[1] })).filter((v) => v.hash || !EMBEDS.some((e) => e.page === v.page) || EMBEDS.some((e) => e.page === v.page && !e.hash));
say('the pages and the embeds', { pages: PAGES.length, embeds: EMBEDS.length, views: VIEWS.length }, PAGES.length === 22 && EMBEDS.length > 22 && EMBEDS.every((e) => e.height > 40));
const SEED = "<script>(function(){var s=1286;Math.random=function(){s=(s*16807)%2147483647;return (s-1)/2147483646};window.__errs=[];window.__box=null;addEventListener('error',function(e){__errs.push(e.message)});addEventListener('message',function(e){if(e.data&&e.data.forgeFrameBox)window.__box=e.data})})();</script>";
const routes = {}; for (const [i, f] of PAGES.entries()) for (const when of ['was', 'now']) for (const dark of [false, true]) { const h = read(f), page = widgetFrameHtml(when === 'was' ? undoThrough(h, '1286') : undoTo(h, '1286'), dark, true).replace(/<head>|<meta charset[^>]*>/i, (m) => m + SEED); if (!page.includes('__errs=[]')) throw new Error(`${f}: the seed did not go in`); routes[`GET /${when}-${i}-${dark ? 'dark' : 'light'}`] = (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page); }; }
const p = await openPage({ dir: OUT, width: 900, height: 900, pageHtml: '<!doctype html><p>1286</p>', routes }), base = await p.ev('location.origin');
const go = async (when, v, dark, w, hash = v.hash) => { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false }); await p.send('Page.navigate', { url: 'about:blank' }); await p.send('Page.navigate', { url: `${base}/${when}-${PAGES.indexOf(v.page)}-${dark ? 'dark' : 'light'}${hash}` }); for (let k = 0; k < 150 && !(await p.ev("document.readyState==='complete'&&!!window.__errs").catch(() => false)); k++) await sleep(15); await sleep(50); };
// what stands on the screen: the first five lines of a staff (not the drum line), and every drawn thing of the staff's svg against the svg's own box (it cuts what leaves it)
const STATE = `(function(){var q=function(s){return [].slice.call(document.querySelectorAll(s))},b=function(e){return e.getBoundingClientRect()},L=q('.staffline').filter(function(e){return !e.closest('.drumline')&&b(e).width>0}).slice(0,5),y=L.map(function(e){return b(e).top}),out=0,worst='',spare=99;
  q('svg').filter(function(s){return s.querySelector('.staffline')&&!s.closest('.drumline')&&!s.parentNode.closest('svg')}).forEach(function(s){var B=b(s);[].forEach.call(s.querySelectorAll('path:not(clipPath path):not([clip-path]),ellipse,text,line:not(.staffline),rect'),function(e){var c=b(e);if(!c.width&&!c.height)return;var d=Math.max(B.top-c.top,c.bottom-B.bottom,B.left-c.left,c.right-B.right);if(d>out){out=d;worst=(e.getAttribute('class')||e.tagName)+'/'+(e.parentNode.getAttribute&&e.parentNode.getAttribute('class')||'')}})});
  return JSON.stringify({staff:y.length===5?Math.max.apply(0,y)-Math.min.apply(0,y):0,out:out,worst:worst,wide:document.documentElement.scrollWidth-innerWidth,box:window.__box,errs:window.__errs})})()`;
const PRESS = (k) => `(function(){var a=[].filter.call(document.querySelectorAll('button:not([disabled]),.seg,.key,.hit,select'),function(e){var b=e.getBoundingClientRect();return b.width>0&&!/play|stop|hear/i.test(e.id+' '+(e.textContent||'').slice(0,12))});if(!a.length)return 0;var e=a[(${k}*7919+13)%a.length];if(e.tagName==='SELECT'){e.selectedIndex=(e.selectedIndex+1)%e.options.length;e.dispatchEvent(new Event('change',{bubbles:true}))}else e.dispatchEvent(new MouseEvent('click',{bubbles:true}));return a.length})()`;
const look = async (w) => { const s = JSON.parse(await p.ev(STATE)); if (s.box) s.need = frameSize({ l: s.box.l, r: s.box.r, b: s.box.b, vw: s.box.vw }, w).heightPx; return s; };
const FRAMES = [280, 308, 320, 340, 360, 400, 420, 460, 508, 560, 684, 740, 900], rows = [], errors = [], shot = async (name) => fs.writeFileSync(path.join(OUT, name), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
for (const v of VIEWS) {
  const row = { page: v.page, hash: v.hash, was: {}, now: {} }; rows.push(row);
  for (const when of ['was', 'now']) for (const w of FRAMES) {
    await go(when, v, w % 40 === 20, w); let s = await look(w); const r = { staff: +s.staff.toFixed(2), out: s.out, worst: s.worst, wide: s.wide, need: s.need };
    if ([280, 360, 460, 684].includes(w)) for (let k = 0; k < 30; k++) { if (!(await p.ev(PRESS(k)))) break; await p.ev('new Promise(function(ok){requestAnimationFrame(function(){requestAnimationFrame(ok)})})'); s = await look(w); if (s.out > r.out) { r.out = s.out; r.worst = s.worst; } r.wide = Math.max(r.wide, s.wide); r.need = Math.max(r.need, s.need); r.staffs = [...new Set([...(r.staffs ?? []), +s.staff.toFixed(1)])]; }
    errors.push(...s.errs.map((e) => `${when} ${v.page}${v.hash} ${w}: ${e}`)); row[when][w] = r;
  }
  const name = `${path.basename(v.page, '.html')}${v.hash.replace(/[^\w]+/g, '_')}`; for (const [w, dark] of [[280, false], [684, false], [684, true]]) for (const when of ['was', 'now']) { await go(when, v, dark, w); await shot(`${name}-${w}-${dark ? 'dark' : 'light'}-${when}.png`); }
}
fs.writeFileSync(path.join(OUT, 'rows.json'), JSON.stringify({ rows, embeds: EMBEDS }, null, 1));
const every = (f) => rows.flatMap((r) => FRAMES.filter((w) => !f(r, w)).map((w) => `${path.basename(r.page)}${r.hash} at ${w}: ${JSON.stringify(r.now[w])}`)), big = (r) => /scale_write_the_scale/.test(r.page), tune = (r) => /tune_shifter/.test(r.page);
const drawn = rows.filter((r) => r.now[684].staff > 0); say('the staff was measured', { views: rows.length, drawnAtRest: drawn.length }, drawn.length >= rows.length - 3);
let bad = every((r, w) => big(r) || r.now[w].staff === 0 || r.now[w].staff <= 28.9); say('no staff is taller than the playground\'s 28.8 px (but the page made for tapping)', bad, bad.length === 0);
bad = every((r, w) => big(r) || tune(r) || r.now[w].staff === 0 || w < 420 || r.now[w].staff >= 26.8); say('from a frame of 420 px on the staff is 26.8 to 28.8 px tall', bad, bad.length === 0);
bad = every((r, w) => r.now[w].staff === 0 || r.was[w].staff === 0 || r.now[w].staff >= Math.min(28.7, r.was[w].staff - 0.1)); say('where the frame is too narrow for 28.8 px the staff is no smaller than before', bad, bad.length === 0);
bad = every((r, w) => r.now[w].out <= Math.max(0.6, r.was[w].out + 0.05)); say('nothing drawn leaves the staff\'s box more than before', bad, bad.length === 0);
bad = every((r, w) => r.now[w].wide <= 0); say('no page is wider than its frame', bad, bad.length === 0);
bad = EMBEDS.filter((e) => { const r = rows.find((x) => x.page === e.page && x.hash === e.hash); return Math.max(...FRAMES.map((w) => r.now[w].need)) > e.height; }).map((e) => `${e.note}:${e.line} ${path.basename(e.page)}${e.hash} ${e.height}`); numbers['embeds now too low'] = bad;
{ const may = (r) => (/circle_to_score/.test(r.page) ? 9 : /^#free/.test(r.hash) ? 18 : 0), taller = every((r, w) => r.now[w].need <= r.was[w].need + may(r)); say('no page needs a taller frame than before, but the Time board (up to 9 px) and the explorer where keys are pressed (up to 18 px)', taller, taller.length === 0); }
const differ = []; let pictures = 0; for (const f of PAGES) for (const dark of [false, true]) for (const w of [280, 460, 900]) { const v = VIEWS.find((x) => x.page === f), got = []; for (const when of ['was', 'now']) { await go(when, v, dark, w, when === 'was' ? v.hash : `${v.hash || '#'}${v.hash ? '&' : ''}look=classic`); got.push((await p.send('Page.captureScreenshot', { format: 'png' })).result.data); } pictures++; if (got[0] !== got[1]) differ.push(`${path.basename(f)} ${w} ${dark}`); }
say('#look=classic: the same picture as before', { pictures, differ }, pictures === 132 && differ.length === 0); say('no page error', errors.slice(0, 5), errors.length === 0);
p.close(); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1)); finishMeasure({ tag: '1286', verdict, numbers, errors });
for (const [k, v] of Object.entries(verdict)) if (!v) console.log('FALSE', k, JSON.stringify(numbers[k]).slice(0, 900)); console.log('embeds now too low', JSON.stringify(numbers['embeds now too low'])); process.exitCode = Object.values(verdict).some((v) => !v) ? 1 : 0;
