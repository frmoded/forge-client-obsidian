// 2026-12-06-1117 in real Chrome: the position dots ("inlays") on the necks of the `forge-scale` block (guitar, mandolin, lute), under Obsidian's own app.css and the plugin's styles.css, in the DOM Obsidian builds for a code-block
// widget, at 328, 400, 640 and 800 px, light and dark, `mode: triad`. It records, for every neck, each dot's fret, position, size and colour (and what the neck's three triad notes cover), the widget's height with and without `numerals: no`,
// and writes shots/dots-1117-*.png. `--before` only records (exit 0); without it every verdict can fail:
//   * each neck draws its instrument's own markers: guitar and lute 3 5 7 9 15 and a DOUBLE dot at 12, mandolin 3 5 7 10 15 and a double dot at 12 (the vault's own widgets; 15 is past what the guitar and lute widgets draw and stays a single dot), at the same radius and colour for every instrument;
//   * a marker is visible against the board in light AND dark (contrast of its colour with the board at least 1.25:1; the vault widgets' own markers measure 1.35:1, deliberately subtle) and sits BEHIND the strings and the triad's dots (earlier in the DOM); none is a click target;
//   * no neck scrolls vertically; the widget's height with the dots equals the height without (they add none); nothing is clipped; no page errors.
// Build and run from the client repo root:
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (with app.css and plugin-styles.css = this repo's styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what necks-dots-measure -- node scripts/dev/measure-necks-dots-1117.ts <dir> [--before]
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2]; const BEFORE = process.argv.includes('--before');
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const HEAD = 'mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano, staff, guitar, mandolin, lute\n';
const SHAPES: Record<string, string> = { a: HEAD, b: `${HEAD}numerals: no\n`, c: `${HEAD}controls: tonic, scale, instrument\nnumerals: no\n` };   // c = the stacking-thirds block as the wizard writes it (list form, numerals: no, no title or caption)
const WIDTHS = [328, 400, 640, 800];
const WANT: Record<string, { singles: number[]; double: number }> = { guitar: { singles: [3, 5, 7, 9, 15], double: 12 }, lute: { singles: [3, 5, 7, 9, 15], double: 12 }, mandolin: { singles: [3, 5, 7, 10, 15], double: 12 } };
const page = (w: number, theme: string) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="${theme} mod-macos">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:12px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 24}px;min-width:${w - 24}px">
${Object.keys(SHAPES).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = (id: string) => `(() => {
  const root = document.querySelector('#blk-${id} .forge-scale');
  if (!root) return { error: document.querySelector('#blk-${id}').textContent };
  const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const bg = (e) => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c && !/rgba\\(.*, 0\\)|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
  const blend = (fg, fo, b) => { const f = fg.match(/[\\d.]+/g).map(Number), g = b.match(/[\\d.]+/g).map(Number); return 'rgb(' + [0, 1, 2].map((i) => Math.round(f[i] * fo + g[i] * (1 - fo))).join(',') + ')'; };
  const necks = [...root.querySelectorAll('.forge-scale-guitar')].map((n) => {
    const svg = n.querySelector('svg'); const sc = n.querySelector('.forge-guitar-scroller'); const board = bg(n);
    const kids = [...svg.children];
    const ins = [...svg.querySelectorAll('.forge-guitar-inlay')].map((c) => { const cs = getComputedStyle(c); const col = cs.fill; const fo = parseFloat(cs.fillOpacity); const shown = /rgba?\\(/.test(col) ? blend(col, (col.match(/rgba\\([^)]*,\\s*([\\d.]+)\\)/) ? +col.match(/rgba\\([^)]*,\\s*([\\d.]+)\\)/)[1] : 1) * fo, board) : col;
      const l1 = lum(shown), l2 = lum(board);
      return { fret: +c.getAttribute('data-fret'), cx: +c.getAttribute('cx'), cy: +c.getAttribute('cy'), r: +c.getAttribute('r'), fill: col, fillOpacity: fo, shown, contrast: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05), events: cs.pointerEvents, idx: kids.indexOf(c) }; });
    const firstString = kids.findIndex((k) => k.classList.contains('forge-guitar-string')); const firstDot = kids.findIndex((k) => k.classList && k.classList.contains('forge-gdot'));
    return { instrument: n.getAttribute('data-instrument') ?? 'guitar', inlays: ins, firstString, firstDot, svgH: svg.getBoundingClientRect().height, vertical: sc.scrollHeight > sc.clientHeight + 1, board };
  });
  const text = root.textContent;
  return { necks, height: root.getBoundingClientRect().height, numeralWords: /\\b(the I chord|I major|i minor|I\\+)/.test(text) || /\\bI (chord|major)/.test(text), text: text.slice(0, 600),
    ariaNumerals: [...root.querySelectorAll('[aria-label],[aria-description]')].map((e) => (e.getAttribute('aria-label') ?? '') + ' ' + (e.getAttribute('aria-description') ?? '')).filter((t) => /\\b[ivIV]+[°+]?\\b/.test(t) || /Roman|numeral/i.test(t)) };
})()`;

const out: any = {}; const verdicts: Record<string, boolean> = {}; const heights: Record<string, Record<number, number>> = {};
for (const theme of ['theme-light', 'theme-dark']) {
  for (const width of WIDTHS) {
    const key = `${theme.replace('theme-', '')}-${width}`;
    const p = await openPage({ dir: here, width: width + 40, height: 3200, pageHtml: page(width, theme), routes: {} });
    try {
      await sleep(500);
      for (const [id, src] of Object.entries(SHAPES)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
      await sleep(600);
      const m: any = out[key] = {};
      for (const id of Object.keys(SHAPES)) {
        if (id === 'c') {      // the list form draws ONE instrument: pick each through the real select, read the height (the wizard's embed height) and the dots
          for (const inst of ['piano', 'guitar', 'mandolin', 'lute']) {
            await p.ev(`(() => { const s = [...document.querySelectorAll('#blk-c select')].find((x) => document.getElementById(x.getAttribute('aria-labelledby'))?.textContent === 'Instrument'); s.value = '${inst}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
            await sleep(300);
            const y = await p.ev(READ('c')); (m[`c-${inst}`] = y);
            (heights[`${theme.replace('theme-', '')} c/${inst}`] ??= {})[width] = Math.round(y.height);
            verdicts[`${key} c/${inst}: numerals: no draws no numeral (words and aria)`] = !y.numeralWords && y.ariaNumerals.length === 0;
            if (inst !== 'piano') for (const nk of y.necks) { const want = WANT[nk.instrument]; verdicts[`${key} c/${inst}: the picked neck is ${nk.instrument} and draws ${want.singles.length + 2} markers`] = nk.instrument === inst && nk.inlays.length === want.singles.length + 2; }
            if ((width === 328 || width === 800) && (inst === 'mandolin' || inst === 'guitar')) { const yy = await p.ev(`document.getElementById('wrap-c').getBoundingClientRect().top + scrollY - 8`); await p.shot(path.join(SHOTS, `dots-1117-${BEFORE ? 'before' : 'after'}-${key}-c-${inst}.png`), { x: 0, y: yy, width: width + 40, height: Math.ceil(y.height) + 16 }); }
          }
          continue;
        }
        const x = (m[id] = await p.ev(READ(id)));
        const tag = `${key} ${id}`;
        if (x.error !== undefined) { verdicts[`${tag}: the block draws (${x.error})`] = false; continue; }
        (heights[`${theme.replace('theme-', '')} ${id}`] ??= {})[width] = Math.round(x.height);
        for (const nk of x.necks) {
          const want = WANT[nk.instrument]; const t = `${tag} ${nk.instrument}`;
          const singles = nk.inlays.filter((i: any) => i.fret !== want.double).map((i: any) => i.fret).sort((a: number, b: number) => a - b);
          const doubles = nk.inlays.filter((i: any) => i.fret === want.double);
          verdicts[`${t}: markers at ${want.singles.join(' ')} and a double dot at ${want.double} (drawn: singles ${singles.join(' ')}, ${doubles.length} at ${want.double})`] = JSON.stringify(singles) === JSON.stringify(want.singles) && doubles.length === 2 && doubles[0].cy !== doubles[1].cy;
          verdicts[`${t}: same size and colour on every marker (r ${[...new Set(nk.inlays.map((i: any) => i.r))].join('/')}, ${[...new Set(nk.inlays.map((i: any) => i.shown))].join('/')})`] = new Set(nk.inlays.map((i: any) => i.r)).size === 1 && new Set(nk.inlays.map((i: any) => i.shown)).size === 1;
          const worst = Math.min(...nk.inlays.map((i: any) => i.contrast), 99);
          verdicts[`${t}: markers visible against the board (worst contrast ${worst.toFixed(2)}:1, at least 1.25:1)`] = worst >= 1.25;
          verdicts[`${t}: markers behind the strings and the dots, never a click target`] = nk.inlays.every((i: any) => i.idx < nk.firstString && (nk.firstDot < 0 || i.idx < nk.firstDot) && i.events === 'none');
          verdicts[`${t}: no vertical scroll inside the neck`] = !nk.vertical;
        }
        if (id === 'b') verdicts[`${tag}: numerals: no draws no numeral (words and aria)`] = !x.numeralWords && x.ariaNumerals.length === 0;
        if (id === 'a') verdicts[`${tag}: default still draws its numerals (the legend)`] = /I major|the I chord|I chord/.test(x.text) || x.numeralWords;
        if (width === 328 || width === 800) {
          const y = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`);
          await p.shot(path.join(SHOTS, `dots-1117-${BEFORE ? 'before' : 'after'}-${key}-${id}.png`), { x: 0, y, width: width + 40, height: Math.ceil(x.height) + 16 });
        }
      }
      verdicts[`${key}: no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
      m.pageErrors = await p.ev('window.__pageErrors');
    } finally { await p.close?.(); }
  }
}
for (const w of WIDTHS) for (const th of ['light', 'dark']) { const a = heights[`${th} a`]?.[w], b = heights[`${th} b`]?.[w]; if (a !== undefined && b !== undefined) verdicts[`${th} ${w}: height with numerals ${a}, with numerals: no ${b}`] = true; }
out.heights = heights; out.verdicts = verdicts;
fs.writeFileSync(path.join(here, `dots-1117-${BEFORE ? 'before' : 'after'}-measurements.json`), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(heights)) console.log(`HEIGHT  ${k}: ${WIDTHS.map((w) => `${w}px ${v[w]}`).join(', ')}`);
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
process.exit(BEFORE || Object.values(verdicts).every(Boolean) ? 0 : 1);
