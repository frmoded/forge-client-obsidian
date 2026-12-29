#!/usr/bin/env node
// 2026-12-22-1232 - "no mark of the staff lies outside the svg", for EVERY key of `triad_build_the_triads_of_a_key` (13 keys), in REAL headless Chrome in the shipped mount (a sandboxed iframe holding the page as a blob), light and dark, at 360 and 700 px.
// CCQA's check (step 3, finding F1): in B major and B-flat major the seventh triad's top head sat at staff position 14, 2.2 px below the svg's top edge, so its top 1.7 px was cut (the svg hides overflow). A mark is OUTSIDE when its bounding box leaves the svg's box by more than 0.01 px on any side.
// (Chrome's bounding box of a rotated head is the box of the rotated rectangle: a little larger than the ellipse, so this check is the stricter one.) Every verdict names its number; the frame height (the body) and the staff box are recorded per key, for the embed height pin.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what triad-clip-1232 -- node scripts/dev/measure-triad-clip-1232.mjs [--vault ~/projects/music-theory] [--out <dir>] [--widths 360,700]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';
import { pagePath } from './retired-pages.mjs';
const probeErrors = [];
const verdict = countVerdicts({}), numbers = {};

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1232/clip')).replace(/^~/, os.homedir());
const WIDTHS = arg('--widths', '360,700').split(',').map(Number);
const FILE = 'triads/resources/html/triad_build_the_triads_of_a_key.html';
const HOST = { light: '#DCE6F5', dark: '#2B1F45' };
const KEYS = 13;                       // the page's tkKeys(): 12 sectors and the second spelling of the sixth (G-flat)
const TOL = 0.01;
fs.mkdirSync(OUT, { recursive: true });
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(width, scheme) {
  const served = fs.readFileSync(pagePath(path.join(VAULT, FILE)), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><html style="color-scheme:${scheme};background:${HOST[scheme]}"><meta charset="utf-8"><body style="margin:0;background:${HOST[scheme]}">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1400px;border:0;display:block"></iframe>
<script>
  window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 20); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 1500, pageHtml: host });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await sleep(900);
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors);
  return { page, probe };
}
/** How far each side of the staff's own marks leaves the svg's box (px, 0 when inside), the frame height and the staff box. */
const CLIP = `(function () {
  var r2 = function (v) { return Math.round(v * 100) / 100; }, s = document.getElementById('staff'), sb = s.getBoundingClientRect(), o = { top: 0, bottom: 0, left: 0, right: 0 }, worst = '', n = 0;
  Array.prototype.forEach.call(s.querySelectorAll('*'), function (m) {
    if (/\\bhit\\b/.test(m.getAttribute('class') || '')) return;                      // the transparent tap target is not a mark
    var b = m.getBoundingClientRect(); if (!b.width && !b.height) return; n++;
    var t = sb.top - b.top, bo = b.bottom - sb.bottom, l = sb.left - b.left, r = b.right - sb.right;
    if (t > o.top) { o.top = t; worst = m.tagName.toLowerCase() + ' ' + (m.getAttribute('class') || ''); } if (bo > o.bottom) o.bottom = bo; if (l > o.left) o.left = l; if (r > o.right) o.right = r;
  });
  var heads = s.querySelectorAll('ellipse.head').length, ph = document.getElementById('prompt').textContent;
  return { top: r2(o.top), bottom: r2(o.bottom), left: r2(o.left), right: r2(o.right), worst: worst, marks: n, heads: heads, prompt: ph, body: Math.ceil(document.body.getBoundingClientRect().height), scrollH: document.documentElement.scrollHeight,
    hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth, staffBox: [r2(sb.left), r2(sb.top), r2(sb.width), r2(sb.height)].join(' '), viewBox: s.getAttribute('viewBox') };
})()`;

for (const scheme of ['light', 'dark']) for (const width of WIDTHS) {
  const g = await mount(width, scheme), prompts = [];
  for (let i = 0; i < KEYS; i++) {
    await g.probe(`window.__earRandom = function () { return ${(i + 0.5) / KEYS}; }; 1`);
    const c = await g.probe(`(function () { var b = document.getElementById('next').getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`);
    await g.page.click(c.x, c.y); await sleep(250);
    const v = await g.probe(CLIP), tag = `${scheme}${width}_key${i}`;
    prompts.push(v.prompt); numbers[tag] = v;
    const outside = Math.max(v.top, v.bottom, v.left, v.right);
    verdict[`${tag}_noMarkOutsideTheSvg_${v.prompt.replace(/^The triads of /, '').replace(/[^A-Za-z0-9♯♭ ]/g, '').trim().replace(/ /g, '')}`] = v.heads === 21 && outside <= TOL;
    verdict[`${tag}_noSidewaysScroll`] = v.hOver <= 0;
  }
  verdict[`${scheme}${width}_thirteenDifferentKeysWereAsked`] = new Set(prompts).size === KEYS;
  numbers[`${scheme}${width}_prompts`] = prompts;
  await g.page.close?.();
}
finishMeasure({ tag: 'triad-clip-1232', verdict, numbers, errors: probeErrors });
const bad = Object.entries(verdict).filter(([, v]) => v !== true);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict }, null, 1));
const rows = Object.entries(numbers).filter(([, v]) => v && typeof v === 'object' && 'body' in v).map(([k, v]) => `${k} top=${v.top} bottom=${v.bottom} left=${v.left} right=${v.right} (${v.worst || '-'}) body=${v.body} staff=${v.staffBox} ${v.prompt}`);
console.log(rows.join('\n')); console.log(`\n${Object.keys(verdict).length} verdicts, ${bad.length} false`);
for (const [k] of bad.slice(0, 40)) console.log('FALSE', k);
process.exit(bad.length ? 1 : 0);
