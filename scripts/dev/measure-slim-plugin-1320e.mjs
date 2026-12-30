#!/usr/bin/env node
// 2026-12-29-1320e - THE SLIM PLUGIN DRAWS WHAT THE FULL CLIENT DRAWS, in REAL headless Chrome (CDP). Both built main.js files are started with the same fake Obsidian (fake-obsidian.cjs), each with its own styles.css, on the same 20 notes of the theory vault: every html-embed block and every picture.
// Compared, item by item: the caption's words, size, place and colours, the frame's height and width, errors, and what Play sounds (every oscillator and sample a page starts, its pitch, its time). One verdict list for each build, then "the same".
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-slim-plugin-1320e.mjs [--vault <theory vault>] [--out <dir>]      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMain } from '../build-main.mjs';
import { buildWidgets } from '../build-widgets.mjs';
import { openPage, sleep } from './cdp.mjs';
import { noteHost } from './note-host.mjs';
import { countVerdicts } from './verdict-count.mjs';

const verdicts = {}; countVerdicts(() => verdicts); const say = (name, ok, got) => { verdicts[name] = Boolean(ok); if (!ok) console.log('FALSE', name, JSON.stringify(got).slice(0, 700)); };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VAULT = arg('--vault', path.join(ROOT, 'assets/vaults/music-theory')), OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1320e/m')); fs.mkdirSync(OUT, { recursive: true });
const files = (dir = '') => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)])), FILES = files(), CAPS = JSON.parse(fs.readFileSync(path.join(VAULT, 'captions.json'), 'utf8'));
// the notes: each time the one that adds the most pages not seen yet, until 20
const NOTES = FILES.filter((f) => f.endsWith('.md')).map((note) => ({ note, items: [...fs.readFileSync(path.join(VAULT, note), 'utf8').matchAll(/^(?:> ?)?```html-embed\n([\s\S]*?)^(?:> ?)?```|!\[\[([^\]|#]+\.(?:svg|png|jpg))[^\]]*\]\]/gm)].map((m) => (m[2] ? { picture: FILES.find((f) => f === m[2] || path.basename(f) === path.basename(m[2])) } : { source: m[1].replace(/^> ?/gm, '') })) })).filter((n) => n.items.some((i) => i.source));
const pageOf = (i) => i.picture ?? i.source.split('\n')[0].split('#')[0].trim(), chosen = [], seen = new Set(); while (chosen.length < 20 && chosen.length < NOTES.length) { const fresh = (n) => new Set(n.items.map(pageOf).filter((p) => !seen.has(p))).size, next = NOTES.filter((n) => !chosen.includes(n)).sort((a, b) => fresh(b) - fresh(a) || a.items.length - b.items.length || (a.note < b.note ? -1 : 1))[0]; chosen.push(next); next.items.forEach((i) => seen.add(pageOf(i))); }


const work = fs.mkdtempSync(path.join(os.tmpdir(), 'slim-1320e-')); await buildMain({ edition: 'music', outfile: path.join(work, 'full.js'), stubInlinedAssets: true, stamp: null }); const slim = await buildWidgets({ outdir: path.join(work, 'slim') });
const FILE = { full: { js: path.join(work, 'full.js'), css: path.join(ROOT, 'styles.css') }, slim: { js: path.join(work, 'slim/main.js'), css: path.join(work, 'slim/styles.css') } }, got = {};
const SIZES = [[280, false], [484, false], [280, true]], keyOf = (n, w, dark) => `${n.note} ${w} ${dark ? 'dark' : 'light'}`;
async function start(which) {
  // so tall that the whole note is in view: Chrome pauses a frame that is out of view, and then it says no height
  const page = await openPage({ dir: VAULT, width: 560, height: 9000, pageHtml: noteHost(which, FILES), routes: { [`GET /__${which}.css`]: async (q, r) => { r.writeHead(200, { 'content-type': 'text/css' }); r.end(fs.readFileSync(FILE[which].css)); }, [`GET /__${which}.js`]: async (q, r) => { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(fs.readFileSync(FILE[which].js)); } } });
  let up = null; for (let i = 0; i < 100 && !(up = await page.ev('window.__up')); i++) await sleep(100); return { page, up };
}
async function look(page, n, w, dark) {
  await page.ev(`window.show(${JSON.stringify(n.note)}, ${JSON.stringify(n.items)}, ${w}, ${dark})`); let a, b = '';
  for (let i = 0, still = 0; i < 60 && still < 7; i++) { await sleep(150); a = b; b = JSON.stringify(await page.ev('window.look()')); still = a === b ? still + 1 : 0; } return JSON.parse(b);
}
for (const which of ['full', 'slim']) {
  const { page, up } = await start(which); say(`${which}: the built main.js starts`, up === true, up); const all = got[which] = { looks: {}, sounds: {}, log: await page.ev('__F.log') };
  for (const [w, dark] of SIZES) for (const n of chosen) {
    all.looks[keyOf(n, w, dark)] = await look(page, n, w, dark); if (w === 280 && !dark && chosen.indexOf(n) < 5) await page.shot(path.join(OUT, `${which}-${chosen.indexOf(n) + 1}.png`), { x: 0, y: 0, width: 330, height: 1500 });
    if (w === 484) { const s = []; const frames = n.items.filter((i) => i.source).length; for (let i = 0; i < frames; i++) { const first = await page.ev(`window.spy(${i}, 'play')`); await sleep(400); const then = await page.ev(`window.spy(${i}, 'ask')`), before = i ? await page.ev(`window.spy(${i - 1}, 'ask')`) : null; s.push({ page: n.items.filter((x) => x.source)[i].source.split('\n')[0], was: first?.button, now: then?.button, sounds: then?.sounds, before: before?.button }); } all.sounds[n.note] = s; }
  }
  all.errs = await page.ev('__errs.slice()'); await page.close?.();
}
// A look that is not the same in both builds is loaded LOADS times more in each: the shared renderer draws a page narrower than the column sometimes as wide as itself and sometimes as wide as the column (frame-measure-host.ts: which of two messages comes first).
// The builds are the same when the most frequent look of each item is, and the rare one is only as wide as the column.
const LOADS = Number(arg('--loads', 12)), again = {}, only = arg('--only'); for (const which of ['full', 'slim']) {
  const odd = SIZES.flatMap(([w, dark]) => chosen.map((n) => [n, w, dark])).filter((x) => (only ? keyOf(...x) === only : JSON.stringify(got.full.looks[keyOf(...x)]) !== JSON.stringify(got.slim.looks[keyOf(...x)]))); if (!odd.length) continue;
  const { page } = await start(which); for (const x of odd) { const k = keyOf(...x), all = (again[k] ??= { full: [], slim: [] })[which]; all.push(JSON.stringify(got[which].looks[k])); for (let i = 0; i < LOADS; i++) all.push(JSON.stringify(await look(page, ...x))); } await page.close?.();
}
for (const [k, o] of Object.entries(again)) console.log(`loaded again: ${k}: widths ${['full', 'slim'].map((b) => `${b} ${JSON.stringify(o[b].map((t) => JSON.parse(t).map((x) => x.frame[2]).join('/')).reduce((n, t) => ({ ...n, [t]: (n[t] ?? 0) + 1 }), {}))}`).join('; ')}`);
const most = (list) => { const n = {}; for (const t of list) n[t] = (n[t] ?? 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]; }, own = (x) => JSON.stringify([x.frame[2], x.frame[3], x.tr?.slice(2), x.lr?.slice(2), x.n, x.title, x.line, x.ts, x.ls, x.wrong]);
const alike = (k) => JSON.stringify(got.full.looks[k]) === JSON.stringify(got.slim.looks[k]) || (again[k] !== undefined && got.full.looks[k].every((x, i) => { const of = (b) => again[k][b].map((t) => JSON.parse(t)[i]), usual = most(of('full').map(own)), w = +k.split(' ').at(-2); return usual === most(of('slim').map(own)) && [...of('full'), ...of('slim')].every((y) => own(y) === usual || (y.frame[2] === w && y.title === x.title && y.line === x.line && y.ts === x.ts && !y.wrong)); }));
const looks = Object.keys(got.full.looks), count = (o, f) => Object.values(o).flat().filter(f).length;
for (const which of ['full', 'slim']) {
  const G = got[which], items = Object.entries(G.looks).flatMap(([k, v]) => v.map((x, i) => ({ k, i, ...x }))); say(`${which}: ${looks.length} looks at 20 notes, every item drawn, no error in a note or on the page`, looks.length === 60 && items.every((x) => x.frame && x.frame[2] > 40 && x.frame[3] > 20 && !x.wrong) && !G.errs.length, { bad: items.filter((x) => !x.frame || x.frame[3] <= 20 || x.wrong).slice(0, 3), errs: G.errs });
  say(`${which}: every item inside its column, its caption (one at the most) under it`, items.every((x) => x.frame[0] >= -1 && x.n <= 1 && (!x.tr || x.tr[1] >= x.frame[1] + x.frame[3] - 1)), items.filter((x) => x.frame[0] < -1 || x.n > 1).slice(0, 3)); say(`${which}: captions are there and Play sounds`, items.filter((x) => x.title).length > 60 && count(G.sounds, (s) => s.sounds?.length) > 15, [items.filter((x) => x.title).length, count(G.sounds, (s) => s.sounds?.length)]);
}
say('the same captions, heights, places and colours, item by item', looks.every(alike), looks.filter((k) => !alike(k)));
const heard = (G) => Object.entries(G.sounds).map(([k, v]) => [k, v.map((s) => [s.page, s.was, s.now, s.before, (s.sounds ?? []).filter((x) => x[2] <= 0.3)])]); say('the same sound: the same buttons, pitches and times', JSON.stringify(heard(got.full)) === JSON.stringify(heard(got.slim)), heard(got.full).map((x, i) => [x, heard(got.slim)[i]]).filter(([a, b]) => JSON.stringify(a) !== JSON.stringify(b)).slice(0, 2));
const kinds = (G) => { const n = {}; for (const [k] of G.log) n[k] = (n[k] ?? 0) + 1; return n; }; say('slim: nothing but the block, its listeners and their cleanups is registered in the browser too', JSON.stringify(Object.keys(kinds(got.slim)).sort()) === '["cleanup","code block","event"]', kinds(got.slim));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdicts, notes: chosen.map((n) => [n.note, n.items.length]), pages: seen.size, sizes: slim.sizes, loadedAgain: Object.keys(again), full: { kinds: kinds(got.full), bytes: fs.statSync(FILE.full.js).size }, got }, null, 1)); console.log(`${chosen.length} notes, ${chosen.reduce((n, c) => n + c.items.length, 0)} items, ${seen.size} pages and pictures; sounding pages ${count(got.slim.sounds, (s) => s.sounds?.length)}`); fs.rmSync(work, { recursive: true, force: true });
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
