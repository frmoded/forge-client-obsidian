#!/usr/bin/env node
// 2026-12-30-1336-1 - OPENING A NOTE BY HAND, THE FORGE PANEL OPEN, in the real Obsidian beside the person's own (obsidian-real.mjs): a plain JSON note first (its preview is what the panel holds), then a note of each kind that has a Recipe or Python: the panel must hold what it held. A plain JSON note is still
// previewed, and one with broken JSON still says so in red.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-phrase-open-1336-1.mjs --vault <a scratch copy of music-playground with the build> --out <dir>      exit 0 = every verdict true (the build of before: the recipe kinds are false)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'), ID = 'forge-actions', verdict = countVerdicts({}), rows = {}; if (!VAULT.includes('/.forge-mem-evidence/')) { console.error('not a scratch vault'); process.exit(2); } fs.mkdirSync(OUT, { recursive: true });
const note = (body) => `---\ntype: data\ncontent_type: json\ndescription: "1336-1"\n---\n\n\`\`\`json\n${body}\n\`\`\`\n`, first = (dir) => `${dir}/${fs.readdirSync(path.join(VAULT, dir)).filter((f) => f.endsWith('.md') && f !== 'README.md').sort()[0]}`;
fs.writeFileSync(path.join(VAULT, 'plain_1336_1.md'), note('{"held": "the panel holds this"}')); fs.writeFileSync(path.join(VAULT, 'broken_1336_1.md'), note('{"held": '));
const RECIPES = { 'a phrase': first('phrases'), 'a kit': first('kits'), 'a notebook cell': first('notebook'), 'an arrangement': first('arrangements'), 'a composition': first('compositions') };
const o = await openObsidian({ vault: VAULT, dir: path.join(OUT, 'settings'), width: 1300, height: 850 });
const PANEL = `(function () { var l = app.workspace.getLeavesOfType('forge-output'), e = l[0] && l[0].view.containerEl; return JSON.stringify({ panels: l.length, held: !!e && /the panel holds this/.test(e.textContent), red: e ? [].map.call(e.querySelectorAll('.forge-output-error'), function (x) { return x.textContent; }) : [], open: app.workspace.getActiveFile() && app.workspace.getActiveFile().path }); })()`;
const open = async (p) => { await o.ev(`app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(${JSON.stringify(p)})).then(function () { return 1; })`); await sleep(1800); return JSON.parse(await o.ev(PANEL)); };
try {
  await o.until(`!!(app.plugins.plugins['${ID}'] && app.vault.getAbstractFileByPath('plain_1336_1.md'))`, 'the vault', 60000); await o.ev(`app.plugins.plugins['${ID}'].getOutputView({ userInitiated: true }).then(function () { return 1; })`); await sleep(1500);
  for (const [kind, p] of Object.entries(RECIPES)) { const before = await open('plain_1336_1.md'), after = await open(p); rows[kind] = { p, before, after }; verdict[`${kind}: no red line, and the panel holds what it held`] = before.held && !before.red.length && after.open === p && after.held && !after.red.length; if (kind === 'a phrase') await o.shot(path.join(OUT, 'phrase.png')); }
  const plain = await open('plain_1336_1.md'), broken = await open('broken_1336_1.md'); rows.plain = plain; rows.broken = broken; verdict['a plain JSON note is previewed'] = plain.held && !plain.red.length; verdict['a plain note with broken JSON says so in red'] = !broken.held && broken.red.length === 1 && /^Invalid JSON/.test(broken.red[0]); await o.shot(path.join(OUT, 'broken.png'));
} finally { await o.close(); for (const f of ['plain_1336_1.md', 'broken_1336_1.md']) fs.rmSync(path.join(VAULT, f), { force: true }); }
for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k); console.log(JSON.stringify(rows).slice(0, 2500));
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ obsidian: o.version, verdict, rows }, null, 1)); process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
