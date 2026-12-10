// 2026-12-10-1142 A.2: a measure fails LOUDLY. Every scripts/dev/measure-* registers its verdict object here (`const verdict = countVerdicts({})`, or a getter
// `countVerdicts(() => out.verdicts)` when the object lives inside another one); on EVERY exit, a crash included, this prints one line to stdout:
//   verdicts: N true, M false (K verdicts)
// (a value that is not exactly `true` counts as false), and on an uncaught exception or rejection also
//   measure STOPPED on an exception: <message>
// and the exit stays non-zero. Written with fs.writeSync: a pipe on macOS is asynchronous, so console.log in an 'exit' handler can be lost.
// `uncaughtExceptionMonitor` sees a sync throw, a rejected top-level await and a throw in a timer alike, and leaves Node's own handling (print, exit 1) as it is.
// Test: src/measure-verdict-count-1142.test.ts (injects each kind of throw).
import fs from 'node:fs';

/** The one count line for a verdict object (or none). */
export function verdictCountLine(verdicts) {
  const values = verdicts && typeof verdicts === 'object' ? Object.values(verdicts) : [];
  const yes = values.filter((v) => v === true).length;
  return `verdicts: ${yes} true, ${values.length - yes} false (${values.length} verdicts)`;
}

const sources = [];
let installed = false;
let stopped = null;

function collect() {
  const all = {};
  sources.forEach((source, i) => {
    let got;
    try { got = typeof source === 'function' ? source() : source; } catch { got = undefined; }
    if (got && typeof got === 'object') for (const [k, v] of Object.entries(got)) all[sources.length > 1 ? `${i}:${k}` : k] = v;
  });
  return all;
}

function say(line) { try { fs.writeSync(1, `${line}\n`); } catch { /* stdout closed: nothing to do */ } }

/** Register a verdict object (or a getter returning one); returns it unchanged, so `const verdict = countVerdicts({})` works. */
export function countVerdicts(source) {
  sources.push(source);
  if (!installed) {
    installed = true;
    process.on('uncaughtExceptionMonitor', (err) => { stopped = err; if (!process.exitCode) process.exitCode = 1; });
    process.on('exit', (code) => {
      say(verdictCountLine(collect()));
      if (stopped) say(`measure STOPPED on an exception: ${String(stopped && stopped.message ? stopped.message : stopped).split('\n')[0]}`);
      if (stopped && code === 0) process.exitCode = 1;
    });
  }
  return source;
}
