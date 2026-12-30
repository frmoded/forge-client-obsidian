// 2026-12-30-1329-1 - the driver is told when CC has a queue and is not working (cc-queue-notify.mjs). Fake clocks, a fake heartbeat, a scratch prompts folder and a stub notifier: no launchctl, no real notification.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { decide, watchOnce } from './cc-queue-notify.mjs';
import { beginWait } from './mem-wait-state.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname), MIN = 60_000, T0 = 1_800_000_000_000;
function machine() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-queue-')), prompts = path.join(dir, 'prompts'), out = path.join(dir, 'said.txt'), cmd = path.join(dir, 'notify.sh'), beat = path.join(dir, 'beat.json'); fs.mkdirSync(prompts);
  fs.writeFileSync(cmd, `#!/bin/sh\nprintf '%s|%s\\n' "$1" "$2" >> '${out}'\n`, { mode: 0o755 });
  const env = { ...process.env, FORGE_CC_PROMPTS: prompts, FORGE_CC_HEARTBEAT_FILE: beat, FORGE_NOTIFY_CMD: cmd, FORGE_MEM_WAIT_FILE: path.join(dir, 'wait.json') }, said = () => (fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean) : []), touch = (f, min) => fs.utimesSync(f, (T0 + min * MIN) / 1000, (T0 + min * MIN) / 1000);
  let heavy = false, at = -1; const look = (min) => watchOnce({ env, now: () => T0 + min * MIN, heavy: () => heavy });
  return { dir, env, said, heavy: (v) => { heavy = v; }, write: (name, min) => { fs.writeFileSync(path.join(prompts, name), 'x'); touch(path.join(prompts, name), min); }, take: (name) => fs.rmSync(path.join(prompts, name)), beat: (min, more = {}) => fs.writeFileSync(beat, JSON.stringify({ at: T0 + min * MIN, state: 'idle', ...more })), log: (min) => { const f = path.join(dir, 'log.jsonl'); fs.writeFileSync(f, 'x'); touch(f, min); return f; }, until: (min) => { while (at < min) look(++at); }, jump: (min) => { at = min; look(min); } };
}

test('1329-1: the night of 29 December: a prompt lands beside an idle CC; one notice past 15 minutes with the words to paste and the age, a reminder every 30 minutes, one "working again"', () => {
  const m = machine(); m.beat(0); m.write('1330-a.md', 2); m.until(17); assert.deepEqual(m.said(), [], 'the prompt is 15 minutes old, not older');
  m.until(18); assert.equal(m.said().length, 1); assert.equal(m.said()[0], 'Forge: CC is not working|CC has a queue but is not working. Paste into its terminal: Read prompts/ and continue the queue. (1 prompt, the oldest 16 minutes old; last sign of life 18 minutes ago)');
  m.until(47); assert.equal(m.said().length, 1); m.until(48); assert.equal(m.said().length, 2); m.until(77); assert.equal(m.said().length, 2); m.until(78); assert.equal(m.said().length, 3);
  m.beat(79, { state: 'draining' }); m.until(80); assert.equal(m.said().length, 4); assert.equal(m.said()[3], 'Forge|CC is working again, after 79 minutes.'); m.until(94); assert.equal(m.said().length, 4);
});
test('1329-1: silent: no queue; a queue and a heartbeat every 10 minutes, whatever it says (draining, or waiting for a report)', () => {
  const m = machine(); m.until(60); assert.deepEqual(m.said(), []); const n = machine(); n.write('a.md', 0); for (let t = 0; t <= 200; t += 10) { n.beat(t, { state: t % 20 ? 'waiting' : 'draining' }); n.until(t); } assert.deepEqual(n.said(), []);
});
test('1329-1: no heartbeat at all counts as no sign of life', () => {
  const m = machine(); m.write('a.md', 0); m.write('b.md', 5); m.until(30); assert.equal(m.said().length, 1); assert.match(m.said()[0], /\(2 prompts, the oldest 16 minutes old; no sign of life\)$/);
  const n = machine(); n.write('a.md', 0); fs.writeFileSync(n.env.FORGE_CC_HEARTBEAT_FILE, '{ half'); n.until(30); assert.equal(n.said().length, 1);
});
test('1329-1: a long turn without a heartbeat is work: the transcript it names was written a moment ago', () => {
  const m = machine(); m.write('a.md', 0); const f = m.log(20); m.beat(0, { transcript: f }); m.until(35); assert.deepEqual(m.said(), []); m.until(36); assert.equal(m.said().length, 1); assert.match(m.said()[0], /last sign of life 16 minutes ago/);
  const n = machine(); n.write('a.md', 0); n.beat(0, { transcript: '/no/such/file' }); n.until(16); assert.equal(n.said().length, 1);
});
test('1329-1: a wait for memory and a heavy job are not idleness', () => {
  const m = machine(); m.write('a.md', 0); const w = beginWait({ what: 'matrix', kind: 'start', env: m.env }); m.until(90); assert.deepEqual(m.said(), []); w.end(); m.until(91); assert.equal(m.said().length, 1);
  const n = machine(); n.write('a.md', 0); n.heavy(true); n.until(90); assert.deepEqual(n.said(), []); n.heavy(false); n.until(91); assert.equal(n.said().length, 1);
});
test('1329-1: after the Mac slept CC has 15 waking minutes first; short wakings in the night say nothing', () => {
  const m = machine(); m.write('a.md', 0); m.beat(0); m.until(5); for (let t = 60; t < 600; t += 60) m.jump(t); assert.deepEqual(m.said(), []); m.jump(600); m.until(614); assert.deepEqual(m.said(), []); m.until(615); assert.equal(m.said().length, 1);
});
test('1329-1: the queue was emptied by hand after a notice: no "working again", and the next standstill is a new one', () => {
  const m = machine(); m.write('a.md', 0); m.until(16); assert.equal(m.said().length, 1); m.take('a.md'); m.until(20); assert.equal(m.said().length, 1); m.write('b.md', 20); m.until(35); assert.equal(m.said().length, 1); m.until(36); assert.equal(m.said().length, 2);
});
test('1329-1: decide is pure', () => {
  const given = { prompts: 1, oldest: T0, life: null, busy: false, state: { looked: T0 + 39 * MIN, since: T0, told: null, from: null }, now: T0 + 40 * MIN }, copy = structuredClone(given); assert.deepEqual(decide(given), decide(given)); assert.deepEqual(given, copy); assert.equal(decide(given).notices.length, 1);
});
test('1329-1: the look as the Mac runs it, and --demo; the heartbeat CC writes is read', () => {
  const m = machine(), env = { ...m.env, FORGE_HEAVY_LOCK: 'off' }, run = (...a) => spawnSync(process.execPath, [path.join(HERE, 'cc-queue-notify.mjs'), ...a], { env, encoding: 'utf8' }); m.write('a.md', 0);
  const r = run(); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout + r.stderr, ''); assert.deepEqual(m.said(), []); assert.equal(run('--demo').status, 0); assert.equal(m.said().length, 1); assert.match(m.said()[0], /demo/); assert.equal(run('--nonsense').status, 2);
});
test('1329-1: the installer is the memory watcher\'s, for its own agent: writes and loads, --print changes nothing, --uninstall takes it away (a stub launchctl, a scratch home)', () => {
  const m = machine(), home = path.join(m.dir, 'home'), log = path.join(m.dir, 'ctl.txt'), ctl = path.join(m.dir, 'launchctl'), plist = path.join(home, 'Library/LaunchAgents/com.forge.cc-queue-notify.plist'); fs.mkdirSync(home); fs.writeFileSync(ctl, `#!/bin/sh\necho "$@" >> '${log}'\n`, { mode: 0o755 });
  const run = (...a) => spawnSync('bash', [path.join(HERE, 'install-cc-queue-notify.sh'), ...a], { env: { ...process.env, HOME: home, FORGE_LAUNCHCTL: ctl }, encoding: 'utf8' });
  const p = run('--print'); assert.equal(p.status, 0, p.stderr); assert.match(p.stdout, /<string>com\.forge\.cc-queue-notify<\/string>[\s\S]*\/cc-queue-notify\.mjs<[\s\S]*forge-cc-queue-notify\.log/); assert.doesNotMatch(p.stdout, /mem-notify/); assert.equal(fs.existsSync(plist), false); assert.equal(fs.existsSync(log), false);
  assert.equal(run().status, 0); assert.equal(spawnSync('plutil', ['-lint', plist]).status, 0); assert.match(fs.readFileSync(log, 'utf8'), /bootstrap gui\/\d+ /); assert.equal(run('--uninstall').status, 0); assert.equal(fs.existsSync(plist), false); assert.match(fs.readFileSync(log, 'utf8'), /com\.forge\.cc-queue-notify\n$/);
});
