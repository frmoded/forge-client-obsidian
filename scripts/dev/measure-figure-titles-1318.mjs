#!/usr/bin/env node
// 2026-12-29-1318 - EVERY FIGURE OF A NOTE THAT SHOWS A MERGED PAGE STANDS WITH ITS OWN TITLE AND LINE, in REAL headless Chrome (CDP). The plugin's own html-embed processor runs (bundled with esbuild, the REAL styles.css) on the very blocks of the bundled notes:
// the title and the line under the frame are the ones captions.json holds for the page with the block's settings (the block's own `caption:` wins for the line), both visible, under the frame, inside the column, and no error. Columns 216, 252, 280, light and dark.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-figure-titles-1318.mjs [--out <dir>] [--vault <bundled library dir>]      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const verdicts = {}; countVerdicts(() => verdicts);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1318')), VAULT = arg('--vault', path.join(ROOT, 'assets/vaults/music-theory')); fs.mkdirSync(OUT, { recursive: true });
const files = (dir = '') => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)])), FILES = files();
const CAPS = JSON.parse(fs.readFileSync(path.join(VAULT, 'captions.json'), 'utf8')), KEYS = Object.keys(CAPS).filter((k) => k.includes('#')).map((k) => { const [page, s] = k.split('#'); return { k, page, s: s.split('&') }; });
// the figures: every html-embed block of every note whose page and settings a key names; the plain example of the tuning keyboard in the showroom has none
const FIGURES = FILES.filter((f) => f.endsWith('.md')).flatMap((note) => [...fs.readFileSync(path.join(VAULT, note), 'utf8').matchAll(/^(?:> ?)?```html-embed\n([\s\S]*?)^(?:> ?)?```/gm)].map((m) => {
  const source = m[1].replace(/^> ?/gm, ''), line = source.split('\n')[0].trim(), [page, h = ''] = line.split('#'), asked = h.split('&').map(decodeURIComponent);
  const key = KEYS.filter((x) => x.page === page && x.s.every((s) => asked.includes(s))).sort((a, b) => b.s.length - a.s.length)[0]; return key && { note, line, source, key: key.k, title: CAPS[key.k].title, own: /^caption:\s*(.*)$/m.exec(source)?.[1].trim() ?? null };
}).filter(Boolean));

const stubs = { name: 'stubs', setup(b) {
  b.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'stub' })); b.onResolve({ filter: /bundled-assets\.generated/ }, () => ({ path: 'assets', namespace: 'stub' }));
  b.onLoad({ filter: /^obsidian$/, namespace: 'stub' }, () => ({ contents: 'export class TFile { constructor(p) { this.path = p; } } export class Notice {} export class MarkdownView {} export class Plugin {} export class ItemView {} export class Modal {} export class Setting {} export class PluginSettingTab {}', loader: 'js' }));
  b.onLoad({ filter: /^assets$/, namespace: 'stub' }, () => ({ contents: 'export const BUNDLED_ASSETS = {};', loader: 'js' }));
} };
const js = (await build({ stdin: { contents: "import { TFile } from 'obsidian'; import { registerHtmlEmbedProcessor } from './src/html-embed-view.ts'; window.__F = { TFile, registerHtmlEmbedProcessor };", resolveDir: ROOT, sourcefile: 'entry-1318.ts', loader: 'ts' }, bundle: true, format: 'iife', write: false, platform: 'browser', target: 'es2020', plugins: [stubs], logLevel: 'error' })).outputFiles[0].text;
const host = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/__styles.css"><style>:root{--text-normal:#222;--text-muted:#5c5c5c;--background-primary:#fff}.theme-dark{--text-normal:#dadada;--text-muted:#b3b3b3;--background-primary:#1e1e1e}body{margin:20px;font-family:-apple-system,sans-serif;color:var(--text-normal);background:var(--background-primary)}</style></head>
<body class="theme-light forge-music-edition"><div class="markdown-reading-view"><div class="markdown-preview-view markdown-rendered"><div id="col"></div></div></div><script src="/__bundle.js"></script><script>
window.__errs=[];addEventListener('error',function(e){__errs.push(e.message)});var ce=console.error;console.error=function(){__errs.push([].join.call(arguments,' '));ce.apply(console,arguments)};
var FILES=new Set(${JSON.stringify(FILES)});
__F.registerHtmlEmbedProcessor({register:function(){},registerEvent:function(){},registerMarkdownCodeBlockProcessor:function(l,cb){window.__proc=cb},app:{workspace:{on:function(){return{}},iterateAllLeaves:function(){}},metadataCache:{getFileCache:function(){return null}},vault:{getAbstractFileByPath:function(p){return FILES.has(p)?new __F.TFile(p):null},read:function(f){return fetch('/'+encodeURI(f.path)).then(function(r){return r.text()})}}}});
window.show=async function(source,w,dark){__errs.length=0;document.body.classList.toggle('theme-dark',dark);document.body.classList.toggle('theme-light',!dark);var c=document.getElementById('col');c.style.width=w+'px';c.innerHTML='';var el=document.createElement('div');el.className='block-language-html-embed';c.appendChild(el);await __proc(source,el,{});return 1};
window.look=function(){var R=function(e){if(!e)return null;var r=e.getBoundingClientRect();return{l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height}},c=document.getElementById('col'),f=c.querySelector('iframe'),k=c.querySelector('.forge-fig-caption'),t=k&&k.querySelector('.t'),l=k&&k.querySelector('.l'),S=function(e){if(!e)return null;var s=getComputedStyle(e);return{color:s.color,weight:s.fontWeight,seen:s.visibility==='visible'&&+s.opacity>0,fits:e.scrollWidth<=e.clientWidth+1}};
return{col:R(c),frame:R(f),title:t&&t.textContent,line:l&&l.textContent,n:c.querySelectorAll('.forge-fig-caption').length,tr:R(t),lr:R(l),ts:S(t),ls:S(l),bg:getComputedStyle(document.body).backgroundColor,errs:__errs.slice()}};
</script></body></html>`;
const page = await openPage({ dir: VAULT, width: 420, height: 1100, pageHtml: host, routes: {
  'GET /__styles.css': async (q, r) => { r.writeHead(200, { 'content-type': 'text/css' }); r.end(fs.readFileSync(path.join(ROOT, 'styles.css'))); },
  'GET /__bundle.js': async (q, r) => { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(js); },
} });
const rows = [], shots = [];
for (const dark of [false, true]) for (const w of [216, 252, 280]) for (const f of FIGURES) {
  await page.ev(`window.show(${JSON.stringify(f.source)}, ${w}, ${dark})`); let a = null, b = await page.ev('window.look()');
  for (let i = 0; i < 25; i++) { await sleep(120); a = b; b = await page.ev('window.look()'); if (i > 2 && a.frame && b.frame && Math.abs(a.frame.h - b.frame.h) < 0.5 && b.tr) break; }
  const line = f.own ?? CAPS[f.key].line, inside = (r) => r && r.w > 0 && r.h > 0 && r.l >= b.col.l - 1 && r.r <= b.col.r + 1;
  const wrong = [b.title !== f.title && `title ${b.title}`, b.line !== line && `line ${b.line}`, b.n !== 1 && `${b.n} captions`, !inside(b.tr) && 'title outside', !inside(b.lr) && 'line outside', !(b.ts?.seen && b.ts.fits && b.ts.color !== b.bg) && 'title not seen', !(b.ls?.seen && b.ls.fits && b.ls.color !== b.bg) && 'line not seen', b.tr && b.frame && b.tr.t < b.frame.b - 1 && 'title over the frame', b.tr && b.lr && b.lr.t < b.tr.b - 1 && 'line over the title', b.errs.length > 0 && b.errs.join(' ')].filter(Boolean);
  rows.push({ ...f, w, dark, wrong, title: b.title, shown: b.line, titleHeight: b.tr?.h }); if (wrong.length) console.log('FAIL', w, dark ? 'dark' : 'light', f.note, f.line, wrong.join('; '));
  if ((w === 216 && /pitch|circle of fifths|jargon|other scales/.test(f.note)) && page.shot) shots.push(await page.shot(path.join(OUT, `fig-${dark ? 'dark' : 'light'}-${path.basename(f.note, '.md').replace(/\W+/g, '-')}.png`)));
}
for (const dark of [false, true]) for (const w of [216, 252, 280]) { const r = rows.filter((x) => x.w === w && x.dark === dark); verdicts[`${r.length}FiguresWithTitleAndLine_${w}_${dark ? 'dark' : 'light'}`] = FIGURES.length >= 28 && r.length === FIGURES.length && r.every((x) => x.wrong.length === 0); }
verdicts.aTitleForEachFigure = new Set(FIGURES.map((f) => `${f.note} ${f.line}`)).size === FIGURES.length && FIGURES.every((f) => f.title);
fs.writeFileSync(path.join(OUT, 'titles.json'), JSON.stringify({ verdicts, rows }, null, 1)); console.log(JSON.stringify(verdicts, null, 1)); console.log(`${FIGURES.length} figures, ${rows.length} looks`);
await page.close?.(); process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
