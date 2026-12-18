// 2026-12-10-1134 (real Chrome, Obsidian's own app.css + the plugin's styles.css, the real forge-scale block, the sound a recording double): the two widgets of `triads/building a triad` (W1 `controls: tonic, scale, instrument`
// + numerals: no; W2 `controls: tonic, scale, instrument, degree`), each WITHOUT and WITH the new `play` token (the `p` shapes), at frame widths 328, 400, 500, 640, 700 (the one the prompt names), 800, light and dark:
//   * the two buttons ("▶ Arpeggio", "▶ Together") sit in the SAME top row as the dropdowns (their tops are in a row the dropdowns use; at 700 px no row is added), nothing leaves the frame, nothing scrolls sideways;
//   * the frame height follows the content (root bottom - bottom of its last child, as 1132 measures it) and the whole block's height before (no `play`) and after (`play`);
//   * a REAL mouse click on "Play together" starts the sound (the recording double sees the triad's three notes at 0 ms), the button says "Stop", a second real click stops it, "Play arpeggio" plays the same notes one after the other, and the end of the plan puts the label back;
//   * P3: the innerHTML of the shapes WITHOUT `play` (and of the chip, fixed, scale, chord, free shapes) is dumped to p3-1134.json; with BEFORE=<dir of the build before> the two dumps are compared byte for byte.
// 2026-12-10-1135: the two widgets are read from the vault note itself (NOTE=<path>, default ~/projects/music-theory/triads/building a triad.md: the wizard's TASK bk put `play` into both `controls:` lines; the "without" baseline is the same block minus that one token); the labels are "▶ Arpeggio" / "▶ Together" (aria-label Play arpeggio / Play together); WIDTHS default 360, 500, 640, 700, 800.
// Usage: node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-triad-play-1134.ts <dir with harness-scale-explorer.js, app.css, plugin-styles.css>      WIDTHS=a,b  THEMES=light  BEFORE=<dir of the build before>
// Build: OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs ; app.css from ~/.forge-mem-evidence/1132/app.css ; plugin-styles.css = styles.css
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const BEFORE = process.env.BEFORE ? JSON.parse(fs.readFileSync(path.join(process.env.BEFORE, 'p3-1134.json'), 'utf8')) : null;
const SHOW = 'show: piano, staff, guitar, mandolin, lute';
const NOTE = process.env.NOTE ?? path.join(process.env.HOME!, 'projects/music-theory/triads/building a triad.md');
const noteBlocks = [...fs.readFileSync(NOTE, 'utf8').matchAll(/```forge-scale\n([\s\S]*?)\n```/g)].map((m) => m[1]);
if (noteBlocks.length !== 2) throw new Error(`expected 2 forge-scale blocks in ${NOTE}, found ${noteBlocks.length}`);
const stripPlay = (src: string) => src.replace(/^(controls:.*?),\s*play\s*$/m, '$1');
const capOf = (src: string) => src.match(/^caption: (.*)$/m)![1];
const CAP1 = capOf(noteBlocks[0]), CAP2 = capOf(noteBlocks[1]);
const SHAPES: Record<string, string> = {
  w1: stripPlay(noteBlocks[0]), w2: stripPlay(noteBlocks[1]), w1p: noteBlocks[0], w2p: noteBlocks[1],
  p3chips: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff, guitar\ncontrols: yes\ntitle: Pick a note, get a triad`,
  p3no: `mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff\ncontrols: no`,
  p3plain: `mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano, staff`,
  p3chord: `mode: chord\ntonic: C\nchord: major\nshow: piano, staff`,
  p3free: `mode: free\nshow: piano, staff`,
  p3scale: `mode: scale\ntonic: C\nscale: major\nshow: piano, staff\ncontrols: yes\ntitle: A title`,
};
const CAPTION: Record<string, string> = { w1: CAP1, w2: CAP2, w1p: CAP1, w2p: CAP2 };
const MAIN = ['w1', 'w2', 'w1p', 'w2p'];
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [360, 500, 640, 700, 800];
const THEMES = (process.env.THEMES ?? 'light,dark').split(',');
const PAD = 12;
const page = (w: number, theme: string) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="${theme}">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:${PAD}px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 2 * PAD}px;min-width:${w - 2 * PAD}px">
${Object.keys(SHAPES).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = (id: string) => `(() => {
  const blk = document.querySelector('#blk-${id}'), root = blk.querySelector('.forge-scale');
  if (!root) return { error: blk.textContent };
  const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const row = root.querySelector('.forge-triad-pickers');
  const items = row ? [...row.children].filter((c) => c.tagName === 'BUTTON' || c.classList.contains('forge-scale-field')) : [];
  const rowsOf = (list) => [...new Set(list.map((e) => Math.round(e.getBoundingClientRect().top / 6)))].length;
  const fields = items.filter((c) => c.tagName !== 'BUTTON'), buttons = items.filter((c) => c.tagName === 'BUTTON');
  const kids = [...root.children].filter((c) => getComputedStyle(c).display !== 'none' && c.getBoundingClientRect().height > 0);
  const contentBottom = Math.max(...kids.map((c) => c.getBoundingClientRect().bottom));
  const rr = r(root);
  return {
    blkHeight: r(blk).h, frameHeight: rr.h, frameGap: rr.b - contentBottom, root: rr,
    rowsFields: rowsOf(fields), rowsAll: rowsOf(items), topRow: row ? r(row) : null,
    buttons: buttons.map((b) => ({ text: b.textContent, mode: b.getAttribute('data-mode'), aria: (document.getElementById(b.getAttribute('aria-labelledby') || '') || {}).textContent || null, ariaLabelAttr: b.getAttribute('aria-label'), rect: r(b), pressed: b.getAttribute('aria-pressed'), title: b.getAttribute('title'), inFrame: b.getBoundingClientRect().left >= rr.l - 0.5 && b.getBoundingClientRect().right <= rr.r + 0.5 })),
    fields: fields.map((f) => r(f)), selectsInFrame: [...root.querySelectorAll('select')].every((s) => s.getBoundingClientRect().left >= rr.l - 0.5 && s.getBoundingClientRect().right <= rr.r + 0.5),
    rootScrolls: root.scrollWidth > root.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth,
    nButtonsInBlock: blk.querySelectorAll('button').length, nPlayInBlock: blk.querySelectorAll('.forge-scale-play').length,
  };
})()`;
const BTN = (id: string, mode: string) => `(() => { const b = document.querySelector('#blk-${id} .forge-triad-pickers .forge-scale-play[data-mode="${mode}"]'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`;
const STATE = (id: string) => `(() => [...document.querySelectorAll('#blk-${id} .forge-triad-pickers .forge-scale-play')].map((b) => b.getAttribute('data-mode') + ':' + b.textContent + ':' + b.getAttribute('aria-pressed')).join(' | '))()`;

const out: any = { p3: {}, cases: {} }; const verdicts: Record<string, boolean> = {};
for (const theme of THEMES) for (const width of WIDTHS) {
  const key = `${theme}-${width}`;
  const p = await openPage({ dir: here, width: width + 40, height: 7000, pageHtml: page(width, `theme-${theme}`), routes: {} });
  try {
    await sleep(500);
    for (const [id, src] of Object.entries(SHAPES)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
    await sleep(1200);
    verdicts[`${key}: nothing sounded on mount (all ${Object.keys(SHAPES).length} blocks mounted, ${await p.ev('window.__sound.plays.length')} plays, ${await p.ev('window.__sound.stops')} stops before any click)`] = (await p.ev('window.__sound.plays.length')) === 0;
    const m: any = out.cases[key] = {};
    for (const id of MAIN) {
      const x = (m[id] = await p.ev(READ(id)));
      if (x.error !== undefined) { if ((BEFORE || process.env.IS_BEFORE) && id.endsWith('p')) { m[id] = { refused: x.error }; continue; } verdicts[`${key} ${id}: the block draws (${x.error})`] = false; continue; }
      const withPlay = id.endsWith('p');
      verdicts[`${key} ${id}: no overflow (selects and buttons inside the frame, nothing scrolls sideways)`] = x.selectsInFrame && !x.rootScrolls && !x.page && x.buttons.every((b: any) => b.inFrame);
      verdicts[`${key} ${id}: the frame follows the content (gap under the last child ${x.frameGap.toFixed(1)} px, 0 to 24)`] = x.frameGap >= -0.5 && x.frameGap <= 24;
      if (withPlay) {
        verdicts[`${key} ${id}: two buttons, "▶ Arpeggio" then "▶ Together" (names Play arpeggio, Play together through aria-labelledby), no title and no aria-label attribute (Obsidian draws a tooltip from either), no third button`] = x.buttons.length === 2 && x.buttons[0].text === '▶ Arpeggio' && x.buttons[1].text === '▶ Together' && x.buttons[0].aria === 'Play arpeggio' && x.buttons[1].aria === 'Play together' && x.buttons.every((b: any) => b.title === null && b.ariaLabelAttr === null) && x.nPlayInBlock === 2;
        verdicts[`${key} ${id}: the buttons are INSIDE the top row (the dropdowns' own container, after the last dropdown; ${x.rowsAll} row(s) with the buttons, ${x.rowsFields} for the dropdowns alone)`] = x.rowsAll >= x.rowsFields && x.rowsAll <= x.rowsFields + 1 && x.buttons.every((b: any) => b.rect.t >= x.topRow.t - 0.5 && b.rect.b <= x.topRow.b + 0.5) && x.buttons[0].rect.t >= Math.max(...x.fields.map((f: any) => f.t)) - 6;
      } else verdicts[`${key} ${id}: no button at all (P3)`] = x.nButtonsInBlock === 0;
    }
    for (const id of ['w1', 'w2']) { const a = m[id], b = m[id + 'p']; if (a && b && !b.refused) m[id + '-heights'] = { without: a.blkHeight, withPlay: b.blkHeight, delta: b.blkHeight - a.blkHeight, rowsWithout: a.rowsFields, rowsWith: b.rowsAll }; }
    if (width === 700 || width === 328) for (const id of ['w1p', 'w2p']) if (!m[id]?.refused) {
      const tag = `${key} ${id}`; const plays0 = await p.ev('window.__sound.plays.length'); const stops0 = await p.ev('window.__sound.stops');
      const playsBase = plays0;
      const WID = (mode: string) => `document.querySelector('#blk-${id} .forge-triad-pickers .forge-scale-play[data-mode="${mode}"]').getBoundingClientRect().width`;
      const pt = await p.ev(BTN(id, 'together')); await sleep(150); const wIdle = await p.ev(WID('together')); await p.click(pt.x, pt.y); await sleep(250); const wPlay = await p.ev(WID('together'));
      verdicts[`${tag}: the button keeps its width while it plays (${wIdle.toFixed(1)} px idle, ${wPlay.toFixed(1)} px saying Stop), so a second click lands on it`] = Math.abs(wIdle - wPlay) < 0.5;
      const s1 = await p.ev(STATE(id)); const pl1 = await p.ev('window.__sound.plays.length'); const ev1 = await p.ev('JSON.stringify(window.__sound.plays[window.__sound.plays.length - 1]?.events.map((e) => [e.midi, e.startMs]))');
      verdicts[`${tag}: a real click on Play together starts the sound (${ev1}) and the button says Stop`] = pl1 === playsBase + 1 && /together:Stop:true/.test(s1) && /arpeggio:▶ Arpeggio:false/.test(s1);
      await p.click(pt.x, pt.y); await sleep(250);
      const s2 = await p.ev(STATE(id)); const pl2 = await p.ev('window.__sound.plays.length'); const st2 = await p.ev('window.__sound.stops');
      verdicts[`${tag}: a second real click stops it (no new play, stop called, label back)`] = pl2 === playsBase + 1 && st2 > stops0 && /together:▶ Together:false/.test(s2);
      const pa = await p.ev(BTN(id, 'arpeggio')); await p.click(pa.x, pa.y); await sleep(250);
      const s3 = await p.ev(STATE(id)); const ev3 = await p.ev('JSON.stringify(window.__sound.plays[window.__sound.plays.length - 1]?.events.map((e) => [e.midi, e.startMs]))');
      const starts = JSON.parse(ev3).map((e: number[]) => e[1]);
      verdicts[`${tag}: Play arpeggio plays the same notes one after the other upward (${ev3}) and says Stop`] = JSON.parse(ev3).length === JSON.parse(ev1).length && starts[0] < starts[1] && starts[1] < starts[2] && /arpeggio:Stop:true/.test(s3);
      await p.ev("window.__fire('end')"); await sleep(150);
      const s4 = await p.ev(STATE(id));
      verdicts[`${tag}: the end of the plan clears the playing state (${s4})`] = /arpeggio:▶ Arpeggio:false/.test(s4) && /together:▶ Together:false/.test(s4);
      const hAfter = await p.ev(READ(id));
      verdicts[`${tag}: playing does not change the block's height (${m[id].blkHeight} to ${hAfter.blkHeight})`] = Math.abs(hAfter.blkHeight - m[id].blkHeight) < 0.5;
      if (width === 700 && theme === 'light') { const t = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`); fs.mkdirSync(path.join(here, 'shots'), { recursive: true }); await p.shot(path.join(here, 'shots', `play-1134-${key}-${id}.png`), { x: 0, y: t, width: width + 40, height: Math.ceil(m[id].blkHeight) + 28 }); }
    }
    if (width === 640 && theme === 'light') for (const id of Object.keys(SHAPES).filter((i) => i !== 'w1p' && i !== 'w2p')) out.p3[id] = await p.ev(`document.querySelector('#blk-${id}').innerHTML`);
    verdicts[`${key}: no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
  } finally { await p.close?.(); }
}
/** the generated ids (Verovio's random ids, the page-global forge-sr-N counter) renumbered by first appearance, so two builds compare on structure and text: nothing else is touched. */
const norm = (h: string): string => { const seen = new Map<string, string>(); const ids = [...h.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]); for (const id of ids) if (!seen.has(id)) seen.set(id, `ID${seen.size}`);
  let o = h; for (const [id, n] of [...seen].sort((a, b) => b[0].length - a[0].length)) o = o.split(id).join(n); return o; };
if (BEFORE) {
  for (const id of Object.keys(out.p3)) verdicts[`P3 ${id}: innerHTML the same as the build before, generated ids renumbered (${(out.p3[id] ?? '').length} chars)`] = norm(out.p3[id] ?? '') === norm(BEFORE.p3?.[id] ?? '~') && (out.p3[id] ?? '').length > 0;
}
out.verdicts = verdicts;
fs.writeFileSync(path.join(here, 'p3-1134.json'), JSON.stringify(out, null, 1));
const bad = Object.entries(verdicts).filter(([, v]) => !v);
for (const key of Object.keys(out.cases)) for (const id of ['w1', 'w2']) { const h = out.cases[key][id + '-heights']; if (h) console.log(`${key} ${id}: block height ${Math.round(h.without)} px without play, ${Math.round(h.withPlay)} px with (delta ${Math.round(h.delta)}); dropdown rows ${h.rowsWithout}, rows with the buttons ${h.rowsWith}`); }
console.log(`${Object.keys(verdicts).length - bad.length}/${Object.keys(verdicts).length} verdicts`);
for (const [k] of bad) console.log('FAIL:', k);
process.exit(bad.length ? 1 : 0);
