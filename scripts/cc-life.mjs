// 2026-12-30-1334-1 - a long job is a sign of life. CC writes its heartbeat between its turns only (forge-moda-bootstrap/scripts/cc-heartbeat.sh); a matrix or a suite takes longer than that. While drain-run.mjs runs a job that CC started, it renews the heartbeat's time, and the `time:` line of the status file the heartbeat names.
// Only CC's own jobs: the heartbeat names the session's process, and that process must be above this one. Everything else in both files stays as CC wrote it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startOf } from './dev/heavy-lock.mjs';

export const heartbeatFile = (env = process.env) => env.FORGE_CC_HEARTBEAT_FILE || path.join(env.TMPDIR || os.tmpdir(), 'forge-cc-heartbeat.json');
const put = (file, text) => { const tmp = `${file}.${process.pid}.tmp`; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); }, two = (n) => String(n).padStart(2, '0');
/** `above()`: the pids above this process. true: renewed. Never throws. */
export function renewBeat({ env = process.env, now = Date.now, job, above }) {
  try {
    const file = heartbeatFile(env), beat = JSON.parse(fs.readFileSync(file, 'utf8')), s = beat.session; if (!s?.pid || !above().includes(s.pid) || startOf(s.pid) !== s.lstart) return false;
    const t = now(), d = new Date(t); put(file, JSON.stringify({ ...beat, at: t, time: d.toISOString().replace(/\.\d+Z$/, 'Z'), job }));
    if (beat.status) { try { const text = fs.readFileSync(beat.status, 'utf8'); put(beat.status, text.replace(/^time: .*$/m, `time: ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`)); } catch { /* no status file */ } }
    return true;
  } catch { return false; }
}
