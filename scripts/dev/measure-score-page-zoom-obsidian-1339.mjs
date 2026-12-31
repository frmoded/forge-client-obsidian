#!/usr/bin/env node
// 2026-12-30-1339 (CCQA card 11, F1) - PAGE VIEW AND ZOOM IN THE REAL OBSIDIAN (obsidian-real.mjs, a scratch vault with the build): the score widget in a note, panes of 700 and 1156 px, eight written bars, "page view, then zoom" in and back out and "zoom, then page view", with real clicks and keys. The frame, the box, its inner width, how far it is scrolled.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-score-page-zoom-obsidian-1339.mjs --vault <a scratch vault with the build> --out <dir>      exit 0 = every verdict true (the build of before: false)
//   1341: --free 280,316,700 measures free view in these panes instead: zoom in and back out, with nothing chosen and while a note is written.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), PORT = 9417, verdict = countVerdicts({}), FREE = process.argv.includes('--free') ? process.argv[process.argv.indexOf('--free') + 1].split(',').map(Number) : null, rows = [], NOTE = 'page_zoom_1339.md'; fs.mkdirSync(OUT, { recursive: true });
/** The one score editor on show: a sandboxed frame is a target of its own. */
async function frame() {
  for (let i = 0; i < 60; i++) { await sleep(150); for (const t of (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((x) => x.type === 'iframe')) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); }); ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }), ev = async (js) => { const r = await send('Runtime.evaluate', { expression: js, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
    if (await ev('innerWidth > 0 && innerHeight > 0 && document.readyState === "complete" && !!document.querySelector("#sheet") && !!document.querySelector("[data-zoom]")')) return { send, ev, close: () => ws.close() }; ws.close(); } }
  throw new Error('no score editor on show');
}
const LOOK = `JSON.stringify((function () { var s = document.getElementById('sheet'), b = s.getBoundingClientRect(); return { frame: innerWidth, box: Math.round(b.width), inner: s.scrollWidth, left: Math.round(s.scrollLeft), clef: Math.round(Math.max(0, b.left - document.querySelector('#staff .clef').getBoundingClientRect().left)), cursor: (function () { var c = document.getElementById('cursor'), r = c && c.getBoundingClientRect(); return c ? r.left >= b.left && r.right <= b.right : null; })(), zoom: parseInt(document.getElementById('zoom').textContent, 10) }; })())`;
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), width: 1200, height: 1100 }), IN = [100, 125, 150, 200, 400];
try {
  await o.ev('app.workspace.leftSplit.collapse(), app.workspace.rightSplit.collapse(), 1');
  for (const pane of FREE ?? [700, 1156]) {
    let win = pane + 60; for (let i = 0; i < 4; i++) { await o.send('Emulation.setDeviceMetricsOverride', { width: win, height: 1100, deviceScaleFactor: 1, mobile: false }); await sleep(350); const got = await o.ev(`Math.round(document.querySelector('.workspace-split.mod-root').getBoundingClientRect().width)`); if (got === pane) break; win += pane - got; }
    let f = null, k = 0;
    const settle = async () => { let last = '', same = 0; for (let i = 0; i < 60 && same < 4; i++) { await sleep(40); const now = await f.ev('innerWidth + "," + innerHeight + "," + document.getElementById("sheet").scrollLeft'); same = now === last ? same + 1 : 0; last = now; } };
    const tap = async (q) => { const c = JSON.parse(await f.ev(`(function () { var b = document.querySelector('${q}').getBoundingClientRect(); return JSON.stringify({ x: b.left + b.width / 2, y: b.top + b.height / 2 }); })()`)); for (const type of ['mousePressed', 'mouseReleased']) await f.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 }); await settle(); };
    const press = async (key) => { const vk = key === 'Escape' ? 27 : key.toUpperCase().charCodeAt(0), text = key.length === 1 ? { text: key } : {}; await f.send('Input.dispatchKeyEvent', { type: text.text ? 'keyDown' : 'rawKeyDown', key, windowsVirtualKeyCode: vk, ...text }); await f.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: vk }); };
    const look = async () => JSON.parse(await f.ev(LOOK)), to = async (z) => { for (let i = 0; i < 12; i++) { const now = (await look()).zoom; if (now === z) return; await tap(`[data-zoom="${now < z ? 1 : -1}"]`); } throw new Error(`no zoom ${z}`); };
    const fresh = async (writing) => { f?.close(); const name = NOTE.replace('.md', `_${pane}_${++k}.md`); fs.writeFileSync(path.join(VAULT, name), 'Text.\n\n```html-embed\nscales/resources/html/score_edit.html\n694\n```\n'); await o.until(`!!app.vault.getAbstractFileByPath('${name}')`, 'the note');
      await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath('${name}'), { active: true, state: { mode: 'preview' } }); })()`); await sleep(700); f = await frame(); await settle(); await tap('#sheet'); await press('n'); await press('5'); for (const c of 'cdefgfed'.repeat(4)) await press(c); if (!writing) { await press('Escape'); await press('Escape'); } await settle(); };
    const row = async (order, z) => rows.push({ pane, order, z, ...(await look()) });
    if (FREE) { for (const writing of [false, true]) { const state = writing ? 'free view, writing' : 'free view, nothing chosen'; await fresh(writing); for (const z of IN) { await to(z); await row(`${state}, in`, z); if (z === 150) await o.shot(path.join(OUT, `pane-${pane}-${writing ? 'writing' : 'free'}-150.png`)); } for (const z of [...IN].reverse().slice(1)) { await to(z); await row(`${state}, back out`, z); } } f.close(); continue; }
    await fresh(); await tap('#page'); for (const z of IN) { await to(z); await row('page view, then zoom', z); if (z === 150) await o.shot(path.join(OUT, `pane-${pane}-page-then-150.png`)); } for (const z of [...IN].reverse().slice(1)) { await to(z); await row('page view, zoom in, back out', z); }
    for (const z of IN) { await fresh(); await to(z); await tap('#page'); await row('zoom, then page view', z); } f.close();
  }
} finally { await o.close(); for (const n of fs.readdirSync(VAULT)) if (/^page_zoom_1339_\d+_\d+\.md$/.test(n)) fs.rmSync(path.join(VAULT, n)); }
const twin = (r) => rows.find((x) => x.pane === r.pane && x.z === r.z && x.order === 'zoom, then page view'), tell = (r) => [r.pane, r.order, r.z, 'frame', r.frame, 'box', r.box, 'inner', r.inner, 'left', r.left], say = (k, bad) => { verdict[k] = rows.length === (FREE ? FREE.length * 18 : 28) && bad.length === 0; if (bad.length) console.log('FALSE', k, bad.length, JSON.stringify(bad.map(tell))); };
if (FREE) {
  say('free view, nothing chosen: the box stands at its left edge and the clef is whole', rows.filter((r) => /nothing/.test(r.order) && (r.left !== 0 || r.clef !== 0))); say('free view, writing: the place of the next note is in sight', rows.filter((r) => /writing/.test(r.order) && r.cursor !== true));
} else {
  say('the box and its inner width are the same in every order (3 px), the frame is never narrower', rows.filter((r) => Math.abs(r.box - twin(r).box) > 3 || Math.abs(r.inner - twin(r).inner) > 3 || r.frame < twin(r).frame - 1));
  say('the box stands at its left edge: the clef and the first bar show', rows.filter((r) => r.left !== 0));
}
console.log('| pane | order | zoom | frame | box | inner | scrolled | clef cut | cursor seen |\n|---|---|---|---|---|---|---|---|---|'); for (const r of rows) console.log(`| ${r.pane} | ${r.order} | ${r.z}% | ${r.frame} | ${r.box} | ${r.inner} | ${r.left} | ${r.clef} | ${r.cursor ?? ''} |`);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, rows }, null, 1)); process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
