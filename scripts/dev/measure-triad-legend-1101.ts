// 2026-12-04-1101 in real Chrome: the triad legend's words (TRIAD_LEGEND) on ONE 12 px caption line, under Obsidian's own app.css and the plugin's styles.css,
// in the DOM Obsidian builds for a code-block widget, at 328, 400, 500, 640 and 800 px, light and dark. Three blocks carry the legend: `mode: triad`,
// the stacking-thirds shape bare (`controls: no`, `degree: 2`) and titled (with a note's title and caption). Each verdict can fail:
//   * the legend's words are the new words, its aria-description the same words, no title attribute;
//   * the legend is ONE line: its height is one line-height (17 px) and its text needs no more width than the line has (the natural width, measured on a nowrap clone, fits);
//   * nothing is clipped and nothing scrolls sideways;
//   * CONTROL: the OLD words (the original legend, and since 1103 also 1101's words), in a clone of the legend in the same place, wrap at 328 px (so the one-line verdict is not vacuous there).
// Prints the spare width at each width (line width minus the words' natural width). Writes shots/legend-1101-*.png and legend-1101-measurements.json; exits 1 when a verdict is false.
// Build and run from the client repo root:
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (with app.css and plugin-styles.css = this repo's styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-triad-legend-1101.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

// 2026-12-04-1103: NEW is the driver's choice of the measured words; the CONTROL measures both earlier texts (the original legend, and 1101's words that still wrapped).
const NEW = 'I major, i minor, i° diminished, I+ augmented';
const OLDS: Record<string, string> = {
  original: 'Roman numeral = the degree of the root. Capital = major triad, small = minor, ° = diminished, + = augmented.',
  '1101': 'Numeral = the root\'s degree: capital major, small minor, ° diminished, + augmented.',
};
const here = process.argv[2];
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const BLOCKS: Record<string, string> = {
  triad: 'mode: triad',
  thirdsBare: 'mode: triad\ncontrols: no\ndegree: 2',
  thirds: 'mode: triad\ncontrols: no\ndegree: 2\ntitle: Stacking thirds on D\ncaption: The ii chord: D, skip E, F, skip G, A - every other note of C major.',
};
const WIDTHS = [328, 400, 500, 640, 800];
const page = (w: number, theme: string) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="${theme} mod-macos">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:12px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 24}px;min-width:${w - 24}px">
${Object.keys(BLOCKS).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = (id: string, words: string | null) => `(() => {
  const root = document.querySelector('#blk-${id} .forge-scale');
  if (!root) return { error: document.querySelector('#blk-${id}').textContent };
  let leg = root.querySelector('.forge-triad-legend');
  if (!leg) return { error: 'no legend' };
  if (${JSON.stringify(words)} !== null) { const c = leg.cloneNode(false); c.textContent = ${JSON.stringify(words)}; leg.after(c); leg = c; }
  const s = getComputedStyle(leg); const b = leg.getBoundingClientRect();
  const probe = leg.cloneNode(true); probe.style.whiteSpace = 'nowrap'; probe.style.width = 'max-content'; probe.style.position = 'absolute'; probe.style.visibility = 'hidden';
  leg.parentElement.appendChild(probe); const natural = probe.getBoundingClientRect().width; probe.remove();
  const range = document.createRange(); range.selectNodeContents(leg); const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  const out = { text: leg.textContent, aria: leg.getAttribute('aria-description'), title: leg.hasAttribute('title'), size: parseFloat(s.fontSize), lh: parseFloat(s.lineHeight),
    w: b.width, h: b.height, natural, lines, clipped: leg.scrollWidth > leg.clientWidth + 1,
    rootScrolls: root.scrollWidth > root.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth };
  if (${JSON.stringify(words)} !== null) leg.remove();
  return out;
})()`;

const out: any = {};
const verdicts: Record<string, boolean> = {};
for (const theme of ['theme-light', 'theme-dark']) {
  for (const width of WIDTHS) {
    const key = `${theme.replace('theme-', '')}-${width}`;
    const p = await openPage({ dir: here, width: width + 40, height: 4000, pageHtml: page(width, theme), routes: {} });
    try {
      await sleep(500);
      for (const [id, src] of Object.entries(BLOCKS)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
      await sleep(400);
      const m: any = out[key] = {};
      for (const id of Object.keys(BLOCKS)) {
        const x = m[id] = await p.ev(READ(id, null));
        if (x.error !== undefined) { verdicts[`${key} ${id}: the legend is there (${x.error})`] = false; continue; }
        verdicts[`${key} ${id}: the words and the aria-description are the new words, no title attribute`] = x.text === NEW && x.aria === NEW && !x.title;
        verdicts[`${key} ${id}: ONE ${x.size}/${x.lh} px line (${x.lines} line(s), ${x.h.toFixed(1)} px tall; words ${x.natural.toFixed(1)} px in a ${x.w.toFixed(1)} px line, spare ${(x.w - x.natural).toFixed(1)} px)`] =
          x.size === 12 && x.lh === 17 && x.lines === 1 && x.h <= x.lh + 0.5 && x.natural <= x.w + 0.5;
        verdicts[`${key} ${id}: nothing clipped, nothing scrolls sideways`] = !x.clipped && !x.rootScrolls && !x.page;
        if (width === 328) for (const [name, words] of Object.entries(OLDS)) {
          const o = m[`${id}-OLD-${name}`] = await p.ev(READ(id, words));
          verdicts[`${key} ${id}: CONTROL the ${name} words wrap here (${o.lines} lines, ${o.h.toFixed(1)} px tall; words ${o.natural.toFixed(1)} px in a ${o.w.toFixed(1)} px line)`] = o.lines > 1;
        }
      }
      verdicts[`${key} no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
      if (width === 328 || width === 800) {
        for (const id of Object.keys(BLOCKS)) {
          const r = await p.ev(`(() => { const b = document.getElementById('wrap-${id}').getBoundingClientRect(); return { y: b.top + scrollY - 8, h: b.height }; })()`);
          await p.shot(path.join(SHOTS, `legend-1101-${key}-${id}.png`), { x: 0, y: r.y, width: width + 40, height: Math.ceil(r.h) + 16 });
        }
      }
    } finally { await p.close?.(); }
  }
}
out.verdicts = verdicts;
fs.writeFileSync(path.join(here, 'legend-1101-measurements.json'), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
