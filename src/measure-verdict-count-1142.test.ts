// 2026-12-10-1142 A.2: a measure must be able to fail LOUDLY. In 1141 `measure-circle-gadgets.mjs` crashed before it printed its verdicts, so 21 false
// verdicts stayed hidden behind an exit code. Every measure (scripts/dev/measure-*) registers its verdict object with scripts/dev/verdict-count.mjs, which
// prints ONE line on every exit, a crash included: `verdicts: N true, M false (K verdicts)`; on an exception it also prints `measure STOPPED on an exception: …`
// and the exit is non-zero. The throws below are INJECTED into a small measure-shaped script (no Chrome): a sync throw, a rejected top-level await, a throw
// in a timer; plus a clean run and a run with a false verdict. The last test pins a MECHANISM (every measure file registers), not a behaviour.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { verdictCountLine } from '../scripts/dev/verdict-count.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const MODULE = path.join(ROOT, 'scripts/dev/verdict-count.mjs');
const DEV = path.join(ROOT, 'scripts/dev');

function runMeasure(body: string): { code: number | null; out: string; err: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verdict-count-1142-'));
  try {
    const file = path.join(dir, 'measure-fake.mjs');
    fs.writeFileSync(file, `import { countVerdicts } from ${JSON.stringify(MODULE)};\nconst verdict = countVerdicts({});\n${body}\n`);
    const r = spawnSync(process.execPath, [file], { encoding: 'utf8', timeout: 20_000 });
    return { code: r.status, out: r.stdout, err: r.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const COUNT = /^verdicts: (\d+) true, (\d+) false \((\d+) verdicts\)$/m;

test('1142 A.2: the count line counts true and not-true (a missing or non-boolean value is not true)', () => {
  assert.equal(verdictCountLine({ a: true, b: false, c: true }), 'verdicts: 2 true, 1 false (3 verdicts)');
  assert.equal(verdictCountLine({ a: 'yes', b: undefined, c: true }), 'verdicts: 1 true, 2 false (3 verdicts)');
  assert.equal(verdictCountLine({}), 'verdicts: 0 true, 0 false (0 verdicts)');
  assert.equal(verdictCountLine(undefined), 'verdicts: 0 true, 0 false (0 verdicts)');
  assert.equal(verdictCountLine('true' as unknown as object), 'verdicts: 0 true, 0 false (0 verdicts)', 'a string is no verdict object');
});

for (const [kind, crash] of [
  ['a sync throw', `throw new Error('injected 1142');`],
  ['a rejected top-level await', `await Promise.reject(new Error('injected 1142'));`],
  ['a throw in a timer', `setTimeout(() => { throw new Error('injected 1142'); }, 5);`],
] as const) {
  test(`1142 A.2: after ${kind} the measure still prints its verdict count, says it STOPPED, and exits non-zero`, () => {
    const r = runMeasure(`verdict.one = true; verdict.two = true; verdict.three = false;\nawait new Promise((ok) => setTimeout(ok, 5));\n${crash}\nawait new Promise((ok) => setTimeout(ok, 50));\nverdict.never = true;`);
    assert.notEqual(r.code, 0, `exit code ${r.code}`);
    const m = COUNT.exec(r.out); assert.ok(m, `no count line in stdout:\n${r.out}\n${r.err}`);
    assert.deepEqual([m[1], m[2], m[3]], ['2', '1', '3']);
    assert.match(r.out, /^measure STOPPED on an exception: injected 1142$/m);
  });
}

test('1142 A.2: a clean run prints the count with exit 0; a false verdict with the measure\'s own exit 1', () => {
  const ok = runMeasure(`verdict.a = true; verdict.b = true;`);
  assert.equal(ok.code, 0); assert.match(ok.out, /^verdicts: 2 true, 0 false \(2 verdicts\)$/m); assert.doesNotMatch(ok.out, /STOPPED/);
  const bad = runMeasure(`verdict.a = true; verdict.b = false; process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);`);
  assert.equal(bad.code, 1); assert.match(bad.out, /^verdicts: 1 true, 1 false \(2 verdicts\)$/m); assert.doesNotMatch(bad.out, /STOPPED/);
});

test('1142 A.2: a measure that keeps its verdicts inside another object registers a getter, read at exit (a getter that throws counts as none)', () => {
  const r = runMeasure(`countVerdicts(() => out.verdicts);\nconst out = { verdicts: { x: true, y: false } };\nthrow new Error('injected 1142');`);
  assert.notEqual(r.code, 0); assert.match(r.out, /^verdicts: 1 true, 1 false \(2 verdicts\)$/m);
});

test('1142 A.2 MECHANISM: every scripts/dev/measure-* file registers its verdicts with verdict-count.mjs', () => {
  const files = fs.readdirSync(DEV).filter((f) => /^measure-.*\.(mjs|ts)$/.test(f));
  assert.ok(files.length >= 80, `only ${files.length} measure files found`);
  const missing = files.filter((f) => { const t = fs.readFileSync(path.join(DEV, f), 'utf8'); return !/from '\.\/verdict-count\.mjs'/.test(t) || !/countVerdicts\(/.test(t.replace(/^import .*$/gm, '')); });
  assert.deepEqual(missing, []);
});
