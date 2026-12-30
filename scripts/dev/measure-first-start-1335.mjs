#!/usr/bin/env node
// 2026-12-30-1335 (CCQA card 10) - THE WELCOME OF A FIRST START, in the real Obsidian beside the person's own (obsidian-real.mjs): a scratch vault with the plugin on and no settings file, its window loaded again as at a start, with the side panels open and collapsed. Asked: is the welcome in the Forge panel, once; is anything dropped;
// what counts as seen; and does the start after it stay silent. The plugin switched on by hand in a running Obsidian is the fourth case (the workspace is there already).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-first-start-1335.mjs --vault <a scratch vault with the build, not score-first> --out <dir>      exit 0 = every verdict true (the build of before: the first two are false)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), ID = 'forge-actions', DATA = path.join(VAULT, '.obsidian/plugins', ID, 'data.json'), verdict = countVerdicts({}); fs.mkdirSync(OUT, { recursive: true });
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), width: 1200, height: 800 }), rows = {};
await o.send('Page.enable'); await o.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__errs = []; (function () { var e = console.error; console.error = function () { window.__errs.push([].map.call(arguments, function (a) { return a && a.message ? a.name + ': ' + a.message : String(a); }).join(' ')); return e.apply(console, arguments); }; })();` });
const LOOK = `(function () { var p = app.plugins.plugins['${ID}'], leaves = app.workspace.getLeavesOfType('forge-output'), text = leaves.map(function (l) { return l.view.containerEl.textContent; }).join(' '); return JSON.stringify({ welcomes: text.split('Welcome. To enable').length - 1, dropped: (window.__errs || []).filter(function (t) { return /message dropped/.test(t); }), seen: p.settings.seenWelcome, right: app.workspace.rightSplit.collapsed }); })()`;
const restart = async (collapsed) => { await o.ev(`app.workspace.getLeavesOfType('forge-output').forEach(function (l) { l.detach(); }), app.workspace.leftSplit.${collapsed ? 'collapse' : 'expand'}(), app.workspace.rightSplit.${collapsed ? 'collapse' : 'expand'}(), 1`); await sleep(2500); await o.send('Page.reload'); await sleep(1500); await o.until(`!!(window.app && app.workspace && app.workspace.layoutReady && app.plugins.plugins['${ID}'])`, 'the start', 60000); await sleep(3500); return JSON.parse(await o.ev(LOOK)); };
try {
  for (const collapsed of [true, false]) { fs.rmSync(DATA, { force: true }); const k = `first start, side panels ${collapsed ? 'collapsed' : 'open'}`; rows[k] = await restart(collapsed); await o.shot(path.join(OUT, `first-${collapsed ? 'collapsed' : 'open'}.png`)); rows[`${k}, the start after it`] = await restart(collapsed); }
  await o.ev(`app.plugins.disablePlugin('${ID}').then(function () { return 1; })`); fs.rmSync(DATA, { force: true }); await o.ev(`window.__errs = [], app.plugins.enablePlugin('${ID}').then(function () { return 1; })`); await sleep(3500); rows['switched on by hand'] = JSON.parse(await o.ev(LOOK));
} finally { await o.close(); }
for (const [k, r] of Object.entries(rows)) { const after = /after it/.test(k), ok = after ? r.welcomes === 0 && r.seen === true && !r.dropped.length : r.welcomes === 1 && r.seen === true && !r.dropped.length; verdict[`${k}: ${after ? 'no second welcome' : 'the welcome is in the panel once, nothing dropped'}`] = ok; console.log(`${ok ? 'true ' : 'FALSE'} ${k}: welcomes ${r.welcomes}, counts as seen ${r.seen}, dropped ${JSON.stringify(r.dropped)}`); }
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, rows }, null, 1)); process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
