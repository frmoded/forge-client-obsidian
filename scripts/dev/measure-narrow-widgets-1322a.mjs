#!/usr/bin/env node
// 2026-12-29-1322a - A WIDGET NARROWER THAN ITS COLUMN IS DRAWN AS WIDE AS THE COLUMN (about 1 load in 7), in REAL headless Chrome (CDP): the same built client twice, as it is and with the rule of before 1322a put back in the built file, both in the page of note-host.mjs.
// Which widgets are narrower than their column is asked first (every embed line of the vault, each width); then each width has 42 loads (--loads) spread over them, in each build. Exit 0 = the old rule fails sometimes, the new one never.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-narrow-widgets-1322a.mjs [--loads 42] [--out <dir>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMain } from '../build-main.mjs';
import { openPage, sleep } from './cdp.mjs';
import { noteHost } from './note-host.mjs';
import { countVerdicts } from './verdict-count.mjs';

const verdicts = {}; countVerdicts(() => verdicts); const say = (name, ok, got) => { verdicts[name] = Boolean(ok); if (!ok) console.log('FALSE', name, JSON.stringify(got ?? null).slice(0, 900)); };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VAULT = path.join(ROOT, 'assets/vaults/music-theory'), OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1322a/m')), LOADS = Number(arg('--loads', 42)), WIDTHS = [216, 252, 280, 360, 484, 700]; fs.mkdirSync(OUT, { recursive: true });
const files = (dir = '') => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)])), FILES = files();
const LINES = [...new Map(FILES.filter((f) => f.endsWith('.md')).flatMap((note) => [...fs.readFileSync(path.join(VAULT, note), 'utf8').matchAll(/^(?:> ?)?```html-embed\n([\s\S]*?)^(?:> ?)?```/gm)].map((m) => m[1].replace(/^> ?/gm, '')).map((source) => [source.split('\n')[0], source]))).values()];
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'narrow-1322a-')), now = path.join(work, 'now.js'), before = path.join(work, 'before.js'); await buildMain({ edition: 'music', outfile: now, stubInlinedAssets: true, stamp: null });
const text = fs.readFileSync(now, 'utf8'), parts = text.split(/w > f\.pinnedIn && pinIsStale\(f\.pinned, w\)/); if (parts.length !== 2) throw new Error(`the rule stands ${parts.length - 1} times in the built file`);
const old = parts.join('w > was && pinIsStale(f.pinned, w)').replace(/if \(w === lastW\)\s*return;\s*lastW = w;/, 'if (w === lastW) return; const was = lastW; lastW = w;'); if (!old.includes('const was = lastW;')) throw new Error('the old rule could not be put back'); fs.writeFileSync(before, old);
const send = (type, f) => async (q, r) => { r.writeHead(200, { 'content-type': type }); r.end(fs.readFileSync(f)); };
async function start(js) {
  const page = await openPage({ dir: VAULT, width: 1000, height: 9000, pageHtml: noteHost('full', FILES), routes: { 'GET /__full.css': send('text/css', path.join(ROOT, 'styles.css')), 'GET /__full.js': send('text/javascript', js) } });
  let up = null; for (let i = 0; i < 100 && !(up = await page.ev('window.__up')); i++) await sleep(100); if (up !== true) throw new Error(String(up)); return page;
}
/** The frames' widths of these blocks in a column of w px, when they have stopped changing. */
async function widths(page, items, w) {
  await page.ev(`window.show('widgets/x.md', ${JSON.stringify(items.map((source) => ({ source })))}, ${w}, false)`); let a, b = ''; for (let i = 0, still = 0; i < 100 && still < 6; i++) { await sleep(80); a = b; b = JSON.stringify((await page.ev('window.look()')).map((x) => x.frame?.slice(2) ?? null)); still = a === b ? still + 1 : 0; } return JSON.parse(b);
}
// a widget is narrower than its column when any of three loads says so (one load can be the fault itself)
const page = await start(now), narrow = {}; for (const w of WIDTHS) { const seen = new Map(); for (let k = 0; k < 3; k++) for (let i = 0; i < LINES.length; i += 12) (await widths(page, LINES.slice(i, i + 12), w)).forEach((x, j) => { const at = LINES[i + j]; if (x) seen.set(at, Math.min(seen.get(at) ?? Infinity, x[0])); }); narrow[w] = [...seen].filter(([, x]) => x < w - 4); }
const rows = []; const pages = { before: await start(before), now: page };
await Promise.all(Object.entries(pages).map(async ([which, pg]) => {
  for (const w of WIDTHS) { const of = narrow[w]; if (!of.length) { rows.push({ w, which, widgets: 0, loads: 0, wide: 0 }); continue; } let wide = 0, n = 0; const who = {};
    // six at a time, as in a note; each load is a new frame
    while (n < LOADS) { const six = Array.from({ length: Math.min(6, LOADS - n) }, (_, i) => of[(n + i) % of.length]); (await widths(pg, six.map((x) => x[0]), w)).forEach((x, i) => { if (!x || x[0] > six[i][1] + 2) { wide++; const k = six[i][0].split('\n')[0].split('/').pop(); who[k] = (who[k] ?? 0) + 1; } }); n += six.length; }
    rows.push({ w, which, widgets: of.length, loads: n, wide, who }); }
})); for (const p of Object.values(pages)) await p.close?.();
for (const w of WIDTHS) { const [b, n] = ['before', 'now'].map((k) => rows.find((r) => r.w === w && r.which === k)); console.log(`${w} px: ${n.widgets} widgets narrower than the column; as wide as the column: before ${b.wide} of ${b.loads}, now ${n.wide} of ${n.loads}`); }
const sum = (k) => rows.filter((r) => r.which === k).reduce((s, r) => s + r.wide, 0), all = rows.filter((r) => r.which === 'now').reduce((s, r) => s + r.loads, 0);
say('there are widgets narrower than their column', all > 0); say('the old rule draws some of them too wide', sum('before') > 0, rows); say('now none is drawn too wide', sum('now') === 0, rows.filter((r) => r.which === 'now' && r.wide));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdicts, lines: LINES.length, narrow: Object.fromEntries(Object.entries(narrow).map(([w, l]) => [w, l.map(([s, x]) => [s.split('\n')[0], x])])), rows }, null, 1)); console.log(`${LINES.length} embed lines; ${sum('before')} of ${all} before, ${sum('now')} of ${all} now`); fs.rmSync(work, { recursive: true, force: true }); process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
