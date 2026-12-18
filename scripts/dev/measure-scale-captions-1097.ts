// 2026-12-03-1097 in real Chrome: the caption of every forge-scale mode (scale, chord, free, triad, and the stacking-thirds shape: triad with `controls: no`, bare and with a note's title and caption) under Obsidian's own app.css and the plugin's
// styles.css, in the DOM Obsidian builds for a code-block widget, at 328, 400, 500, 640 and 800 px, light and dark. Each verdict can fail:
//   * the caption is the LAST thing in the widget, inside its frame (left, right and bottom within the widget's box), below everything else;
//   * its title is 15 px / 19 px, weight 600 and its lines 12 px / 17 px (the circle gadgets' `.fig-cap .t` / `.fig-cap .l`), the line muted (a colour other than the title's);
//   * nothing scrolls sideways (the widget, the caption, the page) and no caption text is clipped (each caption element's scrollWidth fits its box);
//   * dark: the caption's colours change with the theme (CONTROL: the light title colour differs from the dark one);
//   * the stacking-thirds blocks have no select and no Play button; no page errors.
// Run against a harness built from the tree BEFORE 1097, the caption verdicts are false (the old caption is under the controls, small) and the titled block does not draw (`title` was an unknown option): it exits 1.
// Reports each widget's height at each width. Writes shots/captions-1097-*.png and captions-1097-measurements.json; exits 1 when a verdict is false. Build and run from the client repo root:
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (with app.css and plugin-styles.css = this repo's styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-scale-captions-1097.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const BLOCKS: Record<string, string> = {
  scale: '',
  chord: 'mode: chord',
  free: 'mode: free\nshow: piano, staff, diatonic',
  triad: 'mode: triad',
  thirdsBare: 'mode: triad\ncontrols: no\ndegree: 2',
  thirds: 'mode: triad\ncontrols: no\ndegree: 2\ntitle: Stacking thirds on D\ncaption: The ii chord: D, skip E, F, skip G, A - every other note of C major.',
};
const WIDTHS = [328, 400, 500, 640, 800];
const page = (w: number, theme: string) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="${theme} mod-macos">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:12px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 24}px;min-width:${w - 24}px">
${Object.keys(BLOCKS).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = (id: string) => `(() => {
  const root = document.querySelector('#blk-${id} .forge-scale');
  if (!root) return { error: document.querySelector('#blk-${id}').textContent, height: document.querySelector('#blk-${id}').getBoundingClientRect().height };
  const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const cap = root.querySelector('.forge-scale-figcap');
  const shown = cap ? [...cap.children].filter((c) => !c.hidden) : [];
  const style = (e) => { const s = getComputedStyle(e); return { size: parseFloat(s.fontSize), lh: parseFloat(s.lineHeight), weight: s.fontWeight, color: s.color }; };
  const others = [...root.children].filter((c) => c !== cap);
  return {
    last: root.lastElementChild === cap, root: r(root), cap: cap ? r(cap) : null, lowestOther: Math.max(...others.map((c) => r(c).b)),
    rows: shown.map((c) => ({ cls: String(c.className), text: c.textContent, ...style(c), rect: r(c), clipped: c.scrollWidth > c.clientWidth + 1 })),
    rootScrolls: root.scrollWidth > root.clientWidth + 1, capScrolls: cap ? cap.scrollWidth > cap.clientWidth + 1 : true,
    page: document.documentElement.scrollWidth > innerWidth, height: r(root).h,
    selects: root.querySelectorAll('select').length, plays: root.querySelectorAll('button.forge-scale-play').length,
  };
})()`;

const out: any = {};
const verdicts: Record<string, boolean> = {};
const heights: Record<string, Record<number, number>> = {};
const titleColour: Record<string, string> = {};
for (const theme of ['theme-light', 'theme-dark']) {
  for (const width of WIDTHS) {
    const key = `${theme.replace('theme-', '')}-${width}`;
    const p = await openPage({ dir: here, width: width + 40, height: 7000, pageHtml: page(width, theme), routes: {} });
    try {
      await sleep(500);
      for (const [id, src] of Object.entries(BLOCKS)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
      await sleep(400);
      const m: any = out[key] = {};
      for (const id of Object.keys(BLOCKS)) {
        const x = m[id] = await p.ev(READ(id));
        if (x.error !== undefined) { verdicts[`${key} ${id}: the block draws (${x.error})`] = false; (heights[`${theme} ${id}`] ??= {})[width] = NaN; continue; }
        const inside = !!x.cap && x.cap.l >= x.root.l - 0.5 && x.cap.r <= x.root.r + 0.5 && x.cap.b <= x.root.b + 0.5 && x.cap.t >= x.lowestOther - 0.5;
        verdicts[`${key} ${id}: the caption is the last thing in the widget, inside its frame, below the picture`] = x.last && inside;
        const [title, ...lines] = x.rows;
        verdicts[`${key} ${id}: title ${title?.size}/${title?.lh} px ${title?.weight}; lines ${lines.map((l: any) => `${l.size}/${l.lh}`).join(', ') || 'none'}`] = !!title && title.size === 15 && title.lh === 19 && String(title.weight) === '600'
          && lines.every((l: any) => l.size === 12 && l.lh === 17 && l.color !== title.color);
        verdicts[`${key} ${id}: nothing scrolls sideways or is clipped (widget, caption, page)`] = !x.rootScrolls && !x.capScrolls && !x.page && x.rows.every((row: any) => !row.clipped);
        (heights[`${theme} ${id}`] ??= {})[width] = Math.round(x.height);
        if (width === 640) titleColour[`${theme} ${id}`] = title?.color;
      }
      verdicts[`${key} thirdsBare: no select and no Play button (controls: no)`] = m.thirdsBare.selects === 0 && m.thirdsBare.plays === 0;
      verdicts[`${key} thirds: no select and no Play button (controls: no)`] = m.thirds.selects === 0 && m.thirds.plays === 0;
      verdicts[`${key} thirds: the note's title, then its caption, then the legend`] = (m.thirds.rows ?? []).map((r: any) => r.cls).join(' | ') === 'forge-scale-figcap-title | forge-scale-figcap-line | forge-triad-legend forge-scale-figcap-line';
      verdicts[`${key} no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
      out[key].pageErrors = await p.ev('window.__pageErrors');
      if (width === 328 || width === 800) {
        for (const id of Object.keys(BLOCKS)) {
          const y = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`);
          if (m[id].height > 0) await p.shot(path.join(SHOTS, `captions-1097-${key}-${id}.png`), { x: 0, y, width: width + 40, height: Math.ceil(m[id].height) + 16 });
        }
      }
    } finally { await p.close?.(); }
  }
}
for (const id of Object.keys(BLOCKS)) verdicts[`dark: ${id}'s caption title follows the theme (light ${titleColour[`theme-light ${id}`]} / dark ${titleColour[`theme-dark ${id}`]})`] = titleColour[`theme-light ${id}`] !== titleColour[`theme-dark ${id}`];
out.heights = heights; out.verdicts = verdicts;
fs.writeFileSync(path.join(here, 'captions-1097-measurements.json'), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(heights)) console.log(`HEIGHT  ${k}: ${WIDTHS.map((w) => `${w}px ${v[w]}`).join(', ')}`);
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
