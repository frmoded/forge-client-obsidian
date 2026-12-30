#!/usr/bin/env node
// 2026-12-30-1328 (driver, R2) - THE BUTTONS OF THE TOP BAR SHOW THEIR NAME, in the real Obsidian with a real mouse, in scratch copies of the playground and of a vault with no profile: the pointer rests on every Forge button of a tab: one tooltip, its words are the button's name; it goes when the pointer leaves.
// And nothing else of the plugin shows one: the pointer rests on the controls inside the tabs and on the plugin's ribbon buttons.
//   node scripts/dev/drain-run.mjs --cap-min 8 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1328 -- node scripts/dev/measure-header-hover-1328.mjs --playground <scratch vault> --plain <scratch vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const OUT = arg('--out'), VAULTS = { playground: arg('--playground'), plain: arg('--plain') }; fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const first = (v, d) => `${d}/${fs.readdirSync(path.join(VAULTS[v], d)).filter((f) => /_\d+\.md$/.test(f)).sort()[0]}`;
const NEW = 'Make a new phrase, arrangement, composition or bar', FORGE = 'Forge this note', RESTORE = 'Restore to last commit', TEXT = 'Open as Forge note', NOTE = 'Make a new Forge note', EDGES = 'Show or hide the edges panel';
const TABS = { playground: [[first('playground', 'phrases'), 'forge-phrase', [NEW, FORGE, RESTORE, TEXT]], [first('playground', 'arrangements'), 'forge-arrangement-view', [NEW, FORGE, RESTORE, TEXT]], [first('playground', 'compositions'), 'forge-composition-view', [NEW, FORGE, RESTORE, TEXT]], [first('playground', 'bars'), 'forge-rhythm-edit', [NEW, NOTE, RESTORE, 'Open as Score', 'Open as JSON']], [first('playground', 'bars'), 'forge-rhythm-score', [NEW, RESTORE, 'Open as Beat Box', 'Open as JSON']], ['lane_score.md', 'markdown', [FORGE, NOTE, RESTORE]]],
  plain: [['hello.md', 'markdown', [FORGE, NOTE, EDGES, RESTORE]], ['text.md', 'markdown', [NOTE, RESTORE]], ['bar_x.md', 'forge-rhythm-edit', [NOTE, EDGES, RESTORE, 'Open as Score', 'Open as JSON']]] };
const TIPS = `JSON.stringify([].map.call(document.querySelectorAll('.tooltip'), function (t) { return t.innerText.trim(); }))`;
for (const v of Object.keys(TABS)) {
  let o = null;
  try {
    o = await openObsidian({ vault: VAULTS[v], dir: path.join(OUT, `settings-${v}`) }); numbers[`${v}: Obsidian`] = o.version;
    const rest = async (p) => { await o.move(p.x - 1, p.y); await o.move(p.x, p.y); let tips = []; for (let i = 0; i < 12 && !tips.length; i++) { await sleep(100); tips = JSON.parse(await o.ev(TIPS)); } await sleep(150); return JSON.parse(await o.ev(TIPS)); }, away = async () => { await o.move(600, 890); await sleep(350); };
    const boxes = (js) => o.ev(`JSON.stringify([].filter.call(${js}, function (e) { var r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }).map(function (e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: e.getAttribute('aria-label') || '', title: e.getAttribute('title') || '', text: (e.innerText || e.className || '').toString().slice(0, 40) }; }))`).then(JSON.parse);
    for (const [note, type, want] of TABS[v]) {
      await o.ev(`(async function () { var f = app.vault.getAbstractFileByPath(${JSON.stringify(note)}), l = app.workspace.getLeaf(false); await l.openFile(f); await new Promise(function (r) { setTimeout(r, 1200); }); if (l.view.getViewType() !== '${type}') await l.setViewState({ type: '${type}', state: { file: f.path }, active: true }); app.workspace.setActiveLeaf(l, { focus: true }); })()`); await sleep(1500);
      const is = await o.ev(`app.workspace.activeLeaf.view.getViewType()`), all = await boxes(`document.querySelectorAll('.workspace-leaf.mod-active .view-actions .forge-header-action')`), seen = []; await away();
      if (note === TABS[v][0][0]) { const more = await boxes(`document.querySelectorAll('.workspace-leaf.mod-active .view-actions .clickable-icon:not(.forge-header-action)')`), own = []; for (let i = 0; i < 3; i++) { own.push(await rest(more[0])); await away(); } numbers[`${v}: Obsidian's own button, the first three times the pointer rests on it after the start`] = own; }      // the app draws no tooltip for the first rest after it starts: its own button shows it
      for (const [i, b] of all.entries()) { const tips = await rest(b); if (i === 1) await o.shot(path.join(OUT, `${v}-${type}.png`), { x: 700, y: 0, width: 500, height: 160 }); seen.push([b.label, tips, b.title]); await away(); if (JSON.parse(await o.ev(TIPS)).length) seen.push(['the tooltip stayed', b.label]); }
      say(`${v}, ${note} (${type}): the pointer on each button of the top bar shows its one name`, seen, is === type && seen.length === want.length && want.every((n) => seen.some((s) => s[0] === n && s[1].length === 1 && s[1][0] === n && s[2] === '')));
      const inside = (await boxes(`document.querySelectorAll('.workspace-leaf.mod-active .view-content button, .workspace-leaf.mod-active .view-content [aria-labelledby], .workspace-leaf.mod-active .view-content select')`)).slice(0, 14), wrong = []; for (const b of inside) { const tips = await rest(b); if (tips.length) wrong.push([b.text, tips]); } await away();
      const marked = await o.ev(`JSON.stringify([].map.call([...document.querySelectorAll('.workspace-leaf.mod-active .view-content [class*="forge"][aria-label], .workspace-leaf.mod-active .view-content [class*="forge"][title], .workspace-leaf.mod-active .view-content [class*="forge"] [aria-label], .workspace-leaf.mod-active .view-content [class*="forge"] [title]')].filter(function (e) { return !e.closest('.metadata-container, .code-block-flair') && !e.closest('.inline-title'); }), function (e) { return e.outerHTML.slice(0, 120); }))`).then(JSON.parse);
      say(`${v}, ${note} (${type}): no control inside the tab shows one`, { rested: inside.length, wrong, marked }, !wrong.length && !marked.length && (type === 'markdown' || inside.length > 0));
    }
    const names = await o.ev(`JSON.stringify([].filter.call(document.querySelectorAll('.side-dock-ribbon-action'), function (e) { return e.querySelector('.forge-sr-only'); }).map(function (e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, name: e.querySelector('.forge-sr-only').textContent }; }))`).then(JSON.parse), ribbon = []; for (const b of names) ribbon.push([b.name, await rest(b)]); await away();
    say(`${v}: the plugin's ribbon buttons stay quiet`, ribbon, ribbon.length >= 1 && ribbon.every(([, t]) => !t.length));
    numbers[`${v}: the app`] = await o.ev(`(function () { try { return require('electron').ipcRenderer.sendSync('version'); } catch (e) { return String(e); } })()`);
  } catch (e) { errors.push(`${v}: ${String(e.stack ?? e)}`); console.error(e); } finally { await o?.close(); }
}
say('no error', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: '1328', verdict, numbers, errors });
for (const [k, val] of Object.entries(verdict)) console.log(val ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 900)); process.exitCode = errors.length || Object.values(verdict).some((x) => !x) ? 1 : 0;
