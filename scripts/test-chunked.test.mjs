// 2026-12-10-1143 B: `npm run test:chunked` (scripts/test-chunked.mjs): the whole suite, the same files as `npm test`, in chunks of about 97 at --test-concurrency=8 (4 until 1200), one chunk at a
// time under the heavy guard; one line per chunk and the summed totals. The chunk runner is injected here (no process is started): the real run is the FEEDBACK's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultTestFiles } from './test-groups.mjs';
import { DEFAULT_CHUNK, DEFAULT_CONCURRENCY, GUARD, RUNNER, chunkCommand, chunkFiles, chunkLine, main, overallCode, parseArgs, sumSummaries, totalLines } from './test-chunked.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sum = (tests, fail = 0, skipped = 0) => ({ tests, suites: 0, pass: tests - fail - skipped, fail, cancelled: 0, skipped, todo: 0, duration_ms: 1000 });
const block = (s) => Object.entries(s).map(([k, v]) => `ℹ ${k} ${v}`).join('\n');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'test-chunked-'));

test('1143 B: chunks are consecutive, at most the size, in order, every file exactly once (the last may be smaller)', () => {
  const files = Array.from({ length: 770 }, (_, i) => `f${i}`);
  const c = chunkFiles(files, 97);
  assert.deepEqual(c.map((x) => x.length), [97, 97, 97, 97, 97, 97, 97, 91]);
  assert.deepEqual(c.flat(), files, 'the concatenation is the list, in order: no file lost, none twice');
  assert.deepEqual(chunkFiles(['a', 'b'], 97), [['a', 'b']]); assert.deepEqual(chunkFiles([], 97), []);
  assert.deepEqual(chunkFiles(['a', 'b', 'c'], 1), [['a'], ['b'], ['c']]);
  for (const bad of [0, -1, 1.5, NaN]) assert.throws(() => chunkFiles(['a'], bad), /whole number from 1/);
  assert.equal(DEFAULT_CHUNK, 97); assert.equal(DEFAULT_CONCURRENCY, 4);   // 2026-12-30 (deliberate, standing answer 123): 4. 2026-12-19-1215: 6 since the guard stopped 8 workers six times in seven attempts in 1213
});

test('1143 B: a chunk runs the suite\'s own runner at the concurrency, under the heavy guard (its lock, start check and stop), named by its number', () => {
  assert.ok(fs.existsSync(path.join(ROOT, RUNNER)) && fs.existsSync(path.join(ROOT, GUARD)), 'both are the repo\'s own scripts');
  const [cmd, args] = chunkCommand(2, ['src/a.test.ts', 'scripts/b.test.mjs'], 4);
  assert.equal(cmd, 'bash');
  // 2026-12-19-1212 (driver, 2026-12-18, "[8] accept recommendation"): a chunk starts the nested-runner group WITH the pool (`--nested-with-pool`, as the matrix's legs do since 1200), right after the concurrency, before the files.
  assert.deepEqual(args, [GUARD, '--wait-minutes', '30', '--what', 'test-chunk-3', '--', 'node', RUNNER, '--test-concurrency=4', '--nested-with-pool', 'src/a.test.ts', 'scripts/b.test.mjs']);
});

test('1212: EVERY chunk of the real file list asks for the nested group with the pool (once, before its files), the matrix asks the same way, and no memory limit is named next to it', () => {
  const chunks = chunkFiles(defaultTestFiles(ROOT), DEFAULT_CHUNK);
  assert.ok(chunks.length >= 8, `the real list is cut into ${chunks.length} chunks`);
  chunks.forEach((files, i) => {
    const [, args] = chunkCommand(i, files, DEFAULT_CONCURRENCY);
    const at = args.indexOf('--nested-with-pool');
    assert.equal(args.filter((a) => a === '--nested-with-pool').length, 1, `chunk ${i + 1}: asked for once`);
    assert.ok(at > args.indexOf(RUNNER) && at < args.indexOf(files[0]), `chunk ${i + 1}: after the runner, before the first file`);
    assert.deepEqual(args.slice(at + 1), files, `chunk ${i + 1}: the files follow, untouched, in order`);
  });
  const src = fs.readFileSync(path.join(ROOT, 'scripts', 'test-chunked.mjs'), 'utf8');
  assert.ok(!/FORGE_HEAVY_RSS_MB\s*=\s*\d|limitsFromEnv\([^)]*\d{4}|--rss|--limits/.test(src), 'the memory limits are not touched by the change');
  const sh = fs.readFileSync(path.join(ROOT, 'scripts', 'drain-matrix.sh'), 'utf8');
  assert.ok(sh.split('\n').some((l) => /--nested-with-pool/.test(l) && /run-tests\.mjs|npm test/.test(l)), 'the matrix asks for it too (1200), the flag is the same text');
  assert.throws(() => parseArgs(['--nested-with-pool']), /unknown argument/, 'it is not an option of test:chunked: every chunk has it, there is nothing to switch');
});

test('1143 B: the totals are the sum of the chunks, in node\'s own summary form (what the matrix and a reader of `npm test` read)', () => {
  assert.deepEqual(sumSummaries([sum(10, 1, 2), null, sum(5)]), { tests: 15, suites: 0, pass: 12, fail: 1, cancelled: 0, skipped: 2, todo: 0, duration_ms: 2000 });
  const lines = totalLines([{ files: 97, code: 0, ms: 60000, summary: sum(1000) }, { files: 3, code: 0, ms: 5000, summary: sum(20) }], 0);
  assert.ok(lines.includes('ℹ tests 1020') && lines.includes('ℹ pass 1020') && lines.includes('ℹ fail 0') && lines.includes('ℹ skipped 0') && lines.includes('ℹ duration_ms 65000.000000'));
  assert.equal(lines.at(-1), 'test:chunked: 2 chunk(s), 100 files: tests 1020, pass 1020, fail 0, skipped 0, 65 s, exit 0');
  assert.match(totalLines([{ files: 9, code: 76, ms: 1000, summary: null }], 76).at(-1), /NOT the whole suite: the memory guard stopped a chunk/);
});

test('1143 B: the exit code: a guard refusal or stop wins, then a failure, then "needs a quiet machine", else 0', () => {
  const ok = { code: 0, summary: sum(5) };
  assert.equal(overallCode([ok, ok]), 0);
  assert.equal(overallCode([ok, { code: 3, summary: sum(5) }]), 3);
  assert.equal(overallCode([ok, { code: 1, summary: sum(5, 1) }]), 1);
  assert.equal(overallCode([ok, { code: 0, summary: null }]), 1, 'a chunk with no summary did less than asked');
  assert.equal(overallCode([{ code: 0, summary: sum(5, 1) }]), 1, 'a failure count fails even when the code says 0');
  assert.equal(overallCode([{ code: 2, summary: sum(5) }]), 1, 'any other non-zero code is a failure');
  assert.equal(overallCode([{ code: 1, summary: sum(5, 1) }, { code: 76, summary: null }]), 76);
  assert.equal(overallCode([{ code: 75, summary: null }, { code: 1, summary: sum(5, 1) }]), 75);
});

test('1143 B: one line per chunk: its files, counts, seconds, verdict and log', () => {
  assert.equal(chunkLine(1, 8, { files: 97, code: 0, ms: 63600, summary: sum(1244), log: '/l/chunk-02.log' }), 'chunk 2/8: 97 files, tests 1244 pass 1244 fail 0 skipped 0, 64 s, ok (log: /l/chunk-02.log)');
  assert.equal(chunkLine(0, 1, { files: 3, code: 76, ms: 2000, summary: null }), 'chunk 1/1: 3 files, no summary, 2 s, STOPPED by the memory guard');
  assert.match(chunkLine(0, 1, { files: 3, code: 75, ms: 0, summary: null }), /REFUSED by the memory guard \(not run\)/);
  assert.match(chunkLine(0, 1, { files: 3, code: 9, ms: 0, summary: null }), /exit 9/);
});

test('1143 B: arguments: --chunk, --test-concurrency, --logs; anything else is refused (exit 2, nothing run)', async () => {
  assert.deepEqual(parseArgs([]), { chunk: 97, concurrency: 4, logs: null });
  assert.deepEqual(parseArgs(['--chunk=50', '--test-concurrency=2', '--logs', '/x']), { chunk: 50, concurrency: 2, logs: '/x' });
  assert.throws(() => parseArgs(['--test-concurrency=0']), /whole number from 1/); assert.throws(() => parseArgs(['--fast']), /unknown argument/);
  let ran = 0; const out = { text: '', write(s) { this.text += s; } };
  assert.equal(await main(['--chunk=0'], { out, files: ['a'], run: async () => { ran++; return { code: 0, ms: 0, output: '' }; } }), 2); assert.equal(ran, 0); assert.match(out.text, /whole number from 1/);
});

test('1143 B: main runs the chunks ONE AT A TIME in order, prints a line each (and a failing chunk\'s ✖ lines), then the totals; the totals equal what the chunks reported', async () => {
  const files = Array.from({ length: 200 }, (_, i) => `src/t${i}.test.ts`), logs = tmp(); const seen = []; let live = 0, most = 0;
  const run = async ([cmd, args], log) => {
    live++; most = Math.max(most, live); await new Promise((r) => setTimeout(r, 5)); live--;
    const mine = args.slice(args.indexOf('--nested-with-pool') + 1); seen.push(mine); /* 2026-12-19-1212: the files follow the flag */
    const i = seen.length - 1, s = i === 1 ? sum(mine.length * 10, 2) : sum(mine.length * 10);
    return { code: i === 1 ? 1 : 0, ms: 1000, output: `${i === 1 ? '✖ src/t100.test.ts: boom\n' : ''}${block(s)}\n` };
  };
  const out = { text: '', write(s) { this.text += s; } };
  const code = await main(['--logs', logs], { out, files, run });
  assert.equal(most, 1, 'one chunk at a time'); assert.deepEqual(seen.flat(), files, 'every file once, in order'); assert.deepEqual(seen.map((x) => x.length), [97, 97, 6]);
  assert.equal(code, 1);
  const lines = out.text.trim().split('\n');
  assert.match(lines[0], /200 test files \(as npm test\) in 3 chunk\(s\) of at most 97, --test-concurrency=4/);
  assert.match(lines[1], /^chunk 1\/3: 97 files, tests 970 pass 970 fail 0 skipped 0, 1 s, ok/);
  assert.match(lines[2], /^chunk 2\/3: 97 files, tests 970 pass 968 fail 2 skipped 0, 1 s, FAILED/); assert.equal(lines[3], '    ✖ src/t100.test.ts: boom');
  assert.ok(out.text.includes('ℹ tests 2000\n') && out.text.includes('ℹ fail 2\n'));
  assert.equal(lines.at(-1), 'test:chunked: 3 chunk(s), 200 files: tests 2000, pass 1998, fail 2, skipped 0, 3 s, exit 1');
});

test('1143 B MECHANISM: the chunked run takes exactly the files `npm test` runs (defaultTestFiles), and package.json names it test:chunked', async () => {
  const want = defaultTestFiles(ROOT); let got = [];
  const out = { write() {} };
  await main(['--logs', tmp()], { out, root: ROOT, run: async ([, args]) => { got = got.concat(args.slice(args.indexOf('--nested-with-pool') + 1)); /* 2026-12-19-1212: the files follow the flag */ return { code: 0, ms: 0, output: block(sum(1)) }; } });
  assert.deepEqual(got, want); assert.ok(want.length > 700);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['test:chunked'], 'node scripts/test-chunked.mjs');
});
