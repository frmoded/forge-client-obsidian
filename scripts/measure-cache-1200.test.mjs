// 2026-12-18-1200 (driver, "[7] accept recommendation", 1191 profile section 3, option d5): a CACHE OF BEFORE-MEASURES. In 1179 the "before" runs (transcript 10.5 + figures 11.5 + gadgets 10 = 32 minutes) measured a base commit that had not moved.
// `node scripts/dev/measure-cache.mjs -- <the measure command>` keys a finished run by the BASE COMMIT, the measure SCRIPT's hash (the script and every relative file it imports, transitively), the measure's own arguments, any uncommitted change of the
// working tree and the head of every vault it reads; a later run with the same key replays the stored output (and the --out folder) and SAYS so; a changed script, base, argument, working tree or vault re-measures. A failed run is never stored.
// Proven on a throwaway git repo with a fixture measure that counts its own runs (never a real measure), including the STALE KEYS: each input changed alone must miss. It starts plain node processes and git (no nested test runner), so it runs in the main pool.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { cacheKey, importClosure, scriptHash } from './dev/measure-cache-core.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'scripts', 'dev', 'measure-cache.mjs');
const sh = (cwd, ...cmd) => spawnSync(cmd[0], cmd.slice(1), { cwd, encoding: 'utf8' });
const git = (cwd, ...a) => { const r = sh(cwd, 'git', '-c', 'user.name=t', '-c', 'user.email=t@t', ...a); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };

// ---- pure: the closure, the hash, the key ------------------------------------------------------------------------------------------------------------------------------------------------------------------

test('importClosure follows relative imports transitively (static, side-effect and dynamic), ignores packages, node: modules and missing files; scriptHash moves with any file of the closure and with nothing else', () => {
  const files = {
    '/p/m.mjs': "import fs from 'node:fs';\nimport { a } from './a.mjs';\nimport './side.mjs';\nconst z = await import('./dyn.mjs');\nimport x from 'left-pad';\nimport g from './missing.mjs';\n",
    '/p/a.mjs': "export { b } from '../q/b.mjs';\nexport const a = 1;\n",
    '/q/b.mjs': "export const b = 2;\n",
    '/p/side.mjs': '// nothing\n', '/p/dyn.mjs': 'export default 1;\n', '/p/unrelated.mjs': 'export const u = 1;\n',
  };
  const read = (f) => (f in files ? files[f] : null);
  const closure = importClosure('/p/m.mjs', read);
  assert.deepEqual(closure, ['/p/a.mjs', '/p/dyn.mjs', '/p/m.mjs', '/p/side.mjs', '/q/b.mjs']);
  const h0 = scriptHash(closure, read);
  assert.match(h0, /^[0-9a-f]{64}$/);
  assert.equal(scriptHash(closure, read), h0, 'stable');
  for (const f of closure) assert.notEqual(scriptHash(closure, (g) => (g === f ? `${files[g]}// changed\n` : read(g))), h0, `${f} is in the key`);
  assert.equal(scriptHash(closure, (g) => (g === '/p/unrelated.mjs' ? 'changed' : read(g))), h0, 'a file outside the closure is not');
  assert.deepEqual(importClosure('/p/loop1.mjs', (f) => ({ '/p/loop1.mjs': "import './loop2.mjs';", '/p/loop2.mjs': "import './loop1.mjs';" }[f] ?? null)), ['/p/loop1.mjs', '/p/loop2.mjs'], 'a cycle ends');
});

test('cacheKey: the same inputs give the same key; each input changed alone gives another', () => {
  const base = { base: 'a'.repeat(40), script: 'b'.repeat(64), args: ['--only', 'x'], dirty: '', vaults: [{ dir: '/v', head: 'c'.repeat(40), dirty: '' }], node: 'v22.1.0' };
  const k0 = cacheKey(base);
  assert.match(k0, /^[0-9a-f]{64}$/);
  assert.equal(cacheKey({ ...base }), k0);
  const variants = {
    base: { base: 'd'.repeat(40) }, script: { script: 'e'.repeat(64) }, args: { args: ['--only', 'y'] }, 'args order': { args: ['x', '--only'] }, dirty: { dirty: 'f'.repeat(64) },
    'vault head': { vaults: [{ dir: '/v', head: '1'.repeat(40), dirty: '' }] }, 'vault dirty': { vaults: [{ dir: '/v', head: 'c'.repeat(40), dirty: '2'.repeat(64) }] }, 'vault dir': { vaults: [{ dir: '/w', head: 'c'.repeat(40), dirty: '' }] }, node: { node: 'v23.0.0' },
  };
  for (const [name, v] of Object.entries(variants)) assert.notEqual(cacheKey({ ...base, ...v }), k0, `${name} is in the key`);
});

// ---- end to end: a throwaway repo and a fixture measure that counts its runs -------------------------------------------------------------------------------------------------------------------------------

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'measure-cache-1200-'));
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.writeFileSync(path.join(dir, 'helper.mjs'), "export const unit = 'ms';\n");
  fs.writeFileSync(path.join(dir, 'scripts', 'm.mjs'), `import fs from 'node:fs'; import path from 'node:path'; import { unit } from '../helper.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : null; };
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const counter = root + '.runs';   // OUTSIDE the repo: a file the measure writes into the working tree would change the key
const n = (fs.existsSync(counter) ? Number(fs.readFileSync(counter, 'utf8')) : 0) + 1; fs.writeFileSync(counter, String(n));
const out = arg('--out'); if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'numbers.json'), JSON.stringify({ run: n, unit })); }
console.log(JSON.stringify({ measured: 'before', run: n, unit, only: arg('--only') }));
process.exit(Number(arg('--exit') ?? 0));
`);
  fs.writeFileSync(path.join(dir, 'tracked.txt'), 'one\n');
  git(dir, 'init', '-q'); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'base');
  const cache = path.join(dir, '..', `${path.basename(dir)}-cache`);
  return { dir, cache, counter: `${dir}.runs`, evidence: `${dir}-evidence`, runs: () => Number(fs.readFileSync(`${dir}.runs`, 'utf8')) };
}
const cleanup = (r) => { for (const p of [r.dir, r.cache, r.counter, r.evidence]) fs.rmSync(p, { recursive: true, force: true }); };
function run(r, extra = [], measureArgs = [], env = {}) {
  const x = spawnSync(process.execPath, [CLI, '--cache-dir', r.cache, ...extra, '--', process.execPath, path.join(r.dir, 'scripts', 'm.mjs'), ...measureArgs], { cwd: r.dir, encoding: 'utf8', env: { ...process.env, ...env } });
  return { code: x.status, out: x.stdout, err: x.stderr, hit: /measure-cache: HIT/.test(x.stderr), miss: /measure-cache: MISS/.test(x.stderr) };
}

test('THE POINT: the first run measures and stores; the same key again replays the stored output WITHOUT running the measure, and says so with the seconds it saved', () => {
  const r = repo();
  try {
    const a = run(r);
    assert.equal(a.code, 0, a.err); assert.ok(a.miss, a.err); assert.equal(r.runs(), 1);
    assert.equal(JSON.parse(a.out).run, 1);
    const b = run(r);
    assert.equal(b.code, 0, b.err); assert.ok(b.hit, b.err); assert.equal(r.runs(), 1, 'the measure did not run again');
    assert.equal(b.out, a.out, 'the stored output is replayed byte for byte');
    assert.match(b.err, /measure-cache: HIT [0-9a-f]{12} \(base [0-9a-f]{8}, script [0-9a-f]{8}.*measured .*; saved \d+(\.\d+)? s\)/);
  } finally { cleanup(r); }
});

test('STALE KEYS: a changed script, a changed imported file, a new base commit, a changed argument and an uncommitted change each re-measure; going back to an earlier state hits the earlier entry', () => {
  const r = repo();
  try {
    assert.ok(run(r).miss); assert.ok(run(r).hit); assert.equal(r.runs(), 1);
    // the script itself
    const m = path.join(r.dir, 'scripts', 'm.mjs'), orig = fs.readFileSync(m, 'utf8');
    fs.writeFileSync(m, `${orig}// edited\n`); git(r.dir, 'commit', '-q', '-am', 'script');            // committed: the base moves too, so test the script alone below with an uncommitted-then-reverted copy
    // (a) the script changed AND committed: a miss (base and script both moved)
    assert.ok(run(r).miss); assert.equal(r.runs(), 2);
    // (b) an imported file changed, working tree dirty: a miss
    fs.writeFileSync(path.join(r.dir, 'helper.mjs'), "export const unit = 's';\n");
    const b = run(r); assert.ok(b.miss, b.err); assert.equal(JSON.parse(b.out).unit, 's');
    git(r.dir, 'commit', '-q', '-am', 'helper');
    assert.ok(run(r).miss, 'new base commit');
    assert.ok(run(r).hit, 'and the new key hits');
    // (c) an argument
    assert.ok(run(r, [], ['--only', 'one']).miss); assert.ok(run(r, [], ['--only', 'one']).hit); assert.ok(run(r, [], ['--only', 'two']).miss);
    // (d) an uncommitted change of a tracked file, then back
    const before = r.runs();
    fs.writeFileSync(path.join(r.dir, 'tracked.txt'), 'two\n');
    assert.ok(run(r).miss, 'dirty tree'); assert.equal(r.runs(), before + 1);
    assert.ok(run(r).hit, 'the same dirty tree hits its own entry');
    fs.writeFileSync(path.join(r.dir, 'tracked.txt'), 'one\n');
    assert.ok(run(r).hit, 'back to the clean tree: the earlier entry');
    // (e) an untracked file appears
    fs.writeFileSync(path.join(r.dir, 'new-file.txt'), 'x');
    assert.ok(run(r).miss, 'an untracked file is a change too');
  } finally { cleanup(r); }
});

test('a vault the measure reads is part of the key: a new commit or an uncommitted edit in it re-measures (named by --vault, or by a --vault argument of the measure)', () => {
  const r = repo();
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), 'measure-cache-vault-'));
  try {
    fs.writeFileSync(path.join(vault, 'note.md'), 'a'); git(vault, 'init', '-q'); git(vault, 'add', '-A'); git(vault, 'commit', '-q', '-m', 'v1');
    assert.ok(run(r, ['--vault', vault]).miss); assert.ok(run(r, ['--vault', vault]).hit);
    fs.writeFileSync(path.join(vault, 'note.md'), 'b'); git(vault, 'commit', '-q', '-am', 'v2');
    assert.ok(run(r, ['--vault', vault]).miss, 'the vault head moved');
    fs.writeFileSync(path.join(vault, 'note.md'), 'c');
    assert.ok(run(r, ['--vault', vault]).miss, 'the vault has an uncommitted edit');
    fs.writeFileSync(path.join(vault, 'note.md'), 'b');
    // the measure's own --vault argument counts the same way
    assert.ok(run(r, [], ['--vault', vault]).miss); assert.ok(run(r, [], ['--vault', vault]).hit);
    fs.writeFileSync(path.join(vault, 'note.md'), 'd'); git(vault, 'commit', '-q', '-am', 'v3');
    assert.ok(run(r, [], ['--vault', vault]).miss, 'a vault named in the measure\'s arguments is read too');
  } finally { cleanup(r); fs.rmSync(vault, { recursive: true, force: true }); }
});

test('a failed measure is never stored (the next run measures again and the exit code is the measure\'s own); --refresh re-measures a stored key and replaces it; --no-cache neither reads nor writes', () => {
  const r = repo();
  try {
    const bad = run(r, [], ['--exit', '3']);
    assert.equal(bad.code, 3); assert.ok(!bad.hit); assert.match(bad.err, /not stored/);
    const bad2 = run(r, [], ['--exit', '3']); assert.equal(bad2.code, 3); assert.ok(!bad2.hit); assert.equal(r.runs(), 2);
    assert.ok(run(r).miss); assert.ok(run(r).hit); assert.equal(r.runs(), 3);
    const f = run(r, ['--refresh']); assert.ok(f.miss, f.err); assert.match(f.err, /refresh/); assert.equal(r.runs(), 4);
    const h = run(r); assert.ok(h.hit); assert.equal(JSON.parse(h.out).run, 4, 'the refreshed value is the one stored');
    const n = run(r, ['--no-cache']); assert.ok(!n.hit && !n.miss, n.err); assert.equal(r.runs(), 5);
    assert.equal(JSON.parse(run(r).out).run, 4, '--no-cache did not replace the stored entry');
  } finally { cleanup(r); }
});

test('the --out folder of the measure comes back on a hit (a later step reads its files); a folder over the size cap is not cached, so the run measures again', () => {
  const r = repo();
  try {
    const out = r.evidence;
    assert.ok(run(r, [], ['--out', out]).miss);
    assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'numbers.json'), 'utf8')).run, 1);
    fs.rmSync(out, { recursive: true, force: true });
    const h = run(r, [], ['--out', out]);
    assert.ok(h.hit, h.err); assert.equal(r.runs(), 1);
    assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'numbers.json'), 'utf8')).run, 1, 'the files are back');
    // a size cap of 0 MB: the folder cannot be stored, so nothing is claimed as cached
    const r2 = repo();
    try {
      const out2 = r2.evidence;
      const a = run(r2, [], ['--out', out2], { FORGE_MEASURE_CACHE_MAX_OUT_MB: '0' });
      assert.ok(a.miss); assert.match(a.err, /not stored.*larger than/s);
      const b = run(r2, [], ['--out', out2], { FORGE_MEASURE_CACHE_MAX_OUT_MB: '0' });
      assert.ok(!b.hit); assert.equal(r2.runs(), 2);
    } finally { cleanup(r2); }
  } finally { cleanup(r); }
});

test('usage: no command is exit 2; outside a git repository it says it cannot key the run and runs the measure uncached (exit code the measure\'s own)', () => {
  const none = spawnSync(process.execPath, [CLI], { encoding: 'utf8' });
  assert.equal(none.status, 2); assert.match(none.stderr, /usage/i);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'measure-cache-nogit-'));
  try {
    const x = spawnSync(process.execPath, [CLI, '--cache-dir', path.join(dir, 'c'), '--', process.execPath, '-e', 'console.log("hello"); process.exit(4)'], { cwd: dir, encoding: 'utf8' });
    assert.equal(x.status, 4); assert.match(x.stdout, /hello/); assert.match(x.stderr, /not a git repository.*uncached/s);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
