// 2026-12-18-1193 (driver, 2026-12-17, "[12] accept recommendation": speed) - `node scripts/dev/drain-run.mjs [--cap-min N] [--retry-min N] -- <command...>`: the ONE wrapper a drain's long run goes through (a measure, the frozen transcript, a sweep, a suite run, the matrix),
// usually in front of scripts/heavy-guard.sh:  node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-circle-gadgets.mjs
//   CAP     a run still going after its cap is killed with its WHOLE process group (SIGTERM, then SIGKILL after FORGE_DRAIN_KILL_GRACE_MS, 5000), a stale heavy lock is cleared, and it prints "drain-run: killed at N minutes (cap M ...)" and exits 77 (never retried: a hang needs a look;
//           the FEEDBACK says "killed at N minutes"). The cap is --cap-min, else twice the command's normal wall time from scripts/dev/run-caps.json (the 1191 profile), default 2 x 12 minutes.
//   RETRY   --retry-min N (default 0 = none, as before): a run the memory guard REFUSED (exit 75) or STOPPED (76), or the matrix start refused for a battery under 20 % (exit 1 and its sentence), is started again after FORGE_DRAIN_RETRY_GAP_S (60) seconds, ONE log line per retry,
//           until N minutes have passed since the first start (a drain uses 45); then it stops with the last exit code and ONE paragraph that says what was tried: the drain asks the driver that one question. An ordinary failure is never retried.
//           The cap counts RUNNING time: while the guard or the matrix prints a "waiting for memory" / "waiting for the matrix start" line the clock stands still (90 s after each line), so a legitimate start wait is never killed.
//           2026-12-19-1207: it also stands still while the run waits for the HEAVY LOCK (another session's run holds it): from the guard's `heavy-lock: waiting` line to its `heavy-lock: acquired after N s` line; the wrapper logs "drain-run: cap paused N s: heavy lock". Such pauses are bounded by the retry budget (--retry-min, 45; 45 without it), all pauses together: then the run is stopped, ONE paragraph asks the driver ONE question, exit 78.
//           2026-12-31-1353: scripts/test-chunked.mjs passes on what the guard of each chunk says before it starts, so a wait inside a chunk stands the clock still too; the waits for memory are bounded by the same budget, all together: then the run is stopped, ONE paragraph, exit 75.
//   It changes NO limit: it reads exit codes and the last lines of output only (a test pins that no limit name appears in it).  Exit codes: the command's own; 77 = killed at the cap; 78 = gave up waiting for the heavy lock; 2 usage; 127 the command could not start.
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { capMinutesFor, descendantsOf, giveUpText, loadCaps, lockGiveUpText, lockHolderLine, lockPauseBudgetMin, lockWaitEvent, memoryGiveUpText, memoryWaitLine, notCountedText, pauseLine, reasonLine, refusedRun, parsePsRows, retryLine, retryableReason, sleepJumpMs, sleepJumpThresholdMs, sleptLine } from './drain-run-core.mjs';
import { clearStale } from './heavy-lock.mjs';
import { renewBeat } from '../cc-life.mjs';
import { readProcesses } from '../heavy-mem-read.mjs';
import { beginWait, noteEvent } from '../mem-wait-state.mjs';
import { chainOf, commandOf } from '../mem-wait-who.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const num = (v, name) => { const n = Number(v); if (!(v !== '' && Number.isFinite(n) && n >= 0)) { console.error(`drain-run: ${name} needs a number of minutes (0 or more), got '${v}'`); process.exit(2); } return n; };
const fmt = (m) => String(Number(m.toFixed(2)));

const argv = process.argv.slice(2), dash = argv.indexOf('--');
const opts = dash >= 0 ? argv.slice(0, dash) : argv, command = dash >= 0 ? argv.slice(dash + 1) : [];
let capOpt = null, retryMin = 0;
for (let i = 0; i < opts.length; i++) {
  if (opts[i] === '--cap-min') capOpt = num(opts[++i] ?? '', '--cap-min');
  else if (opts[i] === '--retry-min') retryMin = num(opts[++i] ?? '', '--retry-min');
  else { console.error(`drain-run: unknown option ${opts[i]}`); process.exit(2); }
}
if (command.length === 0) { console.error('usage: drain-run.mjs [--cap-min N] [--retry-min N] -- <command...>'); process.exit(2); }

const table = loadCaps(path.join(HERE, 'run-caps.json'));
const cap = capOpt != null ? { minutes: capOpt, normal: null } : capMinutesFor(command, table);
const gapMs = Number(process.env.FORGE_DRAIN_RETRY_GAP_S ?? 60) * 1000, graceMs = Number(process.env.FORGE_DRAIN_KILL_GRACE_MS ?? 5000), windowMs = Number(process.env.FORGE_DRAIN_WAIT_WINDOW_S ?? 90) * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 2026-12-22-1230: the wall clock of the cap's timer. FORGE_DRAIN_CLOCK names a module whose default export has `wall()` (a test's fake clock that can jump, as the Mac's does when it sleeps); otherwise Date.now.
const clock = process.env.FORGE_DRAIN_CLOCK ? (await import(pathToFileURL(path.resolve(process.env.FORGE_DRAIN_CLOCK)).href)).default : { wall: () => Date.now() };
const sleepThresholdMs = sleepJumpThresholdMs(process.env);

let lockPausedMs = 0;          // 2026-12-19-1207: every pause for the heavy lock of this invocation (all tries): the budget below bounds their sum
let memPausedMs = 0;           // 2026-12-31-1353: the same for the waits for memory
const lockBudgetMs = lockPauseBudgetMin(retryMin) * 60000;

// 2026-12-29-1322-1: with a retry budget the refusals of the guard are ONE wait of ours, from the first of them until a try gets started (or waits for the heavy lock instead); scripts/mem-notify.mjs tells the driver. Nothing here depends on it.
let memWait = null, memSince = 0, memRun = {};
const memWaitOver = () => { memWait?.end(); memWait = null; };

// 2026-12-30-1334-1: while a job of CC's runs (or waits), its heartbeat is renewed, at its start and once a minute (FORGE_CC_LIFE_S: seconds): a long job is a sign of life for the watcher of the queue and for forge-core. The chain above this process is read once.
let chain = null; const above = () => (chain ??= chainOf(process.pid, readProcesses()).map((r) => r.pid));
const alive = () => renewBeat({ job: commandOf(process.argv) ?? path.basename(command[0]), above }); alive(); setInterval(alive, Number(process.env.FORGE_CC_LIFE_S ?? 60) * 1000).unref();

function runOnce() {
  return new Promise((resolve) => {
    const child = spawn(command[0], command.slice(1), { stdio: ['inherit', 'pipe', 'pipe'], detached: true, env: { ...process.env, FORGE_DRAIN_RUN: '1', ...(retryMin > 0 ? { FORGE_MEM_WAIT_OWNER: String(process.pid) } : {}) } });   // its own process group: the cap kills every descendant
    let tail = '', killed = false;
    const keep = (b) => { tail = (tail + b.toString()).slice(-4000); };
    child.stdout.on('data', (b) => { keep(b); process.stdout.write(b); });
    child.stderr.on('data', (b) => { keep(b); process.stderr.write(b); });
    // The cap counts RUNNING time, not waiting. Two kinds of wait stand the clock still: (1) the heavy guard and the matrix print "waiting for memory: ..." / "waiting for the matrix start: ..." (one line per 30 to 60 s) while they wait for the machine: the clock stands still for FORGE_DRAIN_WAIT_WINDOW_S (90) seconds after each line;
    // (2) 2026-12-19-1207: scripts/dev/heavy-lock.mjs prints `heavy-lock: waiting - ...` ONCE per holder while another session's run holds the lock, and `heavy-lock: acquired after N s` when the wait is over: the clock stands still from the first line to the second (or to the run's exit), and the pause is logged.
    const t0 = clock.wall(); let lastWait = 0, ran = 0, last = t0, lockSince = null, lockMs = 0, sleptMs = 0;
    const endLockPause = (now = clock.wall()) => { if (lockSince == null) return; const s = (now - lockSince) / 1000; lockSince = null; console.error(pauseLine(s)); };
    const watch = (b) => {
      const text = b.toString();
      if (/waiting for (memory|the matrix start)/.test(text)) lastWait = clock.wall();
      const ev = lockWaitEvent(text); const starts = /^\s*heavy-guard: .*: stops its whole tree over/m.test(text); if (starts) lastWait = 0; if (ev === 'wait' || starts) memWaitOver();
      if (ev === 'wait' && lockSince == null) lockSince = clock.wall(); else if (ev === 'over') endLockPause();
    };
    child.stdout.on('data', watch); child.stderr.on('data', watch);
    const tickMs = Math.max(20, Math.min(1000, cap.minutes * 6000)), capMs = cap.minutes * 60000;
    // 2026-12-22-1230 (c): the process group is not the whole tree (a descendant that opened a group of its own, as a test runner or a matrix leg does, is outside it, and 1228's orphan held the heavy lock). Before any signal the wrapper snapshots the child's descendants by
    // parent links (once the parent dies they are re-parented to launchd and the link is gone), repeats it until no new one turns up, and freezes them so nothing forks on the way out; then it ends the group and every pid of the snapshot.
    const snapshotTree = () => {
      const seen = new Set();
      for (let i = 0; i < 5; i++) {
        const ps = spawnSync('ps', ['-axo', 'pid=,ppid='], { encoding: 'utf8' }); const fresh = descendantsOf(child.pid, parsePsRows(ps.stdout)).filter((p) => !seen.has(p));
        if (!fresh.length) break;
        for (const p of fresh) { seen.add(p); try { process.kill(p, 'SIGSTOP'); } catch { /* gone */ } }
      }
      return [...seen];
    };
    const stop = async () => {
      const tree = snapshotTree();
      try { process.kill(-child.pid, 'SIGTERM'); } catch { /* gone */ }
      for (const p of tree) { try { process.kill(p, 'SIGTERM'); process.kill(p, 'SIGCONT'); } catch { /* gone */ } }
      await sleep(graceMs);
      try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ }
      for (const p of tree) { try { process.kill(p, 'SIGKILL'); } catch { /* gone */ } }
      await sleep(100);
      try { clearStale(process.env); } catch { /* no lock */ }
    };
    const timer = setInterval(async () => {
      const now = clock.wall(), dtWall = now - last; last = now;
      if (killed) return;
      // 2026-12-22-1230: a tick that comes minutes late is the Mac having slept: those minutes are not running time (the pause budget below still counts the wall clock, as before)
      const slept = sleepJumpMs(dtWall, tickMs, sleepThresholdMs), dt = dtWall - slept;
      if (slept > 0) { sleptMs += slept; console.error(sleptLine(slept)); }
      if (lockSince != null) { lockMs += dt; lockPausedMs += dtWall; } else if (now - lastWait >= windowMs) ran += dt; else memPausedMs += dtWall;
      if (lockSince != null && lockPausedMs >= lockBudgetMs) {          // a pause that never ends: the same budget as the silent retry, then ONE question
        killed = true; clearInterval(timer);
        console.error(lockGiveUpText({ budgetMin: fmt(lockPauseBudgetMin(retryMin)), last: lockHolderLine(tail) }));
        await stop(); resolve({ code: 78, tail, killed: true }); return;
      }
      if (lockSince == null && now - lastWait < windowMs && memPausedMs >= lockBudgetMs) {          // 1353: a wait for memory that never ends
        killed = true; clearInterval(timer);
        console.error(memoryGiveUpText({ budgetMin: fmt(lockPauseBudgetMin(retryMin)), last: memoryWaitLine(tail) })); noteEvent({ type: 'refused', ...memRun, what: memRun.what ?? path.basename(command[0]), waitedMin: memPausedMs / 60000 });
        await stop(); resolve({ code: 75, tail, killed: true }); return;
      }
      if (ran < capMs) return;
      killed = true; clearInterval(timer);
      const waited = (now - t0 - ran - sleptMs) / 60000, lockMin = lockMs / 60000;
      console.error(`drain-run: killed at ${fmt(ran / 60000)} minutes (cap ${fmt(cap.minutes)}${cap.normal != null ? `, normal ${fmt(cap.normal)}` : ''}${notCountedText({ memoryMin: Math.max(0, waited - lockMin), lockMin, sleepMin: sleptMs / 60000 })}): ${command.slice(0, 4).join(' ')}`);
      await stop(); resolve({ code: 77, tail, killed: true });
    }, tickMs);
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { try { process.kill(-child.pid, sig); } catch { /* gone */ } });
    child.on('error', (e) => { clearInterval(timer); console.error(`drain-run: could not start ${command[0]}: ${e.message}`); resolve({ code: 127, tail: '' }); });
    child.on('exit', (code, signal) => { if (killed) return; clearInterval(timer); endLockPause(); try { process.kill(-child.pid, 'SIGKILL'); } catch { /* group already empty */ } resolve({ code: code ?? (signal ? 1 : 0), tail }); });
  });
}

const start = Date.now(), reasons = [];
let tries = 0;
for (;;) {
  tries++;
  const r = await runOnce();
  const why = r.killed ? null : retryableReason(r.code, r.tail);
  if (!why || retryMin <= 0) { memWaitOver(); process.exit(r.code); }
  if (r.code === 75) { const run = refusedRun(reasonLine(r.tail)); memRun = { ...run, what: run.what ?? path.basename(command[0]) }; if (memWait) memWait.refresh(run.compressorMb); else { memSince = Date.now(); memWait = beginWait({ ...memRun, kind: 'retry' }); } } else memWaitOver();
  reasons.push(`${why}: ${reasonLine(r.tail)}`);
  const usedMs = Date.now() - start;
  if (usedMs + gapMs >= retryMin * 60000) { console.error(giveUpText({ tries, budgetMin: fmt(retryMin), reasons })); if (memWait) noteEvent({ type: 'refused', ...memRun, waitedMin: (Date.now() - memSince) / 60000 }); memWaitOver(); process.exit(r.code); }
  console.error(retryLine({ n: tries, why, last: reasonLine(r.tail), waitedS: Number((gapMs / 1000).toFixed(2)), usedMin: fmt(usedMs / 60000), budgetMin: fmt(retryMin) }));
  await sleep(gapMs);
}
