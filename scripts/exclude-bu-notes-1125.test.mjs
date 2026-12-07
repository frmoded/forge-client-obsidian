// 2026-12-07-1125: the wizard's `_bu` notes (triads/Triads_bu.md, ... : temporary backups of the old triads notes the driver asked to keep "for now, each with the suffix _bu", 2026-12-07) live in the
// vault repo and are pushed with it, but must NOT ship: not in the bundled vault (so not in the lean read-only list, the release zip, or any cohort vault), and a `_bu` note in the vault must not turn `bundle-lag` red.
// The ONE place that decides what the bundle mirrors is scripts/exclusions.mjs (shared by the sync, the drift gate, the release zip); the rule lives there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { isExcludedName } from './exclusions.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf-8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@e.x', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@e.x' } });

test('1125 exclusions: a note whose name ends in _bu.md is excluded; near misses are not', () => {
  for (const n of ['Triads_bu.md', 'stacking thirds_bu.md', 'where do we start counting (roman numerals)_bu.md', 'names and numbers_bu.md', 'x_bu.md']) assert.equal(isExcludedName(n), true, n);
  // the control: the rule is the suffix `_bu.md`, not "contains bu"
  for (const n of ['Triads.md', 'bu.md', 'about.md', 'rebuild.md', 'x_bus.md', 'x_bu.html', 'x_bu', 'building a triad.md', 'the four kinds of triad.md', 'hearing triads.md', 'triads in a key.md', 'burst_bu_x.md']) assert.equal(isExcludedName(n), false, n);
});

/** A scratch layout like sync-bundled-vault-ignored.test.mjs: a vault repo (committed: a real note and `_bu` notes at the top and in a folder) and a client with the sync script and an empty bundle. */
function layout() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-bu-'));
  const vault = path.join(tmp, 'music-theory');
  fs.mkdirSync(path.join(vault, 'triads'), { recursive: true });
  fs.writeFileSync(path.join(vault, 'forge.toml'), 'name = "music-theory"\nversion = "0.0.1"\n');
  fs.writeFileSync(path.join(vault, 'triads', 'building a triad.md'), 'the new note\n');
  fs.writeFileSync(path.join(vault, 'triads', 'stacking thirds_bu.md'), 'the old note, kept for now\n');
  fs.writeFileSync(path.join(vault, 'Triads_bu.md'), 'the old chapter note\n');
  git(tmp, 'init', '-q', 'music-theory'); git(vault, 'add', '-A'); git(vault, 'commit', '-q', '-m', 'first');
  const client = path.join(tmp, 'client');
  fs.mkdirSync(path.join(client, 'scripts'), { recursive: true });
  for (const f of ['sync-bundled-vault.mjs', 'exclusions.mjs', 'vault-head-snapshot.mjs', 'vaults.mjs', 'vaults.txt', 'vaults.music.txt', 'editions.mjs']) fs.copyFileSync(path.join(HERE, f), path.join(client, 'scripts', f));
  const bundle = path.join(client, 'assets', 'vaults', 'music-theory');
  fs.mkdirSync(bundle, { recursive: true });
  const sync = () => spawnSync('node', [path.join(client, 'scripts', 'sync-bundled-vault.mjs'), 'music-theory'], { encoding: 'utf-8', env: { ...process.env, FORGE_EDITION: 'music' } });
  const tree = () => { const out = []; const walk = (d, b = '') => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = b ? `${b}/${e.name}` : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else out.push(`${r}:${fs.readFileSync(path.join(d, e.name), 'utf-8')}`); } }; walk(bundle); return out.sort(); };
  return { tmp, vault, bundle, sync, tree, done: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}

test('1125 sync: no _bu note reaches the bundle; the real notes do; the sync prints no _bu line (it is not "not synced" noise either)', () => {
  const l = layout();
  try {
    fs.writeFileSync(path.join(l.vault, 'triads', 'hearing triads_bu.md'), 'uncommitted backup\n');       // an untracked _bu note: not listed as "not synced"
    const r = l.sync();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const files = l.tree().map((x) => x.split(':')[0]);
    assert.ok(files.includes('triads/building a triad.md'), files.join(', '));
    assert.deepEqual(files.filter((f) => /_bu\.md$/.test(f)), [], 'no _bu note in the bundle');
    assert.doesNotMatch(r.stdout, /_bu/, 'the sync output names no _bu note');
  } finally { l.done(); }
});

test('1125 bundle-lag: a _bu note added to (and committed in) the vault changes NOTHING in the bundle, so the matrix\'s bundle-lag step (git status of assets/vaults after the sync) stays green', () => {
  const l = layout();
  try {
    assert.equal(l.sync().status, 0);
    const before = l.tree();
    fs.writeFileSync(path.join(l.vault, 'triads', 'four kinds of triad_bu.md'), 'another backup\n');
    fs.writeFileSync(path.join(l.vault, 'Triads_bu.md'), 'the old chapter note, edited\n');
    git(l.vault, 'add', '-A'); git(l.vault, 'commit', '-q', '-m', 'wizard: more _bu backups');
    const r = l.sync();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(l.tree(), before, 'the bundle is byte-identical: nothing to commit, no lag');
  } finally { l.done(); }
});

test('1125 the real bundle holds no _bu note, and the release-zip builder reads the same exclusion module', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const bundled = walk(path.join(ROOT, 'assets', 'vaults')).filter((f) => /_bu\.md$/.test(f));
  assert.deepEqual(bundled.map((f) => path.relative(ROOT, f)), [], 'assets/vaults has no _bu note');
  // a MECHANISM pin (said so): the zip builder skips by the shared module; if it moves to its own list this should go red and be reassessed
  assert.match(fs.readFileSync(path.join(HERE, 'build-release-zip.mjs'), 'utf-8'), /import \{ isExcludedName as _isExcludedName \} from "\.\/exclusions\.mjs"/);
});
