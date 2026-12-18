// 2026-12-07-1123 in real headless Chrome (the harness of 1109z/1119: Obsidian's app.css, the plugin's styles.css, the DOM Obsidian builds for a code-block widget): the "Scale degree" select with the Roman numerals in its options, at 328, 400, 500, 640 and 800 px
// (and the narrower real columns of 1119: padding 32, 64, 80), light and dark. C major (numerals on), A harmonic minor (the longest labels), `numerals: no`. Verdicts that can fail: the select sits inside the frame and its text is not clipped; the labels are exactly the
// expected seven; they follow Note and Scale through the real selects and the select stays inside the frame; no title / aria-label; contrast; no page errors. Also dumps the innerHTML of three shapes that must NOT change (P3: no degree control, the chips form, numerals: no)
// to <dir>/degree-1123-measurements.json (`p3`), to be compared between the build before and after.
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (app.css and plugin-styles.css = styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-triad-degree-1123.ts <dir>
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
  c: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff\ncontrols: tonic, scale, degree${TITLE}`,                 // numerals on (the default): "I · 1st degree" ...
  d: `mode: triad\ntonic: A\nscale: harmonic minor\ndegree: 3\nshow: piano, staff\ncontrols: tonic, scale, degree${TITLE}`,       // the longest labels: "III+ · 3rd degree", "ii° · 2nd degree"
  e: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff\ncontrols: tonic, scale, degree\nnumerals: no${TITLE}`,  // opted out: the plain words as before
  f: `${HEAD}${SHOW}\ncontrols: tonic, scale, instrument${TITLE}`,                                                                        // P3: no degree control
  g: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff, guitar\ncontrols: yes${TITLE}`,                              // P3: chips form
};
const WANT: Record<string, string> = { c: 'I · 1st degree|ii · 2nd degree|iii · 3rd degree|IV · 4th degree|V · 5th degree|vi · 6th degree|vii° · 7th degree', d: 'i · 1st degree|ii° · 2nd degree|III+ · 3rd degree|iv · 4th degree|V · 5th degree|VI · 6th degree|vii° · 7th degree', e: '1st degree|2nd degree|3rd degree|4th degree|5th degree|6th degree|7th degree' };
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


const DEG = (id: string) => `(() => { const s = [...document.querySelectorAll('#blk-${id} select')].find((x) => document.getElementById(x.getAttribute('aria-labelledby'))?.textContent === 'Scale degree'); if (!s) return null; const b = s.getBoundingClientRect(), root = document.querySelector('#blk-${id} .forge-scale').getBoundingClientRect(); return { labels: [...s.options].map((o) => o.textContent), values: [...s.options].map((o) => o.value), picked: s.value, w: b.width, l: b.left, r: b.right, rootL: root.left, rootR: root.right, clipped: s.scrollWidth > s.clientWidth + 1, textFits: (() => { const cs = getComputedStyle(s), c = document.createElement('canvas').getContext('2d'); c.font = cs.font; const widest = Math.max(...[...s.options].map((o) => c.measureText(o.textContent).width)); const own = c.measureText(s.selectedOptions[0].textContent).width; return { widest: Math.round(widest), picked: Math.round(own), selectWidth: Math.round(s.getBoundingClientRect().width) }; })(), titles: s.querySelectorAll('[title]').length + (s.hasAttribute('title') ? 1 : 0) }; })()`;
const out: any = { p3: {} }; const verdicts: Record<string, boolean> = {}; const widthsOf: Record<string, Record<string, number>> = {};
const P3_ONLY = process.env.P3_ONLY === '1';          // one page only (light, 640, padding 12): the innerHTML dump of the P3 shapes, run on the build before and the build after
for (const theme of P3_ONLY ? ['theme-light'] : ['theme-light', 'theme-dark']) {
 for (const pad of P3_ONLY ? [12] : PADS) {
  for (const width of P3_ONLY ? [640] : WIDTHS) {
    if (pad >= 64 && width > 400) continue;
    const key = `${theme.replace('theme-', '')}-${width}${pad === 12 ? '' : `-pad${pad}`}`;
    const p = await openPage({ dir: here, width: width + 40, height: 5200, pageHtml: page(width, theme, pad), routes: {} });
    try {
      await sleep(500);
      for (const [id, src] of Object.entries(SHAPES)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
      await sleep(600);
      const m: any = out[key] = {};
      for (const id of Object.keys(SHAPES)) {
        const x = (m[id] = await p.ev(READ(id)));
        const tag = `${key} ${id}`;
        if (x.error !== undefined) { verdicts[`${tag}: the block draws (${x.error})`] = false; continue; }
        verdicts[`${tag}: ${x.selects.length} selects inside the frame, none clipped; nothing scrolls sideways`] = x.selects.every((s: any) => s.rect.l >= x.root.l - 0.5 && s.rect.r <= x.root.r + 0.5 && !s.clipped) && !x.rootScrolls && !x.barScrolls && !x.page;
        verdicts[`${tag}: no title, no aria-label`] = x.titles === 0 && x.ariaLabels === 0;
        verdicts[`${tag}: select text is legible (worst contrast ${Math.min(...x.selects.map((s: any) => s.contrast)).toFixed(1)}:1, at least 4.5:1)`] = Math.min(...x.selects.map((s: any) => s.contrast)) >= 4.5;
        if (WANT[id]) {
          const d = (m[`${id}-degree`] = await p.ev(DEG(id)));
          verdicts[`${tag}: the options read ${d.labels[2]} ... ${d.labels[6]}`] = d.labels.join('|') === WANT[id] && d.values.join('') === '1234567';
          verdicts[`${tag}: the "Scale degree" select (${Math.round(d.w)} px) is inside the frame and its text is not clipped`] = d.l >= d.rootL - 0.5 && d.r <= d.rootR + 0.5 && !d.clipped && d.titles === 0;
          (widthsOf[`${theme.replace('theme-', '')}${pad === 12 ? '' : ` pad${pad}`} ${id}`] ??= {})[width] = Math.round(d.w);
        }
      }
      // the options UPDATE through the real selects: block c, Note A and Scale harmonic minor (then back): the labels follow and the select stays inside the frame
      const pick = (id: string, name: string, v: string) => p.ev(`(() => { const s = [...document.querySelectorAll('#blk-${id} select')].find((x) => document.getElementById(x.getAttribute('aria-labelledby'))?.textContent === '${name}'); s.value = '${v}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await pick('c', 'Scale', 'harmonic minor'); await pick('c', 'Note', 'A'); await sleep(300);
      const after = (m['c-after-key-change'] = await p.ev(DEG('c')));
      verdicts[`${key} c: after Note A + Scale harmonic minor the options follow the key (${after.labels[2]})`] = after.labels.join('|') === WANT.d && after.picked === '2';
      verdicts[`${key} c: and the select is still inside the frame, not clipped`] = after.l >= after.rootL - 0.5 && after.r <= after.rootR + 0.5 && !after.clipped;
      if (pad === 12 && theme === 'theme-light' && width === 640) for (const id of ['f', 'g', 'e']) out.p3[id] = await p.ev(`document.querySelector('#blk-${id}').innerHTML`);
      if (width === 328 || (width === 800 && pad === 12)) {
        for (const id of ['c', 'd']) {
          const x = m[id]; const y = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`);
          await p.shot(path.join(SHOTS, `degree-1123-${key}-${id}.png`), { x: 0, y, width: width + 40, height: Math.ceil(x.height) + 16 });
        }
      }
      verdicts[`${key}: no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
      m.pageErrors = await p.ev('window.__pageErrors');
    } finally { await p.close?.(); }
  }
 }
}
out.verdicts = verdicts; out.degreeSelectWidths = widthsOf;
fs.writeFileSync(path.join(here, 'degree-1123-measurements.json'), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(widthsOf)) console.log(`WIDTH  ${k}: ${WIDTHS.map((w) => `${w}px ${v[w] ?? '-'}`).join(', ')}`);
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
if (P3_ONLY) { fs.writeFileSync(path.join(here, 'p3.json'), JSON.stringify(out.p3, null, 1)); process.exit(0); }
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
