#!/usr/bin/env node
// 2026-11-20-1001z - the guard behind scripts/heavy-guard.sh (read its header: what it does, the numbers, the exit codes). This file is the part that runs a command: it refuses to start it on a machine under memory pressure, and while it runs
// kills its WHOLE process tree when the tree, the memory compressor or the swap pass their limits. The lock is taken by heavy-guard.sh (scripts/dev/heavy-lock.mjs), not here.
//   node scripts/heavy-guard.mjs [--what <label>] [--rss-mb <n>] [--wait-minutes <n>] [--matrix-start-rule] -- <command...>
//   node scripts/heavy-guard.mjs --limits       the limits in force (defaults and what the environment changes), one per line
// As a module it gives the in-process tools (the real-Chrome helper, `npm test`'s runner, the mutation runner) the same three questions: `guardEnabled`, `checkStart`, and `createGuard` (heavy-mem-core.mjs) fed with a process table they already have.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { runAsEntry } from './dev/is-main.mjs';
import { killTree } from './dev/proc-tree.mjs';
import { DEFAULT_LIMITS, EXIT_REFUSED, EXIT_STOPPED, alsoRunning, alsoRunningLine, createGuard, limitsFromEnv, matrixGateLine, matrixGateRefusal, matrixStartFromEnv, refusalReasons, refusalText, sampleLogPoints, swapNeedsHistory, swapStartLine, swapTrend, treeRows, waitingLine } from './heavy-mem-core.mjs';
import { readMachine, readProcesses, readProcessesForNaming } from './heavy-mem-read.mjs';
import { beginWait, figures, noteEvent } from './mem-wait-state.mjs';

/**
 * Is the guard on? FORGE_HEAVY_GUARD=off: no. =on: yes. Otherwise (auto) yes, EXCEPT inside a test run (NODE_TEST_CONTEXT): the tests of the matrix, of the runners and of the mutation tool start these tools on scratch projects, and a guard that
 * refused them on a busy machine would make a test depend on the weather. The guard's own tests say FORGE_HEAVY_GUARD=on.
 */
export function guardEnabled(env = process.env) {
  const v = (env.FORGE_HEAVY_GUARD ?? 'auto').toLowerCase();
  if (v === 'off') return false;
  if (v === 'on') return true;
  return !env.NODE_TEST_CONTEXT;
}

/**
 * Should a tool that guards ITSELF (the real-Chrome helper, `npm test`'s runner, the mutation runner) do it now? When the guard is enabled AND no guard is already around it: heavy-guard.mjs marks everything it starts with FORGE_HEAVY_GUARDED, so a tool
 * started under it (the matrix's legs run `npm test`) does not watch the same tree a second time.
 */
export const guardWanted = (env = process.env) => guardEnabled(env) && !env.FORGE_HEAVY_GUARDED;

/**
 * 2026-11-26-1042z: the sampler file named by FORGE_HEAVY_SAMPLE_LOG (scripts/dev/sample-memory.sh writes only where its command line says, so there is no default): its last 64 KB as text; '' when none is named or it cannot be read.
 */
export function readSampleLog(env = process.env) {
  const file = env.FORGE_HEAVY_SAMPLE_LOG;
  if (!file) return '';
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size, buf = Buffer.alloc(Math.min(size, 65_536));
    const read = fs.readSync(fd, buf, 0, buf.length, size - buf.length);
    return buf.toString('utf8', 0, read);
  } catch { return ''; } finally { if (fd !== undefined) fs.closeSync(fd); }
}
const sleepBlocking = (ms) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

/** The first reading of a start; `gapMs` above 0 means: swap is over its level and a second reading is needed that much later (2026-11-26-1042z). */
function firstLook({ env, rssMb, readMem, now }) {
  const limits = limitsFromEnv(env, { rssMb });
  const mem = readMem();
  return { limits, mem, atMs: now(), gapMs: swapNeedsHistory(mem, limits) ? Math.round(limits.sampleGapS * 1000) : 0 };
}
/** The verdict on the reading(s). The LATEST figure of each kind is judged; one the second reading did not give keeps the first one's (so a second reading that fails never lets a level through). */
function judge(look, second, { env, what, readRows, readLog, exclude, print }) {
  const { limits } = look;
  let { mem } = look, trend;
  if (second !== null) {
    trend = swapTrend({ first: look.mem, second, gapS: look.gapMs / 1000, atMs: look.atMs, logPoints: sampleLogPoints(readLog(env)) }, limits);
    if (trend.growMb === null) trend.why = `${env.FORGE_HEAVY_SAMPLE_LOG ? `${env.FORGE_HEAVY_SAMPLE_LOG} has fewer than 2 samples in the last ${limits.swapWindowS} s` : 'FORGE_HEAVY_SAMPLE_LOG is not set'} and the second reading gave no swap figure`;
    mem = { ...mem, ...Object.fromEntries(Object.entries(second).filter(([, v]) => v !== null && v !== undefined)) };
  }
  const reasons = refusalReasons(mem, limits, trend);
  if (reasons.length === 0) {
    if (trend && mem.swapUsedMb > limits.swapRefuseMb) print(swapStartLine(mem, limits, trend));
    return { refuse: false, limits, mem };
  }
  const also = alsoRunningLine(alsoRunning(readRows(), { minMb: limits.alsoRunningMb, exclude }));
  return { refuse: true, limits, mem, reasons, text: refusalText({ reasons, also, what }) };
}
const startOptions = ({ env = process.env, what = 'heavy run', rssMb, readMem = () => readMachine(env), readRows = () => readProcessesForNaming(env), readLog = readSampleLog, exclude = new Set([process.pid]), now = Date.now, print = (l) => console.error(l) }) => ({ env, what, rssMb, readMem, readRows, readLog, exclude, now, print });

/**
 * The start check: { refuse: false } or { refuse: true, text, reasons } (the text names the big programs that are running too: a report, never a reason to refuse on its own). When swap is over its level and the first reading shows no sign of
 * pressure it BLOCKS for FORGE_HEAVY_SAMPLE_GAP_S (10 s) and reads again (2026-11-26-1042z); a start that the level did not refuse prints one line saying so.
 */
export function checkStart({ sleepSync = sleepBlocking, ...given } = {}) {
  const o = startOptions(given);
  const look = firstLook(o);
  let second = null;
  if (look.gapMs > 0) { sleepSync(look.gapMs); second = o.readMem(); }
  return judge(look, second, o);
}

/**
 * 2026-11-24-1037: how many minutes a start may WAIT for memory. `flag` (--wait-minutes, or the number a caller passes for itself) wins over FORGE_HEAVY_WAIT_MIN; neither, or anything that is not a number above 0, is 0 = refuse at once, as always.
 */
export function waitMinutesFrom(env = process.env, flag) {
  const pos = (v) => { const n = Number(v); return v !== undefined && v !== null && String(v).trim() !== '' && Number.isFinite(n) && n > 0 ? n : 0; };
  return flag !== undefined && flag !== null ? pos(flag) : pos(env.FORGE_HEAVY_WAIT_MIN);
}
/** How often a waiting start looks again: 30 s (FORGE_HEAVY_WAIT_POLL_MS changes it, for tests). */
export function waitIntervalMs(env = process.env) { const n = Number(env.FORGE_HEAVY_WAIT_POLL_MS); return env.FORGE_HEAVY_WAIT_POLL_MS !== undefined && env.FORGE_HEAVY_WAIT_POLL_MS !== '' && Number.isFinite(n) && n > 0 ? n : 30_000; }

/**
 * The start check that may WAIT (2026-11-24-1037): checkStart's rule; when it refuses and `waitMinutes` is above 0, print one `waiting for memory: ...` line (waitingLine), sleep `intervalMs`, read again, for up to `waitMinutes` minutes in all; the first
 * look that passes starts the job ({ refuse: false }); when the minutes are over, the answer is the last refusal, the same text as always (the caller exits 75). The limits are the ones checkStart uses: waiting never lowers or raises one.
 * 2026-11-26-1042z: every look applies the whole start rule, the second reading too; the seconds between a look's two readings count as waiting.
 * `readMem`, `sleep` and `print` are injectable (the tests wait for nothing).
 */
export async function startOrWait({ waitMinutes = 0, intervalMs, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), ...given } = {}) {
  const o = startOptions(given);
  const every = intervalMs ?? waitIntervalMs(o.env);
  let waitedMs = 0;
  const look = async () => {
    const first = firstLook(o);
    let second = null;
    if (first.gapMs > 0) { await sleep(first.gapMs); waitedMs += first.gapMs; second = o.readMem(); }
    return judge(first, second, o);
  };
  let start = await look();
  const totalMs = waitMinutes * 60_000;
  let wait = null;          // 2026-12-29-1322-1: written down for the watcher (mem-notify.mjs), which tells the driver; nothing here depends on it
  while (start.refuse && waitedMs < totalMs) {
    if (wait) wait.refresh(start.mem.compressedMb ?? null); else wait = beginWait({ what: o.what, kind: 'start', env: o.env, ...figures(start.mem, start.limits.compressedRefuseMb) });
    o.print(waitingLine({ mem: start.mem, limits: start.limits, elapsedMin: waitedMs / 60_000, totalMin: waitMinutes }));
    const step = Math.min(every, totalMs - waitedMs);
    await sleep(step); waitedMs += step;
    start = await look();
  }
  if (start.refuse) noteEvent({ type: 'refused', what: o.what, waitedMin: waitedMs / 60_000, env: o.env, ...figures(start.mem, start.limits.compressedRefuseMb) });
  wait?.end();
  return start;
}

/**
 * 2026-12-14-1152 A (the driver, "[5] accept recommendation"): the MATRIX START RULE. A matrix start WAITS up to FORGE_MATRIX_START_WAIT_MIN (15) minutes for the compressed memory to be at or under FORGE_MATRIX_START_COMPRESSED_MB (7168), looking every
 * 30 s (waitIntervalMs) and printing ONE line a minute of waiting (the first look that is over prints at once); still over when the minutes are up: { refuse: true, text } (one sentence: the level, the limit, "free memory or retry"; the caller exits 75).
 * An additional, stricter gate for the matrix ONLY (drain-matrix.sh passes --matrix-start-rule): it raises and lowers no limit, the 8192 MB start rule of startOrWait runs after it as before. A compressor the machine did not report never refuses.
 * `readMem`, `sleep` and `print` are injectable (the tests wait for nothing); the minutes waited are the sum of the sleeps (the guard's way: startOrWait).
 */
export async function matrixStartGate({ env = process.env, readMem = () => readMachine(env), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), print = (l) => console.error(l), intervalMs, lineEveryMs = 60_000, what = 'the matrix' } = {}) {
  const matrix = matrixStartFromEnv(env), every = intervalMs ?? waitIntervalMs(env), totalMs = matrix.waitMin * 60_000;
  const over = (m) => m.compressedMb !== null && m.compressedMb !== undefined && m.compressedMb > matrix.compressedMb;
  let waitedMs = 0, lastLineMs = -Infinity, mem = readMem(), wait = null;
  while (over(mem) && waitedMs < totalMs) {
    if (wait) wait.refresh(mem.compressedMb); else wait = beginWait({ what, kind: 'matrix start', env, ...figures(mem, matrix.compressedMb) });
    if (waitedMs - lastLineMs >= lineEveryMs) { print(matrixGateLine({ mem, matrix, elapsedMin: waitedMs / 60_000 })); lastLineMs = waitedMs; }
    const step = Math.min(every, totalMs - waitedMs);
    await sleep(step); waitedMs += step;
    mem = readMem();
  }
  if (over(mem)) noteEvent({ type: 'refused', what, waitedMin: waitedMs / 60_000, env, ...figures(mem, matrix.compressedMb) });
  wait?.end();
  return over(mem) ? { refuse: true, mem, text: matrixGateRefusal({ mem, matrix }) } : { refuse: false, mem };
}

/**
 * 2026-12-14-1152 A: run the matrix, and after a memory STOP by the guard (`runOnce()` answers { code, stopped: true }) allow ONE identical retry, after the same start gate (`gate()`: waits again, may refuse: exit 75 with its sentence). A second stop in a
 * row is reported, not retried (exit 76, a line that says to report it to forge-core). `retryAllowed` is false when the driver moved a limit (the rule is for the default limits). A command's OWN exit 76 is not a stop of the guard (`stopped` is false).
 */
export async function runWithOneRetry({ runOnce, gate, print = (l) => console.error(l), retryAllowed = true }) {
  const first = await runOnce();
  if (!first.stopped || !retryAllowed) return first.code;
  print(`heavy-guard: the matrix was stopped by the memory guard; one identical retry is allowed after the same wait (a second stop in a row is not retried)`);
  const again = await gate();
  if (again.refuse) { print(again.text); return EXIT_REFUSED; }
  const second = await runOnce();
  if (second.stopped) print('heavy-guard: the matrix was stopped by the memory guard twice in a row: not retried. Report it to forge-core (the machine, what else was running).');
  return second.code;
}

/** Are the limits the DEFAULT ones (the driver moved none of the stop limits or the tree cap)? Only then does a stopped matrix get its one retry. */
export const limitsAreDefault = (limits, env = process.env, callerRssMb) => limits.compressedKillMb === DEFAULT_LIMITS.compressedKillMb && limits.swapKillMb === DEFAULT_LIMITS.swapKillMb && !env.FORGE_HEAVY_RSS_MB && (callerRssMb === undefined || limits.rssMb === callerRssMb);

/**
 * For a tool that is its own heavy command and has no process table of its own to read (the real-Chrome helper): look at the tree under `roots()` every limits.pollMs and call `onStop(hit)` once when the rule says stop (hit.text is the message).
 * The timer does not keep the process alive.
 */
export function watchTree({ env = process.env, what, rssMb, roots, onStop, readRows = readProcesses, readMem = () => readMachine(env) }) {
  const limits = limitsFromEnv(env, { rssMb });
  const guard = createGuard({ readMem, what, limits });
  const timer = setInterval(() => { const hit = guard.tick(readRows(), roots()); if (hit !== null) { clearInterval(timer); noteEvent({ type: 'stopped', what, env, ...figures(readMem(), limits.compressedKillMb) }); onStop(hit); } }, limits.pollMs);
  timer.unref();
  return timer;
}

/** Kill everything UNDER `pid` (not `pid` itself: for a tool that is its own tree's root and ends itself right after, e.g. the real-Chrome helper with its Chrome and the helpers of Chrome). Returns the pids signalled. */
export function killDescendants(pid, rows = readProcesses()) {
  const victims = treeRows(rows, [pid]).map((r) => r.pid).filter((p) => p !== pid && p > 1);
  for (const p of victims) { try { process.kill(p, 'SIGSTOP'); } catch { /* gone */ } }
  for (const p of victims) { try { process.kill(p, 'SIGKILL'); } catch { /* gone */ } }
  return victims;
}

/** Kill the tree led by `pid` (its group and every descendant: scripts/dev/proc-tree.mjs freezes them first, so nothing forks on the way out) and say which pids of the tree are still alive 300 ms later (a straggler is killed again). */
export async function killWholeTree(pid, { readRows = readProcesses, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const before = new Set(readRows().map((r) => r.pid));
  const victims = killTree(pid);
  await sleep(300);
  const alive = readRows().filter((r) => (victims.includes(r.pid) || r.pid === pid) && before.has(r.pid));
  for (const r of alive) { try { process.kill(r.pid, 'SIGKILL'); } catch { /* gone */ } }
  return alive.map((r) => r.pid);
}

function parseArgs(argv) {
  const dash = argv.indexOf('--');
  const opts = dash >= 0 ? argv.slice(0, dash) : argv, command = dash >= 0 ? argv.slice(dash + 1) : [];
  const get = (k) => { const i = opts.indexOf(k); return i >= 0 ? opts[i + 1] : undefined; };
  const waitRaw = get('--wait-minutes');
  return { command, waitRaw, waitBad: opts.includes('--wait-minutes') && !(waitRaw !== undefined && waitRaw.trim() !== '' && Number.isFinite(Number(waitRaw)) && Number(waitRaw) >= 0), what: get('--what'), rssMb: get('--rss-mb') !== undefined ? Number(get('--rss-mb')) : undefined, limitsOnly: opts.includes('--limits'), matrixRule: opts.includes('--matrix-start-rule') };
}

export async function main(argv, env = process.env) {
  const a = parseArgs(argv);
  if (a.limitsOnly) {
    for (const [k, v] of Object.entries(limitsFromEnv(env, { rssMb: a.rssMb }))) console.log(`${k} ${v}`);
    const m = matrixStartFromEnv(env);   // 2026-12-14-1152 A: the matrix start rule (an extra gate for the matrix only)
    console.log(`matrixStartWaitMin ${m.waitMin}`); console.log(`matrixStartCompressedMb ${m.compressedMb}`);
    return 0;
  }
  if (a.waitBad) { console.error('heavy-guard: --wait-minutes needs a number (0 or more)'); return 2; }
  if (a.command.length === 0) { console.error('usage: heavy-guard.mjs [--what label] [--rss-mb n] [--wait-minutes n] -- <command...>'); return 2; }
  const what = a.what ?? a.command.find((c) => !c.startsWith('-') && c !== 'node' && c !== 'bash') ?? a.command[0];
  const gate = () => matrixStartGate({ env, what });   // 2026-12-14-1152 A: only with --matrix-start-rule (the matrix)
  if (a.matrixRule) { const g = await gate(); if (g.refuse) { console.error(g.text); return EXIT_REFUSED; } }
  const start = await startOrWait({ env, what, rssMb: a.rssMb, waitMinutes: waitMinutesFrom(env, a.waitRaw) });   // 2026-11-24-1037: waits up to --wait-minutes / FORGE_HEAVY_WAIT_MIN (default 0: refuses at once)
  if (start.refuse) { console.error(start.text); return EXIT_REFUSED; }
  const { limits } = start;
  const runOnce = () => runCommand({ a, env, what, limits });
  if (!a.matrixRule) return (await runOnce()).code;
  return runWithOneRetry({ runOnce, gate: async () => { const g = await gate(); if (g.refuse) return g; const s2 = await startOrWait({ env, what, rssMb: a.rssMb, waitMinutes: waitMinutesFrom(env, a.waitRaw) }); return s2.refuse ? { refuse: true, text: s2.text } : { refuse: false }; }, retryAllowed: limitsAreDefault(limits, env, a.rssMb) });
}

/** Run the command under the guard once: { code, stopped } (stopped: the GUARD killed its tree, exit 76). */
function runCommand({ a, env, what, limits }) {
  console.error(`heavy-guard: ${what}: stops its whole tree over ${limits.rssMb} MB, or at compressed memory ${limits.compressedKillMb} MB, or swap ${limits.swapKillMb} MB (node scripts/heavy-guard.mjs --limits)`);
  const guard = createGuard({ readMem: () => readMachine(env), what, limits });
  // its own process group: the guard kills the group and the descendants; a signal sent to us is handed on to the command (its own cleanup, e.g. the matrix removing its worktrees, runs first)
  const child = spawn(a.command[0], a.command.slice(1), { stdio: 'inherit', detached: true, env: { ...env, FORGE_HEAVY_GUARDED: String(process.pid) } });
  let stopping = false, done = false, killedByGuard = false;
  return new Promise((resolve) => {
    const finish = (code) => { if (done) return; done = true; clearInterval(timer); resolve({ code, stopped: killedByGuard }); };
    child.on('error', (e) => { console.error(`heavy-guard: could not start ${a.command[0]}: ${e.message}`); finish(127); });
    child.on('exit', (code, signal) => { if (!stopping) finish(code ?? (signal ? 128 + (os.constants.signals[signal] ?? 1) : 1)); });   // while the guard is killing the tree, ITS end is what finishes the run (after the check that nothing is left)
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { try { process.kill(child.pid, sig); } catch { /* gone */ } });
    const timer = setInterval(() => {
      if (stopping || done) return;
      const hit = guard.tick(readProcesses(), [child.pid]);
      if (hit === null) return;
      stopping = true; killedByGuard = true;
      console.error(hit.text);
      noteEvent({ type: 'stopped', what, env, ...figures(readMachine(env), limits.compressedKillMb) });
      killWholeTree(child.pid).then((left) => {
        if (left.length > 0) console.error(`heavy-guard: killed again after the first pass: pid ${left.join(', ')}`);
        finish(EXIT_STOPPED);
      });
    }, limits.pollMs);
  });
}

// 2026-12-13-1147 C: see scripts/dev/is-main.mjs (a symlinked checkout path made the old test false and the guard exit 0 having run nothing).
runAsEntry(import.meta.url, 'heavy-guard.mjs', () => main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(e.stack ?? e); process.exit(1); }));
