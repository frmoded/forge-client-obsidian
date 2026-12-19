#!/usr/bin/env node
// 2026-12-19-1202 - which tests and measures does a change need? (the rules are in scripts/gate-select-core.mjs)
//   node scripts/gate-select.mjs                      the change in hand: the working tree against origin/main (committed, staged, unstaged and new files)
//   node scripts/gate-select.mjs origin/main..HEAD    a git range
//   node scripts/gate-select.mjs --files a.ts b.mjs   an explicit list (repo-relative paths)
//   options: --root <dir> (default: the repo this script is in), --why (print the chain that selected each file), --json, --shared <n> (the shared-module limit)
// Prints the test files to run (`node --test <them>`), the real-Chrome measures (through scripts/dev/drain-run.mjs), and whether the full suite + matrix are required. Exit 0 always (it advises); 2 on bad usage.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSelection, selectGate, SHARED_TESTS } from './gate-select-core.mjs';
import { isMain } from './dev/is-main.mjs';

const git = (root, args) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const lines = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);

/** The tracked and the new (untracked, not ignored) paths of the repo. */
export function listFiles(root) {
  const a = git(root, ['ls-files']), b = git(root, ['ls-files', '--others', '--exclude-standard']);
  if (a.status !== 0) throw new Error(`not a git repository: ${root}`);
  return [...new Set([...lines(a.stdout), ...lines(b.stdout)])].filter((f) => fs.existsSync(path.join(root, f)));
}

/** The changed paths: a range, or (no range) the working tree against origin/main plus new files. */
export function changedPaths(root, { range = null, files = null } = {}) {
  if (files) return files.map((f) => f.replace(/^\.\//, ''));
  if (range) { const r = git(root, ['diff', '--name-only', range]); if (r.status !== 0) throw new Error(`git diff ${range}: ${r.stderr.trim()}`); return lines(r.stdout); }
  const base = git(root, ['rev-parse', '--verify', '-q', 'origin/main']).status === 0 ? 'origin/main' : 'HEAD';
  return [...new Set([...lines(git(root, ['diff', '--name-only', base]).stdout), ...lines(git(root, ['ls-files', '--others', '--exclude-standard']).stdout)])];
}

/** The selection for a repo checkout (reads the texts of code files from disk). */
export function selectForRepo(root, opts = {}) {
  const changed = changedPaths(root, opts), files = [...new Set([...listFiles(root), ...changed])], cache = new Map();   // 2026-12-19-1215: a DELETED changed path stays in the list (the walk starts from it); listFiles drops what is gone from the disk
  const readText = (p) => { if (cache.has(p)) return cache.get(p); let t = null; try { if (/\.(?:ts|tsx|mjs|cjs|js|sh|json)$/.test(p) && !p.startsWith('assets/')) t = fs.readFileSync(path.join(root, p), 'utf8'); } catch { /* deleted or unreadable */ } cache.set(p, t); return t; };
  return { changed, sel: selectGate({ changed, files, readText, sharedTests: opts.sharedTests ?? SHARED_TESTS }) };
}

/**
 * The sources of ONE past commit, for replaying the selector on it (scripts/dev/gate-select-validate.mjs, the 1215 test of 1209): { changed (renames count both paths), files (the commit's tree and its parent's), readText (the commit's text),
 * readOldText (the parent's text), cleanup() }. The trees are extracted with git archive into a temporary folder; call cleanup() when done.
 */
export function commitSources(root, rev) {
  const lines2 = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);
  const must = (args) => { const r = git(root, args); if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.trim()}`); return r.stdout; };
  const status = lines2(must(['diff-tree', '-r', '--no-commit-id', '--name-status', '-M', rev])).map((l) => l.split('\t'));
  const changed = status.flatMap(([st, a, b]) => (st.startsWith('R') ? [b, a] : [a]));
  const files = [...new Set([...lines2(must(['ls-tree', '-r', '--name-only', rev])), ...lines2(must(['ls-tree', '-r', '--name-only', `${rev}~1`]))])];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-select-commit-')), dirs = {};
  for (const [label, r] of [['new', rev], ['old', `${rev}~1`]]) {
    dirs[label] = path.join(tmp, label); fs.mkdirSync(dirs[label]);
    const a = spawnSync('bash', ['-c', `git -C ${JSON.stringify(root)} archive ${JSON.stringify(r)} -- src scripts package.json | tar -x -C ${JSON.stringify(dirs[label])}`], { encoding: 'utf8' });
    if (a.status !== 0) throw new Error(`archive ${r}: ${a.stderr}`);
  }
  const read = (d) => (p) => { try { return fs.readFileSync(path.join(d, p), 'utf8'); } catch { return null; } };
  const newText = read(dirs.new), oldText = read(dirs.old);
  const changedSet = new Set(changed);
  return { changed, files, readText: (p) => newText(p) ?? oldText(p), readOldText: (p) => (changedSet.has(p) ? oldText(p) : null), cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}

function main(argv) {
  let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), range = null, files = null, why = false, json = false, shared = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') root = path.resolve(argv[++i] ?? ''); else if (a === '--why') why = true; else if (a === '--json') json = true;
    else if (a === '--shared') shared = Number(argv[++i]); else if (a === '--files') { files = []; while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) files.push(argv[++i]); }
    else if (a.startsWith('--')) { console.error(`gate-select: unknown option ${a}`); return 2; } else if (range === null && !files) range = a; else { console.error(`gate-select: unexpected argument ${a}`); return 2; }
  }
  if (shared !== null && !(shared >= 1)) { console.error('gate-select: --shared needs a number of 1 or more'); return 2; }
  if (!fs.existsSync(root)) { console.error(`gate-select: no such directory: ${root}`); return 2; }
  let r;
  try { r = selectForRepo(root, { range, files, sharedTests: shared ?? SHARED_TESTS }); } catch (e) { console.error(`gate-select: ${e.message}`); return 2; }
  if (json) console.log(JSON.stringify({ changed: r.changed, tests: r.sel.tests, nearest: r.sel.nearest, measures: r.sel.measures, full: r.sel.full, derived: r.sel.derived }, null, 1));
  else for (const l of formatSelection(r.sel, { changedCount: r.changed.length, why })) console.log(l);
  return 0;
}

if (isMain(import.meta.url)) process.exit(main(process.argv.slice(2)));
