// 2026-12-30-1330-1 - the driver is told when reports are waiting for forge-core (forge-core-notify.mjs). Fake clocks, a fake counter file, scratch report folders and a stub notifier: no launchctl, no real notification.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { decide, nameOf, watchOnce } from './forge-core-notify.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname), MIN = 60_000, T0 = 1_800_000_000_000, TITLE = 'Forge: reports are waiting';
const CC = 'messages/pending/to-forge-core/from-cc/', QA = 'messages/pending/to-forge-core/from-ccqa/', SAY = 'Say go in the forge-core chat.';
function machine({ counter = 0 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'core-notify-')), root = path.join(dir, 'bootstrap'), out = path.join(dir, 'said.txt'), cmd = path.join(dir, 'notify.sh');
  for (const d of [CC, QA, 'prompts/feedback', 'test-reports', 'loop']) fs.mkdirSync(path.join(root, d), { recursive: true }); fs.writeFileSync(path.join(root, 'loop/status-line.off'), '');          // 1331-1: the status line has its own tests (forge-core-status.test.mjs)
  fs.writeFileSync(cmd, `#!/bin/sh\nprintf '%s|%s\\n' "$1" "$2" >> '${out}'\n`, { mode: 0o755 });
  const env = { ...process.env, FORGE_CORE_BOOTSTRAP: root, FORGE_CORE_TOLD_FILE: path.join(dir, 'told.json'), FORGE_NOTIFY_CMD: cmd };
  const write = (name, min, text = 'x') => { const f = path.join(root, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); fs.utimesSync(f, (T0 + min * MIN) / 1000, (T0 + min * MIN) / 1000); return f; };
  const answer = (min) => write('iteration-counter.md', min); if (counter !== null) answer(counter);
  let at = -1; const look = (min) => watchOnce({ env, now: () => T0 + min * MIN });
  return { dir, root, env, write, answer, take: (name) => fs.rmSync(path.join(root, name)), said: () => (fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean) : []), until: (min) => { while (at < min) look(++at); } };
}

test('1330-1: one report: silent until it is 10 minutes old, then one notice; a reminder every 30 minutes; one "has answered" when the counter moves', () => {
  const m = machine(); m.write(`${CC}2026-12-30-1727-1330-done.md`, 5); m.until(14); assert.deepEqual(m.said(), []);
  m.until(15); assert.deepEqual(m.said(), [`${TITLE}|Reports are waiting for forge-core: 1 (CC 1330; the oldest 10 minutes old). ${SAY}`]);
  m.until(44); assert.equal(m.said().length, 1); m.until(45); assert.equal(m.said().length, 2); assert.match(m.said()[1], /oldest 40 minutes old/); m.until(74); assert.equal(m.said().length, 2); m.until(75); assert.equal(m.said().length, 3);
  m.answer(76); m.until(77); assert.deepEqual(m.said().slice(3), ['Forge|forge-core has answered.']); m.until(200); assert.equal(m.said().length, 4);
});
test('1330-1: the OLDEST report counts: a stream of new ones does not put the notice off', () => {
  const m = machine(); for (let t = 1; t <= 11; t += 2) m.write(`prompts/feedback/14${10 + t}-x.md`, t); m.until(10); assert.deepEqual(m.said(), []); m.until(11); assert.equal(m.said().length, 1); assert.match(m.said()[0], /forge-core: 6 \(CC 1411, CC 1413, CC 1415, CC 1417 and 2 more; the oldest 10 minutes old\)/);
});
test('1330-1: two senders at once; a FEEDBACK and its message are one report, a test report and its message too', () => {
  const m = machine(); m.write('prompts/feedback/1330-sync-after-the-wizards-heights.md', 1); m.write(`${CC}2026-12-30-1727-1330-done.md`, 2); m.write('test-reports/2026-12-30-0915-adhoc-card9b-name-rule.md', 3); m.write(`${QA}2026-12-30-0915-adhoc-card9b-28-of-29.md`, 4); m.until(11);
  assert.deepEqual(m.said(), [`${TITLE}|Reports are waiting for forge-core: 2 (CC 1330, CCQA card 9b; the oldest 10 minutes old). ${SAY}`]);
});
test('1330-1: what forge-core has seen is not waiting: old October messages left in pending/, and reports written before the counter moved', () => {
  const m = machine(); m.write(`${CC}2026-10-04-0900-0801-done.md`, -120000); m.write(`${QA}2026-10-05-0900-adhoc-card1.md`, -110000); m.write('prompts/feedback/1329-a.md', -1); m.write('prompts/feedback/1328-a.md', 0); m.until(120); assert.deepEqual(m.said(), []);
  m.write('prompts/feedback/1331-b.md', 120); m.until(130); assert.equal(m.said().length, 1); assert.match(m.said()[0], /forge-core: 1 \(CC 1331;/);
});
test('1330-1: answered within the 10 minutes: nothing is said, not even "has answered"', () => { const m = machine(); m.write('prompts/feedback/1331-b.md', 1); m.until(9); m.answer(9.5); m.until(60); assert.deepEqual(m.said(), []); });
test('1330-1: a report that lands after the answer waits on its own clock', () => {
  const m = machine(); m.write('prompts/feedback/1331-b.md', 0.5); m.until(11); assert.equal(m.said().length, 1); m.answer(12); m.write('prompts/feedback/1332-c.md', 13); m.until(13); assert.equal(m.said().length, 2); assert.equal(m.said()[1], 'Forge|forge-core has answered.');
  m.until(22); assert.equal(m.said().length, 2); m.until(23); assert.equal(m.said().length, 3); assert.match(m.said()[2], /forge-core: 1 \(CC 1332;/);
});
test('1330-1: reports taken away by hand, the counter unmoved: no reminder, and no "has answered"', () => { const m = machine(); m.write('prompts/feedback/1331-b.md', 1); m.until(11); assert.equal(m.said().length, 1); m.take('prompts/feedback/1331-b.md'); m.until(90); assert.equal(m.said().length, 1); });
test('1330-1: not reports: the regression history, screenshot folders, hidden files, .keep; no counter file: silent', () => {
  const m = machine(); m.write('test-reports/regression-history.md', 1); m.write('test-reports/2026-12-30-card9-screenshots/a.md', 1); m.write('test-reports/a.png', 1); m.write(`${CC}.keep`, 1); m.write(`${CC}.DS_Store`, 1); m.write('messages/pending/to-cc/from-forge-core/a.md', 1); m.write('messages/read/to-forge-core/from-cc/a.md', 1); m.until(60); assert.deepEqual(m.said(), []);
  const n = machine({ counter: null }); n.write('prompts/feedback/1331-b.md', 1); n.until(60); assert.deepEqual(n.said(), []);
});
test('1330-1: day and night: a Mac that wakes with a waiting report says so at the first look', () => { const m = machine(); m.write('prompts/feedback/1331-b.md', 1); watchOnce({ env: m.env, now: () => T0 + 600 * MIN }); assert.equal(m.said().length, 1); assert.match(m.said()[0], /oldest 9 hours old/); });
test('1330-1: names and times only: reports that cannot be opened are still counted, and no file of the bootstrap is changed', () => {
  const m = machine(), f = m.write('prompts/feedback/1331-b.md', 1, 'secret words'); fs.chmodSync(f, 0o000); m.until(11); assert.equal(m.said().length, 1); assert.doesNotMatch(m.said()[0], /secret/); assert.equal(fs.statSync(path.join(m.root, 'iteration-counter.md')).mtimeMs, T0);
  const src = fs.readFileSync(path.join(HERE, 'forge-core-notify.mjs'), 'utf8'); assert.equal((src.match(/readFileSync/g) ?? []).length, 1, 'only its own memory is read'); assert.doesNotMatch(src, /fetch\(|node:(http|https|net|dgram|tls)/);
});
test('1330-1: the names, from real file names', () => {
  for (const [from, file, want] of [['cc', '2026-12-30-1709-1329-1-done.md', 'CC 1329-1'], ['cc', '2026-12-30-1709-1329b-done.md', 'CC 1329b'], ['cc', '2026-12-30-1330-recommendation.md', 'CC recommendation'], ['feedback', '1329-1-cc-does-not-sit-idle.md', 'CC 1329-1'], ['feedback', '1329-r3-a-score-view.md', 'CC 1329'], ['feedback', '1320e-x.md', 'CC 1320e'], ['feedback', '1286a-1-x.md', 'CC 1286a-1'], ['feedback', '2026-11-13-1211-box-apply.md', 'CC 1211'], ['ccqa', '2026-12-29-1741-card7-not-run-waiting.md', 'CCQA card 7'], ['ccqa', '2026-12-28-2216-adhoc-1303a-all-four-pass.md', 'CCQA 1303a'], ['test-reports', '2026-12-29-1055-adhoc-card7-1303-to-1312z.md', 'CCQA card 7'], ['fch', '2026-12-30-0917-task-040-not-armed.md', 'FCH task 040'], ['fch', '2026-12-23-task-036b-eighth-upload.md', 'FCH task 036b'], ['wizard', '2026-12-30-1652-wizard-iteration-487-settings.md', 'wizard 487'], ['forge-reviewer', '2026-12-30-1652-a-long-finding-with-many-words.md', 'reviewer a long finding with many']]) assert.equal(nameOf(from, file), want, file);
});
test('1330-1: decide is pure', () => { const given = { reports: [{ name: 'CC 1', at: T0 }], counter: T0 - MIN, state: null, now: T0 + 20 * MIN }, copy = structuredClone(given); assert.deepEqual(decide(given), decide(given)); assert.deepEqual(given, copy); assert.equal(decide(given).notices.length, 1); });
test('1330-1: the look as the Mac runs it, and --demo', () => {
  const m = machine(), run = (...a) => spawnSync(process.execPath, [path.join(HERE, 'forge-core-notify.mjs'), ...a], { env: m.env, encoding: 'utf8' }); m.write('prompts/feedback/1331-b.md', 1);
  const r = run(); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout + r.stderr, ''); assert.deepEqual(m.said(), [], 'written in the future by this clock'); assert.equal(run('--demo').status, 0); assert.equal(m.said().length, 1); assert.match(m.said()[0], /demo/); assert.equal(run('--nonsense').status, 2);
});
test('1330-1: the installer is the memory watcher\'s, for its own agent (a stub launchctl, a scratch home)', () => {
  const m = machine(), home = path.join(m.dir, 'home'), log = path.join(m.dir, 'ctl.txt'), ctl = path.join(m.dir, 'launchctl'), plist = path.join(home, 'Library/LaunchAgents/com.forge.forge-core-notify.plist'); fs.mkdirSync(home); fs.writeFileSync(ctl, `#!/bin/sh\necho "$@" >> '${log}'\n`, { mode: 0o755 });
  const run = (...a) => spawnSync('bash', [path.join(HERE, 'install-forge-core-notify.sh'), ...a], { env: { ...process.env, HOME: home, FORGE_LAUNCHCTL: ctl }, encoding: 'utf8' });
  const p = run('--print'); assert.equal(p.status, 0, p.stderr); assert.match(p.stdout, /<string>com\.forge\.forge-core-notify<\/string>[\s\S]*\/forge-core-notify\.mjs</); assert.equal(fs.existsSync(plist), false); assert.equal(fs.existsSync(log), false);
  assert.equal(run().status, 0); assert.equal(spawnSync('plutil', ['-lint', plist]).status, 0); assert.match(fs.readFileSync(log, 'utf8'), /bootstrap gui\/\d+ /); assert.equal(run('--uninstall').status, 0); assert.equal(fs.existsSync(plist), false);
});
