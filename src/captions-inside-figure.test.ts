// 2026-12-09-1132 (DELIBERATE REVERSAL of the 2026-11-19 decision "the caption lives inside the figure", and of 1129 and 1131): the caption is drawn by the PAGE, under the figure, centred (src/captions-outside-figure-1132.test.ts is the new spec of the files:
// no gadget and no .svg carries a caption of its own). What stays here and still holds: the pure core of the old writer (kept as tested library code: strip and apply are exact inverses), captions.json as the one place the text lives (a gadget, an svg or an image
// as key), apply-captions.mjs (now TAKES a baked caption OUT; --check names the files that still carry one), the heights of the embeds, the shared piano voice block and the score figures' offsets. The tests whose subject was "the file carries the block" are rewritten to say the opposite.
// 2026-11-19-0940 - the CAPTION LIVES INSIDE THE FIGURE, in the style of the loudness graphs (notes/resources/images/loudness_soft.svg), for every figure of captions.json (the vault's one mapping file: key = the vault path of a gadget .html or an
// image .svg; value = { title, line }). Pinned here: the pure core (the seed from an italic line, the identical gadget block, the two <text> lines of an .svg and the viewBox that grows to hold them, strip and apply are exact inverses, applying twice is
// applying once); that the committed files carry exactly what the script writes (`apply-captions.mjs --check`); that the block is byte-identical in every captioned gadget but for its two texts; that its type is the loudness reference's; that no note keeps
// the italic line a caption was seeded from; that every embed of one file carries ONE height; that the score figures of scales/ and intervals/ share one left offset; and that the two gadget generators reproduce the captioned files. How tall each captioned
// gadget is, that the block is last in the body at the right size and that no row of an .svg is cropped was measured in real Chrome by scripts/dev/measure-captions.mjs (retired 2026-12-14-1150: the caption is drawn below the figure now, measure-figures-1132.mjs measures that).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

import * as C from '../scripts/dev/caption-core.mjs';
import { readCaptions, applyCaptionsTo } from '../scripts/dev/apply-captions.mjs';
import { MERGED, sameLine } from '../scripts/dev/make-widget-partition.mjs';
import { EMBED_CAPTION_MAX } from './html-embed-view-core.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const captions = readCaptions(VAULT) as Record<string, { title: string; line: string }>;
const read = (rel: string): string => fs.readFileSync(path.join(VAULT, rel), 'utf8');
const GADGETS = Object.keys(captions).filter((f) => f.endsWith('.html')), FIGURES = Object.keys(captions).filter((f) => f.endsWith('.svg'));
const walkMd = (dir: string): string[] => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkMd(`${dir}/${e.name}`) : e.name.endsWith('.md') ? [`${dir}/${e.name}`] : []));
const CHAPTERS = ['intervals', 'scales', 'circle_of_fifths'];

// ---- the seed ------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('the seed: the title is the text before the first colon, the line is the rest with a capital and no final full stop; no colon: the first five words and the whole sentence', () => {
  assert.deepEqual(C.seedFromItalic('Scale player: pick a home note and a scale, press Play, and see and hear it on the keys and the staff.'), { title: 'Scale player', line: 'Pick a home note and a scale, press Play, and see and hear it on the keys and the staff' });
  assert.deepEqual(C.seedFromItalic('C major: the white keys from C to C, no sharps or flats.'), { title: 'C major', line: 'The white keys from C to C, no sharps or flats' });
  assert.deepEqual(C.seedFromItalic('Click two keys to see the gap between them as whole steps and half steps.'), { title: 'Click two keys to see', line: 'Click two keys to see the gap between them as whole steps and half steps' });
  assert.deepEqual(C.seedFromItalic('*Ear exercise: a: b.*'), { title: 'Ear exercise', line: 'A: b' }, 'only the FIRST colon splits; the asterisks are not part of the text');
  assert.deepEqual(C.seedFromItalic('Two words.'), { title: 'Two words.', line: 'Two words' });
  assert.equal(C.seedFromItalic(': starts with a colon.').title, ': starts with a colon.', 'a colon in the first place is not a title separator: the title is never empty');
});

// ---- the gadget block -----------------------------------------------------------------------------------------------------------------------------------------------------------
const DOC = '<!DOCTYPE html>\n<html><head><title>t</title><style>body{margin:0}</style></head>\n<body>\n<div class="wrap">x</div>\n<script>\nvar a = "<b>";\n</script>\n</body></html>\n';
test('a gadget gets the block right before the first <script> of the body (the bottom of the visible page); without a script, before </body>; texts are escaped', () => {
  const out = C.applyGadgetCaption(DOC, { title: 'A & B', line: 'say "<hi>"' });
  assert.ok(out.indexOf(C.GADGET_BEGIN) > out.indexOf('<div class="wrap">') && out.indexOf(C.GADGET_END) < out.indexOf('<script>'));
  assert.match(out, /<div class="t">A &amp; B<\/div><div class="l">say &quot;&lt;hi&gt;&quot;<\/div>/);
  assert.deepEqual(C.gadgetCaptionOf(out), { title: 'A & B', line: 'say "<hi>"' }, 'the texts round-trip');
  const noScript = C.applyGadgetCaption('<html><body><p>x</p></body></html>', { title: 'T', line: 'L' });
  assert.ok(noScript.indexOf(C.GADGET_END) < noScript.indexOf('</body>'));
  assert.throws(() => C.applyGadgetCaption('<p>no body</p>', { title: 'T', line: 'L' }));
  assert.throws(() => C.applyGadgetCaption(DOC, { title: '', line: 'L' }));
});
test('apply twice is apply once; strip is the exact inverse; a new caption replaces the old one; no caption removes it', () => {
  const cap = { title: 'T', line: 'L' }, once = C.applyGadgetCaption(DOC, cap);
  assert.equal(C.applyGadgetCaption(once, cap), once, 'idempotent');
  assert.equal(C.stripGadgetCaption(once), DOC, 'strip gives the original bytes back');
  const other = C.applyGadgetCaption(once, { title: 'T2', line: 'L2' });
  assert.equal((other.match(/caption BEGIN/g) ?? []).length, 1); assert.equal(C.stripGadgetCaption(other), DOC);
  assert.equal(C.applyGadgetCaption(once, null), DOC);
  assert.equal(C.stripGadgetCaption(DOC), DOC, 'no-op stays no-op');
  assert.throws(() => C.stripGadgetCaption('<!-- caption BEGIN --> no end'), /END marker/);
});
test('the block carries the loudness graphs\' type: 15 px / 600 / #2B2B2B title, 12 px / #555555 line, the same font stack, left aligned, a 12 px gap above', () => {
  const ref = fs.readFileSync(path.join(VAULT, 'notes/resources/images/loudness_soft.svg'), 'utf8');
  const title = /<text [^>]*font-size="(\d+)"[^>]*fill="(#\w+)"[^>]*text-anchor="start" font-weight="(\d+)">Soft: small amplitude/.exec(ref)!, line = /<text [^>]*font-size="(\d+)" fill="(#\w+)" text-anchor="start">The same 440 Hz tone/.exec(ref)!;
  assert.deepEqual([+title[1], title[2], +title[3]], [C.TITLE_PX, C.TITLE_FILL, 600]); assert.deepEqual([+line[1], line[2]], [C.LINE_PX, C.LINE_FILL]);
  assert.match(ref, new RegExp(`font-family="${C.CAPTION_FONT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`), 'the reference\'s font stack');
  const b = C.gadgetBlock({ title: 'T', line: 'L' });
  assert.match(b, /\.fig-cap \{ margin: 12px 0 0;/); assert.match(b, /text-align: left/); assert.ok(b.includes(C.CAPTION_FONT));
  assert.match(b, /\.fig-cap \.t \{ font-size: 15px; line-height: 19px; font-weight: 600; color: #2B2B2B; \}/);
  assert.match(b, /\.fig-cap \.l \{ font-size: 12px; line-height: 17px; margin-top: 2px; color: #555555; \}/);
  assert.doesNotMatch(b, /hover|title=|aria-label|forge/i, 'no hover, no tooltip, no Forge word');
});

// ---- an .svg figure -------------------------------------------------------------------------------------------------------------------------------------------------------------
const SCORE = '<svg xmlns="http://www.w3.org/2000/svg" version="1.2" width="65.17mm" height="16.40mm" viewBox="12.7264 3.1243 37.0877 9.3333">\n<g><line x1="0" y1="0" x2="1" y2="0"/></g>\n</svg>\n';
test('an .svg gets the two lines under the drawing and a viewBox that grows to hold them (nothing is cropped); the size attributes grow in proportion; the type is converted to the picture\'s unit once', () => {
  const cap = { title: 'C major', line: 'The white keys from C to C, no sharps or flats' };
  const out = C.applySvgCaption(SCORE, cap), L = C.svgCaptionLayout(SCORE, cap);
  const vb = /viewBox="([^"]+)"/.exec(out)![1].split(' ').map(Number);
  assert.equal(vb[0], 12.7264, 'the left edge does not move'); assert.equal(vb[1], 3.1243);
  assert.ok(vb[2] >= 360 / L.k - 1e-3, 'at least 360 px wide: the line fits'); assert.ok(vb[3] > 9.3333);
  const ys = [...out.matchAll(/<text [^>]*y="([\d.]+)"/g)].map((m) => +m[1]);
  assert.equal(ys.length, 1 + L.rows.length); assert.ok(ys[0] > 3.1243 + 9.3333, 'the title is below the drawing'); assert.ok(ys.every((y, i) => i === 0 || y > ys[i - 1]) && Math.max(...ys) < vb[1] + vb[3], 'every row is inside the box');
  const px = (n: number): number => n * L.k;
  const sizes = [...out.matchAll(/font-size="([\d.]+)"/g)].map((m) => px(+m[1]));
  assert.ok(Math.abs(sizes[0] - 15) < 0.01 && sizes.slice(1).every((s) => Math.abs(s - 12) < 0.01), `15 px and 12 px in the picture's unit: ${sizes}`);
  assert.ok(Math.abs(px(ys[1] - ys[0]) - 19) < 0.01, 'the line is 19 px under the title (as the loudness graphs)');
  const w = parseFloat(/ width="([\d.]+)mm"/.exec(out)![1]), h = parseFloat(/ height="([\d.]+)mm"/.exec(out)![1]);
  assert.ok(Math.abs(w / vb[2] - 65.17 / 37.0877) < 0.001 && Math.abs(h / vb[3] - 16.4 / 9.3333) < 0.001, 'one unit is still the same size: the drawing is not scaled');
  assert.match(out, /x="12\.7264"/, 'left aligned at the drawing\'s left edge');
  assert.match(out, /fill="#2B2B2B"[^>]*font-weight="600"/); assert.match(out, /fill="#555555"/);
});
test('an .svg: apply twice is apply once, strip gives the original bytes back, a long line wraps into rows that each fit the width, no caption removes it', () => {
  const cap = { title: 'G major', line: 'The same recipe from G; the seventh note is F-sharp, shown here as a sharp sign on the staff' };
  const once = C.applySvgCaption(SCORE, cap);
  assert.equal(C.applySvgCaption(once, cap), once); assert.equal(C.stripSvgCaption(once), SCORE); assert.equal(C.applySvgCaption(once, null), SCORE);
  assert.equal(C.stripSvgCaption(SCORE), SCORE, 'no-op stays no-op');
  const L = C.svgCaptionLayout(SCORE, cap); assert.ok(L.rows.length >= 2, 'a 92-character line wraps in 360 px');
  const maxPx = L.wUnits * L.k; for (const r of L.rows) assert.ok(r.length * C.LINE_PX * C.CHAR_EM <= maxPx + 1, `${r}: fits the width by the conservative estimate`);
  assert.deepEqual(C.svgCaptionOf(once), { title: 'G major', line: cap.line }, 'the rows read back as the one line');
  assert.deepEqual(C.wrapWords('aaa bbb ccc', 7), ['aaa bbb', 'ccc']); assert.deepEqual(C.wrapWords('toolongword x', 3), ['toolongword', 'x']); assert.deepEqual(C.wrapWords('', 5), []);
});
test('an .svg with a unit other than mm, and a wide drawing, keep their size (the box grows only downward when the drawing is already wide enough)', () => {
  const wide = '<svg width="620" height="300" viewBox="0 0 620 300"><rect/></svg>\n';
  const out = C.applySvgCaption(wide, { title: 'T', line: 'short' }); const vb = /viewBox="([^"]+)"/.exec(out)![1].split(' ').map(Number);
  assert.equal(vb[2], 620); assert.ok(vb[3] > 300); assert.match(out, / width="620"/); assert.equal(C.stripSvgCaption(out), wide);
});

// ---- the vault -----------------------------------------------------------------------------------------------------------------------------------------------------------------
// ---- 2026-11-23-1021: a figure with its own PANEL (a solid rect at the origin behind everything: the wheel, for Obsidian's dark mode) ------------------------------------------------------------------------------
const PANELLED = '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="600" height="600" viewBox="0 0 600 600">\n<rect x="0" y="0" width="600" height="600" rx="10" ry="10" fill="#fdfcfa"/>\n<g><line x1="0" y1="0" x2="1" y2="0"/></g>\n</svg>\n';
const panelOf = (svg: string): { w: number; h: number } => { const m = /<rect x="0" y="0" width="([\d.]+)" height="([\d.]+)"/.exec(svg)!; return { w: +m[1], h: +m[2] }; };
test('a figure with a PANEL: the panel grows with the canvas, to the new viewBox (one row or wrapped rows), and strip gives the panel back its size: strip(apply(x)) is x and apply twice is apply once', () => {
  for (const line of ['Twelve keys, a fifth apart', 'Twelve keys, a fifth apart, closing into a ring that goes round and round and round again until the line has to wrap onto a second row']) {
    const cap = { title: 'The circle of fifths', line }; const out = C.applySvgCaption(PANELLED, cap);
    const vb = /viewBox="([^"]+)"/.exec(out)![1].split(' ').map(Number); const p = panelOf(out);
    assert.equal(p.h, vb[3], 'the panel is as tall as the canvas: no transparent strip under the caption'); assert.equal(p.w, vb[2]);
    assert.ok(vb[3] > 600, 'the canvas grew'); assert.equal(C.stripSvgCaption(out), PANELLED); assert.equal(C.applySvgCaption(out, cap), out);
  }
  assert.ok(C.svgCaptionLayout(PANELLED, { title: 'T', line: 'x '.repeat(80) }).rows.length >= 2, 'the long line wraps');
  const wrapped = C.applySvgCaption(PANELLED, { title: 'T', line: 'word '.repeat(60) }), one = C.applySvgCaption(PANELLED, { title: 'T', line: 'short' });
  assert.ok(panelOf(wrapped).h > panelOf(one).h, 'a wrapped caption makes the panel taller than a one-row caption');
});
test('a figure with a PANEL gives the caption a left inset of 12 px (the caption would touch the panel\'s edge); a figure without a panel keeps the caption at the drawing\'s left edge, as ever', () => {
  const cap = { title: 'T', line: 'short' };
  const withPanel = C.applySvgCaption(PANELLED, cap); const xs = [...withPanel.matchAll(/<text [^>]*x="([\d.]+)"/g)].map((m) => +m[1]);
  assert.deepEqual(xs, [12, 12], '12 px at 1 unit a pixel: the title and the line');
  const plain = C.applySvgCaption('<svg width="600" height="600" viewBox="0 0 600 600"><g/></svg>\n', cap); assert.deepEqual([...plain.matchAll(/<text [^>]*x="([\d.]+)"/g)].map((m) => +m[1]), [0, 0]);
  const mm = C.applySvgCaption(PANELLED.replace('width="600" height="600"', 'width="100mm" height="100mm"'), cap); const k = C.pxPerUnit(PANELLED.replace('width="600" height="600"', 'width="100mm" height="100mm"'));
  assert.ok(Math.abs(+[...mm.matchAll(/<text [^>]*x="([\d.]+)"/g)][0][1] * k - 12) < 0.01, 'the inset is 12 px in the picture\'s own unit');
});
test('captions.json: every key is a file of the vault, a gadget or an image, with a title and a line; sorted keys', () => {
  assert.ok(Object.keys(captions).length >= 19);
  // 2026-12-09-1132 (deliberate): an image (the Coltrane and Diletsky pictures) has an entry too, so a key may end .jpg or .png
  for (const [k, v] of Object.entries(captions)) { assert.ok(fs.existsSync(path.join(VAULT, k.split('#')[0]!)), `${k} exists`); assert.match(k, /\.(html(#\S+)?|svg|jpg|png)$/);          // 2026-12-29-1318 (deliberate): a page may stand with settings
    assert.ok(v.title.trim() && v.line.trim(), k); assert.doesNotMatch(v.line, /\.$/, `${k}: no final full stop (the seed dropped it)`); }
  assert.deepEqual(Object.keys(captions), [...Object.keys(captions)].sort(), 'the keys are sorted: a diff of the file reads');
});
test('the committed figures carry exactly what the script writes (apply-captions --check, which now means: NO baked caption), through the real command', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/apply-captions.mjs'), '--check', '--vault', VAULT], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /0 differ/);
  assert.equal(applyCaptionsTo(VAULT, { check: true }).changed.length, 0);
});
test('--check is not vacuous: a gadget that carries a baked caption (the old form) is named and the command exits 1; the write takes it out', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-check-'));
  try {
    const f = GADGETS[0]; fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true });
    fs.writeFileSync(path.join(tmp, f), C.applyGadgetCaption(read(f), captions[f])); fs.writeFileSync(path.join(tmp, 'captions.json'), JSON.stringify({ [f]: captions[f] }));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/apply-captions.mjs'), '--check', '--vault', tmp], { encoding: 'utf8' });
    assert.equal(r.status, 1); assert.ok(r.stdout.includes(f), r.stdout);
    const w = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/apply-captions.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(w.status, 0);
    assert.equal(fs.readFileSync(path.join(tmp, f), 'utf8'), read(f), 'the write takes it out');
    fs.writeFileSync(path.join(tmp, 'captions.json'), JSON.stringify({ 'gone.html': captions[f] })); assert.equal(spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/apply-captions.mjs'), '--check', '--vault', tmp], { encoding: 'utf8' }).status, 1, 'a missing file is a failure too');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
test('no captioned gadget carries a block any more (2026-12-09-1132, deliberate): nothing between the markers, no .fig-cap, and nothing of the old block left behind (the file is what stripGadgetCaption leaves)', () => {
  for (const f of GADGETS) { const h = read(f); assert.equal(C.gadgetCaptionOf(h), null, f); assert.equal(C.gadgetBlockShape(h), null, `${f}: no block`); assert.doesNotMatch(h, /caption BEGIN|class="fig-cap"/, f); assert.equal(C.stripGadgetCaption(h), h, `${f}: already clean`); }
});
test('the figures: no .svg carries caption rows any more and each keeps its own viewBox; the piano voice block of the Scales player is still the one the other files copy', () => {
  for (const f of FIGURES) { const s = read(f); assert.equal(C.svgCaptionOf(s), null, f); assert.doesNotMatch(s, /caption BEGIN|caption-box/, f); assert.equal(C.stripSvgCaption(s), s, `${f}: already clean`); }
  const player = read('scales/resources/html/scale_player.html'), block = (h: string): string => { const a = h.indexOf('  // ==== piano voice BEGIN'), e = h.indexOf('  // ==== piano voice END'); return h.slice(a, h.indexOf('\n', e)); };
  for (const f of ['scales/resources/html/scale_build_major.html', 'circle_of_fifths/resources/html/circle_of_fifths.html']) assert.equal(block(read(f)), block(player), `${f}: the piano voice block is byte-identical to the player's`);
});
test('the score figures of scales/ and intervals/ start at the same left offset (the C major figure had 8.5 units of blank space at its left; G and F had none)', () => {
  const xs: Record<string, number> = {};
  for (const d of ['scales/resources/images', 'intervals/resources/images']) { const dir = path.join(VAULT, d); if (!fs.existsSync(dir)) continue; for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.svg'))) xs[`${d}/${f}`] = C.parseSvgBox(read(`${d}/${f}`)).vb[0]; }
  assert.ok(Object.keys(xs).length >= 3, JSON.stringify(xs)); const v = Object.values(xs); assert.ok(Math.max(...v) - Math.min(...v) <= 0.5, `the viewBox left edges: ${JSON.stringify(xs)}`);
  const c = C.stripSvgCaption(read('scales/resources/images/c_major_scale.svg')), g = C.stripSvgCaption(read('scales/resources/images/g_major_scale.svg'));
  assert.equal(C.parseSvgBox(c).vb[0], C.parseSvgBox(g).vb[0]); assert.equal(C.parseSvgBox(c).height, C.parseSvgBox(g).height, 'the same height');
  assert.ok(Math.abs(C.pxPerUnit(c) - C.pxPerUnit(g)) < 0.01, 'the same scale: the staves are the same size');
});
// ---- the notes -------------------------------------------------------------------------------------------------------------------------------------------------------------------
type Fig = { note: string; line: number; figure: string; below: string | null; own: boolean };
function figuresOf(note: string): Fig[] {
  const lines = read(note).split('\n'), out: Fig[] = [];
  for (let i = 0; i < lines.length; i++) {
    let figure: string | null = null, end = i, own = false;          // own: the block brings the caption of this one embed (its `caption:` line, 1131), as every locked score of the wizard's 467 does
    if (lines[i].trim() === '```html-embed') { figure = lines[i + 1].trim(); end = i + 1; while (end < lines.length && lines[end].trim() !== '```') { if (/^caption:\s*\S/.test(lines[end])) own = true; end++; } if (!own) figure = figure.replace(/(\.html)#.*$/, '$1'); }
    else { const m = /^!\[\[([^\]|]+\.svg)(\|[^\]]*)?\]\]\s*$/.exec(lines[i]); if (m) figure = m[1]; }
    if (!figure) continue; let j = end + 1; while (j < lines.length && lines[j].trim() === '') j++;
    out.push({ note, line: j + 1, figure, below: j < lines.length && /^\*[^*].*\*$/.test(lines[j].trim()) ? lines[j].trim() : null, own });
  }
  return out;
}
// 2026-12-23-1244 (deliberate): the write-the-scale widget (1235) has a caption now, so the list 1239 made for it is empty; a figure without a caption is listed here by full path, and the list is checked in both directions.
// 2026-12-28-1314 (deliberate, A KNOWN GAP, not a wish): the wizard's task 471 put the interval widget's line `#tab=explore&locked&steps` where whole_half_steps.html stood in `interval notation and jargon`; that page's caption came from captions.json and the list of 1304 did not say so, so the figure has none now.
// The wizard's next task adds a `caption:` line to the block. Then this list goes red ("no note of the chapters shows it") on purpose: the drain that syncs that commit empties it again.
const NO_CAPTION: string[] = ['music_instruments/resources/html/interval_widget.html'];
const chapterFigures = CHAPTERS.flatMap((c) => walkMd(c)).flatMap(figuresOf);
test('no note of the three chapters keeps the italic line a caption was seeded from (the caption is inside the figure now); every figure of those chapters has a caption', () => {
  // 2026-11-20-1002 (deliberate): the floor moves from 23 to 22 figures. The wizard's edit of circle_of_fifths/Circle of fifths.md (vault 1b18279, carried in 0.11.116) took the chapter's intro wheel embed out ("Try it: click a key on the wheel"); the wheel is still embedded in building the circle of fifths, and every remaining figure still has its caption. The floor only guards against a walk that finds nothing.
  // 2026-12-09-1129 (deliberate): the floor moves from 22 to 21 figures. The two deleted notes (`fun with the fifths`, `which keys are close`, the wizard's TASK ba) carried the explorer and the neighbours and hear-the-distance exercises; every remaining figure still has its caption.
  assert.ok(chapterFigures.length >= 21, `${chapterFigures.length} figures`);
  for (const f of NO_CAPTION) { assert.ok(!(f in captions), `${f} has a caption now: take it off NO_CAPTION`); assert.ok(chapterFigures.some((x) => x.figure === f), `${f} is on NO_CAPTION but no note of the chapters shows it`); }
  for (const f of chapterFigures) {
    if (NO_CAPTION.includes(f.figure) || f.own) continue;
    assert.ok(f.figure in captions, `${f.note}: ${f.figure} has no entry in captions.json`);
    if (f.below) { const seed = C.seedFromItalic(f.below.slice(1, -1)), cap = captions[f.figure]; assert.ok(!(seed.title === cap.title && seed.line === cap.line), `${f.note}:${f.line}: the italic line under ${f.figure} is the one the caption was seeded from`); }
  }
});
// 2026-11-30-1067za (deliberate): the driver had three notes removed (the wizard's TASK ad), and with them the only embeds of these two drills. The files STAY in the vault (nothing is lost; a later note may use them), so they are listed here, by full
// path, as intentionally unembedded. The list is checked in both directions: any OTHER captioned gadget embedded nowhere fails, and a listed file that is embedded again, or is no longer a captioned gadget, fails until its line is removed.
// 2026-12-09-1129 (deliberate): the driver had `fun with the fifths` and `which keys are close` deleted (the wizard's TASK ba, 2026-12-08, R2 and R3), and with them the only embeds of `circle_exercise_neighbours.html` and `circle_exercise_hear_distance.html`. Both files STAY in the vault (nothing is lost; a later note may use them); they join the list. The explorer `circle_of_fifths.html` is still embedded (triads in a key, triads and the circle of fifths), so it does not. // 2026-12-17-1182: `triads in a key` was merged into `names for triads` (no explorer there); the explorer is still embedded, in `walking the circle of fifths` (746), so it still does not join the list.
// 2026-12-10-1139 (deliberate): the FREE progression gadget is new and NOT YET embedded: the prompt forbids note edits (A4) and the wizard's TASK for the two-section `what a progression is` note embeds it after the FEEDBACK. When that
// embed lands this list goes red ("listed as unembedded but embedded") on purpose: the drain that syncs the wizard's commit removes this one entry. (Removed in 1140: the wizard embedded it in `what a progression is`, vault 7d51d04.)
// 2026-12-14-1149 (deliberate): the AUGMENTED-ring exercise (circle_exercise_augmented_ring.html) was new and not yet embedded when it was added (the prompt forbade note edits; the wizard's TASK embedded it after the FEEDBACK, and the drain that synced the wizard's commit removed its entry here). (Removed in 1151: the wizard embedded it in the note then called `building the outer ring (augmented triads)`, 405, vault 0.11.185; since 1159 the note is `building the outer ring of the circle`.)
// 2026-12-10-1140 (deliberate): the explorer VARIANT with the diminished ring is new and NOT YET embedded (three notes embed the explorer, so the ring is a variant file and no note is edited); the wizard's TASK puts it in
// `triads and the circle of fifths`. When that embed lands this list goes red on purpose: the drain that syncs the wizard's commit removes this entry. (Removed in 1141: the wizard embedded it in `triads and the circle of fifths`, 746, vault 6491006.)
// 2026-12-15-1157 (deliberate): the INSTRUMENTS widget (music_instruments/resources/html/instruments.html) is new and NOT YET embedded: the prompt forbids note edits; the wizard merges the guitar, lute, mandolin and piano notes onto it afterwards. When that embed lands this list goes red on purpose: the drain that syncs the wizard's commit removes this entry. (Removed in 1160: the wizard embedded it in `fretted instruments` and in `piano`, 414, vault 17f2029.)
// 2026-12-16-1160 (deliberate): the wizard's batch bx merged the notes guitar, lute and mandolin into `fretted instruments`, so guitar_fretboard.html and the old mandolin widget were embedded in no note any more (lute_fretboard.html and piano_keyboard.html still are). guitar_fretboard.html stays (it is the registered input widget of exercises/guitar_play_smoke) and stays listed here; 2026-12-16-1161 retired the old mandolin widget (file, captions.json entry and this line gone).
// 2026-12-18-1195 (deliberate): the four circle exercises leave the list: the wizard embedded them in the new note `practicing the circle` at 284, 597, 509 and 654 (the numbers of 1194; vault cc29d21), synced in this drain. One entry is left, so the control below uses it twice (`b = a`).
// 2026-12-23-1243 (deliberate): the four pages of the triad and chord player are new and NOT YET embedded (the prompt forbids note edits); a wizard task swaps the four `forge-scale` blocks of `building a triad`, `hearing triads` and `the three jobs of a chord` for them. When those embeds land this list goes red on purpose: the drain that syncs the wizard's commit removes the four entries.
// 2026-12-28-1314 (deliberate): the wizard's tasks 470 to 472 put the lines of merged-pages.json (1303 to 1310) where 20 old pages stood. An old page may be in no teaching note ONLY when the line that stands for it is in one; both the file and its captions.json entry stay until a prompt retires them.
const LINES = walkMd('.').filter((n) => !/^\.\/(\.|widgets\/)/.test(n)).flatMap((n) => [...read(n).matchAll(/^```html-embed\n([^\s#]+)(#\S*)?$/gm)].map((m) => ({ page: m[1], hash: m[2] ?? '' })));
// 2026-12-28-1317 (deliberate): the twelve tuning pages went to the tuning keyboard (1308) and are lines of the Instruments widget now; until the wizard has switched the lessons again, the keyboard's line speaks for the widget's.
const asInstrument = (l: { page: string; hash: string }): { page: string; hash: string } => (l.page === 'tuning/resources/html/tuning_keyboard.html' ? { page: 'music_instruments/resources/html/instruments.html', hash: `#instrument=piano&${l.hash.slice(1)}` } : l);
const SWITCHED = [...MERGED].filter(([old, line]) => old in captions && !LINES.some((l) => l.page === old) && LINES.some((l) => sameLine(l, line) || sameLine(asInstrument(l), line))).map(([old]) => old);
const UNEMBEDDED = ['music_instruments/resources/html/guitar_fretboard.html', ...SWITCHED];          // 2026-12-23-1244 (deliberate): the wizard's TASK cp embedded the four triad and chord pages of 1243, so they leave the list; 2026-12-09-1132 (deliberate): the wizard embedded the three progression-wheel gadgets (jobs, play and reorder, cadences) in the notes this sync carries, so they leave the list;          // 2026-12-09-1130 (deliberate): + the three new progression-wheel gadgets (jobs, play and reorder, cadences) until the wizard embeds them in `the three jobs of a chord`, `what a progression is` and `how a progression ends`; - A progression on the wheel: the wizard's TASK bc embedded it in `walking the circle of fifths` (780), which this sync carries, so its entry would fail the other way. 2026-12-08-1128 (deliberate): - A progression on the wheel is an asset only until the wizard embeds it in `walking the circle of fifths` (the TASK that follows 1128); that commit DELETES this entry (the guard fails the other way, "listed as unembedded but embedded", while it stays) and puts the embed height (775) after the path. 2026-12-04-1103 (deliberate): - Build the triads of a key and Build a triad: the wizard's TASK aq wrote them as html-embed blocks (426, 467; music-theory 2fbb432, 2a86a28). 2026-12-04-1099 (deliberate): - Play and name the triad: the wizard embedded it in `hearing triads` (```html-embed, 320, 36a01fc). Build the triads of a key and Build a triad STAY: `triads of a key` and `four kinds of triad` carry them as `![[...html|426]]` / `![[...html|467]]`, a form no other note uses and no html-embed block reads, so this test still sees them embedded nowhere; they come off when the wizard writes them as ```html-embed blocks.          // 2026-12-03-1092 (deliberate): + Build a triad, until the wizard embeds it in `four kinds of triad`. 2026-12-03-1091 (deliberate): + Build the triads of a key, until the wizard embeds it in `triads/triads of a key`. 2026-12-03-1088 (deliberate): Play and name the triad is built before the wizard embeds it in `hearing triads` (the notes are the wizard's): remove this line when the embed lands (this test then fails until it is removed)          // 2026-12-02-1079 (deliberate): the timeline's line (1077: built before its note embeds it) is removed: the wizard embedded it in `history of the circle` (34e2f76)
function embedProblems(gadgets: string[], heights: Map<string, Set<number>>, unembedded: string[]): string[] {
  const problems = unembedded.filter((f) => !gadgets.includes(f)).map((f) => `${f}: listed as unembedded but not a captioned gadget`);
  for (const f of gadgets) {
    const set = heights.get(f);
    if (unembedded.includes(f)) { if (set) problems.push(`${f}: listed as unembedded but embedded`); continue; }
    if (!set) problems.push(`${f}: embedded nowhere`);
    else if (set.size !== 1) problems.push(`${f}: one height in every note, got ${[...set]}`);
    else if (!([...set][0] >= 150)) problems.push(`${f}: height ${[...set][0]}`);
  }
  return problems;
}
test('every embed of one file carries ONE height (the same in every note), and one that fits the caption: at least the file\'s own content height plus the caption block', () => {
  const heights = new Map<string, Set<number>>();
  for (const note of walkMd('.').filter((n) => !/^\.\/(\.|widgets\/)/.test(n))) {          // 2026-12-24-1274 (deliberate): the partition widgets/ shows every page, this test is about the notes that teach; its heights equal theirs (scripts/make-widget-partition-1274.test.mjs)
    const lines = read(note).split('\n'); for (let i = 0; i < lines.length; i++) if (lines[i].trim() === '```html-embed') { const set = heights.get(lines[i + 1].trim()) ?? new Set<number>(); set.add(Number(lines[i + 2])); heights.set(lines[i + 1].trim(), set); } }
  assert.ok(GADGETS.length >= 20, `${GADGETS.length} gadgets: the list is not empty`);
  assert.deepEqual(embedProblems(GADGETS, heights, UNEMBEDDED), []);
  for (const f of UNEMBEDDED) assert.ok(fs.existsSync(path.join(VAULT, f)), `${f} stays in the vault`);
  assert.ok(SWITCHED.length >= 20, `${SWITCHED.length} pages whose line has taken their place`);
  // the control: the same walk with one more gadget that no list names, and each way a listed line can go stale
  const [a, b = a] = UNEMBEDDED, extra = 'circle_of_fifths/resources/html/circle_exercise_synthetic.html';
  assert.deepEqual(embedProblems([...GADGETS, extra], heights, UNEMBEDDED), [`${extra}: embedded nowhere`]);
  assert.deepEqual(embedProblems(GADGETS, new Map([...heights, [a, new Set([600])]]), UNEMBEDDED), [`${a}: listed as unembedded but embedded`]);
  assert.deepEqual(embedProblems(GADGETS.filter((f) => f !== b), heights, UNEMBEDDED), [`${b}: listed as unembedded but not a captioned gadget`]);
  assert.deepEqual(embedProblems(GADGETS, heights, UNEMBEDDED.filter((f) => f !== b)), [`${b}: embedded nowhere`]);          // 2026-12-02-1079: the list holds two again; 2026-12-09-1129: five
});
test('no caption written in a note is longer than the page draws: over the limit the reader sees a red box in place of the widget (2026-12-28-1307a: six were, 124 to 137 characters)', () => {
  let n = 0; const long = walkMd('.').filter((f) => !/^\.\/\./.test(f)).flatMap((f) => [...read(f).matchAll(/^(?:> )?caption: (.+)$/gm)].map((m) => { n++; return [f, m[1].trim().length] as const; })).filter(([, l]) => l > EMBED_CAPTION_MAX);
  assert.deepEqual(long, []); assert.ok(n >= 35, `${n} captions`);
});
// ---- the generators ---------------------------------------------------------------------------------------------------------------------------------------------------------------
test('both generators write the CLEAN file (2026-12-09-1132: no caption block, with or without captions.json, exactly as apply-captions leaves it)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-gen-'));
  try {
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
    for (const g of ['make-scale-exercises.mjs', 'make-circle-gadgets.mjs']) assert.equal(spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev', g), '--vault', tmp], { encoding: 'utf8' }).status, 0, g);
    for (const f of ['scales/resources/html/scale_build_major.html', 'circle_of_fifths/resources/html/circle_of_fifths.html']) assert.equal(C.gadgetCaptionOf(fs.readFileSync(path.join(tmp, f), 'utf8')), null, `${f}: no captions.json, no block`);
    fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
    for (const g of ['make-scale-exercises.mjs', 'make-circle-gadgets.mjs']) assert.equal(spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev', g), '--vault', tmp], { encoding: 'utf8' }).status, 0, g);
    for (const f of ['scales/resources/html/scale_build_major.html', 'scales/resources/html/scale_ear_name_the_scale.html'.replace('ear_name_the_scale', 'build_other_scales'), 'circle_of_fifths/resources/html/circle_exercise_neighbours.html']) assert.equal(fs.readFileSync(path.join(tmp, f), 'utf8'), read(f), f);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
