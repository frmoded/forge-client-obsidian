// 2026-12-02-1081 - the circle widgets follow the APP's theme in a REAL Chrome sandboxed blob frame built the way the plugin builds it (sandbox first, then src, attached last), with the OS scheme emulated the opposite way round:
//   OS light + app dark = dark widgets; OS dark + app light = light widgets; swapping the frame's src (what the theme follower does on a change) re-evaluates the page; the unthemed file (the control: app light, OS dark) comes out dark, so the rewrite is what decides.
// It uses the SAME `themedWidgetHtml` as the plugin (src/widget-iframe-core.ts, no obsidian import). What it cannot show: Obsidian's own Electron (Chromium 142) and its `theme-dark` class on `body`; that is CCQA's check (app Dark, OS light).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-widget-theme.mjs [--vault ~/projects/music-theory] [--out <dir>]        exit 0 = every verdict true. A heavy run: bash scripts/heavy-guard.sh --what "<label>" -- node scripts/dev/measure-widget-theme.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { themedWidgetHtml } from '../../src/widget-iframe-core.ts';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';
import { pageTheme } from './page-theme-core.mjs';   // 1208: a transparent page is judged by its ink, not read as black   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
const probeErrors = [];
countVerdicts(() => verdict); // 1142 A.2: the verdict count is printed on every exit, a crash included

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/widget-theme')).replace(/^~/, os.homedir());
fs.mkdirSync(OUT, { recursive: true });
const DIR = path.join(VAULT, 'circle_of_fifths/resources/html');
const FILES = fs.readdirSync(DIR).filter((f) => /^circle_.*\.html$/.test(f)).sort();
const INSTRUMENT = `<script>(function () { window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } }); })();</script>\n`;
const lum = (c) => { const m = String(c).match(/\d+(\.\d+)?/g)?.map(Number) ?? [255, 255, 255]; return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
const verdict = {}, numbers = {};

async function host(file, mode, os_, rawApp = 'dark') {
  const raw = fs.readFileSync(path.join(DIR, file), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const texts = { light: themedWidgetHtml(raw, false), dark: themedWidgetHtml(raw, true), raw };
  const page = await openPage({ dir: VAULT, width: 460, height: 700, pageHtml: `<!doctype html><meta charset="utf-8"><body class="theme-${mode === 'raw' ? rawApp : mode}" style="margin:0"><style>body.theme-dark{color-scheme:dark;background:#111}</style>
<script>
  window.__ans = {}; var n = 0, T = ${JSON.stringify(texts).replace(/</g, '\\u003c')}; window.addEventListener('message', function (e) { var d = e.data || {}; if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 5); }); };
  // the plugin's order: sandbox and src first, attach last
  window.build = function (which) { var f = document.createElement('iframe'); f.id = 'f'; f.sandbox.add('allow-scripts'); f.style.cssText = 'width:440px;height:600px;border:0;display:block'; f.src = URL.createObjectURL(new Blob([T[which]], { type: 'text/html' })); document.body.appendChild(f); };
  window.swap = function (which) { var f = document.getElementById('f'); window.__loaded = false; f.onload = function () { window.__loaded = true; }; var old = f.src; f.src = URL.createObjectURL(new Blob([T[which]], { type: 'text/html' })); URL.revokeObjectURL(old); };
  window.build(${JSON.stringify(mode)});
</script>` });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: os_ }] }); await sleep(700);
  return { page, probe: trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors), swap: async (which) => { await page.ev(`window.swap(${JSON.stringify(which)})`); for (let i = 0; i < 200 && !(await page.ev('window.__loaded === true')); i++) await sleep(25); await sleep(250); } };
}
const body = (g) => g.probe(`(function () { var s = getComputedStyle(document.body); return { bg: s.backgroundColor, fg: s.color, mq: matchMedia('(prefers-color-scheme: dark)').matches }; })()`);

for (const file of FILES) {
  const tag = file.replace(/\.html$/, '');
  for (const [app, osScheme] of [['dark', 'light'], ['light', 'dark']]) {
    const g = await host(file, app, osScheme); const b = await body(g);
    verdict[`${tag}_app${app}_os${osScheme}_${app === 'dark' ? 'darkPage' : 'lightPage'}`] = pageTheme(b) === app;
    numbers[`${tag}_app${app}_os${osScheme}`] = { bg: b.bg, fg: b.fg, theme: pageTheme(b), mediaQueryInFrame: b.mq };
    await g.swap(app === 'dark' ? 'light' : 'dark'); const c = await body(g);          // the follower's swap: the other theme
    verdict[`${tag}_app${app}_os${osScheme}_srcSwapTurnsIt`] = pageTheme(c) === (app === 'dark' ? 'light' : 'dark');
    await g.page.shot(path.join(OUT, `${tag}-app-${app}-os-${osScheme}.png`), { x: 0, y: 0, width: 460, height: 420 }); g.page.close();
  }
}
// the baselines: the file as it is (no rewrite). (1) app dark + OS light: in THIS Chrome the frame follows the page's `color-scheme`, so it comes out dark by itself (that is what 1078 measured; CCQA's Obsidian, Chromium 142, did not: the number is recorded, not judged).
// (2) the CONTROL that shows the rewrite is what decides: app LIGHT + OS dark, unthemed, comes out DARK (the OS wins); the themed text above came out light in the same setup.
{
  const g = await host(FILES[0], 'raw', 'light', 'dark'); const b = await body(g); numbers.baselineUnthemed_appDark_osLight = { bg: b.bg, mediaQueryInFrame: b.mq }; g.page.close();
  const h = await host(FILES[0], 'raw', 'dark', 'light'); const c = await body(h); numbers.baselineUnthemed_appLight_osDark = { bg: c.bg, mediaQueryInFrame: c.mq }; verdict.control_unthemedAppLightOsDark_isDarkSoTheRewriteIsWhatDecides = pageTheme(c) === 'dark'; h.page.close();
}
finishMeasure({ tag: 'widget-theme', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
const bad = Object.entries(verdict).filter(([, v]) => v !== true);
console.log(JSON.stringify(numbers)); console.log(JSON.stringify(verdict, null, 1)); console.log(`${Object.keys(verdict).length} verdicts, ${bad.length ? 'NOT all true' : 'all true'}; shots in ${OUT}`);
process.exit(bad.length ? 1 : 0);
