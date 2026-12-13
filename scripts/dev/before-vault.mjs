// 2026-12-13-1147 A.3: `--before` of the progression measures (1137, 1142): a DIRECTORY (as before) or a COMMIT of the vault under test (the commit before the drain). A commit's gadget folder is exported with `git archive` to
// ~/.forge-mem-evidence/before-vaults/before-<sha>/ (once; the live vault is never touched) and that directory is what the measure mounts. Test: src/measure-before-commit-1147.test.ts.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const GADGET_FOLDER = 'chord_progressions/resources/html';
const git = (vault, ...args) => execFileSync('git', ['-C', vault, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/** The directory the measure should mount as "before": `value` itself when it is a directory, else the export of that commit of `vault`. Throws a message that names the value. */
export function resolveBefore(value, { vault = path.join(os.homedir(), 'projects/music-theory'), outRoot = path.join(os.homedir(), '.forge-mem-evidence/before-vaults') } = {}) {
  if (!value) throw new Error('--before is required: a directory that holds the gadgets as they were, or a commit of the vault (the commit before the drain under test)');
  const asDir = value.replace(/^~(?=$|\/)/, os.homedir());
  try { if (fs.statSync(asDir).isDirectory()) return asDir; } catch { /* not a directory: a commit, perhaps */ }
  let sha;
  try { sha = git(vault, 'rev-parse', '--verify', '--quiet', `${value}^{commit}`); } catch { sha = ''; }
  if (!sha) throw new Error(`--before "${value}" is neither a directory nor a commit of ${vault}`);
  const dir = path.join(outRoot, `before-${sha.slice(0, 10)}`);
  if (!fs.existsSync(path.join(dir, GADGET_FOLDER))) {
    fs.mkdirSync(dir, { recursive: true });
    let tar; try { tar = execFileSync('git', ['-C', vault, 'archive', sha, '--', GADGET_FOLDER], { maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }); } catch { throw new Error(`--before "${value}" (${sha.slice(0, 10)}) holds no ${GADGET_FOLDER}`); }
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
  }
  if (!fs.existsSync(path.join(dir, GADGET_FOLDER)) || fs.readdirSync(path.join(dir, GADGET_FOLDER)).length === 0) throw new Error(`--before "${value}" (${sha.slice(0, 10)}) holds no ${GADGET_FOLDER}`);
  return dir;
}
