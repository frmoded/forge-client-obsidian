// 2026-12-18-1190 (Forge removal, step 2's proof): scripts/check-removed-note-links.mjs reports every `[[...]]` and `data-href` link into the removal set (scripts/removed-notes.txt, the 32 notes step 3b deletes) from a note OUTSIDE the set,
// every "Press Run" / "Forge-click" / "click Run" wording outside it, and keeps README.md and the `*_bu.md` backups on their own lines (allowed to remain until later). A small fixture vault pins each rule, the real bundled vault pins the state
// the teaching notes were left in, and the same script is run as the driver would run it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { checkRemovedNoteLinks, readVaultNotes } from './check-removed-note-links-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIX = path.join(ROOT, 'test', 'fixtures', 'removed-note-links');
const VAULT = path.join(FIX, 'vault');
const REMOVED = ['exercises/build_triad.md', 'exercises/chord_progression.md'];
const cli = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'check-removed-note-links.mjs'), ...args], { encoding: 'utf8' });
const lines = (xs) => xs.map((x) => `${x.file}:${x.line}`);

test('the fixture vault: every kind of link into the set is found, with the file and the line; the set\'s own notes, the hidden folder and clean links are not', () => {
  const r = checkRemovedNoteLinks({ notes: readVaultNotes(VAULT), removed: REMOVED });
  assert.deepEqual(lines(r.links), ['chord/bad.md:3', 'chord/bad.md:3', 'chord/bad.md:3', 'chord/bad.md:4']);
  assert.deepEqual(r.links.map((l) => [l.target, l.note]), [['build_triad', 'exercises/build_triad.md'], ['exercises/build_triad', 'exercises/build_triad.md'], ['exercises/build_triad', 'exercises/build_triad.md'], ['exercises/build_triad', 'exercises/build_triad.md']]);
  assert.ok(!r.links.some((l) => l.file === 'chord/clean.md' || l.file.startsWith('exercises/') || l.file.startsWith('.obsidian')), 'clean links, the set\'s own notes and hidden folders are never reported');
});

test('the three wordings are found outside the set, in any letter case, one per line; the same words inside the set are not reported', () => {
  const r = checkRemovedNoteLinks({ notes: readVaultNotes(VAULT), removed: REMOVED });
  assert.deepEqual(lines(r.wording), ['chord/bad.md:5', 'chord/bad.md:5', 'chord/bad.md:5']);
  assert.deepEqual(r.wording.map((w) => w.word.toLowerCase()), ['press run', 'click run', 'forge-click']);
  assert.ok(!r.wording.some((w) => w.file.startsWith('exercises/')));
});

test('a name shared by a removed note and a kept note is AMBIGUOUS (listed, not hidden); a full path to the kept note is not a link into the set', () => {
  const r = checkRemovedNoteLinks({ notes: readVaultNotes(VAULT), removed: REMOVED });
  assert.deepEqual(r.ambiguous.map((a) => [a.file, a.line, a.target]), [['chord/ambiguous.md', 1, 'chord_progression']]);
  assert.ok(!r.links.some((l) => l.file === 'chord/clean.md'), '[[chord/function/chord_progression|chord_progression]] goes to the teaching note');
});

test('README.md and the *_bu.md backups are reported on their own lines and do not count as problems', () => {
  const r = checkRemovedNoteLinks({ notes: readVaultNotes(VAULT), removed: REMOVED });
  assert.deepEqual(r.readme.links.map((l) => l.file), ['README.md']); assert.deepEqual(r.readme.wording.map((l) => l.file), ['README.md']);
  assert.deepEqual(r.backups.links.map((l) => l.file), ['old_bu.md']); assert.deepEqual(r.backups.wording.map((l) => l.file), ['old_bu.md']);
  assert.equal(r.problems, 4 + 3 + 1, 'links + wording + ambiguous outside README and the backups');
});

test('a clean vault gives 0 problems; an empty removal set or no notes THROWS (looked-at-nothing is never "clean"); an entry whose note is already gone is reported as absent, not an error', () => {
  const clean = [{ rel: 'a.md', text: 'See [[b]].\n' }, { rel: 'b.md', text: 'B\n' }, { rel: 'gone/x.md', text: 'Press Run [[a]]\n' }];
  assert.equal(checkRemovedNoteLinks({ notes: clean, removed: ['gone/x.md'] }).problems, 0);
  assert.throws(() => checkRemovedNoteLinks({ notes: clean, removed: [] }), /empty removal/);
  assert.throws(() => checkRemovedNoteLinks({ notes: [], removed: ['gone/x.md'] }), /no notes/);
  const r = checkRemovedNoteLinks({ notes: clean, removed: ['gone/x.md', 'nothere/y.md'] });
  assert.deepEqual(r.absent, ['nothere/y.md']); assert.equal(r.problems, 0);
});

test('AFTER step 3b: with the removed notes gone from the vault, a link left pointing at one is still found (a bare name, a path with a heading, a data-href), and a name shared with a kept note is still ambiguous', () => {
  const notes = [
    { rel: 'keep/x.md', text: 'kept\n' },
    { rel: 'a.md', text: 'one [[gone/y]] two [[gone/y#h|alias]]\nthree [[y]]\n<a class="internal-link" data-href="gone/y" href="gone/y">y</a>\nand [[x]] names both a kept note and a removed one\nPress Run\n' },
    { rel: 'b.md', text: 'clean [[keep/x]]\n' },
  ];
  const r = checkRemovedNoteLinks({ notes, removed: ['gone/y.md', 'gone/x.md'] });
  assert.deepEqual(r.absent, ['gone/y.md', 'gone/x.md']);
  assert.deepEqual(lines(r.links), ['a.md:1', 'a.md:1', 'a.md:2', 'a.md:3']);
  assert.deepEqual(r.ambiguous.map((a) => [a.file, a.line, a.target]), [['a.md', 4, 'x']]);
  assert.equal(r.wording.length, 1);
  assert.equal(r.problems, 4 + 1 + 1);
});

test('the script: exit 1 and the lines for the fixture vault; exit 0 for a clean one; exit 2 on bad usage', () => {
  const bad = cli(VAULT, '--list', path.join(FIX, 'removed.txt'), '--vault-name', 'music-theory');
  assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  assert.match(bad.stdout, /chord\/bad\.md:3\s+\[\[build_triad\]\]\s+->\s+exercises\/build_triad\.md/);
  assert.match(bad.stdout, /README\.md/); assert.match(bad.stdout, /old_bu\.md/);
  assert.match(bad.stdout, /8 problems/);
  const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'rnl-'));
  try {
    fs.mkdirSync(path.join(tmp, 'gone')); fs.writeFileSync(path.join(tmp, 'a.md'), 'A\n'); fs.writeFileSync(path.join(tmp, 'gone', 'x.md'), 'X\n'); fs.writeFileSync(path.join(tmp, 'list.txt'), 'v/gone/x.md\n');
    const ok = cli(tmp, '--list', path.join(tmp, 'list.txt'), '--vault-name', 'v');
    assert.equal(ok.status, 0, ok.stdout + ok.stderr); assert.match(ok.stdout, /0 problems/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  assert.equal(cli().status, 2); assert.equal(cli('/nonexistent-dir-1190').status, 2);
});

test('THE BUNDLED VAULT: the teaching notes hold 0 links into the 32 removed notes and 0 of the three wordings outside README.md and the *_bu.md backups (the state 1188 left them in); README and the backups are listed', () => {
  const r = cli(path.join(ROOT, 'assets', 'vaults', 'music-theory'));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /0 problems/);
  assert.match(r.stdout, /README\.md/);
});
