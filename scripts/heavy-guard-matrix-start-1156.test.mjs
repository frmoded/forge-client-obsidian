// 2026-12-15-1156 (the driver, "[3] raise it to 5120"): the DEFAULT of the matrix start rule's compressed-memory limit was 5120 MB (4096 MB before, 1152 A); since 2026-12-30-1331-3 (deliberate, the driver) it is 7168 MB, and the guard's own start limit 8192 MB.
//   A matrix start at 5000 MB runs at once; at 7270 MB it waits (looking every 30 s) and then refuses with exit 75. ONLY the start default moves: the stop limits
//   (compressed 10240 MB, swap 4096 MB, tree 6144 MB) and the guard's own start limit (8192 MB) stay, and so does the wait (15 minutes).
// Fake compressor and fake clock for the rule; the real guard process for the wiring (a fake machine file, nothing waits for real).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { matrixStartGate } from './heavy-guard.mjs';
import { DEFAULT_LIMITS, DEFAULT_MATRIX_START, EXIT_REFUSED, matrixStartFromEnv } from './heavy-mem-core.mjs';
import { cleanEnv } from './test-support/clean-env.mjs';

const GUARD_MJS = path.resolve(import.meta.dirname, 'heavy-guard.mjs');

function fake(readings) {
  let i = 0; const lines = [], slept = [];
  return { lines, slept, readMem: () => ({ compressedMb: readings[Math.min(i++, readings.length - 1)], swapUsedMb: 0, freePct: 80 }), sleep: async (ms) => { if (slept.push(ms) > 1000) throw new Error('the wait did not end'); }, print: (l) => lines.push(l) };
}

function runGuard(args, mem, extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-guard-1156-'));
  try {
    const memFile = path.join(dir, 'mem.json'); fs.writeFileSync(memFile, JSON.stringify(mem));
    const env = cleanEnv({ FORGE_HEAVY_FAKE_MEM: memFile, ...extra }, { keep: [] });
    const r = spawnSync(process.execPath, [GUARD_MJS, ...args], { encoding: 'utf8', env, timeout: 30_000 });
    return { status: r.status, out: r.stdout, err: r.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('1156 A.1 the default matrix start limit is 7168 MB (the table, the env reader and --limits agree), the wait is still 15 minutes', () => {
  assert.equal(DEFAULT_MATRIX_START.compressedMb, 7168);
  assert.equal(DEFAULT_MATRIX_START.waitMin, 15);
  assert.deepEqual(matrixStartFromEnv({}), { waitMin: 15, compressedMb: 7168 });
  assert.deepEqual(matrixStartFromEnv({ FORGE_MATRIX_START_COMPRESSED_MB: 'x' }), { waitMin: 15, compressedMb: 7168 }, 'a bad value falls back to the NEW default');
  assert.deepEqual(matrixStartFromEnv({ FORGE_MATRIX_START_COMPRESSED_MB: '3000' }), { waitMin: 15, compressedMb: 3000 }, 'the variable still wins');
  const r = runGuard(['--limits'], {});
  assert.match(r.out, /^matrixStartCompressedMb 7168$/m);
});

test('1156 A.2 a start at 5000 MB runs at once (no sleep, no line); exactly 7168 MB is under (the limit is "over"); 7169 MB waits', async () => {
  const a = fake([5000]); assert.equal((await matrixStartGate({ env: {}, ...a })).refuse, false); assert.deepEqual(a.slept, []); assert.deepEqual(a.lines, []);
  const b = fake([7168]); assert.equal((await matrixStartGate({ env: {}, ...b })).refuse, false); assert.deepEqual(b.slept, []);
  const c = fake([7169, 100]); assert.equal((await matrixStartGate({ env: {}, ...c })).refuse, false); assert.deepEqual(c.slept, [30_000]);
});

test('1156 A.3 at 7270 MB the start waits the whole 15 minutes (30 looks, 15 lines) and then refuses with ONE sentence that names 7270 MB and the 7168 MB limit', async () => {
  const f = fake([7270]);
  const r = await matrixStartGate({ env: {}, ...f });
  assert.equal(r.refuse, true);
  assert.equal(f.slept.length, 30); assert.equal(f.lines.length, 15);
  assert.equal(r.text.split('\n').length, 1);
  assert.match(r.text, /7270 MB/); assert.match(r.text, /7168 MB/); assert.match(r.text, /free memory or retry/);
});

test('1156 A.4 the real guard with --matrix-start-rule: 5000 MB starts (exit 0, no waiting line); 7270 MB is REFUSED after the wait, exit 75, the command never started', () => {
  const marker = path.join(os.tmpdir(), `heavy-guard-1156-marker-${process.pid}`); fs.rmSync(marker, { force: true });
  const cmd = ['--', process.execPath, '-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran')`];
  try {
    const ok = runGuard(['--matrix-start-rule', '--what', 'm', ...cmd], { compressedMb: 5000, swapUsedMb: 0, freePct: 80 }, { FORGE_MATRIX_START_WAIT_MIN: '0.02', FORGE_HEAVY_WAIT_POLL_MS: '40' });
    assert.equal(ok.status, 0, ok.err); assert.doesNotMatch(ok.err, /waiting for the matrix start/); assert.equal(fs.existsSync(marker), true, 'the command ran'); fs.rmSync(marker, { force: true });
    const no = runGuard(['--matrix-start-rule', '--what', 'm', ...cmd], { compressedMb: 7270, swapUsedMb: 0, freePct: 80 }, { FORGE_MATRIX_START_WAIT_MIN: '0.02', FORGE_HEAVY_WAIT_POLL_MS: '40' });
    assert.equal(no.status, EXIT_REFUSED); assert.match(no.err, /7270 MB/); assert.match(no.err, /7168 MB/); assert.match(no.err, /free memory or retry/); assert.equal(fs.existsSync(marker), false, 'the command did not start');
  } finally { fs.rmSync(marker, { force: true }); }
});

test('1156 A.5 NO KILL LIMIT MOVED: stop compressed 10240, swap 4096, tree 6144, the guard\'s own start limit 8192 and swap start 2048 are as they were', () => {
  assert.equal(DEFAULT_LIMITS.compressedKillMb, 10240);
  assert.equal(DEFAULT_LIMITS.swapKillMb, 4096);
  assert.equal(DEFAULT_LIMITS.rssMb, 6144);
  assert.equal(DEFAULT_LIMITS.compressedRefuseMb, 8192);
  assert.equal(DEFAULT_LIMITS.swapRefuseMb, 2048);
  assert.ok(DEFAULT_MATRIX_START.compressedMb < DEFAULT_LIMITS.compressedRefuseMb, 'the matrix rule stays the stricter gate: under the guard\'s own start limit');
});

test('1156 A.6 every place that WRITES the start default says 7168: the constant\'s comment, the heavy-guard.sh header row and sentence, the drain-matrix.sh comment, the heavy-guard.mjs comment', () => {
  const read = (f) => fs.readFileSync(path.resolve(import.meta.dirname, f), 'utf8');
  const core = read('heavy-mem-core.mjs');
  assert.match(core, /compressedMb: 7168,\s+\/\/ FORGE_MATRIX_START_COMPRESSED_MB/);
  const header = read('heavy-guard.sh').split('\n').filter((l) => l.startsWith('#')).join('\n');
  assert.match(header, /matrix start: compressed\s+7168\s*MB\s+FORGE_MATRIX_START_COMPRESSED_MB/);
  assert.match(header, /compressed memory to be at or under 7168 MB/);
  assert.match(read('drain-matrix.sh'), /at or under 7168 MB \(FORGE_MATRIX_START_COMPRESSED_MB\)/);
  assert.match(read('heavy-guard.mjs'), /FORGE_MATRIX_START_COMPRESSED_MB \(7168\)/);
});
