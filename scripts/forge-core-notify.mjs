#!/usr/bin/env node
// 2026-12-30-1330-1 (the driver, 2026-12-30: a notice when reports are waiting for forge-core, so that they say "go" in its chat) - one short look, once a minute (launchd: scripts/install-forge-core-notify.sh). It only notifies: it starts nothing and writes nothing but its own memory and loop/status-line.txt.
//   Waiting: a report newer than forge-core's iteration-counter.md, in messages/pending/to-forge-core/from-*/, prompts/feedback/ or test-reports/. File names and times only, never their words; no network.
//   ONE notice when the oldest is 10 minutes old, a reminder every 30 minutes, ONE "has answered" when the counter is newer than all that was told. Day and night.
// 2026-12-30-1331-1 - a second kind of notice, with nothing but the status: every STATUS_EVERY minutes on the clock, 07:00 to 23:00, the line of the bootstrap's own scripts/forge-core-daily-counts.sh. The same line stands in loop/status-line.txt. Off: the file loop/status-line.off.
//   node scripts/forge-core-notify.mjs          the look        --demo     send ONE demo notification        --demo-status     the same for the status line
//   FORGE_CORE_BOOTSTRAP, FORGE_CORE_TOLD_FILE, FORGE_NOTIFY_CMD    other places (the tests)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runAsEntry } from './dev/is-main.mjs';
import { notify } from './mem-notify.mjs';

/** Minutes between two status lines, counted from the full hour. */
export const STATUS_EVERY = 20;
const STATUS_FROM = 7 * 60, STATUS_TO = 23 * 60, STATUS_LATE = 2, STATUS_TITLE = 'Forge status', STATUS_ID = 'forge-status', NO_STATUS = 'status unavailable';
const MIN = 60_000, LATE = 10 * MIN, AGAIN = 30 * MIN, SHOWN = 4, TITLE = 'Forge: reports are waiting';
const age = (ms) => { const m = Math.max(0, Math.floor(ms / MIN)); return m < 120 ? `${m} minutes` : `${Math.floor(m / 60)} hours`; };

/** What to say now, and what to remember (pure). `reports`: [{ name, at }], `counter`: when forge-core last answered, null: unknown. `state`: { told: the last notice, newest: the newest report told of }, null: nothing told. */
export function decide({ reports, counter, state, now }) {
  if (counter === null) return { notices: [], state };
  const notices = []; if (state && counter >= state.newest) { notices.push({ title: 'Forge', text: 'forge-core has answered.' }); state = null; }
  const waiting = reports.filter((r) => r.at > counter).sort((a, b) => a.at - b.at); if (!waiting.length) return { notices, state: null };
  if (now - waiting[0].at < LATE || (state && now - state.told < AGAIN)) return { notices, state };
  const names = [...new Set(waiting.map((r) => r.name))], more = names.length - SHOWN;
  notices.push({ title: TITLE, text: `Reports are waiting for forge-core: ${names.length} (${names.slice(0, SHOWN).join(', ')}${more > 0 ? ` and ${more} more` : ''}; the oldest ${age(now - waiting[0].at)} old). Say go in the forge-core chat.` });
  return { notices, state: { told: now, newest: waiting.at(-1).at } };
}

/** Who and what, from the file's name: `CC 1330`, `CCQA card 9b`, `FCH task 040`, `wizard 487`. A FEEDBACK and its message get the same name: one report. */
export function nameOf(from, file) {
  const who = { feedback: 'CC', 'test-reports': 'CCQA', cc: 'CC', ccqa: 'CCQA', fch: 'FCH' }[from] ?? from.replace(/^forge-/, '');
  let rest = file.replace(/\.md$/, '').replace(from === 'feedback' ? /^\d{4}-\d\d-\d\d-/ : /^\d{4}-\d\d-\d\d-(\d{4}-)?/, '').replace(/^(adhoc|wizard-iteration)-/, '');
  const id = /^(card|task)-?(\d+[a-z]?)(?=-|$)/.exec(rest); if (id) return `${who} ${id[1]} ${id[2]}`;
  const number = /^\d{3,4}[a-z]?(-\d{1,2}(?=-|$))?(?=-|$)/.exec(rest); return `${who} ${number ? number[0] : rest.split('-').slice(0, 5).join(' ')}`;
}

const written = (file) => { try { return fs.statSync(file); } catch { return null; } }, list = (dir) => { try { return fs.readdirSync(dir); } catch { return []; } };
const bootstrap = (env) => env.FORGE_CORE_BOOTSTRAP || path.join(os.homedir(), 'projects/forge-moda-bootstrap'), memoryOf = (env) => env.FORGE_CORE_TOLD_FILE || path.join(env.TMPDIR || os.tmpdir(), 'forge-core-notify.told');
const recall = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }, put = (file, text) => { fs.writeFileSync(`${file}.tmp`, text); fs.renameSync(`${file}.tmp`, file); };
export function look(env = process.env) {
  const root = bootstrap(env), inbox = path.join(root, 'messages/pending/to-forge-core');
  const places = [...list(inbox).filter((d) => d.startsWith('from-')).map((d) => [d.slice(5), path.join(inbox, d)]), ['feedback', path.join(root, 'prompts/feedback')], ['test-reports', path.join(root, 'test-reports')]], reports = [];
  for (const [from, dir] of places) for (const f of list(dir)) {
    if (!f.endsWith('.md') || f.startsWith('.') || f === 'regression-history.md') continue;
    const s = written(path.join(dir, f)); if (s?.isFile()) reports.push({ name: nameOf(from, f), at: s.mtimeMs });
  }
  return { reports, counter: written(path.join(root, 'iteration-counter.md'))?.mtimeMs ?? null };
}

export function watchOnce({ env = process.env, now = Date.now } = {}) {
  const memory = memoryOf(env), out = decide({ ...look(env), state: recall(memory), now: now() });
  put(memory, JSON.stringify(out.state));          // before the notice: a notice that fails is not repeated every minute
  for (const n of out.notices) notify(n, env); return out.notices;
}

const two = (n) => String(n).padStart(2, '0'), day = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** The mark this look belongs to, `2026-12-30 09:20`, or null: a look up to two minutes late counts (launchd is not exact), a mark missed in sleep does not come back. */
export function statusMark(now) {
  const d = new Date(now), minute = d.getHours() * 60 + d.getMinutes(), mark = minute - (minute % STATUS_EVERY);
  return minute - mark < STATUS_LATE && mark >= STATUS_FROM && mark <= STATUS_TO ? `${day(d)} ${two(Math.floor(mark / 60))}:${two(mark % 60)}` : null;
}
/** `<date> · today <daily>, <the line of the counts script>`; anything missing: `status unavailable`. */
function statusLine(root, now) {
  const say = (cmd, ...args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20_000 }); return r.status === 0 ? r.stdout.trim() : ''; }, counter = path.join(root, 'iteration-counter.md');
  const counts = say('/bin/bash', path.join(root, 'scripts/forge-core-daily-counts.sh')), daily = /^daily: (\d+)$/.exec(say('/usr/bin/sed', '-n', '7p', counter)); if (!counts || counts.includes('\n') || !daily) return NO_STATUS;
  const today = day(new Date(now)), of = /^daily_date: (\S+)$/.exec(say('/usr/bin/sed', '-n', '6p', counter)); return `${today} · today ${of && of[1] !== today ? 0 : daily[1]}, ${counts}`;          // a counter that forge-core has not touched today says yesterday's number
}
// A notice with an identifier takes the place of the one before it, so they do not pile up. `display notification` (mem-notify.mjs) has none: this is the same service through JavaScript for Automation.
const REPLACING = `ObjC.import('Foundation'); ObjC.import('AppKit'); function run(a) { const n = $.NSUserNotification.alloc.init; n.title = a[0]; n.informativeText = a[1]; n.identifier = a[2]; $.NSUserNotificationCenter.defaultUserNotificationCenter.deliverNotification(n); delay(0.5); }`;
function notifyStatus(text, env) {
  const words = [STATUS_TITLE, text, STATUS_ID], r = env.FORGE_NOTIFY_CMD ? spawnSync(env.FORGE_NOTIFY_CMD, words, { stdio: 'ignore', timeout: 10_000 }) : spawnSync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', REPLACING, ...words], { stdio: 'ignore', timeout: 10_000 });
  return r.status === 0;
}
export function statusOnce({ env = process.env, now = Date.now } = {}) {
  const t = now(), mark = statusMark(t), root = bootstrap(env), memory = `${memoryOf(env)}.status`; if (!mark || recall(memory) === mark || fs.existsSync(path.join(root, 'loop/status-line.off'))) return null;
  put(memory, JSON.stringify(mark)); const line = statusLine(root, t);
  try { put(path.join(root, 'loop/status-line.txt'), `${line}\n`); } catch { /* no folder loop/: the notice is still shown */ }
  notifyStatus(line, env); return line;
}

export function main(argv, env = process.env) {
  if (argv.length === 0) { try { watchOnce({ env }); } finally { statusOnce({ env }); } return 0; }
  if (argv.length === 1 && argv[0] === '--demo') { const ok = notify({ title: TITLE, text: 'This is a demo. When reports are waiting for forge-core, this says how many and from whom. Then say go in the forge-core chat.' }, env); console.log(ok ? 'demo sent' : 'the notification could not be sent'); return ok ? 0 : 1; }
  if (argv.length === 1 && argv[0] === '--demo-status') { const ok = notifyStatus('This is a demo of the status line. The next one takes its place.', env); console.log(ok ? 'demo sent' : 'the notification could not be sent'); return ok ? 0 : 1; }
  console.error('usage: forge-core-notify.mjs [--demo | --demo-status]'); return 2;
}
runAsEntry(import.meta.url, 'forge-core-notify.mjs', async () => { process.exitCode = main(process.argv.slice(2)); });
