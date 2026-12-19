#!/usr/bin/env node
// 2026-12-09-1132 - SURVEY (not a gate): every bundled gadget .html of the music-theory vault, in real headless Chrome in the sandboxed blob iframe the plugin uses, with its baked caption block taken out (the page draws it now), at 800, 640, 500, 400, 360 and 328 px:
// the box that holds its content (left, right, bottom edge of every visible descendant of body, the body's own height, the document's horizontal overflow). Says which gadgets are fluid (fill the frame), which are narrower than the frame and where they sit (left, centred), and how much empty height the page has under its content.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what gadget-survey -- node scripts/dev/survey-gadget-layout-1132.mjs [--vault <dir>] [--out <file.json>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openPage, sleep } from './cdp.mjs';
import { callerLocation, finishMeasure, isProbeError } from './probe-errors-core.mjs';   // 2026-12-19-1208: a geometry row that is an 'ERR ...' string is a failure, not a row
const probeErrors = [];

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1132/survey.json')).replace(/^~/, os.homedir());
const files = execFileSync('git', ['ls-files', '-z', '*/resources/html/*.html'], { cwd: VAULT, encoding: 'utf8' }).split('\0').filter(Boolean).sort();
const WIDTHS = [800, 640, 500, 400, 360, 328];
const GEOM = `(function () {
  var L = 1e9, R = -1e9, B = 0, T = 1e9, n = 0, els = document.body.querySelectorAll('*');
  for (var i = 0; i < els.length; i++) { var e = els[i], tag = e.tagName; if (/^(SCRIPT|STYLE|LINK|META)$/.test(tag)) continue; if (e.closest('svg') && tag.toLowerCase() !== 'svg') continue;
    var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue; var r = e.getBoundingClientRect(); if (r.width <= 2 || r.height <= 2) continue;
    L = Math.min(L, r.left); R = Math.max(R, r.right); B = Math.max(B, r.bottom); T = Math.min(T, r.top); n++; }
  var bb = document.body.getBoundingClientRect();
  return { L: Math.round(L), R: Math.round(R), B: Math.round(B), T: Math.round(T), n: n, vw: document.documentElement.clientWidth, bodyH: Math.ceil(bb.height), bodyL: Math.round(bb.left), bodyW: Math.round(bb.width), hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth, docH: document.documentElement.scrollHeight };
})()`;
const INSTRUMENT = `<script>(function () { window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } }); })();</script>\n`;
const host = `<!doctype html><html style="background:#DCE6F5"><meta charset="utf-8"><body style="margin:0">
<iframe id="f" sandbox="allow-scripts" style="width:800px;height:1600px;border:0;display:block"></iframe>
<script>
  window.__ans = {}; var n = 0; window.addEventListener('message', function (e) { var d = e.data || {}; if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q, ms) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 20); setTimeout(function () { clearInterval(t); ok('TIMEOUT'); }, ms || 4000); }); };
  window.load = function (path) { return fetch(path).then(function (r) { return r.text(); }).then(function (t) {
    t = t.replace(/<!-- caption BEGIN -->[\\s\\S]*?<!-- caption END -->\\n?/, ''); var i = t.indexOf('<script'); t = i >= 0 ? t.slice(0, i) + ${JSON.stringify(INSTRUMENT).replace(/</g, '\\u003c')} + t.slice(i) : t + ${JSON.stringify(INSTRUMENT).replace(/</g, '\\u003c')};
    var f = document.getElementById('f'); f.style.width = '800px'; f.src = URL.createObjectURL(new Blob([t], { type: 'text/html' })); return new Promise(function (ok) { f.onload = function () { setTimeout(ok, 700); }; }); }); };
  window.setW = function (w) { document.getElementById('f').style.width = w + 'px'; return new Promise(function (ok) { setTimeout(ok, 350); }); };
</script>`;
const page = await openPage({ dir: VAULT, width: 820, height: 1700, pageHtml: host });
await sleep(500);
const result = {};
for (const f of files) {
  try {
    await page.ev(`window.load(${JSON.stringify('/' + f)})`);
    const row = {};
    for (const w of WIDTHS) { await page.ev(`window.setW(${w})`); row[w] = await page.ev(`window.probe(${JSON.stringify(GEOM)})`); if (isProbeError(row[w])) probeErrors.push({ step: `${f.split('/').pop()} at ${w}`, element: '(the gadget geometry probe)', error: row[w].slice(4, 160) }); }
    result[f] = row;
  } catch (e) { result[f] = { error: String(e.message ?? e) }; }
}
const sv = {}, fm = finishMeasure({ tag: 'survey', verdict: sv, numbers: result, errors: probeErrors }); for (const k of fm.reds) { console.log('FAIL', k); process.exitCode = 1; }          // 2026-12-19-1208
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
for (const [f, row] of Object.entries(result)) { if (row.error) { console.log(f.split('/').pop(), 'ERROR', row.error); continue; } const g = (w) => { const r = row[w]; return typeof r === 'object' ? `${r.L}-${r.R}/${r.vw} H${r.bodyH}${r.hOver > 0 ? ' OVER' + r.hOver : ''}` : String(r); }; console.log(f.split('/').pop().padEnd(52), g(800).padEnd(22), g(500).padEnd(22), g(328)); }
page.close?.();
