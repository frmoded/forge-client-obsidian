// 2026-12-18-1193 (driver, 2026-12-17, "[12] accept recommendation": speed): scripts/dev/drain-run.mjs is the ONE place a drain's long runs go through. (1) A hard cap: a run longer than twice its normal wall time (the table scripts/dev/run-caps.json, from the 1191 profile; default 2 x 12 minutes) is
// killed with its whole process group, the heavy lock is released, and it says "killed at N minutes" (exit 77, never retried: a hang needs a look). (2) A silent retry: a run the memory guard refused (75) or stopped (76), or the matrix start refused for a battery under 20 %, is waited for and started again, with ONE log line per retry, for up to
// --retry-min minutes in total; after that it stops with ONE paragraph that says what was tried (the single question the drain then asks the driver). No limit is changed anywhere: the guard's limits are not touched by this file or by the wrapper.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { capMinutesFor, giveUpText, loadCaps, reasonLine, retryLine, retryableReason } from './dev/drain-run-core.mjs';
import { refusalSentence } from './dev/power-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUN = path.join(ROOT, 'scripts', 'dev', 'drain-run.mjs'), LOCK = path.join(ROOT, 'scripts', 'dev', 'heavy-lock.mjs');
const TABLE = loadCaps(path.join(ROOT, 'scripts', 'dev', 'run-caps.json'));
const scratch = () => fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'drain-run-'));
const run = (args, env = {}, timeout = 60000) => spawnSync(process.execPath, [RUN, ...args], { encoding: 'utf8', timeout, env: { ...process.env, FORGE_DRAIN_RETRY_GAP_S: '0.05', FORGE_DRAIN_KILL_GRACE_MS: '300', ...env } });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const waitGone = async (pid, ms = 4000) => { const t = Date.now(); while (alive(pid) && Date.now() - t < ms) await new Promise((r) => setTimeout(r, 50)); return !alive(pid); };

test('the cap table is the 1191 profile: the circle measures 20 / 23 / 21 minutes, the suite and the matrix 12, the sweep and the walk 2 and 4, anything else 2 x 12 = 24; never under the 2 minute floor', () => {
  const cap = (...w) => capMinutesFor(w, TABLE).minutes;
  assert.equal(cap('node', 'scripts/dev/measure-circle-gadgets.mjs'), 20); assert.equal(cap('node', 'scripts/dev/measure-figures-1132.mjs', '--vault', 'x'), 23); assert.equal(cap('node', '/x/transcript.mjs'), 21);
  assert.equal(cap('npm', 'run', 'test:chunked'), 12); assert.equal(cap('bash', 'scripts/drain-matrix.sh'), 12); assert.equal(cap('node', 'scripts/run-tests.mjs'), 12);
  assert.equal(cap('node', 'sweep.mjs'), 2); assert.equal(cap('node', 'walk.mjs'), 4); assert.equal(cap('node', 'scripts/dev/measure-circle-explorer-1090.mjs'), 4);
  assert.equal(cap('node', 'scripts/dev/some-new-measure.mjs'), 24, 'an unknown script: 2 x the 12 minute default'); assert.equal(cap(), 24);
  assert.equal(capMinutesFor(['node', 'tiny.mjs'], { factor: 2, defaultNormalMinutes: 12, floorMinutes: 2, normalMinutes: { 'tiny.mjs': 0.1 } }).minutes, 2, 'the floor');
  assert.equal(capMinutesFor(['node', 'a.mjs'], { factor: 3, defaultNormalMinutes: 5, floorMinutes: 1, normalMinutes: {} }).minutes, 15, 'factor x default');
  assert.equal(capMinutesFor(['node', 'measure-circle-gadgets.mjs'], TABLE).normal, 10); assert.equal(capMinutesFor(['node', 'x.mjs'], TABLE).defaulted, true);
});

test('retryableReason: 75 is a refusal, 76 a stop, the battery sentence of the matrix (exit 1) is a refusal too; an ordinary failure, a success and the cap kill are never retried', () => {
  const battery = refusalSentence({ source: 'battery', percent: 17 }, { ok: false });
  assert.match(retryableReason(75, 'heavy-guard: memory pressure high, wait'), /refused/); assert.match(retryableReason(76, 'stopped by the memory guard'), /stopped/);
  assert.match(retryableReason(1, battery), /battery/); assert.equal(retryableReason(1, 'AssertionError: 3 tests failed'), null);
  assert.equal(retryableReason(0, battery), null, 'a success is never retried'); assert.equal(retryableReason(77, 'killed at 12 minutes'), null); assert.equal(retryableReason(2, ''), null);
});

test('the one log line per retry and the one give-up paragraph name what was tried', () => {
  const l = retryLine({ n: 2, why: 'refused by the memory guard', last: 'memory pressure high, wait', waitedS: 60, usedMin: 7, budgetMin: 45 });
  assert.match(l, /retry 2/); assert.match(l, /refused by the memory guard/); assert.match(l, /memory pressure high, wait/); assert.match(l, /7 of 45 minutes/); assert.doesNotMatch(l, /\n/);
  const g = giveUpText({ tries: 3, budgetMin: 45, reasons: ['refused by the memory guard: compressor 6.4 GB', 'stopped by the memory guard: tree 6.2 GB'] });
  assert.match(g, /gave up after 45 minutes/); assert.match(g, /3 tries/); assert.match(g, /compressor 6\.4 GB/); assert.match(g, /ask the driver/i);
});

test('reasonLine picks the line that says WHY (the heavy guard ends with advice, "nothing was started"), else the last line', () => {
  const guard = 'heavy-guard: memory pressure high, wait (x): compressed memory 7416 MB is over 6144 MB\nheavy-guard: also running: Google Chrome (22 processes, 3324 MB)\nheavy-guard: nothing was started. Close what you can and run it again';
  assert.match(reasonLine(guard), /memory pressure high/); assert.match(reasonLine('a\nthe Mac is on battery below 20 % (17 %)\ntail'), /battery below 20/);
  assert.equal(reasonLine('one\ntwo\n'), 'two'); assert.equal(reasonLine(''), ''); assert.equal(reasonLine(undefined), '');
});

test('THE CAP: a run over its cap is killed with its whole process group (the grandchild too), says "killed at N minutes", exits 77, and is not retried', async () => {
  const d = scratch(); const pids = path.join(d, 'pids.txt');
  const script = `require('fs').writeFileSync(${JSON.stringify(pids)}, String(process.pid)); const c = require('child_process').spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore' }); require('fs').appendFileSync(${JSON.stringify(pids)}, ' ' + c.pid); setInterval(()=>{},1000)`;
  const t0 = Date.now(); const r = run(['--cap-min', '0.03', '--retry-min', '5', '--', process.execPath, '-e', script]);
  assert.equal(r.status, 77, r.stdout + r.stderr); assert.match(r.stderr, /killed at 0\.0[0-9]* minutes? \(cap 0\.03/); assert.ok(Date.now() - t0 < 15000, 'it did not wait for the child');
  assert.doesNotMatch(r.stderr, /retry/); const [a, b] = fs.readFileSync(pids, 'utf8').split(' ').map(Number);
  assert.ok(await waitGone(a) && await waitGone(b), 'the child and its grandchild are gone'); fs.rmSync(d, { recursive: true, force: true });
});

test('THE CAP counts running time, not waiting: a run that prints "waiting for memory" lines for 3 s and then hangs is killed 1.8 s after the waiting ended, not at 1.8 s; the message says how long it did not count', () => {
  const script = `let i = 0; const t = setInterval(() => { console.error('waiting for memory: compressor 6.4 GB, limit 6 GB, ' + (++i) + ' of 20 minutes'); if (i >= 15) { clearInterval(t); setInterval(() => {}, 1000); } }, 200)`;
  const t0 = Date.now(); const r = run(['--cap-min', '0.03', '--', process.execPath, '-e', script], { FORGE_DRAIN_WAIT_WINDOW_S: '0.6' });
  assert.equal(r.status, 77, r.stdout + r.stderr); const ms = Date.now() - t0; assert.ok(ms > 4500, `not killed while it waited (took ${ms} ms)`); assert.match(r.stderr, /killed at 0\.0[0-9]* minutes \(cap 0\.03; not counted: 0\.0[0-9]* minutes of waiting for memory\)/);
});

test('THE CAP releases the heavy lock: a run holding it through heavy-lock.mjs is killed at its cap and the lock is free afterwards (the next heavy run starts at once)', () => {
  const d = scratch(); const env = { TMPDIR: d, FORGE_HEAVY_LOCK_WAIT_MS: '1000' };
  const r = run(['--cap-min', '0.03', '--', process.execPath, LOCK, 'run', '--what', 'stub', '--', process.execPath, '-e', 'setInterval(()=>{},1000)'], env);
  assert.equal(r.status, 77, r.stdout + r.stderr);
  const s = spawnSync(process.execPath, [LOCK, 'status'], { encoding: 'utf8', env: { ...process.env, TMPDIR: d } }); assert.equal(s.status, 0, `the lock is free or stale-and-cleared: ${s.stdout}`); assert.match(s.stdout, /^free/);
  const next = spawnSync(process.execPath, [LOCK, 'run', '--what', 'next', '--', process.execPath, '-e', 'process.exit(0)'], { encoding: 'utf8', env: { ...process.env, TMPDIR: d, FORGE_HEAVY_LOCK_WAIT_MS: '2000' } }); assert.equal(next.status, 0, next.stderr);
  fs.rmSync(d, { recursive: true, force: true });
});

test('THE CAP clears the lock of a holder that cannot release it: a lock holder that ignores SIGTERM and dies by SIGKILL leaves a stale lock, and the wrapper takes it away (the next heavy run starts at once)', () => {
  const d = scratch(); const lockFile = path.join(d, 'forge-heavy.lock');
  const script = `const { spawnSync } = require('child_process'); const ls = spawnSync('ps', ['-o', 'lstart=', '-p', String(process.pid)], { encoding: 'utf8' }).stdout.trim(); require('fs').writeFileSync(${JSON.stringify(lockFile)}, JSON.stringify({ pid: process.pid, lstart: ls, what: 'stub', since: Date.now() })); process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)`;
  const r = run(['--cap-min', '0.03', '--', process.execPath, '-e', script], { TMPDIR: d }); assert.equal(r.status, 77, r.stdout + r.stderr);
  assert.equal(fs.existsSync(lockFile), false, 'the stale lock file is gone');
  const next = spawnSync(process.execPath, [LOCK, 'run', '--what', 'next', '--', process.execPath, '-e', 'process.exit(0)'], { encoding: 'utf8', env: { ...process.env, TMPDIR: d, FORGE_HEAVY_LOCK_WAIT_MS: '2000' } }); assert.equal(next.status, 0, next.stderr);
  fs.rmSync(d, { recursive: true, force: true });
});

test('a run under its cap, and the exit codes: success 0, an ordinary failure passes through unchanged and is NOT retried, a missing command is 127, bad usage 2', () => {
  assert.equal(run(['--cap-min', '1', '--', process.execPath, '-e', 'process.exit(0)']).status, 0);
  const f = run(['--cap-min', '1', '--retry-min', '5', '--', process.execPath, '-e', 'console.error("3 tests failed"); process.exit(1)']); assert.equal(f.status, 1); assert.doesNotMatch(f.stderr, /retry/);
  assert.equal(run(['--cap-min', '1', '--', '/nonexistent-drain-run-command']).status, 127); assert.equal(run([]).status, 2); assert.equal(run(['--cap-min', 'x', '--', 'true']).status, 2); assert.equal(run(['--retry-min', '-3', '--', 'true']).status, 2);
});

test('THE SILENT RETRY: refused twice (75), then it starts: one log line per retry, exit 0, and the total stayed inside the budget', () => {
  const d = scratch(); const counter = path.join(d, 'n'); fs.writeFileSync(counter, '0');
  const script = `const fs = require('fs'); const n = Number(fs.readFileSync(${JSON.stringify(counter)}, 'utf8')) + 1; fs.writeFileSync(${JSON.stringify(counter)}, String(n)); if (n < 3) { console.error('heavy-guard: memory pressure high, wait (compressor 6.4 GB)'); process.exit(75); } console.log('started on try ' + n);`;
  const r = run(['--retry-min', '1', '--', process.execPath, '-e', script]);
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /started on try 3/); const lines = r.stderr.split('\n').filter((l) => /drain-run: retry/.test(l));
  assert.equal(lines.length, 2, r.stderr); assert.match(lines[0], /retry 1/); assert.match(lines[1], /retry 2/); assert.match(lines[0], /memory pressure high/); assert.doesNotMatch(r.stderr, /gave up/);
  fs.rmSync(d, { recursive: true, force: true });
});

test('THE SILENT RETRY of a stop (76) and of the matrix battery refusal (exit 1 with its sentence); an ordinary failure with the battery words absent is not retried', () => {
  const d = scratch(); const mk = (name, code, text) => { const c = path.join(d, name); fs.writeFileSync(c, '0'); return `const fs=require('fs');const n=Number(fs.readFileSync(${JSON.stringify(c)},'utf8'))+1;fs.writeFileSync(${JSON.stringify(c)},String(n));if(n<2){console.error(${JSON.stringify(text)});process.exit(${code});}console.log('ok on try '+n)`; };
  const stop = run(['--retry-min', '1', '--', process.execPath, '-e', mk('a', 76, 'heavy-guard: stopped by the memory guard: the tree held 6.2 GB')]); assert.equal(stop.status, 0, stop.stderr); assert.match(stop.stderr, /stopped by the memory guard/);
  const batt = run(['--retry-min', '1', '--', process.execPath, '-e', mk('b', 1, refusalSentence({ source: 'battery', percent: 17 }, { ok: false }))]); assert.equal(batt.status, 0, batt.stderr); assert.match(batt.stderr, /battery/);
  fs.rmSync(d, { recursive: true, force: true });
});

test('THE SILENT RETRY gives up: still refused when the budget is spent, it stops with the last exit code and ONE paragraph saying what was tried, the single question to ask the driver', () => {
  const r = run(['--retry-min', '0.04', '--', process.execPath, '-e', 'console.error("heavy-guard: memory pressure high, wait (compressor 6.4 GB)"); process.exit(75)']);
  assert.equal(r.status, 75, r.stdout + r.stderr); assert.match(r.stderr, /gave up after 0\.04 minutes/); assert.match(r.stderr, /compressor 6\.4 GB/); assert.match(r.stderr, /ask the driver/i);
  assert.equal(r.stderr.split('\n').filter((l) => /gave up/.test(l)).length, 1, 'one paragraph');
  const none = run(['--', process.execPath, '-e', 'console.error("memory pressure high, wait"); process.exit(75)']); assert.equal(none.status, 75, 'with no --retry-min nothing is retried (the default is the old behaviour)'); assert.doesNotMatch(none.stderr, /retry/);
});

test('the wrapper changes no limit: it never mentions or sets a memory limit, and the guard\'s own limits table is untouched by it (it only reads exit codes)', () => {
  const src = fs.readFileSync(RUN, 'utf8') + fs.readFileSync(path.join(ROOT, 'scripts/dev/drain-run-core.mjs'), 'utf8');
  assert.doesNotMatch(src, /FORGE_HEAVY_(RSS|COMPRESSED|SWAP|KILL|FREE)|FORGE_MATRIX_START_COMPRESSED_MB|DEFAULT_LIMITS/, 'no limit variable is read or written');
  const limits = spawnSync(process.execPath, [path.join(ROOT, 'scripts/heavy-guard.mjs'), '--limits'], { encoding: 'utf8' }); assert.equal(limits.status, 0); assert.match(limits.stdout + limits.stderr, /6144/); assert.match(limits.stdout + limits.stderr, /10240/); assert.match(limits.stdout + limits.stderr, /4096/);
});
