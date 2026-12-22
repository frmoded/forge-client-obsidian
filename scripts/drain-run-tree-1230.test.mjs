// 2026-12-22-1230 (c, the driver's addition after 1228's finding): when scripts/dev/drain-run.mjs kills a run at the cap it stops the WHOLE process tree it started, not only the child's process group. 1228's first matrix was killed at the cap (exit 77), but a
// descendant that had made a process group of its own (a test runner, a leg of the matrix) was not in the group the wrapper signalled: its orphan kept running and held the heavy lock until it was stopped by hand (PID 20609). The wrapper now takes a snapshot of the child's
// descendants by parent links BEFORE it signals anything (once a parent dies its children are re-parented to launchd and the link is gone), freezes them, and ends every one of them with the group.
// HOW THIS IS TESTED WITHOUT KILLING REAL PROCESSES: the only processes here are sleepers this test starts itself (`node -e` loops that do nothing and exit by themselves after 60 s); the "grandchild" opens its own process group on purpose (detached: true), the escape that 1228 met.
// The assertion reads whether that sleeper's PID is still alive after the wrapper has gone; whatever survives is ended by the test's own `finally`, by the PID it recorded, never by a name pattern. No process of the matrix, the guard or the driver is touched.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { descendantsOf, parsePsRows } from './dev/drain-run-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUN = path.join(ROOT, 'scripts', 'dev', 'drain-run.mjs');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scratch = () => fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'drain-run-tree-1230-'));

test('1230 c.1 parsePsRows and descendantsOf: the whole subtree of a pid by parent links (children, grandchildren, any depth), never the pid itself, never a sibling, safe on a cycle or an unknown pid', () => {
  const rows = parsePsRows('  10     1\n  20    10\n  21    10\n  30    20\n  31    30\n  40     1\n  41    40\n 999   999\nnot a row\n');
  assert.deepEqual(rows.get(20), 10); assert.equal(rows.size, 8);
  assert.deepEqual(descendantsOf(10, rows).sort((a, b) => a - b), [20, 21, 30, 31]);
  assert.deepEqual(descendantsOf(40, rows), [41]); assert.deepEqual(descendantsOf(31, rows), []); assert.deepEqual(descendantsOf(12345, rows), []);
  assert.deepEqual(descendantsOf(999, rows), [], 'a process that is its own parent is no loop');
});

test('1230 c.2 THE WRAPPER: a child whose grandchild opens its OWN process group and goes on sleeping is killed at the cap with the grandchild, and the child too; exit 77', async () => {
  const d = scratch(), pidFile = path.join(d, 'grandchild.pid'); let gpid = null;
  const grand = `setTimeout(() => {}, 60000)`;
  const child = `const { spawn } = require('node:child_process'); const fs = require('node:fs');
    const g = spawn(process.execPath, ['-e', ${JSON.stringify(grand)}], { detached: true, stdio: 'ignore' }); g.unref(); fs.writeFileSync(${JSON.stringify(pidFile)}, String(g.pid)); setTimeout(() => {}, 60000);`;
  try {
    const r = spawnSync(process.execPath, [RUN, '--cap-min', '0.05', '--', process.execPath, '-e', child], { encoding: 'utf8', timeout: 60000, env: { ...process.env, FORGE_DRAIN_KILL_GRACE_MS: '300', FORGE_DRAIN_RETRY_GAP_S: '0.05' } });
    assert.equal(r.status, 77, r.stdout + r.stderr); assert.match(r.stderr, /drain-run: killed at/);
    gpid = Number(fs.readFileSync(pidFile, 'utf8')); assert.ok(gpid > 1, 'the grandchild recorded its pid');
    await sleep(500);
    assert.equal(alive(gpid), false, `the grandchild ${gpid} (own process group) survived the kill at the cap`);
  } finally { if (gpid && alive(gpid)) { try { process.kill(gpid, 'SIGKILL'); } catch { /* gone */ } } fs.rmSync(d, { recursive: true, force: true }); }
});

test('1230 c.3 a command that finishes by itself exits with its own status (0) and says nothing about killing or a tree: the snapshot is taken only when the wrapper itself stops a run', () => {
  const r = spawnSync(process.execPath, [RUN, '--cap-min', '0.5', '--', process.execPath, '-e', 'process.exit(0)'], { encoding: 'utf8', timeout: 30000 });
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.doesNotMatch(r.stderr, /killed|tree/);
});

test('1230 c.4 two levels down and deaf to SIGTERM: child -> middle (own group) -> deep sleeper (own group, ignores SIGTERM) is still gone after the cap kill, because the tree snapshot reaches every depth and the wrapper ends it with SIGKILL after the grace', async () => {
  const d = scratch(), pidFile = path.join(d, 'deep.pid'); let dpid = null;
  const deep = `process.on('SIGTERM', () => {}); setTimeout(() => {}, 60000)`;
  const middle = `const { spawn } = require('node:child_process'); const fs = require('node:fs');
    const g = spawn(process.execPath, ['-e', ${JSON.stringify(deep)}], { detached: true, stdio: 'ignore' }); g.unref(); fs.writeFileSync(${JSON.stringify(pidFile)}, String(g.pid)); setTimeout(() => {}, 60000);`;
  const child = `const { spawn } = require('node:child_process'); const m = spawn(process.execPath, ['-e', ${JSON.stringify(middle)}], { detached: true, stdio: 'ignore' }); m.unref(); setTimeout(() => {}, 60000);`;
  try {
    const r = spawnSync(process.execPath, [RUN, '--cap-min', '0.08', '--', process.execPath, '-e', child], { encoding: 'utf8', timeout: 60000, env: { ...process.env, FORGE_DRAIN_KILL_GRACE_MS: '300', FORGE_DRAIN_RETRY_GAP_S: '0.05' } });
    assert.equal(r.status, 77, r.stdout + r.stderr);
    dpid = Number(fs.readFileSync(pidFile, 'utf8')); assert.ok(dpid > 1, 'the deep sleeper recorded its pid');
    await sleep(500);
    assert.equal(alive(dpid), false, `the deep sleeper ${dpid} (own group, ignores SIGTERM) survived the kill at the cap`);
  } finally { if (dpid && alive(dpid)) { try { process.kill(dpid, 'SIGKILL'); } catch { /* gone */ } } fs.rmSync(d, { recursive: true, force: true }); }
});
