#!/usr/bin/env node
// 2026-12-29-1322-1 (the driver, 2026-12-29: "I want to be notified when mem is blocking development") - one short look, once a minute (launchd: scripts/install-mem-notify.sh): is a heavy job waiting for memory, was one refused or stopped? If so, a macOS notification.
//   nothing waits, or a wait younger than 5 minutes: silent. At 5 minutes ONE notice; when the wait is over ONE "memory is free again" (only when a notice was given). A refusal or a stop: at once, once.
//   1359 (the driver, 2027-01-01: "this is getting annoying"): a reminder at most every 3 hours while the SAME wait goes on, and none between 22:30 and 08:00 local time; a new wait has a clock of its own; the notice names the top two programs and says what to do.
//   node scripts/mem-notify.mjs            the look        node scripts/mem-notify.mjs --demo     send ONE demo notification
//   FORGE_NOTIFY_CMD <title> <text>        run this instead of osascript (the tests)
// It reads: the waits (mem-wait-state.mjs), the machine and the process table (heavy-mem-read.mjs), and its own small memory beside the state file. It takes no lock, asks no guard and changes no limit: it has to work when the memory is over them.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runAsEntry } from './dev/is-main.mjs';
import { alsoRunning, limitsFromEnv, matrixStartFromEnv } from './heavy-mem-core.mjs';
import { readMachine, readProcessesForNaming } from './heavy-mem-read.mjs';
import { readWaits, takeEvents, waitFile } from './mem-wait-state.mjs';

const MIN = 60_000, FIRST = 5 * MIN, AGAIN = 180 * MIN, QUIET = { from: 22 * 60 + 30, to: 8 * 60 }, TITLE = 'Forge: memory is blocking development', gb = (mb) => `${Number((mb / 1024).toFixed(1))} GB`, num = (n) => typeof n === 'number' && Number.isFinite(n), minutes = (ms) => { const n = Math.max(0, Math.round(ms / MIN)); return `${n} minute${n === 1 ? '' : 's'}`; };
/** The limits as the guard has them: read from the guard's own functions, never copied. */
export const limitsOfWatcher = (env = process.env) => ({ startMb: limitsFromEnv(env).compressedRefuseMb, stopMb: limitsFromEnv(env).compressedKillMb, matrixMb: matrixStartFromEnv(env).compressedMb });
/** The three programs that hold the most memory, all processes of an application together. Apple's name for a virtual machine says nothing to a person; on this Mac it is the Claude app's. */
export const topUsers = (rows, n = 3) => alsoRunning(rows, { minMb: 1 }).slice(0, n).map((g) => `${/^com\.apple\.Virtualization/.test(g.label) ? 'the Claude app\'s virtual machine' : g.label} ${gb(g.mb)}`);
const level = (now, limit) => (num(now) ? `Compressed memory is ${gb(now)}${num(limit) ? `, limit ${gb(limit)}` : ''}. ` : ''), by = (w) => (w.who || w.command ? `Started by ${w.who ?? 'an unknown program'}${w.command ? `: ${w.command}` : ''}. ` : ''), biggest = (users) => (users.length ? `Biggest: ${users.join(', ')}.` : '');

/** No reminder at night, by the clock of this Mac. */
const quiet = (now) => { const d = new Date(now), m = d.getHours() * 60 + d.getMinutes(); return m >= QUIET.from || m < QUIET.to; };
/** The cause and the fix, in one line. Claude is named with its size, but quitting it would end the run that waits. `users`: what topUsers says. */
export function causeAndFix(users) {
  const top = users.slice(0, 2), names = top.map((u) => u.replace(/ [\d.]+ GB$/, '')), others = names.filter((n) => !/claude/i.test(n)), restart = 'restart the Mac if it stays over the limit.';
  if (!top.length) return `Quit large programs (Cmd+Q); ${restart} `;
  const quit = others.length === names.length ? `quit ${names.length > 1 ? 'them' : 'it'} (Cmd+Q)` : [...others.map((n) => `quit ${n} (Cmd+Q)`), 'keep Claude open'].join(', ');
  return `Most memory: ${top.join(', ')}: ${quit}; ${restart} `;
}
/** Which wait this is: two waits of one process, one after the other, are two. */
const idOf = (w) => w.id ?? `${w.pid} ${w.since}`;

/**
 * What to say now, and what to remember (pure). `state`: null, or the episode: { since, what, lastNotice (null: none given yet), ids (the waits seen at the last look) }; it goes on while one of those waits does. `stale`: a waiting process has gone without ending its wait: nothing resumed, so nothing is said.
 */
export function decide({ waits, events, state, users, now, compressorMb = null, stale = false }) {
  const notices = [], told = new Set();
  for (const e of events) {
    const key = `${e.type} ${e.what}`; if (told.has(key)) continue; told.add(key);
    notices.push({ title: TITLE, text: `${e.what} ${e.type === 'stopped' ? 'was stopped' : 'was not started'}${num(e.waitedMin) && e.waitedMin >= 1 ? ` after waiting ${minutes(e.waitedMin * MIN)}` : ''}. ${e.again ? 'It is tried again by itself. ' : ''}${by(e)}${level(e.compressorMb, e.limitMb)}${biggest(users)}`.trim() });
  }
  const first = [...waits].sort((a, b) => a.since - b.since)[0];
  if (!first) { if (state && state.lastNotice !== null && !events.length && !stale) notices.push({ title: 'Forge', text: `Memory is free again, ${state.what} resumed after ${minutes(now - state.since)}.` }); return { notices, state: null }; }
  const ids = waits.map(idOf), same = state && ids.some((id) => state.ids?.includes(id)), s = same ? { ...state, ids } : { since: first.since, what: first.what, lastNotice: null, ids };
  if (now - s.since >= FIRST && (s.lastNotice === null || (now - s.lastNotice >= AGAIN && !quiet(now)))) { s.lastNotice = now; notices.push({ title: TITLE, text: `${first.what} has waited ${minutes(now - s.since)}. ${causeAndFix(users)}${level(compressorMb ?? first.compressorMb, first.limitMb)}${by(first)}`.trim() }); }
  return { notices, state: s };
}

/** 2026-12-30-1334-1: every notice of the watchers is kept, so that a notice can be looked up later:  tail -5 ~/Library/Logs/forge-notices.log   A test's are not (FORGE_NOTIFY_CMD), unless it names the file (FORGE_NOTICE_LOG). */
function keep({ title, text }, env) {
  const file = env.FORGE_NOTICE_LOG || (env.FORGE_NOTIFY_CMD || env.NODE_TEST_CONTEXT ? null : path.join(os.homedir(), 'Library/Logs/forge-notices.log')); if (!file) return;
  const d = new Date(), two = (n) => String(n).padStart(2, '0'), at = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
  try { fs.appendFileSync(file, `${at}  ${title}: ${text.replace(/\s+/g, ' ')}\n`); } catch { /* the notice is still shown */ }
}
/** Show it. The words go to osascript as arguments, so no quote in them can break the script. */
export function notify({ title, text }, env = process.env) {
  keep({ title, text }, env);
  const r = env.FORGE_NOTIFY_CMD ? spawnSync(env.FORGE_NOTIFY_CMD, [title, text], { stdio: 'ignore', timeout: 10_000 })
    : spawnSync('/usr/bin/osascript', ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv) sound name "Glass"', '-e', 'end run', title, text], { stdio: 'ignore', timeout: 10_000 });
  return r.status === 0;
}

export function watchOnce({ env = process.env, now = Date.now } = {}) {
  const file = waitFile(env); if (!file) return []; const memory = `${file}.told`;
  let state = null; try { state = JSON.parse(fs.readFileSync(memory, 'utf8')); } catch { /* no episode */ }
  const { live, stale } = readWaits(env, { clean: true }), events = takeEvents(env); if (!live.length && !events.length && !state) return [];          // the usual minute: nothing more is read
  const given = { waits: live, events, state, now: now(), stale: stale.length > 0 }, draft = decide({ ...given, users: [] }), out = draft.notices.length ? decide({ ...given, users: topUsers(readProcessesForNaming(env)), compressorMb: readMachine(env).compressedMb }) : draft;
  if (out.state) { fs.writeFileSync(`${memory}.tmp`, JSON.stringify(out.state)); fs.renameSync(`${memory}.tmp`, memory); } else fs.rmSync(memory, { force: true });          // before the notice: a notice that fails is not repeated every minute
  for (const n of out.notices) notify(n, env); return out.notices;
}

export function main(argv, env = process.env) {
  if (argv.length === 0) { watchOnce({ env }); return 0; }
  if (argv.length === 1 && argv[0] === '--demo') { const ok = notify({ title: TITLE, text: `This is a demo. Nothing is waiting. The start limit is ${gb(limitsOfWatcher(env).startMb)} of compressed memory.` }, env); console.log(ok ? 'demo sent' : 'the demo could not be sent'); return ok ? 0 : 1; }
  console.error('usage: mem-notify.mjs [--demo]'); return 2;
}
runAsEntry(import.meta.url, 'mem-notify.mjs', async () => { process.exitCode = main(process.argv.slice(2)); });
