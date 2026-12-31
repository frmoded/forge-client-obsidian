#!/usr/bin/env node
// 2026-12-31-1343 - EVERY WIDGET PAGE PAINTS ITS OWN BACKGROUND, in REAL headless Chrome (CDP), light and dark: each page of the vault, and each way a note asks for it (`page.html#settings`); before and after.
//   the four exercises of the circle page at 360, 500 and 700: what stands at the edge of the frame in Obsidian (its own app.css) and on a plain page; the same height and width, the same pixels inside the exercise; the circle page without an exercise is the same picture;
//   the three scores of `what a scale is` at the widths of the site (670, 326) and at 360, 500, 700: the lowest line drawn against the room the frame gives (the site's frame has an edge of 1 px).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-page-background-1343.mjs --before <the vault as it was> [--vault <theory vault>] [--app-css <file>] [--out <dir>]      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const verdicts = {}, numbers = {}; countVerdicts(() => verdicts);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())) : d; };
const NOW = arg('--vault', path.join(ROOT, 'assets/vaults/music-theory')), BEFORE = arg('--before', null), OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1343/m')), APP = arg('--app-css', path.join(os.homedir(), '.forge-mem-evidence/1132/app.css'));
if (!BEFORE) { console.error('--before <the vault as it was> is needed'); process.exit(2); } if (!fs.existsSync(APP)) { console.error(`no app.css at ${APP}`); process.exit(2); } fs.mkdirSync(OUT, { recursive: true });
const all = fs.readdirSync(NOW, { recursive: true }).filter((f) => !f.startsWith('.')), notes = all.filter((f) => f.endsWith('.md')).map((f) => fs.readFileSync(path.join(NOW, f), 'utf8')).join('\n');
const PAGES = all.filter((f) => f.endsWith('.html')), ASKED = [...new Set([...PAGES, ...[...notes.matchAll(/^(?:> ?)*([\w/-]+\.html#\S+)$/gm)].map((m) => m[1]).filter((a) => PAGES.includes(a.split('#')[0]))])];
const WHEEL = 'circle_of_fifths/resources/html/circle_of_fifths.html', RINGS = ['inner_ring', 'middle_ring', 'outer_ring', 'sharps_flats'].map((x) => `${WHEEL}#exercise=${x}`), PLAIN = [WHEEL, `${WHEEL}#ring=diminished`], WIDTHS = [360, 500, 700], SCHEMES = ['light', 'dark'];

const p = await openPage({ dir: '/', width: 760, height: 1000, pageHtml: '<!doctype html><title>plain</title><body style="margin:0"></body>' });
// the same order of the keys in every run: the pages ask window.__earRandom, or Math.random
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: '{ let s = 7; Math.random = window.__earRandom = () => (s = (s * 16807) % 2147483647) / 2147483647; }' });
/** Stand `asked` of vault `root` in a frame of the host (from a blob, as the plugin does); `obsidian` has the app's own style sheet and theme class, `plain` has no style of its own. */
async function mount(host, scheme, root, asked, width, height = 900) {
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await p.ev(`(async () => { document.head.innerHTML = ''; document.body.className = ''; document.body.innerHTML = ''; document.body.style.cssText = 'margin:0';
    if (${host === 'obsidian'}) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = ${JSON.stringify(APP)}; await new Promise((ok, no) => { l.onload = ok; l.onerror = no; document.head.append(l); }); document.body.className = 'theme-${scheme}'; document.body.style.background = 'var(--background-primary)'; }
    const f = document.createElement('iframe'); f.style.cssText = 'border:0;display:block;width:${width}px;height:${height}px'; await new Promise((ok, no) => { f.onload = ok; setTimeout(() => no(new Error('did not load')), 8000); f.src = URL.createObjectURL(new Blob([${JSON.stringify(fs.readFileSync(path.join(root, asked.split('#')[0]), 'utf8')).replace(/</g, '\\u003c')}], { type: 'text/html' })) + ${JSON.stringify(asked.includes('#') ? asked.slice(asked.indexOf('#')) : '')}; document.body.append(f); }); })()`);
  await sleep(180);
}
const look = () => p.ev(`(() => { const f = document.querySelector('iframe'), d = f.contentDocument, w = f.contentWindow, of = (e) => w.getComputedStyle(e).backgroundColor, x = (d.querySelector('.wrap') ?? d.body.firstElementChild).getBoundingClientRect(); return { styles: d.styleSheets.length, html: of(d.documentElement), body: of(d.body), scrollH: d.documentElement.scrollHeight, bodyH: d.body.getBoundingClientRect().height, wrap: [x.left, x.top, x.width, x.height] }; })()`);
const shot = async (clip, name) => { const b = (await p.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } })).result.data; if (name) fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(b, 'base64')); return b; };
/** The pixels of a picture, read by the browser itself: the colour at x, y, or the lowest row that is not all `ground`. */
const pixels = (b64, js) => p.ev(`(async () => { const i = new Image(); i.src = 'data:image/png;base64,${b64}'; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, at = (x, y) => [...d.slice((y * c.width + x) * 4, (y * c.width + x) * 4 + 3)]; return (${js}); })()`);
const clear = (c) => c === 'transparent' || /, 0\)$/.test(c), PAPER = { light: 'rgb(253, 252, 250)', dark: 'rgb(30, 30, 30)' }, rgb = (a) => `rgb(${a.join(', ')})`;

// 1. every page, every way a note asks for it
for (const [when, root] of [['before', BEFORE], ['now', NOW]]) { const open = {}, other = {};
  for (const asked of ASKED) for (const scheme of SCHEMES) { await mount('plain', scheme, root, asked, 700); const r = await look(), c = clear(r.html) ? r.body : r.html; if (!r.styles) throw new Error(`${asked}: did not open`); if (clear(c)) (open[asked] ??= []).push(scheme); else if (c !== PAPER[scheme]) (other[asked] ??= []).push(`${scheme} ${c}`); }
  numbers[`${when}_transparent`] = open; numbers[`${when}_anotherColour`] = other; console.log(when, 'asked', ASKED.length, 'transparent', JSON.stringify(open), 'another colour', JSON.stringify(other)); }
verdicts.control_before_onlyTheFourExercisesAreTransparent = JSON.stringify(Object.keys(numbers.before_transparent).sort()) === JSON.stringify([...RINGS].sort());
verdicts.now_everyPageAndEverySettingIsPainted = Object.keys(numbers.now_transparent).length === 0; verdicts.now_everyPageHasTheSameTwoColours = Object.keys(numbers.now_anotherColour).length === 0;

// 2. the exercises and the wheel, before and after
for (const width of WIDTHS) for (const scheme of SCHEMES) for (const asked of [...RINGS, ...PLAIN]) {
  const tag = `${asked.split('#')[1] ?? 'wheel'}@${width}_${scheme}`, ring = RINGS.includes(asked), seen = {};
  for (const [when, root] of [['before', BEFORE], ['now', NOW]]) for (const host of ['obsidian', 'plain']) {
    await mount(host, scheme, root, asked, width); const r = await look(), [x, y, w, h] = r.wrap, whole = await shot({ x: 0, y: 0, width, height: 900 }, width === 360 && ring ? `${asked.split('=')[1]}-${scheme}-${host}-${when}` : null);
    seen[`${when}_${host}`] = { size: JSON.stringify([r.scrollH, r.bodyH, r.wrap]), inside: await shot({ x: Math.ceil(x), y: Math.ceil(y), width: Math.floor(w) - 1, height: Math.floor(h) - 1 }), whole, edge: rgb(await pixels(whole, 'at(1, 200)')), under: rgb(await pixels(whole, 'at(180, 890)')) };
  }
  numbers[tag] = Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, { size: v.size, edge: v.edge, under: v.under }]));
  verdicts[`${tag}_sameHeightAndWidth`] = new Set(Object.values(seen).map((v) => v.size)).size === 1;
  for (const host of ['obsidian', 'plain']) { const a = seen[`before_${host}`], b = seen[`now_${host}`]; verdicts[`${tag}_${host}_theEdgeAndTheRoomBelowAreTheWidgetsOwnColour`] = b.edge === PAPER[scheme] && b.under === PAPER[scheme]; if (ring) verdicts[`${tag}_${host}_theExerciseIsTheSamePicture`] = a.inside === b.inside; else verdicts[`${tag}_${host}_theWheelIsTheSamePicture`] = a.whole === b.whole; }
}
for (const x of RINGS) console.log(x.split('=')[1], SCHEMES.map((s) => `${s}: ${['obsidian', 'plain'].map((h) => { const n = numbers[`${x.split('#')[1]}@360_${s}`]; return `${h} ${n[`before_${h}`].edge} -> ${n[`now_${h}`].edge}`; }).join(', ')}`).join('; '));

// 3. the three scores: the lowest drawn row, and the room inside a frame with an edge of 1 px
const note = (root) => fs.readFileSync(path.join(root, 'scales/what a scale is (the major scale).md'), 'utf8'), scores = (root) => [...note(root).matchAll(/^(scales\/\S*score_show\.html#\S+)\n(\d+)$/gm)].map((m) => [m[1], +m[2]]);
if (scores(NOW).length !== 3) throw new Error('not three scores');
for (const [i, [asked, high]] of scores(NOW).entries()) { const name = ['C', 'G', 'F'][i], was = scores(BEFORE)[i][1];
  for (const width of [326, 360, 500, 670, 700]) { await mount('plain', 'light', NOW, asked, width, 300); const r = await look(), b = await shot({ x: 0, y: 0, width, height: 300 }, `score-${name}-${width}`), low = await pixels(b, '(() => { const g = at(0, 299).join(); for (let y = 299; y >= 0; y--) for (let x = 0; x < c.width; x++) if (at(x, y).join() !== g) return y + 1; return 0; })()');
    numbers[`score_${name}@${width}`] = { drawnTo: low, page: r.bodyH, room: high - 2, roomBefore: was - 2 }; console.log(`score ${name} ${width}: drawn to ${low}, page ${r.bodyH}, room ${high - 2} (before ${was - 2})`); verdicts[`score_${name}@${width}_nothingDrawnIsCut`] = low > 40 && low <= high - 2; } }
verdicts.score_G_thePageFitsItsFrame = [326, 360, 500, 670, 700].every((w) => numbers[`score_G@${w}`].page <= numbers[`score_G@${w}`].room);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdicts }, null, 1)); const bad = Object.keys(verdicts).filter((k) => !verdicts[k]); if (bad.length) console.log('FALSE', bad.join('\n      '));
p.close(); process.exit(bad.length ? 1 : 0);
