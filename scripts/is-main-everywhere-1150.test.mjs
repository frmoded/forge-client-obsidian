// 2026-12-14-1150 B (1147's item 1): every command-line script decides "am I the main script?" with isMain(import.meta.url) from scripts/dev/is-main.mjs, which compares REAL paths. The old spellings compare the module's real path with
// argv[1] as typed, and are false through a symlinked checkout (the matrix's pin directory of 1132 is one): main() never runs, nothing is printed, the exit code is 0. 1147 fixed the guard's own scripts; this guard keeps the rest fixed.
// The scan reads every scripts/**/*.mjs (except is-main.mjs itself, the scratch probes, and what a comment says) and fails on a line of CODE that uses argv[1] in a file that has import.meta.url. The scanner is run on synthetic spellings
// (the control: every old idiom IS found, isMain(import.meta.url) is not), and one script is run through a symlink for real.
// FORGE_SCAN_SCRIPTS_DIR points the scan at another copy of scripts/ (the red run of this drain scanned the scripts of 8a2739a2).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCRIPTS = process.env.FORGE_SCAN_SCRIPTS_DIR ?? path.join(ROOT, 'scripts');

/** The lines of code (comments cut off: a `//` outside a string or template, whole `/* *\/` blocks) that use argv[1] in a text that also uses import.meta.url. */
export function fragileMainLines(text) {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).split('\n').map((l) => stripLineComment(l));
  if (!code.some((l) => l.includes('import.meta.url'))) return [];
  return code.map((l, i) => [i + 1, l]).filter(([, l]) => /\bargv\[1\]/.test(l)).map(([n, l]) => `${n}: ${l.trim()}`);
}
function stripLineComment(line) {
  let q = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && line[i + 1] === '/' && line[i - 1] !== ':') return line.slice(0, i);
  }
  return line;
}
const THIS = path.basename(import.meta.filename);   // its control strings ARE the old spellings
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'scratch' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.mjs') && e.name !== 'is-main.mjs' && e.name !== THIS) out.push(p);
  }
  return out;
}

test('1150 B.1 control: the scanner finds every old spelling of the main-script test, and not isMain(import.meta.url) or a comment about the old idiom', () => {
  const OLD = [
    'if (import.meta.url === `file://${process.argv[1]}`) main();',
    'if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {',
    "if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {",
    "if (import.meta.url === new URL(process.argv[1], 'file:').href || process.argv[1]?.endsWith('mutate.mjs')) {",
    'if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {',
    'if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {',
    "if (process.argv[2] === '--sidecar' && process.argv[1] === fileURLToPath(import.meta.url)) {",
  ];
  for (const line of OLD) assert.equal(fragileMainLines(`import x from 'y';\n${line}\n  main();\n}\n`).length, 1, line);
  assert.deepEqual(fragileMainLines('if (isMain(import.meta.url)) {\n  main();\n}\n'), []);
  assert.deepEqual(fragileMainLines('// the old test, `import.meta.url === pathToFileURL(process.argv[1]).href`, was false\nif (isMain(import.meta.url)) main();\n'), []);
  assert.deepEqual(fragileMainLines('/* argv[1] with import.meta.url */\nif (isMain(import.meta.url)) main();\n'), []);
  assert.deepEqual(fragileMainLines('const a = process.argv[1];\n'), [], 'a script that never asks about import.meta.url is not a main-script test');
  assert.equal(fragileMainLines('const u = "http://x"; if (process.argv[1] === import.meta.url) main();\n').length, 1, 'a // inside a string is not a comment');
});

test('1150 B.2 no scripts/**/*.mjs outside is-main.mjs compares import.meta.url with process.argv[1] (every command-line script uses isMain)', () => {
  const files = walk(SCRIPTS); assert.ok(files.length > 100, `walked ${files.length} files`);
  const bad = files.flatMap((f) => fragileMainLines(fs.readFileSync(f, 'utf8')).map((l) => `${path.relative(SCRIPTS, f)}:${l}`));
  assert.deepEqual(bad, [], 'use `import { isMain } from "./dev/is-main.mjs"; if (isMain(import.meta.url)) { … }`');
});

test('1150 B.3 the nineteen scripts of 1150 call isMain(import.meta.url) (the fourteen of the prompt and the five the grep found)', () => {
  const NAMES = ['build-asset-manifest', 'build-main', 'check-edition-assets', 'check-installable-build', 'fetch-music-wheels', 'inline-plugin-version', 'install-source', 'verify-obsidian-embed-classes',
    'dev/make-progression-gadget', 'dev/lean-leg-files', 'dev/mem-plan', 'dev/mutate', 'dev/reap-fixtures', 'dev/reaper', 'dev/make-triad-gadgets', 'dev/make-circle-gadgets', 'dev/set-embed-heights', 'dev/apply-captions', 'dev/strip-caption-lines'];
  for (const n of NAMES) { const t = fs.readFileSync(path.join(SCRIPTS, `${n}.mjs`), 'utf8'); assert.match(t, /isMain\(import\.meta\.url\)/, n); assert.match(t, /import \{ isMain \} from ['"]\.\/(dev\/)?is-main\.mjs['"]/, `${n} imports it`); }
});

test('1150 B.4 started through a symlinked checkout (the pin directory of 1132), a converted script still runs its main(): mem-plan prints its plan and exits 0 (before: nothing, exit 0)', { skip: process.env.FORGE_SCAN_SCRIPTS_DIR ? 'scanning another copy of scripts/' : false }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'is-main-1150-')); const link = path.join(dir, 'linked-checkout'); fs.symlinkSync(ROOT, link);
  try {
    const r = spawnSync(process.execPath, [path.join(link, 'scripts/dev/mem-plan.mjs')], { encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: '' } });
    assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /memory budget \d+ MB/, 'main() ran through the symlink');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
