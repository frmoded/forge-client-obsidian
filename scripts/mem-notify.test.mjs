// 2026-12-29-1322-1 - the driver is told when memory is blocking development: the state file (mem-wait-state.mjs), the watcher (mem-notify.mjs) and that the guard behaves as before. Fake memory, fake process table, a stub notifier: no real notification, no real state file.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { startOf } from './dev/heavy-lock.mjs';
import { DEFAULT_LIMITS, DEFAULT_MATRIX_START, limitsFromEnv, matrixStartFromEnv } from './heavy-mem-core.mjs';
import { matrixStartGate, startOrWait } from './heavy-guard.mjs';
import { decide, limitsOfWatcher, topUsers, watchOnce } from './mem-notify.mjs';
import { beginWait, eventFiles, noteEvent, readWaits, waitFile } from './mem-wait-state.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname), MIN = 60_000, T0 = 1_800_000_000_000, gone = () => { const c = spawnSync('true'); return c.pid; };
/** A scratch machine: its own state file, fake memory, fake process table and a notifier that writes down what it is given. */
function machine(compressedMb = 9300) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-notify-')), out = path.join(dir, 'said.txt'), cmd = path.join(dir, 'notify.sh'); fs.writeFileSync(cmd, `#!/bin/sh\nprintf '%s|%s\\n' "$1" "$2" >> '${out}'\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'ps.txt'), ['  PID  PPID    RSS COMMAND', '  11     1 6000000 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '  12    11 2000000 /Applications/Google Chrome.app/Contents/Frameworks/x/Google Chrome Helper.app/Contents/MacOS/Google Chrome Helper', '  13     1 1500000 /Applications/Obsidian.app/Contents/MacOS/Obsidian', '  14     1 3000000 /System/Library/Frameworks/Virtualization.framework/Versions/A/XPCServices/com.apple.Virtualization.VirtualMachine.xpc/Contents/MacOS/com.apple.Virtualization.VirtualMachine', '  15     1 700000 /usr/local/bin/node server.js'].join('\n'));
  const env = { ...process.env, FORGE_MEM_WAIT_FILE: path.join(dir, 'wait.json'), FORGE_HEAVY_FAKE_MEM: JSON.stringify({ compressedMb, swapUsedMb: 0, swapTotalMb: 0, freePct: 60 }), FORGE_HEAVY_FAKE_PS: path.join(dir, 'ps.txt'), FORGE_NOTIFY_CMD: cmd }; delete env.FORGE_MEM_WAIT_OWNER;          // set when this test run itself is one the drain wrapper started again
  const said = () => (fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean) : []); return { dir, env, said, at: (min) => watchOnce({ env, now: () => T0 + min * MIN }), wait: (o = {}) => beginWait({ what: 'drain-matrix', kind: 'start', compressorMb: 9300, limitMb: 8192, env, now: () => T0, ...o }) };
}

test('1322-1: no wait is silent; 4 minutes is silent; 5 minutes gives one notice; the next minute none; 30 minutes later one reminder; the end one "free again"', () => {
  const m = machine(); m.at(0); assert.deepEqual(m.said(), []); const w = m.wait(); m.at(1); m.at(4); m.at(4.9); assert.deepEqual(m.said(), []);
  m.at(5); assert.equal(m.said().length, 1); m.at(6); m.at(34); assert.equal(m.said().length, 1); m.at(35); assert.equal(m.said().length, 2); m.at(36); m.at(64); assert.equal(m.said().length, 2); m.at(65); assert.equal(m.said().length, 3);
  w.end(); m.at(70); assert.equal(m.said().length, 4); m.at(71); m.at(200); assert.equal(m.said().length, 4);
  assert.match(m.said()[0], /^Forge: memory is blocking development\|/); assert.match(m.said()[0], /drain-matrix has waited 5 minutes/); assert.match(m.said()[0], /9\.1 GB.*limit 8 GB/); assert.match(m.said()[3], /memory is free again.*drain-matrix resumed after 70 minutes/i);
});
test('1322-1: the three biggest users are named by application: the virtual machine as the Claude app\'s, no fourth', () => {
  const m = machine(); m.wait(); m.at(5); assert.match(m.said()[0], /Google Chrome 7\.6 GB, the Claude app's virtual machine 2\.9 GB, Obsidian 1\.4 GB/); assert.doesNotMatch(m.said()[0], /server\.js|node/);
  assert.deepEqual(topUsers([]), []);
});
test('1322-1: a wait that ends before five minutes says nothing at all, and the next one starts its own clock', () => {
  const m = machine(); const w = m.wait(); m.at(3); w.end(); m.at(4); m.wait({ now: () => T0 + 10 * MIN }); m.at(14); assert.deepEqual(m.said(), []); m.at(15); assert.equal(m.said().length, 1);
});
test('1322-1: a dead process or another process with its pid is no wait: silent, and its entry is taken out', () => {
  const m = machine(); fs.writeFileSync(m.env.FORGE_MEM_WAIT_FILE, JSON.stringify({ waits: [{ what: 'a', pid: gone(), lstart: 'x', since: T0, compressorMb: 7000, limitMb: 6144, kind: 'start' }, { what: 'b', pid: process.pid, lstart: 'Thu Jan  1 00:00:00 1970', since: T0, compressorMb: 7000, limitMb: 6144, kind: 'start' }] }));
  m.at(20); assert.deepEqual(m.said(), []); assert.deepEqual(readWaits(m.env).live, []); assert.equal(fs.existsSync(m.env.FORGE_MEM_WAIT_FILE), false);
  const n = machine(); const c = spawn('sleep', ['60']); fs.writeFileSync(n.env.FORGE_MEM_WAIT_FILE, JSON.stringify({ waits: [{ what: 'a', pid: c.pid, lstart: startOf(c.pid), since: T0, compressorMb: 7000, limitMb: 6144, kind: 'start' }] })); n.at(5); assert.equal(n.said().length, 1); c.kill('SIGKILL');
  return new Promise((r) => c.on('exit', r)).then(() => { n.at(6); assert.equal(n.said().length, 1, 'it did not resume, so nobody says so'); });
});
test('1322-1: a refusal and a stop are each told once, at once', () => {
  const m = machine(); noteEvent({ type: 'refused', what: 'npm test', compressorMb: 7300, limitMb: 6144, env: m.env }); m.at(0); m.at(1); assert.equal(m.said().length, 1); assert.match(m.said()[0], /npm test was not started/);
  noteEvent({ type: 'stopped', what: 'measure', compressorMb: 10400, limitMb: 10240, env: m.env }); m.at(2); m.at(3); assert.equal(m.said().length, 2); assert.match(m.said()[1], /measure was stopped/); assert.deepEqual(eventFiles(m.env), []);
});
test('1322-1: a wait that ends in a refusal says that, not "free again"', () => {
  const m = machine(), w = m.wait(); m.at(5); noteEvent({ type: 'refused', what: 'drain-matrix', compressorMb: 7300, limitMb: 6144, env: m.env }); w.end(); m.at(45); assert.equal(m.said().length, 2); assert.match(m.said()[1], /was not started/); m.at(46); assert.equal(m.said().length, 2);
});
test('1322-1: two waits at once are one episode: the older one is named, and it ends with the last', () => {
  const m = machine(), a = m.wait(), b = m.wait({ what: 'measure', now: () => T0 + 2 * MIN }); m.at(5); assert.match(m.said()[0], /drain-matrix has waited 5 minutes/); a.end(); m.at(6); assert.equal(m.said().length, 1); b.end(); m.at(8); assert.equal(m.said().length, 2); assert.match(m.said()[1], /free again/i);
});
test('1322-1: the watcher\'s limits are the guard\'s, also when the environment moves them, and no file of this prompt holds a number of theirs', () => {
  assert.deepEqual(limitsOfWatcher({}), { startMb: DEFAULT_LIMITS.compressedRefuseMb, stopMb: DEFAULT_LIMITS.compressedKillMb, matrixMb: DEFAULT_MATRIX_START.compressedMb });
  const env = { FORGE_HEAVY_COMPRESSED_MB: '7000', FORGE_MATRIX_START_COMPRESSED_MB: '4000' }; assert.deepEqual(limitsOfWatcher(env), { startMb: limitsFromEnv(env).compressedRefuseMb, stopMb: limitsFromEnv(env).compressedKillMb, matrixMb: matrixStartFromEnv(env).compressedMb }); assert.equal(limitsOfWatcher(env).startMb, 7000);
  for (const f of ['mem-notify.mjs', 'mem-wait-state.mjs', 'install-mem-notify.sh']) assert.doesNotMatch(fs.readFileSync(path.join(HERE, f), 'utf8'), /\b(6144|10240|5120|4096|2048)\b/, f);
});
test('1322-1: the guard writes its wait, keeps it fresh, takes it away; its lines and answers are the same with and without the file', async () => {
  const run = async (env) => { const mems = [9300, 9100, 8900, 5000], lines = [], states = []; const r = await startOrWait({ waitMinutes: 5, intervalMs: 30_000, env, what: 'measure', readRows: () => [], readMem: () => ({ compressedMb: mems.shift(), swapUsedMb: 0, freePct: 60 }), print: (l) => lines.push(l), sleep: async () => { states.push(readWaits(env).live.map((w) => [w.what, w.kind, w.compressorMb, w.limitMb, w.pid])); } }); return { refuse: r.refuse, lines, states }; };
  const m = machine(), on = await run(m.env), off = await run({ ...m.env, FORGE_MEM_WAIT_FILE: 'off' }); assert.deepEqual([on.refuse, on.lines], [off.refuse, off.lines]); assert.equal(on.refuse, false); assert.equal(on.lines.length, 3);
  assert.deepEqual(on.states, [9300, 9100, 8900].map((n) => [['measure', 'start', n, DEFAULT_LIMITS.compressedRefuseMb, process.pid]])); assert.deepEqual(readWaits(m.env).live, []); assert.deepEqual(eventFiles(m.env), []);
});
test('1322-1: the matrix start rule writes its own wait with its own limit; giving up is a refusal', async () => {
  const m = machine(), states = []; const r = await matrixStartGate({ env: m.env, readMem: () => ({ compressedMb: 7600 }), print: () => {}, sleep: async () => { states.push(readWaits(m.env).live[0]); } });
  assert.equal(r.refuse, true); assert.equal(states[0].kind, 'matrix start'); assert.equal(states[0].limitMb, matrixStartFromEnv(m.env).compressedMb); assert.deepEqual(readWaits(m.env).live, []); assert.equal(eventFiles(m.env).length, 1);
});
const guard = (m, args, extra = {}) => { const env = { ...m.env, FORGE_HEAVY_GUARD: 'on', FORGE_HEAVY_LOCK: 'off', ...extra }; delete env.NODE_TEST_CONTEXT; return spawnSync(process.execPath, args, { cwd: path.join(HERE, '..'), env, encoding: 'utf8', timeout: 60_000 }); };
test('1322-1: the real guard: a refusal is exit 75 as before and one event; a start under the limit leaves nothing behind', () => {
  const m = machine(), r = guard(m, ['scripts/heavy-guard.mjs', '--what', 'demo', '--', 'true']); assert.equal(r.status, 75); assert.match(r.stderr, /memory pressure high, wait \(demo\)/); m.at(0); assert.equal(m.said().length, 1); assert.match(m.said()[0], /demo was not started/);
  const n = machine(3000), s = guard(n, ['scripts/heavy-guard.mjs', '--what', 'demo', '--', 'true']); assert.equal(s.status, 0); assert.deepEqual(eventFiles(n.env), []); assert.equal(fs.existsSync(n.env.FORGE_MEM_WAIT_FILE), false);
});
test('1322-1: the drain wrapper turns its retries into ONE wait: no event for each refusal; memory comes back, the run starts, the wait is gone', async () => {
  const m = machine(), mem = path.join(m.dir, 'mem.json'), put = (n) => fs.writeFileSync(mem, JSON.stringify({ compressedMb: n, swapUsedMb: 0, freePct: 60 })); put(9300);
  const env = { ...m.env, FORGE_HEAVY_FAKE_MEM: mem, FORGE_HEAVY_GUARD: 'on', FORGE_HEAVY_LOCK: 'off', FORGE_DRAIN_RETRY_GAP_S: '0.4' }; delete env.NODE_TEST_CONTEXT;
  const c = spawn(process.execPath, ['scripts/dev/drain-run.mjs', '--retry-min', '1', '--', process.execPath, 'scripts/heavy-guard.mjs', '--what', 'demo', '--', 'true'], { cwd: path.join(HERE, '..'), env, stdio: 'ignore' }), ended = new Promise((r) => c.on('exit', r));
  const seen = []; for (let i = 0; i < 100 && seen.length < 4; i++) { await new Promise((r) => setTimeout(r, 100)); const w = readWaits(m.env).live; if (w.length) seen.push(w); } assert.ok(seen.length >= 4); assert.equal(seen[0].length, 1); assert.equal(seen[0][0].what, 'demo'); assert.equal(seen[0][0].pid, c.pid); assert.equal(new Set(seen.flat().map((w) => w.since)).size, 1, 'the clock runs from the first refusal'); assert.deepEqual(eventFiles(m.env), []);
  put(3000); assert.equal(await ended, 0); assert.deepEqual(readWaits(m.env).live, []); assert.deepEqual(eventFiles(m.env), []);
});
test('1322-1: the drain wrapper that gives up tells it once', () => {
  const m = machine(), r = guard(m, ['scripts/dev/drain-run.mjs', '--retry-min', '0.02', '--', process.execPath, 'scripts/heavy-guard.mjs', '--what', 'demo', '--', 'true'], { FORGE_DRAIN_RETRY_GAP_S: '0.3' }); assert.equal(r.status, 75); assert.equal(eventFiles(m.env).length, 1); m.at(1); assert.equal(m.said().length, 1);
});
test('1322-1: inside a test run nothing is written unless the test names the file; a file that cannot be written never stops the guard', async () => {
  assert.equal(waitFile({ NODE_TEST_CONTEXT: 'child' }), null); assert.equal(waitFile({ FORGE_MEM_WAIT_FILE: 'off' }), null); assert.equal(waitFile({ TMPDIR: '/x' }), '/x/forge-mem-wait.json');
  const env = { FORGE_MEM_WAIT_FILE: '/no/such/dir/wait.json' }; const w = beginWait({ what: 'a', kind: 'start', compressorMb: 1, limitMb: 1, env }); w.refresh(2); w.end(); noteEvent({ type: 'refused', what: 'a', compressorMb: 1, limitMb: 1, env });
});
test('1322-1: the watcher as the driver\'s Mac runs it: one short run, no lock, no guard, also over the limit; --demo sends one', () => {
  const m = machine(12000); const r = guard(m, ['scripts/mem-notify.mjs']); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout, ''); assert.deepEqual(m.said(), []); const d = guard(m, ['scripts/mem-notify.mjs', '--demo']); assert.equal(d.status, 0); assert.equal(m.said().length, 1); assert.match(m.said()[0], /demo/i);
  assert.doesNotMatch(fs.readFileSync(path.join(HERE, 'mem-notify.mjs'), 'utf8'), /heavy-guard\.mjs|acquire/);
});
test('1322-1: install writes the agent and loads it, uninstall takes it away, --print changes nothing (a stub launchctl, a scratch home)', () => {
  const m = machine(), home = path.join(m.dir, 'home'), log = path.join(m.dir, 'ctl.txt'), ctl = path.join(m.dir, 'launchctl'); fs.mkdirSync(home); fs.writeFileSync(ctl, `#!/bin/sh\necho "$@" >> '${log}'\n`, { mode: 0o755 }); const run = (...a) => spawnSync('bash', [path.join(HERE, 'install-mem-notify.sh'), ...a], { env: { ...process.env, HOME: home, FORGE_LAUNCHCTL: ctl }, encoding: 'utf8' }), plist = path.join(home, 'Library/LaunchAgents/com.forge.mem-notify.plist');
  const p = run('--print'); assert.equal(p.status, 0, p.stderr); assert.match(p.stdout, /<key>StartInterval<\/key>\s*<integer>60<\/integer>/); assert.equal(fs.existsSync(plist), false); assert.equal(fs.existsSync(log), false);
  const i = run(); assert.equal(i.status, 0, i.stderr); const text = fs.readFileSync(plist, 'utf8'); assert.match(text, /com\.forge\.mem-notify/); assert.ok(text.includes(path.join(HERE, 'mem-notify.mjs'))); assert.equal(spawnSync('plutil', ['-lint', plist]).status, 0); assert.match(fs.readFileSync(log, 'utf8'), /bootstrap gui\/\d+ /);
  assert.equal(run('--uninstall').status, 0); assert.equal(fs.existsSync(plist), false); assert.match(fs.readFileSync(log, 'utf8'), /bootout gui\/\d+\/com\.forge\.mem-notify\n$/); assert.equal(run('--uninstall').status, 0, 'twice is fine'); assert.equal(run('--nonsense').status, 2);
});
test('1322-1: decide is pure: the same input gives the same answer, and a machine that says no figure still gives a notice', () => {
  const w = [{ what: 'x', pid: 1, since: T0, kind: 'start', compressorMb: null, limitMb: 6144 }], a = decide({ waits: w, events: [], state: null, users: [], now: T0 + 5 * MIN }), b = decide({ waits: w, events: [], state: null, users: [], now: T0 + 5 * MIN }); assert.deepEqual(a, b); assert.equal(a.notices.length, 1); assert.doesNotMatch(a.notices[0].text, /null|NaN|undefined/);
});
