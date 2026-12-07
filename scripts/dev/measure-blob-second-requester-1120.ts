// 2026-12-07-1120 part 2, in real headless Chrome with the REAL widget texts: does anything ask for a rebuilt frame's new blob URL a SECOND time? DevTools side: Network.requestWillBeSent / loadingFailed / responseReceived for blob: URLs,
// Page.frameRequestedNavigation / frameStartedNavigating, Log.entryAdded. Page side: see entry-blob-second-requester-1120.ts.
//   OUT=<dir>/harness-2nd.js EDITION=music ENTRY=entry-blob-second-requester-1120.ts node scripts/dev/browser/build.mjs
//   node scripts/dev/measure-blob-second-requester-1120.ts <dir> <vault html dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';

const here = process.argv[2]; const htmlDir = process.argv[3];
const names = ['circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_signature_counts'];
const widgets = names.map((n) => ({ name: n, html: fs.readFileSync(path.join(htmlDir, `${n}.html`), 'utf8') }));
const page = `<!doctype html><html><head><meta charset=utf-8></head><body class="theme-light"><div id="host"></div><script src="harness-2nd.js"></script></body></html>`;
const out: Record<string, any> = {};
for (const variant of [{ key: 'attach-in-one-task', lazy: true, separateTasks: false }, { key: 'attach-one-by-one-loaded', lazy: true, separateTasks: true }, { key: 'not-lazy', lazy: false, separateTasks: false }]) {
  const p = await openPage({ dir: here, width: 900, height: 1200, pageHtml: page, routes: {} });
  try {
    await sleep(300);
    for (const d of ['Network', 'Log', 'Runtime']) await p.send(`${d}.enable`);
    await p.send('Page.setLifecycleEventsEnabled', { enabled: true });
    p.events.length = 0;
    await p.ev(`window.__run(${JSON.stringify(widgets)}, ${JSON.stringify({ lazy: variant.lazy, separateTasks: variant.separateTasks })})`);
    const mark: number = await p.ev('window.__mark');
    const blobLines = (await p.ev('window.__trace')).filter((l: string) => /blob|frame#|TOGGLE/.test(l));
    const dev = p.events.filter((e: any) => /^(Network\.(requestWillBeSent|loadingFailed|responseReceived|loadingFinished)|Page\.(frameRequestedNavigation|frameStartedNavigating|frameNavigated)|Log\.entryAdded)$/.test(e.method)).map((e: any) => {
      const q = e.params; const url = q.request?.url ?? q.url ?? q.frame?.url ?? q.entry?.url ?? q.response?.url ?? '';
      return { m: e.method, url: String(url).slice(0, 64), type: q.type, reason: q.reason ?? q.errorText ?? q.entry?.text?.slice(0, 80), initiator: q.initiator?.type, blocked: q.blockedReason, id: q.requestId, ts: q.timestamp };
    }).filter((x: any) => /^blob:/.test(x.url) || x.m.startsWith('Log') || x.m.startsWith('Page.frameRequested') || x.m.startsWith('Page.frameStarted'));
    const perUrl: Record<string, number> = {}; for (const x of dev) if (x.m === 'Network.requestWillBeSent' && /^blob:/.test(x.url)) perUrl[x.url] = (perUrl[x.url] ?? 0) + 1;
    out[variant.key] = { toggledAt: mark, trace: blobLines, devtools: dev, requestsPerBlobUrl: perUrl, resources: await p.ev('window.__res'), errors: await p.ev('window.__err') };
    console.log(`${variant.key}: network requests per blob URL: ${JSON.stringify(Object.values(perUrl))} (DevTools Network.requestWillBeSent); page resource entries ${out[variant.key].resources.length}; page errors ${out[variant.key].errors.length}; Log entries ${dev.filter((x: any) => x.m === 'Log.entryAdded').length}`);
  } finally { await p.close?.(); }
}
fs.writeFileSync(path.join(here, 'second-requester-1120.json'), JSON.stringify(out, null, 2));
