#!/usr/bin/env node
// 2026-12-24-1282 - the eleven pages that lost the unused rule for staff lines, before and after, in real headless Chrome. The page before is the page with 1282 taken back (the undo registry). Each page x 11 frames from 280 to 900 x light and dark: the same picture byte for byte, the same height.
// Then 40 presses each (the same seeded choice on both, light and dark): after every press the same elements, and the same computed colours, lines, sizes and boxes on every one of them.
//   node scripts/dev/drain-run.mjs --cap-min 20 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1282 -- node scripts/dev/measure-dead-staff-1282.mjs [--out <dir>]        exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { undoThrough, undoTo } from '../../src/test-support/page-undo-registry.ts';
import { widgetFrameHtml } from '../../src/widget-iframe-core.ts';

const ROOT = path.resolve(import.meta.dirname, '../..'), VAULT = path.join(ROOT, 'assets/vaults/music-theory'), at = process.argv.indexOf('--out'), OUT = at > 0 ? path.resolve(process.argv[at + 1].replace(/^~/, os.homedir())) : path.join(os.homedir(), '.forge-mem-evidence/1282/m'); fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, say = (k, n, ok) => { numbers[k] = n; verdict[k] = ok === true; };
const PAGES = fs.readdirSync(VAULT, { recursive: true }).filter((f) => f.endsWith('.html') && ((h) => undoThrough(h, '1282') !== undoTo(h, '1282'))(fs.readFileSync(path.join(VAULT, f), 'utf8'))).sort();
say('eleven pages', PAGES.length, PAGES.length === 11);
const SEED = "<script>(function(){var s=1282;Math.random=function(){s=(s*16807)%2147483647;return (s-1)/2147483646};window.__errs=[];addEventListener('error',function(e){__errs.push(e.message)})})();</script>";
const seeded = (h) => h.replace(/<head>|<meta charset[^>]*>/i, (m) => m + SEED), routes = {};
for (const [i, f] of PAGES.entries()) for (const when of ['was', 'now']) for (const dark of [false, true]) { const h = fs.readFileSync(path.join(VAULT, f), 'utf8'), page = seeded(widgetFrameHtml(when === 'was' ? undoThrough(h, '1282') : undoTo(h, '1282'), dark, true)); if (!page.includes('__errs=[]')) throw new Error(`${f}: the seed did not go in`); routes[`GET /${when}-${i}-${dark ? 'dark' : 'light'}`] = (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page); }; }
const p = await openPage({ dir: OUT, width: 900, height: 900, pageHtml: '<!doctype html><p>1282</p>', routes }), base = await p.ev('location.origin');
const go = async (when, i, dark, w) => { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false }); await p.send('Page.navigate', { url: `${base}/${when}-${i}-${dark ? 'dark' : 'light'}` }); for (let k = 0; k < 100 && !(await p.ev("document.readyState==='complete'&&location.pathname!=='/'").catch(() => false)); k++) await sleep(20); await sleep(60); };
const STATE = `(function(){var P=['fill','stroke','strokeWidth','strokeDasharray','color','backgroundColor','fontSize','opacity','display','visibility'],h=5381,n=0,add=function(t){for(var i=0;i<t.length;i++)h=((h*33)^t.charCodeAt(i))>>>0};[].forEach.call(document.body.querySelectorAll('*'),function(e){if(e.tagName==='STYLE'||e.tagName==='SCRIPT')return;var c=getComputedStyle(e),b=e.getBoundingClientRect();n++;add(e.tagName+(e.getAttribute('class')||'')+(e.childElementCount?'':e.textContent)+P.map(function(k){return c[k]}).join()+[b.left,b.top,b.width,b.height].join())});return n+':'+h})`;
const press = (k) => `(function(){var a=[].filter.call(document.querySelectorAll('button:not([disabled]),.seg,.key,select'),function(e){var b=e.getBoundingClientRect();return b.width>0});if(!a.length)return 'nothing to press';var e=a[(${k}*7919+13)%a.length];if(e.tagName==='SELECT'){e.selectedIndex=(e.selectedIndex+1)%e.options.length;e.dispatchEvent(new Event('change',{bubbles:true}))}else e.dispatchEvent(new MouseEvent('click',{bubbles:true}));return ${STATE}()})()`;
let pictures = 0, presses = 0; const kinds = new Set(), errors = [];
for (const [i, f] of PAGES.entries()) {
  const differ = []; let seen = 0; const states = new Set();
  for (const dark of [false, true]) {
    for (const w of [280, 308, 320, 340, 360, 400, 460, 560, 684, 740, 900]) { const got = []; for (const when of ['was', 'now']) { await go(when, i, dark, w); got.push([(await p.send('Page.captureScreenshot', { format: 'png' })).result.data, await p.ev('document.documentElement.scrollHeight'), await p.ev(`${STATE}()`)]); } pictures += 2; seen++; kinds.add(got[0][0].length); if (String(got[0]) !== String(got[1])) differ.push(`${w} ${dark ? 'dark' : 'light'}: ${got[0].map((x, k) => x === got[1][k])}`); }
    const runs = []; for (const when of ['was', 'now']) { await go(when, i, dark, 460); const run = []; for (let k = 0; k < 40; k++) run.push(await p.ev(press(k))); runs.push(run); errors.push(...JSON.parse(await p.ev('JSON.stringify(__errs)'))); } presses += 40; runs[0].forEach((s) => states.add(s)); const k = runs[0].findIndex((s, n) => s !== runs[1][n]); if (k >= 0) differ.push(`press ${k} ${dark ? 'dark' : 'light'}: ${runs[0][k]} ${runs[1][k]}`);
  }
  say(`${path.basename(f, '.html')}: the same at 11 frames in both themes and through 40 presses`, { seen, states: states.size, differ: differ.slice(0, 4) }, seen === 22 && differ.length === 0);
}
say('the comparison saw different things', { pictures, kinds: kinds.size, presses }, pictures === 484 && kinds.size > 100 && presses === 880);
await go('was', 0, false, 460); const a = await p.ev(`${STATE}()`); await p.ev("document.head.insertAdjacentHTML('beforeend','<style>.seg path{stroke-width:1.25}</style>')"); const b = await p.ev(`${STATE}()`); say('CONTROL: a quarter of a pixel on one rule is seen', [a, b], a !== b); say('no page error', errors, errors.length === 0);
p.close(); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1)); finishMeasure({ tag: '1282', verdict, numbers, errors });
for (const [k, v] of Object.entries(verdict)) if (!v) console.log('FALSE', k, JSON.stringify(numbers[k]).slice(0, 500)); process.exitCode = Object.values(verdict).some((v) => !v) ? 1 : 0;
