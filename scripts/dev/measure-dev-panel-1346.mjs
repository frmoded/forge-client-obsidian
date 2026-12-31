#!/usr/bin/env node
// 2026-12-31-1346 (stage f10) - THE SETTINGS PANEL OF THE WIDGET PAGES (dev-panel.mjs) in REAL headless Chrome, light and dark, each page in a frame from a blob, as the plugin opens it.
//   1. without `dev`: every page of widget-settings.json, each way a note asks for it, is the same picture in the same room as before, at 360, 500 and 700;
//   2. with `dev`: the widget above the panel is that same picture; folded, the panel is one line; open, nothing stands out of the frame at 280, 360, 500 and 700; its words have the page's own colour;
//   3. each control of each page: the changed page is the picture that the line it shows gives in a frame of its own, and the panel stands open; 4. the Copy button, a real press and a real paste.
//   node scripts/dev/drain-run.mjs --cap-min 20 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-dev-panel-1346.mjs --before <the vault as it was> [--vault <theory vault>] [--out <dir>]      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage, sleep } from './cdp.mjs';
import { panelSettings } from './dev-panel.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';

const verdicts = {}, numbers = {}; countVerdicts(() => verdicts);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())) : d; };
const NOW = arg('--vault', path.join(ROOT, 'assets/vaults/music-theory')), BEFORE = arg('--before', null), OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1346/m')); if (!BEFORE) { console.error('--before <the vault as it was> is needed'); process.exit(2); } fs.mkdirSync(OUT, { recursive: true });
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/dev/widget-settings.json'), 'utf8')).pages, PAGES = Object.keys(LIST), short = (p) => path.basename(p.split('#')[0], '.html');
const linesOf = (vault) => [...new Set([...fs.readdirSync(vault, { recursive: true }).filter((f) => !f.startsWith('.') && f.endsWith('.md')).map((f) => fs.readFileSync(path.join(vault, f), 'utf8')).join('\n').matchAll(/^(?:> ?)*([\w/-]+\.html(?:#\S*)?)$/gm)].map((m) => m[1]).filter((a) => PAGES.includes(a.split('#')[0])))], lines = linesOf(NOW), OLDER = linesOf(BEFORE);
const DEV = lines.filter((l) => /[#&]dev$/.test(l)), ASKED = lines.filter((l) => !DEV.includes(l) && OLDER.includes(l)), ADDED = lines.filter((l) => !DEV.includes(l) && !OLDER.includes(l)),          // 1347: a line that is new since `before` has no picture to compare with
  without = (l) => l.replace(/[#&]dev$/, ''), WIDTHS = [360, 500, 700], SCHEMES = ['light', 'dark'];

const p = await openPage({ dir: '/', width: 760, height: 1400, pageHtml: '<!doctype html><title>plain</title><body style="margin:0"></body>' });
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: '{ let s = 7; Math.random = window.__earRandom = () => (s = (s * 16807) % 2147483647) / 2147483647; }' });
const HIGH = 1300, scheme = (value) => p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
async function mount(root, asked, width) {
  await p.ev(`(async () => { document.body.innerHTML = ''; const f = document.createElement('iframe'); f.style.cssText = 'border:0;display:block;width:${width}px;height:${HIGH}px'; await new Promise((ok, no) => { f.onload = ok; setTimeout(() => no(new Error('did not load')), 8000); f.src = URL.createObjectURL(new Blob([${JSON.stringify(fs.readFileSync(path.join(root, asked.split('#')[0]), 'utf8')).replace(/</g, '\\u003c')}], { type: 'text/html' })) + ${JSON.stringify(asked.includes('#') ? asked.slice(asked.indexOf('#')) : '')}; document.body.append(f); }); })()`);
  await sleep(180);
}
const inside = (js) => p.ev(`(() => { const f = document.querySelector('iframe'), w = f.contentWindow, d = f.contentDocument, panel = d.getElementById('dev-panel'); return (${js}); })()`), room = () => inside('d.body.getBoundingClientRect().height'), panelTop = () => inside('Math.floor(panel.getBoundingClientRect().top)');
const shot = async (width, height, name) => { const b = (await p.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } })).result.data; if (name) fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(b, 'base64')); return b; };
const wait = async (js, what) => { for (let i = 0; i < 80; i++) { try { if (await inside(js)) return; } catch { /* between two pages */ } await sleep(50); } throw new Error(`waited 4 s for ${what}`); };
const errors = [];
try {
  numbers.lines = ASKED.length; numbers.added = ADDED; numbers.devLines = DEV.length; verdicts.eachPageHasItsExample = DEV.length === PAGES.length && ASKED.length >= 60;
  // 1
  const moved = []; let pictures = 0;
  for (const s of SCHEMES) { await scheme(s); for (const width of WIDTHS) for (const asked of ASKED) { await mount(BEFORE, asked, width); const a = [await room(), await shot(width, HIGH)]; await mount(NOW, asked, width); const b = [await room(), await shot(width, HIGH)]; pictures++; if (a[0] !== b[0] || a[1] !== b[1] || (await inside('!!panel'))) moved.push(`${asked}@${width}_${s} ${a[0]} -> ${b[0]}`); } }
  numbers.withoutDev = { pictures, moved }; verdicts.withoutDev_everyPictureAndEveryRoomIsTheSame = pictures === ASKED.length * 6 && moved.length === 0; console.log('without dev:', pictures, 'pictures, moved', moved.length, moved.slice(0, 5));
  // 2
  for (const s of SCHEMES) { await scheme(s); for (const width of [280, ...WIDTHS]) for (const asked of DEV) {
    const tag = `${short(asked)}@${width}_${s}`; await mount(NOW, without(asked), width); const plain = [await room(), await inside('d.documentElement.scrollWidth')]; await mount(NOW, asked, width); const top = await panelTop(), shut = [await room(), await inside('panel.open')], over = await shot(width, Math.min(top, HIGH)); await mount(NOW, without(asked), width); const same = over === (await shot(width, Math.min(top, HIGH)));
    await mount(NOW, asked, width); await inside('panel.querySelector("summary").click()'); await sleep(80); const open = await inside('({ room: d.body.getBoundingClientRect().height, wide: d.documentElement.scrollWidth, out: [...panel.querySelectorAll("*")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > w.innerWidth + 0.5 || r.left < -0.5); }).length, ink: w.getComputedStyle(panel).color, page: w.getComputedStyle(d.body).color, ground: w.getComputedStyle(d.body).backgroundColor, small: Math.min(...[...panel.querySelectorAll("label, summary, code")].map((e) => parseFloat(w.getComputedStyle(e).fontSize))) })');
    if (width === 700 || width === 360) await shot(width, Math.min(HIGH, Math.ceil(open.room) + 4), `${tag}-open`); numbers[tag] = { plain: plain[0], folded: shut[0], line: Math.round((shut[0] - plain[0]) * 10) / 10, open: open.room, ink: open.ink, ground: open.ground, small: open.small };
    verdicts[`${tag}_theWidgetAboveIsTheSamePicture`] = same && top > 20; verdicts[`${tag}_foldedItIsOneLine`] = shut[1] === false && shut[0] - plain[0] > 10 && shut[0] - plain[0] <= 34; verdicts[`${tag}_openNothingStandsOut`] = open.out === 0 && open.wide <= Math.max(plain[1], width) && open.room > shut[0];
    const light = (c) => { const v = /(\d+), (\d+), (\d+)/.exec(c).slice(1).map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }, [a, b] = [light(open.ink), light(open.ground)].sort((x, y) => y - x); numbers[tag].contrast = Math.round(((a + 0.05) / (b + 0.05)) * 10) / 10; verdicts[`${tag}_itsWordsStandOutOnThePage`] = numbers[tag].contrast >= 7 && open.small >= 11;
  } }
  // 3
  await scheme('light'); const value = (page, name) => { const t = LIST[page].settings.find((x) => x.name === name).try.flatMap((l) => l.split('&')).filter((x) => x.split('=')[0] === name).map((x) => decodeURIComponent(x.slice(name.length + 1))); return t.at(-1); };
  for (const asked of DEV) { const page = asked.split('#')[0], bad = []; let n = 0;
    for (const [name, kind, , ...more] of panelSettings(page)) {
      await mount(NOW, asked, 700); const now = await inside(`(() => { const e = panel.querySelector('[data-setting="${name}"]'); return e.type === 'checkbox' ? e.checked : e.value; })()`), to = kind === 'on' ? !now : kind === 'one' ? more[0].find((x) => x !== now) : kind === 'number' ? String(+now === more[1] ? more[0] : more[1]) : value(page, name);
      const old = await inside('panel.querySelector("code").textContent'); await inside(`(() => { panel.open = true; w.__old = 1; const e = panel.querySelector('[data-setting="${name}"]'); if (e.type === 'checkbox') e.checked = ${JSON.stringify(to)}; else e.value = ${JSON.stringify(String(to))}; e.dispatchEvent(new w.Event('change')); })()`);
      await wait('!w.__old && d.readyState === "complete" && !!panel', `${name} of ${page}`); await sleep(180); const line = await inside('panel.querySelector("code").textContent'), open = await inside('panel.open && d.activeElement.dataset.setting'), top = Math.min(HIGH, await panelTop()), a = await shot(700, top); await mount(NOW, line, 700); const b = await shot(700, top); n++;
      if (a !== b || (line === old && String(now) !== String(to)) || open !== name) bad.push({ name, to, line, open, same: a === b });
    }
    numbers[`${short(page)}_controls`] = { n, bad }; verdicts[`${short(page)}_eachControlGivesTheWidgetOfItsLine`] = n === panelSettings(page).length && n > 0 && bad.length === 0; console.log(short(page), n, 'controls, wrong', JSON.stringify(bad)); }
  // 4
  await mount(NOW, DEV.find((l) => /score_show/.test(l)), 700); await inside('(panel.open = true)'); const at = JSON.parse(await inside('(() => { const r = [...panel.querySelectorAll("button")].at(-1).getBoundingClientRect(); return JSON.stringify([r.left + r.width / 2, r.top + r.height / 2]); })()')); await p.click(...at);
  numbers.copy = { button: await inside('[...panel.querySelectorAll("button")].at(-1).textContent'), line: await inside('panel.querySelector("code").textContent') }; await p.ev(`(() => { const t = document.createElement('textarea'); t.id = 'paste'; document.body.prepend(t); t.focus(); })()`); await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: 4, commands: ['paste'] }); await sleep(200); numbers.copy.pasted = await p.ev(`document.getElementById('paste').value`);
  verdicts.copy_theLineIsWhatIsPasted = numbers.copy.button === 'Copied' && numbers.copy.pasted === numbers.copy.line && numbers.copy.line.length > 40; console.log('copy', JSON.stringify(numbers.copy));
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); }
verdicts.noError = errors.length === 0; numbers.noError = errors.length; finishMeasure({ tag: '1346', verdict: verdicts, numbers });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdicts, errors }, null, 1)); const bad = Object.keys(verdicts).filter((k) => !verdicts[k]); if (bad.length) console.log('FALSE', bad.map((k) => `${k} ${JSON.stringify(numbers[k.replace(/_[a-zA-Z]+$/, '')] ?? '')}`).join('\n      ')); p.close(); process.exit(bad.length ? 1 : 0);
