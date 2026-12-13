// 2026-12-13-1147 C - a guarded command that never started must NOT exit 0. The incident (1146): the matrix was started from ~/.forge-mem-evidence/1132-pin/projects/forge-client-obsidian, which is a SYMLINK to the live
// checkout; scripts/heavy-guard.sh ran `node <that path>/scripts/dev/heavy-lock.mjs`, and the script's "am I the main script?" test (`import.meta.url === pathToFileURL(process.argv[1]).href`) compared the REAL path (Node resolves
// symlinks for modules) with the path as typed: false, so main() never ran, nothing was started, nothing was printed, the exit code was 0 (three silent "matrix exit 0" with an empty log).
// These tests RUN the real scripts through a symlink (the incident), and prove the second layer: a script the guard started as its entry point that does not recognise itself says so and exits 127 (the code for "could not be started").
// Scratch lock and a faked machine, so nothing depends on the Mac it runs on (as heavy-guard.test.mjs). Light: seconds.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { isMain, runAsEntry } from './dev/is-main.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const FINE = JSON.stringify({ compressedMb: 1000, swapUsedMb: 0, freePct: 80 });
const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-entry-test-'));
const env = (dir, extra = {}) => {
  const e = { ...process.env, FORGE_HEAVY_GUARD: 'on', FORGE_HEAVY_LOCK: path.join(dir, 'forge-heavy.lock'), FORGE_HEAVY_LOCK_HELD: '', FORGE_HEAVY_FAKE_MEM: FINE, FORGE_HEAVY_POLL_MS: '100', FORGE_HEAVY_SYS_MS: '100' };
  delete e.NODE_TEST_CONTEXT; delete e.FORGE_HEAVY_ENTRY;
  for (const k of Object.keys(e)) if (/^FORGE_HEAVY_(RSS|COMPRESSED|SWAP|SAMPLE|FREE|KILL|ALSO|WAIT)/.test(k)) delete e[k];
  return { ...e, ...extra };
};
/** The checkout reached through a symlink, as the pin directory of 1132 does. */
const linked = (dir) => { const l = path.join(dir, 'linked-checkout'); fs.symlinkSync(ROOT, l); return l; };
/** A wrapped command that proves it ran (a marker file) and exits 7. */
const wrapped = (mark) => ['node', '-e', `require('fs').writeFileSync(${JSON.stringify(mark)}, process.env.FORGE_HEAVY_ENTRY === undefined ? 'no-entry-var' : 'LEAKED:' + process.env.FORGE_HEAVY_ENTRY); process.exit(7)`];

test('1147 C.1: the guard started through a symlinked checkout RUNS the wrapped command and passes its exit code on (it was: exit 0, no output, nothing run)', () => {
  const dir = mk(), mark = path.join(dir, 'ran.txt');
  const r = spawnSync('bash', [path.join(linked(dir), 'scripts/heavy-guard.sh'), '--what', 'entry-test', '--', ...wrapped(mark)], { encoding: 'utf8', env: env(dir), timeout: 60_000 });
  assert.equal(r.status, 7, `exit code of the wrapped command; stderr: ${r.stderr}`);
  assert.ok(fs.existsSync(mark), 'the wrapped command ran');
  assert.match(r.stderr, /stops its whole tree over/, 'the guard says what it watches');
});

test('1147 C.2: the same with the lock only (the guard off), and with the guard only (the lock off, as inside a lock holder): each entry point runs through a symlink', () => {
  for (const extra of [{ FORGE_HEAVY_GUARD: 'off' }, { FORGE_HEAVY_LOCK: 'off' }]) {
    const dir = mk(), mark = path.join(dir, 'ran.txt');
    const r = spawnSync('bash', [path.join(linked(dir), 'scripts/heavy-guard.sh'), '--what', 'entry-test', '--', ...wrapped(mark)], { encoding: 'utf8', env: env(dir, extra), timeout: 60_000 });
    assert.equal(r.status, 7, `${JSON.stringify(extra)}: exit code; stderr: ${r.stderr}`);
    assert.ok(fs.existsSync(mark), `${JSON.stringify(extra)}: the wrapped command ran`);
  }
});

test('1147 C.3: the wrapped command never sees the entry marker (a test run under the guard imports these scripts as modules and must not be refused)', () => {
  const dir = mk(), mark = path.join(dir, 'ran.txt');
  spawnSync('bash', [path.join(ROOT, 'scripts/heavy-guard.sh'), '--what', 'entry-test', '--', ...wrapped(mark)], { encoding: 'utf8', env: env(dir), timeout: 60_000 });
  assert.equal(fs.readFileSync(mark, 'utf8'), 'no-entry-var');
});

test('1147 C.4: isMain is true for the script as typed, through a symlink, and by a relative path; false for another file and for no argument', () => {
  const dir = mk(), lockScript = path.join(ROOT, 'scripts/dev/heavy-lock.mjs'), url = new URL(`file://${lockScript}`).href;
  assert.equal(isMain(url, lockScript), true);
  assert.equal(isMain(url, path.join(linked(dir), 'scripts/dev/heavy-lock.mjs')), true, 'through a symlink');
  assert.equal(isMain(url, path.relative(process.cwd(), lockScript)), true, 'relative');
  assert.equal(isMain(url, path.join(ROOT, 'scripts/heavy-guard.mjs')), false);
  assert.equal(isMain(url, undefined), false);
  assert.equal(isMain(url, path.join(dir, 'does-not-exist.mjs')), false, 'a path that is not there is not the main script');
});

test('1147 C.5: a script the guard started as its ENTRY POINT that does not recognise itself as the main script refuses with one line and exit 127 (not 0, and the wrapped command is not run); unmarked it stays a plain module', () => {
  const dir = mk(), fixture = path.join(dir, 'fixture.mjs');
  fs.writeFileSync(fixture, `import { runAsEntry } from ${JSON.stringify(path.join(ROOT, 'scripts/dev/is-main.mjs'))};\nrunAsEntry('file:///somewhere/else.mjs', 'fixture.mjs', () => { console.log('RAN'); });\nconsole.log('LOADED');\n`);
  const marked = spawnSync('node', [fixture], { encoding: 'utf8', env: env(dir, { FORGE_HEAVY_ENTRY: 'heavy-lock.mjs,fixture.mjs' }) });
  assert.equal(marked.status, 127, marked.stderr);
  assert.doesNotMatch(marked.stdout, /RAN|LOADED/);
  assert.equal(marked.stderr.trim().split('\n').length, 1, 'one line');
  assert.match(marked.stderr, /fixture\.mjs: refused.*did not recognise itself.*wrapped command was NOT run/);
  const plain = spawnSync('node', [fixture], { encoding: 'utf8', env: env(dir) });
  assert.equal(plain.status, 0); assert.match(plain.stdout, /LOADED/); assert.doesNotMatch(plain.stdout, /RAN/);
  const mainOne = spawnSync('node', [fixture], { encoding: 'utf8', env: env(dir, { FORGE_HEAVY_ENTRY: 'heavy-lock.mjs' }) });
  assert.equal(mainOne.status, 0, 'the list names other scripts, not this one: a plain module');
});

test('1147 C.6: runAsEntry starts main when the script IS the main script, and takes its own name off the marker for the commands it starts', () => {
  const dir = mk(), fixture = path.join(dir, 'fixture2.mjs');
  fs.writeFileSync(fixture, `import { runAsEntry } from ${JSON.stringify(path.join(ROOT, 'scripts/dev/is-main.mjs'))};\nrunAsEntry(import.meta.url, 'fixture2.mjs', () => { console.log('RAN ' + (process.env.FORGE_HEAVY_ENTRY ?? 'none')); });\n`);
  const a = spawnSync('node', [fixture], { encoding: 'utf8', env: env(dir, { FORGE_HEAVY_ENTRY: 'heavy-guard.mjs,fixture2.mjs' }) });
  assert.equal(a.stdout.trim(), 'RAN heavy-guard.mjs');
  const b = spawnSync('node', [fixture], { encoding: 'utf8', env: env(dir, { FORGE_HEAVY_ENTRY: 'fixture2.mjs' }) });
  assert.equal(b.stdout.trim(), 'RAN none');
});

test('1147 C.7 (a mechanism pin): heavy-guard.sh marks the entry points it execs, and the three scripts that wrap a command start through runAsEntry', () => {
  const sh = fs.readFileSync(path.join(ROOT, 'scripts/heavy-guard.sh'), 'utf8');
  assert.match(sh, /FORGE_HEAVY_ENTRY=/);
  for (const f of ['scripts/heavy-guard.mjs', 'scripts/dev/heavy-lock.mjs']) assert.match(fs.readFileSync(path.join(ROOT, f), 'utf8'), /runAsEntry\(import\.meta\.url, '[a-z-]+\.mjs'/, f);
  assert.match(fs.readFileSync(path.join(ROOT, 'scripts/heavy-mem-report.mjs'), 'utf8'), /isMain\(import\.meta\.url\)/);
});
