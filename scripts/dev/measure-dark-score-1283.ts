// 2026-12-24-1283: the engraved score in a dark app, in REAL headless Chrome: the REAL bar tab (its Score, and the same Score in the kit view) and the REAL phrase tab, with Obsidian's own app.css, the plugin's styles.css, the real engine and Verovio, at 280 to 900.
// Dark: the contrast of everything drawn against what is behind it (at least 4.5 to 1), the lit note and the pointed-at note in their own colour. Light: the picture before and after the rule, byte for byte. CONTROL: without the rule the same reading says black.
//   node scripts/dev/drain-run.mjs --cap-min 20 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1283 -- node scripts/dev/measure-dark-score-1283.ts --out <dir>          (<dir> holds app.css, which browser-proof.mjs takes from Obsidian)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { compute, computePhrase, engine } from '../../src/test-support/real-rhythm-engine.ts';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const i = process.argv.indexOf('--out'); if (i < 0) { console.error('missing --out'); process.exit(2); }
const OUT = path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())), ROOT = path.resolve(import.meta.dirname, '../..'), read = (f: string): string => fs.readFileSync(path.join(ROOT, f), 'utf8');
const verdict: Record<string, boolean> = countVerdicts({}), numbers: Record<string, any> = {}, say = (k: string, n: unknown, ok: boolean): void => { numbers[k] = n; verdict[k] = ok === true; };
const now = read('styles.css'), was = now.replace(/\.theme-dark \.forge-output-score svg \{[^}]*\}\n/, ''); if (was === now) throw new Error('the rule was not found in styles.css');
fs.writeFileSync(path.join(OUT, 'now.css'), now); fs.writeFileSync(path.join(OUT, 'was.css'), was);
for (const [entry, file] of [['entry.ts', 'tab.js'], ['entry-phrase.ts', 'phrase.js']]) execFileSync('node', [path.join(ROOT, 'scripts/dev/browser/build.mjs')], { cwd: ROOT, env: { ...process.env, OUT: path.join(OUT, file), EDITION: 'music', ENTRY: entry } });
const py = await engine(), json = (d: unknown): string => `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${JSON.stringify(d, null, 2)}\n\`\`\`\n`, TOML = read('test/fixtures/score-first/music-playground.forge.toml'), WIDGET = read('assets/vaults/music-theory/music_instruments/resources/html/rhythm_box.html');
const BAR = json(JSON.parse(read('test/fixtures/provenance/bars.json')).bar_004), PHRASE = json({ kind: 'extend', source: 'bar_005', bars: 8, style: 'repeat_with_fills', tempo_change_pct: -20 }), BAR5 = read('test/fixtures/score-first/bar_005.md');
const post = (f: (b: any) => unknown) => async (q: any, r: any): Promise<void> => { let body = ''; for await (const ch of q) body += ch; let out: unknown; try { out = { payload: f(JSON.parse(body)) }; } catch (e: any) { out = { __error: String(e.message || e) }; } r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(out)); };
const routes = { 'POST /compute': post((b) => compute(py, b.data, b.title)), 'POST /phrase': post((b) => computePhrase(py, b.data, b.params, b.title)) };
const page = (bundle: string, type: string, cls: string, width: number): string => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet id=sheet href="now.css"><style>body{margin:0;background:var(--background-primary)}</style></head><body class="theme-light mod-macos">
<div class="workspace-leaf-content" data-type="${type}" style="width:${width}px;height:1100px;display:flex;flex-direction:column"><div class="view-header" style="height:36px"></div><div class="view-content ${cls}" id="pane" style="flex:1 1 0;min-height:0;overflow:auto"></div></div>
<script>window.__errors=[];const _e=console.error;console.error=(...a)=>{window.__errors.push(a.map(x=>x&&x.stack||String(x)).join(' ').slice(0,300));_e(...a)};window.onerror=(m)=>{window.__errors.push(String(m))}</script><script src="${bundle}"></script></body></html>`;
/** Everything the score draws: its colour (as painted, with every opacity on the way), its contrast with the first solid background behind it. */
const INK = `(() => { const box = document.querySelector('.forge-output-score'), cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  let back = [255, 255, 255]; for (let e = box; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0.99) { back = c.slice(0, 3); break; } }
  const lum = (c) => { const m = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }, ratio = (c, a) => { const f = c.slice(0, 3).map((x, k) => x * a * c[3] + back[k] * (1 - a * c[3])), [x, y] = [lum(f), lum(back)].sort((q, w) => w - q); return (x + 0.05) / (y + 0.05); };
  const out = { back: back.join(), lines: 99, heads: 99, words: 99, other: 99, n: { lines: 0, heads: 0, words: 0, other: 0 }, ink: new Set() };
  for (const e of box.querySelectorAll('svg path, svg use, svg rect, svg polygon, svg polyline, svg ellipse, svg text, svg tspan')) { if (e.closest('defs') || e.closest('symbol') || e.classList.contains('forge-artifact-hitbox')) continue; const b = e.getBoundingClientRect(), s = getComputedStyle(e); if (s.visibility === 'hidden' || (b.width === 0 && b.height === 0)) continue;
    let a = 1; for (let x = e; x && x !== box; x = x.parentElement) a *= Number(getComputedStyle(x).opacity);
    const kind = e.closest('g.notehead') ? 'heads' : /^(text|tspan)$/.test(e.tagName) ? 'words' : e.parentElement.classList.contains('staff') ? 'lines' : 'other', paints = []; if (s.stroke !== 'none' && parseFloat(s.strokeWidth) > 0) paints.push(rgba(s.stroke)); if (s.fill !== 'none' && kind !== 'lines') paints.push(rgba(s.fill));
    for (const c of paints) { if (c[3] === 0) continue; out.n[kind]++; out.ink.add(c.join()); out[kind] = Math.min(out[kind], Math.round(ratio(c, a) * 100) / 100); } }
  out.ink = [...out.ink]; return out; })()`;
const FILL = (id: string, cls: string): string => `(async () => { const g = document.getElementById(${JSON.stringify(id)}); g.classList.add('${cls}'); const e = g.querySelector('.notehead use, .notehead path, use, path'); await new Promise((ok) => setTimeout(ok, 450)); const c = getComputedStyle(e).fill; g.classList.remove('${cls}'); return c; })()`;
const VIEWS = ['bar', 'kit', 'phrase'], WIDTHS = [280, 360, 460, 700, 900], light: any[] = [], dark: any[] = [], control: any[] = [], notes: any[] = [], errors: string[] = [];
for (const view of ['tab', 'phrase']) for (const width of WIDTHS) {
  const p = await openPage({ dir: OUT, width, height: 1100, pageHtml: view === 'tab' ? page('tab.js', 'forge-rhythm-edit', 'forge-rhythm-edit-view', width) : page('phrase.js', 'forge-phrase', 'forge-phrase-view', width), routes });
  try {
    const theme = async (d: boolean, sheet: string): Promise<void> => { await p.ev(`new Promise((ok) => { document.body.classList.toggle('theme-dark', ${d}); document.body.classList.toggle('theme-light', ${!d}); const s = document.getElementById('sheet'); if (s.getAttribute('href') === '${sheet}') return ok(1); s.onload = () => ok(1); s.setAttribute('href', '${sheet}'); })`); await sleep(350); };
    const picture = async (): Promise<string> => { const b = await p.ev(`(() => { const b = document.querySelector('.forge-output-score').getBoundingClientRect(); return { x: Math.max(0, b.x - 8), y: Math.max(0, b.y - 8), width: Math.min(${width}, b.width + 16), height: Math.min(700, b.height + 16) }; })()`); return (await p.send('Page.captureScreenshot', { format: 'png', clip: { ...b, scale: 2 } })).result.data; };
    await p.ev(view === 'tab' ? `window.__mountTab(document.getElementById('pane'), { note: ${JSON.stringify(BAR)}, widget: ${JSON.stringify(WIDGET)}, toml: ${JSON.stringify(TOML)} })` : `window.__mountPhrase(document.getElementById('pane'), { phrase: ${JSON.stringify(PHRASE)}, bar: ${JSON.stringify(BAR5)} })`);
    for (let w = 0; w < 25000 && !(await p.ev(`!!document.querySelector('.forge-output-score svg g.notehead')`)); w += 100) await sleep(100); await sleep(1500);
    for (const name of view === 'tab' ? ['bar', 'kit'] : ['phrase']) {
      if (name === 'kit') { const heads = `[...document.querySelectorAll('.forge-output-score svg')].map((s) => s.getAttribute('viewBox') || s.outerHTML.length).join()`, one = await p.ev(heads), at = await p.ev(`(() => { const b = document.querySelector('.forge-kit-toggle').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`); await p.click(at[0], at[1]); let moved = false; for (let w = 0; w < 10000 && !moved; w += 100) { await sleep(100); moved = (await p.ev(heads)) !== one; } numbers[`kit view drawn at ${width}`] = moved; await sleep(700); }
      await theme(false, 'was.css'); const a = await picture(); await theme(false, 'now.css'); const b = await picture(); light.push({ name, width, same: a === b, bytes: a.length });
      await theme(true, 'was.css'); control.push({ name, width, ...(await p.ev(INK)) }); await theme(true, 'now.css'); dark.push({ name, width, ...(await p.ev(INK)) });
      const id = await p.ev(`document.querySelector('.forge-output-score g.note[id]').id`), lit = await p.ev(FILL(id, 'is-playing')), hot = await p.ev(FILL(id, 'forge-artifact-hot')), pinned = await p.ev(FILL(id, 'forge-artifact-pinned')), plain = await p.ev(FILL(id, 'none')); notes.push({ name, width, lit, hot, pinned, plain });
      if (width === 460) { fs.writeFileSync(path.join(OUT, `${name}-460-dark.png`), Buffer.from(await picture(), 'base64')); await theme(true, 'was.css'); fs.writeFileSync(path.join(OUT, `${name}-460-dark-was.png`), Buffer.from(await picture(), 'base64')); }
    }
    errors.push(...(await p.ev('window.__errors.slice()')).filter((e: string) => !/resume|^\[forge-player\] sounds could not be loaded/.test(e)));
  } finally { p.close(); }
}
const least = (a: any[], k: string): number => Math.min(...a.map((x) => x[k])); numbers.dark = dark; numbers.control = control; numbers.light = light; numbers.notes = notes;
say('three views at five widths were drawn, the kit view after a press', { seen: dark.map((d) => `${d.name} ${d.width}`), counts: dark.map((d) => d.n) }, dark.length === VIEWS.length * WIDTHS.length && dark.every((d) => d.n.lines > 0 && d.n.heads > 0) && WIDTHS.every((w) => numbers[`kit view drawn at ${w}`] === true));
for (const k of ['lines', 'heads', 'other']) say(`dark: ${k === 'lines' ? 'the staff lines' : k === 'heads' ? 'the note heads' : 'stems, bar lines, clefs, signs'} are at least 4.5 to 1`, { least: least(dark, k), before: least(control, k) }, least(dark, k) >= 4.5);
say('dark: the words and numbers are readable', { least: least(dark, 'words'), before: least(control, 'words') }, least(dark, 'words') >= 4.5);
say('light: the picture is the same, byte for byte', light.filter((l) => !l.same), light.every((l) => l.same)); say('dark: a lit note, a pointed-at note and a pinned one keep their own colour', notes, notes.every((n) => n.lit === 'rgb(220, 38, 38)' && n.hot === n.pinned && n.hot !== n.plain && n.lit !== n.plain));
say('CONTROL: without the rule the heads are black on dark', { least: least(control, 'heads'), most: Math.max(...control.map((c) => c.heads)) }, Math.max(...control.map((c) => c.heads)) < 2); say('no error on the page (but the sounds this page cannot load)', errors, errors.length === 0);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1)); for (const k of Object.keys(verdict)) console.log(verdict[k] ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 400)); process.exitCode = Object.values(verdict).every(Boolean) ? 0 : 1;
