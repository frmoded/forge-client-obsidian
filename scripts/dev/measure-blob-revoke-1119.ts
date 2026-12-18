// 2026-12-06-1119 item 3, in real headless Chrome, with the REAL widget code path of the plugin (createSandboxedWidgetIframe, createWidgetThemeFollower: bundled into the page): which sequences make Chrome print
// "Not allowed to load local resource: blob:..." Headless Chrome prints no console line for it (the 2026-11-17-2100 drain said so, and 13 scenarios there agreed), so a load is observed by what it does: each widget text posts its tag to the page when it runs, and a frame whose blob was revoked before it loaded never runs. The TRACE scenario runs the plugin's own follower and blob watch and checks that the trace names the clone.
//   OUT=<dir>/harness-blob.js EDITION=music ENTRY=entry-blob-revoke-1119.ts node scripts/dev/browser/build.mjs
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-blob-revoke-1119.ts <dir>      (writes blob-revoke-1119.json and prints one line per scenario)
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => Object.fromEntries(Object.entries(out).filter(([k]) => k !== "__trace").map(([k, v]: [string, any]) => [k, v?.ok === true]))); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const page = `<!doctype html><html><head><meta charset=utf-8></head><body class="theme-light"><div id="host" style="height:2000px"></div><script src="harness-blob.js"></script></body></html>`;
const p = await openPage({ dir: here, width: 900, height: 700, pageHtml: page, routes: {} });
const out: Record<string, any> = {}; let bad = 0;
try {
  await sleep(400);
  const names: string[] = await p.ev('Object.keys(window.__scenarios)');
  for (const name of names) {
    await p.ev('window.__heard = []');
    const r: any = await p.ev(`window.__scenarios[${JSON.stringify(name)}]()`);
    await sleep(900);
    const heard: string[] = await p.ev('window.__heard');
    const missing = r.must.filter((t: string) => !heard.includes(t)); const unwanted = r.mustNot.filter((t: string) => heard.includes(t));
    const warned = r.needWarning === null || (r.note as string).includes(r.needWarning);
    const ok = missing.length === 0 && unwanted.length === 0 && warned;
    if (!ok) bad++;
    const errorIds = missing;
    out[name] = { ...r, heard, missing, unwanted, ok };
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ran [${heard.join(' ')}]${missing.length ? `; DID NOT RUN: ${missing.join(' ')}` : ''}${unwanted.length ? `; RAN, SHOULD NOT: ${unwanted.join(' ')}` : ''}${warned ? '' : `; THE TRACE DID NOT SAY "${r.needWarning}"`}${r.note ? `; ${r.note}` : ''}`);
  }
  out.__trace = await p.ev('window.__trace');
} finally { fs.writeFileSync(path.join(here, 'blob-revoke-1119.json'), JSON.stringify(out, null, 2)); await p.close?.(); }
process.exit(bad ? 1 : 0);
