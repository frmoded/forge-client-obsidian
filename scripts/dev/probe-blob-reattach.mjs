// 2026-12-02-1083z - the mechanism behind CCQA's blank circle widgets, in REAL Chrome: a sandboxed blob frame (built in the plugin's order) is taken out of the document and put back, as Obsidian does with the sections it is not showing.
// Case A (the 1081 rule): its blob is revoked while it is out: on re-attach the frame reloads a revoked blob: Chrome logs "Not allowed to load local resource" and the page is not the widget. Case B (the 1083z rule): the blob is kept while the frame
// exists: on re-attach the widget loads again. Exit 0 = A fails and B works (the probe shows the cause and the fix); it says what it saw either way.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what "<label>" -- node scripts/dev/probe-blob-reattach.mjs
import { openPage, sleep } from './cdp.mjs';

const page = await openPage({ dir: '/', width: 480, height: 400, pageHtml: `<!doctype html><meta charset="utf-8"><body><div id="host"></div><script>
  window.__loads = 0;
  window.build = function () { var f = document.createElement('iframe'); f.id = 'f'; f.sandbox.add('allow-scripts'); f.style.cssText = 'width:300px;height:120px';
    window.__url = URL.createObjectURL(new Blob(['<!doctype html><body style="margin:0;background:#123456"><p id=w>widget</p><script>parent.postMessage({ alive: 1 }, "*")<\\/script>'], { type: 'text/html' }));
    f.src = window.__url; f.onload = function () { window.__loads++; }; document.getElementById('host').appendChild(f); };
  window.__alive = 0; window.addEventListener('message', function (e) { if (e.data && e.data.alive) window.__alive++; });
  window.cycle = function (revoke) { var f = document.getElementById('f'), host = document.getElementById('host'); host.removeChild(f); if (revoke) URL.revokeObjectURL(window.__url); host.appendChild(f); };
</script>` });
await page.send('Log.enable'); await page.send('Runtime.enable');
const errs = () => page.events.filter((e) => e.method === 'Log.entryAdded' && /Not allowed to load local resource|blob:/.test(e.params.entry.text ?? '')).length;
const run = async (revoke) => {
  await page.ev('document.getElementById("host").innerHTML = ""; window.__alive = 0; window.build(); 1'); await sleep(600);
  const before = await page.ev('window.__alive'); const e0 = errs();
  await page.ev(`window.cycle(${revoke}); 1`); await sleep(900);
  return { aliveBefore: before, aliveAfterReattach: (await page.ev('window.__alive')) - before, newBlobErrors: errs() - e0 };
};
const a = await run(true), b = await run(false);
const verdict = { A_revokedWhileOut_doesNotComeBack: a.aliveBefore === 1 && a.aliveAfterReattach === 0, B_keptWhileOut_comesBack: b.aliveBefore === 1 && b.aliveAfterReattach === 1 && b.newBlobErrors === 0 };
console.log(JSON.stringify({ A: a, B: b, verdict }, null, 1));
page.close?.(); process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
