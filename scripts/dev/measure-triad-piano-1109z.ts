// 2026-12-05-1109z STEP 1 (R2) in real headless Chrome: what the PIANO draws in triad mode, for the blocks of `triads/stacking thirds` as the vault has them (show: piano, staff, guitar, mandolin, lute; controls: no; degree absent / 1 / 2;
// title and caption) and for `show: piano, staff`. For each block: the piano's keys that carry is-triad / is-triad-root / is-in-key, the COMPUTED fill of each, where the triad keys sit in the scroller (visible?), and the other instruments' marks.
// Writes shots/piano-1109z-<block>.png and piano-1109z-measurements.json. Exits 1 when a verdict is false (the triad's three notes are NOT drawn in the accent / root colour on the piano, or are outside the scroller's visible window).
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (app.css and plugin-styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-triad-piano-1109z.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const LATER = Number(process.env.ATTACH_AFTER_MS ?? -1);   // >= 0: mount into a DETACHED div (as a live-preview widget may be) and attach it that many ms later
const HIDDEN = Number(process.env.SHOW_AFTER_MS ?? -1);    // >= 0: mount while display:none, show it that many ms later
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const W = Number(process.env.WIDTH ?? 800);
const SHOW = 'show: piano, staff, guitar, mandolin, lute';
const BLOCKS: Record<string, string> = {
  allNoDegree: `mode: triad\ntonic: C\nscale: major\n${SHOW}\ncontrols: no\ntitle: Pick a note, get a triad\ncaption: Click any note of C major on the staff; its triad lands on every instrument.`,
  allDegree1: `mode: triad\ntonic: C\nscale: major\ndegree: 1\n${SHOW}\ncontrols: no\ntitle: C major, 1st note: C E G\ncaption: Take C, skip D, take E, skip F, take G. The C major triad.`,
  allDegree2: `mode: triad\ntonic: C\nscale: major\ndegree: 2\n${SHOW}\ncontrols: no\ntitle: C major, 2nd note: D F A\ncaption: Same skips from D: D, F, A. A minor triad, straight out of C major.`,
  pianoStaff2: 'mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff\ncontrols: no',
  triadYes: 'mode: triad\ntonic: C\nscale: major\ndegree: 2',
};
const page = (theme: string) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="${theme} mod-macos">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${W}px;padding:12px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${W - 24}px;min-width:${W - 24}px">
${Object.keys(BLOCKS).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = (id: string) => `(() => {
  const root = document.querySelector('#blk-${id} .forge-scale');
  if (!root) return { error: document.querySelector('#blk-${id}').textContent };
  const keys = [...root.querySelectorAll('.forge-piano-svg rect')];
  const fill = (e) => getComputedStyle(e).fill;
  const sc = root.querySelector('.forge-piano-scroller');
  const sr = sc ? sc.getBoundingClientRect() : null;
  const marked = (cls) => keys.filter((k) => k.classList.contains(cls)).map((k) => ({ midi: k.dataset.midi, pitch: k.dataset.pitch, fill: fill(k), stroke: getComputedStyle(k).stroke, cls: String(k.getAttribute('class')), vis: sr ? (k.getBoundingClientRect().left >= sr.left - 0.5 && k.getBoundingClientRect().right <= sr.right + 0.5) : null }));
  const plain = keys.find((k) => !k.classList.contains('is-in-key') && !k.classList.contains('is-triad') && k.classList.contains('forge-piano-key-white'));
  return {
    data: { tonic: root.getAttribute('data-tonic'), scale: root.getAttribute('data-scale'), degree: root.getAttribute('data-degree'), mode: root.getAttribute('data-mode') },
    keys: keys.length, triad: marked('is-triad'), root: marked('is-triad-root'), inKeyCount: keys.filter((k) => k.classList.contains('is-in-key')).length,
    plainWhiteFill: plain ? fill(plain) : null,
    scroller: sr ? { w: sr.width, scrollLeft: sc.scrollLeft, scrollWidth: sc.scrollWidth } : null,
    pianos: root.querySelectorAll('.forge-piano-svg').length,
    otherMarks: { fretsOrDots: root.querySelectorAll('[class*=is-triad]').length - keys.filter((k) => /is-triad/.test(String(k.getAttribute('class')))).length },
    instruments: [...root.children].map((c) => String(c.className)),
    height: root.getBoundingClientRect().height,
  };
})()`;

const out: any = {}; const verdicts: Record<string, boolean> = {};
const p = await openPage({ dir: here, width: W + 40, height: 4200, pageHtml: page('theme-light'), routes: {} });
try {
  await sleep(500);
  if (LATER >= 0) {
    for (const [id, src] of Object.entries(BLOCKS)) await p.ev(`(() => { const d = document.createElement('div'); window.__d = window.__d || {}; window.__d['${id}'] = d; window.__mount(d, ${JSON.stringify(src)}); })()`);
    await sleep(LATER);
    for (const id of Object.keys(BLOCKS)) await p.ev(`document.getElementById('blk-${id}').appendChild(window.__d['${id}'])`);
  } else if (HIDDEN >= 0) {
    for (const [id, src] of Object.entries(BLOCKS)) await p.ev(`(() => { const e = document.getElementById('blk-${id}'); e.style.display = 'none'; window.__mount(e, ${JSON.stringify(src)}); })()`);
    await sleep(HIDDEN);
    for (const id of Object.keys(BLOCKS)) await p.ev(`document.getElementById('blk-${id}').style.display = ''`);
  } else for (const [id, src] of Object.entries(BLOCKS)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
  await sleep(600);
  for (const id of Object.keys(BLOCKS)) {
    const x = out[id] = await p.ev(READ(id));
    if (x.error !== undefined) { verdicts[`${id}: the block draws (${x.error})`] = false; continue; }
    const want = id === 'allNoDegree' ? 1 : Number((BLOCKS[id].match(/degree: (\d)/) ?? [0, 1])[1]);
    verdicts[`${id}: the piano marks 3 triad keys (degree ${want}); found ${x.triad.length} (${x.triad.map((k: any) => k.pitch).join(' ')})`] = x.triad.length === 3;
    verdicts[`${id}: the triad keys are NOT the plain white fill (${x.plainWhiteFill}); fills ${x.triad.map((k: any) => k.fill).join(' | ')}`] = x.triad.length > 0 && x.triad.every((k: any) => k.fill !== x.plainWhiteFill);
    verdicts[`${id}: one root key, a different colour from the other two`] = x.root.length === 1 && x.triad.filter((k: any) => k.fill !== x.root[0].fill).length === 2;
    verdicts[`${id}: the triad keys are inside the scroller's visible window (scrollLeft ${x.scroller?.scrollLeft}, width ${x.scroller?.w})`] = x.triad.length > 0 && x.triad.every((k: any) => k.vis === true);
    const y = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`);
    await p.shot(path.join(SHOTS, `piano-1109z-${W}${LATER >= 0 ? '-detached' : HIDDEN >= 0 ? '-hidden' : ''}-${id}.png`), { x: 0, y, width: W + 40, height: Math.ceil(x.height) + 16 });
  }
  out.pageErrors = await p.ev('window.__pageErrors');
} finally { await p.close?.(); }
out.verdicts = verdicts;
fs.writeFileSync(path.join(here, 'piano-1109z-measurements.json'), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
console.log('page errors:', JSON.stringify(out.pageErrors));
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
