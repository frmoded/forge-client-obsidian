// 1199 (Forge removal step 4): music-theory's forge.toml loses its `[imports]` section (the vault no longer imports music-core) and gets
// the course description. The plan said "not verified" that every reader of forge.toml accepts a file with no `[imports]`: this test verifies
// the three client readers AND the engine-side reader (forge.core.vault_imports.parse_imports, run under real Python), on the shipped file.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { vaultDeclaresMusic } from './forge-music-gate.ts';
import { parseLocalImports } from './vault-imports-local-core.ts';
import { isScoreFirstToml, readVaultProfile } from './vault-profile-core.ts';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHIPPED = path.join(REPO, 'assets', 'vaults', 'music-theory', 'forge.toml');
const ENGINE = path.join(REPO, 'assets', 'engine');
const body = fs.readFileSync(SHIPPED, 'utf8');

// The file as it was before this step: the control that proves the readers (and these tests) do tell the two shapes apart.
const BEFORE = [
  'name = "music-theory"',
  'version = "0.11.209"',
  'description = "Forge vault for music theory pedagogy: exercises and worked compositions."',
  'domains = ["music"]',
  '',
  '# Must stay LAST in this file.',
  '',
  '[imports]',
  'music-core = { local = "../music-core" }',
  '',
].join('\n');

function keyLines(text: string): string[] {
  return text.split('\n').map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('#'));
}

test('the shipped forge.toml: four keys, the course description, no [imports] and no music-core', () => {
  const keys = keyLines(body);
  assert.deepEqual(keys, [
    'name = "music-theory"',
    keys[1], // version: bumped by this drain, the shape is checked below
    'description = "A music theory course: notes, widgets and recordings"',
    'domains = ["music"]',
  ]);
  assert.match(keys[1], /^version = "\d+\.\d+\.\d+"$/);
  assert.ok(!/\[imports\]/.test(body), 'no [imports] header');
  assert.ok(!/music-core/.test(body), 'no mention of music-core');
  assert.ok(!/exercises and worked compositions/.test(body), 'the old description is gone');
});

test('client reader 1 (forge-music-gate): the shipped file still declares music; the old file did too', () => {
  assert.equal(vaultDeclaresMusic(body), true);
  assert.equal(vaultDeclaresMusic(BEFORE), true);
});

test('client reader 2 (vault-imports-local-core): no [imports] gives no imports; the old file gave music-core (control)', () => {
  assert.deepEqual(parseLocalImports(body), []);
  assert.deepEqual(parseLocalImports(BEFORE), [{ name: 'music-core', local: '../music-core' }]);
});

test('client reader 3 (vault-profile-core): no profile, not score-first, with or without [imports]', () => {
  assert.equal(readVaultProfile(body), null);
  assert.equal(isScoreFirstToml(body), false);
  assert.equal(readVaultProfile(BEFORE), null);
});

function engineImports(tomlText: string): { status: number | null; out: string; err: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-toml-1199-'));
  try {
    // The engine checks that an import's target folder exists, so the control file gets a sibling `music-core` (a vault with its own forge.toml) to point at.
    fs.mkdirSync(path.join(dir, 'vault'));
    fs.mkdirSync(path.join(dir, 'music-core'));
    fs.writeFileSync(path.join(dir, 'music-core', 'forge.toml'), 'name = "music-core"\nversion = "0.0.1"\n');
    const file = path.join(dir, 'vault', 'forge.toml');
    fs.writeFileSync(file, tomlText);
    const program = [
      'import sys, json',
      `sys.path.insert(0, ${JSON.stringify(ENGINE)})`,
      'from pathlib import Path',
      'from forge.core.vault_imports import parse_imports',
      `print(json.dumps(sorted(parse_imports(Path(${JSON.stringify(file)})).keys())))`,
    ].join('\n');
    const r = spawnSync('python3', ['-I', '-c', program], { encoding: 'utf8', timeout: 60_000 });
    return { status: r.status, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const py = spawnSync('python3', ['-I', '-c', 'import tomllib'], { encoding: 'utf8' });
const skip = py.status === 0 ? false : 'python3 with tomllib (3.11+) is not available';

test('the engine reader (forge.core.vault_imports.parse_imports) accepts the shipped file: no imports, no error', { skip }, () => {
  const r = engineImports(body);
  assert.equal(r.status, 0, r.err);
  assert.equal(r.out, '[]');
});

test('the engine reader still reads the old file as one import, music-core (control)', { skip }, () => {
  const r = engineImports(BEFORE);
  assert.equal(r.status, 0, r.err);
  assert.equal(r.out, '["music-core"]');
});
