// 2026-12-13-1147 C - "is this module the script Node was started with?", the way a command-line script decides to run its main().
// The old test, `import.meta.url === pathToFileURL(process.argv[1]).href`, compares the REAL path of the module (Node resolves symlinks for ES modules) with the path AS TYPED: started through a symlink (the matrix of 1146 was, from
// ~/.forge-mem-evidence/1132-pin/projects/forge-client-obsidian -> the live checkout) it is false, main() never runs and the script exits 0 having done nothing and printed nothing. isMain compares real paths.
// runAsEntry is for the scripts the memory guard starts for a caller (heavy-guard.sh -> heavy-lock.mjs -> heavy-guard.mjs -> the command): heavy-guard.sh puts the names it is about to start in FORGE_HEAVY_ENTRY (a comma
// list); a script that finds its own name there but does not recognise itself as the main script refuses with ONE line and exit 127 ("the command could not be started"), so a wrapped command that never ran can never look like a success.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const real = (p) => fs.realpathSync(p);
/** True when `importMetaUrl` (a module's import.meta.url) is the file Node was started with (`argv1`, as typed: relative, or through a symlink). */
export function isMain(importMetaUrl, argv1 = process.argv[1]) {
  if (!argv1) return false;
  try { return real(argv1) === real(fileURLToPath(importMetaUrl)); } catch { return false; }
}

export const ENTRY_VAR = 'FORGE_HEAVY_ENTRY';
export const EXIT_NOT_STARTED = 127;
/**
 * Start `main` when this module is the main script, and take this script's name off FORGE_HEAVY_ENTRY first (the commands it starts must not see it: a test run under the guard imports these scripts as modules).
 * When the module is NOT the main script but the guard marked it as an entry point, say so and exit 127. When it is just imported, do nothing.
 */
export function runAsEntry(importMetaUrl, name, main, env = process.env, argv1 = process.argv[1]) {
  const marked = (env[ENTRY_VAR] ?? '').split(',').filter(Boolean);
  if (isMain(importMetaUrl, argv1)) {
    if (marked.includes(name)) { const rest = marked.filter((n) => n !== name); if (rest.length) env[ENTRY_VAR] = rest.join(','); else delete env[ENTRY_VAR]; }
    return main();
  }
  if (marked.includes(name)) {
    console.error(`${name}: refused: the memory guard started it as an entry point but it did not recognise itself as the main script (argv[1] = ${argv1 ?? 'none'}), so the wrapped command was NOT run`);
    process.exit(EXIT_NOT_STARTED);
  }
  return undefined;
}
