// 2026-12-30-1334-1 - WHO waits, for the notices (mem-notify.mjs): the command's first words and who started it, read from the process tree. Several sessions work on this Mac (CC, CCQA, the wizard, the driver's own terminal); a notice without a name looks as if all of them stood still.
import fs from 'node:fs';
import path from 'node:path';
import { heartbeatFile } from './cc-life.mjs';
import { readProcesses } from './heavy-mem-read.mjs';

const WRAPPER = /(^|\/)(drain-run\.mjs|heavy-guard\.(mjs|sh)|heavy-lock\.mjs)$/;
/** `argv` of a wrapper (`node drain-run.mjs ... -- bash heavy-guard.sh ... -- <the command>`): the command's first three words, paths without their folders when they are absolute. null: no command in it. */
export function commandOf(argv) {
  let words = argv; for (;;) { const cut = words.indexOf('--'); if (cut < 0 || !words.slice(0, 2).some((w) => WRAPPER.test(w))) break; words = words.slice(cut + 1); }
  return words === argv || !words.length ? null : words.slice(0, 3).map((w) => (path.isAbsolute(w) ? path.basename(w) : w)).join(' ');
}
/** The pids above `pid`, itself first. */
export function chainOf(pid, rows) { const at = new Map(rows.map((r) => [r.pid, r])), out = []; for (let r = at.get(pid); r && !out.includes(r); r = at.get(r.ppid)) out.push(r); return out; }
/** `ccPid`: the process of CC's session (the heartbeat's), null: not known. null when the tree says nothing. */
export function starterOf(pid, rows, ccPid) {
  const chain = chainOf(pid, rows), claude = chain.find((r) => /\/claude\.app\/Contents\/MacOS\/claude( |$)|(^|\/)claude( |$)/.test(r.command)); if (!chain.length) return null;
  if (claude) return ccPid === null ? 'a Claude session' : claude.pid === ccPid ? 'CC' : 'another Claude session (not CC)';
  const app = chain.map((r) => /\/([^/]+)\.app\/Contents\/MacOS\//.exec(r.command)?.[1]).filter(Boolean).at(-1); return app ?? (chain.at(-1).pid === 1 || chain.at(-1).ppid === 1 ? 'a background job of the Mac' : null);
}
/** Both, for this process; never throws. */
export function whoIsThis(env = process.env) {
  try { let cc = null; try { cc = JSON.parse(fs.readFileSync(heartbeatFile(env), 'utf8')).session?.pid ?? null; } catch { /* no heartbeat */ } return { who: starterOf(process.pid, readProcesses(), cc), command: commandOf(process.argv) }; } catch { return { who: null, command: null }; }
}
