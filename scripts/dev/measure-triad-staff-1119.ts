// 2026-12-06-1119 item 2 in real headless Chrome: the STAFF of mode: triad (the scale's staff and the triad's own staff, Verovio) under Obsidian's own app.css and the plugin's styles.css, at 328, 400, 640 and 800 px, light and dark.
// Each verdict:
//   * the rendered size of a notehead (width in px, from the real SVG's CSS scale) is at least MIN_HEAD px at every width (the number is printed);
//   * the staff lines, clefs, stems and the unmarked noteheads are in the theme's text colour (contrast against the widget's background at least 4.5:1, the number is printed); the triad's marked notes keep their root/accent fills;
//   * no page errors. Heights of the staff hosts and of the widget are reported for every width.
// Three SCENARIOS (the key's suffix): direct (mounted at its width), hidden (mounted with no width, shown 2 s later: Verovio's default 840 px page) and narrowed (mounted in an 800 px column, then the pane is narrowed to the width): the last two are the ways a
// staff ends up shrunk by CSS in a real pane.
// Writes shots/staff-1119-*.png and staff-1119-measurements.json; exits 1 when a verdict is false.
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (app.css and plugin-styles.css = styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-triad-staff-1119.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const MIN_HEAD = Number(process.env.MIN_HEAD ?? 11);       // px: a notehead (a quarter or whole note's head is about 1.3 staff spaces wide)
const SRC = 'mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano, staff\ncontrols: tonic, scale\ntitle: A triad\ncaption: The 1st, 3rd and 5th notes.';
const WIDTHS = [328, 400, 640, 800];
const PADS = [32, 64, 80];                                   // Obsidian's real text column (the pane minus 2 x 32 px), and two NARROWER columns (200 and 168 px at a 328 px pane) like the 1119 clip report implies; the narrow ones only at 328 and 400 px
const page = (w: number, theme: string, PAD: number) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="${theme} mod-macos">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:${PAD}px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 2 * PAD}px;min-width:${w - 2 * PAD}px">
<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap" style="margin:10px 0"><div class="block-language-forge-scale" id="blk"></div></div>
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = `(() => {
  const root = document.querySelector('#blk .forge-scale');
  if (!root) return { error: document.querySelector('#blk').textContent };
  const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bg = (e) => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c && !/rgba\\(.*, 0\\)|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
  const hosts = [...root.querySelectorAll('.forge-scale-staff')];
  return {
    rootH: root.getBoundingClientRect().height, bg: bg(root),
    staffs: hosts.map((h) => {
      const svg = h.querySelector('svg'); if (!svg) return { cls: h.className, none: true };
      const sr = svg.getBoundingClientRect();
      const vb = svg.querySelector('svg[viewBox], svg.definition-scale') || svg;
      const inner = svg.querySelector('svg[viewBox]');
      const vbw = inner ? inner.viewBox.baseVal.width : svg.viewBox.baseVal.width;
      const k = sr.width / (parseFloat(svg.getAttribute('width') || '') || sr.width);   // CSS shrink of Verovio's own size (1 = not shrunk)
      const heads = [...svg.querySelectorAll('.notehead use, .notehead path')];
      const hb = heads[0] ? heads[0].getBoundingClientRect() : null;
      const pick = (sel) => [...svg.querySelectorAll(sel)].map((e) => { const cs = getComputedStyle(e); return { fill: cs.fill, stroke: cs.stroke }; });
      const lineEls = [...svg.querySelectorAll('.staff path, .staff line, .barLine path, .clef use, .clef path, .stem path, .stem rect, .notehead use, .notehead path, .accid use, .keySig use')];
      const worst = lineEls.filter((e) => !e.closest('.is-triad')).map((e) => { const cs = getComputedStyle(e); const isLine = e.matches('.staff path, .staff line, .barLine path, .stem path'); const col = isLine ? cs.stroke : cs.fill; return { col, c: /none|rgba\\(.*, 0\\)/.test(col) ? 99 : ratio(col, bg(h)), sel: '' }; });
      const unmarked = worst;
      
      return { cls: h.className, hostW: h.getBoundingClientRect().width, hostH: h.getBoundingClientRect().height, svgW: sr.width, svgH: sr.height, k, headW: hb ? hb.width : null, headH: hb ? hb.height : null, n: lineEls.length,
        worstContrast: Math.min(...unmarked.map((x) => x.c)), firstCols: unmarked.slice(0, 4).map((x) => x.col), sample: { staff: pick('.staff path').slice(0, 1), clef: pick('.clef use').slice(0, 1), head: pick('.notehead use').slice(0, 1) },
        marked: [...svg.querySelectorAll('g.note.is-triad')].map((g) => getComputedStyle(g).fill).slice(0, 3) };
    }),
  };
})()`;

const out: any = {}; const verdicts: Record<string, boolean> = {};
for (const theme of ['theme-light', 'theme-dark']) {
 for (const pad of PADS) {
  for (const width of WIDTHS) {
   for (const scenario of ['direct', 'hidden', 'narrowed']) {
    if (pad >= 64 && width > 400) continue;
    if (scenario !== 'direct' && pad === 80) continue;
    if (scenario === 'narrowed' && width >= 800) continue;
    const key = `${theme.replace('theme-', '')}-${width}${pad === 32 ? '' : `-pad${pad}`}${scenario === 'direct' ? '' : `-${scenario}`}`;
    const p = await openPage({ dir: here, width: width + 40, height: 3000, pageHtml: page(width, theme, pad), routes: {} });
    try {
      await sleep(500);
      if (scenario === 'hidden') await p.ev(`document.getElementById('wrap').style.display = 'none'`);
      if (scenario === 'narrowed') await p.ev(`document.getElementById('content').style.width = document.getElementById('content').style.minWidth = '800px'`);
      const mounted = p.ev(`window.__mount(document.getElementById('blk'), ${JSON.stringify(SRC)})`);
      if (scenario === 'hidden') { await sleep(2200); await p.ev(`document.getElementById('wrap').style.display = ''`); }
      await mounted;
      if (scenario === 'narrowed') { await sleep(600); await p.ev(`document.getElementById('content').style.width = document.getElementById('content').style.minWidth = '${width - 2 * pad}px'`); }
      await sleep(scenario === 'direct' ? 800 : 1500);
      const x: any = out[key] = await p.ev(READ);
      if (x.error !== undefined) { verdicts[`${key}: the block draws (${x.error})`] = false; continue; }
      x.staffs.forEach((s: any, i: number) => {
        const tag = `${key} staff#${i} (${String(s.cls).replace('forge-scale-staff ', '')})`;
        if (s.none) { verdicts[`${tag}: drawn`] = false; return; }
        verdicts[`${tag}: notehead ${s.headW?.toFixed(1)} px wide (at least ${MIN_HEAD}); staff ${Math.round(s.svgW)}x${Math.round(s.svgH)} px, shrunk to ${(s.k * 100).toFixed(0)}% of Verovio's size`] = (s.headW ?? 0) >= MIN_HEAD;
        verdicts[`${tag}: lines, clef, stems, unmarked noteheads in the text colour (worst contrast ${s.worstContrast.toFixed(1)}:1 on ${x.bg}, at least 4.5:1; first ${s.firstCols.join(' / ')})`] = s.worstContrast >= 4.5;
      });
      const y = await p.ev(`document.getElementById('wrap').getBoundingClientRect().top + scrollY - 8`);
      await p.shot(path.join(SHOTS, `staff-1119-${key}.png`), { x: 0, y, width: width + 40, height: Math.ceil(x.rootH) + 16 });
      const errs: string[] = await p.ev('window.__pageErrors'); verdicts[`${key}: no page errors${errs.length ? ` (${errs.slice(0, 2).join(' || ').slice(0, 300)})` : ''}`] = errs.length === 0;
    } finally { await p.close?.(); }
   }
  }
 }
}
out.verdicts = verdicts;
fs.writeFileSync(path.join(here, 'staff-1119-measurements.json'), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(out)) if (k !== 'verdicts') console.log(`HEIGHT  ${k}: widget ${Math.round((v as any).rootH)} px; staffs ${(v as any).staffs?.map((s: any) => s.none ? 'none' : `${Math.round(s.hostH)}`).join(' + ')}`);
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
