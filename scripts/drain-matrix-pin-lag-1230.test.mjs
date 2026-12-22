// 2026-12-22-1230 (b, 1223's suggestion): the matrix's pin check (1150 C, scripts/drain-matrix.sh `pin_check`) refused whenever the detached music-theory clone was behind the vault repo it was cloned from, and called it "bundle-lag", even when the commits the vault
// is ahead by touch nothing the bundle carries (a note's backup `_bu.md`, an `.obsidian` file, a scratch `_spike` file: scripts/exclusions.mjs is the bundle's own rule). The check now says what it sees: it lists the commits that are ahead and the files they
// touch (each marked carried or not carried by the bundle), PASSES with a note when none of those files is carried by the bundle, and still FAILS (one FAIL sentence as before, the list before it) when one is. FORGE_PIN_EXPECT keeps its meaning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { git, matrix, projects, skip, write } from './test-support/matrix-stubs.mjs';
import { carriedByBundle, classifyAhead, parseAheadLog, reportText } from './pin-lag-core.mjs';

const REPORT = path.resolve(import.meta.dirname, 'pin-lag-report.mjs');
/** The stub project with `music-theory` replaced by a detached clone of a source repo; the source then gets one commit per entry of `commits` ({ subject, files: { path: text } }). */
function pinned(commits) {
  const p = projects(), srcDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pin-lag-source-'));
  git(srcDir, 'init', '-q', '-b', 'main'); write(srcDir, 'README.md', '# vault\n'); git(srcDir, 'add', '-A'); git(srcDir, 'commit', '-q', '-m', 'vault v1');
  const clone = path.join(p.dir, 'music-theory'); fs.rmSync(clone, { recursive: true, force: true }); git(p.dir, 'clone', '-q', srcDir, clone);
  const first = git(clone, 'rev-parse', 'HEAD').trim(); git(clone, 'checkout', '-q', '--detach', first);
  for (const c of commits) { for (const [f, text] of Object.entries(c.files)) write(srcDir, f, text); git(srcDir, 'add', '-A'); git(srcDir, 'commit', '-q', '-m', c.subject); }
  return { p, srcDir, clone, first, head: git(srcDir, 'rev-parse', 'HEAD').trim(), done: () => { p.done(); fs.rmSync(srcDir, { recursive: true, force: true }); } };
}

test('1230 b.1 carriedByBundle follows the bundle\'s own rule (scripts/exclusions.mjs): notes, pages and forge.toml are carried; .obsidian, .forge, .gitignore, _spike*, _scratch*, *_bu.md, .pyc, dist and build are not, at any depth', () => {
  for (const f of ['forge.toml', 'triads/building a triad.md', 'circle_of_fifths/resources/html/circle_of_fifths.html', 'glossary/Glossary.md', 'README.md']) assert.equal(carriedByBundle(f), true, f);
  for (const f of ['.obsidian/app.json', '.obsidian/plugins/x/data.json', '.forge/state.json', '.gitignore', '.DS_Store', 'triads/Triads_bu.md', 'scales/_spike1.md', '_scratch.md', 'x/y/__pycache__/a.pyc', 'dist/a.js', 'tools/build/x.txt']) assert.equal(carriedByBundle(f), false, f);
});

test('1230 b.2 parseAheadLog and classifyAhead: the commits in order, the files of each (a deletion and an addition for a rename), each marked carried or not; the verdict is "none carried" only when no file of any commit is carried', () => {
  const log = '\x01aaa1111\tfirst change\n.obsidian/app.json\n\n\x01bbb2222\tsecond: a note and a backup\ntriads/Triads_bu.md\nglossary/Glossary.md\n\n\x01ccc3333\tthird, no files\n';
  const commits = parseAheadLog(log); assert.deepEqual(commits.map((c) => [c.sha, c.subject, c.files]), [['aaa1111', 'first change', ['.obsidian/app.json']], ['bbb2222', 'second: a note and a backup', ['triads/Triads_bu.md', 'glossary/Glossary.md']], ['ccc3333', 'third, no files', []]]);
  const c = classifyAhead(commits); assert.equal(c.noneCarried, false); assert.deepEqual(c.carriedFiles, ['glossary/Glossary.md']);
  assert.deepEqual(c.commits[1].files, [{ path: 'triads/Triads_bu.md', carried: false }, { path: 'glossary/Glossary.md', carried: true }]);
  assert.equal(classifyAhead(commits.slice(0, 1)).noneCarried, true); assert.equal(classifyAhead([]).noneCarried, true);
  const text = reportText(c, { have: 'aaaaaaaaaaaa', want: 'bbbbbbbbbbbb' });
  assert.match(text, /3 commits? ahead/); assert.match(text, /first change/); assert.match(text, /glossary\/Glossary\.md.*carried by the bundle/); assert.match(text, /Triads_bu\.md.*not carried/);
});

test('1230 b.3 the report as a program: exit 0 and a note when the commits ahead touch no carried file, exit 1 and the list when one does, exit 2 on a usage error', () => {
  const t = pinned([{ subject: 'wizard: a backup and an editor file', files: { 'triads/Triads_bu.md': 'bu\n', '.obsidian/app.json': '{}\n' } }]);
  try {
    const ok = spawnSync(process.execPath, [REPORT, t.srcDir, t.first, t.head], { encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr); assert.match(ok.stdout, /1 commit ahead/); assert.match(ok.stdout, /wizard: a backup and an editor file/); assert.match(ok.stdout, /none of these files is carried by the bundle/);
    write(t.srcDir, 'glossary/Glossary.md', 'g\n'); git(t.srcDir, 'add', '-A'); git(t.srcDir, 'commit', '-q', '-m', 'wizard: a glossary term');
    const bad = spawnSync(process.execPath, [REPORT, t.srcDir, t.first, git(t.srcDir, 'rev-parse', 'HEAD').trim()], { encoding: 'utf8' });
    assert.equal(bad.status, 1, bad.stdout + bad.stderr); assert.match(bad.stdout, /2 commits ahead/); assert.match(bad.stdout, /glossary\/Glossary\.md.*carried by the bundle/); assert.match(bad.stdout, /the bundle carries/);
    assert.equal(spawnSync(process.execPath, [REPORT], { encoding: 'utf8' }).status, 2);
  } finally { t.done(); }
});

test('1230 b.4 THE MATRIX: a detached clone behind a vault repo that is ahead only by commits touching no carried file runs, says so in a "pin:" note with the commits and the files; no FORGE_PIN_EXPECT needed', { skip }, () => {
  const t = pinned([{ subject: 'wizard: a note backup', files: { 'triads/Triads_bu.md': 'bu\n' } }, { subject: 'editor state', files: { '.obsidian/workspace.json': '{}\n' } }]);
  try {
    const r = matrix(t.p, ['--no-forge'], { TEST_MS: '100' });
    assert.equal(r.status, 0, r.out + r.err); assert.doesNotMatch(r.err, /^FAIL:/m);
    assert.match(r.out, new RegExp(`^pin: music-theory is the detached clone at ${t.first.slice(0, 8)}, the vault repo is at ${t.head.slice(0, 8)}: .*touch no file the bundle carries`, 'm'));
    assert.match(r.out, /wizard: a note backup/); assert.match(r.out, /triads\/Triads_bu\.md/); assert.match(r.out, /editor state/);
    assert.equal(git(t.clone, 'rev-parse', 'HEAD').trim(), t.first, 'the matrix did not move the clone');
  } finally { t.done(); }
});

test('1230 b.5 THE MATRIX still refuses when one commit ahead touches a carried file: one FAIL sentence as before (it names both commits and the fix), and the list of the commits and files comes before it', { skip }, () => {
  const t = pinned([{ subject: 'wizard: a backup', files: { 'triads/Triads_bu.md': 'bu\n' } }, { subject: 'wizard: a glossary term', files: { 'glossary/Glossary.md': 'g\n' } }]);
  try {
    const r = matrix(t.p, ['--no-forge'], { TEST_MS: '100' });
    assert.equal(r.status, 1, r.out + r.err);
    const said = r.err.split('\n').filter((l) => /^FAIL:/.test(l)); assert.equal(said.length, 1, r.err);
    assert.ok(said[0].includes('detached clone') && said[0].includes(t.first.slice(0, 8)) && said[0].includes(t.head.slice(0, 8)) && said[0].includes('FORGE_PIN_EXPECT=<sha>'), said[0]);
    assert.match(r.err, /2 commits ahead/); assert.match(r.err, /wizard: a glossary term/); assert.match(r.err, /glossary\/Glossary\.md.*carried by the bundle/);
    assert.ok(r.err.indexOf('2 commits ahead') < r.err.indexOf('FAIL:'), 'the list comes before the sentence');
    assert.equal(git(t.clone, 'rev-parse', 'HEAD').trim(), t.first, 'the matrix did not move the clone');
  } finally { t.done(); }
});
