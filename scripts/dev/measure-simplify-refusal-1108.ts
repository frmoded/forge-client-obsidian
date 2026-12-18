// 2026-12-05-1112: the card now says "Simplify would draw the score differently, so I did not do it. Nothing was changed." (no MusicXML on it); the excerpt is the console line `[forge-simplify] the score differs at character N (...)`, which this script reads too.
// 2026-12-04-1108 - the guarded simplify's REFUSAL card in real headless Chrome at a 328 px pane: the real phrase tab (the REAL engine behind /phrase, in Node), the plugin's description controller and composer; a long chain of
// Moves typed line by line, then `Simplify.`; the engine check is a stand-in that answers "drawn differently" (the real engine never differs for a shortened chain, so the refusal can only be shown this way). Measured: the card is
// there, says why, fits the pane (no horizontal overflow, nothing cut), the note is unchanged; shots light and dark.
//   OUT=<dir>/harness-phrase.js EDITION=music ENTRY=entry-phrase.ts node scripts/dev/browser/build.mjs      (<dir> also holds app.css and plugin-styles.css = styles.css)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-simplify-refusal-1108.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
import { engine, computePhrase } from '../../src/test-support/real-rhythm-engine.ts';
import { noteContentFor } from '../../src/phrase-core.ts';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => ({ refusalCard: ok })); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2], WIDTH = 328;
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const FX = (n: string) => fs.readFileSync(new URL(`../../test/fixtures/score-first/${n}.md`, import.meta.url), 'utf8');
const py = await engine();
const routes = { 'POST /phrase': async (q: any, r: any) => { let body = ''; for await (const ch of q) body += ch; const { data, params, title } = JSON.parse(body);
  try { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ payload: computePhrase(py, data, params, title) })); } catch (e: any) { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ __error: String(e.message || e) })); } } };
const page = `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="theme-light mod-macos">
<div class="workspace-leaf-content" data-type="forge-phrase" style="width:${WIDTH}px;height:760px;display:flex;flex-direction:column;border:0"><div class="view-header" style="height:36px"></div>
<div class="view-content forge-phrase-view" id="pane" style="flex:1 1 0;min-height:0;overflow:auto"></div></div>
<script>window.__info=[];const _i=console.info;console.info=(...a)=>{window.__info.push(a.map(String).join(' ').slice(0,400));_i(...a)};window.__errors=[];const _e=console.error;console.error=(...a)=>{window.__errors.push(a.map(x=>x&&x.stack||String(x)).join(' ').slice(0,300));_e(...a)};</script>
<script src="harness-phrase.js"></script></body></html>`;
const text = noteContentFor('phrase_001', { kind: 'extend', source: 'bar_005', bars: 4, style: 'repeat_with_fills', tempo_change_pct: 0 } as any);
const MOVES = ['Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.'];
const q = await openPage({ dir: here, width: WIDTH + 40, height: 900, pageHtml: page, routes });
const out: any = {};
try {
  await q.ev(`window.__mountPhrase(document.getElementById('pane'), { describe: true, render: 'differ', name: 'phrase_001', path: 'phrases/phrase_001.md', phrase: ${JSON.stringify(text)}, bar: ${JSON.stringify(FX('bar_005'))} })`);
  for (let w = 0; w < 30000; w += 100) { if (await q.ev(`!!document.querySelector('.forge-rhythm-score-host svg') && !!document.querySelector('.forge-prompt-box-text')`)) break; await sleep(100); }
  const setBox = (t: string) => q.ev(`(() => { const f = document.querySelector('.forge-prompt-box-text'); f.focus(); f.value = ${JSON.stringify(t)}; f.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const enter = async () => { for (const type of ['keyDown', 'keyUp']) await q.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 }); await sleep(900); };
  for (const l of MOVES) { await setBox(l); await enter(); await enter(); }          // (this rig previews: the second Enter applies the card)
  const desc = () => q.ev(`window.__files.get('phrases/phrase_001.md')`);
  const before = await desc();
  out.listBefore = (await q.ev(`(window.__files.get('phrases/phrase_001.md').split('# Description')[1] || '').split('#')[0].trim()`));
  out.dialog = await q.ev(`[...document.querySelectorAll('.forge-chat-msg')].map((m) => m.dataset.kind + ': ' + m.querySelector('.forge-chat-text').textContent.slice(0, 90))`);
  await setBox('Simplify.'); await enter(); await sleep(600);
  out.noteUnchanged = (await desc()) === before;
  out.card = await q.ev(`(() => { const m = [...document.querySelectorAll('.forge-chat-msg')].pop(); if (!m) return null; const t = m.querySelector('.forge-chat-text'); const r = m.getBoundingClientRect(), p = document.getElementById('pane').getBoundingClientRect();
    return { kind: m.dataset.kind, text: t.textContent, left: r.left - p.left, right: p.right - r.right, width: r.width, pane: p.width, overflowX: m.scrollWidth > m.clientWidth + 1 || t.scrollWidth > t.clientWidth + 1, paneOverflowX: document.getElementById('pane').scrollWidth > document.getElementById('pane').clientWidth + 1 }; })()`);
  out.errors = await q.ev('window.__errors');
  out.info = await q.ev('window.__info');
  for (const dark of [false, true]) {
    await q.ev(`(() => { document.body.classList.toggle('theme-dark', ${dark}); document.body.classList.toggle('theme-light', ${!dark}); const m = [...document.querySelectorAll('.forge-chat-msg')].pop(); m && m.scrollIntoView({ block: 'center' }); })()`); await sleep(200);
    const c = await q.ev(`(() => { const r = document.querySelector('.workspace-leaf-content').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; })()`);
    const r = await q.send('Page.captureScreenshot', { format: 'png', clip: { ...c, scale: 1 } });
    fs.writeFileSync(path.join(SHOTS, `simplify-refusal-328${dark ? '-dark' : ''}.png`), Buffer.from(r.result.data, 'base64'));
  }
} finally { await q.close?.(); }
console.log(JSON.stringify(out, null, 2));
const ok = out.noteUnchanged && out.card?.kind === 'refused' && /Simplify would draw the score differently, so I did not do it\. Nothing was changed\./.test(out.card.text) && !/character|<|score-partwise|measure/.test(out.card.text) && out.info.some((l: string) => /^\[forge-simplify\] the score differs at character \d+ \(before /.test(l)) && !out.card.overflowX && !out.card.paneOverflowX && out.errors.filter((e: string) => !/\[forge-player\] sounds could not be loaded/.test(e)).length === 0;          // (the headless page has no audio player: the player's sound loader says so on every page of this harness)
console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
