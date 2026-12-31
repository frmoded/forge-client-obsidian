#!/usr/bin/env node
// 2026-12-09-1132 - CAPTIONS DRAWN OUTSIDE THE FRAME, EVERYTHING CENTRED, FRAMES AS TALL AS THEIR CONTENT, in REAL headless Chrome (CDP), under Obsidian's OWN app.css (the installed app's, extracted by scripts/dev/asar-cat.mjs) and the plugin's REAL styles.css.
// The plugin's own modules run, bundled with esbuild: the REAL html-embed code-block processor (registerHtmlEmbedProcessor: parse, the bundled-aware lookup, the sandboxed blob iframe with the measuring script injected, the frame follower, the caption element)
// and the REAL image captioner (registerFigureCaptions: the observer, captions.json). Stand-ins: the `obsidian` module (TFile only), the vault (the BUNDLED music-theory library on disk, files listed up front) and Obsidian's DOM for an embedded image
// (a `span.internal-embed.image-embed` in Reading view, a `div.internal-embed.image-embed` in Live Preview), modelled from Obsidian's documented class names: real Obsidian is the driver's install check (C1), not this script.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-figures-1132.mjs [--out <dir>] [--vault <bundled library dir>] [--app-css <file>] [--sweep]      exit 0 = every verdict true
// Per exercise (the three rings) x column width (700, 600, 500, 400, 360, 328) x theme (light, dark), and, with --sweep (default on), every bundled gadget at columns 700, 400 and 328 (light):
//   heightFollows   the frame is its content's bottom edge plus at most 12 px (no empty band under the widget), and the document has no vertical scroll inside it
//   centred         the figure (frame) is centred in the column (+-1.5 px); a content as wide as the column fills it
//   captionBelow    the caption element is OUTSIDE the iframe, its top at or under the frame's bottom (within 14 px), centred (+-1.5 px) on the frame, no wider than the frame; no `.fig-cap` inside the gadget
//   settled         (1145) before a row is taken, two readings 300 ms apart agree (frame height and width within 0.5 px)
//   stable          two readings 600 ms apart give the same height (the frame is a fixpoint, no growth loop)
//   noErrors        no page error, no console error
// Images: two embedded pictures in ONE paragraph, in Reading view and in Live Preview, at columns 800, 640, 500, 400, 360, 328: an equal-width row, centred, at 640 and 800; wrapped and each centred at 328 to 400; a caption under each, centred on it, as wide as it.
// P3 (the lean edition is as it was): without body class `forge-music-edition` the frame keeps the block's number, has no figure wrapper, no caption, no measuring script, and an image embed gets no caption.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { stuckAtHint, firstOpenOk, resizeOk } from './embed-height-core.mjs';   // 2026-12-13-1147 A.4
import { callerLocation, finishMeasure, isProbeError } from './probe-errors-core.mjs';   // 2026-12-19-1208: the probe of this measure runs inside the page (window.measureEmbed asks the embed's frame): an 'ERR ...' in its `inner` answer is a false verdict naming the place
const probeErrors = [];
countVerdicts(() => verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1132')).replace(/^~/, os.homedir());
const BUNDLE = arg('--vault', path.join(ROOT, 'assets/vaults/music-theory'));
const APP_CSS = arg('--app-css', path.join(os.homedir(), '.forge-mem-evidence/1132/app.css'));
const SWEEP = !process.argv.includes('--no-sweep');
fs.mkdirSync(OUT, { recursive: true });

const walk = (dir, base = dir, acc = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f, base, acc); else acc.push(path.relative(base, f)); } return acc; };
const FILES = walk(BUNDLE).filter((f) => !f.startsWith('.')); const GADGETS = FILES.filter((f) => /\/resources\/html\/[^/]+\.html$/.test(f)).sort();
const EXERCISES = [['circle_of_fifths/resources/html/circle_of_fifths.html#exercise=middle_ring', 472], ['circle_of_fifths/resources/html/circle_of_fifths.html#exercise=inner_ring', 472], ['circle_of_fifths/resources/html/circle_of_fifths.html#exercise=sharps_flats', 487], ['circle_of_fifths/resources/html/circle_of_fifths.html#exercise=outer_ring', 430], ['circle_of_fifths/resources/html/circle_exercise_signature_to_key.html', 600], ['circle_of_fifths/resources/html/circle_exercise_neighbours.html', 600], ['circle_of_fifths/resources/html/circle_exercise_key_to_signature.html', 600], ['circle_of_fifths/resources/html/circle_exercise_hear_distance.html', 600]];   // 2026-12-14-1154: the two level exercises are measured as the rings are (first open and after a resize, every width, both themes); no note embeds them, 600 is the hint the sweep always gave them   // 2026-12-30-1338: the four exercises that fill the wheel are settings of the wheel since 1333 and 1336, their pages are retired (1337; the old outer_ring page is the MIDDLE ring, the old augmented_ring page the OUTER one); the hints are the heights their lessons declare
/** A name for a verdict: the page, or the value of `#exercise=`. */
const nameOf = (file) => file.split('#exercise=')[1] ?? path.basename(file, '.html');

// ---- the plugin's own modules, bundled -------------------------------------------------------------------------------------------------------------------------------------------------------
const stubs = { name: 'stubs', setup(b) {
  b.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'stub' }));
  b.onResolve({ filter: /bundled-assets\.generated/ }, () => ({ path: 'assets', namespace: 'stub' }));
  b.onLoad({ filter: /^obsidian$/, namespace: 'stub' }, () => ({ contents: 'export class TFile { constructor(p) { this.path = p; } } export class Notice {} export class MarkdownView {} export class Plugin {} export class ItemView {} export class Modal {} export class Setting {} export class PluginSettingTab {}', loader: 'js' }));
  b.onLoad({ filter: /^assets$/, namespace: 'stub' }, () => ({ contents: 'export const BUNDLED_ASSETS = {};', loader: 'js' }));
} };
const entry = `import { TFile } from 'obsidian'; import { registerHtmlEmbedProcessor } from './src/html-embed-view.ts'; import { registerFigureCaptions } from './src/figure-captions-view.ts'; window.__F = { TFile, registerHtmlEmbedProcessor, registerFigureCaptions };`;
const bundled = await build({ stdin: { contents: entry, resolveDir: ROOT, sourcefile: 'entry-1132.ts', loader: 'ts' }, bundle: true, format: 'iife', write: false, platform: 'browser', target: 'es2020', plugins: [stubs], logLevel: 'error' });
const BUNDLE_JS = bundled.outputFiles[0].text;
const APP = fs.existsSync(APP_CSS) ? fs.readFileSync(APP_CSS, 'utf8') : '';
const STYLES = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const INSTRUMENT = "window.addEventListener('message',function(e){if(e.data&&e.data.q){var r;try{r=(0,eval)(e.data.q)}catch(x){r='ERR '+x}parent.postMessage({a:e.data.id,r:r},'*')}});";

const hostHtml = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/__app.css"><link rel="stylesheet" href="/__styles.css"><style>/* CodeMirror 6 base theme (CM injects it from JS; it is not in app.css): what the stand-in Live Preview needs to lay a line out as the real editor does */
.cm-editor { position: relative; display: flex; flex-direction: column; } .cm-scroller { display: flex !important; align-items: flex-start !important; overflow: auto; position: relative; font-family: monospace; line-height: 1.4; }
.cm-content { flex-grow: 2; flex-shrink: 0; display: block; white-space: pre; word-wrap: normal; box-sizing: border-box; min-height: 100%; padding: 4px 0; } .cm-line { display: block; padding: 0 2px 0 6px; } .cm-lineWrapping { white-space: pre-wrap; word-break: break-word; overflow-wrap: anywhere; flex-shrink: 1; }</style></head>
<body class="theme-light mod-macos is-frameless"><div class="app-container"><div class="horizontal-main-container"><div class="workspace"><div class="workspace-split mod-vertical mod-root"><div class="workspace-tabs"><div class="workspace-tab-container"><div class="workspace-leaf"><div class="workspace-leaf-content">
<div class="view-content"><div id="mode" class="markdown-reading-view"><div class="markdown-preview-view markdown-rendered"><div id="sizer" class="markdown-preview-sizer markdown-preview-section" style="width:700px;max-width:100%;margin:0 auto"><div id="col"></div></div></div></div></div>
</div></div></div></div></div></div></div></div>
<script src="/__bundle.js"></script>
<script>
  window.__ans = {}; window.__n = 0; window.__errs = [];
  window.addEventListener('error', function (e) { window.__errs.push('error: ' + e.message); });
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.a) window.__ans[d.a] = d.r; });
  var origErr = console.error; console.error = function () { window.__errs.push('console.error: ' + Array.prototype.join.call(arguments, ' ')); origErr.apply(console, arguments); };
  window.__files = new Set(${JSON.stringify(FILES)});
  window.__plugin = { register: function () {}, registerEvent: function () {}, registerMarkdownCodeBlockProcessor: function (lang, cb) { window.__proc = cb; },
    app: { workspace: { on: function () { return {}; }, iterateAllLeaves: function () {} }, metadataCache: { getFileCache: function () { return null; } },
      vault: { getAbstractFileByPath: function (p) { return window.__files.has(p) ? new window.__F.TFile(p) : null; },
        read: function (f) { return fetch('/' + encodeURI(f.path)).then(function (r) { return r.text(); }).then(function (t) { return /\\.html$/.test(f.path) ? t + '<script>' + ${JSON.stringify(INSTRUMENT)} + '<' + '/script>' : t; }); } } } };
  window.setMusic = function (on) { document.body.classList.toggle('forge-music-edition', on); };
  window.setTheme = function (dark) { document.body.classList.toggle('theme-dark', dark); document.body.classList.toggle('theme-light', !dark); };
  window.setColumn = function (w) { document.getElementById('sizer').style.width = w + 'px'; };
  window.probe = function (frame, q) { var id = ++window.__n; frame.contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 20); setTimeout(function () { clearInterval(t); ok('TIMEOUT'); }, 4000); }); };
  window.start = function () { window.__F.registerHtmlEmbedProcessor(window.__plugin); window.__F.registerFigureCaptions(window.__plugin); };
  window.renderEmbed = async function (path, h, third) {
    window.__errs.length = 0; var col = document.getElementById('col'); col.innerHTML = ''; var pre = document.createElement('div'); pre.className = 'el-pre'; var el = document.createElement('div'); el.className = 'block-language-html-embed'; pre.appendChild(el); col.appendChild(pre);
    await window.__proc(path + '\\n' + h + (third ? '\\n' + third : '') + '\\n', el, {}); return el;
  };
  var R = function (e) { if (!e) return null; var r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  window.measureEmbed = async function () {
    var col = document.getElementById('col'), fig = col.querySelector('.forge-embed-figure'), frame = col.querySelector('iframe'), cap = col.querySelector('.forge-fig-caption');
    // 2026-12-10-1143: "what the page draws" leaves out what a clipped box of 2 px or less holds (the gadgets' .sr hidden names): walked up the ancestors here, independently of the
    // plugin's own list (frame-measure-core.ts). Before, this walk counted the hidden names of circle_of_fifths_with_diminished (15 px below the wheel), so its frame, now as tall as
    // the wheel, read as 10 px short.
    var inner = frame ? await window.probe(frame, 'JSON.stringify((function(){var L=1e9,R=-1e9,B=0,els=document.body.querySelectorAll("*");for(var i=0;i<els.length;i++){var e=els[i];if(/^(SCRIPT|STYLE|LINK|META)$/.test(e.tagName))continue;if(e.closest("svg")&&e.tagName.toLowerCase()!=="svg")continue;var hid=false;for(var a=e.parentElement;a&&a!==document.body;a=a.parentElement){var ar=a.getBoundingClientRect(),ac=getComputedStyle(a);if((ar.width<=2||ar.height<=2)&&((ac.overflow&&ac.overflow!=="visible")||(ac.clip&&ac.clip!=="auto")))hid=true}if(hid)continue;var cs=getComputedStyle(e);if(cs.display==="none"||cs.visibility==="hidden"||cs.opacity==="0")continue;var r=e.getBoundingClientRect();if(r.width<=2||r.height<=2)continue;L=Math.min(L,r.left);R=Math.max(R,r.right);B=Math.max(B,r.bottom)}return{L:L,R:R,B:B,vw:document.documentElement.clientWidth,sh:document.documentElement.scrollHeight,ch:document.documentElement.clientHeight,noScroll:getComputedStyle(document.documentElement).overflowY==="hidden",figcap:document.querySelectorAll(".fig-cap").length,measure:document.querySelectorAll("script[data-forge-frame-measure]").length}})())').then(JSON.parse) : null;
    return { col: R(col), fig: R(fig), frame: R(frame), cap: R(cap), inner: inner, frameStyleH: frame ? frame.style.height : null, hasFig: !!fig, hasCap: !!cap, capText: cap ? cap.textContent : null, capInsideFrame: !!(frame && cap && frame.contains(cap)), errs: window.__errs.slice() };
  };
  window.imageNote = function (kind, a, b, width) {
    var col = document.getElementById('col'); col.innerHTML = '';
    document.getElementById('mode').className = kind === 'reading' ? 'markdown-reading-view' : 'markdown-source-view mod-cm6 is-live-preview';
    var mk = function (tag, src) { var e = document.createElement(tag); e.className = 'internal-embed image-embed is-loaded' + (kind === 'lp' ? ' cm-widget' : ''); e.setAttribute('src', src); e.setAttribute('alt', src.split('/').pop()); e.setAttribute('width', String(width)); if (kind === 'lp') { var w = document.createElement('div'); w.className = 'image-wrapper'; var i = document.createElement('img'); i.src = '/' + src; i.setAttribute('width', String(width)); w.appendChild(i); e.appendChild(w); } else { var i2 = document.createElement('img'); i2.src = '/' + src; i2.setAttribute('width', String(width)); e.appendChild(i2); } return e; };
    var tag = kind === 'reading' ? 'span' : 'div';
    if (kind === 'reading') { var el = document.createElement('div'); el.className = 'el-p'; var p = document.createElement('p'); p.appendChild(mk(tag, a)); if (b) { p.appendChild(document.createTextNode(' ')); p.appendChild(mk(tag, b)); } el.appendChild(p); col.appendChild(el); }
    else { var cm = document.createElement('div'); cm.className = 'cm-editor'; var sc = document.createElement('div'); sc.className = 'cm-scroller'; var sz = document.createElement('div'); sz.className = 'cm-sizer'; var cc = document.createElement('div'); cc.className = 'cm-contentContainer'; var ct = document.createElement('div'); ct.className = 'cm-content cm-lineWrapping'; var line = document.createElement('div'); line.className = 'cm-line'; line.appendChild(mk(tag, a)); if (b) { line.appendChild(document.createTextNode(' ')); line.appendChild(mk(tag, b)); } ct.appendChild(line); cc.appendChild(ct); sz.appendChild(cc); sc.appendChild(sz); cm.appendChild(sc); col.appendChild(cm); }
    return true;
  };
  // 2026-12-11-1145 (R5): the A/B for 'one picture alone is unchanged': the same embeds with the old rule (vertical-align: top) set inline.
  window.vAlign = function (v) { Array.prototype.forEach.call(document.querySelectorAll('#col .image-embed'), function (e) { e.style.verticalAlign = v; }); return true; };
  window.measureImages = function () {
    var col = document.getElementById('col'), embeds = Array.prototype.slice.call(col.querySelectorAll('.image-embed')), c = R(col);
    return { col: c, para: R(col.querySelector('p, .cm-line')), items: embeds.map(function (e) { var img = e.querySelector('img'), cap = e.querySelector(':scope > .forge-fig-caption'); return { embed: R(e), img: R(img), cap: R(cap), capText: cap ? cap.textContent : null, loaded: img ? img.complete && img.naturalWidth > 0 : false }; }) };
  };
</script></body></html>`;

const page = await openPage({ dir: BUNDLE, width: 900, height: 1500, pageHtml: hostHtml, routes: {
  'GET /__app.css': async (q, r) => { r.writeHead(200, { 'content-type': 'text/css' }); r.end(APP); },
  'GET /__styles.css': async (q, r) => { r.writeHead(200, { 'content-type': 'text/css' }); r.end(STYLES); },
  'GET /__bundle.js': async (q, r) => { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(BUNDLE_JS); },
} });
const verdicts = {}, detail = {}; let bad = 0;
const v = (name, ok, info) => { verdicts[name] = !!ok; if (!ok) { bad++; detail[name] = info; console.log('FAIL', name, JSON.stringify(info)); } };
const J = async (e) => { const where = callerLocation(new Error().stack), r = await page.ev(e); if (r && typeof r === 'object' && isProbeError(r.inner)) probeErrors.push({ step: where, element: '(the embed frame)', error: r.inner.slice(4, 160) }); return r; };          // 2026-12-19-1208
const approx = (a, b, t) => Math.abs(a - b) <= t;
await J('window.start()'); await J('window.setMusic(true)'); await sleep(200);

if (process.env.FIG_DEBUG_LP) { await J('window.setMusic(true)'); await J('window.setColumn(800)'); await J(`window.imageNote('lp', ${JSON.stringify('circle_of_fifths/resources/images/diletsky_circle.jpg')}, ${JSON.stringify('circle_of_fifths/resources/images/coltrane_circle.jpg')}, 300)`); await sleep(1200);
  console.log(JSON.stringify(await J(`(function () { var out = {}; ['.cm-editor', '.cm-scroller', '.cm-sizer', '.cm-contentContainer', '.cm-content', '.cm-line', '.image-embed', '.image-wrapper', 'img'].forEach(function (sel) { var e = document.querySelector('#col ' + sel); if (!e) { out[sel] = null; return; } var cs = getComputedStyle(e), r = e.getBoundingClientRect(); out[sel] = { display: cs.display, position: cs.position, w: Math.round(r.width), h: Math.round(r.height), width: cs.width, maxWidth: cs.maxWidth, height: cs.height, overflow: cs.overflow, visibility: cs.visibility, flex: cs.flex }; }); return out; })()`), null, 1)); page.close(); process.exit(0); }
async function embedCase(label, file, declared, col, dark, third = null) {
  await J(`window.setTheme(${dark})`); await J(`window.setColumn(${col})`); await J('window.setMusic(true)');
  await J(`window.renderEmbed(${JSON.stringify(file)}, ${declared}, ${JSON.stringify(third)}).then(function () { return 1; })`); await sleep(900);
  // 2026-12-11-1145 C.3 (1143 recommendation 1: the sweep read rows while a frame was still resizing after load): wait until TWO readings 300 ms apart agree (frame height and width within 0.5 px; at most 20 tries = 6 s), THEN take the row: the `stable_` check below compares that settled reading with one 600 ms later.
  const sameBox = (x, y) => x.frame && y.frame && Math.abs(x.frame.h - y.frame.h) <= 0.5 && Math.abs(x.frame.w - y.frame.w) <= 0.5;
  let prev = await J('window.measureEmbed()'), settled = false, tries = 0, cur = prev;
  for (; tries < 20; tries++) { await sleep(300); cur = await J('window.measureEmbed()'); if (sameBox(prev, cur)) { settled = true; break; } prev = cur; }
  const m1 = cur; await sleep(600); const m2 = await J('window.measureEmbed()');
  const k = `${label}_${col}_${dark ? 'dark' : 'light'}`, f = m2.frame, c = m2.col, cap = m2.cap, g = m2.inner;
  v(`settled_${k}`, settled, { tries, prev: prev.frame, cur: cur.frame });
  v(`heightFollows_${k}`, g && f && f.h >= g.B - 1 && f.h - g.B <= 12 && g.noScroll && g.sh - g.ch <= 40, { frameH: f?.h, contentBottom: g?.B, scrollH: g?.sh, clientH: g?.ch, noScroll: g?.noScroll });
  const colMid = (c.l + c.r) / 2;
  v(`centred_${k}`, f && (approx((f.l + f.r) / 2, colMid, 1.5) || false), { frame: f, col: c });
  if (CAPS[file]) v(`captionBelow_${k}`, cap && m2.hasFig && !m2.capInsideFrame && cap.t >= f.b - 0.5 && cap.t - f.b <= 14 && approx((cap.l + cap.r) / 2, (f.l + f.r) / 2, 1.5) && cap.w <= f.w + 1 && g.figcap === 0, { cap, frame: f, figcapInside: g?.figcap });
  else { v(`noEntryNoCaption_${k}`, !cap && g.figcap === 0, { cap }); if (!UNCAPTIONED.includes(file)) UNCAPTIONED.push(file); }
  v(`stable_${k}`, m1.frame && Math.abs(m1.frame.h - f.h) <= 1 && Math.abs(m1.frame.w - f.w) <= 1, { first: m1.frame, second: f });
  v(`noErrors_${k}`, m2.errs.length === 0, m2.errs);
  return { file, col, dark, declared, frameH: f.h, frameW: f.w, colW: c.w, contentW: g ? g.R - g.L : null, bottom: g?.B, capH: cap?.h, capText: m2.capText };
}

const CAPS = JSON.parse(fs.readFileSync(path.join(BUNDLE, 'captions.json'), 'utf8')); const UNCAPTIONED = [];
const rows = [];
// ---- 2026-12-13-1147 A.4 (CCQA note on f0b704a): a ring exercise embed at 700 px in Live Preview once stayed at the note's hint (506) instead of its content (398). Two cases the settled reading below cannot see, judged by embed-height-core:
// (1) FIRST OPEN: the frame's height read every ~100 ms from the moment the embed is rendered (before the page has painted or measured) to 3 s: it must not stay at the hint when the content differs, and must end at the settled height;
// (2) AFTER A RESIZE: one embed, the column 700 -> 360 -> 700 -> 500 -> 700: after each change the frame settles where a FRESH open at that column settled. All three exercises, light, columns 700, 500, 360.
// The numbers are also written as `embedHeights` (hint, fresh settled frame height per column, the first readings) for the FEEDBACK: the heights the notes should declare.
const embedHeights = {};
{
  const frameH = () => J("(function () { var f = document.querySelector('#col iframe'); return f ? f.getBoundingClientRect().height : null; })()");
  const settleNow = async () => { let prev = await frameH(); for (let i = 0; i < 20; i++) { await sleep(300); const cur = await frameH(); if (cur !== null && prev !== null && Math.abs(cur - prev) <= 0.5) return cur; prev = cur; } return prev; };
  await J('window.setTheme(false)'); await J('window.setMusic(true)');
  for (const [file, hint] of EXERCISES) {
    const name = nameOf(file); embedHeights[name] = { hint, fresh: {}, first: {} };
    for (const col of [700, 500, 360]) {
      await J(`window.setColumn(${col})`);
      await J(`window.renderEmbed(${JSON.stringify(file)}, ${hint}, null).then(function () { return 1; })`);
      const t0 = Date.now(), series = [];
      while (Date.now() - t0 < 3000) { const h = await frameH(); if (h !== null) series.push({ t: Date.now() - t0, h: Math.round(h * 10) / 10 }); await sleep(90); }
      const settled = await settleNow(); embedHeights[name].fresh[col] = Math.round(settled * 10) / 10; embedHeights[name].first[col] = [series[0], series[Math.floor(series.length / 2)], series[series.length - 1]];
      v(`firstOpen_${name}_${col}_followsItsContentNeverStuckAtTheHint`, firstOpenOk(series, hint, settled), { hint, settled, series: series.filter((_, i) => i % 6 === 0) });
      v(`firstOpen_${name}_${col}_notStuckAtTheHint`, !stuckAtHint(series, hint, settled), { hint, settled });
    }
    await J('window.setColumn(700)'); await J(`window.renderEmbed(${JSON.stringify(file)}, ${hint}, null).then(function () { return 1; })`); await sleep(900); await settleNow();
    for (const col of [360, 700, 500, 700]) { await J(`window.setColumn(${col})`); const trace = []; for (let i = 0; i < 30; i++) { await sleep(100); trace.push(await J("(function () { var f = document.querySelector('#col iframe'); var r = f && f.getBoundingClientRect(); return r ? [Math.round(r.width), Math.round(r.height)] : null; })()")); } const h = trace[trace.length - 1] && trace[trace.length - 1][1]; const ok = resizeOk(h, embedHeights[name].fresh[col]); const m = ok ? null : await J('window.measureEmbed()'); v(`afterResize_${name}_to${col}_settlesWhereAFreshOpenDoes`, ok, { col, afterResize: h, fresh: embedHeights[name].fresh[col], trace: trace.filter((_, i) => i % 3 === 0), frameStyleH: m?.frameStyleH, contentBottom: m?.inner?.B, scrollH: m?.inner?.sh, clientH: m?.inner?.ch, frameW: m?.frame?.w }); }
  }
  console.log('embed heights (hint -> fresh settled frame height per column, light):'); for (const [n, e] of Object.entries(embedHeights)) console.log(`  ${n}: hint ${e.hint} -> 700: ${e.fresh[700]}, 500: ${e.fresh[500]}, 360: ${e.fresh[360]}`);
  fs.writeFileSync(path.join(OUT, 'embed-heights-1147.json'), JSON.stringify(embedHeights, null, 1));
  if (process.argv.includes('--heights-only')) { const ns = Object.keys(verdicts); console.log(`${ns.length - bad} of ${ns.length} verdicts true (heights only)`); page.close(); process.exit(bad === 0 ? 0 : 1); }
}
for (const [file, declared] of EXERCISES) for (const dark of [false, true]) for (const col of [700, 600, 500, 400, 360, 328]) rows.push(await embedCase(nameOf(file), file, declared, col, dark));
if (SWEEP) for (const file of GADGETS) { if (EXERCISES.some(([f]) => f === file)) continue; for (const col of [700, 400, 328]) rows.push(await embedCase(nameOf(file), file, 600, col, false)); }
// the block's own caption line replaces the line
{ const r = await embedCase('ownLine', EXERCISES[0][0], 506, 700, false, 'caption: Say each key out loud before you click.'); const m = await J('window.measureEmbed()'); v('ownCaptionLineReplacesTheLine', /Say each key out loud before you click\./.test(m.capText ?? '') && !/Twelve|Pick/.test('') && m.cap.h > 0, { text: m.capText }); rows.push(r); }
// a theme change rebuilds the frame (new blob, the script again): the figure still follows its content
{ await J('window.setTheme(false)'); await J('window.setColumn(500)'); await J(`window.renderEmbed(${JSON.stringify(EXERCISES[1][0])}, 551).then(function () { return 1; })`); await sleep(800); const before = await J('window.measureEmbed()'); await J('window.setTheme(true)'); await sleep(1500); const after = await J('window.measureEmbed()');
  v('themeChangeKeepsTheFigureFollowing', after.hasFig && after.inner && Math.abs(after.frame.h - before.frame.h) <= 2 && after.frame.h - after.inner.B <= 12 && after.cap && after.cap.t >= after.frame.b - 0.5, { before: before.frame, after: after.frame, inner: after.inner }); }

// ---- images -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const A = 'circle_of_fifths/resources/images/diletsky_circle.jpg', B = 'circle_of_fifths/resources/images/coltrane_circle.jpg';
const imgRows = [];
for (const kind of ['reading', 'lp']) for (const col of [800, 700, 640, 500, 400, 360, 328]) for (const dark of [false, true]) {
  await J(`window.setTheme(${dark})`); await J('window.setMusic(true)'); await J(`window.setColumn(${col})`); await J(`window.imageNote(${JSON.stringify(kind)}, ${JSON.stringify(A)}, ${JSON.stringify(B)}, 300)`); await sleep(1100);
  const m = await J('window.measureImages()'), k = `${kind}_${col}_${dark ? 'dark' : 'light'}`, c = m.col, mid = (c.l + c.r) / 2, [a, b] = m.items;
  const overlap = (x, y) => x.t < y.b - 1 && y.t < x.b - 1;                       // 2026-12-11-1145: pictures of different heights share a row when they overlap vertically (before, their tops were level)
  v(`imagesLoaded_${k}`, a.loaded && b.loaded, m.items.map((i) => i.loaded));
  v(`imageCaptions_${k}`, a.cap && b.cap && /Diletsky/.test(a.capText) && /Coltrane/.test(b.capText) && [a, b].every((i) => i.cap.t >= i.img.b - 1 && approx((i.cap.l + i.cap.r) / 2, (i.img.l + i.img.r) / 2, 1.5) && i.cap.w <= i.img.w + 1), { a, b });
  const sameRow = overlap(a.img, b.img);
  if (sameRow) v(`bottomsShareAnEdge_${k}`, approx(a.img.b, b.img.b, 1.5), { a: a.img, b: b.img });          // 2026-12-11-1145 (driver R5): pictures that share a row are aligned at the BOTTOM
  if (col >= 640) { v(`oneCentredRow_${k}`, sameRow && approx(a.img.w, b.img.w, 1) && approx((a.img.l + b.img.r) / 2, mid, 2) && b.img.l - a.img.r <= 40, { a: a.img, b: b.img, mid }); }
  else { v(`wrapsEachCentred_${k}`, !sameRow ? [a, b].every((i) => approx((i.img.l + i.img.r) / 2, mid, 1.5) && i.img.r <= c.r + 1 && i.img.l >= c.l - 1) : [a, b].every((i) => i.img.r <= c.r + 1) && approx((a.img.l + b.img.r) / 2, mid, 2), { a: a.img, b: b.img, mid, sameRow }); }
  imgRows.push({ k, a: a.img, b: b.img, sameRow });
}
// 2026-12-11-1145 (R5): ONE picture alone is unchanged: the embed with the new rule against the same embed with the old rule (vertical-align: top) set inline: the paragraph's box and the picture's place are the same (0.5 px).
for (const kind of ['reading', 'lp']) for (const col of [800, 700, 500, 360]) {
  await J('window.setTheme(false)'); await J('window.setMusic(true)'); await J(`window.setColumn(${col})`); await J(`window.imageNote(${JSON.stringify(kind)}, ${JSON.stringify(A)}, null, 300)`); await sleep(1100);
  const nu = await J('window.measureImages()'); await J("window.vAlign('top')"); await sleep(300); const old = await J('window.measureImages()');
  v(`aloneUnchanged_${kind}_${col}`, nu.items.length === 1 && old.items.length === 1 && approx(nu.para.h, old.para.h, 0.5) && approx(nu.items[0].img.t, old.items[0].img.t, 0.5) && approx(nu.items[0].img.l, old.items[0].img.l, 0.5) && approx(nu.items[0].cap.b, old.items[0].cap.b, 0.5), { nu: nu.para, old: old.para, nuImg: nu.items[0].img, oldImg: old.items[0].img });
}
// ---- P3: the lean edition is as it was ----------------------------------------------------------------------------------------------------------------------------------------------------
{ await J('window.setTheme(false)'); await J('window.setMusic(false)'); await J('window.setColumn(700)'); await J(`window.renderEmbed(${JSON.stringify(EXERCISES[0][0])}, 506).then(function () { return 1; })`); await sleep(1000); const m = await J('window.measureEmbed()');
  v('P3_leanKeepsTheBlockNumber', m.frameStyleH === '506px' && Math.round(m.frame.h) === 506, { style: m.frameStyleH, h: m.frame?.h });
  v('P3_leanHasNoFigureNoCaptionNoMeasure', !m.hasFig && !m.hasCap && m.inner && m.inner.measure === 0, { hasFig: m.hasFig, hasCap: m.hasCap, measure: m.inner?.measure });
  await J(`window.imageNote('reading', ${JSON.stringify(A)}, ${JSON.stringify(B)}, 300)`); await sleep(900); const im = await J('window.measureImages()'); v('P3_leanImageEmbedHasNoCaption', im.items.every((i) => !i.cap), im.items.map((i) => i.capText)); }
// ---- evidence ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
await J('window.setMusic(true)'); await J('window.setTheme(false)'); await J('window.setColumn(700)'); await J(`window.renderEmbed(${JSON.stringify(EXERCISES[1][0])}, 551).then(function () { return 1; })`); await sleep(1200); await page.shot(path.join(OUT, 'inner-ring-light-700.png'));
await J('window.setColumn(360)'); await sleep(900); await page.shot(path.join(OUT, 'inner-ring-light-360.png'));
await J('window.setTheme(true)'); await J('window.setColumn(640)'); await J(`window.imageNote('reading', ${JSON.stringify(A)}, ${JSON.stringify(B)}, 300)`); await sleep(1200); await page.shot(path.join(OUT, 'two-images-dark-640.png'));
{ const fm = finishMeasure({ tag: 'figures', verdict: verdicts, numbers: {}, errors: probeErrors }); for (const k of fm.reds) { bad++; detail[k] = 'a probe of the embed frame answered ERR'; console.log('FAIL', k); } }          // 2026-12-19-1208: numbers are kept in rows/detail, with legitimate nulls (a figure without a caption); the sentinel scan has nothing to add here
fs.writeFileSync(path.join(OUT, 'figures.json'), JSON.stringify({ verdicts, detail, rows, imgRows, exercises: EXERCISES, appCss: fs.existsSync(APP_CSS) ? APP_CSS : null }, null, 1));
const names = Object.keys(verdicts); console.log(`${names.length - bad} of ${names.length} verdicts true`);
console.log('exercise heights (declared in the note -> measured frame, column 700 light):'); for (const r of rows.filter((x) => EXERCISES.some(([f]) => f === x.file) && x.col === 700 && !x.dark)) console.log(`  ${nameOf(r.file)}: ${r.declared} -> ${Math.round(r.frameH)} (content bottom ${Math.round(r.bottom)}, content width ${Math.round(r.contentW)}, frame width ${Math.round(r.frameW)})`);
console.log(`gadgets in the library with NO captions.json entry (embedded, they get no caption): ${UNCAPTIONED.length}\n  ${UNCAPTIONED.join('\n  ')}`); fs.writeFileSync(path.join(OUT, 'uncaptioned-gadgets.txt'), UNCAPTIONED.join('\n') + '\n');
page.close();
process.exit(bad === 0 ? 0 : 1);
