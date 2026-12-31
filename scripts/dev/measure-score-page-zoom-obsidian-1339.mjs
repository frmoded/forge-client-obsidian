#!/usr/bin/env node
// 2026-12-30-1339 (CCQA card 11, F1) - PAGE VIEW AND ZOOM IN THE REAL OBSIDIAN (obsidian-real.mjs, a scratch vault with the build): the score widget in a note, panes of 700 and 1156 px, eight written bars, "page view, then zoom" in and back out and "zoom, then page view", with real clicks and keys. The frame, the box, its inner width, how far it is scrolled.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-score-page-zoom-obsidian-1339.mjs --vault <a scratch vault with the build> --out <dir>      exit 0 = every verdict true (the build of before: false)
//   1341: --free 280,316,700 measures free view in these panes instead: zoom in and back out, with nothing chosen and while a note is written.
//   1351: --hand 344,1156 (frames of 280 and 700) turns the wheel sideways over the score and then presses + or -, in both views: the middle of what is seen stays. With CCQA's V1, V3, V8, V9 and V10, and the console.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), PORT = 9417, verdict = countVerdicts({}), FREE = process.argv.includes('--free') ? process.argv[process.argv.indexOf('--free') + 1].split(',').map(Number) : null, HAND = process.argv.includes('--hand') ? process.argv[process.argv.indexOf('--hand') + 1].split(',').map(Number) : null, faults = [], rows = [], NOTE = 'page_zoom_1339.md'; fs.mkdirSync(OUT, { recursive: true });
/** The one score editor on show: a sandboxed frame is a target of its own. */
async function frame() {
  const told = new Map();
  for (let i = 0; i < 60; i++) { await sleep(150); for (const t of (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((x) => x.type === 'iframe')) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); }); ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') faults.push(`frame: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') faults.push(`frame: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`); pending.get(m.id)?.(m); pending.delete(m.id); });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }), ev = async (js) => { const r = await send('Runtime.evaluate', { expression: js, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
    told.set(t.id, await ev('JSON.stringify([innerWidth, innerHeight, document.readyState, document.visibilityState, !!document.querySelector("#sheet"), !!document.querySelector("[data-zoom]"), document.title, (document.body ? document.body.innerText : "").slice(0, 80)])'));
    if (await ev('innerWidth > 0 && innerHeight > 0 && document.readyState === "complete" && !!document.querySelector("#sheet") && !!document.querySelector("[data-zoom]")')) { if (HAND) await send('Runtime.enable'); return { send, ev, close: () => ws.close() }; } ws.close(); } }
  await o.shot(path.join(OUT, 'no-editor.png')); const seen = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).map((x) => `${x.type} ${x.url.slice(0, 60)}`), page = await o.ev(`JSON.stringify({ file: app.workspace.getActiveFile()?.path, frames: [].map.call(document.querySelectorAll('iframe'), function (f) { var b = f.getBoundingClientRect(); return [f.className, Math.round(b.width), Math.round(b.height)]; }), text: (document.querySelector('.workspace-leaf.mod-active')?.innerText ?? '').slice(0, 300) })`);
  throw new Error(`no score editor on show; targets ${JSON.stringify(seen)}; ${page}; the frames say ${JSON.stringify([...told.values()])}`);
}
const LOOK = `JSON.stringify((function () { var s = document.getElementById('sheet'), b = s.getBoundingClientRect(); return { frame: innerWidth, box: Math.round(b.width), inner: s.scrollWidth, left: Math.round(s.scrollLeft), middle: (s.scrollLeft + s.clientWidth / 2) / s.scrollWidth, clef: Math.round(Math.max(0, b.left - document.querySelector('#staff .clef').getBoundingClientRect().left)), cursor: (function () { var c = document.getElementById('cursor'), r = c && c.getBoundingClientRect(); return c ? r.left >= b.left && r.right <= b.right : null; })(), zoom: parseInt(document.getElementById('zoom').textContent, 10) }; })())`;
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), width: 1200, height: 1100 }), IN = [100, 125, 150, 200, 400];
try {
  await o.ev('app.workspace.leftSplit.collapse(), app.workspace.rightSplit.collapse(), window.__faults = [], (function (was) { console.error = function () { window.__faults.push([].map.call(arguments, String).join(" ")); was.apply(console, arguments); }; })(console.error), window.addEventListener("error", function (e) { window.__faults.push(String(e.message)); }), 1');
  for (const pane of HAND ?? FREE ?? [700, 1156]) {
    let win = pane + 60; for (let i = 0; i < 4; i++) { await o.send('Emulation.setDeviceMetricsOverride', { width: win, height: 1100, deviceScaleFactor: 1, mobile: false }); await sleep(350); const got = await o.ev(`Math.round(document.querySelector('.workspace-split.mod-root').getBoundingClientRect().width)`); if (got === pane) break; win += pane - got; }
    let f = null, k = 0;
    const settle = async () => { let last = '', same = 0; for (let i = 0; i < 60 && same < 4; i++) { await sleep(40); const now = await f.ev('innerWidth + "," + innerHeight + "," + document.getElementById("sheet").scrollLeft'); same = now === last ? same + 1 : 0; last = now; } };
    const tap = async (q) => { const c = JSON.parse(await f.ev(`(function () { var b = document.querySelector('${q}').getBoundingClientRect(); return JSON.stringify({ x: b.left + b.width / 2, y: b.top + b.height / 2 }); })()`)); for (const type of ['mousePressed', 'mouseReleased']) await f.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 }); await settle(); };
    const press = async (key) => { const vk = key === 'Escape' ? 27 : key.toUpperCase().charCodeAt(0), text = key.length === 1 ? { text: key } : {}; await f.send('Input.dispatchKeyEvent', { type: text.text ? 'keyDown' : 'rawKeyDown', key, windowsVirtualKeyCode: vk, ...text }); await f.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: vk }); };
    const look = async () => JSON.parse(await f.ev(LOOK)), to = async (z) => { for (let i = 0; i < 12; i++) { const now = (await look()).zoom; if (now === z) return; await tap(`[data-zoom="${now < z ? 1 : -1}"]`); } throw new Error(`no zoom ${z}`); };
    const fresh = async (writing) => { f?.close(); const name = NOTE.replace('.md', `_${pane}_${++k}.md`); fs.writeFileSync(path.join(VAULT, name), 'Text.\n\n```html-embed\nscales/resources/html/score_edit.html\n694\n```\n'); await o.until(`!!app.vault.getAbstractFileByPath('${name}')`, 'the note');
      await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath('${name}'), { active: true, state: { mode: 'preview' } }); })()`); await sleep(700); f = await frame(); await settle(); await tap('#sheet'); await press('n'); await press('5'); for (const c of 'cdefgfed'.repeat(4)) await press(c); if (!writing) { await press('Escape'); await press('Escape'); } await settle(); };
    const row = async (order, z) => rows.push({ pane, order, z, ...(await look()) });
    if (HAND) {
      const at = async (order, z, was) => { const l = await look(); rows.push({ pane, order, z, ...l, ...(was ? { was: was.left, off: Math.round((l.middle - was.middle) * l.inner) } : {}) }); };
      const wheel = async () => { const c = JSON.parse(await f.ev(`(function () { var s = document.getElementById('sheet'), b = s.getBoundingClientRect(); return JSON.stringify({ x: b.left + b.width / 2, y: b.top + 30, by: (s.scrollWidth - s.clientWidth) * 0.6 - s.scrollLeft }); })()`)); await f.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: c.x, y: c.y, deltaX: c.by, deltaY: 0 }); await sleep(300); await settle(); };
      const hand = async (view, from, by) => { await to(from); await at(`${view}, at the clef before the wheel`, from); await wheel(); const was = await look(); if (view === 'free view' && from === 200) await o.shot(path.join(OUT, `pane-${pane}-before.png`)); await tap(`[data-zoom="${by}"]`); await sleep(300); await at(`${view}, by hand from ${from}`, (await look()).zoom, was); if (view === 'free view' && from === 200) await o.shot(path.join(OUT, `pane-${pane}-after.png`)); };
      await fresh(); for (const z of IN) { await to(z); await at('free view, in', z); } for (const z of [...IN].reverse().slice(1)) { await to(z); await at('free view, back out', z); }
      await tap('#page'); for (const z of [100, 125, 150]) { await to(z); await at('page view, in', z); }
      for (const view of ['free view', 'page view']) for (const [from, by] of [[200, 1], [300, -1]]) { await fresh(); if (view === 'page view') await tap('#page'); await hand(view, from, by); }
      f.close(); continue;
    }
    if (FREE) { for (const writing of [false, true]) { const state = writing ? 'free view, writing' : 'free view, nothing chosen'; await fresh(writing); for (const z of IN) { await to(z); await row(`${state}, in`, z); if (z === 150) await o.shot(path.join(OUT, `pane-${pane}-${writing ? 'writing' : 'free'}-150.png`)); } for (const z of [...IN].reverse().slice(1)) { await to(z); await row(`${state}, back out`, z); } } f.close(); continue; }
    await fresh(); await tap('#page'); for (const z of IN) { await to(z); await row('page view, then zoom', z); if (z === 150) await o.shot(path.join(OUT, `pane-${pane}-page-then-150.png`)); } for (const z of [...IN].reverse().slice(1)) { await to(z); await row('page view, zoom in, back out', z); }
    for (const z of IN) { await fresh(); await to(z); await tap('#page'); await row('zoom, then page view', z); } f.close();
  }
  if (HAND) faults.push(...JSON.parse(await o.ev('JSON.stringify(window.__faults)')).filter((x) => !/^ResizeObserver loop completed/.test(x)));
} finally { await o.close(); for (const n of fs.readdirSync(VAULT)) if (/^page_zoom_1339_\d+_\d+\.md$/.test(n)) fs.rmSync(path.join(VAULT, n)); }
const twin = (r) => rows.find((x) => x.pane === r.pane && x.z === r.z && x.order === 'zoom, then page view'), tell = (r) => [r.pane, r.order, r.z, 'frame', r.frame, 'box', r.box, 'inner', r.inner, 'left', r.left], say = (k, bad) => { verdict[k] = rows.length === (HAND ? HAND.length * 20 : FREE ? FREE.length * 18 : 28) && bad.length === 0; if (bad.length) console.log('FALSE', k, bad.length, JSON.stringify(bad.map(tell))); };
if (HAND) {
  const by = rows.filter((r) => /by hand/.test(r.order)); say('the wheel moved the box each time, and the zoom changed', by.filter((r) => r.was < 20 || /from (\d+)/.exec(r.order)[1] === String(r.z)));
  say('free view: the middle of what was seen stays (V10)', by.filter((r) => /free/.test(r.order) && (Math.abs(r.off) > 12 || r.left === 0))); say('page view: the same (V3)', by.filter((r) => /page/.test(r.order) && (Math.abs(r.off) > 12 || r.left === 0)));
  say('nothing scrolled by hand: the clef stands at the left edge at every zoom (V1, V8, V9)', rows.filter((r) => !/by hand/.test(r.order) && (r.left !== 0 || r.clef !== 0)));
  verdict['no console error in Obsidian or in a frame'] = !faults.length; if (faults.length) console.log('FALSE', JSON.stringify(faults.slice(0, 6)));
} else if (FREE) {
  say('free view, nothing chosen: the box stands at its left edge and the clef is whole', rows.filter((r) => /nothing/.test(r.order) && (r.left !== 0 || r.clef !== 0))); say('free view, writing: the place of the next note is in sight', rows.filter((r) => /writing/.test(r.order) && r.cursor !== true));
} else {
  say('the box and its inner width are the same in every order (3 px), the frame is never narrower', rows.filter((r) => Math.abs(r.box - twin(r).box) > 3 || Math.abs(r.inner - twin(r).inner) > 3 || r.frame < twin(r).frame - 1));
  say('the box stands at its left edge: the clef and the first bar show', rows.filter((r) => r.left !== 0));
}
console.log('| pane | order | zoom | frame | box | inner | scrolled | clef cut | cursor seen | was | off the middle |\n|---|---|---|---|---|---|---|---|---|---|---|'); for (const r of rows) console.log(`| ${r.pane} | ${r.order} | ${r.z}% | ${r.frame} | ${r.box} | ${r.inner} | ${r.left} | ${r.clef} | ${r.cursor ?? ''} | ${r.was ?? ''} | ${r.off ?? ''} |`);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, rows, faults }, null, 1)); process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
