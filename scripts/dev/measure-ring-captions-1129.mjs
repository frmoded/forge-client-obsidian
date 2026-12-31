#!/usr/bin/env node
// 2026-12-09-1129 - the three ring exercises of `building the circle of fifths (7 half steps)` (circle_exercise_outer_ring, _inner_ring, _signature_counts) in REAL headless Chrome, in the shipped mount (a sandboxed iframe holding the file from a blob),
// at 328, 360, 400, 700 and 800 px, light and dark, in a host whose background is NOT the gadget's paper (light #DCE6F5, dark #2B1F45, `color-scheme` set on the host as Obsidian's theme classes do), so a PIXEL says what the caption sits on:
//   - the content height (the body's box) when quiet, after a REAL click on a wrong tile or count, and (outer, inner) when the ring is built; the height the page would have needed; no sideways scroll; no vertical scroll in a frame that tall;
//   - the standing instruction (#prompt) takes no room and is clipped (1 px); #feedback takes no height when empty and shows the words after a wrong tap;
//   - the row of note names is above the wheel (outer, inner) and starts at the top edge of the page;
//   - the caption block is BELOW the panel (.wrap): its box starts at or under .wrap's bottom, and the pixel in the caption block's blank bottom padding is the HOST's colour (the page is transparent there), while a pixel in the panel's own blank margin (800 and 700 px: the panel is 460 px wide) is the paper colour;
//   - nothing is clipped: every tile and count button's text fits its box.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what ring-captions-measure -- node scripts/dev/measure-ring-captions-1129.mjs [--vault ~/projects/music-theory] [--out <dir>] [--report] [--seed <n>|random]
//   --seed (2026-12-13-1147 A.4): the order of the tiles is drawn from window.__earRandom, which the measure sets to a seeded generator (default seed 1147; `--seed random` is the page's own Math.random, as before 1147). The wrong tap takes the first tile of the bank, so a random order
//   made a different wrong-answer sentence, and one extra line, from run to run (1146: inner ring, 328 px, dark: 472 then 490): with a fixed seed a height that moved is the change, not the sentence.
//   --report: print every number and verdict and exit 0 (the BEFORE run: the new design's verdicts are false there on purpose); without it exit 0 = every verdict true.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
import { pagePath } from './retired-pages.mjs';
const probeErrors = [];
countVerdicts(() => verdict); // 1142 A.2: the verdict count is printed on every exit, a crash included

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/ring-captions-1129')).replace(/^~/, os.homedir());
const REPORT = process.argv.includes('--report');
const SEED_ARG = arg('--seed', '1147'), SEED = SEED_ARG === 'random' ? null : Number(SEED_ARG);
if (SEED !== null && !Number.isFinite(SEED)) { console.error('--seed needs a number or the word random'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const DIR = 'circle_of_fifths/resources/html/';
const GADGETS = ['circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_signature_counts'];
const HOST = { light: '#DCE6F5', dark: '#2B1F45' };
const PAPER = { light: [253, 252, 250], dark: [30, 30, 30] };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
/** 2026-12-13-1147 A.4: a script that sets the page's injected random source (`window.__earRandom`, read by the exercise template's rng) to mulberry32(seed): the same tiles in the same order in every run. */
const seededRandom = (seed) => `<script>window.__earRandom = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(${seed});</script>\n`;
/**
 * 2026-12-13-1147 A.4: the worst-state embed height (the tallest of the quiet, wrong-tap and finished states) of each circle exercise at 360, 500 and 700 px, as the plugin shows it today (music-theory 0.11.182, light and dark alike); a measure that only
 * checked its own invariants passed 684 verdicts while every embed of 1146's first build was 16 to 160 px taller. A deliberate change of height moves THIS table in the same commit, said so. Recorded with the default seed.
 */
const RECORDED_WORST = { outer_ring: { 360: 492, 500: 466, 700: 466 }, inner_ring: { 360: 510, 500: 484, 700: 484 }, signature_counts: { 360: 524, 500: 477, 700: 477 } };          // 2026-12-30-1338: signature_counts 493 became 477 with 1286 (a staff 16 px lower)
/**
 * 2026-12-19-1215 (driver, 2026-12-18, "[6] accept recommendation", the 1211 finding): the table above was 444/418, 462/436, 476/445 until 0.11.182. Prompts 1149 (the outer ring and the inner ring) and 1154 (the signature counts, driver's R3) made the wheel box
 * the viewBox size, 300 + 2 x the 24 px pad = 348 px, and the three embeds 48 px taller on purpose; neither named this measure in its proof list, so the table was not moved with them (found by a bisect of real-Chrome runs in 1211). Re-recorded at music-theory 6c0965c (0.11.212), default seed.
 * Any prompt that moves the height of a ring exercise lists this measure in its proof list (cc-operating-card.md).
 */
const WHEEL_BOX = 348;
/** The pixel (x, y) of a PNG (8-bit, colour type 2 or 6, not interlaced) as [r, g, b]. */
function pixelOf(png, x, y) {
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < png.length) { const len = png.readUInt32BE(p), type = png.toString('ascii', p + 4, p + 8); if (type === 'IHDR') { w = png.readUInt32BE(p + 8); h = png.readUInt32BE(p + 12); ct = png[p + 17]; } if (type === 'IDAT') idat.push(png.subarray(p + 8, p + 8 + len)); p += 12 + len; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp; const rows = [];
  for (let r = 0; r < h; r++) {
    const f = raw[r * (stride + 1)], line = Buffer.from(raw.subarray(r * (stride + 1) + 1, (r + 1) * (stride + 1))), prev = r ? rows[r - 1] : Buffer.alloc(stride);
    for (let i = 0; i < stride; i++) { const a = i >= bpp ? line[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0; let v = line[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      line[i] = v & 255; }
    rows.push(line);
  }
  const o = Math.round(x) * bpp; return [rows[Math.round(y)][o], rows[Math.round(y)][o + 1], rows[Math.round(y)][o + 2]];
}
const near = (a, b, tol = 3) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

async function mount(file, width, scheme) {
  const served = fs.readFileSync(pagePath(path.join(VAULT, DIR + file + '.html')), 'utf8').replace('<script>', INSTRUMENT + (SEED === null ? '' : seededRandom(SEED)) + '<script>');
  const host = `<!doctype html><html style="color-scheme:${scheme};background:${HOST[scheme]}"><meta charset="utf-8"><body style="margin:0;background:${HOST[scheme]}">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1400px;border:0;display:block"></iframe>
<script>
  window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 10); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 1500, pageHtml: host });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await sleep(900);
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors);
  const centre = async (sel) => { const r = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`); if (!r || typeof r !== 'object') throw new Error(`no visible ${sel}`); return r; };
  const press = async (sel) => { const c = await centre(sel); await page.click(c.x, c.y); await sleep(150); };
  return { page, probe, press, centre };
}
const GEOM = `(function () {
  var q = function (s) { return document.querySelector(s); }, box = function (e) { if (!e) return null; var b = e.getBoundingClientRect(), cs = getComputedStyle(e); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, w: b.width, h: b.height, display: cs.display, position: cs.position, bg: cs.backgroundColor }; };
  var clipped = Array.prototype.filter.call(document.querySelectorAll('#bank button, #counts button'), function (b) { var r = document.createRange(); r.selectNodeContents(b); var t = r.getBoundingClientRect(), o = b.getBoundingClientRect(); return t.width > o.width + 0.5 || t.height > o.height + 0.5; }).length;
  return { body: Math.ceil(document.body.getBoundingClientRect().height), scrollH: document.documentElement.scrollHeight, hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    html: box(document.documentElement), bodyBox: box(document.body), wrap: box(q('.wrap')), prompt: box(q('#prompt')), feedback: box(q('#feedback')), strip: box(q('#notestrip')), wheel: box(q('#wheel')), bank: box(q('#bank')), cap: box(q('.fig-cap')), clipped: clipped,
    feedbackText: q('#feedback') ? q('#feedback').textContent : null, promptText: q('#prompt') ? q('#prompt').textContent : null };
})()`;
const verdict = {}, numbers = {}, WIDTHS = (process.argv.includes('--widths') ? process.argv[process.argv.indexOf('--widths') + 1] : '328,360,400,500,640,700,800').split(',').map(Number);       // 2026-12-09-1131: 500 and 640 added
for (const scheme of ['light', 'dark']) for (const width of WIDTHS) for (const f of GADGETS) {
  const tag = `${f.replace('circle_exercise_', '')}@${width}_${scheme}`; const g = await mount(f, width, scheme);
  const quiet = await g.probe(GEOM); numbers[`${tag}_quiet`] = { body: quiet.body, strip: quiet.strip && { top: Math.round(quiet.strip.top), bottom: Math.round(quiet.strip.bottom) }, wheelTop: Math.round(quiet.wheel.top), wrapBottom: Math.round(quiet.wrap.bottom), hasCaption: !!quiet.cap, wheelW: Math.round(quiet.wheel.w), wrapW: Math.round(quiet.wrap.w), bankW: quiet.bank && Math.round(quiet.bank.w), prompt: quiet.prompt && { h: quiet.prompt.h, pos: quiet.prompt.position }, feedback: quiet.feedback && { h: quiet.feedback.h, display: quiet.feedback.display } };
  verdict[`${tag}_noSidewaysScroll`] = quiet.hOver <= 0;
  verdict[`${tag}_nothingClipped`] = quiet.clipped === 0;
  // the standing instruction takes no room: absent from the layout (a 1 px clipped box)
  verdict[`${tag}_standingInstructionTakesNoRoom`] = !!quiet.prompt && quiet.prompt.h <= 1.5 && quiet.prompt.position === 'absolute';
  verdict[`${tag}_feedbackTakesNoHeightWhenEmpty`] = !!quiet.feedback && quiet.feedback.display === 'none' && quiet.feedback.h === 0;
  if (f !== 'circle_exercise_signature_counts') { verdict[`${tag}_noteRowAboveTheWheelAtTheTop`] = !!quiet.strip && quiet.strip.bottom <= quiet.wheel.top + 0.5 && quiet.strip.top <= 1; }
  // the caption is below the panel, and what is behind it is the HOST
  // 2026-12-11-1146: since 1132 the caption is the PAGE's (captions.json), not baked into the gadget: the file has NO .fig-cap (this measure crashed on `quiet.cap.top` from 1132 on); what it can still say is that the gadget carries none and that the panel is the whole content
  verdict[`${tag}_noCaptionInTheGadgetAndThePanelIsTheWholeContent`] = quiet.cap === null && Math.abs(quiet.wrap.bottom - quiet.body) <= 1.5;
  // 2026-12-11-1146 (driver, "fill the block", the 1142 C.2 rule): the two merged ring exercises' panel fills its block where the column is wider than 460 px (the body's padding is 10 px a side; 6 up to 400 px), and its rows (the note names, the wheel's box, the keys) stay at most 460 px wide, centred. Red on the files before 1146 (the panel was 460 px at every width).
  if (f !== 'circle_exercise_signature_counts') {
    const pad = width <= 400 ? 6 : 10, block = width - 2 * pad, cx = width / 2;
    verdict[`${tag}_panelFillsItsBlock`] = Math.abs(quiet.wrap.w - block) <= 1.5;
    const rows = [quiet.strip, quiet.wheel, quiet.bank].filter(Boolean);
    // the wheel's box is the VIEWBOX size (WHEEL_BOX = 348 px) wherever the column holds it (360 px and up: 348 exactly at 360, where the column is 360 - 2 x 6), and the whole column below that (316 at 328); it never passes the column. Replaces the old 300 px verdict (the wheel box at most 300.5 px), which said the opposite of the design from 1149 on.
    // (the first build of 1146 capped the wheel box at 460 px, a rule that outranked .wheelbox: the embeds grew by 16 to 160 px and no other verdict said so; this verdict and the recorded heights are what would say it now)
    verdict[`${tag}_wheelBoxIsTheViewBoxSize`] = Math.abs(quiet.wheel.w - Math.min(WHEEL_BOX, block)) <= 1.5;
    verdict[`${tag}_rowsAreAtMost460WideAndCentred`] = rows.length === 3 && rows.every((r) => r.w <= 460.5 && Math.abs((r.left + r.right) / 2 - cx) <= 1.5);
  }
  verdict[`${tag}_pageIsTransparent`] = quiet.html.bg === 'rgba(0, 0, 0, 0)' && quiet.bodyBox.bg === 'rgba(0, 0, 0, 0)';
  await g.page.ev(`document.getElementById('f').style.height = '${quiet.body}px'`); await sleep(120);
  const fitted = await g.probe(GEOM); verdict[`${tag}_noVerticalScrollWhenTheFrameIsAsTallAsTheContent`] = fitted.scrollH <= quiet.body + 1;
  await g.page.ev(`document.getElementById('f').style.height = '1400px'`); await sleep(120);
  const shot = async (clip) => Buffer.from((await g.page.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } })).result.data, 'base64');
  const png = await shot({ x: 0, y: 0, width: width + 20, height: Math.min(1400, quiet.body + 40) });
  // 2026-12-11-1146: a pixel OUTSIDE the panel (1 px from the frame's left edge, at the panel's middle height) is the HOST's colour: the page is transparent there (it was the caption block's padding before 1132)
  const outMid = [1, quiet.wrap.top + quiet.wrap.h / 2]; const px = pixelOf(png, outMid[0], outMid[1]);
  verdict[`${tag}_pixelOutsideThePanelIsTheHostsColour_${px.join(',')}`] = near(px, hex(HOST[scheme]));
  if (width >= 700) { const inPanel = pixelOf(png, quiet.wrap.left + 6, quiet.wrap.top + (quiet.wrap.h * 0.6)); verdict[`${tag}_pixelInThePanelsBlankMarginIsPaper_${inPanel.join(',')}`] = near(inPanel, PAPER[scheme]); }
  if (width === 360) fs.writeFileSync(path.join(OUT, `${f}-quiet-${scheme}.png`), png);
  // a REAL click on a wrong tile (outer: the tile seven half steps off the asked one is not needed: any tile but the right one) or a wrong count
  const tileSel = f === 'circle_exercise_signature_counts' ? '#counts button:not([disabled])' : '#bank button:not([disabled])';
  let words = ''; const n = await g.probe(`document.querySelectorAll(${JSON.stringify(tileSel)}).length`);
  for (let i = 0; i < n && !words; i++) { const c = await g.probe(`(function () { var e = document.querySelectorAll(${JSON.stringify(tileSel)})[${i}]; var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); await g.page.click(c.x, c.y); await sleep(150); words = await g.probe(`document.getElementById('feedback').textContent`); }
  const wrong = await g.probe(GEOM); numbers[`${tag}_afterWrongTap`] = { body: wrong.body, words };
  verdict[`${tag}_aWrongTapShowsItsWordsInFeedback`] = words.length > 0 && wrong.feedback.display !== 'none' && wrong.feedback.h > 0;
  verdict[`${tag}_feedbackIsBelowTheExercise`] = wrong.feedback.top >= wrong.wheel.bottom;   // 2026-12-11-1146: no caption in the gadget to be above
  verdict[`${tag}_nothingAboveTheFeedbackMoved`] = wrong.wheel.top === quiet.wheel.top && (!quiet.strip || wrong.strip.top === quiet.strip.top);
  verdict[`${tag}_noSidewaysScrollAfterAWrongTap`] = wrong.hOver <= 0;
  if (width === 360) await g.page.shot(path.join(OUT, `${f}-wrongtap-${scheme}.png`), { x: 0, y: 0, width: width + 20, height: Math.min(1400, wrong.body + 40) });
  numbers[`${tag}_heightWithTheWords`] = wrong.body;
  // 2026-12-09-1131: the FINISHED state (real clicks on every right tile or count, wrong ones skipped), its one line, and (counts) a key looked at after the end; the worst of all the states is the embed height
  let fin = null; for (let i = 0; i < 400; i++) {
    const c = await g.probe(`(function () { var bs = [].slice.call(document.querySelectorAll(${JSON.stringify(tileSel)})).filter(function (b) { return !b.disabled && !/wrongbtn/.test(b.getAttribute('class') || ''); }); if (!bs.length) return null; var b = bs[0].getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
    if (!c) break; await g.page.click(c.x, c.y); await sleep(50); if (/^Exercise done/.test(await g.probe(`document.getElementById('feedback').textContent`))) { fin = await g.probe(GEOM); break; }
  }
  let finLook = null;
  if (fin && f === 'circle_exercise_signature_counts') { const c = await g.probe(`(function () { var e = document.querySelector('#wheel .seg.major[data-sector="3"]'); var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); await g.page.click(c.x, c.y); await sleep(150); finLook = await g.probe(GEOM); }
  verdict[`${tag}_finishedShowsOneShortLine`] = !!fin && fin.feedbackText.length <= 60 && fin.feedback.h <= 19 && /^Exercise done\./.test(fin.feedbackText) && fin.hOver <= 0;
  verdict[`${tag}_finishedKeepsTheWholeAnswerHiddenForAScreenReader`] = !!fin && fin.promptText.startsWith('Exercise done. ') && fin.promptText.length > 150 && fin.prompt.h <= 1.5;
  numbers[`${tag}_finished`] = fin && { body: fin.body, line: fin.feedbackText, lineH: Math.round(fin.feedback.h), look: finLook && { body: finLook.body, words: finLook.feedbackText, lineH: Math.round(finLook.feedback.h) } };
  numbers[`${tag}_worstStateBody`] = Math.max(quiet.body, wrong.body, fin ? fin.body : 0, finLook ? finLook.body : 0);
  { const want = RECORDED_WORST[f.replace('circle_exercise_', '')]?.[width]; if (want !== undefined) verdict[`${tag}_worstStateEmbedHeightIsTheRecorded${want}`] = numbers[`${tag}_worstStateBody`] === want; }
  await g.page.close?.();
}
finishMeasure({ tag: 'ring-captions-1129', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
const bad = Object.entries(verdict).filter(([, v]) => v !== true);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict }, null, 2));
for (const [k, v] of Object.entries(numbers)) console.log(k, JSON.stringify(v));
{ const worst = {}; for (const [k, v] of Object.entries(numbers)) { const m = /^(.+)@(\d+)_(light|dark)_worstStateBody$/.exec(k); if (m) { (worst[m[1]] ??= {})[m[2]] = Math.max(worst[m[1]][m[2]] ?? 0, v); } } console.log('EMBED-HEIGHT (worst state, both themes) per exercise and width:', JSON.stringify(worst)); }
console.log(`\n${Object.keys(verdict).length} verdicts, ${bad.length} false${REPORT ? ' (report only)' : ''}`);
for (const [k] of bad) console.log('FALSE', k);
process.exit(REPORT || !bad.length ? 0 : 1);
