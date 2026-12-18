// 2026-12-18-1201 (driver, "[8] accept recommendation"): the PURE half of "the real-Chrome launcher refuses a bare run". A measure started without scripts/dev/drain-run.mjs has no cap and no silent retry (the 58-minute hang of 1183 ran so).
// The mark is an environment flag the wrapper sets for its child (FORGE_DRAIN_RUN=1); a path check would be fooled by any script that happens to sit in the right place. Only the exact value "1" counts, for both flags.
import path from 'node:path';

/** 'wrapped' (the wrapper started us), 'test' (inside a test run: the heavy lock and the memory guard treat it the same way), 'warn' (FORGE_BARE_RUN=1: the driver's own debugging), else 'refuse'. */
export function bareRunVerdict(env = process.env) {
  if (env.FORGE_DRAIN_RUN === '1') return 'wrapped';
  if (env.NODE_TEST_CONTEXT) return 'test';
  if (env.FORGE_BARE_RUN === '1') return 'warn';
  return 'refuse';
}

const shown = (script) => { const rel = path.relative(process.cwd(), path.resolve(script)); return rel.startsWith('..') ? path.resolve(script) : rel; };

/** The refusal: why, the exact command line for THIS script and its arguments, and the one override. */
export function refusalText(script, args = []) {
  return [
    `cdp: refused: this real-Chrome run was not started through the drain wrapper, so it has no cap and no silent retry (a run that hung for 58 minutes in drain 1183 was started so).`,
    `Run it as:`,
    `  node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node ${[shown(script), ...args].join(' ')}`,
    `For your own debugging only, FORGE_BARE_RUN=1 starts it bare (with a warning).`,
  ].join('\n');
}

/** The warning FORGE_BARE_RUN=1 prints. */
export const warningText = (script) => `cdp: warning: ${shown(script)} runs bare (FORGE_BARE_RUN=1): no cap and no silent retry; a hang holds the heavy lock until you stop it.`;
