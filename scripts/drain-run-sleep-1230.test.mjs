// 2026-12-22-1230 (a, 1225's suggestion): the cap of scripts/dev/drain-run.mjs counted the minutes the Mac SLEPT as running time. 1225's matrix needed three tries because the Mac slept twice and the 40-minute cap killed the run ("killed at 52.87 minutes (cap 40)",
// 1228's first matrix the same way): a sleeping Mac freezes the run, and when it wakes the wrapper's timer finds a wall clock that is minutes ahead. The wrapper now detects the sleep as a JUMP: a tick of its 1 s timer that arrives later than the tick plus
// a threshold (10 s, FORGE_DRAIN_SLEEP_JUMP_S) means the whole process was suspended (the loop of this wrapper does nothing but copy output, so nothing else makes a tick that late); the minutes of the jump are NOT counted against the cap, and the wrapper says
// "drain-run: slept N min". The wall clock against the process's monotonic clock was the first idea, and it does not work on this Mac: Node's process.hrtime here does not stop while the Mac sleeps (measured: 511,288 s since its origin against 511,280 s of wall
// time since boot, after hours of sleep), so the two clocks agree through a sleep; the jump of the tick is the signal that holds on both kinds of monotonic clock. A fake clock (FORGE_DRAIN_CLOCK, a module with `wall()`) stands in for the wall clock.
// The 45-minute memory and heavy-lock pause rule and exit 78 are untouched (scripts/drain-run-1207.test.mjs).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { notCountedText, sleepJumpMs, sleepJumpThresholdMs, sleptLine } from './dev/drain-run-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUN = path.join(ROOT, 'scripts', 'dev', 'drain-run.mjs');
const scratch = () => fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'drain-run-1230-'));
const run = (args, env = {}, timeout = 60000) => spawnSync(process.execPath, [RUN, ...args], { encoding: 'utf8', timeout, env: { ...process.env, FORGE_DRAIN_RETRY_GAP_S: '0.05', FORGE_DRAIN_KILL_GRACE_MS: '300', ...env } });
/** A fake wall clock: the real time plus a skew that jumps by `jumpMin` minutes at the Nth call (a sleep), every call after it counted in. */
function fakeClock(dir, { atCall = 3, jumpMin = 30 } = {}) {
  const file = path.join(dir, 'clock.mjs');
  fs.writeFileSync(file, `let n = 0, skew = 0; export default { wall() { n++; if (n === ${atCall}) skew += ${jumpMin} * 60000; return Date.now() + skew; } };\n`);
  return file;
}
const CAP = ['--cap-min', '0.1'];          // 6 s of RUNNING time; the ticks are 0.6 s

test('1230 a.1 sleepJumpMs: a tick on time (or a few hundred ms late) is not a sleep; a tick 30 minutes late is a sleep of those 30 minutes less the tick; the threshold is 10 s and FORGE_DRAIN_SLEEP_JUMP_S sets it', () => {
  assert.equal(sleepJumpThresholdMs({}), 10000); assert.equal(sleepJumpThresholdMs({ FORGE_DRAIN_SLEEP_JUMP_S: '2' }), 2000); assert.equal(sleepJumpThresholdMs({ FORGE_DRAIN_SLEEP_JUMP_S: 'x' }), 10000);
  assert.equal(sleepJumpMs(1000, 1000, 10000), 0); assert.equal(sleepJumpMs(1900, 1000, 10000), 0, 'a late tick under the threshold'); assert.equal(sleepJumpMs(10900, 1000, 10000), 0, 'just under: 9.9 s extra');
  assert.equal(sleepJumpMs(1000 + 10000, 1000, 10000), 0, 'exactly the threshold is not a sleep'); assert.equal(sleepJumpMs(1000 + 10001, 1000, 10000), 10001, 'just over'); assert.equal(sleepJumpMs(30 * 60000 + 1000, 1000, 10000), 30 * 60000);
  assert.equal(sleepJumpMs(500, 1000, 10000), 0, 'an early tick (a clock set back) is never a sleep'); assert.equal(sleepJumpMs(-5000, 1000, 10000), 0);
});

test('1230 a.2 the words: "slept N min" in the wrapper\'s own line, and the kill message counts the sleep apart from the waits ("not counted: ... of sleep")', () => {
  assert.match(sleptLine(30 * 60000), /^drain-run: slept 30 min\b/); assert.match(sleptLine(90000), /^drain-run: slept 1\.5 min\b/); assert.doesNotMatch(sleptLine(60000), /\n/);
  assert.match(notCountedText({ sleepMin: 12.5 }), /; not counted: 12\.5 minutes of sleep$/);
  assert.match(notCountedText({ memoryMin: 3, lockMin: 2, sleepMin: 1 }), /3 minutes of waiting for memory and 2 minutes of waiting for the heavy lock and 1 minutes of sleep$/);
  assert.equal(notCountedText({ sleepMin: 0.001 }), '', 'under 0.01 minutes: nothing'); assert.equal(notCountedText({}), '');
});

test('1230 a.3 THE WRAPPER: a run of 2 s of running time under a 6 s cap, with a 30-minute sleep in the middle (the fake wall clock jumps), is NOT killed: exit 0, "slept 30 min" said once; without the jump the same wrapper has nothing to say', () => {
  const d = scratch(), clock = fakeClock(d);
  const r = run([...CAP, '--', process.execPath, '-e', 'setTimeout(() => process.exit(0), 2000)'], { FORGE_DRAIN_CLOCK: clock });
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.equal((r.stderr.match(/drain-run: slept 30 min/g) ?? []).length, 1, r.stderr); assert.doesNotMatch(r.stderr, /killed at/);
  const plain = run([...CAP, '--', process.execPath, '-e', 'setTimeout(() => process.exit(0), 2000)']); assert.equal(plain.status, 0); assert.doesNotMatch(plain.stderr, /slept/);
});

test('1230 a.4 a sleep does not hide a real hang: the same jump and a run that goes on for 20 s under the 6 s cap IS killed (exit 77), and the message says the 30 minutes of sleep were not counted', () => {
  const d = scratch(), clock = fakeClock(d);
  const r = run([...CAP, '--', process.execPath, '-e', 'setTimeout(() => {}, 20000)'], { FORGE_DRAIN_CLOCK: clock });
  assert.equal(r.status, 77, r.stdout + r.stderr); assert.match(r.stderr, /drain-run: killed at 0\.\d+ minutes \(cap 0\.1/); assert.match(r.stderr, /not counted: 30 minutes of sleep/); assert.match(r.stderr, /drain-run: slept 30 min/);
});

test('1230 a.5 two sleeps are two lines and both are left out of the cap; the guard output "waiting for memory" still stands the clock still as before', () => {
  const d = scratch(), file = path.join(d, 'clock.mjs');
  fs.writeFileSync(file, `let n = 0, skew = 0; export default { wall() { n++; if (n === 2 || n === 4) skew += 20 * 60000; return Date.now() + skew; } };\n`);
  const r = run([...CAP, '--', process.execPath, '-e', 'setTimeout(() => process.exit(0), 2000)'], { FORGE_DRAIN_CLOCK: file });
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.equal((r.stderr.match(/drain-run: slept 20 min/g) ?? []).length, 2, r.stderr);
  const wait = run([...CAP, '--', process.execPath, '-e', `console.error('heavy-guard: waiting for memory: x'); setTimeout(() => process.exit(0), 4500)`]);
  assert.equal(wait.status, 0, wait.stdout + wait.stderr);
});
