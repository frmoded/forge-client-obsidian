// 2026-12-19-1213 (driver, 2026-12-18, "[8] accept recommendation", on 1202 recommendation 1): the matrix goes SERIAL BY ITSELF unless a parallel run is known to fit under the heavy guard's cap.
// Before: it went serial only when the compressor already held over 5 GB; otherwise music and lean ran at the same time and that tree (19 processes, an esbuild service of 2.2 GB) reached 6,254 to 6,626 MB, over the 6,144 MB cap: six stops in 1202.
// The choice is made from the real peak (MATRIX_PARALLEL_PEAK_MB, the highest tree the guard saw in a parallel run; FORGE_MATRIX_PARALLEL_PEAK_MB says another measured number) and the cap in force (FORGE_HEAVY_RSS_MB, the driver's; no limit is changed here):
// serial unless the peak plus a margin fits under the cap. `--parallel` is the explicit override; `--serial` stays. The function is pure; the shell asks `mem-plan.mjs mode`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

import { DEFAULT_HEAVY_RSS_MB, MATRIX_PARALLEL_PEAK_MB, MATRIX_PEAK_MARGIN_MB, chooseMatrixMode, compressorSentence, heavyRssCapMb, matrixParallelPeakMb } from './dev/mem-core.mjs';
import { matrix, projects, skip } from './test-support/matrix-stubs.mjs';
import { cleanEnv } from './test-support/clean-env.mjs';

const PLAN = path.resolve(import.meta.dirname, 'dev/mem-plan.mjs');
const choose = (o) => chooseMatrixMode({ ask: 'auto', compressorHeavy: false, thrashing: false, peakMb: MATRIX_PARALLEL_PEAK_MB, capMb: DEFAULT_HEAVY_RSS_MB, ...o });
const vmStat = (gb) => `Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:                               43636.\nPages active:                            513558.\nPages inactive:                          543529.\nPages speculative:                         2000.\nPages throttled:                              0.\nPages wired down:                        100000.\nPages stored in compressor:              ${Math.round(gb * 65536)}.\nPages occupied by compressor:            ${Math.round(gb * 65536)}.\n`;

test('1213.1 the numbers: the recorded parallel peak is the highest tree the guard saw (6,626 MB, over the 6,144 MB cap), the margin is 300 MB; both are the code\'s, FORGE_MATRIX_PARALLEL_PEAK_MB and FORGE_HEAVY_RSS_MB are the driver\'s', () => {
  assert.equal(MATRIX_PARALLEL_PEAK_MB, 6626); assert.equal(MATRIX_PEAK_MARGIN_MB, 300); assert.equal(DEFAULT_HEAVY_RSS_MB, 6144);
  assert.equal(matrixParallelPeakMb({}), 6626); assert.equal(matrixParallelPeakMb({ FORGE_MATRIX_PARALLEL_PEAK_MB: '5200' }), 5200);
  for (const bad of ['', '0', '-5', 'x', 'NaN']) assert.equal(matrixParallelPeakMb({ FORGE_MATRIX_PARALLEL_PEAK_MB: bad }), 6626, `"${bad}" is not a measured number: the recorded peak stands`);
  assert.equal(heavyRssCapMb({}), 6144); assert.equal(heavyRssCapMb({ FORGE_HEAVY_RSS_MB: '12288' }), 12288);
  for (const bad of ['', '0', '-1', 'x']) assert.equal(heavyRssCapMb({ FORGE_HEAVY_RSS_MB: bad }), 6144, `"${bad}": the default cap`);
});

test('1213.2 the decision: serial unless the recorded peak plus the margin fits under the cap; the explicit flags win; a heavy compressor and a thrashing machine go serial by themselves', () => {
  // the default today: the peak 6626 is over the cap 6144
  let d = choose({}); assert.equal(d.mode, 'serial'); assert.equal(d.reason, 'peak-over-cap');
  assert.match(d.sentence, /^the matrix runs --serial: a parallel run's tree peaks at 6\.5 GB \(the recorded peak: 6626 MB\) against the guard's cap of 6144 MB; --parallel runs the legs at the same time anyway$/);
  // a measured peak that fits: peak + margin <= cap, the edge included
  d = choose({ peakMb: 5844 }); assert.equal(d.mode, 'parallel'); assert.equal(d.reason, 'peak-fits'); assert.equal(d.sentence, "the matrix runs the legs at the same time: the recorded parallel peak (5844 MB, plus a margin of 300 MB) fits under the guard's cap of 6144 MB");
  assert.equal(choose({ peakMb: 5845 }).mode, 'serial', 'one MB over the edge: serial');
  assert.equal(choose({ peakMb: 5844 + 1 }).reason, 'peak-over-cap');
  // the driver raises the cap: the same recorded peak now fits (6626 + 300 <= 12288)
  assert.equal(choose({ capMb: 12288 }).mode, 'parallel'); assert.equal(choose({ capMb: 6926 }).mode, 'parallel'); assert.equal(choose({ capMb: 6925 }).mode, 'serial');
  // the explicit flags
  d = choose({ ask: 'serial', peakMb: 1000 }); assert.equal(d.mode, 'serial'); assert.equal(d.reason, 'asked-serial'); assert.equal(d.sentence, '');
  d = choose({ ask: 'parallel' }); assert.equal(d.mode, 'parallel'); assert.equal(d.reason, 'asked-parallel');
  assert.match(d.sentence, /^--parallel: the legs run at the same time; the tree peaks at 6\.5 GB \(6626 MB\) and may pass the guard's cap of 6144 MB and be stopped \(exit 76, not a test failure\)$/);
  assert.equal(choose({ ask: 'parallel', peakMb: 1000 }).sentence, '', 'nothing to warn about when it fits');
  // what the machine says: a heavy compressor and a thrashing machine go serial in the default, and say nothing new (they have their own sentences); --parallel still wins
  for (const [what, o, reason] of [['compressor', { compressorHeavy: true, peakMb: 1000 }, 'compressor'], ['thrashing', { thrashing: true, peakMb: 1000 }, 'thrashing']]) {
    d = choose(o); assert.equal(d.mode, 'serial', what); assert.equal(d.reason, reason); assert.equal(d.sentence, '');
    assert.equal(choose({ ...o, ask: 'parallel' }).mode, 'parallel', `${what}: the explicit override wins`);
    assert.equal(choose({ ...o, ask: 'serial' }).mode, 'serial');
  }
  // conservative on a bad reading: no peak, no cap, an unknown ask
  assert.equal(choose({ peakMb: undefined }).mode, 'serial'); assert.equal(choose({ peakMb: NaN }).mode, 'serial'); assert.equal(choose({ capMb: NaN, peakMb: 1000 }).mode, 'parallel', 'a missing cap is the default cap 6144, which 1000 fits');
  assert.throws(() => choose({ ask: 'both' }), /ask must be auto, serial or parallel/);
});

const plan = (args, env = {}) => spawnSync(process.execPath, [PLAN, 'mode', ...args], { encoding: 'utf8', env: cleanEnv(env) });
test('1213.3 `mem-plan.mjs mode`: the first line is serial or parallel, the second (when there is one) the sentence; always exit 0, serial when it cannot decide', () => {
  let r = plan(['--ask', 'auto']); assert.equal(r.status, 0); let [mode, ...rest] = r.stdout.trimEnd().split('\n'); assert.equal(mode, 'serial'); assert.match(rest.join('\n'), /^the matrix runs --serial: /);
  r = plan(['--ask', 'parallel']); assert.equal(r.status, 0); [mode, ...rest] = r.stdout.trimEnd().split('\n'); assert.equal(mode, 'parallel'); assert.match(rest.join('\n'), /^--parallel: /);
  r = plan(['--ask', 'auto'], { FORGE_HEAVY_RSS_MB: '12288' }); assert.equal(r.stdout.split('\n')[0], 'parallel', 'the driver\'s raised cap makes it parallel by itself');
  r = plan(['--ask', 'auto'], { FORGE_MATRIX_PARALLEL_PEAK_MB: '5000' }); assert.equal(r.stdout.split('\n')[0], 'parallel', 'a newer measured peak that fits');
  r = plan(['--ask', 'auto', '--compressor-heavy', '1'], { FORGE_HEAVY_RSS_MB: '12288' }); assert.equal(r.stdout.trimEnd(), 'serial', 'a heavy compressor: serial, no new sentence');
  r = plan(['--ask', 'auto', '--thrashing', '1'], { FORGE_HEAVY_RSS_MB: '12288' }); assert.equal(r.stdout.trimEnd(), 'serial');
  for (const bad of [[], ['--ask', 'nonsense'], ['--ask']]) { r = plan(bad); assert.equal(r.status, 0, bad.join(' ')); assert.equal(r.stdout.split('\n')[0], 'serial', `${JSON.stringify(bad)}: it cannot decide, so serial`); }
});

test('1213.4 the matrix with NO flag on a calm machine runs the legs one after the other by itself and says why; --parallel runs them at once and says what it risks; --serial and --parallel together are refused (exit 2)', { skip }, () => {
  const p = projects();
  try {
    let r = matrix(p, ['--no-forge']);
    assert.equal(r.status, 0, r.out + r.err);
    assert.match(r.out, /^the matrix runs --serial: a parallel run's tree peaks at 6\.5 GB/m); assert.match(r.out, /client legs, one after the other \(--serial\)/); assert.doesNotMatch(r.out, /music and lean at the same time/);
    r = matrix(p, ['--no-forge', '--parallel']);
    assert.equal(r.status, 0, r.out + r.err);
    assert.match(r.out, /^--parallel: the legs run at the same time; the tree peaks at 6\.5 GB/m); assert.match(r.out, /client legs: music and lean at the same time/); assert.doesNotMatch(r.out, /client legs, one after the other/);
    r = matrix(p, ['--no-forge', '--serial', '--parallel']);
    assert.equal(r.status, 2, r.out + r.err); assert.match(r.err, /--serial and --parallel contradict each other/); assert.doesNotMatch(r.out, /client legs/);
    r = matrix(p, ['--no-forge', '--parallel', '--serial']); assert.equal(r.status, 2, 'in either order');
  } finally { p.done(); }
});

test('1213.5 the driver\'s cap decides: with FORGE_HEAVY_RSS_MB raised the matrix goes parallel BY ITSELF and says it fits; a heavy compressor still goes serial with 2 files per leg and its own first line, and --parallel still wins over it', { skip }, () => {
  const p = projects();
  try {
    let r = matrix(p, ['--no-forge'], { FORGE_HEAVY_RSS_MB: '12288' });
    assert.equal(r.status, 0, r.out + r.err); assert.match(r.out, /^the matrix runs the legs at the same time: the recorded parallel peak \(6626 MB, plus a margin of 300 MB\) fits under the guard's cap of 12288 MB$/m); assert.match(r.out, /client legs: music and lean at the same time/);
    const f = path.join(p.dir, 'vm_stat.txt'); fs.writeFileSync(f, vmStat(8));
    r = matrix(p, ['--no-forge'], { FORGE_HEAVY_RSS_MB: '12288', FORGE_VM_STAT_FILE: f });
    assert.equal(r.status, 0, r.out + r.err); assert.match(r.out.split('\n')[0], /^the memory compressor already holds [\d.]+ GB \(over 5 GB\)/, 'the compressor sentence stays the FIRST line'); assert.match(r.out, /client legs, one after the other \(--serial\)/); assert.match(r.out, /matrix: 2 test files per leg/);
    r = matrix(p, ['--no-forge', '--parallel'], { FORGE_VM_STAT_FILE: f });
    assert.equal(r.status, 0, r.out + r.err); assert.match(r.out.split('\n')[0], /^the memory compressor already holds/); assert.match(r.out, /client legs: music and lean at the same time/, '--parallel is the explicit override');
  } finally { p.done(); }
});

test('1213.6 MECHANISM: the usage text names --parallel, the shell asks mem-plan for the mode (no copy of the rule in the shell), and no limit of the guard is changed by this change', () => {
  const sh = fs.readFileSync(path.resolve(import.meta.dirname, 'drain-matrix.sh'), 'utf8');
  assert.match(sh, /#\s+--parallel\s+#/); assert.match(sh, /--parallel\) PARALLEL=1/); assert.match(sh, /mem-plan\.mjs" mode /);
  assert.ok(!/MATRIX_PARALLEL_PEAK_MB\s*=\s*\d/.test(sh), 'the recorded peak lives in mem-core.mjs, not in the shell');
  const heavy = fs.readFileSync(path.resolve(import.meta.dirname, 'heavy-guard.sh'), 'utf8') + fs.readFileSync(path.resolve(import.meta.dirname, 'heavy-guard.mjs'), 'utf8');
  assert.match(heavy, /6144/, 'the cap is still 6144 MB where it was'); 
});

// ---- 2026-12-19-1215 (the 1213 L47 item 3): with a heavy compressor AND --parallel the first line said "the matrix runs --serial with 2 files per leg" while the legs ran at once ----------------------------------------------------------
test('1215 e: the compressor sentence says what RUNS: serial by itself, or (--parallel) the legs at once with the same 2 files per leg', () => {
  const m = { compressedMb: 8192 };
  assert.equal(compressorSentence(m), 'the memory compressor already holds 8.0 GB (over 5 GB): the matrix runs --serial with 2 files per leg (FORGE_MATRIX_FILE_CONC=<n> chooses another number)', 'the default sentence is unchanged');
  assert.equal(compressorSentence(m, { parallel: false }), compressorSentence(m));
  const p = compressorSentence(m, { parallel: true });
  assert.equal(p, 'the memory compressor already holds 8.0 GB (over 5 GB): --parallel runs the legs at the same time anyway, with 2 files per leg (FORGE_MATRIX_FILE_CONC=<n> chooses another number)');
  assert.doesNotMatch(p, /runs --serial/);
});
test('1215 f: `mem-plan.mjs compressor --parallel 1` prints the --parallel sentence, `--parallel 0` (and none) the serial one, a calm compressor nothing', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vm-1215-')), 'vm_stat.txt'); fs.writeFileSync(f, vmStat(8));
  try {
    const run = (args, env = {}) => spawnSync(process.execPath, [PLAN, 'compressor', ...args], { encoding: 'utf8', env: cleanEnv({ FORGE_VM_STAT_FILE: f, ...env }) });
    assert.match(run(['--parallel', '1']).stdout, /^the memory compressor already holds [\d.]+ GB \(over 5 GB\): --parallel runs the legs at the same time anyway, with 2 files per leg/);
    assert.match(run(['--parallel', '0']).stdout, /: the matrix runs --serial with 2 files per leg/); assert.match(run([]).stdout, /: the matrix runs --serial with 2 files per leg/);
    fs.writeFileSync(f, vmStat(3)); assert.equal(run(['--parallel', '1']).stdout, '', 'a calm compressor: nothing');
  } finally { fs.rmSync(path.dirname(f), { recursive: true, force: true }); }
});
test('1215 g: the matrix with a heavy compressor and --parallel: the FIRST line is the --parallel sentence (it does not say the matrix runs --serial) and the legs run at once with 2 files per leg', { skip }, () => {
  const p = projects();
  try {
    const f = path.join(p.dir, 'vm_stat.txt'); fs.writeFileSync(f, vmStat(8));
    const r = matrix(p, ['--no-forge', '--parallel'], { FORGE_VM_STAT_FILE: f });
    assert.equal(r.status, 0, r.out + r.err);
    assert.match(r.out.split('\n')[0], /^the memory compressor already holds [\d.]+ GB \(over 5 GB\): --parallel runs the legs at the same time anyway, with 2 files per leg/); assert.doesNotMatch(r.out.split('\n')[0], /runs --serial/);
    assert.match(r.out, /client legs: music and lean at the same time/); assert.match(r.out, /matrix: 2 test files per leg/);
  } finally { p.done(); }
});
