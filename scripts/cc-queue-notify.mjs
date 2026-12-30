#!/usr/bin/env node
// 2026-12-30-1329-1 (the driver, 2026-12-30: CC sat idle for 12 hours with four prompts; "this wait wasted time") - one short look, once a minute (launchd: scripts/install-cc-queue-notify.sh): is there a queue and nobody working on it?
//   ONE notice when a prompt is older than 15 minutes, CC gave no sign of life for 15 minutes, nothing waits for memory (mem-notify.mjs tells that) and no heavy job runs; a reminder every 30 minutes; ONE "working again".
//   A sign of life: the heartbeat (forge-moda-bootstrap/scripts/cc-heartbeat.sh writes $TMPDIR/forge-cc-heartbeat.json), or a write to the session's transcript that the heartbeat names (its time is read, never its words).
//   The Mac's own sleep is nobody's idleness: after a gap between two looks the 15 minutes start again, so CC's own 10-minute check has its turn first.
//   node scripts/cc-queue-notify.mjs            the look        node scripts/cc-queue-notify.mjs --demo     send ONE demo notification
//   FORGE_CC_PROMPTS, FORGE_CC_HEARTBEAT_FILE, FORGE_NOTIFY_CMD    other places (the tests)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { status as heavyLock } from './dev/heavy-lock.mjs';
import { runAsEntry } from './dev/is-main.mjs';
import { notify } from './mem-notify.mjs';
import { readWaits } from './mem-wait-state.mjs';

const MIN = 60_000, LATE = 15 * MIN, AGAIN = 30 * MIN, GAP = 3 * MIN, TITLE = 'Forge: CC is not working';
const age = (ms) => { const m = Math.max(0, Math.floor(ms / MIN)); return m < 120 ? `${m} minutes` : `${Math.floor(m / 60)} hours`; };

/**
 * What to say now, and what to remember (pure). `oldest`: when the oldest prompt was written, null: none. `life`: the last sign of life, null: none. `busy`: something waits for memory or a heavy job runs.
 * `state`: { looked, since: awake since, told: the last notice or null, from: when the standstill began }, null before the first look.
 */
export function decide({ prompts, oldest, life, busy, state, now }) {
  const since = state && now - state.looked <= GAP ? state.since : now, next = { looked: now, since, told: state?.told ?? null, from: state?.from ?? null };
  const alive = life !== null && now - life <= LATE, stuck = prompts > 0 && now - oldest > LATE && !alive && !busy;
  if (stuck) {
    if (now - since < LATE || (next.told !== null && now - next.told < AGAIN)) return { notices: [], state: next };
    next.from ??= life ?? oldest; next.told = now;
    return { state: next, notices: [{ title: TITLE, text: `CC has a queue but is not working. Paste into its terminal: Read prompts/ and continue the queue. (${prompts} ${prompts === 1 ? 'prompt' : 'prompts'}, the oldest ${age(now - oldest)} old; ${life === null ? 'no sign of life' : `last sign of life ${age(now - life)} ago`})` }] };
  }
  const notices = next.told !== null && (alive || busy) ? [{ title: 'Forge', text: `CC is working again, after ${age(now - next.from)}.` }] : [];
  return { notices, state: { ...next, told: null, from: null } };
}

export const heartbeatFile = (env = process.env) => env.FORGE_CC_HEARTBEAT_FILE || path.join(env.TMPDIR || os.tmpdir(), 'forge-cc-heartbeat.json');
const written = (file) => { try { return fs.statSync(file).mtimeMs; } catch { return null; } };
export function lastLife(env = process.env) {
  let beat = null; try { beat = JSON.parse(fs.readFileSync(heartbeatFile(env), 'utf8')); } catch { return null; }
  const signs = [beat?.at, typeof beat?.transcript === 'string' ? written(beat.transcript) : null].filter((n) => typeof n === 'number' && Number.isFinite(n)); return signs.length ? Math.max(...signs) : null;
}
export function queue(env = process.env) {
  const dir = env.FORGE_CC_PROMPTS || path.join(os.homedir(), 'projects/forge-moda-bootstrap/prompts'); let names = []; try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.md')); } catch { /* no folder: no queue */ }
  const times = names.map((f) => written(path.join(dir, f))).filter((t) => t !== null); return { prompts: times.length, oldest: times.length ? Math.min(...times) : null };
}

export function watchOnce({ env = process.env, now = Date.now, heavy = () => heavyLock(env)?.state === 'held' } = {}) {
  const memory = `${heartbeatFile(env)}.told`; let state = null; try { state = JSON.parse(fs.readFileSync(memory, 'utf8')); } catch { /* the first look */ }
  const out = decide({ ...queue(env), life: lastLife(env), busy: readWaits(env).live.length > 0 || heavy(), state, now: now() });
  fs.writeFileSync(`${memory}.tmp`, JSON.stringify(out.state)); fs.renameSync(`${memory}.tmp`, memory);          // before the notice: a notice that fails is not repeated every minute
  for (const n of out.notices) notify(n, env); return out.notices;
}

export function main(argv, env = process.env) {
  if (argv.length === 0) { watchOnce({ env }); return 0; }
  if (argv.length === 1 && argv[0] === '--demo') { const ok = notify({ title: TITLE, text: 'This is a demo. When CC stands still with a queue, this says so and what to paste into its terminal.' }, env); console.log(ok ? 'demo sent' : 'the notification could not be sent'); return ok ? 0 : 1; }
  console.error('usage: cc-queue-notify.mjs [--demo]'); return 2;
}
runAsEntry(import.meta.url, 'cc-queue-notify.mjs', async () => { process.exitCode = main(process.argv.slice(2)); });
