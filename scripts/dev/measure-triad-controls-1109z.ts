// 2026-12-05-1109z STEP 2 in real headless Chrome: the LIST form of `controls:` of mode: triad (selects for Note, Scale, Instrument, Scale degree) under Obsidian's own app.css and the plugin's styles.css, in the DOM Obsidian builds for a code-block widget, at
// 328, 400, 500, 640 and 800 px, light and dark, for the two shapes the prompt names: (a) `controls: tonic, scale, instrument` and (b) `controls: tonic, scale, instrument, degree`, each with each instrument picked (piano, guitar, mandolin, lute). Each verdict can fail:
//   * the selects sit in the widget's frame, none clipped, the row WRAPS rather than scrolls (no sideways scroll of the widget, the row or the page);
//   * the caption is the last thing in the widget, inside its frame; the widget's height is reported for every shape, width and instrument (the wizard needs them);
//   * ONLY the picked instrument is drawn (piano: one piano svg and no neck; a neck: one neck and no piano);
//   * no Play button and no chip; no `title` and no `aria-label` anywhere; the labels are the plain words;
//   * a select's text is legible: contrast of its text colour against its own background is at least 4.5:1, in light AND dark (CONTROL: the dark select's text colour differs from the light one);
//   * no page errors.
// 2026-12-06-1119: every width is also measured with Obsidian's REAL pane padding (32 px each side of the note's text, `--file-margins`), not only the harness's 12 px: that is what clipped the Scale select in the real app at 328 px.
// Writes shots/controls-1109z-*.png and controls-1109z-measurements.json; exits 1 when a verdict is false.
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (app.css and plugin-styles.css = styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-triad-controls-1109z.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const SHOW = 'show: piano, staff, guitar, mandolin, lute';
const HEAD = 'mode: triad\ntonic: C\nscale: major\ndegree: 2\n';
const TITLE = '\ntitle: Pick a note, get a triad\ncaption: Choose a note and a kind of scale; a triad is its 1st, 3rd and 5th notes.';
const SHAPES: Record<string, string> = {
  a: `${HEAD}${SHOW}\ncontrols: tonic, scale, instrument${TITLE}`,
  b: `${HEAD}${SHOW}\ncontrols: tonic, scale, instrument, degree${TITLE}`,
};
const INSTRUMENTS = ['piano', 'guitar', 'mandolin', 'lute'];
const WIDTHS = [328, 400, 500, 640, 800];
const PADS = [12, 32, 64, 80];      // 2026-12-06-1119: the harness's padding, Obsidian's real one (the text column is the pane minus 2 x 32 px), and two NARROWER columns (200 and 168 px at a 328 px pane: the real app's column was narrower than the harness's, the Scale select clipped there); the narrow ones only at 328 and 400 px
const page = (w: number, theme: string, pad = 12) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="${theme} mod-macos">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:${pad}px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 2 * pad}px;min-width:${w - 2 * pad}px">
${Object.keys(SHAPES).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = (id: string) => `(() => {
  const root = document.querySelector('#blk-${id} .forge-scale');
  if (!root) return { error: document.querySelector('#blk-${id}').textContent };
  const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bg = (e) => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c && !/rgba\\(.*, 0\\)|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
  const bar = root.querySelector('.forge-triad-pickers');
  const cap = root.querySelector('.forge-scale-figcap');
  const others = [...root.children].filter((c) => c !== cap);
  const sels = [...root.querySelectorAll('select')];
  const name = (s) => { const id = s.getAttribute('aria-labelledby'); return id ? document.getElementById(id)?.textContent : null; };
  const rows = new Set(sels.map((s) => Math.round(r(s.closest('label')).t)));
  return {
    root: r(root), bar: bar ? r(bar) : null, cap: cap ? r(cap) : null, last: root.lastElementChild === cap, lowestOther: Math.max(...others.map((c) => r(c).b)),
    selects: sels.map((s) => ({ name: name(s), value: s.value, options: s.options.length, rect: r(s), fg: getComputedStyle(s).color, bg: bg(s), contrast: ratio(getComputedStyle(s).color, bg(s)), clipped: s.scrollWidth > s.clientWidth + 1 })),
    selectRows: rows.size,
    rootScrolls: root.scrollWidth > root.clientWidth + 1, barScrolls: bar ? bar.scrollWidth > bar.clientWidth + 1 : false, page: document.documentElement.scrollWidth > innerWidth,
    pianos: root.querySelectorAll('.forge-piano-svg').length, necks: root.querySelectorAll('.forge-scale-guitar').length,
    plays: root.querySelectorAll('button.forge-scale-play').length, chips: root.querySelectorAll('.forge-triad-chip').length,
    titles: root.querySelectorAll('[title]').length, ariaLabels: root.querySelectorAll('[aria-label]').length,
    labels: [...root.querySelectorAll('label.forge-scale-field')].map((l) => l.firstChild.textContent.trim()),
    height: r(root).h,
  };
})()`;

const out: any = {}; const verdicts: Record<string, boolean> = {};
const heights: Record<string, Record<number, number>> = {}; const fgColour: Record<string, string> = {};
for (const theme of ['theme-light', 'theme-dark']) {
 for (const pad of PADS) {
  for (const width of WIDTHS) {
    if (pad >= 64 && width > 400) continue;
    const key = `${theme.replace('theme-', '')}-${width}${pad === 12 ? '' : `-pad${pad}`}`;
    const p = await openPage({ dir: here, width: width + 40, height: 5200, pageHtml: page(width, theme, pad), routes: {} });
    try {
      await sleep(500);
      for (const [id, src] of Object.entries(SHAPES)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
      await sleep(500);
      const m: any = out[key] = {};
      for (const inst of INSTRUMENTS) {
        // pick the instrument in each block through the REAL select (a change event), then read
        for (const id of Object.keys(SHAPES)) await p.ev(`(() => { const s = [...document.querySelectorAll('#blk-${id} select')].find((x) => document.getElementById(x.getAttribute('aria-labelledby'))?.textContent === 'Instrument'); s.value = '${inst}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
        await sleep(350);
        for (const id of Object.keys(SHAPES)) {
          const x = (m[`${id}-${inst}`] = await p.ev(READ(id)));
          const tag = `${key} ${id}/${inst}`;
          if (x.error !== undefined) { verdicts[`${tag}: the block draws (${x.error})`] = false; continue; }
          const inside = !!x.cap && x.cap.l >= x.root.l - 0.5 && x.cap.r <= x.root.r + 0.5 && x.cap.b <= x.root.b + 0.5 && x.cap.t >= x.lowestOther - 0.5;
          verdicts[`${tag}: the caption is the last thing in the widget, inside its frame`] = x.last && inside;
          verdicts[`${tag}: ${x.selects.length} selects (${x.labels.join(' | ')}) inside the frame, none clipped; the row wraps (${x.selectRows} row${x.selectRows === 1 ? '' : 's'}); nothing scrolls sideways`] =
            x.selects.length === (id === 'a' ? 3 : 4) && x.selects.every((s: any) => s.rect.l >= x.root.l - 0.5 && s.rect.r <= x.root.r + 0.5 && !s.clipped) && !x.rootScrolls && !x.barScrolls && !x.page;
          verdicts[`${tag}: labels are the plain words`] = x.labels.join('|') === (id === 'a' ? 'Note|Scale|Instrument' : 'Note|Scale|Instrument|Scale degree');
          const picked = inst === 'piano' ? x.pianos === 1 && x.necks === 0 : x.pianos === 0 && x.necks === 1;
          verdicts[`${tag}: only the picked instrument is drawn (pianos ${x.pianos}, necks ${x.necks})`] = picked;
          verdicts[`${tag}: no Play button, no chip, no title, no aria-label`] = x.plays === 0 && x.chips === 0 && x.titles === 0 && x.ariaLabels === 0;
          const worst = Math.min(...x.selects.map((s: any) => s.contrast));
          verdicts[`${tag}: select text is legible (worst contrast ${worst.toFixed(1)}:1, at least 4.5:1)`] = worst >= 4.5;
          (heights[`${theme.replace('theme-', '')} ${id}/${inst}${pad === 12 ? '' : ` pad${pad}`}`] ??= {})[width] = Math.round(x.height);
          if (inst === 'piano' && width === 640) fgColour[`${theme} ${id}`] = x.selects[0].fg;
          if ((width === 328 || width === 800) && (inst === 'piano' || inst === 'guitar')) {
            const y = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`);
            await p.shot(path.join(SHOTS, `controls-1109z-${key}-${id}-${inst}.png`), { x: 0, y, width: width + 40, height: Math.ceil(x.height) + 16 });
          }
        }
      }
      verdicts[`${key}: no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
      m.pageErrors = await p.ev('window.__pageErrors');
    } finally { await p.close?.(); }
  }
 }
}
for (const id of Object.keys(SHAPES)) verdicts[`dark: ${id}'s select text follows the theme (light ${fgColour[`theme-light ${id}`]} / dark ${fgColour[`theme-dark ${id}`]})`] = fgColour[`theme-light ${id}`] !== fgColour[`theme-dark ${id}`];
out.heights = heights; out.verdicts = verdicts;
fs.writeFileSync(path.join(here, 'controls-1109z-measurements.json'), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(heights)) console.log(`HEIGHT  ${k}: ${WIDTHS.map((w) => `${w}px ${v[w]}`).join(', ')}`);
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
