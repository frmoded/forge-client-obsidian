// 2026-12-10-1138: ONE helper builds the env of a child that a heavy or matrix test starts, so no FORGE_HEAVY_* limit or knob of the
// driver's shell (a raised FORGE_HEAVY_COMPRESSED_MB, a fake machine, a report dir) reaches it (the 1133 / 1135 / 1136 findings).
// Part 1 is the property of the helper. Part 2 pins the MECHANISM (this file says so, as the card asks): every child env these test files
// build from the shell goes through cleanEnv(); a `...process.env` copy in them is the original incident. It fails on the files as they were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cleanEnv, NESTING_VARS } from './test-support/clean-env.mjs';

const SHELL = {
  PATH: '/usr/bin', HOME: '/home/x', NODE_TEST_CONTEXT: 'child-v8',
  FORGE_HEAVY_COMPRESSED_MB: '20000', FORGE_HEAVY_KILL_COMPRESSED_MB: '30000', FORGE_HEAVY_SWAP_MB: '9000', FORGE_HEAVY_KILL_SWAP_MB: '9000',
  FORGE_HEAVY_FREE_PCT: '1', FORGE_HEAVY_RSS_MB: '99999', FORGE_HEAVY_WAIT_MIN: '30', FORGE_HEAVY_WAIT_POLL_MS: '5', FORGE_HEAVY_GUARD: 'off',
  FORGE_HEAVY_FAKE_MEM: '/x/over.json', FORGE_HEAVY_REPORT_DIR: '/x/reports', FORGE_HEAVY_SAMPLE_GAP_S: '600', FORGE_HEAVY_SAMPLE_LOG: '/x/s.log',
  FORGE_HEAVY_LOCK: '/x/forge-heavy.lock', FORGE_HEAVY_LOCK_HELD: '4242', FORGE_HEAVY_GUARDED: '4242',
};
const heavyKeys = (env) => Object.keys(env).filter((k) => k.startsWith('FORGE_HEAVY_')).sort();

test('cleanEnv: no FORGE_HEAVY_* limit or knob of the shell is left; the lock-nesting markers stay (a stub matrix inside a guarded run must not wait for its own parent)', () => {
  const env = cleanEnv({}, { base: SHELL });
  assert.deepEqual(heavyKeys(env), [...NESTING_VARS].sort());
  assert.deepEqual(NESTING_VARS, ['FORGE_HEAVY_LOCK', 'FORGE_HEAVY_LOCK_HELD', 'FORGE_HEAVY_GUARDED']);
  assert.equal(env.PATH, '/usr/bin'); assert.equal(env.HOME, '/home/x'); assert.equal(env.NODE_TEST_CONTEXT, 'child-v8');
});

test('cleanEnv: keep: [] drops every FORGE_HEAVY_*; drop: names more to remove; extra wins and may set FORGE_HEAVY_* again; the shell object is not changed', () => {
  const before = JSON.stringify(SHELL);
  const env = cleanEnv({ FORGE_HEAVY_FAKE_MEM: '/t/mem.json', X: '1' }, { base: SHELL, keep: [], drop: ['NODE_TEST_CONTEXT'] });
  assert.deepEqual(heavyKeys(env), ['FORGE_HEAVY_FAKE_MEM']);
  assert.equal(env.FORGE_HEAVY_FAKE_MEM, '/t/mem.json'); assert.equal(env.X, '1'); assert.equal('NODE_TEST_CONTEXT' in env, false);
  assert.equal(JSON.stringify(SHELL), before);
  assert.deepEqual(cleanEnv({}, { base: {} }), {});   // nothing in, nothing out
});

test('cleanEnv: by default it reads process.env (a real shell variable is dropped)', () => {
  process.env.FORGE_HEAVY_COMPRESSED_MB_PROBE_1138 = '1';
  try { assert.equal('FORGE_HEAVY_COMPRESSED_MB_PROBE_1138' in cleanEnv(), false); } finally { delete process.env.FORGE_HEAVY_COMPRESSED_MB_PROBE_1138; }
});

// Part 2. The seven files of the 1136 FEEDBACK, the shared stub matrix, and the two files 1135 / 1136 fixed by hand.
const FILES = ['heavy-lock', 'heavy-mem-report', 'matrix-compressor-default', 'matrix-file-conc', 'drain-matrix-forge-leg', 'drain-matrix-interrupt', 'drain-matrix-self-copy', 'heavy-guard-wiring', 'heavy-guard-wait-mutation']
  .map((n) => `scripts/${n}.test.mjs`).concat(['scripts/test-support/matrix-stubs.mjs']);
const ROOT = path.resolve(import.meta.dirname, '..');

for (const f of FILES) {
  test(`${f}: every child env it builds from the shell goes through cleanEnv (no \`...process.env\` copy, no hand-written FORGE_HEAVY_ prefix loop)`, () => {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.match(src, /\bcleanEnv\(/, 'it does not use cleanEnv');
    assert.deepEqual(src.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /\.\.\.process\.env\b/.test(l)).map(([i]) => i), [], 'lines that still copy process.env');
    assert.equal(/startsWith\('FORGE_HEAVY_'\)/.test(src), false, 'a hand-written FORGE_HEAVY_ loop: use cleanEnv');
  });
}
