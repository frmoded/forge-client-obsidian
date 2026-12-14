// 2026-12-14-1150 C (1148's message, item 1): the trap that made the first 1148 matrix red at `bundle-lag`. The matrix run from ~/.forge-mem-evidence/1132-pin/projects tests the `music-theory` entry under PROJECTS, which there is a DETACHED CLONE of the
// vault repo (origin = the live repo). The vault had a new commit the clone did not, so the bundle (committed in the client) was ahead of the vault under test and the music leg failed at `bundle-lag`, after minutes of building.
// The matrix now refuses at its start, with one sentence that names the fix, when that entry is a detached clone whose HEAD differs from the HEAD of the repo it was cloned from. It does not move the clone and does not replace it by a symlink.
// Run against the real scripts/drain-matrix.sh over the stub projects of the other matrix tests (test-support/matrix-stubs.mjs). Controls: a clone at the origin's HEAD runs; a clone on a branch, a clone with no origin, and a clone whose origin is not a local repository are not judged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPOS, git, matrix, projects, skip, write } from './test-support/matrix-stubs.mjs';

/** The stub project with `music-theory` replaced by a clone of a separate source repo; the source then gets `ahead` more commits. Returns the pieces. */
function pinned({ detached = true, ahead = 1, origin = 'local' } = {}) {
  const p = projects();
  const srcDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pin-source-'));
  git(srcDir, 'init', '-q', '-b', 'main'); write(srcDir, 'README.md', '# vault\n'); git(srcDir, 'add', '-A'); git(srcDir, 'commit', '-q', '-m', 'vault v1');
  const clone = path.join(p.dir, 'music-theory');
  fs.rmSync(clone, { recursive: true, force: true });
  git(p.dir, 'clone', '-q', srcDir, clone);
  const first = git(clone, 'rev-parse', 'HEAD').trim();
  if (detached) git(clone, 'checkout', '-q', '--detach', first);
  for (let i = 0; i < ahead; i++) { write(srcDir, `n${i}.md`, `note ${i}\n`); git(srcDir, 'add', '-A'); git(srcDir, 'commit', '-q', '-m', `vault v${i + 2}`); }
  if (origin === 'none') git(clone, 'remote', 'remove', 'origin');
  if (origin === 'url') git(clone, 'remote', 'set-url', 'origin', 'https://pin-test.invalid/music-theory.git');
  const head = git(srcDir, 'rev-parse', 'HEAD').trim();
  return { p, srcDir, clone, first, head, done: () => { p.done(); fs.rmSync(srcDir, { recursive: true, force: true }); } };
}
const registered = (p) => REPOS.flatMap((r) => git(path.join(p.dir, r), 'worktree', 'list', '--porcelain').split('\n').filter((l) => /^worktree .*\/drain-matrix\./.test(l)));

test('1150 C.1 a detached music-theory clone behind the repo it was cloned from: the matrix refuses at its start with one sentence that names both commits and the fix, builds nothing, and moves nothing', { skip }, () => {
  const t = pinned();
  try {
    const r = matrix(t.p, ['--no-forge'], { TEST_MS: '100' });
    assert.equal(r.status, 1, r.out + r.err);
    const said = r.err.split('\n').filter((l) => /^FAIL:/.test(l));
    assert.equal(said.length, 1, `one FAIL line: ${r.err}`);
    assert.ok(said[0].includes('music-theory') && said[0].includes('detached clone'), said[0]);
    assert.ok(said[0].includes(t.first.slice(0, 8)) && said[0].includes(t.head.slice(0, 8)), 'the clone\'s commit and the vault\'s');
    assert.ok(said[0].includes(`git -C ${t.clone} fetch origin && git -C ${t.clone} checkout --detach ${t.head.slice(0, 8)}`), `the fix as a command: ${said[0]}`);
    assert.ok(!said[0].includes('\n') && said[0].split(/\.\s/).length <= 2, 'one sentence');
    assert.ok(!/== worktrees in/.test(r.out), 'refused before the matrix made a worktree');
    assert.deepEqual(registered(t.p), [], 'nothing registered');
    assert.equal(git(t.clone, 'rev-parse', 'HEAD').trim(), t.first, 'the matrix did not move the clone');
    assert.ok(!fs.lstatSync(t.clone).isSymbolicLink(), 'and did not replace it by a symlink');
  } finally { t.done(); }
});

test('1150 C.2 controls: a detached clone AT its origin\'s HEAD runs; a clone on a branch, a clone with no origin and a clone whose origin is a URL (no network) are not judged', { skip }, () => {
  for (const [name, opt] of [['at the origin head', { ahead: 0 }], ['on a branch, behind', { detached: false }], ['no origin', { origin: 'none' }], ['origin is a url', { origin: 'url' }]]) {
    const t = pinned(opt);
    try {
      const r = matrix(t.p, ['--no-forge'], { TEST_MS: '100' });
      assert.equal(r.status, 0, `${name}: ${r.out}${r.err}`);
      assert.ok(!/detached clone/.test(r.err + r.out), name);
    } finally { t.done(); }
  }
});

// The window the prompt itself creates (1150: "wizard commits may land mid-drain: do not push or sync them until the sync prompt"): the vault repo is AHEAD of the commit the committed bundle was synced from, on purpose, and the matrix must test the bundle's own commit.
// A literal "refuse when HEAD differs" would block every matrix in that window, so the refusal's sentence offers the narrow way out: say which commit the bundle carries (FORGE_PIN_EXPECT=<sha>); the clone must BE that commit.
test('1150 C.3 FORGE_PIN_EXPECT names the commit the bundle carries: a clone exactly there runs (and says so) although the vault repo is ahead; a clone anywhere else is still refused, naming both commits', { skip }, () => {
  const t = pinned({ ahead: 2 });
  try {
    const r = matrix(t.p, ['--no-forge'], { TEST_MS: '100', FORGE_PIN_EXPECT: t.first.slice(0, 8) });
    assert.equal(r.status, 0, r.out + r.err);
    assert.match(r.out, new RegExp(`^pin: music-theory is the detached clone at ${t.first.slice(0, 8)}, as FORGE_PIN_EXPECT says \\(the vault repo is at ${t.head.slice(0, 8)}\\)$`, 'm'));
    const other = matrix(t.p, ['--no-forge'], { TEST_MS: '100', FORGE_PIN_EXPECT: t.head.slice(0, 8) });   // the clone does not have that commit
    assert.equal(other.status, 1, other.out + other.err);
    assert.match(other.err, /^FAIL: .*FORGE_PIN_EXPECT=/m);
    git(t.clone, 'fetch', '-q', 'origin');
    const wrongSpot = matrix(t.p, ['--no-forge'], { TEST_MS: '100', FORGE_PIN_EXPECT: t.head.slice(0, 8) });   // the commit exists now, but the clone is not on it
    assert.equal(wrongSpot.status, 1, wrongSpot.out + wrongSpot.err);
    const said = wrongSpot.err.split('\n').filter((l) => /^FAIL:/.test(l)); assert.equal(said.length, 1);
    assert.ok(said[0].includes(t.first.slice(0, 8)) && said[0].includes(t.head.slice(0, 8)) && said[0].includes('FORGE_PIN_EXPECT'), said[0]);
    assert.deepEqual(registered(t.p), []);
  } finally { t.done(); }
});

test('1150 C.4 the refusal of C.1 tells the way out for the wizard window: its sentence names FORGE_PIN_EXPECT', { skip }, () => {
  const t = pinned();
  try {
    const r = matrix(t.p, ['--no-forge'], { TEST_MS: '100' }); assert.equal(r.status, 1);
    assert.match(r.err, /^FAIL: .*FORGE_PIN_EXPECT=<sha>/m);
  } finally { t.done(); }
});

// found by the first matrix of this drain (a real matrix started with FORGE_PIN_EXPECT=<sha> runs these very tests, and the variable reached the stub matrices they start: C.1 and C.4 went red inside it): the stub matrices never inherit the driver's FORGE_PIN_EXPECT.
test('1150 C.5 a FORGE_PIN_EXPECT in the environment of the test run does not reach the stub matrices (matrix() clears it), so a matrix started with the variable can run these tests', { skip }, () => {
  const t = pinned();
  const was = process.env.FORGE_PIN_EXPECT; process.env.FORGE_PIN_EXPECT = t.first.slice(0, 8);
  try {
    const r = matrix(t.p, ['--no-forge'], { TEST_MS: '100' });
    assert.equal(r.status, 1, 'the clone is behind and nothing declared it for THIS matrix: refused, as in C.1\n' + r.out + r.err);
    assert.ok(!/^pin: /m.test(r.out), 'the variable did not reach the stub matrix');
  } finally { if (was === undefined) delete process.env.FORGE_PIN_EXPECT; else process.env.FORGE_PIN_EXPECT = was; t.done(); }
});
