// 2026-12-18-1201 (driver, "[8] accept recommendation"): the real-Chrome launcher (scripts/dev/cdp.mjs) REFUSES a bare run. A measure started without scripts/dev/drain-run.mjs has no cap and no silent retry (the 58-minute hang of 1183 ran that way).
// The mark is an ENVIRONMENT FLAG the wrapper sets for its child (FORGE_DRAIN_RUN=1), never a path check. Overrides: a test run (NODE_TEST_CONTEXT, as the heavy lock and the memory guard already treat it) and FORGE_BARE_RUN=1 (the driver's own debugging: warns, changes nothing else).
// Proven in REAL processes on a fixture script that imports the launcher and asks it the question, plus the wrapper really setting the flag; and a mechanism pin: no header of a script that uses the launcher shows a bare start.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { bareRunVerdict, refusalText, warningText } from './dev/bare-run-core.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAIN_RUN = path.join(REPO, 'scripts', 'dev', 'drain-run.mjs');
const CDP = path.join(REPO, 'scripts', 'dev', 'cdp.mjs');

// ---- pure ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

test('bareRunVerdict: wrapped = ok, a test run = ok, FORGE_BARE_RUN=1 = warn, anything else = refuse; only the exact value 1 counts for either flag', () => {
  assert.equal(bareRunVerdict({ FORGE_DRAIN_RUN: '1' }), 'wrapped');
  assert.equal(bareRunVerdict({ NODE_TEST_CONTEXT: 'child' }), 'test');
  assert.equal(bareRunVerdict({ FORGE_BARE_RUN: '1' }), 'warn');
  assert.equal(bareRunVerdict({}), 'refuse');
  for (const v of ['', '0', 'true', 'yes', ' 1']) {
    assert.equal(bareRunVerdict({ FORGE_DRAIN_RUN: v }), 'refuse', `FORGE_DRAIN_RUN=${JSON.stringify(v)}`);
    assert.equal(bareRunVerdict({ FORGE_BARE_RUN: v }), 'refuse', `FORGE_BARE_RUN=${JSON.stringify(v)}`);
  }
  assert.equal(bareRunVerdict({ FORGE_DRAIN_RUN: '1', FORGE_BARE_RUN: '1' }), 'wrapped', 'the wrapper wins: no warning when it is there');
});

test('the refusal names the right command line for THIS script, the reason, and the override; the warning says what the override gives up', () => {
  const t = refusalText('scripts/dev/measure-circle-gadgets.mjs', ['--only', 'x']);
  assert.match(t, /node scripts\/dev\/drain-run\.mjs --retry-min 45 -- bash scripts\/heavy-guard\.sh --what measure -- node scripts\/dev\/measure-circle-gadgets\.mjs --only x/);
  assert.match(t, /no cap/); assert.match(t, /FORGE_BARE_RUN=1/);
  const w = warningText('scripts/dev/measure-circle-gadgets.mjs');
  assert.match(w, /FORGE_BARE_RUN=1/); assert.match(w, /no cap and no silent retry/);
});

// ---- real processes -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-bare-1201-'));
  const file = path.join(dir, 'probe.mjs');
  fs.writeFileSync(file, `import { assertWrapped } from ${JSON.stringify(CDP)};\nassertWrapped();\nconsole.log('PAST-THE-CHECK');\n`);
  return { dir, file };
}
const cleanEnv = (extra = {}) => { const e = { ...process.env, ...extra }; for (const k of ['NODE_TEST_CONTEXT', 'FORGE_DRAIN_RUN', 'FORGE_BARE_RUN']) if (!(k in extra)) delete e[k]; return e; };
const run = (cmd, args, env) => spawnSync(cmd, args, { encoding: 'utf8', env, timeout: 60_000 });

test('THE POINT: a bare run refuses (exit 2, before anything starts) and prints the command line to use for THIS script', () => {
  const f = fixture();
  try {
    const r = run(process.execPath, [f.file, '--only', 'x'], cleanEnv());
    assert.equal(r.status, 2, r.stderr);
    assert.ok(!/PAST-THE-CHECK/.test(r.stdout), 'nothing after the check ran');
    assert.match(r.stderr, new RegExp(`drain-run\\.mjs --retry-min 45 -- bash scripts/heavy-guard\\.sh --what measure -- node .*probe\\.mjs --only x`));
    assert.match(r.stderr, /FORGE_BARE_RUN=1/);
  } finally { fs.rmSync(f.dir, { recursive: true, force: true }); }
});

test('a WRAPPED run works: drain-run.mjs sets the flag for its child, the same script goes past the check, no warning', () => {
  const f = fixture();
  try {
    const r = run(process.execPath, [DRAIN_RUN, '--', process.execPath, f.file], cleanEnv());
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /PAST-THE-CHECK/);
    assert.ok(!/FORGE_BARE_RUN/.test(r.stderr), 'a wrapped run is not warned');
  } finally { fs.rmSync(f.dir, { recursive: true, force: true }); }
});

test('the override FORGE_BARE_RUN=1 runs bare and WARNS (stderr, once); a test run (NODE_TEST_CONTEXT) is not asked at all', () => {
  const f = fixture();
  try {
    const o = run(process.execPath, [f.file], cleanEnv({ FORGE_BARE_RUN: '1' }));
    assert.equal(o.status, 0, o.stderr);
    assert.match(o.stdout, /PAST-THE-CHECK/);
    assert.equal((o.stderr.match(/FORGE_BARE_RUN=1/g) ?? []).length, 1, 'one warning');
    assert.match(o.stderr, /no cap and no silent retry/);
    const t = run(process.execPath, [f.file], cleanEnv({ NODE_TEST_CONTEXT: 'child' }));
    assert.equal(t.status, 0, t.stderr); assert.match(t.stdout, /PAST-THE-CHECK/); assert.equal(t.stderr, '');
  } finally { fs.rmSync(f.dir, { recursive: true, force: true }); }
});

test('openPage asks the question FIRST: a bare openPage refuses before it takes the heavy lock or starts Chrome (the check is the first statement of the function)', () => {
  const src = fs.readFileSync(CDP, 'utf8');
  const body = src.slice(src.indexOf('export async function openPage'));
  const first = body.split('\n').slice(1).find((l) => l.trim() !== '' && !l.trim().startsWith('//'));
  assert.match(first, /assertWrapped\(\)/);
});

// ---- the repo: nothing shows or starts a measure bare ------------------------------------------------------------------------------------------------------------------------------------------------

const importsCdp = (text) => /from '\.\/cdp\.mjs'|from "\.\/cdp\.mjs"|dev\/cdp\.mjs/.test(text);
function userScripts() {
  const out = [];
  for (const dir of [path.join(REPO, 'scripts', 'dev'), path.join(REPO, 'scripts')]) {
    for (const f of fs.readdirSync(dir)) {
      if (!/\.(mjs|ts)$/.test(f) || /\.test\.(mjs|ts)$/.test(f) || f === 'cdp.mjs') continue;
      const p = path.join(dir, f);
      if (fs.statSync(p).isFile() && importsCdp(fs.readFileSync(p, 'utf8'))) out.push(p);
    }
  }
  return out;
}

test('MECHANISM: no header line of a script that uses the launcher starts it bare (every usage line goes through drain-run.mjs); package.json starts none bare', () => {
  const files = userScripts();
  assert.ok(files.length >= 60, `only ${files.length} scripts use the launcher`);
  const bad = [];
  for (const p of files) {
    const base = path.basename(p);
    fs.readFileSync(p, 'utf8').split('\n').slice(0, 60).forEach((l, i) => {
      if (!/^(\/\/|#)/.test(l)) return;
      const bare = new RegExp(`(^|[\\s\`'"(])(node|npx tsx|tsx)\\s+(--[\\w-]+(=\\S+)?\\s+)*scripts/dev/${base.replace('.', '\\.')}\\b`).test(l);
      if (bare && !/drain-run\.mjs/.test(l)) bad.push(`${path.relative(REPO, p)}:${i + 1}: ${l.trim().slice(0, 110)}`);
    });
  }
  assert.deepEqual(bad, []);
  const pkg = fs.readFileSync(path.join(REPO, 'package.json'), 'utf8');
  for (const p of files) assert.ok(!pkg.includes(`scripts/dev/${path.basename(p)}`) || /drain-run/.test(pkg), `${path.basename(p)} is started bare by package.json`);
});

test('the dev README says it: real-Chrome runs go through drain-run.mjs, FORGE_BARE_RUN=1 is the driver\'s own override', () => {
  const t = fs.readFileSync(path.join(REPO, 'scripts', 'dev', 'README.md'), 'utf8');
  assert.match(t, /1201/); assert.match(t, /FORGE_DRAIN_RUN/); assert.match(t, /FORGE_BARE_RUN=1/);
  assert.match(t, /node scripts\/dev\/drain-run\.mjs --retry-min 45 -- bash scripts\/heavy-guard\.sh --what measure -- node scripts\/dev\//);
});
