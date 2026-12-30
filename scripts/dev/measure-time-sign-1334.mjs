#!/usr/bin/env node
// 2026-12-30-1334 - A BEAT OF SEVERAL BARS NAMES ITS TIME ONCE, in the real Obsidian (a scratch copy of the playground): a 4-bar beat, a longer phrase, a composition, an arrangement and a bar in the Beat Box at three window widths; which bars show a time sign, a clef, how many bars, lines and notes. --before <numbers.json> of a run with the build before: everything but the time signs is the same.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1334 -- node scripts/dev/measure-time-sign-1334.mjs --playground <scratch vault> --out <dir> [--before <numbers.json>]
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
const NOTES = [['phrases/four_1334.md', 4], ['phrases/phrase_160.md', 16], ['compositions/comp_001.md', null], ['arrangements/arr_001.md', null], ['bars/bar_001.md', 1]];
fs.writeFileSync(path.join(P, 'phrases/four_1334.md'), fs.readFileSync(path.join(P, 'phrases/phrase_160.md'), 'utf8').replace(/to 16 bars/g, 'to 4 bars').replace(/for 16 bars/g, 'for 4 bars').replace(/bars=16/g, 'bars=4').replace(/"bars": 16/g, '"bars": 4').replace(/phrase_160/g, 'four_1334'));
let o = null;
try {
  o = await openObsidian({ vault: P, dir: path.join(OUT, 'settings-p') });
  await o.ev(`(function () { window.__errs = []; var was = console.error; console.error = function () { window.__errs.push([].map.call(arguments, String).join(' ').slice(0, 300)); was.apply(console, arguments); }; })()`);
  for (const w of [1200, 1800, 2400]) {
    await o.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 2, mobile: false }); await sleep(1200);
    for (const [note, bars] of NOTES) {
      await open(o, note); await until(o, (x) => x.svg === 1); await sleep(1500); const s = await see(o), k = `window ${w}: ${note}`, first = [...new Set(s.times ?? [])];
      say(`${k}: the time stands once on each staff, in the first bar`, s, s.svg === 1 && s.bars > 0 && (bars === null || s.bars === bars) && s.times.length === s.staves && first.length === 1 && first[0] === 1);
      if (B) { const b = B[`${k}: the time stands once on each staff, in the first bar`] ?? {}, same = [...['bars', 'staves', 'notes', 'clefs'].filter((f) => b[f] !== s[f]), ...['lines', 'pages'].filter((f) => !(s[f] <= b[f]))]; say(`${k}: bars, staves, notes and clefs as before, no more lines or pages (the repeated signs took room)`, { before: { lines: b.lines, times: b.times?.length, notes: b.notes }, after: { lines: s.lines, times: s.times.length, notes: s.notes }, differs: same }, b.bars > 0 && same.length === 0); }
      await o.shot(path.join(OUT, `${path.basename(note, '.md')}-${w}.png`));
    }
  }
  numbers.errors = await o.ev('JSON.stringify(window.__errs)').then(JSON.parse);
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { await o?.close(); }
say('no error', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: '1334', verdict, numbers, errors });
for (const [k, val] of Object.entries(verdict)) console.log(val ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 400)); process.exitCode = errors.length || Object.values(verdict).some((x) => !x) ? 1 : 0;
