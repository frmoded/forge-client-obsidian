#!/usr/bin/env node
// 2026-12-30-1330-1 (the driver, 2026-12-30: a notice when reports are waiting for forge-core, so that they say "go" in its chat) - one short look, once a minute (launchd: scripts/install-forge-core-notify.sh). It only notifies: it starts nothing and writes nothing but its own memory.
//   Waiting: a report newer than forge-core's iteration-counter.md, in messages/pending/to-forge-core/from-*/, prompts/feedback/ or test-reports/. File names and times only, never their words; no network.
//   ONE notice when the oldest is 10 minutes old, a reminder every 30 minutes, ONE "has answered" when the counter is newer than all that was told. Day and night.
//   node scripts/forge-core-notify.mjs          the look        node scripts/forge-core-notify.mjs --demo     send ONE demo notification
//   FORGE_CORE_BOOTSTRAP, FORGE_CORE_TOLD_FILE, FORGE_NOTIFY_CMD    other places (the tests)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runAsEntry } from './dev/is-main.mjs';
import { notify } from './mem-notify.mjs';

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
export function look(env = process.env) {
  const root = env.FORGE_CORE_BOOTSTRAP || path.join(os.homedir(), 'projects/forge-moda-bootstrap'), inbox = path.join(root, 'messages/pending/to-forge-core');
  const places = [...list(inbox).filter((d) => d.startsWith('from-')).map((d) => [d.slice(5), path.join(inbox, d)]), ['feedback', path.join(root, 'prompts/feedback')], ['test-reports', path.join(root, 'test-reports')]], reports = [];
  for (const [from, dir] of places) for (const f of list(dir)) {
    if (!f.endsWith('.md') || f.startsWith('.') || f === 'regression-history.md') continue;
    const s = written(path.join(dir, f)); if (s?.isFile()) reports.push({ name: nameOf(from, f), at: s.mtimeMs });
  }
  return { reports, counter: written(path.join(root, 'iteration-counter.md'))?.mtimeMs ?? null };
}

export function watchOnce({ env = process.env, now = Date.now } = {}) {
  const memory = env.FORGE_CORE_TOLD_FILE || path.join(env.TMPDIR || os.tmpdir(), 'forge-core-notify.told'); let state = null; try { state = JSON.parse(fs.readFileSync(memory, 'utf8')); } catch { /* nothing told */ }
  const out = decide({ ...look(env), state, now: now() });
  fs.writeFileSync(`${memory}.tmp`, JSON.stringify(out.state)); fs.renameSync(`${memory}.tmp`, memory);          // before the notice: a notice that fails is not repeated every minute
  for (const n of out.notices) notify(n, env); return out.notices;
}

export function main(argv, env = process.env) {
  if (argv.length === 0) { watchOnce({ env }); return 0; }
  if (argv.length === 1 && argv[0] === '--demo') { const ok = notify({ title: TITLE, text: 'This is a demo. When reports are waiting for forge-core, this says how many and from whom. Then say go in the forge-core chat.' }, env); console.log(ok ? 'demo sent' : 'the notification could not be sent'); return ok ? 0 : 1; }
  console.error('usage: forge-core-notify.mjs [--demo]'); return 2;
}
runAsEntry(import.meta.url, 'forge-core-notify.mjs', async () => { process.exitCode = main(process.argv.slice(2)); });
