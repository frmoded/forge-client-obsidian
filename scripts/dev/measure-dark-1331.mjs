#!/usr/bin/env node
// 2026-12-30-1331 - EVERY WIDGET PAGE OF THE VAULT IN LIGHT AND IN DARK, IN REAL headless Chrome (CDP): does its background and its ink follow, is every word readable in the dark (4.5 to 1), at first and after its buttons and keys were pressed, and is the light look the one from before?
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-dark-1331.mjs [--vault <theory vault>] [--before <the vault as it was>] [--pages <regular expression>] [--out <dir>]      exit 0 = every verdict true
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const verdicts = {}; countVerdicts(() => verdicts); const say = (name, bad) => { verdicts[name] = bad.length === 0; if (bad.length) console.log('FALSE', name, bad.length, JSON.stringify(bad.slice(0, 40))); };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VAULT = arg('--vault', path.join(ROOT, 'assets/vaults/music-theory')), BEFORE = arg('--before', null), OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1331/m')); fs.mkdirSync(OUT, { recursive: true });
const files = (root, dir = '') => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? files(root, path.join(dir, e.name)) : [path.join(dir, e.name)])), ALL = files(VAULT);
const notes = ALL.filter((f) => /^widgets\/.*\.md$/.test(f)).map((f) => fs.readFileSync(path.join(VAULT, f), 'utf8')).join('\n'), lineOf = (p) => new RegExp(`^(?:> )?${p.replace(/[.]/g, '\\.')}(#\\S*)?$`, 'm').exec(notes)?.[1] ?? '';
const PAGES = ALL.filter((f) => f.endsWith('.html') && new RegExp(arg('--pages', '.')).test(f)).map((page) => ({ page, hash: lineOf(page) }));

/** In the page: what is behind each word, from the bottom up, and how well it reads. A control that is off (disabled; a dimmed key of the tune shifter, which no press takes) is faint on purpose and is not read. */
const LOOK = `window.__look = () => {
  const rgba = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return null; const v = m[1].split(/[ ,/]+/).map(Number); return [v[0], v[1], v[2], v[3] === undefined ? 1 : v[3]]; }, over = (a, b, k) => [0, 1, 2].map((i) => a[i] * a[3] * k + b[i] * (1 - a[3] * k));
  const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }, hex = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  const opacity = (e) => { let k = 1; for (; e && e.nodeType === 1; e = e.parentElement) k *= +getComputedStyle(e).opacity; return k; }, shape = /^(rect|circle|ellipse|path|polygon)$/;
  const s = document.createElement('style'); s.textContent = '* { pointer-events: all !important; }'; document.head.append(s); const pairs = [], canvas = rgba(getComputedStyle(document.body).backgroundColor);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let t; (t = walk.nextNode());) {
    const e = t.parentElement; if (!t.data.trim() || /^(SCRIPT|STYLE|OPTION|TITLE|title|desc)$/.test(e.tagName) || e.closest(':disabled, .dim')) continue; const st = getComputedStyle(e); if (st.visibility !== 'visible' || st.display === 'none') continue; const k = opacity(e); if (k < 0.05) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getClientRects()[0]; if (!b || b.width < 2 || b.height < 2 || (e.closest('svg') ? false : e.getBoundingClientRect().width < 3)) continue; const x = b.x + b.width / 2, y = b.y + b.height / 2, stack = document.elementsFromPoint(x, y), at = stack.indexOf(e); if (at < 0) continue;
    let bg = canvas && canvas[3] ? canvas.slice(0, 3) : [255, 255, 255]; for (const u of stack.slice(at).reverse()) { const c = getComputedStyle(u), svg = u instanceof SVGElement; if (svg && !shape.test(u.tagName)) continue; const f = rgba(svg ? c.fill : c.backgroundColor); if (f && f[3]) bg = over(f, bg, opacity(u) * (svg ? +c.fillOpacity : 1)); }
    const own = rgba(e instanceof SVGElement ? st.fill : st.color); if (!own) continue; const fg = over(own, bg, k); pairs.push({ words: t.data.trim().slice(0, 24), who: (e.closest('[class]')?.getAttribute('class') || e.tagName).slice(0, 40), fg: hex(fg), bg: hex(bg), ratio: Math.round(ratio(fg, bg) * 100) / 100 });
  }
  // the words of a menu are no text on the page: its own colour on its own ground, for one that is off too (a white menu on a dark page is a fault, on or off)
  for (const e of document.querySelectorAll('select')) { const st = getComputedStyle(e), f = rgba(st.backgroundColor), own = rgba(st.color); if (!e.getClientRects().length || e.getBoundingClientRect().width < 3 || st.visibility !== 'visible') continue; const bg = f && f[3] ? over(f, canvas && canvas[3] ? canvas : [255, 255, 255], 1) : canvas.slice(0, 3), fg = over(own, bg, 1); pairs.push({ words: (e.selectedOptions[0]?.text ?? '').slice(0, 24), who: 'menu ' + e.id, fg: hex(fg), bg: hex(bg), ratio: Math.round(ratio(fg, bg) * 100) / 100 }); }
  s.remove(); return { body: (rgba(getComputedStyle(document.body).backgroundColor)?.[3] ? getComputedStyle(document.body) : getComputedStyle(document.querySelector('.wrap'))).backgroundColor, html: getComputedStyle(document.documentElement).backgroundColor, own: getComputedStyle(document.querySelector('.wrap') ?? document.body).color, pairs };
};
/** Press the i-th thing a person can press: each kind of button first, then keys, frets and seats spread over the drawing. */
window.__press = (i) => { if (i === 0) { const seen = new Map(), kind = (b) => (b.className || b.parentElement.className || b.parentElement.id) + ''; const buttons = [...document.querySelectorAll('button')].filter((b) => b.getClientRects().length).filter((b) => { const n = seen.get(kind(b)) ?? 0; seen.set(kind(b), n + 1); return n < 4; }), drawn = [...document.querySelectorAll('svg .key, svg .pt, svg .hit, svg [role=button], svg .seat')].filter((e) => e.getClientRects().length), step = Math.max(1, Math.floor(drawn.length / 7)); window.__list = [...drawn.filter((_, n) => n % step === 0).slice(0, 7), ...buttons.slice(0, 16), ...drawn.filter((_, n) => n % step === 1).slice(0, 5)]; }
  const e = window.__list[i]; if (!e) return false; if (e.isConnected && e.getClientRects().length) { const b = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2, button: 0, pointerId: 1, isPrimary: true }; for (const [T, n] of [[PointerEvent, 'pointerdown'], [MouseEvent, 'mousedown'], [PointerEvent, 'pointerup'], [MouseEvent, 'mouseup'], [MouseEvent, 'click']]) e.dispatchEvent(new T(n, o)); } return true; };`;

/** The ink of a page: the colour most of its words have (a page without a word: its own colour). */
const inkOf = (pairs) => { const n = new Map(); for (const p of pairs) n.set(p.fg, (n.get(p.fg) ?? 0) + p.words.length); const [c] = [...n].sort((a, b) => b[1] - a[1])[0]; return `rgb(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(', ')})`; };
const rows = [], light = {}, theme = (page, value) => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] }), queue = [...PAGES];
async function open(root, p, scheme) { const page = await openPage({ dir: root, width: 700, height: 2200, pageHtml: fs.readFileSync(path.join(root, p.page), 'utf8').replace(/<head>/, `<head><script>{ let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; } history.replaceState(null, "", location.pathname + ${JSON.stringify(p.hash)}); ${LOOK}</script>`) }); await theme(page, scheme); for (let i = 0; i < 100 && !(await page.ev(`matchMedia('(prefers-color-scheme: ${scheme})').matches && document.readyState === 'complete'`)); i++) await sleep(20); await sleep(350); return page; }
const shot = async (page, name) => { const f = path.join(OUT, `${name}.png`); await page.shot(f, { x: 0, y: 0, width: 700, height: 1100 }); return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); };
async function worker() {
  for (let p; (p = queue.shift());) {
    const name = path.basename(p.page, '.html'), row = { page: p.page, hash: p.hash, style: /prefers-color-scheme:\s*dark/.test(fs.readFileSync(path.join(VAULT, p.page), 'utf8')) };
    for (const scheme of ['light', 'dark']) {
      const page = await open(VAULT, p, scheme); const first = await page.ev('window.__look()'); row[scheme] = { body: first.body, html: first.html, ink: first.pairs.length ? inkOf(first.pairs) : first.own }; row[`${scheme}Shot`] = await shot(page, `${name}-${scheme}`); const worst = new Map(), add = (look, step) => { for (const x of look.pairs) { const k = `${x.who}|${x.fg}|${x.bg}`; if (!worst.has(k)) worst.set(k, { ...x, step }); } }; add(first, 0);
      for (let i = 0; i < 28; i++) { if (!(await page.ev(`window.__press(${i})`))) break; await sleep(60); add(await page.ev('window.__look()'), i + 1); } await shot(page, `${name}-${scheme}-pressed`);
      row[scheme].pairs = [...worst.values()].sort((a, b) => a.ratio - b.ratio); await page.close?.();
    }
    if (BEFORE && fs.existsSync(path.join(BEFORE, p.page))) { const page = await open(BEFORE, p, 'light'); light[p.page] = (await shot(page, `${name}-light-before`)) === row.lightShot; await page.close?.(); }
    rows.push(row);
  }
}
await Promise.all([worker(), worker(), worker()]); rows.sort((a, b) => a.page.localeCompare(b.page));
const bright = (c) => { const v = (/\d+(?:, \d+)*/.exec(c)?.[0] ?? '').split(', ').map(Number); return (v[0] + v[1] + v[2]) / 3; };
say('every page has a dark style', rows.filter((r) => !r.style).map((r) => r.page));
say('the background follows: light in light, dark in dark', rows.filter((r) => !(bright(r.light.body) > 200 && bright(r.dark.body) < 60)).map((r) => [r.page, r.light.body, r.dark.body]));
say('the ink follows: dark in light, light in dark', rows.filter((r) => !(bright(r.light.ink) < 100 && bright(r.dark.ink) > 150)).map((r) => [r.page, r.light.ink, r.dark.ink]));
say('in the dark no word is below 4.5 to 1, at first and after pressing', rows.flatMap((r) => r.dark.pairs.filter((x) => x.ratio < 4.5).map((x) => [path.basename(r.page, '.html'), x.who, x.words, x.fg, x.bg, x.ratio, x.step])));
if (BEFORE) say('the light look is, pixel for pixel, the one from before', Object.entries(light).filter(([, same]) => !same).map(([p]) => p));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdicts, rows, light }, null, 1)); console.log(`${rows.length} pages, ${rows.reduce((n, r) => n + r.light.pairs.length + r.dark.pairs.length, 0)} colour pairs read, ${Object.keys(light).length} light pictures compared`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
