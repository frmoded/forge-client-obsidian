#!/usr/bin/env node
// 2026-12-18-1200 (driver, "[7] accept recommendation"; 1191 profile d5): a CACHE OF BEFORE-MEASURES, keyed by the base commit and the measure script's hash (and the rest of what the result depends on: see measure-cache-core.mjs).
//   node scripts/dev/measure-cache.mjs [--cache-dir <dir>] [--script <file>] [--base <rev>] [--vault <dir>]... [--refresh] [--no-cache] -- <the measure command>
// In front of the guard, so a hit takes no lock and loads no Chrome:
//   node scripts/dev/drain-run.mjs --retry-min 45 -- node scripts/dev/measure-cache.mjs -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-circle-gadgets.mjs --vault ~/projects/music-theory
// MISS: the command runs (its stdout is passed through and kept); when it exits 0 the output (and its --out folder, up to FORGE_MEASURE_CACHE_MAX_OUT_MB, default 64) is stored under <cache>/<key>/. HIT: the stored output is printed, the --out folder
// comes back, the exit code is 0, and the line "measure-cache: HIT ... saved N s" says so. A failed run is never stored. --refresh measures again and replaces the entry; --no-cache neither reads nor writes. Entries older than
// FORGE_MEASURE_CACHE_KEEP_DAYS (30) are removed when a new one is stored. The cache lives in ~/.forge-mem-evidence/before-cache (FORGE_MEASURE_CACHE_DIR or --cache-dir change it), never /tmp.
// The key holds the base commit (HEAD, or --base), the hash of the script and every relative file it imports, the measure's own arguments (after the script), a hash of the uncommitted changes and untracked files of the working tree, the head and
// uncommitted state of every vault (--vault here, a --vault argument of the measure, or the default ~/projects/music-theory when the script text names it) and the node version. NOT in it: the Chrome version (use --refresh after a Chrome update).
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { cacheKey, hitLine, importClosure, scriptHash, seconds, sha256, short } from './measure-cache-core.mjs';

const say = (t) => process.stderr.write(`${t}\n`);
const argv = process.argv.slice(2), dash = argv.indexOf('--');
const opts = dash >= 0 ? argv.slice(0, dash) : argv, command = dash >= 0 ? argv.slice(dash + 1) : [];
if (command.length === 0) { say('usage: node scripts/dev/measure-cache.mjs [--cache-dir <dir>] [--script <file>] [--base <rev>] [--vault <dir>]... [--refresh] [--no-cache] -- <the measure command>'); process.exit(2); }
const o = { cacheDir: process.env.FORGE_MEASURE_CACHE_DIR || path.join(os.homedir(), '.forge-mem-evidence', 'before-cache'), script: null, base: 'HEAD', vaults: [], refresh: false, noCache: false };
for (let i = 0; i < opts.length; i++) {
  const a = opts[i];
  if (a === '--cache-dir') o.cacheDir = opts[++i]; else if (a === '--script') o.script = opts[++i]; else if (a === '--base') o.base = opts[++i]; else if (a === '--vault') o.vaults.push(opts[++i]);
  else if (a === '--refresh') o.refresh = true; else if (a === '--no-cache') o.noCache = true;
  else { say(`measure-cache: unknown option ${a}`); process.exit(2); }
}
const home = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
const readOrNull = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

function run(cmd, { capture = null } = {}) {   // the measure itself: stdout passed through (and kept when `capture` is an array), stderr and stdin ours
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(cmd[0], cmd.slice(1), { stdio: ['inherit', capture ? 'pipe' : 'inherit', 'inherit'] });
    if (capture) child.stdout.on('data', (c) => { capture.push(c); process.stdout.write(c); });
    for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
    child.on('error', (e) => { say(`measure-cache: cannot start ${cmd[0]}: ${e.message}`); resolve({ code: 127, ms: Date.now() - t0 }); });
    child.on('exit', (code, sig) => resolve({ code: code ?? (sig ? 128 : 1), ms: Date.now() - t0 }));
  });
}
const uncached = async (why) => { say(`measure-cache: ${why}: running the measure uncached`); process.exit((await run(command)).code); };

if (o.noCache) { say('measure-cache: off (--no-cache): measuring, nothing read, nothing stored'); process.exit((await run(command)).code); }

let base;
try { base = git(process.cwd(), 'rev-parse', '--verify', `${o.base}^{commit}`).trim(); } catch { await uncached('not a git repository (or no such commit), so there is no base commit to key on'); }
const scriptFile = path.resolve(home(o.script ?? command.find((w) => /\.(mjs|cjs|js|ts)$/.test(w)) ?? ''));
const scriptAt = command.findIndex((w) => path.resolve(home(w)) === scriptFile);
if (!fs.existsSync(scriptFile) || !fs.statSync(scriptFile).isFile()) await uncached('no measure script found in the command (name it with --script)');
const args = scriptAt >= 0 ? command.slice(scriptAt + 1) : command.slice(1);
const closure = importClosure(scriptFile, readOrNull);
const script = scriptHash(closure, readOrNull);

const dirtyOf = (dir) => {
  try { return sha256(`${git(dir, 'status', '--porcelain=v1', '-uall')}\n${sha256(git(dir, 'diff', 'HEAD'))}`); } catch { return 'unreadable'; }
};
const treeHash = (dir) => {   // a vault that is not a git repository: its files, names and contents
  const parts = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== '.git' && e.name !== 'node_modules') walk(f); } else if (e.isFile() && parts.length < 20000) parts.push(`${path.relative(dir, f)}:${sha256(fs.readFileSync(f))}`); } };
  walk(dir); return sha256(parts.join('\n'));
};
const vaultDirs = new Set(o.vaults.map((v) => path.resolve(home(v))));
for (let i = 0; i < args.length - 1; i++) if (args[i] === '--vault') vaultDirs.add(path.resolve(home(args[i + 1])));
if (vaultDirs.size === 0 && closure.some((f) => /projects\/music-theory/.test(readOrNull(f) ?? ''))) {
  const d = path.join(os.homedir(), 'projects', 'music-theory'); if (fs.existsSync(d)) vaultDirs.add(d);
}
const vaults = [...vaultDirs].map((dir) => {
  if (!fs.existsSync(dir)) return { dir, head: 'missing', dirty: '' };
  try { return { dir, head: git(dir, 'rev-parse', 'HEAD').trim(), dirty: dirtyOf(dir) }; } catch { return { dir, head: 'not-a-repo', dirty: treeHash(dir) }; }
});
const key = cacheKey({ base, script, args, dirty: dirtyOf(process.cwd()), vaults, node: process.version });
const entryDir = path.join(o.cacheDir, key);
const outIdx = args.indexOf('--out');
const outDir = outIdx >= 0 && args[outIdx + 1] ? path.resolve(home(args[outIdx + 1])) : null;
const maxOutBytes = Number(process.env.FORGE_MEASURE_CACHE_MAX_OUT_MB ?? 64) * 1024 * 1024;

if (!o.refresh) {
  const entry = (() => { try { return JSON.parse(fs.readFileSync(path.join(entryDir, 'entry.json'), 'utf8')); } catch { return null; } })();
  if (entry && entry.key === key && fs.existsSync(path.join(entryDir, 'stdout.txt')) && (outDir === null || entry.outStored === true)) {
    say(hitLine({ key, base, script, measuredAt: entry.measuredAt, tookMs: entry.tookMs }));
    if (outDir !== null) fs.cpSync(path.join(entryDir, 'out'), outDir, { recursive: true, force: true });
    process.stdout.write(fs.readFileSync(path.join(entryDir, 'stdout.txt')));
    process.exit(0);
  }
}
say(`measure-cache: MISS ${short(key, 12)} (base ${short(base)}, script ${short(script)}${o.refresh ? '; --refresh: re-measuring and replacing the stored entry' : ''}): measuring`);
const chunks = [];
const { code, ms } = await run(command, { capture: chunks });
if (code !== 0) { say(`measure-cache: not stored (the measure exited ${code})`); process.exit(code); }
const folderBytes = (d) => { let n = 0; const walk = (p) => { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const f = path.join(p, e.name); if (e.isDirectory()) walk(f); else if (e.isFile()) n += fs.statSync(f).size; } }; if (fs.existsSync(d)) walk(d); return n; };
if (outDir !== null && folderBytes(outDir) > maxOutBytes) { say(`measure-cache: not stored (the --out folder ${outDir} is larger than ${process.env.FORGE_MEASURE_CACHE_MAX_OUT_MB ?? 64} MB, so a hit could not give it back)`); process.exit(0); }
try {
  const tmp = `${entryDir}.tmp-${process.pid}`;
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  fs.writeFileSync(path.join(tmp, 'stdout.txt'), Buffer.concat(chunks));
  if (outDir !== null && fs.existsSync(outDir)) fs.cpSync(outDir, path.join(tmp, 'out'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'entry.json'), JSON.stringify({ key, base, script, args, vaults, node: process.version, command, measuredAt: new Date().toISOString(), tookMs: ms, outStored: outDir !== null && fs.existsSync(outDir) }, null, 1));
  fs.rmSync(entryDir, { recursive: true, force: true }); fs.renameSync(tmp, entryDir);
  const keepMs = Number(process.env.FORGE_MEASURE_CACHE_KEEP_DAYS ?? 30) * 86400000;
  for (const e of fs.readdirSync(o.cacheDir)) { const f = path.join(o.cacheDir, e); try { if (f !== entryDir && Date.now() - fs.statSync(f).mtimeMs > keepMs) fs.rmSync(f, { recursive: true, force: true }); } catch { /* gone already */ } }
  say(`measure-cache: stored ${short(key, 12)} (the measure took ${seconds(ms)} s; a later run with the same key replays it)`);
} catch (e) { say(`measure-cache: not stored (${e.message})`); }
process.exit(0);
