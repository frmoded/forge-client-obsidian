// 2026-12-03-1089: the necks of the `forge-scale` block (guitar, mandolin, lute) in REAL Chrome: the plugin's own mountScaleBlock and its real Verovio staff drawer, only the SOUND a test double (entry-scale-explorer.ts), under Obsidian's
// app.css and this repo's styles.css, in the widget a code block builds, at 328, 360, 400, 700 and 800 px. Each verdict can fail:
//   * each neck draws its own courses, named above it (Guitar, Mandolin, Lute) when a mandolin or lute is shown, a guitar alone unnamed
//     (guitar 6, mandolin 4, lute 6; 164, 116, 164 px tall) with the open names of its tuning;
//   * no scrollbar INSIDE a neck vertically; a neck wider than the pane scrolls sideways inside its own scroller only (the page and the block never do); the existing guitar does the same at the same widths (it is the comparison);
//   * triad mode with guitar, mandolin and lute: no error box; a REAL click on the chip vi moves every neck's dots to A C E with A the root; Play together, with the note hooks fired, lights the neck dots of the playing notes;
//   * a REAL click on a mandolin dot sounds that dot's note (the sound double records it); no page errors.
// Writes shots/necks-*.png and necks-measurements.json into <dir>; exits 1 when a verdict is false. Build and run from the client repo root:
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (with app.css and plugin-styles.css = this repo's styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what necks-measure -- node scripts/dev/measure-necks-1089.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const BLOCKS: Record<string, string> = {
  g: 'show: piano, guitar',
  all: 'show: piano, guitar, mandolin, lute',
  triad: 'mode: triad\nshow: piano, staff, guitar, mandolin, lute',
  free: 'mode: free\nshow: piano, mandolin, lute',
};
const page = (w: number) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="theme-light mod-macos">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:12px;box-sizing:border-box"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 24}px;min-width:${w - 24}px">
${Object.keys(BLOCKS).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

const READ = (id: string) => `(() => {
  const blk = document.getElementById('blk-${id}'); const root = blk.querySelector('.forge-scale');
  const pane = document.getElementById('content').getBoundingClientRect();
  if (!root) return { id: '${id}', error: blk.querySelector('.forge-scale-error')?.textContent ?? null };
  const necks = [...root.querySelectorAll('.forge-scale-guitar')].map((n) => {
    const sc = n.querySelector('.forge-guitar-scroller'); const svg = n.querySelector('svg'); const b = n.getBoundingClientRect();
    const dots = [...n.querySelectorAll('g.forge-gdot')];
    return { instrument: n.getAttribute('data-instrument') ?? 'guitar', name: n.querySelector('.forge-scale-neck-name')?.textContent ?? null, lines: n.querySelectorAll('line.forge-guitar-string').length, h: svg.getBoundingClientRect().height,
      open: [...n.querySelectorAll('text.forge-guitar-open-label')].map((t) => t.textContent).join(' '),
      sideways: sc.scrollWidth > sc.clientWidth + 1, vertical: sc.scrollHeight > sc.clientHeight + 1, inPane: b.left >= pane.left - 0.5 && b.right <= pane.right + 0.5,
      pcs: [...new Set(dots.map((d) => +d.getAttribute('data-midi') % 12))].sort((a, c) => a - c), rootPcs: [...new Set(dots.filter((d) => d.classList.contains('is-root')).map((d) => +d.getAttribute('data-midi') % 12))], lit: n.querySelectorAll('g.forge-gdot.is-lit').length, dots: dots.length };
  });
  return { id: '${id}', necks, error: root.querySelector('.forge-scale-error')?.textContent ?? null, rootOverflow: root.scrollWidth > root.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth, readout: root.querySelector('.forge-triad-readout')?.textContent ?? null };
})()`;

const out: any = {};
const verdicts: Record<string, boolean> = {};
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);
for (const width of [328, 360, 400, 700, 800]) {
  const key = `w${width}`;
  const p = await openPage({ dir: here, width, height: 4000, pageHtml: page(width), routes: {} });
  try {
    await sleep(500);
    for (const [id, src] of Object.entries(BLOCKS)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
    await sleep(500);
    const m: any = out[key] = {};
    for (const id of Object.keys(BLOCKS)) m[id] = await p.ev(READ(id));
    const { g, all, triad, free } = m;
    const shape = (n: any[]) => n.map((x) => `${x.instrument}:${x.lines}:${Math.round(x.h)}`).join(' ');
    verdicts[`${key} scale block: three necks ${shape(all.necks)} (guitar 6 lines 164 px, mandolin 4 lines 116 px, lute 6 lines 164 px)`] = shape(all.necks) === 'guitar:6:164 mandolin:4:116 lute:6:164';
    verdicts[`${key} the open names: ${all.necks.map((n: any) => n.open).join(' | ')}`] = all.necks.map((n: any) => n.open).join(' | ') === 'E A D G B E | G D A E | G C F A D G';
    verdicts[`${key} the names above the necks: ${all.necks.map((n: any) => n.name).join(' ')}; the guitar alone has none (${g.necks[0].name})`] = all.necks.map((n: any) => n.name).join(' ') === 'Guitar Mandolin Lute' && g.necks[0].name === null;
    verdicts[`${key} every neck shows C major's seven pitch classes`] = all.necks.every((n: any) => same(n.pcs, [0, 2, 4, 5, 7, 9, 11]));
    verdicts[`${key} no vertical scrollbar inside any neck (${[g, all, triad, free].flatMap((b: any) => b.necks).filter((n: any) => n.vertical).length} with one)`] = [g, all, triad, free].flatMap((b: any) => b.necks).every((n: any) => !n.vertical);
    verdicts[`${key} sideways: the existing guitar ${g.necks[0].sideways ? 'scrolls' : 'does not scroll'} inside its block; the mandolin and lute do the same (${all.necks.map((n: any) => n.sideways).join(' ')}), never wider than the pane`] = all.necks.every((n: any) => n.sideways === g.necks[0].sideways && n.inPane) && g.necks[0].inPane;
    verdicts[`${key} nothing overflows the block or the page`] = [g, all, triad, free].every((b: any) => !b.rootOverflow && !b.page);
    verdicts[`${key} triad mode takes guitar, mandolin and lute: no error box, ${shape(triad.necks)}, the dots are C E G with C the root`] = !triad.error && shape(triad.necks) === 'guitar:6:164 mandolin:4:116 lute:6:164' && triad.necks.every((n: any) => same(n.pcs, [0, 4, 7]) && same(n.rootPcs, [0]));
    verdicts[`${key} free mode draws the mandolin and the lute (${shape(free.necks)})`] = shape(free.necks) === 'mandolin:4:116 lute:6:164';

    // REAL click on the chip vi of the triad block
    const chip = await p.ev(`(() => { const c = document.querySelector('#blk-triad .forge-triad-chip[data-degree="6"]'); c.scrollIntoView({ block: 'center' }); const b = c.getBoundingClientRect(); return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 }; })()`);
    await p.click(chip.x, chip.y); await sleep(400);
    const vi = m.triadVi = await p.ev(READ('triad'));
    verdicts[`${key} a REAL click on the chip vi: "${vi.readout}", every neck's dots are A C E with A the root`] = /^A minor/.test(vi.readout) && vi.necks.every((n: any) => same(n.pcs, [0, 4, 9]) && same(n.rootPcs, [9]));
    // Play together, the hooks fired: the playing notes light on the necks
    const play = await p.ev(`(() => { const b = [...document.querySelectorAll('#blk-triad button')].find((x) => x.textContent === 'Play together'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; })()`);
    await p.click(play.x, play.y); await sleep(200);
    const playMidis = await p.ev(`window.__sound.plays[window.__sound.plays.length - 1].events.map((e) => e.midi)`);
    for (const mi of playMidis) await p.ev(`window.__fire('on', ${mi})`);
    const lit = m.triadLit = await p.ev(READ('triad'));
    verdicts[`${key} a REAL click on Play together plays ${playMidis.join(' ')}; with the hooks fired the necks light ${lit.necks.map((n: any) => n.lit).join('/')} dots`] = playMidis.length === 3 && lit.necks.every((n: any) => n.lit > 0);
    await p.ev(`window.__fire('end')`);
    // REAL click on a mandolin dot of the scale block
    const dot = await p.ev(`(() => { const n = document.querySelector('#blk-all .forge-scale-mandolin'); const sc = n.querySelector('.forge-guitar-scroller'); sc.scrollLeft = 0; n.scrollIntoView({ block: 'center' }); const d = n.querySelector('g.forge-gdot[data-string="3"][data-fret="0"]'); const b = d.getBoundingClientRect(); return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, midi: +d.getAttribute('data-midi') }; })()`);
    const before = await p.ev('window.__sound.plays.length');
    await p.click(dot.x, dot.y); await sleep(200);
    const last = await p.ev(`(() => { const s = window.__sound.plays; return { n: s.length, midis: s[s.length - 1].events.map((e) => e.midi) }; })()`);
    verdicts[`${key} a REAL click on the mandolin's open D course sounds MIDI ${last.midis.join(' ')} (expected ${dot.midi}, D4 = 62)`] = last.n === before + 1 && same(last.midis, [62]) && dot.midi === 62;
    out[key].errors = await p.ev('window.__pageErrors');
    verdicts[`${key} no page errors`] = (out[key].errors ?? []).length === 0;
    if (width === 360 || width === 800) {
      for (const id of ['all', 'triad']) {
        await p.ev(`window.scrollTo(0, 0)`);
        const box = await p.ev(`(() => { const b = document.getElementById('wrap-${id}').getBoundingClientRect(); return { t: b.top + scrollY, h: b.height }; })()`);
        await p.shot(path.join(SHOTS, `necks-${id}-${width}.png`), { x: 0, y: Math.max(0, box.t - 10), width, height: box.h + 20 });
      }
    }
  } finally { p.close(); }
}
fs.writeFileSync(path.join(here, 'necks-measurements.json'), JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
const ok = Object.values(verdicts).every(Boolean);
console.log(`${Object.keys(verdicts).length} verdicts, ${ok ? 'all true' : 'NOT all true'}`);
process.exit(ok ? 0 : 1);
