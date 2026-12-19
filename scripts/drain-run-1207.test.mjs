// 2026-12-19-1207 (driver, 2026-12-18, "[11] accept recommendation": the question C2 of 1195's FEEDBACK): the cap of scripts/dev/drain-run.mjs counted the time a run spent WAITING FOR THE HEAVY LOCK (another session's run held it), so a circle measure was killed at its 20.01 minutes
// and restarted with --cap-min 30. The clock now stands still while the guard output says `heavy-lock: waiting` (printed ONCE per holder by scripts/dev/heavy-lock.mjs, which now also says `heavy-lock: acquired after N s` when the wait is over), exactly as it does for "waiting for memory"
// and "waiting for the matrix start"; the wrapper logs the pause ("drain-run: cap paused N s: heavy lock"); a pause that never ends is bounded by the silent-retry budget (--retry-min, 45 in a drain; 45 without it): then it gives up and asks the driver ONE question (exit 78).
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { lockGiveUpText, lockHolderLine, lockPauseBudgetMin, lockWaitEvent, notCountedText, pauseLine } from './dev/drain-run-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUN = path.join(ROOT, 'scripts', 'dev', 'drain-run.mjs'), LOCK = path.join(ROOT, 'scripts', 'dev', 'heavy-lock.mjs');
const scratch = () => fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'drain-run-1207-'));
const run = (args, env = {}, timeout = 60000) => spawnSync(process.execPath, [RUN, ...args], { encoding: 'utf8', timeout, env: { ...process.env, FORGE_DRAIN_RETRY_GAP_S: '0.05', FORGE_DRAIN_KILL_GRACE_MS: '300', FORGE_DRAIN_WAIT_WINDOW_S: '0.3', ...env } });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const waitGone = async (pid, ms = 4000) => { const t = Date.now(); while (alive(pid) && Date.now() - t < ms) await new Promise((r) => setTimeout(r, 50)); return !alive(pid); };
const WAITING = `console.error('heavy-lock: waiting - matrix (pid 4242, running 60 s) holds /x/forge-heavy.lock; "measure" starts when it is done');`;
const CAP = ['--cap-min', '0.02'];          // 1.2 s

test('1207 1: a run that waits for the heavy lock LONGER THAN THE CAP is not killed: it said `heavy-lock: waiting` once (the real shape), stayed silent 3.5 s, said `acquired`, and finished; the wrapper logs the pause', () => {
  const script = `${WAITING} setTimeout(() => { console.error('heavy-lock: acquired after 4 s'); setTimeout(() => process.exit(0), 200); }, 3500)`;
  const t0 = Date.now(); const r = run([...CAP, '--', process.execPath, '-e', script]);
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.ok(Date.now() - t0 > 3500, 'it did wait');
  assert.match(r.stderr, /drain-run: cap paused \d+(\.\d)? s: heavy lock/); assert.doesNotMatch(r.stderr, /killed at/);
});

test('1207 2: the same with a guard that repeats its line every 500 ms for 3.5 s and then exits: not killed, the pause is logged once', () => {
  const script = `let i = 0; const t = setInterval(() => { ${WAITING} if (++i >= 7) { clearInterval(t); process.exit(0); } }, 500)`;
  const r = run([...CAP, '--', process.execPath, '-e', script]);
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.equal(r.stderr.split('\n').filter((l) => /cap paused/.test(l)).length, 1, 'one pause line for one wait');
});

test('1207 3: the same child SILENT (it never says it waits) for longer than the cap IS killed at the cap, as before (exit 77, no pause line)', () => {
  const r = run([...CAP, '--', process.execPath, '-e', 'setTimeout(() => process.exit(0), 6000)']);
  assert.equal(r.status, 77, r.stdout + r.stderr); assert.match(r.stderr, /killed at 0\.0[0-9]* minutes \(cap 0\.02/); assert.doesNotMatch(r.stderr, /cap paused/);
});

test('1207 4: the wait ENDS with the lock: a run that waited 2 s, said `acquired` and then hangs is killed 1.2 s of RUNNING time later, and the message says how long it did not count', () => {
  const script = `${WAITING} setTimeout(() => { console.error('heavy-lock: acquired after 2 s'); setInterval(() => {}, 1000); }, 2000)`;
  const t0 = Date.now(); const r = run([...CAP, '--', process.execPath, '-e', script]); const ms = Date.now() - t0;
  assert.equal(r.status, 77, r.stdout + r.stderr); assert.ok(ms > 3000, `not killed while it waited (took ${ms} ms)`);
  assert.match(r.stderr, /killed at 0\.0[0-9]* minutes \(cap 0\.02; not counted: 0\.0[0-9]* minutes of waiting for the heavy lock\)/); assert.match(r.stderr, /cap paused \d+(\.\d)? s: heavy lock/);
});

test('1207 5: the memory wait and the lock wait are told apart: a run that waits for memory (3 s) still says "waiting for memory" in the kill message and never "heavy lock"', () => {
  const script = `let i = 0; const t = setInterval(() => { console.error('waiting for memory: compressor 6.4 GB, limit 6 GB, ' + (++i) + ' of 20 minutes'); if (i >= 15) { clearInterval(t); setInterval(() => {}, 1000); } }, 200)`;
  const r = run(['--cap-min', '0.03', '--', process.execPath, '-e', script]);
  assert.equal(r.status, 77, r.stdout + r.stderr); assert.match(r.stderr, /not counted: 0\.0[0-9]* minutes of waiting for memory\)/); assert.doesNotMatch(r.stderr, /heavy lock|cap paused/);
});

test('1207 6: a pause that never ends is bounded by the silent-retry budget: with --retry-min 0.03 a run that says it waits and then says nothing is stopped at 1.8 s with the whole process group, exit 78, ONE paragraph that asks the driver ONE question, and no retry', async () => {
  const d = scratch(), pids = path.join(d, 'pids.txt');
  const script = `require('fs').writeFileSync(${JSON.stringify(pids)}, String(process.pid)); const c = require('child_process').spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore' }); require('fs').appendFileSync(${JSON.stringify(pids)}, ' ' + c.pid); ${WAITING} setInterval(() => {}, 1000)`;
  const t0 = Date.now(); const r = run(['--cap-min', '5', '--retry-min', '0.03', '--', process.execPath, '-e', script]); const ms = Date.now() - t0;
  assert.equal(r.status, 78, r.stdout + r.stderr); assert.ok(ms > 1500 && ms < 20000, `stopped at the budget, not before and not never (${ms} ms)`);
  assert.match(r.stderr, /gave up after 0\.03 minutes of waiting for the heavy lock/); assert.match(r.stderr, /ask the driver/i); assert.doesNotMatch(r.stderr, /killed at|retry \d/);
  assert.equal(r.stderr.split('\n').filter((l) => /gave up/.test(l)).length, 1, 'one paragraph');
  const [a, b] = fs.readFileSync(pids, 'utf8').split(' ').map(Number); assert.ok(await waitGone(a) && await waitGone(b), 'the child and its grandchild are gone'); fs.rmSync(d, { recursive: true, force: true });
});

test('1207 7: the budget counts the PAUSES of the whole invocation, not the run time: two waits of 1.2 s each in one run (a chain with two heavy steps, 0.5 s of running between them) are under 0.05 minutes (3 s) together and finish; the clock stood still for both', () => {
  const script = `${WAITING} setTimeout(() => { console.error('heavy-lock: acquired after 1 s'); setTimeout(() => { ${WAITING} setTimeout(() => { console.error('heavy-lock: acquired after 1 s'); process.exit(0); }, 1200); }, 500); }, 1200)`;          // 0.5 s of running between the waits: under the 1.2 s cap
  const r = run(['--cap-min', '0.02', '--retry-min', '0.05', '--', process.execPath, '-e', script]);
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.equal(r.stderr.split('\n').filter((l) => /cap paused/.test(l)).length, 2, 'two pauses, two lines');
});

test('1207 8: THE REAL LOCK: another holder keeps scripts/dev/heavy-lock.mjs busy for 3.5 s; a run through the wrapper that waits for it (longer than its 1.2 s cap) takes the lock, runs and exits 0, with the pause in the log', async () => {
  const d = scratch(), env = { ...process.env, FORGE_HEAVY_LOCK: path.join(d, 'forge-heavy.lock') };
  const holder = spawn(process.execPath, [LOCK, 'run', '--what', 'holder', '--', process.execPath, '-e', 'setTimeout(() => {}, 3500)'], { env, stdio: 'ignore' });
  for (let i = 0; i < 100 && !fs.existsSync(env.FORGE_HEAVY_LOCK); i++) await new Promise((r) => setTimeout(r, 50));
  assert.ok(fs.existsSync(env.FORGE_HEAVY_LOCK), 'the holder has the lock');
  const r = await new Promise((resolve) => { let out = ''; const c = spawn(process.execPath, [RUN, ...CAP, '--', process.execPath, LOCK, 'run', '--what', 'measure', '--', process.execPath, '-e', 'setTimeout(() => {}, 300)'], { env: { ...env, FORGE_DRAIN_WAIT_WINDOW_S: '0.3' }, stdio: ['ignore', 'pipe', 'pipe'] }); c.stdout.on('data', (b) => { out += b; }); c.stderr.on('data', (b) => { out += b; }); c.on('exit', (code) => resolve({ code, out })); });
  assert.equal(r.code, 0, r.out); assert.match(r.out, /heavy-lock: waiting - holder/); assert.match(r.out, /heavy-lock: acquired after \d+ s/); assert.match(r.out, /drain-run: cap paused \d+(\.\d)? s: heavy lock/);
  assert.ok(await waitGone(holder.pid), 'the holder is gone'); fs.rmSync(d, { recursive: true, force: true });
});

test('1207 9: lockWaitEvent reads the real lines of heavy-lock.mjs: waiting = wait, acquired / gave up = over, the LAST event of a chunk wins, anything else (the memory wait included) is null', () => {
  const W = 'heavy-lock: waiting - matrix (pid 4242, running 60 s) holds /x/forge-heavy.lock; "measure" starts when it is done';
  assert.equal(lockWaitEvent(W), 'wait'); assert.equal(lockWaitEvent(`${W}\n`), 'wait'); assert.equal(lockWaitEvent('  heavy-lock: waiting - x'), 'wait', 'leading spaces');
  assert.equal(lockWaitEvent('heavy-lock: acquired after 4 s'), 'over'); assert.equal(lockWaitEvent('heavy-lock: gave up after 20 s waiting for mutation pass (pid 1)'), 'over');
  assert.equal(lockWaitEvent(`${W}\nheavy-lock: acquired after 4 s\n`), 'over', 'waiting then acquired in one chunk'); assert.equal(lockWaitEvent(`heavy-lock: acquired after 4 s\n${W}`), 'wait', 'a second holder after the first');
  for (const other of ['', null, undefined, 'waiting for memory: compressor 6.4 GB', 'waiting for the matrix start: x', 'heavy-lock: taking over a STALE lock (x)', 'the heavy-lock: waiting is a word in a sentence', 'heavy-lock: waitingroom', 'heavy-lock: acquired', 'heavy-lock: could not start x']) assert.equal(lockWaitEvent(other), null, String(other));
});

test('1207 10: the budget is the retry budget, 45 minutes when there is none; the pause line, the "not counted" text (memory keeps its wording, the lock has its own, both are joined, under 0.01 minutes nothing) and the give-up paragraph', () => {
  assert.equal(lockPauseBudgetMin(45), 45); assert.equal(lockPauseBudgetMin(0.03), 0.03); assert.equal(lockPauseBudgetMin(0), 45); assert.equal(lockPauseBudgetMin(-1), 45);
  assert.equal(pauseLine(12), 'drain-run: cap paused 12 s: heavy lock'); assert.equal(pauseLine(3.04), 'drain-run: cap paused 3 s: heavy lock'); assert.equal(pauseLine(3.26), 'drain-run: cap paused 3.3 s: heavy lock'); assert.equal(pauseLine(-2), 'drain-run: cap paused 0 s: heavy lock');
  assert.equal(notCountedText({ memoryMin: 0.05 }), '; not counted: 0.05 minutes of waiting for memory'); assert.equal(notCountedText({ lockMin: 1.234 }), '; not counted: 1.23 minutes of waiting for the heavy lock');
  assert.equal(notCountedText({ memoryMin: 2, lockMin: 3 }), '; not counted: 2 minutes of waiting for memory and 3 minutes of waiting for the heavy lock');
  assert.equal(notCountedText({ memoryMin: 0.0099, lockMin: 0.0099 }), ''); assert.equal(notCountedText({}), ''); assert.equal(notCountedText({ memoryMin: 0.01 }), '; not counted: 0.01 minutes of waiting for memory'); assert.equal(notCountedText({ lockMin: 0.01 }), '; not counted: 0.01 minutes of waiting for the heavy lock', 'the boundary is inclusive for the lock too');
  const t = lockGiveUpText({ budgetMin: '45', last: 'heavy-lock: waiting - matrix (pid 4242) holds /x; "measure" starts when it is done' });
  assert.match(t, /^drain-run: gave up after 45 minutes of waiting for the heavy lock \(heavy-lock: waiting - matrix \(pid 4242\)/); assert.match(t, /ask the driver ONE question/); assert.equal(t.split('\n').length, 1, 'one paragraph, one line');
  assert.equal(lockHolderLine('a\nheavy-lock: waiting - first\nb\n  heavy-lock: waiting - second  \nc'), 'heavy-lock: waiting - second'); assert.equal(lockHolderLine('nothing here'), ''); assert.equal(lockHolderLine(undefined), '');
});
