#!/usr/bin/env node
// 2026-12-31-1356 - THE PROGRESSION WHEEL, ONE PAGE WITH A MODE, IN THE REAL OBSIDIAN (obsidian-real.mjs, a scratch copy of music-theory with the build): each lesson that shows it, and its widget note.
// In every frame: the right mode, its whole height in the frame, a real press on Play lights the first chord and starts notes, a real drag of a mark changes the progression, Stop; then no console error anywhere.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-progression-obsidian-1356.mjs --vault <a scratch copy with the build> --out <dir>      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), PORT = 9421, verdict = countVerdicts({}), numbers = {}, say = (k, ok, n) => { verdict[k] = !!ok; numbers[k] = n; }; fs.mkdirSync(OUT, { recursive: true });
const faults = [], SHOWN = [['chord_progressions/how a progression ends.md', 'cadences', 642], ['chord_progressions/what a progression is.md', 'free', 508], ['chord_progressions/what a progression is.md', 'play_and_reorder', 553], ['chord_progressions/the three jobs of a chord.md', 'jobs', 848], ['chord_progressions/walking the circle of fifths.md', 'on_the_wheel', 828], ['triads/hearing triads.md', 'on_the_wheel', 828], ['widgets/mt only/progression wheel widget.md', 'cadences', 642]];          // the note, the mode, the height in the note
/** The frame on show for which `is` holds: a sandboxed frame is a target of its own. */
async function frame(is) {
  for (let i = 0; i < 60; i++) { await sleep(150); for (const t of (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((x) => x.type === 'iframe')) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') faults.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') faults.push(JSON.stringify(m.params.args.map((a) => a.value ?? a.description))); pending.get(m.id)?.(m); pending.delete(m.id); });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }), ev = async (js) => { const r = await send('Runtime.evaluate', { expression: js, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
    if (await ev(`innerWidth > 0 && innerHeight > 0 && document.readyState === "complete" && (${is})`)) { await send('Runtime.enable'); return { send, ev, close: () => ws.close() }; } ws.close(); } }
  throw new Error(`no frame on show: ${is}`);
}
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), port: PORT, width: 1300, height: 1300 });
try {
  await o.ev('app.workspace.leftSplit.collapse(), app.workspace.rightSplit.collapse(), window.__faults = [], (function (was) { console.error = function () { window.__faults.push([].map.call(arguments, String).join(" ")); was.apply(console, arguments); }; })(console.error), window.addEventListener("error", function (e) { window.__faults.push(String(e.message)); }), 1');
  const show = async (file) => { await o.until(`!!app.vault.getAbstractFileByPath(${JSON.stringify(file)})`, file); await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file)}), { active: true, state: { mode: 'preview' } }); })()`); await sleep(1200); };
  /** The widget of the note with these settings: a frame's address is a blob's, only what stands after `#` is the line's. A long note draws its parts as they come on show, so it is scrolled through. */
  const find = async (hash, name) => { const at = `.workspace-leaf.mod-active iframe[src$="${hash}"]`; for (let i = 0; i < 80; i++) { if (await o.ev(`!!document.querySelector(${JSON.stringify(at)})`)) { await o.ev(`document.querySelector(${JSON.stringify(at)}).scrollIntoView({ block: 'center' }), 1`); await sleep(700); return; } await o.ev(`(function (v) { if (v) v.scrollTop = v.scrollTop + v.clientHeight >= v.scrollHeight - 2 ? 0 : v.scrollTop + v.clientHeight * 0.7; return 1; })(document.querySelector('.workspace-leaf.mod-active .markdown-preview-view'))`); await sleep(300); } throw new Error(`no widget ${hash} in ${name}`); };
  const HAS = { on_the_wheel: '#own, #moves', jobs: '#legend', play_and_reorder: '#random', cadences: '#verdict', free: '#own, #random' };
  for (const [note, mode, height] of SHOWN) {
    await show(note); const name = `${path.basename(note, '.md')}, ${mode}`; await find(`#mode=${mode}`, name);
    const f = await frame(`location.hash === "#mode=${mode}"`), press = async (type, x, y) => { await f.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); };
    const middle = async (q) => JSON.parse(await f.ev(`(function () { var b = document.querySelector(${JSON.stringify(q)}).getBoundingClientRect(); return JSON.stringify([b.left + b.width / 2, b.top + b.height / 2]); })()`)), tap = async (q) => { const [x, y] = await middle(q); await press('mousePressed', x, y); await press('mouseReleased', x, y); await sleep(150); };
    const state = async () => JSON.parse(await f.ev(`JSON.stringify({ marks: document.querySelectorAll('#marks .mark').length, lit: document.querySelectorAll('#marks .mark.now').length, chords: document.getElementById('chords').textContent, notes: window.__n, mode: document.documentElement.getAttribute('data-mode'), rows: ${JSON.stringify(HAS[mode])}.split(', ').every(function (q) { return document.querySelector(q); }), left: document.querySelectorAll('template').length })`));
    await f.ev(`window.__n = 0, (function (P, was) { P.createOscillator = function () { window.__n++; return was.call(this); }; })(BaseAudioContext.prototype, BaseAudioContext.prototype.createOscillator), 1`);
    let box; for (let i = 0; i < 30; i++) { box = JSON.parse(await f.ev('JSON.stringify([innerHeight, Math.ceil(document.body.getBoundingClientRect().height), document.documentElement.scrollWidth - document.documentElement.clientWidth])')); if (box[0] - box[1] <= 8) break; await sleep(100); }
    const first = await state(); say(`${name}: its rows, its marks, all of it in its frame`, first.mode === mode && first.rows && !first.left && first.marks >= 3 && box[1] > 100 && box[1] <= box[0] && box[2] <= 0, { first, box, height });
    await tap('#play'); const on = await state(); await o.shot(path.join(OUT, `${path.basename(note, '.md').replace(/ /g, '-')}-${mode}.png`)); say(`${name}: Play lights the first chord and sounds`, on.lit === 1 && on.notes > 0, on); await tap('#stop'); const off = await state(); say(`${name}: Stop`, off.lit === 0, off);
    const [x, y] = await middle('#marks .mark[data-step="2"]'); await press('mousePressed', x, y); const to = JSON.parse(await f.ev(`(function () { var w = document.getElementById('wheel').getBoundingClientRect(), r = w.width * 136 / 348; for (var t = 0; t < 360; t += 30) { var x = w.left + w.width / 2 + r * Math.sin(t * Math.PI / 180), y = w.top + w.height / 2 - r * Math.cos(t * Math.PI / 180); if (t === 0 && Math.hypot(x - ${x}, y - ${y}) > 40) return JSON.stringify([x, y]); if (t === 30) return JSON.stringify([x, y]); } })()`));
    await press('mouseMoved', ...to); await press('mouseReleased', ...to); await sleep(150); const moved = await state(); say(`${name}: a mark dragged to another seat changes the chords`, moved.chords !== first.chords && moved.marks === first.marks, { before: first.chords, after: moved.chords }); f.close();
  }
  const all = JSON.parse(await o.ev('JSON.stringify(window.__faults)')), NOTICE = 'ResizeObserver loop completed with undelivered notifications.', host = all.filter((x) => x !== NOTICE);          // the browser's own notice when a frame gets its height (1347)
  say('no console error in Obsidian or in a frame', !host.length && !faults.length, { host, faults, notices: all.length - host.length });
} catch (e) { say('no error', false, String(e.stack ?? e)); console.error(e); } finally { await o.close(); }
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 520));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, numbers }, null, 1)); process.exit(Object.keys(verdict).length >= 29 && Object.values(verdict).every(Boolean) ? 0 : 1);
