// 2026-10-31-1125 - the memory model of our own heavy tooling (the mutation runner, the drain matrix, the real-Chrome measures). The driver ran out of application memory while CC was draining, again, after the orphan leak was fixed:
// the suspect is the tools' OWN PEAK, so this file is the one place that reads memory (ps, vm_stat, memory_pressure), sorts processes into families, turns a budget into concurrency, and decides when to pause. Pure functions over text
// and numbers, so every rule is tested with stub readings; the thin readers at the bottom are the only functions that run a command.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';

// ---- processes ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

/** `ps -Ao pid,ppid,rss,command` -> [{pid, ppid, rssKb, command}] (the header line and anything unparsable are dropped). */
export function parsePs(text) {
  const rows = [];
  for (const line of String(text).split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line);
    if (m) rows.push({ pid: Number(m[1]), ppid: Number(m[2]), rssKb: Number(m[3]), command: m[4] });
  }
  return rows;
}

export const FAMILIES = ['runner', 'matrix', 'chrome', 'pytest', 'obsidian', 'claude', 'node-other', 'other'];

/** Which family a process belongs to. `rows` (all processes) lets a child be counted with the tool that started it: a `node --test` below mutate.mjs is the RUNNER's, below drain-matrix.sh the MATRIX's. */
export function familyOf(row, byPid = new Map()) {
  const c = row.command;
  if (/\bheadless\b/.test(c) && /Google Chrome|chrome|chromium/i.test(c) || /cdp-[A-Za-z0-9]+/.test(c) && /Chrome/i.test(c)) return 'chrome';
  if (/pytest|python.* -m pytest/.test(c)) return 'pytest';
  if (/Obsidian/.test(c)) return 'obsidian';
  if (/Claude\.app|\/claude\b|claude-code|\bclaude$/i.test(c)) return 'claude';
  if (/scripts\/dev\/mutate\.mjs|forge-mutate-/.test(c)) return 'runner';
  if (/drain-matrix/.test(c)) return 'matrix';
  // a child counts with the nearest tool above it
  let p = byPid.get(row.ppid), hops = 0;
  while (p && hops++ < 12) {
    if (/scripts\/dev\/mutate\.mjs|forge-mutate-/.test(p.command)) return 'runner';
    if (/drain-matrix/.test(p.command)) return 'matrix';
    p = byPid.get(p.ppid);
  }
  if (/\bnode\b/.test(c)) return 'node-other';
  return 'other';
}

/** One sample: MB per family (kilobytes of resident memory summed, rounded). */
export function sumByFamily(rows) {
  const byPid = new Map(rows.map((r) => [r.pid, r]));
  const out = Object.fromEntries(FAMILIES.map((f) => [f, 0]));
  const count = Object.fromEntries(FAMILIES.map((f) => [f, 0]));
  for (const r of rows) { const f = familyOf(r, byPid); out[f] += r.rssKb; count[f] += 1; }
  return { mb: Object.fromEntries(FAMILIES.map((f) => [f, Math.round(out[f] / 1024)])), count };
}

// ---- the system's own reading ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------

/** `vm_stat` -> { pageBytes, freeMb, inactiveMb, speculativeMb, wiredMb, availableMb }. macOS counts cached pages as used: what a new process can really have is free + inactive + speculative + purgeable. */
export function parseVmStat(text) {
  const t = String(text);
  const page = Number(/page size of (\d+) bytes/.exec(t)?.[1] ?? 16384);
  const pages = (name) => Number(new RegExp(`${name}:\\s+(\\d+)`).exec(t)?.[1] ?? 0);
  const mb = (n) => Math.round((n * page) / 1048576);
  const free = mb(pages('Pages free')), inactive = mb(pages('Pages inactive')), speculative = mb(pages('Pages speculative')), purgeable = mb(pages('Pages purgeable')), wired = mb(pages('Pages wired down'));
  const fileBacked = mb(pages('File-backed pages')), anonymous = mb(pages('Anonymous pages')), compressor = mb(pages('Pages occupied by compressor'));
  // 2026-11-02-1125: "free + inactive + speculative" (what this said until the machine died with 6.4 GB of it 'available') counts INACTIVE ANONYMOUS memory, which with swap off (the driver's machine: `vm.swapusage` 0) can only
  // be compressed, never evicted: measured idle 2026-11-02, 9.4 GB by that sum against about 3.8 GB that could really be had. What can be given back without paging is free + speculative + purgeable + file-backed pages
  // (half of them: the other half is in use); an old vm_stat without the file-backed line falls back to half of inactive.
  const evictable = Math.floor((fileBacked > 0 ? fileBacked : inactive) / 2);
  return { pageBytes: page, freeMb: free, inactiveMb: inactive, speculativeMb: speculative, purgeableMb: purgeable, wiredMb: wired, fileBackedMb: fileBacked, anonymousMb: anonymous, compressorMb: compressor, availableMb: free + speculative + purgeable + evictable, cachedInclusiveMb: free + inactive + speculative };
}

/** `memory_pressure -Q` -> the system-wide free percentage (0..100), or null. */
export function parseMemoryPressure(text) {
  const m = /free percentage:\s*(\d+)%/.exec(String(text));
  return m ? Number(m[1]) : null;
}

// ---- the budget -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

/**
 * FORGE_MEM_BUDGET_MB, else half of physical RAM - but never more than what the machine can give back right now (`availableMb`, the honest figure of parseVmStat) minus 1 GB to spare - and never below 2048.
 * 2026-11-02: half of the RAM (12 GB) was more than this machine had free with its apps open (about 4 GB), which is how a pass that kept to "its budget" still took the desktop apps and the machine down.
 */
export function memBudgetMb(env = process.env, totalBytes = os.totalmem(), availableMb = 0) {
  const given = Number(env.FORGE_MEM_BUDGET_MB);
  if (Number.isFinite(given) && given > 0) return Math.max(256, Math.floor(given));
  const half = Math.floor(totalBytes / 1048576 / 2);
  return Math.max(2048, availableMb > 0 ? Math.min(half, availableMb - 1024) : half);
}

/** The heap cap of a mutation test child: FORGE_TEST_HEAP_MB, else 1024 (a mutant that needs more is killed and REPORTED as such). */
export const DEFAULT_TEST_HEAP_MB = 1024;
export const testHeapMb = (env = process.env) => (Number(env.FORGE_TEST_HEAP_MB) > 0 ? Number(env.FORGE_TEST_HEAP_MB) : DEFAULT_TEST_HEAP_MB);
/**
 * The most resident memory (MB) one test process tree may hold. --max-old-space-size bounds only the JS heap: a mutant that grows memory outside it (buffers, DOM-like object graphs in a harness, wasm) was measured at 3.7 GB and
 * still growing under a 1 GB heap cap (2026-10-31, description-apply.ts line 82); six of those at once is what froze this machine. The runner kills such a tree at this cap and reports it as killed by the memory cap.
 * Default 1.5 x the heap cap; FORGE_TEST_RSS_MB overrides.
 */
export const MIN_DERIVED_RSS_CAP_MB = 512;
// the derived cap has a floor: a plain `node --test` tree weighs 115-200 MB by itself (measured 2026-11-02, when FORGE_TEST_HEAP_MB=64 derived a 96 MB cap and the watchdog killed even the unmutated baseline run); an explicit FORGE_TEST_RSS_MB is taken as given
export const testRssCapMb = (env = process.env) => (Number(env.FORGE_TEST_RSS_MB) > 0 ? Number(env.FORGE_TEST_RSS_MB) : Math.max(MIN_DERIVED_RSS_CAP_MB, Math.round(testHeapMb(env) * 1.5)));

/** The summed resident memory of the process tree led by each of `roots` (pids): [{ root, mb }] (a root that is not in `rows` is left out). `rows` come from parsePs (the root's own row, its descendants). */
export function groupMbs(rows, roots) {
  const children = new Map(), byPid = new Map();
  for (const r of rows) { byPid.set(r.pid, r); (children.get(r.ppid) ?? children.set(r.ppid, []).get(r.ppid)).push(r.pid); }
  const out = [];
  for (const root of roots) {
    if (!byPid.has(root)) continue;
    let kb = 0;
    const seen = new Set([root]);
    for (const queue = [root]; queue.length > 0;) {
      const pid = queue.shift();
      kb += byPid.get(pid)?.rssKb ?? 0;
      for (const c of children.get(pid) ?? []) if (c > 1 && !seen.has(c)) { seen.add(c); queue.push(c); }
    }
    out.push({ root, mb: Math.round(kb / 1024) });
  }
  return out;
}

/** Of the process trees led by `roots` (pids), those whose summed resident memory is over `capMb`: [{ root, mb }]. `capMb` is a number, or a function of the root (2026-11-02-1151: a test file that needs more than the cap has a cap of its own). */
export function groupsOverCap(rows, roots, capMb) {
  return groupMbs(rows, roots).filter(({ root, mb }) => mb > (typeof capMb === 'function' ? capMb(root) : capMb));
}

/**
 * `jobs` mutants at once, each running `testConcurrency` test files at once, each a child that may grow to `heapMb`: the children are what costs memory, so the pair (j, t) with j <= jobs and t <= testConcurrency is chosen to
 * keep as many children as FIT in `budgetMb` (most of the throughput that the budget allows), preferring more mutants at once on a tie (a mutant dies at its first red file: parallel mutants kill sooner than parallel
 * files). Never below one of each. Returns the numbers to use and whether anything was lowered.
 */
export function capConcurrency({ budgetMb, heapMb, jobs, testConcurrency }) {
  const fit = Math.max(1, Math.floor(budgetMb / heapMb));
  const J = Math.max(1, jobs), T = Math.max(1, testConcurrency);
  let best = { j: 1, t: 1 };
  for (let j = J; j >= 1; j--) for (let t = T; t >= 1; t--) if (j * t <= fit && (j * t > best.j * best.t || (j * t === best.j * best.t && j > best.j))) best = { j, t };
  return { jobs: best.j, testConcurrency: best.t, children: best.j * best.t, fit, lowered: best.j !== jobs || best.t !== testConcurrency };
}

/** How many `node --test` files one matrix leg may run at once, given the budget, the heap cap, and how many legs run together (node's own default is every core minus one). */
export function matrixFileConcurrency({ budgetMb, heapMb, legs, cores }) {
  const own = Math.max(1, cores - 1);
  const fit = Math.max(1, Math.floor(budgetMb / heapMb / Math.max(1, legs)));
  return Math.min(own, fit);
}

// ---- the gate: do not START more work while the machine is short of memory ------------------------------------------------------------------------------------------------------------------------------------

/**
 * `read()` answers { availableMb, freePercent } now. `wait()` resolves at once when there is room (available >= thresholdMb and, when known, the free percentage >= minFreePercent) and otherwise polls, saying so
 * ONCE per pause on `say`, until there is. `sleep(ms)` is injected (the tests use a fake clock). It never rejects; `maxWaitMs` ends a pause that never lifts (a machine that is always short must not hang the run: the
 * run goes on and says so).
 */
export function createMemoryGate({ read, thresholdMb, minFreePercent = 8, sleep, say = () => {}, pollMs = 2000, maxWaitMs = 10 * 60_000, onPause = () => null }) {          // onPause (1322-1): the pause is written down for mem-notify.mjs; it answers { refresh, end }
  const short = (r) => r.availableMb < thresholdMb || (r.freePercent !== null && r.freePercent !== undefined && r.freePercent < minFreePercent);
  const stats = { pauses: 0, waitedMs: 0, gaveUp: 0 };
  return {
    stats,
    async wait() {
      let r = await read();
      if (!short(r)) return false;
      stats.pauses++;
      say(`mem-gate: paused, ${r.availableMb} MB available (need ${thresholdMb})${r.freePercent != null ? `, system free ${r.freePercent}%` : ''}: not starting new test processes until memory comes back`);
      let waited = 0; const pause = onPause();
      while (short(r) && waited < maxWaitMs) { await sleep(pollMs); waited += pollMs; r = await read(); pause?.refresh(); }
      pause?.end();
      stats.waitedMs += waited;
      if (short(r)) { stats.gaveUp++; say(`mem-gate: still short after ${Math.round(waited / 1000)} s; going on (the run is slower than it should be, not stuck)`); }
      else say(`mem-gate: resumed after ${Math.round(waited / 1000)} s (${r.availableMb} MB available)`);
      return true;
    },
  };
}

// ---- samples: a CSV line each, a summary at the end -----------------------------------------------------------------------------------------------------------------------------------------------------------

export const CSV_HEADER = ['t_s', 'minute', ...FAMILIES.map((f) => `${f}_mb`), ...FAMILIES.map((f) => `${f}_n`), 'tools_mb', 'available_mb', 'free_pct'].join(',');
/** The families that are OUR tooling's footprint (the runner, the matrix, Chrome for the measures, pytest and any other node we started). */
export const TOOL_FAMILIES = ['runner', 'matrix', 'chrome', 'pytest', 'node-other'];
/** One sample: { tSeconds, mb:{family}, count:{family}, availableMb, freePercent } -> a CSV line (no newline). */
export function csvLine(sample) {
  const tools = TOOL_FAMILIES.reduce((n, f) => n + (sample.mb[f] ?? 0), 0);
  return [sample.tSeconds, Math.floor(sample.tSeconds / 60), ...FAMILIES.map((f) => sample.mb[f] ?? 0), ...FAMILIES.map((f) => sample.count[f] ?? 0), tools, sample.availableMb ?? '', sample.freePercent ?? ''].join(',');
}
/** The peak of each family (MB), the minute it happened in, the peak of the tools together, and the lowest available memory seen. */
export function summarizeSamples(samples) {
  const peak = {}, at = {};
  for (const f of FAMILIES) { peak[f] = 0; at[f] = null; }
  let toolsPeak = 0, toolsAt = null, minAvailable = null, minAt = null;
  for (const s of samples) {
    const minute = Math.floor(s.tSeconds / 60);
    for (const f of FAMILIES) if ((s.mb[f] ?? 0) > peak[f]) { peak[f] = s.mb[f]; at[f] = minute; }
    const tools = TOOL_FAMILIES.reduce((n, f) => n + (s.mb[f] ?? 0), 0);
    if (tools > toolsPeak) { toolsPeak = tools; toolsAt = minute; }
    if (s.availableMb != null && (minAvailable === null || s.availableMb < minAvailable)) { minAvailable = s.availableMb; minAt = minute; }
  }
  return { samples: samples.length, peak, at, toolsPeak, toolsAt, minAvailable, minAt };
}
/** The summary as the lines a report quotes. */
export function summaryLines(sum) {
  const lines = [`mem-watch: ${sum.samples} samples`];
  for (const f of FAMILIES) if (sum.peak[f] > 0) lines.push(`  ${f.padEnd(10)} peak ${String(sum.peak[f]).padStart(6)} MB at minute ${sum.at[f]}`);
  lines.push(`  tools together  peak ${sum.toolsPeak} MB at minute ${sum.toolsAt}`);
  lines.push(`  lowest available memory ${sum.minAvailable ?? 'unknown'} MB${sum.minAt !== null ? ` at minute ${sum.minAt}` : ''}`);
  return lines;
}

// ---- the readers: the only functions here that run a command -------------------------------------------------------------------------------------------------------------------------------------------------

const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000, maxBuffer: 32 << 20 }); } catch { return ''; } };
export const readPs = () => parsePs(run('ps', ['-Ao', 'pid,ppid,rss,command']));
/** 2026-11-05-1176: `sysctl vm.swapusage` ("total = 11264.00M  used = 9648.81M  free = 1615.19M  (encrypted)") -> { totalMb, usedMb } (null when it does not say). */
export function parseSwapUsage(text) {
  const m = /total\s*=\s*([\d.]+)M\s+used\s*=\s*([\d.]+)M/.exec(String(text));
  return m ? { totalMb: Number(m[1]), usedMb: Number(m[2]) } : null;
}

/**
 * 2026-11-05-1176: what the machine is doing NOW, for the drain matrix's first lines: { load1, cores, swapUsedMb, swapTotalMb, availableMb, freePercent }. A stand-in for the machine, so that every rule below is
 * tested with readings and not with the weather: FORGE_MACHINE_READ_FILE names a JSON file with any of those fields (the ones it lacks are read for real).
 */
export function readMachine(env = process.env) {
  const swap = process.platform === 'darwin' ? parseSwapUsage(run('sysctl', ['-n', 'vm.swapusage'])) : null;
  const mem = readSystemMemory({ ...env, FORGE_MEM_READ_FILE: '' });
  // 2026-11-21-1012: the compressor's size, from vm_stat; FORGE_VM_STAT_FILE is the text it would give (the tests); when a stand-in machine is named (FORGE_MACHINE_READ_FILE) and no vm_stat, the real compressor is NOT read: a test never depends on the weather
  const vmText = env.FORGE_VM_STAT_FILE ? (() => { try { return fs.readFileSync(env.FORGE_VM_STAT_FILE, 'utf8'); } catch { return ''; } })() : (env.FORGE_MACHINE_READ_FILE || process.platform !== 'darwin' ? '' : run('vm_stat'));
  const compressedMb = vmText ? parseVmStat(vmText).compressorMb : null;
  const real = { load1: os.loadavg()[0], cores: os.cpus().length, swapUsedMb: swap?.usedMb ?? null, swapTotalMb: swap?.totalMb ?? null, availableMb: mem.availableMb, freePercent: mem.freePercent, compressedMb };
  if (env.FORGE_MACHINE_READ_FILE) { try { return { ...real, ...JSON.parse(fs.readFileSync(env.FORGE_MACHINE_READ_FILE, 'utf8')) }; } catch { /* unreadable: the real readings */ } }
  return real;
}

/** The two limits (2026-11-05-1176): swap more than 85 % used, or a 1-minute load average above 4 per core. Past either the machine is paging and every timing a test assumed is a guess. */
export const SWAP_USED_LIMIT = 0.85;
export const LOAD_PER_CORE_LIMIT = 4;

/** { thrashing, reasons } from readings. Missing readings (no swap figure, no cores) never count as strain: a machine that cannot be read is not called thrashing. */
export function machineStrain(m) {
  const reasons = [];
  if (Number.isFinite(m.swapTotalMb) && m.swapTotalMb > 0 && Number.isFinite(m.swapUsedMb) && m.swapUsedMb / m.swapTotalMb > SWAP_USED_LIMIT) reasons.push('swap');
  if (Number.isFinite(m.load1) && Number.isFinite(m.cores) && m.cores > 0 && m.load1 > LOAD_PER_CORE_LIMIT * m.cores) reasons.push('load');
  return { thrashing: reasons.length > 0, reasons };
}

const gb = (mb) => (mb / 1024).toFixed(1);

/** 2026-11-21-1012 (item 6): the memory compressor already holding more than 5 GB when the matrix STARTS means the driver's own apps leave no room for two legs of four files (three runs on 2026-11-21 were stopped by the guard at 11.5 GB): the default is --serial with 2 files per leg. */
export const COMPRESSED_SERIAL_MB = 5120;
export const compressorHeavy = (m) => typeof m.compressedMb === 'number' && Number.isFinite(m.compressedMb) && m.compressedMb > COMPRESSED_SERIAL_MB;
/** The first line of a matrix run when the compressor is heavy. 2026-12-19-1215: it says what RUNS: with --parallel (which wins over the compressor) the legs run at once, the 2 files per leg still apply. */
export const compressorSentence = (m, { parallel = false } = {}) => parallel
  ? `the memory compressor already holds ${gb(m.compressedMb)} GB (over 5 GB): --parallel runs the legs at the same time anyway, with 2 files per leg (FORGE_MATRIX_FILE_CONC=<n> chooses another number)`
  : `the memory compressor already holds ${gb(m.compressedMb)} GB (over 5 GB): the matrix runs --serial with 2 files per leg (FORGE_MATRIX_FILE_CONC=<n> chooses another number)`;

// ---- 2026-12-19-1213 (driver, 2026-12-18, "[8] accept recommendation", on 1202 recommendation 1): the matrix goes SERIAL BY ITSELF unless a parallel run is known to fit under the heavy guard's cap.
// Before, it went serial only when the compressor already held over 5 GB; otherwise music and lean ran at the same time and that tree (19 processes, an esbuild service of 2.2 GB) reached 6,254 to 6,626 MB, over the 6,144 MB cap: six stops in 1202.
// The choice is made from the real peak: MATRIX_PARALLEL_PEAK_MB is the highest tree the guard saw in a parallel run (it stopped the run there, so the true peak is higher; FORGE_MATRIX_PARALLEL_PEAK_MB says another measured number, e.g. after
// a leg got lighter) against the cap in force (FORGE_HEAVY_RSS_MB, the driver's: no limit is changed here), with a margin. No reading, no peak or a bad number: serial. `--parallel` is the explicit override and wins over every automatic reason.
export const MATRIX_PARALLEL_PEAK_MB = 6626;
export const MATRIX_PEAK_MARGIN_MB = 300;
export const DEFAULT_HEAVY_RSS_MB = 6144;
const positiveNumber = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };      // Number('') and Number(null) are 0 and Number(undefined) is NaN: all refused here
export const matrixParallelPeakMb = (env = process.env) => positiveNumber(env.FORGE_MATRIX_PARALLEL_PEAK_MB) ?? MATRIX_PARALLEL_PEAK_MB;
export const heavyRssCapMb = (env = process.env) => positiveNumber(env.FORGE_HEAVY_RSS_MB) ?? DEFAULT_HEAVY_RSS_MB;
/** The mode of the client legs: { mode: 'serial' | 'parallel', reason, sentence } (the sentence is '' when there is nothing new to say: the compressor and the thrashing machine have their own). */
export function chooseMatrixMode({ ask = 'auto', compressorHeavy: heavy = false, thrashing = false, peakMb, capMb } = {}) {
  if (ask !== 'auto' && ask !== 'serial' && ask !== 'parallel') throw new Error(`ask must be auto, serial or parallel (got ${String(ask)})`);
  const peak = positiveNumber(peakMb), cap = positiveNumber(capMb) ?? DEFAULT_HEAVY_RSS_MB, fits = peak !== null && peak + MATRIX_PEAK_MARGIN_MB <= cap;
  if (ask === 'serial') return { mode: 'serial', reason: 'asked-serial', sentence: '' };
  if (ask === 'parallel') return { mode: 'parallel', reason: 'asked-parallel', sentence: fits ? '' : `--parallel: the legs run at the same time; ${peak === null ? 'no peak is recorded, so the tree' : `the tree peaks at ${gb(peak)} GB (${peak} MB) and`} may pass the guard's cap of ${cap} MB and be stopped (exit 76, not a test failure)` };
  if (heavy) return { mode: 'serial', reason: 'compressor', sentence: '' };
  if (thrashing) return { mode: 'serial', reason: 'thrashing', sentence: '' };
  if (fits) return { mode: 'parallel', reason: 'peak-fits', sentence: `the matrix runs the legs at the same time: the recorded parallel peak (${peak} MB, plus a margin of ${MATRIX_PEAK_MARGIN_MB} MB) fits under the guard's cap of ${cap} MB` };
  return { mode: 'serial', reason: peak === null ? 'no-peak' : 'peak-over-cap', sentence: peak === null ? `the matrix runs --serial: no parallel peak is recorded; --parallel runs the legs at the same time anyway` : `the matrix runs --serial: a parallel run's tree peaks at ${gb(peak)} GB (the recorded peak: ${peak} MB) against the guard's cap of ${cap} MB; --parallel runs the legs at the same time anyway` };
}

/** The line the matrix prints at its start, always. */
export function readingsLine(m) {
  const swap = Number.isFinite(m.swapTotalMb) && Number.isFinite(m.swapUsedMb) ? `swap ${gb(m.swapUsedMb)} of ${gb(m.swapTotalMb)} GB used` : 'swap unknown';
  const free = Number.isFinite(m.availableMb) ? `${gb(m.availableMb)} GB${Number.isFinite(m.freePercent) ? ` (${m.freePercent} % free)` : ''}` : 'unknown';
  return `machine: load average ${Number(m.load1).toFixed(1)} (${m.cores} cores), ${swap}, free memory ${free}`;
}

/** The sentence the matrix prints when it will not run its legs at once. */
export function thrashingSentence(m) {
  return `the machine is thrashing (swap ${gb(m.swapUsedMb)} of ${gb(m.swapTotalMb)} GB, load ${Number(m.load1).toFixed(1)}): running the legs one after the other; close apps or quit Obsidian vaults you are not using`;
}

/** The machine's memory now: { availableMb, freePercent } (macOS: vm_stat + memory_pressure; elsewhere os.freemem and no percentage). */
export function readSystemMemory(env = process.env) {
  // a test hook: FORGE_MEM_READ_FILE names a JSON file { availableMb, freePercent } that stands in for the machine (a fake low-memory reading)
  if (env.FORGE_MEM_READ_FILE) { try { const j = JSON.parse(fs.readFileSync(env.FORGE_MEM_READ_FILE, 'utf8')); return { availableMb: Number(j.availableMb), freePercent: j.freePercent ?? null }; } catch { /* unreadable: the real reading */ } }
  if (process.platform === 'darwin') {
    const vm = parseVmStat(run('vm_stat'));
    if (vm.availableMb > 0) return { availableMb: vm.availableMb, freePercent: parseMemoryPressure(run('memory_pressure', ['-Q'])) };
  }
  return { availableMb: Math.round(os.freemem() / 1048576), freePercent: null };
}
