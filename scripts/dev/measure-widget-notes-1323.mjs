#!/usr/bin/env node
// 2026-12-29-1323 - EVERY NOTE OF widgets/ IN REAL headless Chrome (CDP), drawn by the built client under a fake Obsidian (note-host.mjs), all its blocks open, at the widths a person has: is every widget there, whole, inside its column, with at most one caption, and as high as its page?
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-widget-notes-1323.mjs [--vault <theory vault>] [--notes <regular expression of note paths>] [--out <dir>]      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMain } from '../build-main.mjs';
import { openPage, sleep } from './cdp.mjs';
import { noteHost } from './note-host.mjs';
import { countVerdicts } from './verdict-count.mjs';

const verdicts = {}; countVerdicts(() => verdicts); const say = (name, bad) => { verdicts[name] = bad.length === 0; if (bad.length) console.log('FALSE', name, bad.length, JSON.stringify(bad.slice(0, 8))); };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VAULT = arg('--vault', path.join(ROOT, 'assets/vaults/music-theory')), OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1323/m')); fs.mkdirSync(OUT, { recursive: true });
const files = (dir = '') => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)])), FILES = files();
const NOTES = FILES.filter((f) => f.endsWith('.md') && new RegExp(arg('--notes', '^widgets/')).test(f)).map((note) => ({ note, items: [...fs.readFileSync(path.join(VAULT, note), 'utf8').matchAll(/^(?:> ?)?```html-embed\n([\s\S]*?)^(?:> ?)?```/gm)].map((m) => ({ source: m[1].replace(/^> ?/gm, '') })) })).filter((n) => n.items.length);
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-notes-1323-')), js = path.join(work, 'full.js'); await buildMain({ edition: 'music', outfile: js, stubInlinedAssets: true, stamp: null });
const send = (type, f) => async (q, r) => { r.writeHead(200, { 'content-type': type }); r.end(fs.readFileSync(f)); };
const WIDTHS = [[216, 700], [252, 484], [280, 360]], all = [], errs = [], notices = [];          // three pages side by side, one job; notices: the browser's word about a frame that was measured again in the same step; nothing is lost by it
const soon = (p, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`no answer in 20 s: ${what}`)), 20000); })]).finally(() => clearTimeout(t)); };
await Promise.all(WIDTHS.map(async (widths) => {
  const page = await openPage({ dir: VAULT, width: 1000, height: 9000, pageHtml: noteHost('full', FILES), routes: { 'GET /__full.css': send('text/css', path.join(ROOT, 'styles.css')), 'GET /__full.js': send('text/javascript', js) } });
  let up = null; for (let i = 0; i < 100 && !(up = await page.ev('window.__up')); i++) await sleep(100); if (up !== true) errs.push(['the built main.js does not start', up]);
  for (const w of widths) for (const n of NOTES) {
    const ev = (x, what) => soon(page.ev(x), `${n.note} ${w} ${what}`); await ev(`window.show(${JSON.stringify(n.note)}, ${JSON.stringify(n.items)}, ${w}, false)`, 'show'); let a, b = ''; for (let i = 0, still = 0; i < 100 && still < 5; i++) { await sleep(80); a = b; b = JSON.stringify(await ev('window.look()', 'look')); still = a === b ? still + 1 : 0; }
    const looks = JSON.parse(b); for (const [i, x] of looks.entries()) { const s = await ev(`window.spy(${i}, 'ask')`, `page ${i}`), [line, height] = n.items[i].source.split('\n'); all.push({ note: n.note, w, i, line, asks: +height, frame: x.frame, captions: x.n, title: x.title, wrong: x.wrong, right: s?.drawn[0], low: s?.drawn[1], ends: s?.drawn[2] }); }
    for (const e of await ev('__errs.slice()', 'errors')) (/^ResizeObserver loop/.test(e) ? notices : errs).push([n.note, w, e]);
    if ((w === 280 || w === 700) && n.items.length > 1) await soon(page.shot(path.join(OUT, `${path.basename(n.note, '.md').replace(/ /g, '-')}-${w}.png`), { x: 0, y: 0, width: w + 50, height: 2600 }), `${n.note} ${w} picture`);
  }
  await page.close?.();
}));
const at = (x) => [x.note.slice(0, -3), x.w, x.i, x.frame, x.right, x.low, x.asks], blocks = NOTES.reduce((k, n) => k + n.items.length, 0);
say('the built main.js starts, every block is drawn, no error in a note, a page or the client', [...all.filter((x) => !x.frame || x.frame[3] <= 20 || x.wrong || !x.low).map(at), ...errs, ...(all.length === blocks * WIDTHS.flat().length ? [] : [[all.length, blocks]])]);
say('no page is cut: nothing is drawn below its frame', all.filter((x) => x.low > x.frame[3] + 1).map(at));
say('nothing is drawn to the right of its frame, and no frame leaves its column', all.filter((x) => x.right > x.frame[2] + 1 || x.frame[0] < -1 || x.frame[0] + x.frame[2] > x.w + 1).map(at));
say('each frame is as high as its page: at most 30 px stay empty under what the page holds', all.filter((x) => x.frame[3] - x.ends > 30).map(at));
say('one caption at the most, and each page with words of its own has it', all.filter((x) => x.captions > 1 || (/\ncaption: /.test(NOTES.find((n) => n.note === x.note).items[x.i].source) && !x.captions)).map(at));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdicts, blocks, notices, all }, null, 1)); console.log(`${NOTES.length} notes, ${blocks} blocks, ${WIDTHS.flat().length} widths, ${all.length} looks; ResizeObserver notices ${notices.length}`); fs.rmSync(work, { recursive: true, force: true }); process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
