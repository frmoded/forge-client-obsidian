#!/usr/bin/env node
// 2026-12-10-1143 B - THE WHOLE SUITE IN GUARD-SIZED CHUNKS (`npm run test:chunked`). The same files as a plain `npm test` (scripts/test-groups.mjs defaultTestFiles, in its order), cut
// into chunks of about 97, each run as `bash scripts/heavy-guard.sh --wait-minutes 30 --what test-chunk-<i> -- node scripts/run-tests.mjs --test-concurrency=4 --nested-with-pool <its files>`, ONE AT A TIME (--nested-with-pool since 1212: the nested-runner group starts with the pool).
// Why (1142): two of four ~190-file chunks of a whole run were stopped by the memory guard (their trees reached 6.2 and 6.5 GB, over the 6,144 MB cap); 97-file chunks at
// --test-concurrency=4 passed (the default was 8 from 1200 to 1214, 6 from 1215, and is 4 since 2026-12-30). The memory limits are NOT changed here: the guard still refuses (75) or stops (76) a chunk, and that is reported, never retried around.
// Prints one line per chunk and, at the end, the summary block in node's own form (ℹ tests / suites / pass / fail / cancelled / skipped / todo / duration_ms), the SUM of
// the chunks: the same counts a plain `npm test` prints. Each chunk's full output is kept in a log file (named in its line).
//   node scripts/test-chunked.mjs [--chunk=97] [--test-concurrency=4] [--logs <dir>]
// Exit: 0 every chunk green; 1 a test failed (or a chunk printed no summary); 3 only "needs a quiet machine" (run-tests.mjs); 75 / 76 the guard refused / stopped a chunk
// (that code wins: the totals are then not the whole suite's, and the last line says so).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultTestFiles } from './test-groups.mjs';
import { isMain } from './dev/is-main.mjs';
import { parseSummary } from './run-tests.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_CHUNK = 97;
/** The suite's own runner, which every chunk runs (relative to the repo). */
export const RUNNER = 'scripts/run-tests.mjs';
/** The guard every chunk runs under. */
export const GUARD = 'scripts/heavy-guard.sh';
export const DEFAULT_CONCURRENCY = 4;   // 2026-12-30 (standing answer 123): 4; at 6 the guard stopped the suite for tree size again, at 4 it ran whole twice (2026-12-29 and -30). Before: 2026-12-19-1215 (driver, standing answer 14, "[7] accept recommendation": a run stopped for tree size drops to 6): at 8 the guard stopped the run six times in seven attempts in 1213 (tree 6188 to 6413 MB against the 6144 cap; twice in 1209), at 6 it ran 258 s with no stop (1212); the cap is not touched. Before: 2026-12-18-1200 (driver, "[7] accept recommendation"): 4 workers used 3 of 18 cores; the 1191 profile ran the same files at 8 in 162 s instead of 265 s, all green, peak 5.3 GB under the 6,144 MB tree cap (limits unchanged)
/** 2026-12-19-1212 (driver, 2026-12-18, "[8] accept recommendation"): every chunk starts the nested-runner group TOGETHER with the pool, as the matrix's legs do since 1200 (the matrix went from 336 to 267 s; the output, the summed counts and the exit code are the sequential run's; no memory limit changes, the guard watches every tree alive). Not an option: there is nothing to switch. */
export const NESTED_WITH_POOL = '--nested-with-pool';
export const FIELDS = ['tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo', 'duration_ms'];

/** `files` in order, cut into consecutive chunks of at most `size` (every file once; the last chunk may be smaller). */
export function chunkFiles(files, size = DEFAULT_CHUNK) {
  if (!Number.isInteger(size) || size < 1) throw new Error(`chunk size must be a whole number from 1 (got ${size})`);
  const out = [];
  for (let i = 0; i < files.length; i += size) out.push(files.slice(i, i + size));
  return out;
}

/** The sum of the chunks' summaries, field by field (a chunk with no summary adds nothing). */
export function sumSummaries(parts) {
  return Object.fromEntries(FIELDS.map((f) => [f, parts.reduce((n, p) => n + (p?.[f] ?? 0), 0)]));
}

/** The exit code of the whole run from the chunks' exit codes and summaries: a guard refusal or stop wins (75 / 76), then a failure (1), then "needs a quiet machine" (3), else 0. */
export function overallCode(results) {
  const guard = results.find((r) => r.code === 75 || r.code === 76);
  if (guard) return guard.code;
  if (results.some((r) => r.code === 1 || r.summary === null || (r.summary?.fail ?? 0) > 0 || (r.code !== 0 && r.code !== 3))) return 1;
  return results.some((r) => r.code === 3) ? 3 : 0;
}

const WHY = { 0: 'ok', 1: 'FAILED', 3: 'needs a quiet machine', 75: 'REFUSED by the memory guard (not run)', 76: 'STOPPED by the memory guard' };

/** One line for a chunk: `chunk 2/8: 97 files, tests 1244 pass 1244 fail 0 skipped 0, 64 s, ok (log: <file>)`. */
export function chunkLine(i, n, r) {
  const s = r.summary;
  const counts = s ? `tests ${s.tests} pass ${s.pass} fail ${s.fail} skipped ${s.skipped}` : 'no summary';
  return `chunk ${i + 1}/${n}: ${r.files} files, ${counts}, ${Math.round(r.ms / 1000)} s, ${WHY[r.code] ?? `exit ${r.code}`}${r.log ? ` (log: ${r.log})` : ''}`;
}

/** The closing lines: node's summary block (the sum) and one total line. */
export function totalLines(results, code) {
  const sum = sumSummaries(results.map((r) => r.summary));
  sum.duration_ms = results.reduce((n, r) => n + r.ms, 0);
  const files = results.reduce((n, r) => n + r.files, 0);
  const block = FIELDS.map((f) => `ℹ ${f} ${f === 'duration_ms' ? sum[f].toFixed(6) : sum[f]}`);
  const whole = code === 75 || code === 76 ? ' NOT the whole suite: the memory guard ' + (code === 75 ? 'refused' : 'stopped') + ' a chunk' : '';
  return [...block, `test:chunked: ${results.length} chunk(s), ${files} files: tests ${sum.tests}, pass ${sum.pass}, fail ${sum.fail}, skipped ${sum.skipped}, ${Math.round(sum.duration_ms / 1000)} s, exit ${code}${whole}`];
}

export function parseArgs(argv) {
  const opt = { chunk: DEFAULT_CHUNK, concurrency: DEFAULT_CONCURRENCY, logs: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]; let m;
    if ((m = /^--chunk=(.+)$/.exec(a))) opt.chunk = Number(m[1]);
    else if ((m = /^--test-concurrency=(.+)$/.exec(a))) opt.concurrency = Number(m[1]);
    else if (a === '--logs') opt.logs = argv[++i];
    else throw new Error(`unknown argument: ${a} (usage: node scripts/test-chunked.mjs [--chunk=97] [--test-concurrency=4] [--logs <dir>])`);
  }
  if (!Number.isInteger(opt.concurrency) || opt.concurrency < 1) throw new Error(`--test-concurrency must be a whole number from 1 (got ${opt.concurrency})`);
  return opt;
}

/** The command a chunk runs: under the heavy guard (its lock, its start check, its stop), the suite's own runner at the given concurrency. */
export function chunkCommand(i, files, concurrency) {
  return ['bash', [GUARD, '--wait-minutes', '30', '--what', `test-chunk-${i + 1}`, '--', 'node', RUNNER, `--test-concurrency=${concurrency}`, NESTED_WITH_POOL, ...files]];
}

/** 2026-12-31-1353: what the guard says BEFORE a chunk starts (it waits for memory or for the heavy lock; it starts) is said here too: scripts/dev/drain-run.mjs stands its clock still while it reads these lines, and a chunk's output goes into its log only.
 * `take(text)` in pieces as they come; after the guard's start line nothing is passed on: what a test prints is not the guard's word. */
export function guardVoice(say) {
  let rest = '', over = false;
  return (text) => {
    if (over) return;
    const lines = (rest + text).split('\n'); rest = lines.pop();
    for (const l of lines) { const starts = /^heavy-guard: .*: stops its whole tree over/.test(l); if (starts || /^\s*(?:waiting for memory: |heavy-lock: (?:waiting|acquired after|gave up)\b)/.test(l)) say(l); if (starts) { over = true; return; } }
  };
}

/** Run one command, its output into `log`, the guard's own words before the start to `say` too; resolves { code, ms, output }. */
function runToLog([cmd, args], log, cwd, say) {
  return new Promise((resolve) => {
    const t0 = Date.now(), fd = fs.openSync(log, 'w'); let output = ''; const voice = guardVoice(say);
    const c = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    const take = (b) => { output += b; fs.writeSync(fd, b); voice(b.toString()); };
    c.stdout.on('data', take); c.stderr.on('data', take);
    c.on('close', (code, sig) => { fs.closeSync(fd); resolve({ code: code ?? (sig ? 128 : 1), ms: Date.now() - t0, output }); });
  });
}

/** Run every chunk one after the other with `run(command, log)`; print a line per chunk (and a failing chunk's ✖ lines), then the totals. Returns the exit code. */
export async function main(argv = process.argv.slice(2), { root = ROOT, out = process.stdout, run = (c, log) => runToLog(c, log, root, (l) => out.write(`    ${l.trim()}\n`)), files = defaultTestFiles(root), now = () => new Date() } = {}) {
  let opt; try { opt = parseArgs(argv); } catch (e) { out.write(`✖ ${e.message}\n`); return 2; }
  let chunks; try { chunks = chunkFiles(files, opt.chunk); } catch (e) { out.write(`✖ ${e.message}\n`); return 2; }
  const logs = opt.logs ?? path.join(os.homedir(), '.forge-mem-evidence', 'test-chunked', now().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(logs, { recursive: true });
  out.write(`ℹ test:chunked: ${files.length} test files (as npm test) in ${chunks.length} chunk(s) of at most ${opt.chunk}, --test-concurrency=${opt.concurrency}, one at a time under scripts/heavy-guard.sh; logs in ${logs}\n`);
  const results = [];
  for (let i = 0; i < chunks.length; i++) {
    const log = path.join(logs, `chunk-${String(i + 1).padStart(2, '0')}.log`);
    const r = await run(chunkCommand(i, chunks[i], opt.concurrency), log);
    const res = { files: chunks[i].length, code: r.code, ms: r.ms, summary: parseSummary(r.output ?? ''), log };
    results.push(res);
    out.write(`${chunkLine(i, chunks.length, res)}\n`);
    if (res.code !== 0) for (const l of (r.output ?? '').split('\n').filter((x) => /^✖ |^heavy-guard: (stopped|refus)/.test(x)).slice(0, 20)) out.write(`    ${l}\n`);
  }
  const code = overallCode(results);
  for (const l of totalLines(results, code)) out.write(`${l}\n`);
  return code;
}

if (isMain(import.meta.url)) {   // 2026-12-13-1147 C: real paths (a symlinked checkout path made `path.resolve(argv[1]) === fileURLToPath(import.meta.url)` false: the runner exited 0 having run no tests)
  main().then((code) => process.exit(code), (e) => { console.error('test:chunked failed', e); process.exit(1); });
}
