// 2026-12-29-1322-1 - WHO IS WAITING FOR MEMORY NOW, in one file, for scripts/mem-notify.mjs (the watcher that tells the driver). It only writes down: no limit, exit code or message of the guard depends on it, and nothing here ever throws.
//   $TMPDIR/forge-mem-wait.json            { waits: [{ what, pid, lstart, since, seen, compressorMb, limitMb, kind }] }: an entry while a process waits, taken out when its wait ends. An entry whose process is gone (or whose pid is another process now: heavy-lock.mjs) is no wait.
//   $TMPDIR/forge-mem-wait.json.event-*    one small file for each refusal (exit 75) and each stop (exit 76): the watcher tells it once and removes it.
//   FORGE_MEM_WAIT_FILE                    another path; `off` writes nothing. Inside a test run, or with stand-in memory (FORGE_HEAVY_FAKE_MEM), nothing is written unless this names a file.
//                                          2026-12-30-1334-1: a test that hands the guard an environment of its own (`env: {}`) is still inside a test run: the process says so, not only the environment it was given.
//   FORGE_MEM_WAIT_OWNER                   set by drain-run.mjs for what it starts when it retries: a refusal there is a part of ITS wait, not the end of one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isAlive, startOf } from './dev/heavy-lock.mjs';
import { whoIsThis } from './mem-wait-who.mjs';

export function waitFile(env = process.env) {
  if (env.FORGE_MEM_WAIT_FILE) return env.FORGE_MEM_WAIT_FILE === 'off' ? null : env.FORGE_MEM_WAIT_FILE;
  return env.NODE_TEST_CONTEXT || env.FORGE_HEAVY_FAKE_MEM || (process.env.NODE_TEST_CONTEXT && !env.TMPDIR) ? null : path.join(env.TMPDIR || os.tmpdir(), 'forge-mem-wait.json');
}
const quietly = (f, otherwise) => { try { return f(); } catch { return otherwise; } };
const put = (file, data) => { const tmp = `${file}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, file); };
const waitsIn = (file) => { const w = quietly(() => JSON.parse(fs.readFileSync(file, 'utf8')).waits, []); return Array.isArray(w) ? w.filter((x) => x && typeof x.pid === 'number' && typeof x.since === 'number') : []; };
const save = (file, waits) => (waits.length ? put(file, { waits }) : fs.rmSync(file, { force: true }));

let next = 0;
/** A wait starts: { refresh(compressorMb), end() }. Two processes may write at the same moment and one entry be lost: the next refresh (every look at the memory) puts it back. */
export function beginWait({ what, kind, compressorMb = null, limitMb = null, env = process.env, now = Date.now, by }) {
  const file = waitFile(env), id = `${process.pid}-${next++}`, me = { id, what, pid: process.pid, lstart: file ? quietly(() => startOf(process.pid), '') : '', since: now(), seen: now(), compressorMb, limitMb, kind, ...(file ? by ?? whoIsThis(env) : {}) }; let over = false;
  const write = () => { if (file && !over) quietly(() => save(file, [...waitsIn(file).filter((x) => x.id !== id), me])); }; write();
  return { refresh(mb) { if (mb !== undefined) me.compressorMb = mb; me.seen = now(); write(); }, end() { if (over) return; over = true; if (file) quietly(() => { const all = waitsIn(file), rest = all.filter((x) => x.id !== id); if (rest.length < all.length) save(file, rest); }); } };
}
/** Something was not started (`refused`) or was ended (`stopped`) because of memory. */
export function noteEvent({ type, what, compressorMb = null, limitMb = null, waitedMin = null, env = process.env, now = Date.now, by }) {
  const file = waitFile(env); if (!file || (type === 'refused' && env.FORGE_MEM_WAIT_OWNER)) return;
  quietly(() => put(`${file}.event-${now()}-${process.pid}-${next++}`, { type, what, compressorMb, limitMb, waitedMin, at: now(), ...(type === 'stopped' && env.FORGE_MEM_WAIT_OWNER ? { again: true } : {}), ...(by ?? whoIsThis(env)) }));
}
/** The figures of a machine and its limit as a wait or an event has them. */
export const figures = (mem, limitMb) => ({ compressorMb: mem?.compressedMb ?? null, limitMb: limitMb ?? null });

/** { live, stale }: the waits of processes that are there, and the ones of processes that are gone (taken out of the file by `clean`). */
export function readWaits(env = process.env, { clean = false, alive = isAlive, started = startOf } = {}) {
  const file = waitFile(env); if (!file) return { live: [], stale: [] };
  const all = waitsIn(file), live = all.filter((w) => alive(w.pid) && (!w.lstart || started(w.pid) === w.lstart)), stale = all.filter((w) => !live.includes(w));
  if (clean && stale.length) quietly(() => { const gone = new Set(stale.map((w) => JSON.stringify([w.id, w.pid, w.since]))); save(file, waitsIn(file).filter((w) => !gone.has(JSON.stringify([w.id, w.pid, w.since])))); });
  return { live, stale };
}
export function eventFiles(env = process.env) { const file = waitFile(env); if (!file) return []; return quietly(() => fs.readdirSync(path.dirname(file)).filter((f) => f.startsWith(`${path.basename(file)}.event-`) && !f.endsWith('.tmp')).sort().map((f) => path.join(path.dirname(file), f)), []); }
/** The events not told yet; they are removed. */
export const takeEvents = (env = process.env) => eventFiles(env).map((f) => { const e = quietly(() => JSON.parse(fs.readFileSync(f, 'utf8')), null); quietly(() => fs.rmSync(f, { force: true })); return e; }).filter((e) => e && e.type);
