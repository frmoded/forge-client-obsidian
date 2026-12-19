// 2026-10-27-0715 — an interrupted drain matrix leaves nothing behind. Measured on 2026-10-27 against the real script and the real repos: Ctrl-C (SIGINT to the process group) left a work directory with 8 git worktrees registered in seven repos,
// and SIGTERM to the script alone (a parent killed, or timing out) left 21 of its 65 processes running (the legs, `npm test`, node test files) as well. Proved here by RUNNING scripts/drain-matrix.sh against the stub projects of
// drain-matrix-parallel.test.mjs, whose test step sleeps, ending it in the middle of that step and looking at the real processes and the real `git worktree list` of every stub repo. Everything this file looks at or kills is a
// descendant of the matrix it started (captured before the signal), or a path under its own private TMPDIR. Skipped (visibly) when forge/.venv is not there, like its sibling.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { CALM_MACHINE, REPOS, SCRIPT, git, powerEnv, projects, skip } from './test-support/matrix-stubs.mjs';
import { cleanEnv } from './test-support/clean-env.mjs';   // 2026-12-10-1138: no FORGE_HEAVY_* of the shell reaches a child

const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function until(cond, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond()) return true; await sleepMs(100); } return cond(); }

function table() {
  return spawnSync('ps', ['-Ao', 'pid,ppid,command'], { encoding: 'utf8' }).stdout.split('\n').slice(1).map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean).map((m) => ({ pid: Number(m[1]), ppid: Number(m[2]), cmd: m[3] }));
}
function descendants(root) {
  const rows = table(), seen = new Set([root]);
  for (let grew = true; grew;) { grew = false; for (const r of rows) if (seen.has(r.ppid) && !seen.has(r.pid)) { seen.add(r.pid); grew = true; } }
  seen.delete(root);
  return rows.filter((r) => seen.has(r.pid));
}
const exited = (child) => child.exitCode !== null || child.signalCode !== null;
const worktrees = (p) => REPOS.map((r) => git(path.join(p.dir, r), 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).length - 1);   // minus the repo itself

/** A `git` for the matrix alone whose `worktree remove` takes this long first (the real git does everything). */
function slowRemoval(dir, seconds) {
  const real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim(), shim = path.join(dir, '.slow-git'); assert.ok(path.isAbsolute(real), 'where is git');
  fs.mkdirSync(shim); fs.writeFileSync(path.join(shim, 'git'), `#!/bin/sh\ncase " $* " in *" worktree remove "*) sleep ${seconds} ;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
  return `${shim}${path.delimiter}${process.env.PATH}`;
}

async function interrupt(how, { slowRemoveSeconds = 0, env = {} } = {}) {
  const p = projects();
  const PATH = slowRemoveSeconds > 0 ? slowRemoval(p.dir, slowRemoveSeconds) : process.env.PATH;
  const calm = path.join(p.dir, '.calm-machine.json'); fs.writeFileSync(calm, JSON.stringify(CALM_MACHINE));       // 2026-11-05-1176: both editions are expected to run AT ONCE; on a thrashing machine the matrix rightly runs them one after the other; 2026-12-19-1213: and since the default is serial now they are asked to with --parallel
  const matrix = spawn('bash', [SCRIPT, '--no-forge', '--parallel'], { cwd: p.client, detached: true, stdio: 'ignore', env: cleanEnv({ PATH, PROJECTS: p.dir, TMPDIR: p.dir, LOGKEEP: p.dir, MARKS: p.marks, TEST_MS: '60000', FORGE_MACHINE_READ_FILE: calm, ...env, ...powerEnv(p.dir) }) });
  const mine = new Map();
  try {
    assert.ok(await until(() => { for (const r of descendants(matrix.pid)) mine.set(r.pid, r.cmd); return [...mine.values()].filter((c) => /scripts\/test\.mjs/.test(c)).length >= 2; }, 120000), 'the matrix never reached its test step (both editions)');
    assert.ok(worktrees(p).some((n) => n > 0), 'the matrix has its worktrees in place before the interruption');
    how(matrix);
    let listedWhileRunning = 0; const listAfterwards = () => { if (!exited(matrix)) listedWhileRunning++; return worktrees(p); };
    // 2026-11-30-1068zz: FIRST the script itself has exited (it removes the worktrees on its way out, with `git worktree remove` / `prune`): only then is nothing changing a repo's .git/worktrees, and a list cannot meet a half-removed one.
    const gone = await until(() => exited(matrix) && [...mine.keys()].every((pid) => !alive(pid)) && listAfterwards().every((n) => n === 0), 60000);
    assert.ok(exited(matrix), 'the matrix script did not exit within 60 s of the signal');
    return { gone, listedWhileRunning, survivors: [...mine.entries()].filter(([pid]) => alive(pid)).map(([pid, c]) => `${pid} ${c.slice(0, 60)}`), worktrees: worktrees(p), workDirs: fs.readdirSync(p.dir).filter((n) => n.startsWith('drain-matrix.')) };
  } finally {
    for (const pid of mine.keys()) { try { process.kill(-pid, 'SIGKILL'); } catch { /* not a leader */ } try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ } }
    try { process.kill(-matrix.pid, 'SIGKILL'); } catch { /* gone */ }
    await sleepMs(300);
    p.done();
  }
}

test('Ctrl-C (SIGINT to the whole process group) stops the legs, removes the worktrees of every repo and the work directory', { skip }, async () => {
  const r = await interrupt((m) => process.kill(-m.pid, 'SIGINT'));
  assert.deepEqual(r.survivors, [], `still running: ${r.survivors}`);
  assert.deepEqual(r.worktrees, REPOS.map(() => 0), 'git worktrees left registered in the repos');
  assert.deepEqual(r.workDirs, [], `work directories left behind: ${r.workDirs}`);
});

test('SIGTERM to the matrix script ALONE (its parent was killed or timed out) stops the legs and everything they started, and removes the worktrees', { skip }, async () => {
  const r = await interrupt((m) => process.kill(m.pid, 'SIGTERM'));
  assert.deepEqual(r.survivors, [], `still running: ${r.survivors}`);
  assert.deepEqual(r.worktrees, REPOS.map(() => 0), 'git worktrees left registered in the repos');
  assert.deepEqual(r.workDirs, [], `work directories left behind: ${r.workDirs}`);
});

// 2026-11-30-1068zz: the reproduction, made certain. In a full run the heavy lock is already held (FORGE_HEAVY_LOCK_HELD), so the matrix does not start itself again under the guard: the process spawned here IS the script that removes the worktrees, and
// it is not among its own descendants. (Run alone it is wrapped, so the script is a descendant and was waited for.) Its `git worktree remove` is slowed, so the time in which a list could meet a half-removed worktree is long: nothing may list in it.
test('the worktrees are listed only after the matrix script has exited, however long its removal takes', { skip }, async () => {
  const r = await interrupt((m) => process.kill(m.pid, 'SIGTERM'), { slowRemoveSeconds: 0.3, env: { FORGE_HEAVY_LOCK_HELD: 'held-by-the-test' } });
  assert.equal(r.listedWhileRunning, 0, `git worktree list ran ${r.listedWhileRunning} time(s) while the script that removes the worktrees was still running`);
  assert.deepEqual(r.worktrees, REPOS.map(() => 0), 'git worktrees left registered in the repos');
  assert.deepEqual(r.survivors, [], `still running: ${r.survivors}`);
});
