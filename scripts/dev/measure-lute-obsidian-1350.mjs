#!/usr/bin/env node
// 2026-12-31-1350 - THE LUTE OF THE TWO LESSONS IN THE REAL OBSIDIAN (obsidian-real.mjs, scratch copies of music-theory with a build): the page of its own before, the instruments widget with the lute now. In `the problem with frets` and `rule of eighteen`, light and dark, at three line widths, with the Rule of Eighteen and with Pythagorean: the same picture.
// Then, as it is now, with real mouse events: every tuning of the menu (straight frets in two, a zigzag in three), a click that holds a note, the three Play buttons that sound; every link of the lessons, and no console error.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-lute-obsidian-1350.mjs --before <a scratch copy as it was> --vault <a scratch copy as it is> --out <dir>      exit 0 = every verdict true
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULTS = { before: arg('--before'), now: arg('--vault') }, OUT = arg('--out'), PORT = 9417, verdict = countVerdicts({}), numbers = {}, say = (k, ok, n) => { verdict[k] = !!ok; numbers[k] = n; }; fs.mkdirSync(OUT, { recursive: true });
const LESSONS = ['music_instruments/the problem with frets.md', 'tuning/rule of eighteen.md'], VIEW = '.workspace-leaf.mod-active .markdown-preview-view', AT = `document.querySelector('${VIEW} iframe.forge-html-embed-iframe')`, NOTICE = 'ResizeObserver loop completed with undelivered notifications.', faults = [], pictures = {};
/** The lute's frame on show: a sandboxed frame is a target of its own. */
async function frame() {
  for (let i = 0; i < 60; i++) { await sleep(150); for (const t of (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((x) => x.type === 'iframe')) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') faults.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') faults.push(JSON.stringify(m.params.args.map((a) => a.value ?? a.description))); pending.get(m.id)?.(m); pending.delete(m.id); });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }), ev = async (js) => { const r = await send('Runtime.evaluate', { expression: js, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
    if (await ev('innerWidth > 0 && innerHeight > 0 && document.readyState === "complete" && document.querySelectorAll(".pt").length === 78 && document.querySelectorAll("#tuning option").length === 5')) { await send('Runtime.enable'); return { send, ev, close: () => ws.close() }; } ws.close(); } }
  throw new Error('no lute on show');
}
/** Wait until nothing moves: the frets slide for 400 ms in both pages, and the frame follows a new width a little later. Four looks in a row with the same box and no running animation. */
const still = async (o, f) => { for (let n = 0, was = '', i = 0; n < 4; i++) { if (i > 60) throw new Error('the lute does not come to rest'); await sleep(200); const now = `${await o.ev(`(function () { ${AT}.scrollIntoView({ block: 'center' }); var b = ${AT}.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].join(); })()`)} ${await f.ev('document.getAnimations().filter(function (a) { return a.playState === "running"; }).length + " " + document.documentElement.scrollHeight')}`; n = now === was && / 0 \d+$/.test(now) ? n + 1 : 0; was = now; } };
const tune = (f, v) => f.ev(`(function () { var s = document.getElementById('tuning'); s.value = '${v}'; s.dispatchEvent(new Event('change', { bubbles: true })); if (document.activeElement) document.activeElement.blur(); return s.value; })()`);
for (const [when, vault] of Object.entries(VAULTS)) {
  const o = await openObsidian({ vault, dir: path.join(OUT, `settings-${when}`), width: 1300, height: 1300 });
  try {
    await o.ev('app.workspace.leftSplit.collapse(), app.workspace.rightSplit.collapse(), window.__faults = [], (function (was) { console.error = function () { window.__faults.push([].map.call(arguments, String).join(" ")); was.apply(console, arguments); }; })(console.error), window.addEventListener("error", function (e) { window.__faults.push(String(e.message)); }), 1');
    const show = async (file) => { await o.until(`!!app.vault.getAbstractFileByPath(${JSON.stringify(file)})`, file); await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file)}), { active: true, state: { mode: 'preview' } }); })()`); await sleep(1000); await o.until(`(function () { var v = document.querySelector('${VIEW}'); if (${AT}) return true; v.scrollTop += 500; return false; })()`, `the lute of ${file}`); }, center = async () => { await o.ev(`${AT}.scrollIntoView({ block: 'center' }), 1`); await sleep(400); };
    for (const lesson of LESSONS) for (const theme of ['moonstone', 'obsidian']) {
      await o.ev(`app.changeTheme(${JSON.stringify(theme)}), 1`); await sleep(900); await show(lesson); await center(); const f = await frame();
      for (const width of [360, 500, 700]) {
        await o.ev(`document.body.style.setProperty('--file-line-width', '${width}px'), 1`); await sleep(900); await center();
        for (const system of ['roe', 'pythagorean']) {
          await tune(f, system); await still(o, f); const box = JSON.parse(await o.ev(`(function () { var b = ${AT}.getBoundingClientRect(); return JSON.stringify([b.left, b.top, b.width, b.height]); })()`)), key = `${path.basename(lesson, '.md')}, ${theme === 'obsidian' ? 'dark' : 'light'}, ${width}, ${system}`, file = path.join(OUT, `${when}-${key.replace(/[, ]+/g, '-')}.png`);
          await o.shot(file, { x: Math.ceil(box[0]), y: Math.ceil(box[1]), width: Math.floor(box[2]) - 1, height: Math.floor(box[3]) - 1 }); (pictures[key] ??= {})[when] = { width: box[2], height: box[3], sha: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16), drawn: await f.ev('document.querySelectorAll(".wire-seg").length') };
        }
      }
      f.close();
    }
    if (when === 'now') {
      const links = {}; for (const lesson of LESSONS) {
        const name = path.basename(lesson, '.md'); await show(lesson); await center(); const f = await frame(), tap = async (js) => { const [x, y] = JSON.parse(await f.ev(`(function () { var b = (${js}).getBoundingClientRect(); return JSON.stringify([b.left + b.width / 2, b.top + b.height / 2]); })()`)); for (const type of ['mousePressed', 'mouseReleased']) await f.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(250); };
        const straight = {}; for (const system of ['roe', 'equal', 'pythagorean', 'meantone', 'well']) { await tune(f, system); await sleep(450); straight[system] = await f.ev(`(function () { for (var n = 1; n <= 12; n++) { var x = [].map.call(document.querySelectorAll('.wire-seg[data-fret="' + n + '"]'), function (e) { return Math.round(e.getBoundingClientRect().left * 10); }); if (x.length !== 6) return 'frets missing'; if (Math.max.apply(null, x) - Math.min.apply(null, x) > 2) return false; } return true; })()`); }
        say(`${name}: a straight fret in two tunings, a zigzag in three`, JSON.stringify(straight) === JSON.stringify({ roe: true, equal: true, pythagorean: false, meantone: false, well: false }), straight); await o.shot(path.join(OUT, `${name.replace(/ /g, '-')}.png`)); await tune(f, 'roe');
        await f.ev('window.__hz = [], (function (P, was) { P.createOscillator = function () { var o = was.call(this), start = o.start; o.start = function (t) { window.__hz.push(o.frequency.value); return start.call(o, t); }; return o; }; })(BaseAudioContext.prototype, BaseAudioContext.prototype.createOscillator), 1');
        await tap('document.querySelectorAll(".pt")[1]'); await tap('document.querySelectorAll(".pt")[67]'); const held = await f.ev('document.querySelectorAll(\'.pt[aria-pressed="true"]\').length'), heard = []; for (const b of ['bT', 'bU', 'bD']) { await f.ev('window.__hz.length = 0, 1'); await tap(`document.getElementById('${b}')`); await sleep(500); heard.push(await f.ev('window.__hz.length')); }
        await tap('document.getElementById("bC")'); say(`${name}: a click holds a note, the three Play buttons sound, Clear lets go`, held >= 2 && heard.every((h) => h > 0) && (await f.ev('document.querySelectorAll(\'.pt[aria-pressed="true"]\').length')) === 0, { held, heard }); say(`${name}: the lute alone, with no switch to another instrument`, await f.ev('!document.getElementById("sw") || document.getElementById("sw").getBoundingClientRect().height === 0'), await f.ev('document.title')); f.close();
      }
      for (const file of [...LESSONS, 'widgets/common/instruments widget.md', 'widgets/all widgets.md']) { await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file)}), { active: true, state: { mode: 'preview' } }); })()`); await sleep(1000); links[file] = JSON.parse(await o.ev(`JSON.stringify([].map.call(document.querySelectorAll('${VIEW} a.internal-link'), function (a) { return a.getAttribute('data-href'); }).filter(function (l) { return !app.metadataCache.getFirstLinkpathDest(l.split('#')[0], ${JSON.stringify(file)}); }))`)); }
      say('no link of the two lessons and the two widget notes is broken', Object.values(links).every((l) => !l.length), links); const all = JSON.parse(await o.ev('JSON.stringify(window.__faults)')), host = all.filter((x) => x !== NOTICE); say('no console error in Obsidian or in a frame', !host.length && !faults.length, { host, faults, notices: all.length - host.length }); numbers.version = o.version;
    }
  } catch (e) { await o.shot(path.join(OUT, `stopped-${when}.png`)).catch(() => 0); say(`${when}: no error`, false, String(e.stack ?? e)); console.error(e); } finally { await o.close(); }
}
const keys = Object.keys(pictures), other = keys.filter((k) => { const p = pictures[k]; return !p.before || !p.now || p.before.sha !== p.now.sha || p.before.width !== p.now.width || p.before.height !== p.now.height || p.now.drawn !== 72; });
say('the lute is the same picture in the same frame as before, in both lessons, light and dark, at three widths, in two tunings', keys.length === 24 && !other.length, { pictures: keys.length, other: other.map((k) => [k, pictures[k]]) });
say('the pictures can tell two tunings apart (control)', keys.filter((k) => k.endsWith(', roe')).every((k) => pictures[k].now.sha !== pictures[k.replace(/roe$/, 'pythagorean')].now.sha), keys.length);
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 600));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, pictures }, null, 1)); process.exit(Object.keys(verdict).length >= 10 && Object.values(verdict).every(Boolean) ? 0 : 1);
