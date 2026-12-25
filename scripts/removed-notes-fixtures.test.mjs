// 2026-12-18-1189 (Forge removal, step 3a) — the 32 notes the plan removes from the music-theory vault in step 3b (exercises/ 20, slow_burn/ 4, percussion/loom and murmuration, the six action notes
// of rhythm_data/) live on as VERBATIM FIXTURES under test/fixtures/removed-notes/, so the tests that read them as real data (the shipped-note engine tests, the open-time ratchet, the action-note
// audit, the fixed-point sweep, the HELD-note reason) keep running, with the same counts, after the notes leave the bundle. This file pins the mechanism itself, in the terms that hold BOTH before and
// after step 3b: the list is the plan's list (40 since 2026-12-25-1294: h3 step 3 took the eight rhythm_pattern_ data notes out of rhythm_data/); the fixtures are exactly the list; each fixture equals the bundled copy while that copy exists (so a fixture cannot drift from what shipped); the pure
// gate check lets an absent note pass only when it is on the list; the release zip requires no removed note.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { FIXTURES, absentFixtureNotes, fixtureText, missingRequired, removedNotes } from './removed-notes-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLE = path.join(ROOT, 'assets', 'vaults', 'music-theory');
const walk = (dir, base = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${base}${e.name}/`) : [`${base}${e.name}`]));

test('the removal list is the plan\'s 32 notes and the eight pattern notes of 1294: exercises/ 20, slow_burn/ 4, percussion/loom and murmuration, the fourteen of rhythm_data/; one form, no duplicates', () => {
  const list = removedNotes();
  assert.equal(list.length, 40);
  assert.equal(new Set(list).size, 40, 'no duplicates');
  for (const r of list) assert.match(r, /^music-theory\/[^/].*\.md$/, r);
  const under = (p) => list.filter((r) => r.startsWith(`music-theory/${p}/`)).length;
  assert.deepEqual([under('exercises'), under('slow_burn')], [20, 4]);
  assert.deepEqual(list.filter((r) => r.startsWith('music-theory/percussion/')), ['music-theory/percussion/loom.md', 'music-theory/percussion/murmuration.md']);
  assert.deepEqual(list.filter((r) => r.startsWith('music-theory/rhythm_data/')), [
    'music-theory/rhythm_data/rhythm_accented.md', 'music-theory/rhythm_data/rhythm_extended_building.md', 'music-theory/rhythm_data/rhythm_extended_fills.md',
    'music-theory/rhythm_data/rhythm_extended_ghost.md', 'music-theory/rhythm_data/rhythm_multiplex.md', 'music-theory/rhythm_data/rhythm_sequence.md',
    'music-theory/rhythm_data/rhythm_pattern_bell_12_8.md', 'music-theory/rhythm_data/rhythm_pattern_clave_rumba_3_2.md', 'music-theory/rhythm_data/rhythm_pattern_clave_son_3_2.md',
    'music-theory/rhythm_data/rhythm_pattern_hemiola.md', 'music-theory/rhythm_data/rhythm_pattern_straight_rock.md', 'music-theory/rhythm_data/rhythm_pattern_syncopated.md',
    'music-theory/rhythm_data/rhythm_pattern_tha_dhi_gi_na_thom.md', 'music-theory/rhythm_data/rhythm_pattern_tresillo.md',
  ], 'the six action notes, then the eight data notes');
  assert.ok(!fs.existsSync(path.join(BUNDLE, 'rhythm_data')), 'the bundle carries no rhythm_data/ folder any more');
});

test('the fixtures are exactly the listed notes: no file more, none fewer, none empty', () => {
  const have = walk(FIXTURES).sort();
  assert.deepEqual(have, removedNotes().slice().sort());
  for (const r of removedNotes()) assert.ok(fixtureText(r).length > 40, `${r} is a real note`);
});

test('each fixture is byte-for-byte the bundled copy while the bundled copy exists (before step 3b); a note the bundle no longer carries is on the list (after it); the two add up to 40', () => {
  let same = 0, gone = 0;
  for (const r of removedNotes()) {
    const inBundle = path.join(BUNDLE, r.replace(/^music-theory\//, ''));
    if (fs.existsSync(inBundle)) { assert.equal(fs.readFileSync(inBundle, 'utf8'), fixtureText(r), `${r}: the fixture differs from the shipped note`); same++; } else gone++;
  }
  assert.equal(same + gone, 40);
});

test('absentFixtureNotes: only the fixture notes a vault directory does not carry, with the fixture file to read, sorted', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'removed-notes-'));
  try {
    fs.mkdirSync(path.join(dir, 'exercises'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'exercises', 'build_triad.md'), 'x');
    const a = absentFixtureNotes('music-theory', dir);
    assert.equal(a.length, 39);
    assert.ok(!a.some((n) => n.rel === 'exercises/build_triad.md'), 'a note the vault still carries is not offered again');
    assert.deepEqual(a.map((n) => n.rel), a.map((n) => n.rel).slice().sort());
    for (const n of a) assert.equal(fs.readFileSync(n.file, 'utf8'), fixtureText(`music-theory/${n.rel}`));
    assert.deepEqual(absentFixtureNotes('forge-moda', dir), [], 'another vault gets nothing');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('missingRequired (pure): a required note that is absent counts as missing unless it is on the removed list; a present one never does', () => {
  const required = ['music-theory/exercises/build_triad.md', 'music-theory/chord/Chord.md', 'forge-moda/go.md', 'music-theory/typo/ghost.md'];
  const present = (r) => r === 'music-theory/chord/Chord.md' || r === 'forge-moda/go.md';
  assert.deepEqual(missingRequired(required, present, new Set()), ['music-theory/exercises/build_triad.md', 'music-theory/typo/ghost.md']);
  assert.deepEqual(missingRequired(required, present, new Set(['music-theory/exercises/build_triad.md'])), ['music-theory/typo/ghost.md'], 'a typo is still caught');
  assert.deepEqual(missingRequired(required, () => true, new Set()), []);
});

test('the release zip requires no note that step 3b removes (a music edition build must not fail because a removed note is "missing — re-sync")', () => {
  const text = fs.readFileSync(path.join(ROOT, 'scripts', 'build-release-zip.mjs'), 'utf8');
  const paths = [...text.matchAll(/path:\s*"assets\/vaults\/music-theory\/([^"]+)"/g)].map((m) => `music-theory/${m[1]}`);
  assert.ok(paths.length >= 1, 'it names at least one music-theory file');
  const removed = new Set(removedNotes());
  assert.deepEqual(paths.filter((p) => removed.has(p)), []);
});
