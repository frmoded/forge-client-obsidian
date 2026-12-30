#!/usr/bin/env node
// 2026-12-30-1335 (CCQA card 10) - THE SAME QUESTION IN THE REAL OBSIDIAN (obsidian-real.mjs, a scratch vault): the piano, the rhythm box and the score editor as a reader has them, in a note and in a callout opened by a click, the window made so wide that the FRAME is 216, 252, 280, 360, 484 and 700 px (at 700: as wide as Obsidian lets it be, more than 484: the piano 684, the score editor 492, a callout 642).
// Asked inside each frame: does anything scroll sideways or stand outside, are all keys and steps there, is the page cut at the bottom, does a real click on the last key or step land.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-fit-obsidian-1335.mjs --vault <a scratch vault with the build> --out <dir>      exit 0 = every verdict true (the build of before: false)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { LOOK } from './fit-look-1335.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), PORT = 9417, verdict = countVerdicts({}), rows = {}; fs.mkdirSync(OUT, { recursive: true });
const M = 'music_instruments/resources/html/', CASES = [['piano C3 C4', `${M}instruments.html#locked&instrument=piano&hold=C3,C4`, 392, '.key[data-midi="72"]'], ['piano equal', `${M}instruments.html#instrument=piano&tuning=equal&example=scale&locked`, 379, '.key[data-midi="72"]'], ['rhythm box', `${M}rhythm_box.html`, 439, '.channel-row:last-child .step:last-child'], ['score editor', 'scales/resources/html/score_edit.html', 694, null]];
/** The score editor also at 158 px: the frame it has in a callout of a pane of 216. */
const widthsOf = (n) => [...(n === 'score editor' ? [158] : []), 216, 252, 280, 360, 484, 700];
const file = (n, where) => `fit_1335_${where}_${n.replace(/\W+/g, '_')}.md`;
for (const [n, line, h] of CASES) { const block = ['```html-embed', line, String(h), '```']; fs.writeFileSync(path.join(VAULT, file(n, 'page')), `Text.\n\n${block.join('\n')}\n`); fs.writeFileSync(path.join(VAULT, file(n, 'callout')), `Text.\n\n> [!example]- The widget\n${block.map((l) => `> ${l}`).join('\n')}\n`); }
/** Asks inside the one frame that is on show: a sandboxed frame is a target of its own. */
async function inFrame(fn) {
  const list = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((t) => t.type === 'iframe');
  for (const t of list) { const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); }); const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
    try { if (await ev('innerWidth > 0 && innerHeight > 0 && document.readyState === "complete" && !!document.querySelector(".key, .step, .group")')) return await fn({ ev, send }); } finally { ws.close(); } }
  return null;
}
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), width: 900, height: 1100 });
const FRAME = `(function () { var f = [].filter.call(document.querySelectorAll('.workspace-split.mod-root .markdown-reading-view iframe'), function (x) { return x.getBoundingClientRect().width > 0; }); return f.length === 1 ? f[0].getBoundingClientRect().width : -f.length; })()`;
try {
  await o.ev(`app.workspace.leftSplit.collapse(), app.workspace.rightSplit.collapse(), 1`);
  for (const where of ['page', 'callout']) for (const [n, , , pick] of CASES) for (const want of widthsOf(n)) {
    let win = want + 120, got = 0; const size = async () => { await o.send('Emulation.setDeviceMetricsOverride', { width: Math.round(win), height: 1100, deviceScaleFactor: 2, mobile: false }); await sleep(350); got = await o.ev(FRAME); };
    await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file(n, where))}), { active: true, state: { mode: 'preview' } }); })()`); await sleep(500);
    if (where === 'callout') await o.ev(`(function () { var c = document.querySelector('.workspace-split.mod-root .markdown-reading-view .callout.is-collapsed .callout-title'); if (c) c.click(); return 1; })()`);
    for (let i = 0; i < 40 && !(got > 0); i++) { await sleep(150); got = await o.ev(FRAME); }
    let widest = 0; for (let i = 0; i < 6; i++) { await size(); if (Math.abs(got - want) < 0.6 || got <= widest && got < want && i > 1) break; widest = Math.max(widest, got); win += want - got; }
    await sleep(500); const r = await inFrame(async (f) => { const x = JSON.parse(await f.ev(`JSON.stringify(${LOOK})`)); delete x.boxes; x.cut = await f.ev(`Math.round([].slice.call(document.querySelectorAll('body *')).filter(function (e) { return e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sr, .sr-only'); }).reduce(function (m, e) { return Math.max(m, e.getBoundingClientRect().bottom); }, 0) - innerHeight)`);          // the lowest thing drawn; the page's empty margin below it is not a cut
      x.inner = await f.ev('innerWidth'); x.new = await f.ev(`document.documentElement.innerHTML.indexOf('1335') >= 0`);
      if (pick) { const c = JSON.parse(await f.ev(`(function () { var e = document.querySelector('${pick}'); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); var b = (e.querySelector('rect') || e).getBoundingClientRect(); return JSON.stringify({ x: b.left + b.width / 2, y: b.top + b.height * 0.8, was: e.getAttribute('aria-pressed') }); })()`)); for (const type of ['mousePressed', 'mouseReleased']) await f.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 }); await sleep(120); x.click = [c.was, await f.ev(`document.querySelector('${pick}').getAttribute('aria-pressed')`)]; }
      return x; });
    rows[`${where}, ${n}, ${want}`] = { ...(r ?? { none: true }), frame: got, window: Math.round(win) }; if ([158, 216, 360, 700].includes(want)) await o.shot(path.join(OUT, `${where}-${want}-${n.replace(/\W+/g, '_')}.png`));
  }
} finally { await o.close(); }
const bad = (k, r, widths) => { const want = +k.split(', ')[2]; return r.none || !(r.frame > 100) || (widths && Math.abs(r.frame - want) >= 0.6) || Math.abs(r.inner - r.frame) > 1 || r.side > 0 || r.scrolls.length > 0 || r.out.length > 0 || r.keysIn < r.keys || r.stepsIn < r.steps || r.letters.length > 0 || r.cut > 1 || (r.click && r.click[0] === r.click[1]); };
for (const [k, r] of Object.entries(rows)) console.log(`${bad(k, r, false) ? 'BAD ' : 'ok  '} ${k}: frame ${r.frame}, ${r.none ? 'no frame found' : `side ${r.side}, scrolls ${JSON.stringify(r.scrolls)}, out ${JSON.stringify(r.out.slice(0, 3))}, ${r.keys ? `keys ${r.keysIn}/${r.keys}` : `steps ${r.stepsIn}/${r.steps}`}, names outside ${r.letters.length}, cut ${r.cut}, high ${r.high}, click ${JSON.stringify(r.click ?? null)}, build of 1335 ${r.new}`}`);
for (const where of ['page', 'callout']) for (const [n, , , pick] of CASES) { const mine = Object.entries(rows).filter(([k]) => k.startsWith(`${where}, ${n}, `)); verdict[`${where}, ${n}: whole at every width, nothing scrolls, nothing cut${pick ? ', the last one takes a click' : ''}`] = mine.length === widthsOf(n).length && mine.every(([k, r]) => !bad(k, r, !/, 700$/.test(k)) && (!/, 700$/.test(k) || r.frame > 484.6)); }
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, rows }, null, 1)); process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
