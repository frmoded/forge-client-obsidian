#!/usr/bin/env node
// 2026-12-31-1347 - THE THREE EAR EXERCISES IN THE REAL OBSIDIAN (obsidian-real.mjs, a scratch copy of music-theory with the build): the lesson `hearing intervals`, each exercise through two questions with real mouse events: one with a wrong key and then the right ones, one with wrong keys until the attempts are gone.
// The notes of a question are read from the oscillators the page starts, not from the page's own state. Then the same line in the widget note, opened from its box.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-ear-obsidian-1347.mjs --vault <a scratch copy with the build> --out <dir>      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), PORT = 9417, verdict = countVerdicts({}), numbers = {}, say = (k, ok, n) => { verdict[k] = !!ok; numbers[k] = n; }; fs.mkdirSync(OUT, { recursive: true });
const EXERCISES = [['ear_sequence', 1, 3, 261], ['ear_together', 1, 3, 261], ['ear_triads', 2, 4, 248]], faults = [];          // the setting, the notes to find, the attempts in medium, the height in the note
/** The frame on show for which `is` holds: a sandboxed frame is a target of its own. */
async function frame(is) {
  for (let i = 0; i < 60; i++) { await sleep(150); for (const t of (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((x) => x.type === 'iframe')) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') faults.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') faults.push(JSON.stringify(m.params.args.map((a) => a.value ?? a.description))); pending.get(m.id)?.(m); pending.delete(m.id); });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }), ev = async (js) => { const r = await send('Runtime.evaluate', { expression: js, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
    if (await ev(`innerWidth > 0 && innerHeight > 0 && document.readyState === "complete" && (${is})`)) { await send('Runtime.enable'); return { send, ev, close: () => ws.close() }; } ws.close(); } }
  throw new Error(`no frame on show: ${is}`);
}
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), width: 1300, height: 1300 });
try {
  await o.ev('app.workspace.leftSplit.collapse(), app.workspace.rightSplit.collapse(), window.__faults = [], (function (was) { console.error = function () { window.__faults.push([].map.call(arguments, String).join(" ")); was.apply(console, arguments); }; })(console.error), window.addEventListener("error", function (e) { window.__faults.push(String(e.message)); }), 1');
  const show = async (file) => { await o.until(`!!app.vault.getAbstractFileByPath(${JSON.stringify(file)})`, file); await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file)}), { active: true, state: { mode: 'preview' } }); })()`); await sleep(1200); };
  const play = async (where, [name, finds, attempts, height], shot) => {
    const at = `.workspace-leaf.mod-active iframe[src$="#exercise=${name}"]`; await o.until(`!!document.querySelector(${JSON.stringify(at)})`, name); await o.ev(`document.querySelector(${JSON.stringify(at)}).scrollIntoView({ block: 'center' }), 1`); await sleep(500);
    const f = await frame(`location.hash === "#exercise=${name}"`), key = (m) => `.key[data-midi="${m}"]`;
    const tap = async (q) => { const [x, y] = JSON.parse(await f.ev(`(function () { var b = document.querySelector(${JSON.stringify(q)}).getBoundingClientRect(); return JSON.stringify([b.left + 4, b.bottom - 6]); })()`)); for (const type of ['mousePressed', 'mouseReleased']) await f.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(200); };
    const state = async () => JSON.parse(await f.ev(`JSON.stringify({ lit: [].map.call(document.querySelectorAll('.key.first'), function (k) { return +k.dataset.midi; }), right: document.querySelectorAll('.key.right').length, wrong: document.querySelectorAll('.key.wrong').length, hint: document.getElementById('hint').textContent, says: document.getElementById('sr').textContent, count: document.getElementById('counter').textContent })`));
    await f.ev(`window.__hz = [], (function (P, was) { P.createOscillator = function () { var o = was.call(this), start = o.start; o.start = function (t) { window.__hz.push(o.frequency.value); return start.call(o, t); }; return o; }; })(BaseAudioContext.prototype, BaseAudioContext.prototype.createOscillator), 1`);
    const notes = async () => JSON.parse(await f.ev('JSON.stringify(window.__hz.splice(0))')).filter((_, i) => i % 20 === 0).map((hz) => Math.round(69 + 12 * Math.log2(hz / 440)));
    let box; for (let i = 0; i < 30; i++) { box = JSON.parse(await f.ev('JSON.stringify([innerHeight, Math.ceil(document.body.getBoundingClientRect().height), document.querySelectorAll("#sw, #tuning").length])')); if (box[0] - box[1] <= 8) break; await sleep(100); }          // the plugin gives the frame the height of the page; the note's number is the room until then
    say(`${where}, ${name}: the exercise alone, all of it in its frame`, box[2] === 0 && box[1] > 100 && box[1] <= box[0] && box[0] - box[1] <= 8 && box[0] <= height, box);
    const ask = async () => { await notes(); await tap('#next'); const all = await notes(), s = await state(); return { all, s, others: [50, 52, 53, 55, 57, 59, 60, 62, 64, 65].filter((m) => !all.includes(m)) }; };
    let q = await ask(); say(`${where}, ${name}: Play sounds ${finds + 1} notes and lights the first alone`, q.all.length === finds + 1 && q.s.lit.length === 1 && q.s.lit[0] === q.all[0] && q.s.hint === `${attempts} attempts left`, q);
    await tap(key(q.others[0])); let s = await state(), heard = await notes(); say(`${where}, ${name}: a wrong key: red, its own note, one attempt less, no answer`, s.wrong === 1 && s.right === 0 && heard.length === 1 && heard[0] === q.others[0] && s.hint === `${attempts - 1} attempt${attempts === 2 ? '' : 's'} left`, { s, heard });
    for (const m of q.all.slice(1)) await tap(key(m)); s = await state(); await o.shot(path.join(OUT, `${shot}-${name}-right.png`)); say(`${where}, ${name}: the right keys: green, a point`, s.right === finds && s.says === 'Correct. Press Play.' && s.count === 'Medium: score 1 of 1 asked', s);
    q = await ask(); for (const m of q.others.slice(0, attempts)) await tap(key(m)); s = await state(); await o.shot(path.join(OUT, `${shot}-${name}-out.png`)); say(`${where}, ${name}: wrong keys until the end: the answer is shown, no point`, s.wrong === attempts && s.right === finds && /^Out of attempts/.test(s.says) && s.count === 'Medium: score 1 of 2 asked', s);
    f.close();
  };
  await show('intervals/hearing intervals.md'); for (const e of EXERCISES) await play('lesson', e, 'lesson');
  await show('widgets/common/instruments widget.md'); await o.ev(`(function () { [].forEach.call(document.querySelectorAll('.workspace-leaf.mod-active .callout-title'), function (t) { if (/Ear exercise: triads/.test(t.textContent)) { t.scrollIntoView({ block: 'start' }); t.click(); } }); })(), 1`); await sleep(900); await play('widget note', EXERCISES[2], 'note');
  const all = JSON.parse(await o.ev('JSON.stringify(window.__faults)')), NOTICE = 'ResizeObserver loop completed with undelivered notifications.', host = all.filter((x) => x !== NOTICE);          // the browser's own notice when a box with a frame opens; the build before 1347 gives it too (17 of 30 openings, 23 of 30 with 1347)
  say('no console error in Obsidian or in a frame', !host.length && !faults.length, { host, faults, notices: all.length - host.length });
} catch (e) { say('no error', false, String(e.stack ?? e)); console.error(e); } finally { await o.close(); }
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 520));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, numbers }, null, 1)); process.exit(Object.keys(verdict).length >= 21 && Object.values(verdict).every(Boolean) ? 0 : 1);
