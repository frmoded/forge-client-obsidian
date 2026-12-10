// 2026-12-10-1138: the env of a child that a heavy or matrix test starts. It is the shell's env WITHOUT the shell's FORGE_HEAVY_* limits and
// knobs (a raised FORGE_HEAVY_COMPRESSED_MB, a fake machine, a report dir, FORGE_HEAVY_GUARD=off, ...: the 1133 / 1135 / 1136 findings),
// then `extra` on top (a test sets its own FORGE_HEAVY_* there).
// The three lock-nesting markers stay by default: a stub matrix started inside a guarded run sees FORGE_HEAVY_LOCK_HELD and does not wait
// for the lock its own parent holds (scripts/drain-matrix.sh, the line `if [ -z "${FORGE_HEAVY_LOCK_HELD:-}" ] ...`), and a nested guard
// sees FORGE_HEAVY_GUARDED. A test of the guard or the lock itself passes `keep: []` to drop them too.
export const NESTING_VARS = Object.freeze(['FORGE_HEAVY_LOCK', 'FORGE_HEAVY_LOCK_HELD', 'FORGE_HEAVY_GUARDED']);

/**
 * @param {Record<string, string | undefined>} [extra] set after the cleaning (wins; undefined leaves a key unset for spawn)
 * @param {{ base?: Record<string, string | undefined>, keep?: readonly string[], drop?: readonly string[] }} [opts]
 *   base: the env to copy (default process.env, never changed); keep: FORGE_HEAVY_* names to keep (default NESTING_VARS);
 *   drop: other names to remove (e.g. NODE_TEST_CONTEXT)
 */
export function cleanEnv(extra = {}, { base = process.env, keep = NESTING_VARS, drop = [] } = {}) {
  const env = { ...base };
  for (const k of Object.keys(env)) if ((k.startsWith('FORGE_HEAVY_') && !keep.includes(k)) || drop.includes(k)) delete env[k];
  return Object.assign(env, extra);
}
