#!/usr/bin/env node
// 2026-12-31-1348 - THE LESSON `practicing the circle` IN THE REAL OBSIDIAN (obsidian-real.mjs, scratch copies of music-theory with a build): one exercise is left, hear the distance. Two questions are played with real mouse events; the closer pair is worked out here, from the names of the keys, not read from the page.
// Then the frame is pictured with one fixed question at three line widths, light and dark, in the vault as it was and as it is: the same picture. And every note this step touched, and the chapter's page, opens with no broken link and no console error.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-circle-obsidian-1348.mjs --before <a scratch copy as it was> --vault <a scratch copy as it is> --out <dir>      exit 0 = every verdict true
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULTS = { before: arg('--before'), now: arg('--vault') }, OUT = arg('--out'), PORT = 9417, verdict = countVerdicts({}), numbers = {}, say = (k, ok, n) => { verdict[k] = !!ok; numbers[k] = n; }; fs.mkdirSync(OUT, { recursive: true });
const LESSON = 'circle_of_fifths/practicing the circle.md', IFRAMES = '.workspace-leaf.mod-active .markdown-preview-view iframe.forge-html-embed-iframe', AT = `[].slice.call(document.querySelectorAll('${IFRAMES}')).pop()`          /* the last widget of the lesson, before and now */, SECTORS = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], NOTICE = 'ResizeObserver loop completed with undelivered notifications.', faults = [], pictures = {};
const steps = (pair) => { const [a, b] = pair.map((n) => SECTORS.indexOf(n)); if (a < 0 || b < 0) throw new Error(`no key: ${pair}`); const d = Math.abs(a - b); return Math.min(d, 12 - d); };
/** The hear-the-distance frame on show: a sandboxed frame is a target of its own. */
async function frame() {
  for (let i = 0; i < 60; i++) { await sleep(150); for (const t of (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((x) => x.type === 'iframe')) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') faults.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') faults.push(JSON.stringify(m.params.args.map((a) => a.value ?? a.description))); pending.get(m.id)?.(m); pending.delete(m.id); });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }), ev = async (js) => { const r = await send('Runtime.evaluate', { expression: js, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
    if (await ev('innerWidth > 0 && innerHeight > 0 && document.readyState === "complete" && !!document.getElementById("ansA") && !!document.getElementById("keysA").textContent')) { await send('Runtime.enable'); return { send, ev, close: () => ws.close() }; } ws.close(); } }
  throw new Error('no hear-the-distance frame on show');
}
for (const [when, vault] of Object.entries(VAULTS)) {
  const o = await openObsidian({ vault, dir: path.join(OUT, `settings-${when}`), width: 1300, height: 1300 });
  try {
    await o.ev('app.workspace.leftSplit.collapse(), app.workspace.rightSplit.collapse(), window.__faults = [], (function (was) { console.error = function () { window.__faults.push([].map.call(arguments, String).join(" ")); was.apply(console, arguments); }; })(console.error), window.addEventListener("error", function (e) { window.__faults.push(String(e.message)); }), 1');
    const show = async (file) => { await o.until(`!!app.vault.getAbstractFileByPath(${JSON.stringify(file)})`, file); await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file)}), { active: true, state: { mode: 'preview' } }); })()`); await sleep(1200); };
    await show(LESSON); await o.until(`(function () { var v = document.querySelector('.workspace-leaf.mod-active .markdown-preview-view'); v.scrollTop = v.scrollHeight; return document.querySelectorAll('${IFRAMES}').length === ${when === 'now' ? 1 : 4}; })()`, 'the widgets of the lesson'); const center = () => o.ev(`${AT}.scrollIntoView({ block: 'center' }), 1`); await center(); await sleep(600);
    let f = await frame(); const tap = async (q) => { const [x, y] = JSON.parse(await f.ev(`(function () { var b = document.querySelector(${JSON.stringify(q)}).getBoundingClientRect(); return JSON.stringify([b.left + b.width / 2, b.top + b.height / 2]); })()`)); for (const type of ['mousePressed', 'mouseReleased']) await f.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(250); }, quiet = async () => { for (let i = 0; i < 120 && (await f.ev('document.getElementById("playA").disabled')); i++) await sleep(200); };          // a Play waits until the sound before it has ended
    if (when === 'now') {
      const seen = JSON.parse(await o.ev(`JSON.stringify([document.querySelectorAll('${IFRAMES}').length, document.querySelector('.workspace-leaf.mod-active .markdown-preview-view').textContent])`)), title = await f.ev('document.title'); say('the lesson shows one exercise, hear the distance', seen[0] === 1 && /distance/i.test(title) && !/signature|neighbour/i.test(seen[1]), { frames: seen[0], title });
      await o.shot(path.join(OUT, 'lesson.png'));
      await f.ev('window.__hz = [], (function (P, was) { P.createOscillator = function () { var o = was.call(this), start = o.start; o.start = function (t) { window.__hz.push(o.frequency.value); return start.call(o, t); }; return o; }; })(BaseAudioContext.prototype, BaseAudioContext.prototype.createOscillator), 1');
      for (const [n, first] of [[1, 'wrong'], [2, 'right']]) {
        if (n > 1) await tap('#next'); const pairs = JSON.parse(await f.ev('JSON.stringify(["A", "B"].map(function (x) { return document.getElementById("keys" + x).textContent.trim(); }))')).map((t) => t.split(/\s+and\s+|\s*→\s*|\s*,\s*(?:then\s+)?/).map((s) => s.replace(/ major$/, '').trim())), far = pairs.map(steps), closer = far[0] < far[1] ? 'A' : 'B', other = closer === 'A' ? 'B' : 'A';
        const heard = []; for (const x of ['A', 'B']) { await f.ev('window.__hz.length = 0, 1'); await tap(`#play${x}`); heard.push(await f.ev('window.__hz.length')); await quiet(); }
        say(`question ${n}: both Play buttons sound`, heard.every((h) => h > 0), { pairs, far, heard }); const said = () => f.ev('document.getElementById("result").textContent');
        if (first === 'wrong') { await tap(`#ans${other}`); const s = await said(); say(`question ${n}: the farther pair is not the one, and the page says why`, /^Not that one\. /.test(s), s); }
        await tap(`#ans${closer}`); const s = await said(); say(`question ${n}: the closer pair is right`, /^Right\. /.test(s), s); await o.shot(path.join(OUT, `question-${n}.png`));
      }
    }
    for (const theme of ['moonstone', 'obsidian']) for (const width of [360, 500, 700]) {
      if (width === 360) {          // a change of the theme builds each frame anew: the frame is found again, and given the one fixed question
        f.close(); await o.ev(`app.changeTheme(${JSON.stringify(theme)}), 1`); await sleep(1500); await center(); await sleep(400); f = await frame(); await f.ev('Math.random = function () { return 0.3; }, 1'); await tap('#next'); await f.ev('document.activeElement && document.activeElement.blur(), 1');
      }
      await o.ev(`document.body.style.setProperty('--file-line-width', '${width}px'), 1`); await sleep(1100); await center(); await sleep(400);
      const box = JSON.parse(await o.ev(`(function () { var b = ${AT}.getBoundingClientRect(); return JSON.stringify([b.left, b.top, b.width, b.height]); })()`)), key = `${theme === 'obsidian' ? 'dark' : 'light'} ${width}`, file = path.join(OUT, `${when}-${key.replace(' ', '-')}.png`);
      const [x, y, w, h] = [Math.ceil(box[0]), Math.ceil(box[1]), Math.floor(box[2]) - 1, Math.floor(box[3]) - 1]; await o.shot(file, { x, y, width: w, height: h }); (pictures[key] ??= {})[when] = { width: box[2], height: box[3], sha: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16), content: await f.ev('document.body.scrollHeight') };
    }
    f.close();
    if (when === 'now') {
      const broken = {}; for (const file of [LESSON, 'circle_of_fifths/Circle of fifths.md', 'widgets/all widgets.md', 'widgets/mt only/hear the distance widget.md']) { await show(file); broken[file] = JSON.parse(await o.ev(`JSON.stringify([].map.call(document.querySelectorAll('.workspace-leaf.mod-active .markdown-preview-view a.internal-link'), function (a) { return a.getAttribute('data-href'); }).filter(function (l) { return !app.metadataCache.getFirstLinkpathDest(l.split('#')[0], ${JSON.stringify(file)}); }))`)); broken[`${file}: links`] = await o.ev(`document.querySelectorAll('.workspace-leaf.mod-active .markdown-preview-view a.internal-link').length`); }
      say('every link of the four notes leads to a note', Object.entries(broken).every(([k, v]) => (k.endsWith(': links') ? v > 0 : !v.length)), broken);
      const all = JSON.parse(await o.ev('JSON.stringify(window.__faults)')), host = all.filter((x) => x !== NOTICE); say('no console error in Obsidian or in a frame', !host.length && !faults.length, { host, faults, notices: all.length - host.length }); numbers.version = o.version;
    }
  } catch (e) { await o.shot(path.join(OUT, `stopped-${when}.png`)).catch(() => 0); say(`${when}: no error`, false, `${e.stack ?? e} ${await o.ev(`JSON.stringify({ frames: [].map.call(document.querySelectorAll('iframe'), function (x) { return x.className + ' ' + x.closest('.workspace-leaf').className; }), leaf: (document.querySelector('.workspace-leaf.mod-active') || {}).className, file: (app.workspace.getActiveFile() || {}).path })`).catch(() => '')}`); console.error(e); } finally { await o.close(); }
}
for (const [key, p] of Object.entries(pictures)) say(`${key}: the exercise is the same picture as before, and fits its frame`, p.before && p.now && p.before.sha === p.now.sha && p.now.width === p.before.width && p.now.width >= 360 && p.now.width <= +key.split(' ')[1] && p.now.content > 200 && p.now.content <= p.now.height, p);
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 420));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, pictures }, null, 1)); process.exit(Object.keys(verdict).length >= 14 && Object.values(verdict).every(Boolean) ? 0 : 1);
