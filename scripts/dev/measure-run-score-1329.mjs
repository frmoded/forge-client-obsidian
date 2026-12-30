#!/usr/bin/env node
// 2026-12-30-1329 (driver, R3) - AN ACTION NOTE THAT MADE A SCORE SHOWS IT IN ITS OWN TAB, in the real Obsidian with real presses, in scratch copies of the playground (`lane_score`, `my_score`, a new sentence note, a note that gives a number, a phrase of 16 bars) and of a vault with no profile.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1329 -- node scripts/dev/measure-run-score-1329.mjs --playground <scratch vault> --plain <scratch vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sleep } from './cdp.mjs';
import { openObsidian } from './obsidian-real.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { noteContentFor } from '../../src/phrase-core.ts';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const OUT = arg('--out'), P = arg('--playground'), Q = arg('--plain'); fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
fs.rmSync(path.join(P, '.forge/scores'), { recursive: true, force: true });                      // the scratch copy starts with no kept score
fs.writeFileSync(path.join(P, 'sentence_a.md'), '---\ntype: action\n---\n\n# Description\n\nMake a score of [[lane_001]].\n'); fs.writeFileSync(path.join(P, 'three.md'), '---\ntype: action\nsource_facet: recipe\n---\n\n# Description\n\nThree.\n\n# Recipe\n\nReturn 3.\n'); fs.writeFileSync(path.join(P, 'phrases/phrase_160.md'), noteContentFor('phrase_160', { kind: 'extend', source: 'bar_001', bars: 16, style: 'repeat_with_fills', tempo_change_pct: 0 }));
const LEAF = '.workspace-split.mod-root .workspace-leaf', BOX = `${LEAF} .forge-note-score`;
const open = async (o, note, how = 'source') => { await o.ev(`(async function () { var l = app.workspace.getLeaf(false); await l.openFile(app.vault.getAbstractFileByPath(${JSON.stringify(note)}), { active: true, state: { mode: ${JSON.stringify(how)} } }); })()`); await sleep(1200); };
const spot = (o, js) => o.ev(`(function () { var e = ${js}; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); var r = e.getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); })()`).then((s) => (s ? JSON.parse(s) : null));
const press = async (o, js) => { let p = await spot(o, js); if (!p) return false; await sleep(200); p = await spot(o, js); await o.click(p.x, p.y); return true; };
const see = (o) => o.ev(`(function () { var L = document.querySelector('${LEAF}'), shown = function (x) { return x.getClientRects().length > 0; }, b = [].filter.call(L.querySelectorAll('.forge-note-score'), shown);
  var s = [].filter.call(L.querySelectorAll('.forge-rhythm-score-host:not(.forge-rhythm-score-host-pending)'), function (x) { return shown(x) && x.querySelector('g.measure'); })[0], all = function (q, r) { return [].slice.call((r || s).querySelectorAll(q)); }, n = b[0] && b[0].nextElementSibling;
  if (n === null && b[0]) n = b[0].parentElement.querySelector('h1');
  var o = { boxes: b.length, svg: s ? 1 : 0, next: n ? n.textContent.trim().slice(0, 20) : null, pane: Math.round(L.querySelector('.view-content').getBoundingClientRect().width), panel: app.workspace.getLeavesOfType('forge-output').length };
  if (s) { var M = all('g.measure'), clefs = all('g.clef').filter(function (c) { return c.getBoundingClientRect().width > 1; }), at = function (c) { var m = c.closest('g.measure'); return M.indexOf(m) + 1; }, first = all('g.system').map(function (y) { return M.indexOf(y.querySelector('g.measure')) + 1; });
    o.bars = M.length; o.lines = first.length; o.firstBars = first; o.staves = all('g.staff', M[0]).length; o.notes = all('g.note').length; o.pages = [].filter.call(s.querySelectorAll('svg'), function (x) { return !x.parentElement.closest('svg') && x.querySelector('g.measure'); }).length; o.width = Math.round(s.getBoundingClientRect().width); o.clefs = clefs.length; o.insideLine = clefs.map(function (c) { var m = c.closest('g.measure'), r = c.getBoundingClientRect(), q = m.getBoundingClientRect(); return first.indexOf(at(c)) < 0 || r.left > q.left + q.width / 2 ? 'end of bar ' + at(c) : null; }).filter(Boolean); }
  return JSON.stringify(o); })()`).then(JSON.parse);
const until = async (o, ok, ms = 90000) => { let s = null; for (let t = 0; t < ms; t += 500) { s = await see(o); if (ok(s)) return s; await sleep(500); } return s; };
const HAMMER = `document.querySelector('${LEAF} .view-actions .forge-header-action[aria-label="Forge this note"]')`, RUN = `[].find.call(document.querySelectorAll('.workspace-leaf-content[data-type="forge-output"] button'), function (b) { return b.textContent.trim() === 'Run'; })`, forge = async (o) => { await press(o, HAMMER); for (let t = 0; t < 60000 && !(await o.ev(`!!(${RUN})`)); t += 300) await sleep(300); await sleep(2500); return press(o, RUN); }, text = (o, n) => o.ev(`app.vault.adapter.read(${JSON.stringify(n)})`);
const PLAY = `document.querySelector('${LEAF} .forge-tp-play')`, tip = (o) => o.ev(`document.querySelectorAll('${LEAF} .forge-note-score [title], ${LEAF} .forge-note-score [aria-label]').length`);
const lit = async (o, ms = 5000) => { for (let t = 0; t < ms; t += 100) { const n = await o.ev(`document.querySelectorAll('${LEAF} .forge-rhythm-score-host g.is-playing').length`); if (n > 0) return n; await sleep(100); } return 0; };
let o = null;
try {
  o = await openObsidian({ vault: P, dir: path.join(OUT, 'settings-p') });
  await o.ev(`(function () { window.__errs = []; var was = console.error; console.error = function () { window.__errs.push([].map.call(arguments, String).join(' ').slice(0, 300)); was.apply(console, arguments); }; })()`);
  for (const note of ['lane_score.md', 'my_score.md', 'sentence_a.md']) {
    await open(o, note); const before = await see(o); say(`${note}: never run, nothing new in the tab`, before, before.boxes === 0);
    await forge(o); const after = await until(o, (s) => s.svg === 1); say(`${note}: Forge pressed, the score stands in the note above its Recipe`, after, after.boxes === 1 && after.svg === 1 && /^Recipe/.test(after.next ?? ''));
    await sleep(800); await o.shot(path.join(OUT, `${note}.png`));
    await press(o, PLAY); const n = await lit(o); say(`${note}: Play lights the notes`, n, n > 0); if (note === 'my_score.md') { await o.ev(`document.querySelector('${LEAF} .cm-scroller').scrollTop = 99999`); await sleep(700); await o.ev(`document.querySelector('${LEAF} .cm-scroller').scrollTop = 0`); await sleep(500); const still = await lit(o, 2500); say(`${note}: scrolled away and back, it still plays`, still, still > 0); }
    await press(o, PLAY); await sleep(500);
  }
  await open(o, 'my_score.md'); const again = await until(o, (s) => s.svg === 1, 15000); say('my_score.md: opened again, the score is there', again, again.svg === 1 && again.bars === 16); numbers['CLEFS my_score, 16 bars, this view'] = again;
  await press(o, `document.querySelector('${BOX}-head')`); await sleep(500); const folded = await o.ev(`document.querySelector('${BOX}-body').offsetHeight`); await press(o, `document.querySelector('${BOX}-head')`); await sleep(800); const opened = await o.ev(`document.querySelector('${BOX}-body').offsetHeight`); say('my_score.md: one click folds it, one click opens it', { folded, opened }, folded === 0 && opened > 100);
  await open(o, 'my_score.md', 'preview'); const t0 = Date.now(), read = await until(o, (s) => s.svg === 1, 60000); read.ms = Date.now() - t0; say('my_score.md: the reading view shows it too', read, read.boxes === 1 && read.svg === 1 && read.bars === 16); await o.shot(path.join(OUT, 'my_score-reading.png'));
  await open(o, 'three.md'); await forge(o); await sleep(6000); const three = await see(o); say('three.md: a note that gives a number has nothing new', three, three.boxes === 0 && !fs.existsSync(path.join(P, '.forge/scores/three.json')));
  numbers['tooltips in the score block'] = await tip(o);
  // the bar note edited by its list (its source: a change of the JSON alone is put back by the plugin), Run again
  const kept = () => JSON.parse(fs.readFileSync(path.join(P, '.forge/scores/my_score.json'), 'utf8')).payload.content;
  await open(o, 'my_score.md'); const was = await until(o, (s) => s.svg === 1, 15000), keptWas = kept(), bar = await text(o, 'bars/bar_001.md'); await o.ev(`app.vault.modify(app.vault.getAbstractFileByPath('bars/bar_001.md'), ${JSON.stringify(bar.replace('  - "Hit kick on step 4."\n', ''))})`); await sleep(2500); numbers['bar_001 after the edit'] = /"kick": [^\n]*/.exec(await text(o, 'bars/bar_001.md'))?.[0];
  await forge(o); const now = await until(o, (s) => s.svg === 1 && s.notes !== was.notes, 40000); say('my_score.md: a line of the bar note taken away and Run again, the score changes', { was: was.notes, now: now.notes, boxes: now.boxes, fileChanged: kept() !== keptWas }, now.notes !== was.notes && now.boxes === 1 && kept() !== keptWas);
  for (const w of [1200, 1800, 2400]) {
    await o.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 2, mobile: false }); await sleep(1200);
    for (const note of ['my_score.md', 'lane_score.md', 'phrases/phrase_160.md']) { await open(o, note); await until(o, (x) => x.svg === 1, 20000); await sleep(1500); const s = await see(o); numbers[`CLEFS window ${w}: ${note}`] = s; say(`window ${w}: ${note} a clef at the start of every line and none inside one (drums have none)`, s, s.bars > 0 && s.lines > 0 && s.insideLine.length === 0 && s.clefs === (note.startsWith('phrases/') ? 0 : s.lines));          /* 1329b: was 3 more, one each time the lane came round */ await o.shot(path.join(OUT, `${path.basename(note, '.md')}-${w}.png`)); }
  }
  await open(o, 'compositions/score_001.md'); await until(o, (x) => x.svg === 1, 20000); numbers['CLEFS composition score_001'] = await see(o);
  numbers.errors = await o.ev('JSON.stringify(window.__errs)').then(JSON.parse); await o.close(); o = null;
  // a restart
  o = await openObsidian({ vault: P, dir: path.join(OUT, 'settings-p') }); for (const note of ['my_score.md', 'lane_score.md']) { await open(o, note); const s = await until(o, (x) => x.svg === 1, 20000); say(`${note}: after a restart the score is there, without a Run`, s, s.svg === 1 && s.boxes === 1); } await o.close(); o = null;
  o = await openObsidian({ vault: Q, dir: path.join(OUT, 'settings-q') }); await open(o, 'hello.md'); await forge(o); await sleep(5000); const plain = await see(o); say('a vault with no profile: nothing new', plain, plain.boxes === 0 && !fs.existsSync(path.join(Q, '.forge/scores')));
} catch (e) { errors.push(String(e.stack ?? e)); console.error(e); } finally { await o?.close(); }
say('no error', errors.length, !errors.length); fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); finishMeasure({ tag: '1329', verdict, numbers, errors });
for (const [k, val] of Object.entries(verdict)) console.log(val ? 'true ' : 'FALSE', k, String(JSON.stringify(numbers[k])).slice(0, 500)); process.exitCode = errors.length || Object.values(verdict).some((x) => !x) ? 1 : 0;
