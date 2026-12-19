#!/usr/bin/env node
// 2026-12-19-1202 - would the selector (scripts/gate-select-core.mjs) have picked the tests that a commit had to touch? For each of the last N commits of the repo: the INPUTS are the files the commit changed apart from test files and test-support files (those are what the commit
// did to FIX the tests); the ORACLE is the test files the commit MODIFIED (an old test that had to change was an old test that went red or was pinned to what changed; a test the commit added proves nothing). A MISS = an oracle test the selector did not pick when the full
// gate was not required. The same for the measure scripts the commit modified, with the measure scripts themselves left out of the inputs. The graph is built from the commit's tree (the union with its parent's file list, for deleted files).
//   node scripts/dev/gate-select-validate.mjs [--count 15] [--rev HEAD] [--json <file>] [--shared <n>] [--time <full suite seconds>]
// --time runs each TARGETED commit's selected tests (those that still exist at HEAD) with `node --test --test-concurrency=8` and prints the seconds against the full suite's (the number given): the time the selection would have saved. Start it through scripts/heavy-guard.sh (a test run is a heavy job).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGraph, MEASURE_RE, selectGate, SHARED_TESTS, TEST_RE, TEST_SUPPORT_RE } from '../gate-select-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const FULL_SECONDS = arg('--time', null), COUNT = Number(arg('--count', '15')), REV = arg('--rev', 'HEAD'), JSON_OUT = arg('--json', null), SHARED = Number(arg('--shared', String(SHARED_TESTS)));
const git = (...a) => { const r = spawnSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
const lines = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);
const WORK = path.join(os.homedir(), '.forge-mem-evidence/1202/trees'); fs.mkdirSync(WORK, { recursive: true });
const extract = (rev, label) => {                                      // src, scripts and the root files of one commit, on disk
  const dir = path.join(WORK, `${rev.replace(/[^0-9a-f]/gi, '').slice(0, 12)}-${label}`); if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true });
  fs.mkdirSync(dir, { recursive: true });
  const a = spawnSync('bash', ['-c', `git -C ${JSON.stringify(ROOT)} archive ${rev} -- src scripts package.json | tar -x -C ${JSON.stringify(dir)}`], { encoding: 'utf8' });
  if (a.status !== 0) throw new Error(`archive ${rev}: ${a.stderr}`);
  return dir;
};

const commits = lines(git('rev-list', '--no-merges', '-n', String(COUNT), REV));
const rows = [];
for (const c of commits) {
  const short = c.slice(0, 8), subject = git('log', '-1', '--format=%s', c).trim();
  const status = lines(git('diff-tree', '-r', '--no-commit-id', '--name-status', '-M', c)).map((l) => l.split('\t'));
  const changedAll = [], modified = [], parent = `${c}~1`;
  for (const [st, a, b] of status) {
    if (st.startsWith('R')) { changedAll.push(b, a); continue; }
    changedAll.push(a); if (st === 'M') modified.push(a);
  }
  const files = [...new Set([...lines(git('ls-tree', '-r', '--name-only', c)), ...lines(git('ls-tree', '-r', '--name-only', parent))])];
  const dirNew = extract(c, 'new'), dirOld = extract(parent, 'old');
  const readText = (p) => { for (const d of [dirNew, dirOld]) { const f = path.join(d, p); if (fs.existsSync(f)) { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } } } return null; };
  const inputs = changedAll.filter((p) => !TEST_RE.test(p) && !TEST_SUPPORT_RE.test(p));
  const testOnly = inputs.length === 0;   // a commit that changed nothing but tests and their support: nothing to select from
  const oracleTests = modified.filter((p) => TEST_RE.test(p)), oracleMeasures = modified.filter((p) => MEASURE_RE.test(p));
  // 2026-12-19-1215: the PARENT's text of every file the commit changed counts too (1209 edited a measure to drop its reference to a page the same commit deleted; the new text alone missed it)
  const changedSet = new Set(changedAll), readOldText = (p) => { if (!changedSet.has(p)) return null; try { return fs.readFileSync(path.join(dirOld, p), 'utf8'); } catch { return null; } };
  const graph = buildGraph(files, readText, readOldText);
  const sel = selectGate({ changed: inputs, files, readText, readOldText, sharedTests: SHARED, graph });
  const selNoMeasure = selectGate({ changed: inputs.filter((p) => !MEASURE_RE.test(p)), files, readText, readOldText, sharedTests: SHARED, graph });
  const strictTests = testOnly ? [] : oracleTests.filter((t) => !sel.tests.includes(t));   // the same ignoring the full flag: how good the graph is on its own
  const missTests = sel.full.required || testOnly ? [] : oracleTests.filter((t) => !sel.tests.includes(t));
  const missMeasures = testOnly ? [] : oracleMeasures.filter((m) => !selNoMeasure.measures.includes(m) && inputs.some((p) => !MEASURE_RE.test(p)));
  rows.push({ commit: short, subject: subject.slice(0, 70), changed: changedAll.length, inputs: inputs.length, oracleTests, oracleMeasures, selectedTests: sel.tests, selectedMeasures: sel.measures, total: sel.totalTests, full: sel.full.required, fullWhy: sel.full.reasons.slice(0, 3), missTests, missMeasures, strictTests });
  fs.rmSync(dirNew, { recursive: true, force: true }); fs.rmSync(dirOld, { recursive: true, force: true });
}
const pad = (s, n) => String(s).padEnd(n);
console.log(`${pad('commit', 9)}${pad('chg', 4)}${pad('inp', 4)}${pad('oracle t/m', 11)}${pad('selected t/m', 14)}${pad('full', 5)}${pad('miss t/m', 9)}${pad('graph-only', 11)}subject`);
for (const r of rows) console.log(`${pad(r.commit, 9)}${pad(r.changed, 4)}${pad(r.inputs, 4)}${pad(`${r.oracleTests.length}/${r.oracleMeasures.length}`, 11)}${pad(`${r.selectedTests.length}/${r.selectedMeasures.length}`, 14)}${pad(r.full ? 'FULL' : 'no', 5)}${pad(`${r.missTests.length}/${r.missMeasures.length}`, 9)}${pad(`${r.strictTests.length} of ${r.oracleTests.length}`, 11)}${r.subject}`);
const miss = rows.filter((r) => r.missTests.length || r.missMeasures.length);
for (const r of miss) console.log(`MISS ${r.commit}: tests ${r.missTests.join(', ') || '-'}; measures ${r.missMeasures.join(', ') || '-'}`);
const strict = rows.filter((r) => r.strictTests.length);
for (const r of strict) console.log(`GRAPH-ONLY MISS ${r.commit} (${r.full ? 'covered by the full flag' : 'NOT covered'}): ${r.strictTests.join(', ')}`);
console.log(`oracle tests over all commits: ${rows.reduce((n, r) => n + r.oracleTests.length, 0)}, picked by the graph alone: ${rows.reduce((n, r) => n + r.oracleTests.length - r.strictTests.length, 0)}`);
console.log(`${rows.length} commits, ${rows.filter((r) => r.full).length} need the full gate, ${rows.filter((r) => !r.full).length} targeted, ${miss.length} with a miss`);
if (FULL_SECONDS !== null) {
  let saved = 0, n = 0;
  for (const r of rows.filter((x) => !x.full)) {
    const run = r.selectedTests.filter((t) => fs.existsSync(path.join(ROOT, t)));
    if (!run.length) { console.log(`time ${r.commit}: nothing to run (${r.selectedTests.length} selected, none left at HEAD)`); continue; }
    const t0 = Date.now(); const p = spawnSync(process.execPath, ['--test', '--test-concurrency=8', ...run], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const secs = (Date.now() - t0) / 1000; saved += Number(FULL_SECONDS) - secs; n++;
    console.log(`time ${r.commit}: ${run.length} test file(s) in ${secs.toFixed(1)} s (exit ${p.status}) against the full suite's ${FULL_SECONDS} s: saves ${(Number(FULL_SECONDS) - secs).toFixed(0)} s`);
  }
  console.log(`time: ${n} targeted commit(s) would have saved ${saved.toFixed(0)} s of ${n * Number(FULL_SECONDS)} s of full-suite time (the matrix, ~390 s each, is not counted)`);
}
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(rows, null, 1));
