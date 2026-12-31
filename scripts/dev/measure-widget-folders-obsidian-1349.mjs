#!/usr/bin/env node
// 2026-12-31-1349 - THE TWO FOLDERS OF `widgets/` IN THE REAL OBSIDIAN (obsidian-real.mjs, a scratch copy of music-theory with a build): `all widgets` lists the two groups and each of its links opens the note of that name; every note of both folders draws its widget; a lesson that shows one does too; no broken link, no console error.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-widget-folders-obsidian-1349.mjs --vault <a scratch copy> --out <dir>      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), PORT = 9417, verdict = countVerdicts({}), numbers = {}, say = (k, ok, n) => { verdict[k] = !!ok; numbers[k] = n; }; fs.mkdirSync(OUT, { recursive: true });
const INDEX = 'widgets/all widgets.md', GROUPS = ['common', 'mt only'], LESSON = 'music_instruments/the problem with frets.md', VIEW = '.workspace-leaf.mod-active .markdown-preview-view', IFRAMES = `${VIEW} iframe.forge-html-embed-iframe`, NOTICE = 'ResizeObserver loop completed with undelivered notifications.', faults = [];
const notes = Object.fromEntries(GROUPS.map((g) => [g, fs.readdirSync(path.join(VAULT, 'widgets', g)).filter((f) => f.endsWith('.md')).map((f) => `widgets/${g}/${f}`).sort()])), all = Object.values(notes).flat();
/** What stands in each widget frame on show: a sandboxed frame is a target of its own. */
async function frames() {
  const out = []; for (const t of (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((x) => x.type === 'iframe')) {
    const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let n = 0; await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') faults.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') faults.push(JSON.stringify(m.params.args.map((a) => a.value ?? a.description))); pending.get(m.id)?.(m); pending.delete(m.id); });
    const send = (method, params = {}) => new Promise((ok) => { const id = ++n; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }); await send('Runtime.enable');          // it also hands over what the frame said before
    const r = await send('Runtime.evaluate', { expression: 'JSON.stringify({ title: document.title, wide: innerWidth, high: document.body ? document.body.scrollHeight : 0, things: document.querySelectorAll("svg *, button, select").length })', returnByValue: true }); await sleep(30); ws.close(); if (r.result?.result?.value) out.push(JSON.parse(r.result.result.value));
  }
  return out.filter((f) => f.wide > 0 && f.high > 0);
}
/** The titles of the pages a note shows: the widget on show must be one of its own. The triad page takes the name of its open tab, so there the names in its TABS count too. */
const titles = (file) => [...new Set([...fs.readFileSync(path.join(VAULT, file), 'utf8').matchAll(/^(?:> ?)?(\S+\.html)(?:#\S*)?$/gm)].flatMap((m) => { const html = fs.readFileSync(path.join(VAULT, m[1]), 'utf8'), tabs = html.includes('querySelector("title").textContent = TABS[') ? /var TABS = \{(.*?)\}/.exec(html)[1] : ''; return [/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '', ...[...tabs.matchAll(/\["[^"]*","([^"]*)"/g)].map((t) => t[1])]; }))];
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), width: 1300, height: 1300 });
try {
  await o.ev('app.workspace.rightSplit.collapse(), app.internalPlugins.getPluginById("page-preview").disable(), window.__faults = [], (function (was) { console.error = function () { window.__faults.push([].map.call(arguments, String).join(" ")); was.apply(console, arguments); }; })(console.error), window.addEventListener("error", function (e) { window.__faults.push(String(e.message)); }), 1');
  const show = async (file) => { await o.until(`!!app.vault.getAbstractFileByPath(${JSON.stringify(file)})`, file); await o.ev(`(async function () { await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file)}), { active: true, state: { mode: 'preview' } }); })()`); await sleep(900); }, active = () => o.ev('(app.workspace.getActiveFile() || {}).path');
  const broken = (file) => o.ev(`JSON.stringify([].map.call(document.querySelectorAll('${VIEW} a.internal-link'), function (a) { return a.getAttribute('data-href'); }).filter(function (l) { return !app.metadataCache.getFirstLinkpathDest(l.split('#')[0], ${JSON.stringify(file)}); }))`).then(JSON.parse);
  await show(INDEX); const seen = JSON.parse(await o.ev(`JSON.stringify([].map.call(document.querySelectorAll('${VIEW} h2, ${VIEW} li a.internal-link'), function (e) { return [e.tagName, e.getAttribute('data-href') || e.textContent, e.tagName === 'A' ? (app.metadataCache.getFirstLinkpathDest(e.getAttribute('data-href'), ${JSON.stringify(INDEX)}) || {}).path || null : '']; }))`)), listed = {}; let at = null; for (const [tag, text, leads] of seen) { if (tag === 'H2') listed[at = text] = []; else listed[at].push(leads); }
  await o.shot(path.join(OUT, 'all-widgets.png')); say('all widgets: two headings, and each link leads to its note in that folder', JSON.stringify([listed['Common widgets'], listed['MT only widgets']].map((l) => [...(l ?? [])].sort())) === JSON.stringify([notes.common, notes['mt only']]) && all.length >= 20, Object.fromEntries(Object.entries(listed).map(([k, v]) => [k, v.length])));
  for (const g of GROUPS) {          // a real press on the first link of the group
    await show(INDEX); const want = listed[g === 'common' ? 'Common widgets' : 'MT only widgets'][0], name = path.basename(want, '.md'), [x, y] = JSON.parse(await o.ev(`(function () { var a = document.querySelector('${VIEW} a.internal-link[data-href="${name}"]'); a.scrollIntoView({ block: 'center' }); var b = a.getBoundingClientRect(); return JSON.stringify([b.left + 8, b.top + b.height / 2]); })()`)); await sleep(200);
    for (const type of ['mousePressed', 'mouseReleased']) await o.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(1200); const got = await active(); say(`a press on a link of ${g} opens the note`, got === want, { want, got });
  }
  const drawn = {}, links = {}; for (const file of [...all, LESSON]) {          // the page previews are off (above): a mouse that rests on a link opens one, over the note and with a widget of its own
    const own = titles(file), good = (x) => x.things > 5 && x.high > 60 && own.includes(x.title); await show(file); let f = []; for (let i = 0; i < 25; i++) { f = await frames(); if (f.some(good)) break; await sleep(200); }
    const best = f.filter(good), strange = f.filter((x) => x.things > 5 && !own.includes(x.title)).map((x) => x.title); if (strange.length) faults.push(`${file} shows ${strange}`); drawn[file] = { shown: await o.ev(`document.querySelectorAll('${IFRAMES}').length`), page: best[0] && (best[0].title || '(a page with no title)'), things: best[0]?.things, high: best[0]?.high }; links[file] = await broken(file);
    if ([notes.common[0], 'widgets/common/instruments widget.md', 'widgets/mt only/triad widget.md', LESSON].includes(file)) await o.shot(path.join(OUT, `${path.basename(file, '.md').replace(/ /g, '-')}.png`));
  }
  const bad = Object.entries(drawn).filter(([, d]) => !d.shown || !d.page); say(`every note of both folders draws its widget (${all.length})`, all.length >= 20 && !bad.filter(([f]) => f !== LESSON).length, { bad, drawn }); say('a lesson that shows a widget draws it', !!drawn[LESSON]?.page, drawn[LESSON]);
  links[INDEX] = seen.filter(([tag, , leads]) => tag === 'A' && !leads); say('no link of these notes is broken', Object.keys(links).length === all.length + 2 && Object.values(links).every((l) => !l.length), Object.fromEntries(Object.entries(links).filter(([, l]) => l.length)));
  const said = JSON.parse(await o.ev('JSON.stringify(window.__faults)')), host = said.filter((x) => x !== NOTICE); say('the notes show many different pages (control)', new Set(Object.values(drawn).map((d) => d.page)).size >= 20, new Set(Object.values(drawn).map((d) => d.page)).size); say('no console error in Obsidian or in a frame, and no frame of another note', !host.length && !faults.length, { host, faults, notices: said.length - host.length }); numbers.version = o.version;
} catch (e) { await o.shot(path.join(OUT, 'stopped.png')).catch(() => 0); say('no error', false, String(e.stack ?? e)); console.error(e); } finally { await o.close(); }
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 420));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1)); process.exit(Object.keys(verdict).length >= 8 && Object.values(verdict).every(Boolean) ? 0 : 1);
