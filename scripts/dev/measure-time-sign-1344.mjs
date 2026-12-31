#!/usr/bin/env node
// 2026-12-31-1344 - repeat() AND sequence() NAME THE TIME ONCE, in the real Obsidian (a scratch copy of the playground): three action notes run with real presses (a beat repeated, a melody repeated, beats joined with a change of time in between), at three window widths: which bars show a time sign, a clef, a tempo; how many bars, lines and notes. --before <numbers.json> of a run on the build before compares.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1344 -- node scripts/dev/measure-time-sign-1344.mjs --playground <scratch vault> --out <dir> [--before <numbers.json>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const OUT = arg('--out'), P = arg('--playground'), B = process.argv.includes('--before') ? JSON.parse(fs.readFileSync(arg('--before'), 'utf8')).numbers : null; fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const LEAF = '.workspace-split.mod-root .workspace-leaf', BOX = `${LEAF} .forge-note-score`;
const open = async (o, note, how = 'source') => { await o.ev(`(async function () { var l = app.workspace.getLeaf(false); await l.openFile(app.vault.getAbstractFileByPath(${JSON.stringify(note)}), { active: true, state: { mode: ${JSON.stringify(how)} } }); })()`); await sleep(1200); };
const see = (o) => o.ev(`(function () { var L = document.querySelector('${LEAF}'), shown = function (x) { return x.getClientRects().length > 0; }, b = [].filter.call(L.querySelectorAll('.forge-note-score'), shown);
  var s = [].filter.call(L.querySelectorAll('.forge-rhythm-score-host:not(.forge-rhythm-score-host-pending)'), function (x) { return shown(x) && x.querySelector('g.measure'); })[0], all = function (q, r) { return [].slice.call((r || s).querySelectorAll(q)); }, n = b[0] && b[0].nextElementSibling;
  if (n === null && b[0]) n = b[0].parentElement.querySelector('h1');
  var o = { boxes: b.length, svg: s ? 1 : 0, next: n ? n.textContent.trim().slice(0, 20) : null, pane: Math.round(L.querySelector('.view-content').getBoundingClientRect().width), panel: app.workspace.getLeavesOfType('forge-output').length };
  if (s) { var M = all('g.measure'), clefs = all('g.clef').filter(function (c) { return c.getBoundingClientRect().width > 1; }), at = function (c) { var m = c.closest('g.measure'); return M.indexOf(m) + 1; }, first = all('g.system').map(function (y) { return M.indexOf(y.querySelector('g.measure')) + 1; });
    o.bars = M.length; o.lines = first.length; o.firstBars = first; o.staves = all('g.staff', M[0]).length; o.notes = all('g.note').length; o.pages = [].filter.call(s.querySelectorAll('svg'), function (x) { return !x.parentElement.closest('svg') && x.querySelector('g.measure'); }).length; o.width = Math.round(s.getBoundingClientRect().width); o.clefs = clefs.length; o.times = all('g.meterSig').filter(function (c) { return c.getBoundingClientRect().width > 1; }).map(at); o.insideLine = clefs.map(function (c) { var m = c.closest('g.measure'), r = c.getBoundingClientRect(), q = m.getBoundingClientRect(); return first.indexOf(at(c)) < 0 || r.left > q.left + q.width / 2 ? 'end of bar ' + at(c) : null; }).filter(Boolean); }
  return JSON.stringify(o); })()`).then(JSON.parse);
const until = async (o, ok, ms = 90000) => { let s = null; for (let t = 0; t < ms; t += 500) { s = await see(o); if (ok(s)) return s; await sleep(500); } return s; };
const spot = (o, js) => o.ev(`(function () { var e = ${js}; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); var r = e.getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`).then((s) => (s ? JSON.parse(s) : null));
const press = async (o, js) => { let p = await spot(o, js); if (!p) return false; await sleep(200); p = await spot(o, js); await o.click(p.x, p.y); return true; };
const HAMMER = `document.querySelector('${LEAF} .view-actions .forge-header-action[aria-label="Forge this note"]')`, RUN = `[].find.call(document.querySelectorAll('.workspace-leaf-content[data-type="forge-output"] button'), function (b) { return b.textContent.trim() === 'Run'; })`, forge = async (o) => { await press(o, HAMMER); for (let t = 0; t < 60000 && !(await o.ev(`!!(${RUN})`)); t += 300) await sleep(300); await sleep(2500); return press(o, RUN); };
const note = (what, python) => `---\ntype: action\nsource_facet: python\n---\n\n# Description\n\n${what}\n\n# Python\n\n\`\`\`python\ndef compute(context):\n${python.map((l) => `  ${l}`).join('\n')}\n\`\`\`\n`;
const TUNE = `tune = {"time_signature": "4/4", "steps": 4, "group_size": 1, "tempo_bpm": 100, "instrument": "piano", "notes": [{"pitch": "C4", "step": 1, "length": 2}, {"pitch": "E4", "step": 3, "length": 1}]}`, WALTZ = `waltz = {"time_signature": "3/4", "steps": 12, "group_size": 4, "tempo_bpm": 100, "channels": {"kick": [i == 0 for i in range(12)], "snare": [i == 8 for i in range(12)], "hihat": [i % 4 == 0 for i in range(12)]}}`;
const FOUR = `four = {"time_signature": "4/4", "steps": 16, "group_size": 4, "tempo_bpm": 100, "channels": {"kick": [i % 8 == 0 for i in range(16)], "snare": [i % 8 == 4 for i in range(16)], "hihat": [i % 2 == 0 for i in range(16)]}}`;
// the note, its Python, its bars, and the bars that name the time (the same on every staff)
const NOTES = [['repeat_1344.md', note('One bar of a beat, repeated eight times.', [FOUR, 'return repeat(rhythm_data_to_stream(four), 8)']), 8, [1]], ['melody_1344.md', note('One bar of a melody, repeated eight times.', [TUNE, 'return repeat(rhythm_data_to_stream(tune), 8)']), 8, [1]], ['sequence_1344.md', note('Two bars in 4/4, two in 3/4, two in 4/4.', [FOUR, WALTZ, 'a, b = rhythm_data_to_stream(four), rhythm_data_to_stream(waltz)', 'return sequence(a, a, b, b, a, a)']), 6, [1, 3, 5]]];
fs.rmSync(path.join(P, '.forge/scores'), { recursive: true, force: true }); for (const [name, text] of NOTES) fs.writeFileSync(path.join(P, name), text);
let o = null;
try {
  o = await openObsidian({ vault: P, dir: path.join(OUT, 'settings-p') });
  await o.ev(`(function () { window.__errs = []; var was = console.error; console.error = function () { window.__errs.push([].map.call(arguments, String).join(' ').slice(0, 300)); was.apply(console, arguments); }; })()`);
  for (const [name, , bars] of NOTES) { await open(o, name); await forge(o); const s = await until(o, (x) => x.svg === 1); say(`${name}: Forge pressed, its score stands in the note`, s, s.svg === 1 && s.bars === bars); }
  for (const w of [1200, 1800, 2400]) {
    await o.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 2, mobile: false }); await sleep(1200);
    for (const [name, , bars, at] of NOTES) {
      await open(o, name); await until(o, (x) => x.svg === 1); await sleep(1500); const s = await see(o), k = `window ${w}: ${name}`, want = at.flatMap((b) => Array(s.staves).fill(b)).join();
      // a line that ends where the time changes shows the coming sign at its end too, as printed music does: that one is not counted
      const times = [...(s.times ?? [])].filter((b) => at.includes(b) || !(at.includes(b + 1) && s.firstBars.includes(b + 1))).sort((a, b) => a - b);
      say(`${k}: each staff names the time in ${at.length === 1 ? 'its first bar only' : `bars ${at.join(', ')}, where it changes`}`, s, s.svg === 1 && s.bars === bars && times.join() === want);
      if (B) { const b = Object.entries(B).find(([n]) => n.startsWith(`${k}: `))?.[1] ?? {}, inBars = (x) => (x.clefs ? x.clefs - x.lines : 0), moved = [...['bars', 'staves', 'notes'].filter((f) => b[f] !== s[f]), ...(inBars(b) === inBars(s) ? [] : ['clefs']), ...['lines', 'pages'].filter((f) => !(s[f] <= b[f]))]; say(`${k}: bars, staves, notes and clefs (but the one that opens each line) as before, no more lines or pages`, { moved, before: { ...b, times: b.times?.length }, now: s.times?.length }, moved.length === 0); }
      await o.shot(path.join(OUT, `${path.basename(name, '.md')}-${w}.png`));
    }
  }
  numbers.errors = await o.ev('JSON.stringify(window.__errs)').then(JSON.parse);
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { await o?.close(); }
say('no error', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: '1344', verdict, numbers, errors });
for (const [k, val] of Object.entries(verdict)) console.log(val ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 400)); process.exitCode = errors.length || Object.values(verdict).some((x) => !x) ? 1 : 0;
