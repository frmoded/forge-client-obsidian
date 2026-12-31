// 2026-12-31-1353 (1347's FEEDBACK): a suite run was killed "at 12.01 minutes" of which 9 were a wait for memory inside its first chunk. drain-run.mjs stands its clock still while it READS the guard's "waiting for memory" lines, but scripts/test-chunked.mjs kept a chunk's whole output in the chunk's log.
// Now the chunk runner passes on what the guard says before the chunk starts; and since a chunk may wait 30 minutes and there are many, the waits for memory of one invocation are bounded together by the retry budget, as the waits for the heavy lock are (1207).
// The real wrapper and the real chunk runner; the clock and the guard are fakes. The clock runs 120 times as fast: half a second is a minute. No limit, cap or retry number is changed (scripts/drain-run.test.mjs pins that).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), RUN = path.join(ROOT, 'scripts', 'dev', 'drain-run.mjs'), MINUTE = 500;
const SUMMARY = ['tests 3', 'suites 0', 'pass 3', 'fail 0', 'cancelled 0', 'skipped 0', 'todo 0', 'duration_ms 5'].map((l) => `ℹ ${l}`).join('\\n');
/** A repo of its own with a guard that waits `wait` minutes (a line every half minute, as the real one) and a chunk that then works `work` minutes; two chunks. */
function suite({ wait, work, said = '' }) {
  const d = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'drain-run-1353-')); fs.mkdirSync(path.join(d, 'scripts'));
  fs.writeFileSync(path.join(d, 'scripts', 'heavy-guard.sh'), `exec "${process.execPath}" "${d}/guard.mjs" "$@"\n`);
  fs.writeFileSync(path.join(d, 'guard.mjs'), `const first = process.argv.includes('test-chunk-1'), end = Date.now() + (first ? ${wait} : 0) * ${MINUTE}, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0; while (Date.now() < end) { console.error('waiting for memory: compressor 8.4 GB, limit 8 GB, ' + (++n) / 2 + ' of 30 minutes'); await sleep(${MINUTE / 2}); }
console.error('heavy-guard: test-chunk: stops its whole tree over 6144 MB'); ${said ? `const t = setInterval(() => console.log(${JSON.stringify(said)}), 100);` : ''} await sleep((first ? ${work} : 0.2) * ${MINUTE}); ${said ? 'clearInterval(t);' : ''} console.log('${SUMMARY}');\n`);
  fs.writeFileSync(path.join(d, 'clock.mjs'), 'const t = Date.now(); export default { wall: () => t + (Date.now() - t) * 120 };\n');
  fs.writeFileSync(path.join(d, 'suite.mjs'), `import { main } from ${JSON.stringify(pathToFileURL(path.join(ROOT, 'scripts', 'test-chunked.mjs')).href)}; process.exit(await main(['--chunk=1', '--logs', ${JSON.stringify(path.join(d, 'logs'))}], { root: ${JSON.stringify(d)}, files: ['a.test.mjs', 'b.test.mjs'] }));\n`);
  return d;
}
const run = (d, args) => { const t = Date.now(), r = spawnSync(process.execPath, [RUN, ...args, '--', process.execPath, path.join(d, 'suite.mjs')], { encoding: 'utf8', timeout: 60000, env: { ...process.env, FORGE_DRAIN_CLOCK: path.join(d, 'clock.mjs'), FORGE_DRAIN_SLEEP_JUMP_S: '100000', FORGE_DRAIN_KILL_GRACE_MS: '300', FORGE_DRAIN_RETRY_GAP_S: '0.05' } }); return { ...r, minutes: (Date.now() - t) / MINUTE, text: r.stdout + r.stderr }; };

test('1353 1: a chunk that waits 9 minutes for memory and works 3 is not killed at a cap of 8; the wait is in the output and in the chunk\'s log', () => {
  const d = suite({ wait: 9, work: 3 }), r = run(d, ['--cap-min', '8']);
  assert.equal(r.status, 0, r.text); assert.ok(r.minutes > 12, `it did wait and work (${r.minutes})`); assert.doesNotMatch(r.text, /killed at/); assert.match(r.stdout, /^ *waiting for memory: compressor 8\.4 GB/m); assert.match(r.stdout, /2 chunk\(s\), 2 files: tests 6, pass 6, fail 0/);
  assert.match(fs.readFileSync(path.join(d, 'logs', 'chunk-01.log'), 'utf8'), /waiting for memory[^]*stops its whole tree over[^]*ℹ tests 3/, 'the log keeps the whole output');
});

test('1353 2: a chunk that works past the cap IS killed, after a wait too, and the message tells the two apart', () => {
  const r = run(suite({ wait: 5, work: 30 }), ['--cap-min', '6']);
  assert.equal(r.status, 77, r.text); assert.match(r.stderr, /killed at \d+(\.\d+)? minutes \(cap 6; not counted: \d+(\.\d+)? minutes of waiting for memory\)/); assert.ok(r.minutes > 10 && r.minutes < 25, `5 of waiting and 6 of work (${r.minutes})`);
});

test('1353 3: what a test of the chunk prints is not a wait of the guard: a chunk that works past the cap and says "waiting for memory" all the time is killed, and the words are not passed on', () => {
  const r = run(suite({ wait: 0, work: 30, said: 'waiting for memory: a name in a test' }), ['--cap-min', '6']);
  assert.equal(r.status, 77, r.text); assert.doesNotMatch(r.stdout, /waiting for memory/); assert.match(r.stderr, /killed at \d+(\.\d+)? minutes \(cap 6\)/);
});

test('1353 4: a wait that never ends stops at the retry limit: exit 75, one paragraph with one question, no retry', () => {
  const r = run(suite({ wait: 90, work: 1 }), ['--cap-min', '6', '--retry-min', '10']);
  assert.equal(r.status, 75, r.text); assert.ok(r.minutes > 9 && r.minutes < 25, `at the limit, not before and not never (${r.minutes})`);
  assert.equal(r.stderr.split('\n').filter((l) => /^drain-run: gave up after 10 minutes of waiting for memory \(waiting for memory: compressor 8\.4 GB/.test(l)).length, 1, r.stderr); assert.match(r.stderr, /ask the driver ONE question/); assert.doesNotMatch(r.stderr, /killed at|retry \d/);
});
