// 2026-12-13-1147 A.3: the 1137 and 1142 measures compare the gadgets with "the vault as it was" (`--before <dir>`), a directory the caller had to build by hand from git (`git show 65a862d:<path>`), so the "before" of a drain under test was
// whatever the caller remembered. `--before` now also takes a COMMIT of the vault under test (the commit before the drain): scripts/dev/before-vault.mjs exports that commit's gadget folder to ~/.forge-mem-evidence/ and hands the measure the
// directory. A directory still works. These tests run the real helper on a scratch git repo.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { resolveBefore } from '../scripts/dev/before-vault.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const git = (cwd: string, ...a: string[]) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.test', ...a], { encoding: 'utf8' }).trim();
function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'before-vault-')); git(dir, 'init', '-q');
  const f = path.join(dir, 'chord_progressions/resources/html/g.html'); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, 'v1'); git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'one'); const one = git(dir, 'rev-parse', 'HEAD');
  fs.writeFileSync(f, 'v2'); git(dir, 'commit', '-qam', 'two');
  return { dir, one, two: git(dir, 'rev-parse', 'HEAD') };
}
const out = () => fs.mkdtempSync(path.join(os.tmpdir(), 'before-out-'));

test('1147 A.3: a commit of the vault is exported to a directory holding the gadget folder as it was at that commit (and not as it is now)', () => {
  const r = repo(), o = out();
  const dir = resolveBefore(r.one, { vault: r.dir, outRoot: o });
  assert.equal(fs.readFileSync(path.join(dir, 'chord_progressions/resources/html/g.html'), 'utf8'), 'v1');
  assert.equal(fs.readFileSync(path.join(r.dir, 'chord_progressions/resources/html/g.html'), 'utf8'), 'v2', 'the live vault is untouched');
  assert.equal(path.dirname(dir), o); assert.match(path.basename(dir), new RegExp(`^before-${r.one.slice(0, 10)}`));
  const twice = resolveBefore(r.one, { vault: r.dir, outRoot: o }); assert.equal(twice, dir, 'the same commit is exported once');
});

test('1147 A.3: a short sha and a branch name work, a directory is passed through as it was, and what is neither is refused with the value in the message', () => {
  const r = repo(), o = out();
  const short = resolveBefore(r.one.slice(0, 7), { vault: r.dir, outRoot: o }); assert.equal(fs.readFileSync(path.join(short, 'chord_progressions/resources/html/g.html'), 'utf8'), 'v1');
  const head1 = resolveBefore('HEAD~1', { vault: r.dir, outRoot: o }); assert.equal(fs.readFileSync(path.join(head1, 'chord_progressions/resources/html/g.html'), 'utf8'), 'v1');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'before-dir-')); assert.equal(resolveBefore(folder, { vault: r.dir, outRoot: o }), folder);
  assert.throws(() => resolveBefore('no-such-commit', { vault: r.dir, outRoot: o }), /--before "no-such-commit" is neither a directory nor a commit of/);
  assert.throws(() => resolveBefore('', { vault: r.dir, outRoot: o }), /--before is required/);
});

test('1147 A.3: a commit that has no gadget folder is refused (an empty export would make every "before" verdict meaningless)', () => {
  const r = repo(), o = out();
  const empty = path.join(os.tmpdir(), `before-empty-${process.pid}`); fs.mkdirSync(empty, { recursive: true }); git(empty, 'init', '-q'); fs.writeFileSync(path.join(empty, 'x.txt'), 'x'); git(empty, 'add', '.'); git(empty, 'commit', '-qm', 'x');
  assert.throws(() => resolveBefore('HEAD', { vault: empty, outRoot: o }), /holds no chord_progressions\/resources\/html/);
  void r;
});

test('1147 A.3 (a mechanism pin): the 1137 and 1142 measures take --before through resolveBefore', () => {
  for (const f of ['scripts/dev/measure-progression-random-1137.mjs', 'scripts/dev/measure-progression-marks-1142.mjs']) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.match(s, /resolveBefore\(/, f); assert.doesNotMatch(s, /BEFORE = expand\(arg\('--before'/, `${f}: no private parsing of --before`);
  }
});
