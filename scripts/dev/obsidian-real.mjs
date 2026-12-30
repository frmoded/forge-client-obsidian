// 2026-12-30-1328 - THE REAL OBSIDIAN for a measure, beside the person's own: the installed app started with a settings folder of its own (`--user-data-dir`), so it is another instance that knows one scratch vault only; the person's Obsidian, its vaults and its settings are not touched.
// A vault is a scratch COPY with the plugin installed (scripts/install-local.sh). It ends by the process this file started, never by name. Run through drain-run.mjs and heavy-guard.sh as every real-browser run.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertWrapped, sleep } from './cdp.mjs';

const APP = '/Applications/Obsidian.app/Contents/MacOS/Obsidian', OWN = path.join(os.homedir(), 'Library/Application Support/obsidian');
/** Opens `vault` (a scratch copy: a path under the person's vault folders or a git checkout is refused) in an Obsidian of its own. { ev, send, shot, move, click, key, close, version }. */
export async function openObsidian({ vault, dir, port = 9417, width = 1200, height = 900, pluginId = 'forge-actions' }) {
  assertWrapped();
  if (fs.existsSync(path.join(vault, '.git')) || path.resolve(vault).startsWith(path.join(os.homedir(), 'forge-vaults'))) throw new Error(`not a scratch vault: ${vault}`);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });                                      // the settings folder of this run only
  const asar = fs.readdirSync(OWN).filter((f) => /^obsidian-[\d.]+\.asar$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1); if (asar) fs.copyFileSync(path.join(OWN, asar), path.join(dir, asar));      // the version the person runs
  fs.writeFileSync(path.join(dir, 'obsidian.json'), JSON.stringify({ vaults: { a0a0a0a0a0a0a0a0: { path: path.resolve(vault), ts: 1, open: true } }, updateDisabled: true }));
  const child = spawn(APP, [`--user-data-dir=${dir}`, `--remote-debugging-port=${port}`], { stdio: 'ignore' }), pending = new Map(); let ws = null, n = 0;
  const close = async () => { try { ws?.close(); } catch { /* it is gone */ } child.kill('SIGTERM'); for (let i = 0; i < 50 && child.exitCode === null && child.signalCode === null; i++) await sleep(100); if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL'); };
  process.once('exit', () => child.kill('SIGKILL'));
  try {
    let page = null; for (let i = 0; i < 120 && !page; i++) { await sleep(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page' && /index\.html/.test(t.url)); } catch { /* not up yet */ } }
    if (!page) throw new Error('Obsidian did not open a window in 30 s');
    ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500)); return r.result?.result?.value; };
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
    const until = async (js, what, ms = 30000) => { for (let t = 0; t < ms; t += 200) { if (await ev(js)) return; await sleep(200); } throw new Error(`waited ${ms / 1000} s for ${what}`); };
    await until('!!(window.app && app.workspace && app.workspace.layoutReady)', 'the workspace');
    for (let i = 0; i < 60 && !(await ev(`!!app.plugins.plugins['${pluginId}']`)); i++) { await ev(`(function () { var b = [].find.call(document.querySelectorAll('.modal button'), function (x) { return /trust author/i.test(x.textContent); }); if (b) b.click(); })()`); await sleep(300); }      // the scratch vault's own question about our own plugin
    await until(`!!app.plugins.plugins['${pluginId}']`, 'the plugin'); await ev(`app.setting && app.setting.close && app.setting.close(), [].forEach.call(document.querySelectorAll('.modal-close-button'), function (b) { b.click(); }), 1`); await sleep(1500);
    for (let i = 0; i < 20 && (await ev('activeWindow !== window')); i++) { await ev('app.setting && app.setting.close && app.setting.close(), activeWindow !== window && activeWindow.close(), 1'); await sleep(300); }      // 2026-12-30-1329a: after "trust author" Obsidian may open its Settings in a window of its own a moment later, and a dialog opens in the ACTIVE window
    if (await ev('activeWindow !== window')) throw new Error('another window of this Obsidian stays in front');
    return {
      ev, send, until, close, version: await ev(`(navigator.userAgent.match(/obsidian\\/([\\d.]+)/) || [])[1] || ''`),
      move: (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
      click: async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
      shot: async (file, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); },
    };
  } catch (e) { await close(); throw e; }
}
