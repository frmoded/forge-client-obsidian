#!/usr/bin/env node
// 2026-12-24-1276 - the Tune Shifter before and after its staff came from the score block, in real headless Chrome: every state (two tunes, every start that fits: 35) x frame (280, 360, 484, 700, 900) x theme (light, dark), one picture of each page, compared
// byte for byte; and the page's height, no sideways scroll, no page error. The page before is the page with 1276 taken back (the undo registry). At the end the playground look, whose pictures must differ (the control: the comparison sees a change of the drawing).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-tune-shifter-1276.mjs [--out <dir>]        exit 0 = every verdict true
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { undoThrough } from '../../src/test-support/page-undo-registry.ts';

const ROOT = path.resolve(import.meta.dirname, '../..'), at = process.argv.indexOf('--out'), OUT = at > 0 ? process.argv[at + 1] : path.join(os.homedir(), '.forge-mem-evidence/1276/m'); fs.mkdirSync(OUT, { recursive: true });
const now = fs.readFileSync(path.join(ROOT, 'assets/vaults/music-theory/music_instruments/resources/html/tune_shifter.html'), 'utf8'), was = undoThrough(now, '1276');
const verdict = countVerdicts({}), numbers = {}, say = (k, n, ok) => { numbers[k] = n; verdict[k] = ok === true; };
const serve = (h) => (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(h); };
const open = async (h) => { const p = await openPage({ dir: OUT, width: 900, height: 700, pageHtml: h.replace('<script>', "<script>window.__errs=[];addEventListener('error',function(e){__errs.push(e.message)});</script>\n<script>") }); return p; };
const pages = { was: await open(was), now: await open(now) };
const go = (p, tune, k) => p.ev(`(function(){document.getElementById('tune-${tune}').click();var k=document.querySelector('.key[data-midi="${k}"]');if(k.getAttribute('aria-disabled'))return false;k.dispatchEvent(new MouseEvent('click',{bubbles:true}));document.activeElement.blur();return true})()`);
const picture = async (p) => (await p.send('Page.captureScreenshot', { format: 'png' })).result.data, sha = (s) => crypto.createHash('sha1').update(s).digest('hex');
/** Two pictures: how many pixels differ, and the largest step of one colour (0 to 255); y: the rows it happens in. */
const differ = async (x, y) => JSON.parse(await pages.now.ev(`(async()=>{var get=async function(d){var i=new Image();i.src='data:image/png;base64,'+d;await i.decode();var c=document.createElement('canvas');c.width=i.width;c.height=i.height;var g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);return[g.getImageData(0,0,c.width,c.height).data,c.width]},a=await get('${x}'),b=await get('${y}'),n=0,m=0,lo=1e9,hi=-1;if(a[0].length!==b[0].length)return JSON.stringify({n:-1,max:255});for(var i=0;i<a[0].length;i+=4){var d=Math.max(Math.abs(a[0][i]-b[0][i]),Math.abs(a[0][i+1]-b[0][i+1]),Math.abs(a[0][i+2]-b[0][i+2]));if(d){n++;m=Math.max(m,d);var r=Math.floor(i/4/a[1]);lo=Math.min(lo,r);hi=Math.max(hi,r)}}return JSON.stringify({n:n,max:m,rows:[lo,hi]})})()`));
let pictures = 0; const kinds = new Set();
for (const dark of [false, true]) for (const w of [280, 360, 484, 700, 900]) {
  for (const p of Object.values(pages)) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 520, deviceScaleFactor: 2, mobile: false }); await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] }); } await sleep(150);
  const moved = []; let states = 0;
  for (const tune of ['grace', 'bwv1007']) for (let k = 48; k <= 79; k++) { const a = await go(pages.was, tune, k), b = await go(pages.now, tune, k); if (a !== b) moved.push(`${tune} ${k}: only one page moves`); if (!a || !b) continue; states++; const X = await picture(pages.was), Y = await picture(pages.now), x = sha(X), y = sha(Y); pictures += 2; kinds.add(`${w} ${y}`); if (x !== y) moved.push(`${tune} ${k}: ${JSON.stringify(await differ(X, Y))}`); }
  const key = `${w} ${dark ? 'dark' : 'light'}`; say(`${key}: all 35 states are the same picture`, { states, moved }, states === 35 && moved.length === 0);
  const size = (p) => p.ev("JSON.stringify([document.documentElement.scrollHeight,Math.ceil(document.body.getBoundingClientRect().height*100)/100,document.documentElement.scrollWidth-document.documentElement.clientWidth])"), a = await size(pages.was), b = await size(pages.now); say(`${key}: the page is as high as before and does not scroll sideways`, [a, b], a === b && JSON.parse(b)[2] <= 0);
}
say('700 pictures were taken, and the states look different from one another', { pictures, kinds: kinds.size }, pictures === 700 && kinds.size > 5 * 30);
for (const [n, p] of Object.entries(pages)) { const e = await p.ev('JSON.stringify(__errs)'); say(`no page error (${n})`, e, e === '[]'); }
await pages.now.ev("location.hash='#look=playground';location.reload()"); await sleep(600); await go(pages.now, 'grace', 61); await go(pages.was, 'grace', 61); const [x, y] = [await picture(pages.was), await picture(pages.now)]; say('CONTROL: the playground look is a different picture', [sha(x), sha(y)], sha(x) !== sha(y)); fs.writeFileSync(path.join(OUT, 'grace-61-today.png'), Buffer.from(x, 'base64')); fs.writeFileSync(path.join(OUT, 'grace-61-playground.png'), Buffer.from(y, 'base64'));
for (const p of Object.values(pages)) p.close(); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1)); finishMeasure({ tag: '1276', verdict, numbers, errors: [] });
for (const [k, v] of Object.entries(verdict)) if (!v) console.log('FALSE', k, JSON.stringify(numbers[k]).slice(0, 500)); process.exitCode = Object.values(verdict).some((v) => !v) ? 1 : 0;
