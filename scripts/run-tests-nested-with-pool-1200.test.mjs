// 2026-12-18-1200 (driver, "[7] accept recommendation", on the 1191 profile): `scripts/run-tests.mjs --nested-with-pool` starts the nested-runner group TOGETHER with the main pool instead of after it
// (the matrix's legs used to wait for the pool to end, 74 s of a music leg, while 14 of 18 cores sat idle). Proven on fixture test files in a scratch directory (never the repo's own suite):
//   - the nested file really STARTS while the pool is still running (and, as the control, not with the default: it starts after the pool has ended);
//   - what a reader sees does not change: the pool's output, then the nested group's blocks, then ONE summed summary LAST (the matrix reads the last lines); the counts and the exit code equal the sequential run's;
//   - a failing nested file is named and counted exactly as before; the flag is ours (never handed to `node --test`); the environment can ask for it; the matrix's legs ask for it, the memory limits are not touched.
// This file imports the runner, so scripts/test-groups.mjs puts it in the nested group too.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { main, parseArgs, parseSummary } from './run-tests.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mkdir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'run-tests-1200-'));
const collect = () => { let text = ''; return { stream: { write: (c) => { text += c; return true; } }, get text() { return text; } }; };
const ENV = { ...process.env, FORGE_NESTED_CONCURRENCY: '1' };
delete ENV.FORGE_NESTED_WITH_POOL;

/** A plain test that takes `ms` and records when it started and ended (epoch ms) in `timeline`. */
const POOL = (name, timeline, ms) => `import fs from 'node:fs'; import { test } from 'node:test';
test('${name}', async () => { fs.appendFileSync(${JSON.stringify(timeline)}, '${name} start ' + Date.now() + '\\n'); console.log('RAN ${name}'); await new Promise((r) => setTimeout(r, ${ms})); fs.appendFileSync(${JSON.stringify(timeline)}, '${name} end ' + Date.now() + '\\n'); });\n`;
/** A nested-runner test (its text names `--test` and calls spawnSync: the computed rule puts it in the group) that records when it started; `fail` makes it red. */
const NESTED = (name, timeline, fail = false) => `import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import { test } from 'node:test'; import assert from 'node:assert/strict';
test('${name}', () => { fs.appendFileSync(${JSON.stringify(timeline)}, '${name} start ' + Date.now() + '\\n'); console.log('RAN ${name}'); spawnSync(process.execPath, ['--test', '--version']); ${fail ? `assert.fail('planted ${name}');` : ''} });\n`;
const stamps = (timeline) => Object.fromEntries(fs.readFileSync(timeline, 'utf8').trim().split('\n').map((l) => { const [n, ev, t] = l.split(' '); return [`${n} ${ev}`, Number(t)]; }));

function project({ failNested = false } = {}) {
  const dir = mkdir();
  const timeline = path.join(dir, 'timeline.txt');
  fs.writeFileSync(timeline, '');
  const files = [
    ['p1.test.mjs', POOL('p1', timeline, 2500)],
    ['p2.test.mjs', POOL('p2', timeline, 100)],
    ['n1.test.mjs', NESTED('n1', timeline, failNested)],
    ['n2.test.mjs', NESTED('n2', timeline)],
  ].map(([name, text]) => { fs.writeFileSync(path.join(dir, name), text); return name; });
  return { dir, timeline, files };
}

test('parseArgs: --nested-with-pool is ours (asked for, never handed to node --test); without it the group still starts after the pool', () => {
  const a = parseArgs(['--nested-with-pool', '--test-concurrency=4', 'a.test.mjs']);
  assert.equal(a.nestedWithPool, true);
  assert.deepEqual(a.flags, ['--test-concurrency=4']);
  assert.deepEqual(a.files, ['a.test.mjs']);
  assert.equal(parseArgs(['a.test.mjs']).nestedWithPool, false);
});

test('THE POINT: with --nested-with-pool a nested file starts while the pool is still running; the output order, the summed counts and the exit code are the sequential run\'s', async () => {
  const seq = project(), tog = project();
  try {
    const oSeq = collect(), oTog = collect();
    const codeSeq = await main(seq.files, { root: seq.dir, out: oSeq.stream, err: oSeq.stream, env: ENV });
    const codeTog = await main(['--nested-with-pool', ...tog.files], { root: tog.dir, out: oTog.stream, err: oTog.stream, env: ENV });
    assert.equal(codeSeq, 0, oSeq.text);
    assert.equal(codeTog, 0, oTog.text);
    const s = stamps(seq.timeline), t = stamps(tog.timeline);
    // the control: the default starts the nested file only after the pool has ended
    assert.ok(s['n1 start'] >= s['p1 end'] && s['n1 start'] >= s['p2 end'], 'default: the nested file starts after the pool ended');
    // the change: the nested file starts while p1 (2.5 s) is still running
    assert.ok(t['n1 start'] < t['p1 end'], `with the flag the nested file starts before the pool ends (n1 start ${t['n1 start']}, p1 end ${t['p1 end']})`);
    // what the reader sees: the pool's output, then the nested blocks (in order), then ONE summed summary, LAST
    const at = (txt, m) => txt.indexOf(`RAN ${m}`);
    assert.ok(Math.max(at(oTog.text, 'p1'), at(oTog.text, 'p2')) < at(oTog.text, 'n1'), 'the pool\'s output comes before the first nested block');
    assert.ok(at(oTog.text, 'n1') < at(oTog.text, 'n2'), 'the nested blocks stay in order');
    assert.ok(oTog.text.lastIndexOf('ℹ tests 4') > at(oTog.text, 'n2'), 'the summed block is printed LAST');
    assert.match(oTog.text, /ℹ run-tests: 2 file\(s\) in one run, then 2 nested-runner file\(s\)[^\n]*the nested group starts WITH the pool/);
    assert.match(oTog.text, /ℹ nested-runner group: 2 file\(s\), one at a time, each under 300 s: 2 ok, 0 failed/);
    for (const k of ['tests', 'pass', 'fail', 'skipped']) assert.equal(parseSummary(oTog.text)[k], parseSummary(oSeq.text)[k], `${k} equal`);
    assert.equal(parseSummary(oTog.text).tests, 4);
    assert.ok(!/with the pool/.test(oSeq.text.split('\n').find((l) => l.startsWith('ℹ run-tests:')) ?? ''), 'the default line does not claim it');
  } finally { fs.rmSync(seq.dir, { recursive: true, force: true }); fs.rmSync(tog.dir, { recursive: true, force: true }); }
});

test('a failing nested file is named and counted the same way when it runs together with the pool (exit 1, the file named, the pool\'s tests still counted)', async () => {
  const tog = project({ failNested: true });
  try {
    const o = collect();
    const code = await main(['--nested-with-pool', ...tog.files], { root: tog.dir, out: o.stream, err: o.stream, env: ENV });
    assert.equal(code, 1, o.text);
    assert.match(o.text, /✖ n1\.test\.mjs: 1 failing test\(s\)/);
    assert.match(o.text, /nested-runner group: 2 file\(s\), one at a time, each under 300 s: 1 ok, 1 failed/);
    const sum = parseSummary(o.text);
    assert.equal(sum.tests, 4); assert.equal(sum.fail, 1); assert.equal(sum.pass, 3);
  } finally { fs.rmSync(tog.dir, { recursive: true, force: true }); }
});

test('the environment can ask for it too (FORGE_NESTED_WITH_POOL=1), and with only plain or only nested files the flag changes nothing', async () => {
  const tog = project();
  try {
    const o = collect();
    const code = await main(tog.files, { root: tog.dir, out: o.stream, err: o.stream, env: { ...ENV, FORGE_NESTED_WITH_POOL: '1' } });
    assert.equal(code, 0, o.text);
    const t = stamps(tog.timeline);
    assert.ok(t['n1 start'] < t['p1 end'], 'the environment variable starts the group with the pool');
    for (const only of [['p1.test.mjs', 'p2.test.mjs'], ['n1.test.mjs', 'n2.test.mjs']]) {
      const o2 = collect();
      const c2 = await main(['--nested-with-pool', ...only], { root: tog.dir, out: o2.stream, err: o2.stream, env: ENV });
      assert.equal(c2, 0, o2.text);
      assert.equal(parseSummary(o2.text).tests, 2);
    }
  } finally { fs.rmSync(tog.dir, { recursive: true, force: true }); }
});

test('MECHANISM: both test invocations of the matrix\'s legs ask for it, and no memory limit is named in the change', () => {
  const sh = fs.readFileSync(path.join(REPO, 'scripts', 'drain-matrix.sh'), 'utf8');
  const lines = sh.split('\n').filter((l) => /--load-sensitive=skip/.test(l) && /--test-concurrency="\$\{FILE_CONC:-8\}"/.test(l));
  assert.equal(lines.length, 2, 'the subset call and the whole-suite call of a leg');
  for (const l of lines) assert.match(l, /--nested-with-pool/, l.slice(0, 120));
  const runner = fs.readFileSync(path.join(REPO, 'scripts', 'run-tests.mjs'), 'utf8');
  assert.ok(!/FORGE_HEAVY_RSS_MB\s*=\s*\d|limitsFromEnv\([^)]*\d{4}/.test(runner.split('nested-with-pool')[1] ?? ''), 'no limit is set next to the new flag');
});
