// 2026-10-31-1110 (CCQA smoke 9, items 3, 4 and 5) in real Chrome under Obsidian's own stylesheet: (a) a score on screen is DIMMED (computed opacity) from the moment its data changes until the next one replaces it, and the new one is not;
// (b) the line that names the kit of a pinned row is visible, muted, and not clipped, and hidden when nothing is pinned. (2026-12-04-1099: (c), the notebook's hint, went with the notebook.)
// Writes shots/smoke9-*.png and smoke9-measurements.json; exits 1 when a verdict is false. Build and run from the client repo root:
//   OUT=<dir>/harness-smoke9.js EDITION=music ENTRY=entry-smoke9.ts node scripts/dev/browser/build.mjs      (with app.css and plugin-styles.css = this repo's styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-smoke9.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const page = `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="theme-light"><div class="workspace-leaf-content" style="width:640px;border:1px solid #ccc"><div class="view-content" id="pane" style="padding:12px"></div></div><script src="harness-smoke9.js"></script></body></html>`;
const out: any = {};
const p = await openPage({ dir: here, width: 700, height: 700, pageHtml: page, routes: {} });
try {
  await p.ev(`window.__mount(document.getElementById('pane'))`);
  const opacity = `(() => { const h = document.querySelector('.forge-rhythm-score-host'); return h ? { opacity: getComputedStyle(h).opacity, stale: h.classList.contains(window.__STALE), busy: document.querySelector('.forge-rhythm-edit-score').getAttribute('aria-busy') } : null; })()`;
  await p.ev(`window.__area.showNow({n:1}); 0`); await sleep(100); await p.ev(`window.__gate.release(); 0`); await sleep(200);
  out.firstScore = await p.ev(opacity);
  await p.shot(path.join(SHOTS, 'smoke9-0-current.png'));
  await p.ev(`window.__area.update({n:2}); 0`);                                  // the data changed: the score on screen is stale AT ONCE, before the debounce (50 ms) and the engine
  out.staleAtOnce = await p.ev(opacity);
  await sleep(150);
  out.staleWhileRendering = await p.ev(opacity);
  await p.shot(path.join(SHOTS, 'smoke9-1-stale.png'));
  await p.ev(`window.__gate.release(); 0`); await sleep(300);
  out.replaced = await p.ev(opacity);
  out.hostCount = await p.ev(`document.querySelectorAll('.forge-rhythm-score-host').length`);
  // (b) the pin line
  out.pinHidden = await p.ev(`(() => { const e = document.getElementById('pin'); return { display: getComputedStyle(e).display }; })()`);
  await p.ev(`(() => { const e = document.getElementById('pin'); e.textContent = 'Notes pane: rock \\u00b7 bar_001'; e.style.display = ''; })()`);
  out.pinShown = await p.ev(`(() => { const e = document.getElementById('pin'); const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return { display: s.display, color: s.color, fontSize: s.fontSize, w: r.width, h: r.height, clipped: e.scrollWidth > e.clientWidth + 1, text: e.textContent }; })()`);
  await p.shot(path.join(SHOTS, 'smoke9-2-pin-line.png'));
  const near = (a: string, b: number) => Math.abs(Number(a) - b) < 0.01;
  out.verdicts = {
    firstScoreCurrent: out.firstScore?.opacity === '1' && out.firstScore?.stale === false && out.firstScore?.busy === null,
    staleAtOnce: out.staleAtOnce?.stale === true && out.staleAtOnce?.busy === 'true',
    staleIsDimmed: near(out.staleWhileRendering?.opacity, 0.45) && out.staleWhileRendering?.stale === true,
    replacedIsCurrent: out.replaced?.opacity === '1' && out.replaced?.stale === false && out.replaced?.busy === null && out.hostCount === 1,
    pinLineHiddenThenShown: out.pinHidden?.display === 'none' && out.pinShown?.display !== 'none' && out.pinShown?.h > 0 && out.pinShown?.clipped === false && out.pinShown?.text === 'Notes pane: rock · bar_001',
  };
  fs.writeFileSync(path.join(here, 'smoke9-measurements.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out.verdicts, null, 2));
  if (!Object.values(out.verdicts).every(Boolean)) process.exitCode = 1;
} finally { await p.close?.(); }
