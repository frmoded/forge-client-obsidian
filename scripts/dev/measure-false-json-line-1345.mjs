#!/usr/bin/env node
// 2026-12-31-1345 - THE FALSE RED "Invalid JSON" LINE IS GONE IN EVERY VAULT, in the real Obsidian, in a scratch copy of a score-first vault and of one that is not: one note of each kind opened with the Forge panel open (holding another note's JSON) and closed; what the panel shows after.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1345 -- node scripts/dev/measure-false-json-line-1345.mjs --playground <scratch vault, score-first> --plain <scratch vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const OUT = arg('--out'), VAULTS = [['score-first', arg('--playground')], ['no profile', arg('--plain')]]; fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const note = (body) => `---\ntype: data\ncontent_type: json\ndescription: "x"\n---\n\n${body}\n`, F = '```';
// the kind, its note, what a person must see: 'silent' (the panel keeps what it held), 'red', 'json'
const KINDS = [
  ['recipe', note(`# Description\n\nA cell.\n\n# Recipe\n\nReturn 1.\n\n# Python\n\n${F}python\ndef compute(context):\n    return {}\n${F}`), 'silent'], ['python', note(`# Python\n\n${F}python\ndef compute(context):\n    return {}\n${F}`), 'silent'],
  ['cache', note(`# Cache\n\n${F}json\n{"a": 1}\n${F}`), 'silent'], ['heading', note('# Cache'), 'silent'],
  ['broken', note(`${F}json\n{"a": \n${F}`), 'red'], ['cache_broken', note(`# Cache\n\n${F}json\n{"a": \n${F}`), 'red'], ['valid', note(`${F}json\n{"seen_1345": 5}\n${F}`), 'json'],
];
const HELD = 'held_1345', SEE = `(function () { var l = app.workspace.getLeavesOfType('forge-output')[0], c = l && l.view.containerEl; return JSON.stringify({ panel: l ? 1 : 0, red: c ? [].map.call(c.querySelectorAll('.forge-output-error'), function (x) { return x.textContent.slice(0, 60); }) : [], held: !!c && c.textContent.indexOf(${JSON.stringify(HELD)}) >= 0, json: !!c && c.textContent.indexOf('seen_1345') >= 0 }); })()`;
const open = async (o, file) => { await o.ev(`(async function () { var l = app.workspace.getLeaf(false); await l.openFile(app.vault.getAbstractFileByPath(${JSON.stringify(file)}), { active: true }); })()`); await sleep(1200); };
let o = null;
try {
  for (const [vault, dir] of VAULTS) {
    fs.mkdirSync(path.join(dir, 'json_1345'), { recursive: true }); fs.writeFileSync(path.join(dir, 'json_1345/held.md'), note(`${F}json\n{"${HELD}": 1}\n${F}`)); for (const [k, text] of KINDS) fs.writeFileSync(path.join(dir, `json_1345/${k}.md`), text); fs.writeFileSync(path.join(dir, 'json_1345/start.md'), 'Words.\n');
    o = await openObsidian({ vault: dir, dir: path.join(OUT, `settings-${vault.replace(' ', '-')}`) });
    for (const [k, , want] of KINDS) for (const panel of ['open', 'closed']) {
      await open(o, 'json_1345/start.md');
      if (panel === 'open') { await o.ev(`app.commands.executeCommandById('forge-actions:open-forge-panel')`); await sleep(1200); await open(o, 'json_1345/held.md'); } else { await o.ev(`app.workspace.detachLeavesOfType('forge-output')`); await sleep(500); }
      const before = JSON.parse(await o.ev(SEE)); await open(o, `json_1345/${k}.md`); const s = JSON.parse(await o.ev(SEE)), key = `${vault}, panel ${panel}: ${k}`;
      // a score-first vault never opens a closed panel by itself (M4); any other vault does, for JSON to show
      const shows = panel === 'open' || vault !== 'score-first', ok = want === 'silent' ? s.red.length === 0 && s.panel === before.panel && s.held === before.held : !shows ? s.panel === 0 : want === 'red' ? s.red.length === 1 && /^Invalid JSON/.test(s.red[0]) : s.json && s.red.length === 0;
      say(`${key}: ${want === 'silent' ? 'no red line, the panel as it was' : !shows ? 'the panel stays closed' : want === 'red' ? 'the red line' : 'its JSON'}`, { before, after: s }, ok && (panel === 'closed' ? before.panel === 0 : before.panel === 1 && before.held)); if (panel === 'open') await o.shot(path.join(OUT, `${vault.replace(' ', '-')}-${k}.png`));
    }
    await o.close(); o = null;
  }
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { await o?.close(); }
say('no error', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: '1345', verdict, numbers, errors });
for (const [k, val] of Object.entries(verdict)) console.log(val ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 300)); process.exitCode = errors.length || Object.values(verdict).some((x) => !x) ? 1 : 0;
