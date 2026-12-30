// 2026-12-30-1331-1 - the status line every 20 minutes (forge-core-notify.mjs, its second kind of notice). Fake clocks, a fake counts script and counter file, a stub notifier: no launchctl, no real notification.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { STATUS_EVERY, statusMark, statusOnce, watchOnce } from './forge-core-notify.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname), MIN = 60_000, at = (h, m = 0, s = 0, day = 30) => new Date(2026, 11, day, h, m, s).getTime(), LINE = 'CC 4/8, CCQA 1/2 (B), WZRD 2/2, FCH 1/1', WANT = `2026-12-30 · today 9, ${LINE}`;
function machine({ script = `echo '${LINE}'`, counter = ['# Iteration counter', '', 'words', '', 'current: 1213', 'daily_date: 2026-12-30', 'daily: 9', 'last_written: 2026-10-22'] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'core-status-')), root = path.join(dir, 'bootstrap'), out = path.join(dir, 'said.txt'), cmd = path.join(dir, 'notify.sh'), file = path.join(root, 'loop/status-line.txt');
  for (const d of ['scripts', 'loop', 'prompts/feedback']) fs.mkdirSync(path.join(root, d), { recursive: true });
  const write = (name, text) => fs.writeFileSync(path.join(root, name), text); if (script !== null) write('scripts/forge-core-daily-counts.sh', `#!/bin/bash\n${script}\n`); if (counter) write('iteration-counter.md', `${counter.join('\n')}\n`);
  fs.writeFileSync(cmd, `#!/bin/sh\nprintf '%s|%s|%s\\n' "$1" "$2" "$3" >> '${out}'\n`, { mode: 0o755 });
  const env = { ...process.env, FORGE_CORE_BOOTSTRAP: root, FORGE_CORE_TOLD_FILE: path.join(dir, 'told.json'), FORGE_NOTIFY_CMD: cmd };
  return { dir, root, env, file, write, look: (t) => statusOnce({ env, now: () => t }), said: () => (fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean) : []) };
}

test('1331-1: the marks: :00, :20 and :40 from 07:00 to 23:00, both included, and no other minute', () => {
  assert.equal(STATUS_EVERY, 20); const marks = []; for (let m = 0; m < 24 * 60; m++) if (statusMark(at(0, m)) && !statusMark(at(0, m - 1))) marks.push(m);
  assert.equal(marks.length, 49); assert.equal(marks[0], 7 * 60); assert.equal(marks.at(-1), 23 * 60); assert.ok(marks.every((m) => m % 20 === 0));
});
test('1331-1: a day of looks, once a minute: 49 notices, each with exactly the line, the title and the one identifier', () => {
  const m = machine(); for (let t = at(6, 30); t <= at(8, 5); t += MIN) m.look(t); assert.deepEqual(m.said(), Array(4).fill(`Forge status|${WANT}|forge-status`)); for (let t = at(22, 30); t <= at(23, 59); t += MIN) m.look(t); assert.equal(m.said().length, 6);
});
test('1331-1: a look that comes a little late still shows the mark, once; two looks in the same mark are one notice', () => { const m = machine(); m.look(at(9, 19, 59)); assert.equal(m.said().length, 0); m.look(at(9, 21, 1)); m.look(at(9, 21, 30)); assert.equal(m.said().length, 1); m.look(at(9, 40, 0)); m.look(at(9, 40, 59)); assert.equal(m.said().length, 2); });
test('1331-1: the Mac slept: what was missed is not shown afterwards; the next mark is', () => { const m = machine(); m.look(at(9, 0)); assert.equal(m.said().length, 1); for (let t = at(11, 50); t < at(12, 0); t += MIN) m.look(t); assert.equal(m.said().length, 1); m.look(at(12, 0)); assert.equal(m.said().length, 2); });
test('1331-1: the same mark on the next day is a new one; a counter of the day before counts as 0 today', () => { const m = machine(); m.look(at(9, 0)); m.look(at(9, 0, 0, 31)); assert.deepEqual(m.said().map((l) => l.split('|')[1]), [WANT, `2026-12-31 · today 0, ${LINE}`]); });
test('1331-1: the file holds the same line, written over each time', () => {
  const m = machine(); m.look(at(9, 0)); assert.equal(fs.readFileSync(m.file, 'utf8'), `${WANT}\n`); m.write('scripts/forge-core-daily-counts.sh', "echo 'CC 5/8, CCQA 1/2, WZRD 2/2, FCH 1/1'\n"); m.look(at(9, 5)); assert.equal(fs.readFileSync(m.file, 'utf8'), `${WANT}\n`);
  m.look(at(9, 20)); assert.equal(fs.readFileSync(m.file, 'utf8'), '2026-12-30 · today 9, CC 5/8, CCQA 1/2, WZRD 2/2, FCH 1/1\n'); assert.deepEqual(fs.readdirSync(path.join(m.root, 'loop')), ['status-line.txt']);
});
test('1331-1: "status unavailable", and nothing else: the script fails, says nothing or says two lines, is not there; no counter; no daily line', () => {
  for (const [why, given] of Object.entries({ fails: { script: `echo '${LINE}'; exit 3` }, silent: { script: 'true' }, 'two lines': { script: 'echo a; echo b' }, 'not there': { script: null }, 'no counter': { counter: null }, 'no daily': { counter: ['a', 'b', 'c', 'd', 'e', 'f', 'last: 1'] } })) {
    const m = machine(given); m.look(at(9, 0)); assert.deepEqual(m.said(), ['Forge status|status unavailable|forge-status'], why); assert.equal(fs.readFileSync(m.file, 'utf8'), 'status unavailable\n', why);
  }
});
test('1331-1: off: the file loop/status-line.off stops this notice only; without it, it is back', () => {
  const m = machine(); m.write('loop/status-line.off', ''); m.look(at(9, 0)); assert.deepEqual(m.said(), []); assert.equal(fs.existsSync(m.file), false);
  fs.writeFileSync(path.join(m.root, 'prompts/feedback/1331-b.md'), 'x'); fs.utimesSync(path.join(m.root, 'prompts/feedback/1331-b.md'), at(9, 0) / 1000, at(9, 0) / 1000); fs.utimesSync(path.join(m.root, 'iteration-counter.md'), at(8, 0) / 1000, at(8, 0) / 1000);
  watchOnce({ env: m.env, now: () => at(9, 20) }); m.look(at(9, 20)); assert.equal(m.said().length, 1); assert.match(m.said()[0], /^Forge: reports are waiting\|/); fs.rmSync(path.join(m.root, 'loop/status-line.off')); m.look(at(9, 40)); assert.equal(m.said().length, 2);
});
test('1331-1: the two kinds do not disturb each other: with the status between them the report notices are the ones they are alone', () => {
  const run = (both) => { const m = machine(), f = path.join(m.root, 'prompts/feedback/1331-b.md'), t0 = at(9, 0); fs.writeFileSync(f, 'x'); fs.utimesSync(f, (t0 + 5 * MIN) / 1000, (t0 + 5 * MIN) / 1000); fs.utimesSync(path.join(m.root, 'iteration-counter.md'), t0 / 1000, t0 / 1000);
    for (let i = 6; i < 90; i++) { watchOnce({ env: m.env, now: () => t0 + i * MIN }); if (both) m.look(t0 + i * MIN); } return m.said(); };
  const alone = run(false), both = run(true); assert.equal(alone.length, 3); assert.deepEqual(both.filter((l) => !l.startsWith('Forge status|')), alone); assert.equal(both.length - alone.length, 4); assert.ok(alone.every((l) => l.endsWith('|')), 'a report notice has no identifier: it replaces nothing');
});
test('1331-1: --demo-status shows one, from the command and from the installer; the installer says how to change the interval and how to switch it off', () => {
  const m = machine(), home = path.join(m.dir, 'home'), ctl = path.join(m.dir, 'launchctl'); fs.mkdirSync(home); fs.writeFileSync(ctl, '#!/bin/sh\n', { mode: 0o755 }); const env = { ...m.env, HOME: home, FORGE_LAUNCHCTL: ctl }, run = (...a) => spawnSync('bash', [path.join(HERE, 'install-forge-core-notify.sh'), ...a], { env, encoding: 'utf8' });
  assert.equal(spawnSync(process.execPath, [path.join(HERE, 'forge-core-notify.mjs'), '--demo-status'], { env, encoding: 'utf8' }).status, 0); assert.equal(run('--demo-status').status, 0); assert.equal(m.said().length, 2); assert.match(m.said()[1], /^Forge status\|.*demo.*\|forge-status$/); assert.equal(fs.existsSync(m.file), false);
  const r = run(); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /STATUS_EVERY in .*forge-core-notify\.mjs/); assert.match(r.stdout, /touch .*loop\/status-line\.off/); assert.match(r.stdout, /rm .*loop\/status-line\.off/); assert.equal(run('--uninstall').status, 0);
});
