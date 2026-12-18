// 2026-12-07-1126 in real headless Chrome (the harness of 1109z/1119/1123: Obsidian's app.css, the plugin's styles.css, the DOM Obsidian builds for a code-block widget): the two widgets of `triads/building a triad` (W1 `controls: tonic, scale, instrument` +
// `numerals: no`; W2 `controls: tonic, scale, instrument, degree` + title and caption) at 328, 400, 500, 640 and 800 px (and the narrower real columns of 1119: padding 32, 64, 80), light and dark. Records the height of each widget and the rects of the
// row (dropdowns, staff), and, when run on the build AFTER, the verdicts that can fail: the two lines are not drawn but are in the page; at a width with the row the staff is to the RIGHT of the dropdowns on the same row and the widget is not taller than
// before (<dir>/../before/layout-1126.json, else the same run's stacked figure); nothing clipped or outside the frame; contrast at least 4.5:1 (selects and the staff, dark mode too); the staff is engraved for the width it has; the options follow Note
// and Scale; zero title / aria-label; no page errors. Also dumps the innerHTML of the shapes that must NOT change (P3) to <dir>/p3.json: compare the build before and after.
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (app.css and plugin-styles.css = styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-triad-layout-1126.ts <dir>            P3_ONLY=1: only the innerHTML dump      BEFORE=<dir of the build before>: the heights to compare with
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const BEFORE = process.env.BEFORE ? JSON.parse(fs.readFileSync(path.join(process.env.BEFORE, 'layout-1126.json'), 'utf8')) : null;
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const SHOW = 'show: piano, staff, guitar, mandolin, lute';
const SHAPES: Record<string, string> = {
  w1: `mode: triad\ntonic: C\nscale: major\ndegree: 1\n${SHOW}\ncontrols: tonic, scale, instrument\nnumerals: no`,
  w2: `mode: triad\ntonic: C\nscale: major\ndegree: 2\n${SHOW}\ncontrols: tonic, scale, instrument, degree\ntitle: Same key, a different start\ncaption: Pick a note and a scale, then choose which note of the scale to start counting from.`,
  // P3: the shapes that must not change
  p3chips: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff, guitar\ncontrols: yes\ntitle: Pick a note, get a triad\ncaption: Choose a note.`,
  p3no: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff\ncontrols: no`,
  p3plain: `mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano, staff`,
  p3chord: `mode: chord\ntonic: C\nchord: major\nshow: piano, staff`,
  p3free: `mode: free\nshow: piano, staff`,
  p3scale: `mode: scale\ntonic: C\nscale: major\nshow: piano, staff\ncontrols: yes`,
};
const TARGETS = ['w1', 'w2'];
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [328, 400, 500, 640, 800];
const PADS = [12, 32, 64, 80];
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
  const bar = root.querySelector('.forge-triad-pickers'), staff = root.querySelector('.forge-triad-scale-staff'), row = root.querySelector('.forge-triad-toprow');
  const sv = staff && staff.querySelector('svg');
  const sels = [...root.querySelectorAll('select')];
  const ro = root.querySelector('.forge-triad-readout'), cap = root.querySelector('.forge-scale-caption'), fig = root.querySelector('.forge-scale-figcap');
  const piano = root.querySelector('.forge-scale-piano') || root.querySelector('.forge-scale-guitar');
  const name = (s) => { const id = s.getAttribute('aria-labelledby'); return id ? document.getElementById(id)?.textContent : null; };
  return {
    height: r(root).h, root: r(root), row: row ? r(row) : null, bar: bar ? r(bar) : null, staff: staff ? r(staff) : null, piano: piano ? r(piano) : null, fig: fig ? r(fig) : null,
    sameRow: !!(bar && staff && staff.getBoundingClientRect().left >= bar.getBoundingClientRect().right - 0.5 && Math.abs(staff.getBoundingClientRect().top - bar.getBoundingClientRect().top) < 12),
    staffSvg: sv ? { w: r(sv).w, hostW: staff.clientWidth, h: r(sv).h, color: getComputedStyle(sv).color, contrast: ratio(getComputedStyle(sv).color, bg(staff)), drawn: sv.querySelectorAll('g.note').length } : null,
    selects: sels.map((s) => ({ name: name(s), rect: r(s), contrast: ratio(getComputedStyle(s).color, bg(s)), clipped: s.scrollWidth > s.clientWidth + 1 })),
    readout: ro ? { text: ro.textContent, w: r(ro).w, h: r(ro).h, srOnly: ro.classList.contains('forge-sr-only') } : null,
    caption: cap ? { text: cap.textContent, w: r(cap).w, h: r(cap).h, hidden: cap.hidden, srOnly: cap.classList.contains('forge-sr-only') } : null,
    figVisibleText: fig ? [...fig.children].filter((c) => !c.hidden && !c.classList.contains('forge-sr-only')).map((c) => c.textContent) : [],
    rootScrolls: root.scrollWidth > root.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth,
    titles: root.querySelectorAll('[title]').length, ariaLabels: root.querySelectorAll('[aria-label]').length,
  };
})()`;
const PICK = (id: string, name: string, v: string) => `(() => { const s = [...document.querySelectorAll('#blk-${id} select')].find((x) => document.getElementById(x.getAttribute('aria-labelledby'))?.textContent === '${name}'); s.value = '${v}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`;

const out: any = { p3: {} }; const verdicts: Record<string, boolean> = {};
const P3_ONLY = process.env.P3_ONLY === '1';
for (const theme of P3_ONLY ? ['theme-light'] : ['theme-light', 'theme-dark']) {
 for (const pad of P3_ONLY ? [12] : PADS) {
  for (const width of P3_ONLY ? [640] : WIDTHS) {
    if (pad >= 64 && width > 400) continue;
    const key = `${theme.replace('theme-', '')}-${width}${pad === 12 ? '' : `-pad${pad}`}`;
    const p = await openPage({ dir: here, width: width + 40, height: 6000, pageHtml: page(width, theme, pad), routes: {} });
    try {
      await sleep(500);
      for (const [id, src] of Object.entries(SHAPES)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
      await sleep(1200);
      const m: any = out[key] = {};
      for (const id of TARGETS) {
        const x = (m[id] = await p.ev(READ(id)));
        const tag = `${key} ${id}`;
        if (x.error !== undefined) { verdicts[`${tag}: the block draws (${x.error})`] = false; continue; }
        if (P3_ONLY) continue;
        verdicts[`${tag}: dropdowns and staff inside the frame, nothing clipped, nothing scrolls sideways`] = x.selects.every((s: any) => s.rect.l >= x.root.l - 0.5 && s.rect.r <= x.root.r + 0.5 && !s.clipped) && x.staff.r <= x.root.r + 0.5 && x.staff.l >= x.root.l - 0.5 && !x.rootScrolls && !x.page;
        verdicts[`${tag}: select text contrast ${Math.min(...x.selects.map((s: any) => s.contrast)).toFixed(1)}:1 (>= 4.5)`] = Math.min(...x.selects.map((s: any) => s.contrast)) >= 4.5;
        verdicts[`${tag}: staff drawn (${x.staffSvg?.drawn} notes), contrast ${x.staffSvg?.contrast.toFixed(1)}:1 (>= 4.5)`] = !!x.staffSvg && x.staffSvg.drawn > 0 && x.staffSvg.contrast >= 4.5;
        verdicts[`${tag}: engraved for its host (svg ${x.staffSvg?.w} px, host ${x.staffSvg?.hostW} px)`] = !!x.staffSvg && x.staffSvg.w <= x.staffSvg.hostW + 1 && x.staffSvg.w >= x.staffSvg.hostW * 0.6;
        verdicts[`${tag}: the key line and the scale-name line are in the page but take no room (readout ${x.readout.w}x${x.readout.h}, caption ${x.caption.hidden ? 'hidden' : `${x.caption.w}x${x.caption.h}`})`] = x.readout.srOnly && x.readout.w <= 1 && x.readout.h <= 1 && /^[A-G][#b]? (major|minor|diminished|augmented): degrees/.test(x.readout.text) && (x.caption.hidden || (x.caption.srOnly && x.caption.w <= 1)) && /Ionian/.test(x.caption.text);
        verdicts[`${tag}: no title, no aria-label`] = x.titles === 0 && x.ariaLabels === 0;
        verdicts[`${tag}: ${id === 'w1' ? 'no visible figcap text' : 'the author\'s title and caption are drawn'} (${JSON.stringify(x.figVisibleText).slice(0, 60)})`] = id === 'w1' ? x.figVisibleText.length === 0 && x.fig.h === 0 : x.figVisibleText.length >= 2 && /^Same key/.test(x.figVisibleText[0]);
        const b = BEFORE?.[key]?.[id];
        if (b) verdicts[`${tag}: height ${Math.round(b.height)} -> ${Math.round(x.height)} px (${x.sameRow ? 'row' : 'stacked'}), not taller than before`] = x.height <= b.height + 0.5;
        if (x.sameRow) verdicts[`${tag}: row: the staff (${Math.round(x.staff.w)} px) sits right of the dropdowns (${Math.round(x.bar.w)} px) on the same row, the piano is below the row`] = x.piano.t >= Math.max(x.bar.b, x.staff.b) - 0.5;
      }
      if (P3_ONLY) { for (const id of Object.keys(SHAPES).filter((k) => k.startsWith('p3'))) out.p3[id] = await p.ev(`document.querySelector('#blk-${id}').innerHTML`); }
      else {
        // the options follow Note and Scale through the real selects (w2), the readout follows, the staff stays in its row
        await p.ev(PICK('w2', 'Scale', 'natural minor')); await p.ev(PICK('w2', 'Note', 'A')); await p.ev(PICK('w2', 'Scale degree', '3')); await sleep(900);
        const a = (m['w2-after'] = await p.ev(READ('w2')));
        verdicts[`${key} w2: after Note A, natural minor, 3rd note the key line follows ("${a.readout.text.slice(0, 40)}") and the staff is redrawn`] = /of A (natural )?minor/.test(a.readout.text) && a.staffSvg.drawn > 0 && a.selects.every((s: any) => s.rect.r <= a.root.r + 0.5);
        if (process.env.SHOTS_ALL || width === 328 || width === 500 || width === 640 || (width === 800 && pad === 12)) for (const id of TARGETS) {
          const t = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`);
          await p.shot(path.join(SHOTS, `layout-1126-${key}-${id}.png`), { x: 0, y: t, width: width + 40, height: Math.ceil(m[id].height) + 16 });
        }
      }
      verdicts[`${key}: no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
    } finally { await p.close?.(); }
  }
 }
}
out.verdicts = verdicts;
if (P3_ONLY) { fs.writeFileSync(path.join(here, 'p3.json'), JSON.stringify(out.p3, null, 1)); console.log('p3.json written'); process.exit(0); }
fs.writeFileSync(path.join(here, 'layout-1126.json'), JSON.stringify(out, null, 2));
for (const theme of ['light', 'dark']) for (const pad of PADS) for (const id of TARGETS) {
  const cells = WIDTHS.map((w) => { const k = `${theme}-${w}${pad === 12 ? '' : `-pad${pad}`}`; const c = out[k]?.[id]; return c ? `${w}px ${Math.round(c.height)}${c.sameRow ? 'R' : ''}` : null; }).filter(Boolean);
  console.log(`HEIGHT ${theme}${pad === 12 ? '' : ` pad${pad}`} ${id}: ${cells.join(', ')}`);
}
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
