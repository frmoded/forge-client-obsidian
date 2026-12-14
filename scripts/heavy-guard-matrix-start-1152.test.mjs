// 2026-12-14-1152 A (the driver, "[5] accept recommendation"): the MATRIX START RULE, and the one retry after a memory stop.
//   Rule: a matrix start (scripts/drain-matrix.sh, through the guard) WAITS up to 15 minutes for the compressed memory to be under 4096 MB, looking every 30 s and printing ONE line a minute; if it is still over, it REFUSES with one sentence that
//   names the level and says "free memory or retry". It is an additional, STRICTER gate for the matrix only: no limit moves (the stop limits and the 6144 MB START limit of heavy-guard.sh stay). After a memory STOP of a matrix at the
//   default limits ONE identical retry is allowed after the same wait; a second stop in a row is reported, not retried.
// These tests run the rule with a fake compressor reader and a fake clock (nothing waits for real), and the real guard process for the wiring.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { matrixStartGate, runWithOneRetry } from './heavy-guard.mjs';
import { DEFAULT_LIMITS, EXIT_REFUSED, EXIT_STOPPED, limitsFromEnv, matrixGateLine, matrixGateRefusal, matrixStartFromEnv } from './heavy-mem-core.mjs';
import { cleanEnv } from './test-support/clean-env.mjs';

const GUARD_MJS = path.resolve(import.meta.dirname, 'heavy-guard.mjs');
const SH = path.resolve(import.meta.dirname, 'heavy-guard.sh');
const MATRIX_SH = path.resolve(import.meta.dirname, 'drain-matrix.sh');

/** A fake machine: `readings` are compressed-memory figures, one per look (the last one repeats); a fake sleep that only counts; the lines printed. */
function fake(readings) {
  let i = 0; const lines = [], slept = [];
  return { lines, slept, readMem: () => ({ compressedMb: readings[Math.min(i++, readings.length - 1)], swapUsedMb: 0, freePct: 80 }), sleep: async (ms) => { if (slept.push(ms) > 1000) throw new Error('the wait did not end'); }, print: (l) => lines.push(l) };
}

test('1152 A.1 the rule starts after a wait: 5000 MB, 5000 MB, then 3000 MB: two sleeps of 30 s, then the matrix starts; the lines are one a minute', async () => {
  const f = fake([5000, 5000, 3000]);
  const r = await matrixStartGate({ env: {}, ...f });
  assert.equal(r.refuse, false);
  assert.deepEqual(f.slept, [30_000, 30_000]);
  assert.equal(f.lines.length, 1, 'two looks of 30 s are one minute: ONE line (the first look prints, the next print is a minute later)');
  assert.match(f.lines[0], /^waiting for the matrix start: compressor 4\.9 GB, matrix start limit 4 GB, 0 of 15 minutes$/);
});

test('1152 A.2 the rule REFUSES when the compressor stays over 4096 MB for the whole 15 minutes: 30 looks, 15 lines (one a minute), ONE sentence that names the level and says "free memory or retry"; no limit moved', async () => {
  const f = fake([5000]);
  const r = await matrixStartGate({ env: {}, ...f });
  assert.equal(r.refuse, true);
  assert.equal(f.slept.length, 30);
  assert.ok(f.slept.every((ms) => ms === 30_000));
  assert.equal(f.lines.length, 15);
  assert.match(f.lines[14], /14 of 15 minutes$/);
  assert.equal(r.text.split('\n').length, 1, 'one sentence, one line');
  assert.match(r.text, /5000 MB/);
  assert.match(r.text, /4096 MB/);
  assert.match(r.text, /free memory or retry/);
  assert.equal(r.text, matrixGateRefusal({ mem: { compressedMb: 5000 }, matrix: matrixStartFromEnv({}) }));
});

test('1152 A.3 a machine already under 4096 MB starts at once: no sleep, no line; exactly 4096 MB is under (the limit is "over"), 4097 MB waits', async () => {
  const a = fake([2000]); assert.equal((await matrixStartGate({ env: {}, ...a })).refuse, false); assert.deepEqual(a.slept, []); assert.deepEqual(a.lines, []);
  const b = fake([4096]); assert.equal((await matrixStartGate({ env: {}, ...b })).refuse, false); assert.deepEqual(b.slept, []);
  const c = fake([4097, 100]); assert.equal((await matrixStartGate({ env: {}, ...c })).refuse, false); assert.deepEqual(c.slept, [30_000]);
});

test('1152 A.4 a compressor the machine did not report never refuses (no vm_stat: not a Mac)', async () => {
  const f = { ...fake([0]), readMem: () => ({ compressedMb: null, swapUsedMb: null, freePct: null }) };
  assert.equal((await matrixStartGate({ env: {}, ...f })).refuse, false); assert.deepEqual(f.slept, []);
});

test('1152 A.5 the two constants are the environment\'s: FORGE_MATRIX_START_WAIT_MIN and FORGE_MATRIX_START_COMPRESSED_MB; a bad value falls back to the default', async () => {
  assert.deepEqual(matrixStartFromEnv({}), { waitMin: 15, compressedMb: 4096 });
  assert.deepEqual(matrixStartFromEnv({ FORGE_MATRIX_START_WAIT_MIN: '2', FORGE_MATRIX_START_COMPRESSED_MB: '3000' }), { waitMin: 2, compressedMb: 3000 });
  assert.deepEqual(matrixStartFromEnv({ FORGE_MATRIX_START_WAIT_MIN: '0' }), { waitMin: 0, compressedMb: 4096 }, 'a wait of 0 is "refuse at once" (as FORGE_MATRIX_WAIT_MIN=0)');
  assert.deepEqual(matrixStartFromEnv({ FORGE_MATRIX_START_WAIT_MIN: 'x', FORGE_MATRIX_START_COMPRESSED_MB: 'x' }), { waitMin: 15, compressedMb: 4096 });
  assert.deepEqual(matrixStartFromEnv({ FORGE_MATRIX_START_WAIT_MIN: '-3', FORGE_MATRIX_START_COMPRESSED_MB: '0' }), { waitMin: 15, compressedMb: 4096 });
  const z = fake([5000]); const zr = await matrixStartGate({ env: { FORGE_MATRIX_START_WAIT_MIN: '0' }, ...z });
  assert.equal(zr.refuse, true); assert.deepEqual(z.slept, [], 'a wait of 0 never sleeps'); assert.deepEqual(z.lines, []);
  const f = fake([3500]);   // over a 3000 MB limit, for 2 minutes
  const r = await matrixStartGate({ env: { FORGE_MATRIX_START_WAIT_MIN: '2', FORGE_MATRIX_START_COMPRESSED_MB: '3000' }, ...f });
  assert.equal(r.refuse, true); assert.equal(f.slept.length, 4); assert.match(r.text, /3500 MB/); assert.match(r.text, /3000 MB/); assert.match(r.text, /after waiting 2 minutes/);
});

test('1152 A.6 the look interval is the guard\'s own (FORGE_HEAVY_WAIT_POLL_MS for tests); the line is still one a MINUTE of waiting, not one a look', async () => {
  const f = fake([5000, 5000, 5000, 5000, 100]);
  const r = await matrixStartGate({ env: { FORGE_HEAVY_WAIT_POLL_MS: '10' }, ...f });
  assert.equal(r.refuse, false); assert.deepEqual(f.slept, [10, 10, 10, 10]); assert.equal(f.lines.length, 1);
});

test('1152 A.7 NO LIMIT MOVED: the start limit, the stop limits and the tree cap are what they were; the matrix gate is separate from limitsFromEnv', () => {
  assert.equal(DEFAULT_LIMITS.compressedRefuseMb, 6144);
  assert.equal(DEFAULT_LIMITS.compressedKillMb, 10240);
  assert.equal(DEFAULT_LIMITS.swapKillMb, 4096);
  assert.equal(DEFAULT_LIMITS.swapRefuseMb, 2048);
  assert.equal(DEFAULT_LIMITS.rssMb, 6144);
  const l = limitsFromEnv({ FORGE_MATRIX_START_COMPRESSED_MB: '1000', FORGE_MATRIX_START_WAIT_MIN: '1' });
  assert.equal(l.compressedRefuseMb, 6144, 'the matrix constants do not change the guard\'s own start limit');
  assert.equal(l.compressedKillMb, 10240);
});

test('1152 A.8 the gate line names the figure over the limit and the minutes; a figure the reading lacks never appears', () => {
  assert.equal(matrixGateLine({ mem: { compressedMb: 5000 }, matrix: { waitMin: 15, compressedMb: 4096 }, elapsedMin: 3 }), 'waiting for the matrix start: compressor 4.9 GB, matrix start limit 4 GB, 3 of 15 minutes');
  assert.equal(matrixGateLine({ mem: { compressedMb: 6144 }, matrix: { waitMin: 15, compressedMb: 4096 }, elapsedMin: 0.5 }), 'waiting for the matrix start: compressor 6 GB, matrix start limit 4 GB, 0.5 of 15 minutes');
});

// ---- the one retry after a memory stop -------------------------------------------------------------------------------------------------------------------------------------------------------------------
const stopped = (extra = {}) => ({ code: EXIT_STOPPED, stopped: true, ...extra }), ok = { code: 0, stopped: false };
function retryFakes(runs, gates = []) {
  let r = 0, g = 0; const lines = [];
  return { lines, calls: { run: () => r, gate: () => g }, runOnce: async () => runs[r++] ?? ok, gate: async () => gates[g++] ?? { refuse: false }, print: (l) => lines.push(l) };
}

test('1152 A.9 a memory STOP then a pass: the matrix is run ONCE MORE, after the same gate (it waited again), and the exit code is the retry\'s; the retry is announced in one line', async () => {
  const f = retryFakes([stopped(), ok]);
  const code = await runWithOneRetry({ ...f, retryAllowed: true });
  assert.equal(code, 0); assert.equal(f.calls.run(), 2); assert.equal(f.calls.gate(), 1, 'the gate of the retry (the first gate is the caller\'s)');
  assert.equal(f.lines.length, 1); assert.match(f.lines[0], /stopped by the memory guard.*one identical retry/i);
});

test('1152 A.10 a SECOND stop in a row is reported, not retried: exit 76 and a line that says forge-core is told', async () => {
  const f = retryFakes([stopped(), stopped(), ok]);
  const code = await runWithOneRetry({ ...f, retryAllowed: true });
  assert.equal(code, EXIT_STOPPED); assert.equal(f.calls.run(), 2, 'never a third run');
  assert.match(f.lines.join('\n'), /twice in a row.*not retried.*report it to forge-core/i);
});

test('1152 A.11 a stop whose retry cannot start (the gate refuses after the wait) exits 75 with the gate\'s sentence; the matrix is not run again', async () => {
  const f = retryFakes([stopped(), ok], [{ refuse: true, text: 'the sentence: free memory or retry' }]);
  const code = await runWithOneRetry({ ...f, retryAllowed: true });
  assert.equal(code, EXIT_REFUSED); assert.equal(f.calls.run(), 1);
  assert.match(f.lines.join('\n'), /the sentence: free memory or retry/);
});

test('1152 A.12 no stop, no retry: a pass, a plain failure (exit 1) and the command\'s OWN exit 76 (not the guard\'s stop) run once and keep their code', async () => {
  for (const first of [ok, { code: 1, stopped: false }, { code: EXIT_STOPPED, stopped: false }]) {
    const f = retryFakes([first, ok]);
    assert.equal(await runWithOneRetry({ ...f, retryAllowed: true }), first.code); assert.equal(f.calls.run(), 1); assert.deepEqual(f.lines, []);
  }
});

test('1152 A.13 retries are for the DEFAULT limits only: with retryAllowed false (a limit was changed by the driver) a stop is just a stop', async () => {
  const f = retryFakes([stopped(), ok]);
  assert.equal(await runWithOneRetry({ ...f, retryAllowed: false }), EXIT_STOPPED); assert.equal(f.calls.run(), 1);
});

// ---- the wiring: the real guard process and the matrix script ------------------------------------------------------------------------------------------------------------------------------------------
function runGuard(args, mem, extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-guard-1152-'));
  try {
    const memFile = path.join(dir, 'mem.json'); fs.writeFileSync(memFile, JSON.stringify(mem));
    const env = cleanEnv({ FORGE_HEAVY_FAKE_MEM: memFile, ...extra }, { keep: [] });
    const r = spawnSync(process.execPath, [GUARD_MJS, ...args], { encoding: 'utf8', env, timeout: 30_000 });
    return { status: r.status, out: r.stdout, err: r.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('1152 A.14 the real guard with --matrix-start-rule: a machine at 5000 MB (over 4096, under the 6144 start limit) is REFUSED after the wait with the sentence, exit 75, and the command never started; WITHOUT the flag the same machine starts (the rule is the matrix\'s only)', () => {
  const marker = path.join(os.tmpdir(), `heavy-guard-1152-marker-${process.pid}`); fs.rmSync(marker, { force: true });
  const cmd = ['--', process.execPath, '-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran')`];
  try {
    const a = runGuard(['--matrix-start-rule', '--what', 'm', ...cmd], { compressedMb: 5000, swapUsedMb: 0, freePct: 80 }, { FORGE_MATRIX_START_WAIT_MIN: '0.02', FORGE_HEAVY_WAIT_POLL_MS: '40' });
    assert.equal(a.status, EXIT_REFUSED); assert.match(a.err, /5000 MB/); assert.match(a.err, /free memory or retry/); assert.equal(fs.existsSync(marker), false, 'the command did not start');
    const b = runGuard(['--what', 'm', ...cmd], { compressedMb: 5000, swapUsedMb: 0, freePct: 80 });
    assert.equal(b.status, 0, b.err); assert.equal(fs.existsSync(marker), true, 'without the flag the machine is under the 6144 MB start limit: it starts');
  } finally { fs.rmSync(marker, { force: true }); }
});

test('1152 A.15 the real guard with the flag and a machine under 4096 MB: starts, exit 0, no waiting line', () => {
  const r = runGuard(['--matrix-start-rule', '--what', 'm', '--', process.execPath, '-e', '0'], { compressedMb: 3000, swapUsedMb: 0, freePct: 80 });
  assert.equal(r.status, 0, r.err); assert.doesNotMatch(r.err, /waiting for the matrix start/);
});

test('1152 A.16 --limits prints the two matrix constants as well (the limits in force)', () => {
  const r = runGuard(['--limits'], {}, { FORGE_MATRIX_START_COMPRESSED_MB: '3333' });
  assert.match(r.out, /^matrixStartWaitMin 15$/m); assert.match(r.out, /^matrixStartCompressedMb 3333$/m);
});

test('1152 A.17 drain-matrix.sh starts its guard WITH the rule (--matrix-start-rule), and the header of heavy-guard.sh documents both constants and the retry', () => {
  const m = fs.readFileSync(MATRIX_SH, 'utf8');
  assert.match(m, /heavy-guard\.sh" --what drain-matrix --matrix-start-rule --rss-mb/);
  const header = fs.readFileSync(SH, 'utf8').split('\n').filter((l) => l.startsWith('#')).join('\n');
  assert.match(header, /matrix start wait\s+15\s*min\s+FORGE_MATRIX_START_WAIT_MIN/);
  assert.match(header, /matrix start: compressed\s+4096\s*MB\s+FORGE_MATRIX_START_COMPRESSED_MB/);
  assert.match(header, /one identical retry/i);
  assert.match(header, /free memory or retry/);
});

test('1152 A.18 heavy-guard.sh passes --matrix-start-rule through to the guard (and it is ignored with the guard off: the lock only)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-guard-1152-sh-'));
  try {
    const memFile = path.join(dir, 'mem.json'); fs.writeFileSync(memFile, JSON.stringify({ compressedMb: 5000, swapUsedMb: 0, freePct: 80 }));
    const env = cleanEnv({ FORGE_HEAVY_FAKE_MEM: memFile, FORGE_HEAVY_GUARD: 'on', FORGE_MATRIX_START_WAIT_MIN: '0.02', FORGE_HEAVY_WAIT_POLL_MS: '40', TMPDIR: dir }, { keep: [] });
    const on = spawnSync('bash', [SH, '--what', 'm', '--matrix-start-rule', '--', process.execPath, '-e', '0'], { encoding: 'utf8', env, timeout: 30_000 });
    assert.equal(on.status, EXIT_REFUSED, on.stderr); assert.match(on.stderr, /free memory or retry/);
    const off = spawnSync('bash', [SH, '--what', 'm', '--matrix-start-rule', '--', process.execPath, '-e', '0'], { encoding: 'utf8', env: { ...env, FORGE_HEAVY_GUARD: 'off' }, timeout: 30_000 });
    assert.equal(off.status, 0, off.stderr);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('1152 A.19 the REAL drain-matrix.sh outside a test run, a fake machine at 5000 MB (under the 6144 MB start limit, over the 4096 MB matrix limit): prints the matrix start waiting line, refuses 75 with the sentence, before any worktree exists', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-guard-1152-matrix-'));
  try {
    const scripts = path.join(fs.realpathSync(dir), 'scripts'); fs.cpSync(path.dirname(MATRIX_SH), scripts, { recursive: true });
    const memFile = path.join(dir, 'mem.json'); fs.writeFileSync(memFile, JSON.stringify({ compressedMb: 5000, swapUsedMb: 0, freePct: 80 }));
    const room = path.join(dir, 'room.json'); fs.writeFileSync(room, JSON.stringify({ availableMb: 9000, freePercent: 60 }));
    const env = cleanEnv({ PROJECTS: path.join(dir, 'projects'), TMPDIR: dir, FORGE_POWER_GUARD: 'off', FORGE_CAFFEINATE: 'off', FORGE_MATRIX_SELF_COPY: 'off', FORGE_HEAVY_GUARD: 'on', FORGE_HEAVY_FAKE_MEM: memFile, FORGE_HEAVY_LOCK: path.join(dir, 'forge-heavy.lock'),
      FORGE_MEM_READ_FILE: room, FORGE_MATRIX_START_WAIT_MIN: '0.02', FORGE_HEAVY_WAIT_POLL_MS: '40' }, { keep: [], drop: ['NODE_TEST_CONTEXT', 'FORGE_MATRIX_WAIT_MIN'] });
    const r = spawnSync('bash', [path.join(scripts, 'drain-matrix.sh'), '--no-forge'], { encoding: 'utf8', timeout: 60_000, env });
    assert.equal(r.status, EXIT_REFUSED, r.stdout + r.stderr);
    assert.match(r.stderr, /waiting for the matrix start: compressor 4\.9 GB, matrix start limit 4 GB, 0 of 0\.02 minutes/);
    assert.match(r.stderr, /the matrix was not started: compressed memory is 5000 MB, over the matrix start limit of 4096 MB.*free memory or retry/);
    assert.doesNotMatch(r.stderr, /memory pressure high, wait/, 'the 6144 MB rule did not refuse: this is the new, stricter gate');
    assert.ok(!fs.readdirSync(dir).some((n) => n.startsWith('drain-matrix.')), 'no worktree directory was made');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// ---- the real guard: a real stop, then the retry --------------------------------------------------------------------------------------------------------------------------------------------------------
/**
 * The guard runs a command that, on each run, pushes the FAKE compressor over the stop limit (11000 MB) and then sleeps: the guard stops it (exit 76 inside). When the guard says the retry is coming, the test brings the fake machine back to 3000 MB (what the driver's
 * freeing memory looks like). `secondRunPasses`: the command's second run exits 0 without pushing the compressor up.
 */
function stopThenRetry({ secondRunPasses }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-guard-1152-retry-'));
  const memFile = path.join(dir, 'mem.json'), runs = path.join(dir, 'runs');
  const mem = (n) => fs.writeFileSync(memFile, JSON.stringify({ compressedMb: n, swapUsedMb: 0, freePct: 80 }));
  mem(1000);
  const cmdSrc = `const fs = require('fs'); const n = fs.existsSync(${JSON.stringify(runs)}) ? Number(fs.readFileSync(${JSON.stringify(runs)}, 'utf8')) : 0; fs.writeFileSync(${JSON.stringify(runs)}, String(n + 1));
    if (n === 1 && ${secondRunPasses}) process.exit(0);
    fs.writeFileSync(${JSON.stringify(memFile)}, JSON.stringify({ compressedMb: 11000, swapUsedMb: 0, freePct: 80 })); setTimeout(() => {}, 30000);`;
  const env = cleanEnv({ FORGE_HEAVY_FAKE_MEM: memFile, FORGE_HEAVY_POLL_MS: '40', FORGE_HEAVY_SYS_MS: '40', FORGE_HEAVY_WAIT_POLL_MS: '40', FORGE_MATRIX_START_WAIT_MIN: '0.1' }, { keep: [] });
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [GUARD_MJS, '--matrix-start-rule', '--what', 'm', '--', process.execPath, '-e', cmdSrc], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '', healed = false;
    child.stderr.on('data', (b) => { err += b; if (!healed && /one identical retry/.test(err)) { healed = true; mem(3000); } });
    const timer = setTimeout(() => child.kill('SIGKILL'), 40_000);
    child.on('exit', (status) => { clearTimeout(timer); const ran = fs.existsSync(runs) ? Number(fs.readFileSync(runs, 'utf8')) : 0; fs.rmSync(dir, { recursive: true, force: true }); resolve({ status, err, ran }); });
  });
}

test('1152 A.20 REAL: the guard stops the matrix (compressor 11000 MB), says one identical retry is coming, waits for the machine, runs it again; the second run passes: exit 0, the command ran twice', async () => {
  const r = await stopThenRetry({ secondRunPasses: true });
  assert.equal(r.status, 0, r.err); assert.equal(r.ran, 2);
  assert.match(r.err, /stopped by the memory guard \(m\)/); assert.match(r.err, /one identical retry/);
  assert.doesNotMatch(r.err, /twice in a row/);
});

test('1152 A.21 REAL: stopped, retried, stopped AGAIN: exit 76, the line "twice in a row ... report it to forge-core", the command ran exactly twice (never a third time)', async () => {
  const r = await stopThenRetry({ secondRunPasses: false });
  assert.equal(r.status, EXIT_STOPPED, r.err); assert.equal(r.ran, 2);
  assert.match(r.err, /twice in a row: not retried\. Report it to forge-core/);
});

test('1152 A.22 REAL: a stop with a LIMIT MOVED by the driver (FORGE_HEAVY_KILL_COMPRESSED_MB set) is not retried: exit 76 after ONE run', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-guard-1152-moved-'));
  try {
    const memFile = path.join(dir, 'mem.json'), runs = path.join(dir, 'runs');
    fs.writeFileSync(memFile, JSON.stringify({ compressedMb: 1000, swapUsedMb: 0, freePct: 80 }));
    const src = `const fs = require('fs'); fs.appendFileSync(${JSON.stringify(runs)}, 'x'); fs.writeFileSync(${JSON.stringify(memFile)}, JSON.stringify({ compressedMb: 11000, swapUsedMb: 0, freePct: 80 })); setTimeout(() => {}, 30000);`;
    const env = cleanEnv({ FORGE_HEAVY_FAKE_MEM: memFile, FORGE_HEAVY_POLL_MS: '40', FORGE_HEAVY_SYS_MS: '40', FORGE_HEAVY_KILL_COMPRESSED_MB: '10500', FORGE_MATRIX_START_WAIT_MIN: '0.1' }, { keep: [] });
    const r = spawnSync(process.execPath, [GUARD_MJS, '--matrix-start-rule', '--what', 'm', '--', process.execPath, '-e', src], { encoding: 'utf8', env, timeout: 40_000 });
    assert.equal(r.status, EXIT_STOPPED, r.stderr); assert.equal(fs.readFileSync(runs, 'utf8'), 'x'); assert.doesNotMatch(r.stderr, /identical retry/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
