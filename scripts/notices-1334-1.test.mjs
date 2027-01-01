// 2026-12-30-1334-1 - notices that nothing was behind: the guard's own tests hand it an empty environment, so the check "am I inside a test run?" missed them and their made-up refusals went to the REAL file, told to the driver twice in every suite and matrix ("the matrix was not started").
// Also: a notice says who waits, every notice is kept in one file, and a long job renews CC's sign of life. Fake memory, fake process tables, scratch files; no real notification.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { lastLife } from './cc-queue-notify.mjs';
import { renewBeat } from './cc-life.mjs';
import { startOf } from './dev/heavy-lock.mjs';
import { matrixStartGate, startOrWait } from './heavy-guard.mjs';
import { notify, watchOnce } from './mem-notify.mjs';
import { commandOf, starterOf } from './mem-wait-who.mjs';
import { beginWait, eventFiles, noteEvent, waitFile } from './mem-wait-state.mjs';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'notices-1334-1-'));
const over = { readMem: () => ({ compressedMb: 9300, swapUsedMb: 0, freePct: 60 }), print: () => {}, sleep: async () => {} };

test('1334-1: a test that hands the guard an empty environment writes nothing to the real file: no wait, no refusal, so no notice', async () => {
  const dir = scratch(), had = process.env.TMPDIR; process.env.TMPDIR = dir;          // the place the real file has, for this process
  try {
    const during = [], look = async () => { during.push(...fs.readdirSync(dir)); };
    assert.equal((await matrixStartGate({ env: {}, ...over, sleep: look })).refuse, true); assert.equal((await startOrWait({ env: {}, what: 'job', waitMinutes: 2, intervalMs: 30_000, readRows: () => [], ...over, sleep: look })).refuse, true);
    noteEvent({ type: 'stopped', what: 'job', env: {} }); assert.deepEqual([...during, ...fs.readdirSync(dir)], []);
  } finally { process.env.TMPDIR = had; fs.rmSync(dir, { recursive: true, force: true }); }
});
test('1334-1 (control): a place the test names itself is still written, and outside a test run the default place is the real one', () => {
  assert.equal(waitFile({ TMPDIR: '/x' }), '/x/forge-mem-wait.json'); assert.equal(waitFile({ FORGE_MEM_WAIT_FILE: '/y/w.json' }), '/y/w.json'); assert.equal(waitFile({}), null);
  const env = { ...process.env }; for (const k of ['NODE_TEST_CONTEXT', 'FORGE_MEM_WAIT_FILE', 'FORGE_HEAVY_FAKE_MEM']) delete env[k]; const dir = scratch();
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { waitFile } from ${JSON.stringify(path.join(ROOT, 'scripts/mem-wait-state.mjs'))}; console.log(waitFile(), waitFile({}))`], { env: { ...env, TMPDIR: dir }, encoding: 'utf8' });
  assert.equal(r.stdout.trim(), `${path.join(dir, 'forge-mem-wait.json')} ${path.join(dir, 'forge-mem-wait.json')}`, r.stderr);
});

const CLAUDE = '/Users/x/Library/Application Support/Claude/claude-code/a/claude.app/Contents/MacOS/claude --args', row = (pid, ppid, command) => ({ pid, ppid, rssMb: 1, command });
test('1334-1: who started it, from the process tree: CC (the session of the heartbeat), another Claude session, a terminal, a job of the Mac; unknown says nothing', () => {
  const tree = [row(1, 0, '/sbin/launchd'), row(10, 1, '/Applications/Claude.app/Contents/MacOS/Claude'), row(20, 10, CLAUDE), row(21, 10, CLAUDE), row(30, 20, '/bin/zsh -c x'), row(31, 30, 'node drain-run.mjs'), row(40, 21, 'node heavy-guard.mjs'), row(50, 1, '/System/Applications/Utilities/Terminal.app/Contents/MacOS/Terminal'), row(51, 50, '-zsh'), row(52, 51, 'node heavy-guard.mjs'), row(60, 1, 'node heavy-guard.mjs')];
  assert.equal(starterOf(31, tree, 20), 'CC'); assert.equal(starterOf(40, tree, 20), 'another Claude session (not CC)'); assert.equal(starterOf(40, tree, null), 'a Claude session'); assert.equal(starterOf(52, tree, 20), 'Terminal'); assert.equal(starterOf(60, tree, 20), 'a background job of the Mac');
  assert.equal(starterOf(999, tree, 20), null); assert.equal(starterOf(70, [row(70, 71, 'a'), row(71, 70, 'b')], 20), null, 'a loop ends');
});
test('1334-1: the command\'s first words, without the wrappers in front of it', () => {
  assert.equal(commandOf(['node', '/a/scripts/heavy-guard.mjs', '--what', 'm', '--', 'bash', 'scripts/drain-matrix.sh', '--serial', 'x']), 'bash scripts/drain-matrix.sh --serial');
  assert.equal(commandOf(['node', 'drain-run.mjs', '--retry-min', '45', '--', 'bash', 'scripts/heavy-guard.sh', '--what', 'm', '--', '/usr/local/bin/node', '--test', '/a/b/c.test.mjs']), 'node --test c.test.mjs');
  assert.equal(commandOf(['node', 'drain-run.mjs', '--', 'npm', 'run', 'test:chunked', '--', '--test-concurrency=4']), 'npm run test:chunked'); assert.equal(commandOf(['node', 'x.mjs']), null);
});
function machine() {
  const dir = scratch(), out = path.join(dir, 'said.txt'), cmd = path.join(dir, 'notify.sh'); fs.writeFileSync(cmd, `#!/bin/sh\nprintf '%s|%s\\n' "$1" "$2" >> '${out}'\n`, { mode: 0o755 }); fs.writeFileSync(path.join(dir, 'ps.txt'), '  PID  PPID    RSS COMMAND\n');
  const env = { ...process.env, FORGE_MEM_WAIT_FILE: path.join(dir, 'wait.json'), FORGE_HEAVY_FAKE_MEM: JSON.stringify({ compressedMb: 9300, swapUsedMb: 0, freePct: 60 }), FORGE_HEAVY_FAKE_PS: path.join(dir, 'ps.txt'), FORGE_NOTIFY_CMD: cmd, FORGE_NOTICE_LOG: path.join(dir, 'notices.log') }; delete env.FORGE_MEM_WAIT_OWNER;
  return { dir, env, said: () => (fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n') : []), log: () => (fs.existsSync(env.FORGE_NOTICE_LOG) ? fs.readFileSync(env.FORGE_NOTICE_LOG, 'utf8').trim().split('\n') : []) };
}
test('1334-1: the notice says who and what: a wait, a refusal, and a stop that the wrapper tries again', () => {
  const m = machine(), by = { who: 'CC', command: 'bash scripts/drain-matrix.sh' }; const w = beginWait({ what: 'matrix-1334', kind: 'start', env: m.env, now: () => 0, by }); watchOnce({ env: m.env, now: () => 5 * 60_000 }); w.end();
  assert.match(m.said()[0], /matrix-1334 has waited 5 minutes\. .*Started by CC: bash scripts\/drain-matrix\.sh\./);
  const n = machine(); noteEvent({ type: 'refused', what: 'demo', env: n.env, by: { who: 'Terminal', command: 'npm test' } }); noteEvent({ type: 'stopped', what: 'demo', env: { ...n.env, FORGE_MEM_WAIT_OWNER: '1' }, by }); watchOnce({ env: n.env }); assert.equal(n.said().length, 2);
  assert.match(n.said()[0], /demo was not started\. Started by Terminal: npm test\./); assert.doesNotMatch(n.said()[0], /by itself/); assert.match(n.said()[1], /demo was stopped\. It is tried again by itself\. Started by CC: bash scripts\/drain-matrix\.sh\./);
});
test('1334-1: the real guard finds both itself', () => {
  const m = machine(), env = { ...m.env, FORGE_HEAVY_GUARD: 'on', FORGE_HEAVY_LOCK: 'off' }; delete env.NODE_TEST_CONTEXT; const r = spawnSync(process.execPath, ['scripts/heavy-guard.mjs', '--what', 'demo', '--', 'true', 'x'], { cwd: ROOT, env, encoding: 'utf8' }); assert.equal(r.status, 75, r.stderr);
  const e = JSON.parse(fs.readFileSync(eventFiles(m.env)[0], 'utf8')); assert.equal(e.command, 'true x'); assert.ok(typeof e.who === 'string' && e.who.length > 1, JSON.stringify(e));
});
test('1334-1: every notice is kept, newest last, one line each; a test\'s notices are not, unless it names the file', () => {
  const m = machine(); assert.equal(notify({ title: 'A', text: 'one\ntwo' }, m.env), true); notify({ title: 'B', text: 'three' }, m.env); assert.equal(m.log().length, 2); assert.match(m.log()[0], /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d  A: one two$/); assert.match(m.log()[1], /  B: three$/);
  const env = { ...m.env, HOME: m.dir }; delete env.FORGE_NOTICE_LOG; notify({ title: 'C', text: 'x' }, env); assert.equal(fs.existsSync(path.join(m.dir, 'Library')), false);
  assert.equal(notify({ title: 'D', text: 'x' }, { ...m.env, FORGE_NOTICE_LOG: '/no/such/dir/n.log' }), true, 'a file that cannot be written does not stop the notice');
});

const beatOf = (dir, more = {}) => { const f = path.join(dir, 'beat.json'), status = path.join(dir, 'cc.md'); fs.writeFileSync(status, 'agent: CC\ntime: 2026-12-30 12:20\ndoing: 1334\n'); fs.writeFileSync(f, JSON.stringify({ at: 1000, time: 'x', state: 'draining', what: '1334', transcript: null, session: { pid: process.pid, lstart: startOf(process.pid) }, status, ...more })); return { f, status, env: { FORGE_CC_HEARTBEAT_FILE: f } }; };
test('1334-1: a job that CC started renews its sign of life and the time in its status file, nothing else in them', () => {
  const b = beatOf(scratch()), now = Date.parse('2026-12-30T21:40:00Z'); assert.equal(renewBeat({ env: b.env, now: () => now, job: 'matrix-1334', above: () => [5, process.pid, 1] }), true);
  const beat = JSON.parse(fs.readFileSync(b.f, 'utf8')); assert.equal(beat.at, now); assert.equal(beat.job, 'matrix-1334'); assert.equal(beat.state, 'draining'); assert.equal(beat.what, '1334'); assert.equal(lastLife(b.env), now);
  assert.match(fs.readFileSync(b.status, 'utf8'), /^agent: CC\ntime: \d{4}-\d\d-\d\d \d\d:\d\d\ndoing: 1334\n$/); assert.doesNotMatch(fs.readFileSync(b.status, 'utf8'), /12:20/);
});
test('1334-1: nobody else renews it: another session\'s job, a heartbeat of a session that is gone, one without a session, no heartbeat', () => {
  const same = (b, above) => { const was = fs.readFileSync(b.f, 'utf8'); assert.equal(renewBeat({ env: b.env, now: () => 9e12, job: 'x', above }), false); assert.equal(fs.readFileSync(b.f, 'utf8'), was); };
  same(beatOf(scratch()), () => [5, 6, 1]); same(beatOf(scratch(), { session: { pid: process.pid, lstart: 'Thu Jan  1 00:00:00 1970' } }), () => [process.pid]); same(beatOf(scratch(), { session: undefined }), () => [process.pid]);
  assert.equal(renewBeat({ env: { FORGE_CC_HEARTBEAT_FILE: path.join(scratch(), 'none.json') }, job: 'x', above: () => [process.pid] }), false);
});
test('1334-1: a short job renews it too: a chain of jobs of half a minute each is a long job', () => {
  const b = beatOf(scratch()), env = { ...process.env, ...b.env, FORGE_HEAVY_LOCK: 'off' }; delete env.NODE_TEST_CONTEXT; assert.equal(spawnSync(process.execPath, ['scripts/dev/drain-run.mjs', '--', process.execPath, '-e', '0'], { cwd: ROOT, env }).status, 0);
  const beat = JSON.parse(fs.readFileSync(b.f, 'utf8')); assert.ok(beat.at > 1e12); assert.equal(beat.job, 'node -e 0');
});
test('1334-1: the drain wrapper renews it while its job runs, and stops when the job ends', async () => {
  const b = beatOf(scratch()), env = { ...process.env, ...b.env, FORGE_CC_LIFE_S: '0.1', FORGE_HEAVY_LOCK: 'off' }; delete env.NODE_TEST_CONTEXT;
  const c = spawn(process.execPath, ['scripts/dev/drain-run.mjs', '--', process.execPath, '-e', 'setTimeout(() => {}, 1500)'], { cwd: ROOT, env, stdio: 'ignore' }), ended = new Promise((r) => c.on('exit', r)), seen = new Set();
  let over = false; ended.then(() => { over = true; }); while (!over) { await new Promise((r) => setTimeout(r, 50)); seen.add(JSON.parse(fs.readFileSync(b.f, 'utf8')).at); }
  assert.equal(await ended, 0); assert.ok(seen.size >= 3, `renewed ${seen.size - 1} times`); const last = fs.readFileSync(b.f, 'utf8'); await new Promise((r) => setTimeout(r, 400)); assert.equal(fs.readFileSync(b.f, 'utf8'), last);
});
