#!/usr/bin/env node
// 2026-12-31-1346 (stage f10) - THE SETTINGS PANEL IN THE REAL OBSIDIAN (obsidian-real.mjs, a scratch copy of music-theory with the build): the example with `dev` in three widget notes; open the fold and the panel, change settings with the mouse and the keyboard, copy the line, put it in a note of its own: the same widget.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-dev-panel-obsidian-1346.mjs --vault <a scratch copy with the build> --out <dir>      exit 0 = every verdict true
//   The page's `copy` event is caught, so the text goes into a variable and not over what the person has on the clipboard; the real copy and paste is in measure-dev-panel-1346.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), PORT = 9417, verdict = countVerdicts({}), numbers = {}, MINE = 'dev_panel_1346.md', say = (k, ok, n) => { verdict[k] = !!ok; numbers[k] = n; }; fs.mkdirSync(OUT, { recursive: true });
/** The frame on show for which `is` holds: a sandboxed frame is a target of its own. */
async function frame(is) {
  for (let i = 0; i < 60; i++) { await sleep(150); for (const t of (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((x) => x.type === 'iframe')) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); }); ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }), ev = async (js) => { const r = await send('Runtime.evaluate', { expression: js, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
    if (await ev(`innerWidth > 0 && innerHeight > 0 && document.readyState === "complete" && (${is})`)) return { send, ev, close: () => ws.close() }; ws.close(); } }
  throw new Error(`no frame on show: ${is}`);
}
const CASES = [
  { note: 'widgets/common/locked score widget.md', page: 'scale show', is: 'scales/resources/html/score_show.html', type: ['key', 'G'], pick: ['scale', 'natural_minor'], tick: null },
  { note: 'widgets/mt only/triad widget.md', is: 'triads/resources/html/triad_page.html', type: ['key', 'E'], pick: ['tab', 'key'], tick: 'locked' },
  { note: 'widgets/common/instruments widget.md', is: 'music_instruments/resources/html/instruments.html', type: ['hold', 'C4,E4,G4'], pick: ['instrument', 'piano'], tick: null },
];
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), width: 1300, height: 1300 });
const WIDGET = `(function () { var b = document.body.cloneNode(true), p = b.querySelector('#dev-panel'); if (p) p.remove(); [].forEach.call(b.querySelectorAll('script, style'), function (e) { e.remove(); }); return b.innerHTML.replace(/\\s+/g, ' ').trim() + [].map.call(document.querySelectorAll('select, input, button'), function (e) { return e.closest('#dev-panel') ? '' : e.id + '=' + (e.value || '') + (e.disabled ? 'x' : ''); }).join(' ').trim(); })()`;
try {
  await o.ev('app.workspace.leftSplit.collapse(), app.workspace.rightSplit.collapse(), 1');
  const show = async (file) => { await o.until(`!!app.vault.getAbstractFileByPath(${JSON.stringify(file)})`, file); await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file)}), { active: true, state: { mode: 'preview' } }); })()`); await sleep(900); };
  for (const [k, c] of CASES.entries()) {
    const name = path.basename(c.note, '.md'); await show(c.note);
    await o.ev(`(function () { var all = document.querySelectorAll('.workspace-leaf.mod-active .callout-title'), t = [].filter.call(all, function (e) { return /With its Settings panel/.test(e.textContent); })[0]; t.scrollIntoView({ block: 'start' }); t.click(); })()`); await sleep(900);
    let f = await frame(`!!document.getElementById('dev-panel')`); const at = async (q) => JSON.parse(await f.ev(`(function () { var e = document.querySelector(${JSON.stringify(q)}); e.scrollIntoView({ block: 'nearest' }); var b = e.getBoundingClientRect(); return JSON.stringify([b.left + Math.min(b.width / 2, 40), b.top + b.height / 2]); })()`));
    const tap = async (q) => { const [x, y] = await at(q); for (const type of ['mousePressed', 'mouseReleased']) await f.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(250); };
    const shut = await f.ev('JSON.stringify([document.getElementById("dev-panel").open, innerHeight, document.getElementById("dev-panel").getBoundingClientRect().height])'), first = await f.ev(WIDGET), line0 = await f.ev('document.querySelector("#dev-panel code").textContent'); say(`${name}: it opens folded, on the line of the note`, JSON.parse(shut)[0] === false && line0.startsWith(c.is), { shut, line0 });
    await tap('#dev-panel summary'); await sleep(500); const open = JSON.parse(await f.ev('JSON.stringify([document.getElementById("dev-panel").open, innerHeight, Math.ceil(document.getElementById("dev-panel").getBoundingClientRect().bottom)])')); say(`${name}: a press opens it, and the frame grows so that all of it shows`, open[0] === true && open[1] > JSON.parse(shut)[1] && open[2] <= open[1] + 1, open);
    await o.shot(path.join(OUT, `${k + 1}-open.png`));
    const again = async (what) => { for (let i = 0; i < 80; i++) { await sleep(100); try { if ((await f.ev('window.__old ? 0 : document.readyState === "complete" && document.getElementById("dev-panel") ? 1 : 0')) === 1) { await sleep(400); return; } } catch { /* between two pages */ } } throw new Error(`the page did not start anew after ${what}`); };
    const state = async () => JSON.parse(await f.ev('JSON.stringify({ line: document.querySelector("#dev-panel code").textContent, open: document.getElementById("dev-panel").open, at: document.activeElement.getAttribute("data-setting") })'));
    // a field: press it, choose all, write, Enter
    await f.ev('window.__old = 1'); await tap(`[data-setting="${c.type[0]}"]`); await f.ev('document.activeElement.select()'); await f.send('Input.insertText', { text: c.type[1] }); for (const type of ['rawKeyDown', 'char', 'keyUp']) await f.send('Input.dispatchKeyEvent', { type, key: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'char' ? { text: '\r' } : {}) }); await again(c.type[0]);
    let s = await state(); const typed = await f.ev(WIDGET); say(`${name}: ${c.type.join('=')} written: another widget in place, the panel open at that field, the line has it`, typed !== first && s.open && s.at === c.type[0] && s.line.split(/[#&]/).includes(`${c.type[0]}=${c.type[1]}`), s);
    await f.ev(`window.__old = 1, (function () { var e = document.querySelector('[data-setting="${c.pick[0]}"]'); e.value = '${c.pick[1]}'; e.dispatchEvent(new Event('change')); })()`); await again(c.pick[0]);
    s = await state(); const picked = await f.ev(WIDGET); say(`${name}: ${c.pick.join('=')} chosen: another widget, both settings in the line`, picked !== typed && s.open && s.line.includes(`${c.pick[0]}=${c.pick[1]}`) && s.line.includes(`${c.type[0]}=${c.type[1]}`), s);
    if (c.tick) { await f.ev('window.__old = 1'); await tap(`[data-setting="${c.tick}"]`); await again(c.tick); s = await state(); say(`${name}: ${c.tick} ticked with the mouse: in the line`, s.open && s.line.split(/[#&]/).includes(c.tick) && (await f.ev(WIDGET)) !== picked, s); }
    await f.ev('document.addEventListener("copy", function (e) { window.name = String(document.activeElement.value || getSelection()); e.preventDefault(); })'); await tap('#dev-panel button'); let copied = await f.ev('window.name'); const word = await f.ev('document.querySelector("#dev-panel button").textContent'); say(`${name}: Copy the line: the button says so, the text is the line`, copied === s.line && word === 'Copied', { copied, word });
    if (k === 0) {          // write in a field, then press Copy at once, without Enter: the press ends the writing
      await tap('[data-setting="tempo"]'); await f.ev('document.activeElement.select(), window.__old = 1'); await f.send('Input.insertText', { text: '72' }); await f.ev('window.name = ""'); await tap('#dev-panel button'); const got = await f.ev('window.name'); await again('tempo and Copy'); s = await state();
      say(`${name}: a field written and Copy pressed at once: the copied line has it, and so has the widget's own line`, got === s.line && s.line.includes('tempo=72'), { got, line: s.line }); copied = s.line;
    }
    await o.shot(path.join(OUT, `${k + 1}-changed.png`)); const want = await f.ev(WIDGET); f.close();
    const mine = MINE.replace('.md', `_${k + 1}.md`); fs.writeFileSync(path.join(VAULT, mine), `Text.\n\n\`\`\`html-embed\n${copied}\n600\n\`\`\`\n`); await show(mine); f = await frame(`location.hash.length > 1 && !document.getElementById('dev-panel')`); await sleep(500); const got = await f.ev(WIDGET), hash = await f.ev('location.hash'); await o.shot(path.join(OUT, `${k + 1}-pasted.png`));
    say(`${name}: the copied line in a note of its own: the same widget, no panel`, got === want && `${c.is}${hash}` === copied, { same: got === want, hash, ...(got === want ? {} : (() => { let i = 0; while (got[i] === want[i]) i++; return { pasted: got.slice(i - 60, i + 90), panel: want.slice(i - 60, i + 90) }; })()) }); f.close();
  }
} catch (e) { say('no error', false, String(e.stack ?? e)); console.error(e); } finally { await o.close(); for (const n of fs.readdirSync(VAULT)) if (/^dev_panel_1346_\d\.md$/.test(n)) fs.rmSync(path.join(VAULT, n)); }
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 520));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, numbers }, null, 1)); process.exit(Object.keys(verdict).length >= CASES.length * 6 && Object.values(verdict).every(Boolean) ? 0 : 1);
