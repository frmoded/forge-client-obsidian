// 2026-12-09-1129z in real headless Chrome (the harness of 1109z/1119/1123/1126: Obsidian's app.css, the plugin's styles.css, the DOM Obsidian builds for a code-block widget): the two widgets of `triads/building a triad`
// (W1 `controls: tonic, scale, instrument`, `numerals: no`, caption "Try it: pick a note, pick a kind of scale, pick an instrument."; W2 `controls: tonic, scale, instrument, degree` + title and caption) and the free-mode block of
// `the three jobs of a chord` (a caption), at the frame widths 328, 400, 500, 640, 800 (and the narrow real columns: padding 32, 64, 80), light and dark; WIDTHS=a,b,c and PADS=12 override (the breakpoint sweep).
// It records, per width, the height of the whole widget (the block's own element: frame plus the caption under it), the number of rows the dropdowns take, whether the two staves share a row (and their widths, as engraved), where the caption
// is (inside or under the frame) and its contrast, and, on the build AFTER, the verdicts that can fail: nothing clipped or outside the frame; select, staff and caption contrast >= 4.5; the dropdowns are one row where the frame has room
// and never more than two rows; the staves, when they share a row, are below the dropdowns and above the instrument pane; the caption is outside the frame (below its bottom edge, not a descendant), inside the block's width, in the muted text colour;
// the options still follow Note and Scale; zero title attributes; no page errors. With BEFORE=<dir of the build before> it compares the heights; P3_ONLY=1 dumps the innerHTML of the shapes that must NOT change (no caption, every other mode).
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (app.css and plugin-styles.css = styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-triad-layout-1129z.ts <dir>        P3_ONLY=1: only the innerHTML dump        BEFORE=<dir of the build before>: the heights to compare with
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const DEGREE_LABEL = process.env.DEGREE_LABEL ?? 'Scale degree';       // 2026-12-10-1133: the fourth dropdown says "Scale degree"; DEGREE_LABEL='Start counting at' measures a build from before 1133
const BEFORE = process.env.BEFORE ? JSON.parse(fs.readFileSync(path.join(process.env.BEFORE, 'layout-1129z.json'), 'utf8')) : null;
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const SHOW = 'show: piano, staff, guitar, mandolin, lute';
const CAP1 = 'Try it: pick a note, pick a kind of scale, pick an instrument.';
const CAP2 = 'Try it: pick a note, a scale, an instrument, and where to start counting.';
const CAP3 = 'Try it: switch the tonic and watch the seven chords change; the three jobs stay put.';
const SHAPES: Record<string, string> = {
  w1: `mode: triad\ntonic: C\nscale: major\ndegree: 1\n${SHOW}\ncontrols: tonic, scale, instrument\nnumerals: no\ncaption: ${CAP1}`,
  w2: `mode: triad\ntonic: C\nscale: major\ndegree: 2\n${SHOW}\ncontrols: tonic, scale, instrument, degree\ntitle: Same key, a different start\ncaption: ${CAP2}`,
  free: `mode: free\nshow: piano, staff\ncaption: ${CAP3}`,
  // P3: shapes WITHOUT a caption (and every other mode): their markup must not change
  p3w1: `mode: triad\ntonic: C\nscale: major\ndegree: 1\n${SHOW}\ncontrols: tonic, scale, instrument\nnumerals: no`,
  p3w2: `mode: triad\ntonic: C\nscale: major\ndegree: 2\n${SHOW}\ncontrols: tonic, scale, instrument, degree\ntitle: Same key, a different start`,
  p3chips: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff, guitar\ncontrols: yes\ntitle: Pick a note, get a triad`,
  p3no: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff\ncontrols: no`,
  p3plain: `mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano, staff`,
  p3chord: `mode: chord\ntonic: C\nchord: major\nshow: piano, staff`,
  p3free: `mode: free\nshow: piano, staff`,
  p3scale: `mode: scale\ntonic: C\nscale: major\nshow: piano, staff\ncontrols: yes\ntitle: A title`,
  // a caption in the other modes (the vault has none, the prompt asks for every mode): drawn under the frame as well
  cchord: `mode: chord\ntonic: C\nchord: major\nshow: piano, staff\ncaption: ${CAP3}`,
  cscale: `mode: scale\ntonic: C\nscale: major\nshow: piano, staff\ncontrols: yes\ncaption: ${CAP3}`,
  ctriad: `mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano, staff\ncaption: ${CAP3}`,
};
const CAPTION: Record<string, string> = { w1: CAP1, w2: CAP2, free: CAP3, cchord: CAP3, cscale: CAP3, ctriad: CAP3 };
const TARGETS = ['w1', 'w2'];
const EXTRA = ['free', 'cchord', 'cscale', 'ctriad'];
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [328, 400, 500, 640, 800];
const PADS = process.env.PADS ? process.env.PADS.split(',').map(Number) : [12, 32, 64, 80];
const page = (w: number, theme: string, pad = 12) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="${theme}">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:${pad}px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 2 * pad}px;min-width:${w - 2 * pad}px">
${Object.keys(SHAPES).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = (id: string, cap: string) => `(() => {
  const blk = document.querySelector('#blk-${id}'), root = blk.querySelector('.forge-scale');
  if (!root) return { error: blk.textContent };
  const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bg = (e) => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c && !/rgba\\(.*, 0\\)|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
  const sels = [...root.querySelectorAll('select')];
  const tops = [...new Set(sels.map((s) => Math.round(s.getBoundingClientRect().top / 6)))];
  const sc = root.querySelector('.forge-triad-scale-staff'), tr = root.querySelector('.forge-triad-chord-staff');
  const staffInfo = (s) => { if (!s) return null; const sv = s.querySelector('svg'); const vb = sv && sv.viewBox && sv.viewBox.baseVal; return { rect: r(s), svgW: sv ? r(sv).w : 0, svgH: sv ? r(sv).h : 0, hostW: s.clientWidth, vbW: vb ? vb.width : 0, drawn: sv ? sv.querySelectorAll('g.note').length : 0, color: sv ? getComputedStyle(sv).color : null, contrast: sv ? ratio(getComputedStyle(sv).color, bg(s)) : 0 }; };
  const piano = root.querySelector('.forge-scale-piano') || root.querySelector('.forge-scale-guitar');
  const capEl = [...blk.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent === ${JSON.stringify(cap)})[0] || null;
  const fig = root.querySelector('.forge-scale-figcap');
  const rr = r(root), br = r(blk);
  return {
    height: br.h, frameHeight: rr.h, root: rr, blk: br, selects: sels.map((s) => ({ rect: r(s), contrast: ratio(getComputedStyle(s).color, bg(s)), clipped: s.scrollWidth > s.clientWidth + 1 })),
    rows: tops.length, scaleStaff: staffInfo(sc), triadStaff: staffInfo(tr),
    stavesSameRow: !!(sc && tr && Math.abs(sc.getBoundingClientRect().top - tr.getBoundingClientRect().top) < 6 && tr.getBoundingClientRect().left >= sc.getBoundingClientRect().right - 0.5),
    pianoTop: piano ? r(piano).t : null,
    caption: capEl ? { rect: r(capEl), insideFrame: root.contains(capEl), cls: String(capEl.className), color: getComputedStyle(capEl).color, fontSize: getComputedStyle(capEl).fontSize, contrast: ratio(getComputedStyle(capEl).color, bg(capEl.parentElement)), lines: Math.round(r(capEl).h / 17) } : null,
    fig: fig ? { rect: r(fig), kids: [...fig.children].filter((c) => !c.hidden && !c.classList.contains('forge-sr-only')).map((c) => c.textContent) } : null,
    frameBg: getComputedStyle(root).backgroundColor, frameBorder: getComputedStyle(root).borderTopColor,
    rootScrolls: root.scrollWidth > root.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth,
    titles: blk.querySelectorAll('[title]').length,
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
    const p = await openPage({ dir: here, width: width + 40, height: 7000, pageHtml: page(width, theme, pad), routes: {} });
    try {
      await sleep(500);
      for (const [id, src] of Object.entries(SHAPES)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
      await sleep(1200);
      const m: any = out[key] = {};
      for (const id of [...TARGETS, ...EXTRA]) {
        const x = (m[id] = await p.ev(READ(id, CAPTION[id])));
        const tag = `${key} ${id}`;
        if (x.error !== undefined) { verdicts[`${tag}: the block draws (${x.error})`] = false; continue; }
        if (P3_ONLY || EXTRA.includes(id) && id !== 'free') {
          if (!P3_ONLY) verdicts[`${tag}: the caption is drawn (${x.caption ? 'found' : 'MISSING'}), ${x.caption && !x.caption.insideFrame ? 'under the frame' : 'inside the frame'}`] = !!x.caption && (BEFORE ? true : !x.caption.insideFrame);
          continue;
        }
        const narrowCol = width - 2 * pad;
        verdicts[`${tag}: nothing clipped, nothing outside the frame, nothing scrolls sideways`] = x.selects.every((s: any) => s.rect.l >= x.root.l - 0.5 && s.rect.r <= x.root.r + 0.5 && !s.clipped) && [x.scaleStaff, x.triadStaff].every((s: any) => !s || (s.rect.r <= x.root.r + 0.5 && s.rect.l >= x.root.l - 0.5)) && !x.rootScrolls && !x.page;
        if (x.selects.length) verdicts[`${tag}: select text contrast ${Math.min(...x.selects.map((s: any) => s.contrast)).toFixed(1)}:1 (>= 4.5)`] = Math.min(...x.selects.map((s: any) => s.contrast)) >= 4.5;
        for (const [nm, st] of [['scale staff', x.scaleStaff], ['triad staff', x.triadStaff]] as const) if (st) {
          verdicts[`${tag}: ${nm} drawn (${st.drawn} notes), contrast ${st.contrast.toFixed(1)}:1 (>= 4.5)`] = st.drawn > 0 && st.contrast >= 4.5;
          verdicts[`${tag}: ${nm} engraved for its host (svg ${Math.round(st.svgW)} px, host ${st.hostW} px)`] = st.svgW <= st.hostW + 1 && st.svgW >= st.hostW * 0.6 - 1 || st.svgW <= st.vbW;
        }
        verdicts[`${tag}: the dropdowns take ${x.rows} row(s) in a frame of ${Math.round(x.root.w)} px (at most two from 370 px; the narrower columns take as many as their widest fields need)`] = x.root.w < 370 || x.rows <= 2;
        if (x.stavesSameRow) verdicts[`${tag}: staves in one row, the scale staff (${Math.round(x.scaleStaff.rect.w)} px) left of the triad staff (${Math.round(x.triadStaff.rect.w)} px), below the dropdowns, above the instrument pane`] = x.scaleStaff.rect.t >= Math.max(...x.selects.map((s: any) => s.rect.b)) - 0.5 && x.pianoTop >= Math.max(x.scaleStaff.rect.b, x.triadStaff.rect.b) - 0.5;
        const c = x.caption;
        verdicts[`${tag}: the caption is drawn once`] = !!c;
        if (c) {
          if (!BEFORE || process.env.AFTER) {
            verdicts[`${tag}: the caption is UNDER the frame (top ${Math.round(c.rect.t)} >= frame bottom ${Math.round(x.root.b)}), outside it, inside the block's width, ${c.fontSize}, ${c.lines} line(s)`] = !c.insideFrame && c.rect.t >= x.root.b - 0.5 && c.rect.l >= x.blk.l - 0.5 && c.rect.r <= x.blk.r + 0.5 && c.fontSize === '12px';
            verdicts[`${tag}: the caption's contrast ${c.contrast.toFixed(1)}:1 (>= 4.5)`] = c.contrast >= 4.5;
          }
        }
        verdicts[`${tag}: no title attribute`] = x.titles === 0;
        if (id === 'w2') verdicts[`${tag}: the author's title stays in the frame (${JSON.stringify(x.fig?.kids).slice(0, 50)})`] = !!x.fig && /^Same key/.test(x.fig.kids[0] ?? '');
        const b = BEFORE?.[key]?.[id];
        if (b) verdicts[`${tag}: whole widget ${Math.round(b.height)} -> ${Math.round(x.height)} px (${x.rows} dropdown row(s)${x.stavesSameRow ? ', staves in one row' : ', staves stacked'}), not taller than before (the caption's 6 px gap under the frame costs up to 4 px where the layout gains nothing)`] = x.height <= b.height + 4.5;
      }
      if (P3_ONLY) { for (const id of Object.keys(SHAPES).filter((k) => k.startsWith('p3'))) out.p3[id] = await p.ev(`document.querySelector('#blk-${id}').innerHTML`); }
      else {
        // the options follow Note and Scale through the real selects (w2): the staves are redrawn and stay where they are
        await p.ev(PICK('w2', 'Scale', 'natural minor')); await p.ev(PICK('w2', 'Note', 'A')); await p.ev(PICK('w2', DEGREE_LABEL, '3')); await sleep(900);
        const a = (m['w2-after'] = await p.ev(READ('w2', CAP2)));
        verdicts[`${key} w2: after Note A, natural minor, 3rd note both staves are redrawn (${a.scaleStaff?.drawn}, ${a.triadStaff?.drawn} notes) and nothing leaves the frame`] = a.scaleStaff?.drawn > 0 && a.triadStaff?.drawn > 0 && a.selects.every((s: any) => s.rect.r <= a.root.r + 0.5) && a.stavesSameRow === m.w2.stavesSameRow;
        if (process.env.SHOTS_ALL || width === 328 || width === 500 || width === 640 || (width === 800 && pad === 12)) for (const id of TARGETS) {
          const t = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`);
          await p.shot(path.join(SHOTS, `layout-1129z-${key}-${id}.png`), { x: 0, y: t, width: width + 40, height: Math.ceil(m[id].height) + 28 });
        }
      }
      verdicts[`${key}: no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
    } finally { await p.close?.(); }
  }
 }
}
out.verdicts = verdicts;
if (P3_ONLY) { fs.writeFileSync(path.join(here, 'p3.json'), JSON.stringify(out.p3, null, 1)); console.log('p3.json written'); process.exit(0); }
fs.writeFileSync(path.join(here, 'layout-1129z.json'), JSON.stringify(out, null, 2));
for (const theme of ['light', 'dark']) for (const pad of PADS) for (const id of TARGETS) {
  const cells = WIDTHS.map((w) => { const k = `${theme}-${w}${pad === 12 ? '' : `-pad${pad}`}`; const c = out[k]?.[id]; return c ? `${w}px ${Math.round(c.height)} (${c.rows}d${c.stavesSameRow ? ' S' : ''}${c.caption && !c.caption.insideFrame ? ' C' : ''})` : null; }).filter(Boolean);
  console.log(`HEIGHT ${theme}${pad === 12 ? '' : ` pad${pad}`} ${id}: ${cells.join(', ')}`);
}
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
console.log(`${Object.values(verdicts).filter(Boolean).length} of ${Object.keys(verdicts).length} verdicts true`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
