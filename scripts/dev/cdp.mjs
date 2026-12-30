// WALL-CLOCK ONLY: nothing here uses virtual time (no Emulation.setVirtualTimePolicy, no fake timers); every number a proof reports is a real performance.now() in a real Chrome.
// Tiny Chrome DevTools helper: serve a directory + a page, drive headless Chrome, evaluate, hover, screenshot.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
import { startReaper } from './reaper.mjs';
import { acquireForProcess } from './heavy-lock.mjs';
import { guardWanted, killDescendants, startOrWait, waitMinutesFrom, watchTree } from '../heavy-guard.mjs';
import { bareRunVerdict, refusalText, warningText } from './bare-run-core.mjs';
// 2026-10-31-1125: a real-Chrome measure is a heavy run: the first openPage of a process takes $TMPDIR/forge-heavy.lock and keeps it until the process ends (a second heavy run waits and says who holds it). Not inside a test run (NODE_TEST_CONTEXT).
let heavyLock = null, memGuard = false;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 2026-12-18-1201: a real-Chrome run must come from scripts/dev/drain-run.mjs (it sets FORGE_DRAIN_RUN=1 for its child). A bare run refuses with exit 2 BEFORE the heavy lock or Chrome; FORGE_BARE_RUN=1 starts it with a warning; a test run is not asked. Once per process. */
let askedBare = false;
export function assertWrapped(env = process.env, argv = process.argv, exit = process.exit, say = (t) => console.error(t)) {
  if (askedBare) return; askedBare = true;
  const v = bareRunVerdict(env);
  if (v === 'refuse') { say(refusalText(argv[1] ?? 'measure.mjs', argv.slice(2))); exit(2); }
  else if (v === 'warn') say(warningText(argv[1] ?? 'measure.mjs'));
}
export async function openPage({ dir, width = 900, height = 1200, pageHtml, routes = {}, scrollbars = false }) {
  assertWrapped();
  if (!heavyLock && !process.env.NODE_TEST_CONTEXT) heavyLock = acquireForProcess({ what: 'real-Chrome measure' });
  if (heavyLock) await heavyLock;
  // 2026-11-20-1001z: the memory guard (scripts/heavy-guard.mjs; the numbers are in the header of scripts/heavy-guard.sh). Once per process, after the lock, BEFORE Chrome starts: refuse (exit 75) while the compressor holds over 8 GB (swap over 2,048 MB refuses a start only with a sign of pressure: see scripts/heavy-guard.sh),
  // and while the measure runs stop it (exit 76; the exit handler below kills Chrome with it) when this process and its Chrome pass 6 GB, or the compressor 10 GB. Not inside a test run (NODE_TEST_CONTEXT), not under heavy-guard.sh (it watches the tree already).
  if (!memGuard && guardWanted()) {
    memGuard = true;
    const start = await startOrWait({ what: 'real-Chrome measure', waitMinutes: waitMinutesFrom(process.env, process.env.FORGE_MEASURE_WAIT_MIN ?? 20) });   // 2026-11-24-1037: a measure WAITS up to 20 minutes for memory (FORGE_MEASURE_WAIT_MIN changes it; 0 refuses at once) instead of refusing
    if (start.refuse) { console.error(start.text); process.exit(75); }
    watchTree({ what: 'real-Chrome measure', roots: () => [process.pid], onStop: (hit) => { console.error(hit.text); killDescendants(process.pid); process.exit(76); } });
  }
  const srv = http.createServer(async (q, r) => {
    if (routes[q.method + ' ' + q.url]) { await routes[q.method + ' ' + q.url](q, r); return; }
    if (q.url === '/' || q.url === '/index.html') { r.writeHead(200, { 'content-type': 'text/html' }); r.end(pageHtml); return; }
    const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
    if (fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200, { 'content-type': f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); } else { r.writeHead(404); r.end('no'); }
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const port = 9300 + Math.floor(Math.random() * 600); const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
  // scrollbars: true shows a page's scrollbars. Until 2026-12-25-1302 the line said --hide-scrollbars=false, which Chrome reads as "hide" (the switch is there); the default stays hidden, as every earlier measure ran.
  const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', ...(scrollbars ? [] : ['--hide-scrollbars']), `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  // 2026-10-27-0715: Chrome is its own process group (killed whole: its helpers go with it) and is registered with a reaper SIDECAR together with its profile directory, so a script killed with -9, by Ctrl-C or by a closed terminal no longer leaves a
  // headless Chrome (11 processes, about a gigabyte) and a temp profile behind (measured 2026-10-27). Signals and `exit` are handled here; SIGKILL, which no handler can see, is the sidecar's.
  const reaper = startReaper(); reaper.add(chrome.pid); reaper.addPath(prof);
  const killChrome = () => { try { process.kill(-chrome.pid, 'SIGKILL'); } catch { /* gone */ } try { chrome.kill('SIGKILL'); } catch { /* gone */ } };
  const dropProfile = () => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* the temp dir is cleaned by the system anyway */ } };
  // 2026-12-16-1173: Chrome can die under a measure, and nothing noticed: every call waited for ever, holding the heavy lock. An exit BEFORE close() rejects what is waiting and whatever is asked afterwards, says so, and the process ends non-zero
  // (also when the caller catches the error, or calls process.exit(0); a caller that keeps itself alive is ended after 5 s).
  let ws = null, closing = false, gone = null; const pending = new Map();
  let failDied; const died = new Promise((_, no) => { failDied = no; }); died.catch(() => {});
  const chromeGone = (why) => {
    if (closing || gone) return;
    gone = new Error(`headless Chrome exited (${why}) before the page was closed`);
    console.error(gone.message);
    process.exitCode = 1; process.once('exit', () => { process.exitCode = 1; }); setTimeout(() => process.exit(1), 5000).unref();
    for (const p of pending.values()) p.no(gone);
    pending.clear(); failDied(gone);
    try { ws?.close(); } catch { /* not open */ }
    killChrome(); srv.close(); dropProfile(); reaper.remove(chrome.pid); reaper.stop();
  };
  chrome.once('exit', (code, signal) => chromeGone(signal ? `signal ${signal}` : `code ${code}`));
  chrome.once('error', (e) => chromeGone(e.message));
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(sig, () => { closing = true; killChrome(); dropProfile(); process.exit(130); });
  process.once('exit', () => { closing = true; killChrome(); });
  let targets = null; for (let i = 0; i < 60 && !targets && !gone; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(250); } }
  if (gone) throw gone;
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl); await Promise.race([new Promise((ok) => ws.addEventListener('open', ok)), died]);
  let id = 0; const events = []; ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id).ok(m); pending.delete(m.id); } else if (m.method) events.push(m); });  // 2026-11-17-1000: DevTools events (Log.entryAdded, Runtime.consoleAPICalled, Runtime.exceptionThrown ...) are kept in `events`: the browser's own console messages ("Blocked script execution ...") never reach window.console
  const send = (method, params = {}) => new Promise((ok, no) => { if (gone) { no(gone); return; } const i = ++id; pending.set(i, { ok, no }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600)); return r.result?.result?.value; };
  await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/` }); await sleep(600);
  // Find an element INSIDE the (sandboxed, opaque-origin) widget iframe through the DevTools DOM tree (pierce: true), and act on it by its real box.
  const findNode = async (pred) => {
    const doc = (await send('DOM.getDocument', { depth: -1, pierce: true })).result.root;
    let hit = null;
    const walk = (n) => { if (hit) return; if (n.nodeType === 1 && pred(n, Object.fromEntries((n.attributes || []).reduce((a, v, i, arr) => (i % 2 ? a : [...a, [v, arr[i + 1]]]), [])))) { hit = n; return; } for (const c of [...(n.children || []), ...(n.contentDocument ? [n.contentDocument] : [])]) walk(c); };
    walk(doc);
    return hit;
  };
  const boxCenter = async (nodeId) => { const q = (await send('DOM.getBoxModel', { nodeId })).result.model.content; return { x: (q[0] + q[2] + q[4] + q[6]) / 4, y: (q[1] + q[3] + q[5] + q[7]) / 4 }; };
  const api = {
    findNode, boxCenter,
    click: async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); await sleep(150); },
    attrs: async (nodeId) => { const a = (await send('DOM.getAttributes', { nodeId })).result.attributes; return Object.fromEntries(a.reduce((acc, v, i) => (i % 2 ? acc : [...acc, [v, a[i + 1]]]), [])); },
    ev, send, sleep, events,
    hover: async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await sleep(150); },
    shot: async (file, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); },
    close: () => { closing = true; try { ws.close(); } catch {} killChrome(); srv.close(); dropProfile(); reaper.remove(chrome.pid); reaper.stop(); },
  };
  return api;
}
