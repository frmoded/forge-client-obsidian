#!/usr/bin/env node
// 2026-12-31-1357 - THE PAGE THAT BUILDS A SCALE, ONE PAGE FOR TWO, IN THE REAL OBSIDIAN (obsidian-real.mjs, a scratch copy of music-theory with the build): the five lessons that show it, and its widget note.
// In every frame: its own rows, its whole height in the frame, one scale built with real presses on the keys (a wrong one among them), Play lights a key and starts notes, the slot keeps the scale; in the note a pick of the menu crosses from one family to the other; then no console error anywhere.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-scale-build-obsidian-1357.mjs --vault <a scratch copy with the build> --out <dir>      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), PORT = 9422, verdict = countVerdicts({}), numbers = {}, say = (k, ok, n) => { verdict[k] = !!ok; numbers[k] = n; }; fs.mkdirSync(OUT, { recursive: true });
const faults = [], MAJOR = [62, 64, 65, 67, 69, 71], MINOR = [62, 63, 65, 67, 68, 70], SHOWN = [['scales/what a scale is (the major scale).md', 'scale=major', 594, null, MAJOR], ['scales/natural minor scale.md', 'scale=natural_minor', 594, null, MINOR], ['scales/modes and minor scales.md', 'scales=modes_and_minor', 759, 'dorian', [62, 63, 65, 67, 69, 70]], ['scales/other scales.md', 'scales=other', 759, 'major_pentatonic', [62, 64, 67, 69]], ['scales/building scales.md', 'scales=all', 688, 'major', MAJOR], ['widgets/mt only/build a scale widget.md', 'scales=modes_and_minor&menu', 742, 'dorian', [62, 63, 65, 67, 69, 70]]];          // the note, the line, the height in the note, the scale to choose, its keys from C without the two ends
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
  for (const [note, line, height, id, keys] of SHOWN) {
    await show(note); const name = path.basename(note, '.md'); await find(`#${line}`, name);
    const f = await frame(`location.hash === ${JSON.stringify(`#${line}`)}`), press = async (type, x, y) => { await f.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); };
    const tap = async (q, low = 0.5) => { const [x, y] = JSON.parse(await f.ev(`(function () { var b = document.querySelector(${JSON.stringify(q)}).getBoundingClientRect(); return JSON.stringify([b.left + b.width / 2, b.top + b.height * ${low}]); })()`)); await press('mousePressed', x, y); await press('mouseReleased', x, y); await sleep(80); }, key = (m) => tap(`.key[data-midi="${m}"]`, 0.85);
    const choose = (q, v) => f.ev(`(function (e) { e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('change', { bubbles: true })); return e.value; })(document.querySelector(${JSON.stringify(q)}))`);
    const state = async () => JSON.parse(await f.ev(`JSON.stringify({ prompt: document.getElementById('prompt').textContent, hint: document.getElementById('hint').textContent, done: document.getElementById('completed').textContent, slots: document.querySelectorAll('.slot.done').length, heads: document.querySelectorAll('#staff .head').length, sounding: document.querySelectorAll('.key.sounding').length, notes: window.__n, levels: document.querySelectorAll('#levels button').length, tonic: !!document.getElementById('tonic'), menu: !!document.getElementById('use'), left: document.querySelectorAll('template').length })`));
    await f.ev(`window.__n = 0, (function (P, was) { P.createOscillator = function () { window.__n++; return was.call(this); }; })(BaseAudioContext.prototype, BaseAudioContext.prototype.createOscillator), 1`);
    let box; for (let i = 0; i < 30; i++) { box = JSON.parse(await f.ev('JSON.stringify([innerHeight, Math.ceil(document.body.getBoundingClientRect().height), document.documentElement.scrollWidth - document.documentElement.clientWidth])')); if (box[0] - box[1] <= 8) break; await sleep(100); }
    const first = await state(), counted = !!id; say(`${name}: its rows, all of it in its frame`, first.tonic === counted && first.levels === (counted ? 3 : 0) && first.menu === /menu/.test(line) && !first.left && box[1] > 100 && box[1] <= box[0] && box[2] <= 0, { first, box, height });
    const build = async (what, list, chosen) => {
      if (chosen) { await choose('#scale', chosen); await choose('#tonic', '0'); } else await tap('.slot'); const from = await state(); await key(61); const wrong = await state(); for (const m of list) await key(m); const built = await state();
      say(`${what}: a wrong key, then the scale built on the keys`, /build/.test(from.prompt) && (chosen ? /2 wrong taps left/.test(wrong.hint) : wrong.hint === 'Not in the scale.') && /^Exercise done: you built C /.test(built.prompt) && built.heads >= list.length + 2 && built.slots === 1, { from, wrong, built });
      await sleep(300); await tap('#play'); await sleep(200); const on = await state(); say(`${what}: Play lights a key and sounds`, on.sounding === 1 && on.notes > built.notes, on);
    };
    await build(name, keys, id); await o.shot(path.join(OUT, `${name.replace(/ /g, '-')}.png`));
    if (/menu/.test(line)) { await choose('#use', 'scale=natural_minor'); await sleep(200); const now = await state(); say(`${name}: a pick of the menu is the page with one scale`, !now.tonic && now.levels === 0 && now.menu && now.slots === 0 && now.prompt === 'Pick a tonic (home note).', now); await build(`${name}, natural minor from the menu`, MINOR, null); }
    f.close();
  }
  const all = JSON.parse(await o.ev('JSON.stringify(window.__faults)')), NOTICE = 'ResizeObserver loop completed with undelivered notifications.', host = all.filter((x) => x !== NOTICE);          // the browser's own notice when a frame gets its height (1347)
  say('no console error in Obsidian or in a frame', !host.length && !faults.length, { host, faults, notices: all.length - host.length });
} catch (e) { say('no error', false, String(e.stack ?? e)); console.error(e); } finally { await o.close(); }
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 520));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, numbers }, null, 1)); process.exit(Object.keys(verdict).length >= 22 && Object.values(verdict).every(Boolean) ? 0 : 1);
