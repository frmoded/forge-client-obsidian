// 2026-12-16-1173: scripts/dev/cdp.mjs notices when its headless Chrome dies. Measured on 2026-12-16: Chrome died in the middle of measure-figures-1132.mjs and the script waited for it for 18 minutes at 0% CPU, holding the heavy lock.
// Proved by RUNNING cdp.mjs with CHROME pointed at a stub (no real Chrome): the stub answers the DevTools protocol and exits at the moment each case names. Every case has 10 s; a hang IS the failure.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const CDP = path.resolve(import.meta.dirname, 'dev', 'cdp.mjs');
const WS = path.resolve(import.meta.dirname, '..', 'node_modules', 'ws', 'wrapper.mjs');
const LINE = /headless Chrome exited/;
const STUB = `
import http from 'node:http';
import { WebSocketServer } from ${JSON.stringify(WS)};
const mode = process.env.STUB_MODE;
if (mode === 'at-start') process.exit(3);
const port = Number(process.argv.map((a) => /^--remote-debugging-port=(\\d+)$/.exec(a)).find(Boolean)[1]);
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify([{ type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:' + port + '/p' }])); });
new WebSocketServer({ server: srv }).on('connection', (ws) => ws.on('message', (raw) => {
  const m = JSON.parse(raw);
  if (mode === 'first-command') process.exit(3);
  if (m.method === 'Runtime.evaluate' && m.params.expression === 'DIE') { setTimeout(() => process.exit(3), 300); return; }
  if (m.method === 'Runtime.evaluate' && m.params.expression === 'WAIT') return;
  ws.send(JSON.stringify({ id: m.id, result: { result: { value: 1 } } }));
}));
srv.listen(port, '127.0.0.1');
setTimeout(() => process.exit(9), 60000);
`;

/** Runs `body` (module code with `openPage` in scope) in its own node, with the stub as its Chrome. Resolves when that node ends; kills it at 10 s. */
async function run(mode, body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-dies-'));
  const tmp = path.join(dir, 'tmp'); fs.mkdirSync(tmp);
  const stub = path.join(dir, 'stub-chrome.sh');
  fs.writeFileSync(path.join(dir, 'stub.mjs'), STUB);
  fs.writeFileSync(stub, `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(path.join(dir, 'stub.mjs'))} "$@"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'measure.mjs'), `import { openPage } from ${JSON.stringify(CDP)};\n${body}\n`);
  const child = spawn(process.execPath, [path.join(dir, 'measure.mjs')], { cwd: dir, env: { ...process.env, CHROME: stub, STUB_MODE: mode, TMPDIR: tmp }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', err = ''; child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; });
  let hung = false; const timer = setTimeout(() => { hung = true; child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 1500).unref(); }, 10000);
  const code = await new Promise((ok) => child.on('close', ok));
  clearTimeout(timer);
  fs.rmSync(dir, { recursive: true, force: true });
  return { code, out, err, hung };
}
const OPEN = "const page = await openPage({ dir: '.', pageHtml: '<p>x</p>' });";
function diedLoudly(r) {
  assert.equal(r.hung, false, `the script was still running after 10 s. stderr:\n${r.err}`);
  assert.notEqual(r.code, 0, 'the script exited zero');
  assert.match(r.err, LINE, `no "headless Chrome exited" line. stderr:\n${r.err}`);
}

test('1173: Chrome exits on the first command: the script ends non-zero and says so', async () => {
  diedLoudly(await run('first-command', OPEN));
});
test('1173: Chrome exits before its debugging port is up: the script ends non-zero and says so', async () => {
  diedLoudly(await run('at-start', OPEN));
});
test('1173: Chrome exits in the middle of a measure with two calls waiting: BOTH are rejected', async () => {
  const r = await run('mid', `${OPEN}
const all = await Promise.allSettled([page.ev('DIE'), page.ev('WAIT')]);
console.log(JSON.stringify(all.map((x) => [x.status, /headless Chrome exited/.test(String(x.reason?.message))])));`);
  diedLoudly(r);
  assert.equal(r.out.trim(), JSON.stringify([['rejected', true], ['rejected', true]]));
});
test('1173: a call made after Chrome has gone is rejected at once', async () => {
  const r = await run('mid', `${OPEN}
await page.ev('DIE').catch(() => {});
const t0 = Date.now();
const said = await page.ev('1').then(() => 'answered', (e) => e.message);
console.log(/headless Chrome exited/.test(said) && Date.now() - t0 < 500 ? 'rejected at once' : said);`);
  diedLoudly(r);
  assert.equal(r.out.trim(), 'rejected at once');
});
test('1173: a measure that catches the error and keeps a timer running is ended anyway, non-zero', async () => {
  diedLoudly(await run('mid', `${OPEN}
setInterval(() => {}, 1000);
await page.ev('DIE').catch(() => {});`));
});
test('1173: close() is still silent: the script exits zero and nothing is said about Chrome', async () => {
  const r = await run('ok', `${OPEN}
if ((await page.ev('1')) !== 1) throw new Error('the stub did not answer');
page.close();`);
  assert.equal(r.hung, false, r.err); assert.equal(r.code, 0, r.err); assert.doesNotMatch(r.err, LINE);
});
