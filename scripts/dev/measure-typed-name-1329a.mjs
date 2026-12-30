#!/usr/bin/env node
// 2026-12-30-1329a - "New Forge note" and "Save as data snippet" refuse a name that a note in another folder has, in the real Obsidian with real typing and presses, in a scratch copy of the playground (score_first) and of a vault with no profile.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1329a -- node scripts/dev/measure-typed-name-1329a.mjs --playground <scratch vault> --plain <scratch vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const MADE = ['groove_1329a', 'saved_1329a'], CLASH = 'archive_1329a/taken_1329a', SENTENCE = `A note called taken_1329a already exists (${CLASH})`;
const notesOf = (dir) => fs.readdirSync(dir, { recursive: true }).map(String).filter((p) => p.endsWith('.md') && !p.startsWith('.')).sort();
const see = (o) => o.ev(`(function () { var m = document.querySelector('.modal'); if (!m) return JSON.stringify({ open: false }); var v = m.querySelector('.forge-modal-validation'), r = v && v.getBoundingClientRect(), b = [].slice.call(m.querySelectorAll('button')).pop().getBoundingClientRect(); return JSON.stringify({ open: true, title: m.querySelector('h2').textContent, field: m.querySelector('input').value, said: v && r.height > 0 ? v.textContent : null, aboveButton: !!r && r.height > 0 && r.bottom <= b.top }); })()`).then(JSON.parse);
const type = async (o, text) => { await o.ev(`(function () { var f = document.querySelector('.modal input'); f.focus(); f.select(); })()`); await o.send('Input.insertText', { text }); await sleep(150); };
const press = async (o, js) => { const p = JSON.parse(await o.ev(`(function () { var r = (${js}).getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`)); await o.click(p.x, p.y); await sleep(700); };
const GO = `[].slice.call(document.querySelectorAll('.modal button')).pop()`;
for (const [name, vault] of [['score_first', arg('--playground')], ['plain', arg('--plain')]]) {
  let o = null;
  for (const n of MADE) fs.rmSync(path.join(vault, `${n}.md`), { force: true });                // what an earlier run of this measure made in the scratch copy
  fs.mkdirSync(path.join(vault, 'archive_1329a'), { recursive: true }); fs.writeFileSync(path.join(vault, `${CLASH}.md`), 'here first\n');
  try {
    o = await openObsidian({ vault, dir: path.join(OUT, `settings-${name}`) }); const before = notesOf(vault);
    await o.ev(`(function () { window.__errs = []; var was = console.error; console.error = function () { window.__errs.push([].map.call(arguments, String).join(' ').slice(0, 300)); was.apply(console, arguments); }; })()`);
    for (const [title, how, free] of [['New Forge note', `app.commands.executeCommandById('forge-actions:forge-new-note')`, MADE[0]], ['Save as data snippet', `app.plugins.plugins['forge-actions'].getOutputView().then(function (v) { v.append('demo', '', 'some text'); })`, MADE[1]]]) {
      for (let t = 0; t < 30000 && !(await o.ev(`!!app.commands.commands['forge-actions:forge-new-note']`)); t += 200) await sleep(200);          // the plugin registers its commands a moment after Obsidian lists it
      if ((await o.ev(how)) === false) throw new Error(`${title}: the command did not run`); await sleep(900); if (title !== 'New Forge note') await press(o, `document.querySelector('.forge-output-save-btn')`);
      const from = Date.now(); while (Date.now() - from < 20000 && !(await see(o)).open) await sleep(300);
      numbers[`${name}, ${title}: seconds until the dialog`] = Math.round((Date.now() - from) / 1000); if (!(await see(o)).open) throw new Error(`the dialog did not open; the page says: ${await o.ev(`JSON.stringify(window.__errs)`)}`);
      for (const typed of ['taken_1329a', 'TAKEN_1329a']) { await type(o, typed); const clean = await see(o); await press(o, GO); const s = await see(o); say(`${name}, ${title}: "${typed}" is refused in the dialog`, { ...s, clean: clean.said }, s.open && s.title === title && s.field === typed && s.said === SENTENCE && s.aboveButton && clean.said === null && notesOf(vault).length === before.length + (title === 'New Forge note' ? 0 : 1)); }
      await o.shot(path.join(OUT, `${name}-${title.replace(/ /g, '-')}.png`));
      await type(o, free); await press(o, GO); await sleep(600); const s = await see(o), at = notesOf(vault).filter((p) => !before.includes(p) && p.includes(free)), open = await o.ev(`(app.workspace.getActiveFile() || {}).path`); say(`${name}, ${title}: a free name is made and opened`, { at, open, dialog: s.open }, at.length === 1 && at[0] === `${free}.md` && open === at[0] && !s.open);
    }
    say(`${name}: the note that had the name is as it was`, fs.readFileSync(path.join(vault, `${CLASH}.md`), 'utf8'), fs.readFileSync(path.join(vault, `${CLASH}.md`), 'utf8') === 'here first\n');
  } catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { await o?.close(); }
}
say('no error', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: '1329a', verdict, numbers, errors });
for (const [k, val] of Object.entries(verdict)) console.log(val ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 400)); process.exitCode = errors.length || Object.values(verdict).some((x) => !x) ? 1 : 0;
