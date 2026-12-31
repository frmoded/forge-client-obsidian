#!/usr/bin/env node
// 2026-12-30-1339 - THE SCORE WIDGET IN THE PLUGIN'S OWN FRAME, page view and zoom pressed in both orders, in and back out, in real headless Chrome with real clicks. 1332's measure gave the page a window of a fixed width; in a note the plugin makes the frame as wide as
// what the page says it draws (frame-measure-core.ts, frame-measure-host.ts, bundled here), so what one press leaves behind can stay.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-score-page-zoom-1339.mjs --vault <theory vault> --out <dir> [--columns 700,252] [--free <numbers.json of a run on the version of before>]      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name, or) => { const i = process.argv.indexOf(name); if (i < 0) { if (or !== undefined) return or; console.error(`missing ${name}`); process.exit(2); } return process.argv[i + 1].replace(/^~/, os.homedir()); };
const ROOT = path.resolve(import.meta.dirname, '../..'), VAULT = path.resolve(arg('--vault')), OUT = path.resolve(arg('--out')), COLUMNS = arg('--columns', '252,484,700,900').split(',').map(Number); fs.mkdirSync(OUT, { recursive: true });
const verdict = {}; countVerdicts(() => verdict); const say = (k, bad) => { verdict[k] = bad.length === 0; if (bad.length) console.log('FALSE', k, bad.length, JSON.stringify(bad.slice(0, 12))); };
const entry = `import { withFrameMeasure } from './src/frame-measure-core.ts'; import { followFrameContent } from './src/frame-measure-host.ts';
window.open1339 = async function (columnW) { var col = document.getElementById('col'); col.style.width = columnW + 'px'; var html = withFrameMeasure(await (await fetch('/score.html')).text()), wrap = document.createElement('div'), f = document.createElement('iframe'); wrap.className = 'fig'; f.id = 'f'; f.style.height = '600px'; wrap.appendChild(f); col.appendChild(wrap); window.stop1339 = followFrameContent(f, wrap, col); await new Promise(function (ok) { f.onload = ok; f.srcdoc = html; }); return 1; };`;
const js = (await build({ stdin: { contents: entry, resolveDir: ROOT, sourcefile: 'entry-1339.ts', loader: 'ts' }, bundle: true, format: 'iife', write: false, platform: 'browser', target: 'es2020', logLevel: 'error' })).outputFiles[0].text;
const HOST = '<!doctype html><html><head><style>body{margin:0}#col{margin:0 auto}.fig{margin:0 auto;max-width:100%}iframe{display:block;width:100%;border:0}</style></head><body><div id="col"></div><script src="/host.js"></script></body></html>';
const send = (type, body) => (q, r) => { r.writeHead(200, { 'content-type': `${type}; charset=utf-8` }); r.end(body); };
const page = await openPage({ dir: OUT, width: 1000, height: 2400, pageHtml: HOST, routes: { 'GET /host.js': send('text/javascript', js), 'GET /score.html': send('text/html', fs.readFileSync(path.join(VAULT, 'scales/resources/html/score_edit.html'), 'utf8')) } }), origin = await page.ev('location.origin');
const json = async (x) => JSON.parse(await page.ev(`JSON.stringify(${x})`)), inside = (x) => json(`document.getElementById('f').contentWindow.eval(${JSON.stringify(x)})`);
const settle = async () => { let last = '', same = 0; for (let i = 0; i < 60 && same < 4; i++) { await sleep(25); const now = await page.ev(`(function () { var f = document.getElementById('f'); return f.clientWidth + ',' + f.clientHeight; })()`); same = now === last ? same + 1 : 0; last = now; } };
const tap = async (sel) => { const [x, y] = await inside(`(function () { var b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`), [l, t] = await json(`(function () { var b = document.getElementById('f').getBoundingClientRect(); return [b.left, b.top]; })()`); for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: l + x, y: t + y, button: 'left', clickCount: 1 }); await settle(); };
const press = async (k) => { const vk = k === 'Escape' ? 27 : k.toUpperCase().charCodeAt(0), text = k.length === 1 ? { text: k } : {}; await page.send('Input.dispatchKeyEvent', { type: text.text ? 'keyDown' : 'rawKeyDown', key: k, windowsVirtualKeyCode: vk, ...text }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, windowsVirtualKeyCode: vk }); };
const LOOK = `(function () { var s = document.getElementById('sheet'), b = s.getBoundingClientRect(), p = document.getElementById('paper').getBoundingClientRect(); return { frame: innerWidth, box: Math.round(b.width), inner: s.scrollWidth, left: Math.round(s.scrollLeft), paper: Math.round(p.width), side: document.documentElement.scrollWidth - innerWidth, zoom: +document.getElementById('zoom').textContent.replace('%', ''), paged: document.getElementById('wrap').classList.contains('paged') }; })()`;
const start = async (w, notes) => { await page.send('Page.navigate', { url: 'about:blank' }); await page.send('Page.navigate', { url: `${origin}/` }); for (let i = 0; i < 100; i++) { await sleep(20); if (await page.ev('typeof window.open1339 === "function"')) break; } await page.ev(`open1339(${w})`); await settle(); await tap('#sheet'); await press('n'); await press('5'); for (const k of 'cdefgfed'.repeat(4)) await press(k); if (notes !== 'writing') { await press('Escape'); await press('Escape'); } await settle(); };
const to = async (z) => { for (let i = 0; i < 12; i++) { const now = (await inside(LOOK)).zoom; if (now === z) return; await tap(`[data-zoom="${now < z ? 1 : -1}"]`); } throw new Error(`no zoom ${z}`); };
const IN = [100, 125, 150, 200, 400], rows = [], row = async (w, order, state, z) => rows.push({ w, order, state, z, ...(await inside(LOOK)) });
for (const w of COLUMNS) for (const state of ['nothing chosen', 'writing']) {
  await start(w, state); await tap('#page'); for (const z of IN) { await to(z); await row(w, 'page view, then zoom', state, z); if (w === 700 && z === 150 && state !== 'writing') await page.shot(path.join(OUT, 'page-then-150.png')); }
  for (const z of [...IN].reverse().slice(1)) { await to(z); await row(w, 'page view, zoom in, back out', state, z); }
  for (const z of IN) { await start(w, state); await to(z); await tap('#page'); await row(w, 'zoom, then page view', state, z); }
  await start(w, state); for (const z of IN) { await to(z); await row(w, 'free view, zoom in', state, z); } for (const z of [...IN].reverse().slice(1)) { await to(z); await row(w, 'free view, back out', state, z); }
}
const tell = (r) => [r.w, r.order, r.state, r.z, 'frame', r.frame, 'box', r.box, 'inner', r.inner, 'left', r.left], group = (r) => (r.paged ? 'page' : 'free'), first = (r) => rows.find((o) => o.w === r.w && o.z === r.z && o.state === r.state && group(o) === group(r) && (group(r) === 'free' || o.order === 'zoom, then page view'));
// 3 px and a wider margin of the frame: a frame that grew keeps up to 12 px of air each side of the box, one that never had it keeps 1 (frameSize); so it was in free view before 1339 too
say('page view: the box, its inner width and where it stands depend on the zoom, not on the order of the presses; the frame is never narrower', rows.filter((r) => r.paged && (['box', 'inner', 'left'].some((k) => Math.abs(r[k] - first(r)[k]) > 3) || r.frame < first(r).frame - 1)).map(tell));
say('above 100% the box is as wide as its paper, up to the column', rows.filter((r) => r.z > 100 && Math.abs(r.box - Math.min(r.w - 2, r.paper + 6)) > 5).map(tell));
say('page view, nothing chosen: the box stands at its left edge after every press', rows.filter((r) => r.paged && r.state === 'nothing chosen' && r.left !== 0).map(tell));
const free = arg('--free', null); if (free) { const was = JSON.parse(fs.readFileSync(free, 'utf8')).rows.filter((r) => !r.paged), now = rows.filter((r) => !r.paged); say('free view: frame, box, inner width and scroll at every zoom as before', now.length === was.length ? now.filter((r, i) => JSON.stringify(r) !== JSON.stringify(was[i])).map(tell) : [['rows', now.length, was.length]]); }
say('the page never scrolls sideways', rows.filter((r) => r.side > 0).map(tell));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, rows }, null, 1));
console.log('| column | state | order | zoom | frame | box | inner | scrolled |\n|---|---|---|---|---|---|---|---|'); for (const r of rows) console.log(`| ${r.w} | ${r.state} | ${r.order} | ${r.z}% | ${r.frame} | ${r.box} | ${r.inner} | ${r.left} |`);
await page.close?.();
process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
