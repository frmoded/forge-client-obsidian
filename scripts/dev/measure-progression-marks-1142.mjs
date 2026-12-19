// 2026-12-10-1142 B and C in REAL Chrome (CDP, real mouse presses), the gadget in a sandboxed iframe as the plugin shows it, at 360 / 500 / 700 px:
//  B  two marks on ONE seat (Random made `IV V IV V` in the key gadget, as CCQA's `E, C♯m, F♯, C♯m`; `C Am C G` typed in the free gadget and `I IV I V` typed in
//     "A progression on the wheel"): both numbers READABLE (the element under the middle of each number is its own mark: Chrome's own hit test, so a mark drawn
//     over it fails), the two dots apart, each mark inside its own seat, the arrow still joins seat to seat (each move line ends at its two marks); one mark per
//     seat drawn where it was (the BEFORE file at the same steps: the same centres).
//  C.1 the key gadget's Progression select right after a real press of Random reads `Your own` (a progression that is no preset).
//  C.2 the frame the plugin would give each gadget (the plugin's own frame-measure script and frameSize, src/frame-measure-core.ts) against its column: the key
//     gadget's and the free gadget's frame width, .wrap and the wheel; a frame narrower than the column is the white band CCQA saw.
//  Heights: the page height of all five gadgets at each width, BEFORE and AFTER (a change of a height is reported).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-progression-marks-1142.mjs --before <vault root with the files as they were> [--vault ~/projects/music-theory] [--out <dir>] [--widths 360,500,700]
// exit 0 = every verdict true. A heavy run (cdp.mjs takes the heavy lock): one at a time. Shots: <out>/<file>-<width>-<tag>.png.
import { resolveBefore } from './before-vault.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { frameMeasureScript, frameSize } from '../../src/frame-measure-core.ts';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
const probeErrors = [];

const verdict = countVerdicts({}), numbers = {};
const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
const AFTER = expand(arg('--vault', '~/projects/music-theory')), BEFORE_ARG = arg('--before', '');
const OUT = expand(arg('--out', '~/.forge-mem-evidence/measure/progression-marks-1142')), WIDTHS = arg('--widths', '360,500,700').split(',').map(Number);
// 2026-12-13-1147 A.3: --before is a directory OR a commit of the vault (the commit before the drain under test): scripts/dev/before-vault.mjs
let BEFORE; try { BEFORE = resolveBefore(BEFORE_ARG, { vault: AFTER }); } catch (e) { console.error(e.message); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const DIR = 'chord_progressions/resources/html/';
const FILES = ['progression_on_the_wheel', 'progression_jobs_on_the_wheel', 'progression_play_and_reorder', 'progression_cadences_on_the_wheel', 'progression_free_on_the_wheel'];
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(root, name, width) {
  const served = fs.readFileSync(path.join(root, DIR + name + '.html'), 'utf8').replace('<script>', INSTRUMENT + '<script>').replace('</body>', `<script>${frameMeasureScript()}</script></body>`);
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1000px;border:0;display:block"></iframe>
<script>
  window.__err = []; window.__ans = {}; window.__box = null; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; if (d.forgeFrameBox === 1) window.__box = d; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 10); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: root, width: width + 20, height: 1100, pageHtml: host });
  await sleep(700);
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors);
  const press = async (sel) => {
    const c = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
    if (!c) throw new Error(`no ${sel} in ${name}`);
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    await sleep(120);
  };
  const type = async (sel, text) => { await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); e.value = ${JSON.stringify(text)}; e.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`); await sleep(150); };
  return { page, probe, press, type, height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'), box: () => page.ev('window.__box'), errs: () => page.ev('window.__err.slice()') };
}
/** The marks as Chrome draws them: each dot's centre and radius, its number's box, and what Chrome hits at the middle of the number; the move lines' ends. */
const MARKS = `(function () {
  var wheel = document.getElementById('wheel'), wr = wheel.getBoundingClientRect(), k = wr.width / 300;
  var out = { k: k, marks: [], lines: [], prog: document.getElementById('prog').value, progText: document.getElementById('prog').options[document.getElementById('prog').selectedIndex].textContent };
  Array.prototype.forEach.call(document.querySelectorAll('#marks .mark'), function (g) {
    var b = g.querySelector('.dot').getBoundingClientRect(), t = g.querySelector('text').getBoundingClientRect(), mx = t.left + t.width / 2, my = t.top + t.height / 2, hit = document.elementFromPoint(mx, my), on = hit && hit.closest ? hit.closest('.mark') : null;
    var cx = b.left + b.width / 2, cy = b.top + b.height / 2, dx = (cx - (wr.left + wr.width / 2)) / k, dy = (cy - (wr.top + wr.height / 2)) / k;
    out.marks.push({ step: +g.getAttribute('data-step'), ring: g.getAttribute('data-ring'), sector: +g.getAttribute('data-sector'), cx: cx, cy: cy, r: b.width / 2, rad: Math.sqrt(dx * dx + dy * dy), ang: (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360,
      num: { l: t.left, r: t.right, t: t.top, b: t.bottom, w: t.width }, hitIsOwn: !!on && on === g, hitStep: on ? +on.getAttribute('data-step') : null });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#arrows .move'), function (m) { var l = m.querySelector('.arrow'), p = m.querySelector('polygon'); if (!l) return; var s0 = l.getPointAtLength(0); out.lines.push({ from: +m.getAttribute('data-from'), to: +m.getAttribute('data-to'), x1: s0.x * k + wr.left, y1: s0.y * k + wr.top, tip: p ? p.getAttribute('points').split(' ')[0].split(',').map(Number).map(function (v, i) { return v * k + (i ? wr.top : wr.left); }) : null }); });
  return JSON.stringify(out);
})()`;
const WIDE = `JSON.stringify({ wrap: Math.round(document.querySelector('.wrap').getBoundingClientRect().width), wheel: Math.round(document.getElementById('wheel').getBoundingClientRect().width), vw: document.documentElement.clientWidth,
  rows: Array.prototype.map.call(document.querySelectorAll('.wrap > .fields, .wrap > .wheelbox, .wrap > .legend, .wrap > #chords'), function (e) { var b = e.getBoundingClientRect(); return { id: e.id || e.className, w: Math.round(b.width * 10) / 10, left: Math.round(b.left * 10) / 10, right: Math.round(b.right * 10) / 10 }; }) })`;
const RING = { major: [100, 144], minor: [60, 100] };
const inSeat = (m) => m.rad >= RING[m.ring][0] && m.rad <= RING[m.ring][1] && Math.abs(((m.ang - m.sector * 30 + 540) % 360) - 180) <= 15;
const dist = (a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
/** Two dots stand apart: their outlines (a 1.5 stroke) do not touch and a 2-unit gap is left (units of the 300-wide wheel, times its drawn scale k). */
const apart = (a, b, k) => dist(a, b) >= a.r + b.r + (1.5 + 2) * k;

for (const width of WIDTHS) {
  // ---- heights, before and after; C.2: the frame the plugin gives the gadget -----------------------------------------------------------------------------------------------------------------------------
  for (const name of FILES) {
    const tag = `${name}_${width}`, row = {};
    for (const [label, root] of [['before', BEFORE], ['after', AFTER]]) {
      const g = await mount(root, name, width); await sleep(300);
      const box = await g.box(), size = box ? frameSize({ l: box.l, r: box.r, b: box.b, vw: box.vw }, width) : null;
      row[label] = { height: await g.height(), box, frameWidth: size ? (size.widthPx ?? width) : null, ...JSON.parse(await g.probe(WIDE)) };
      if (label === 'after') verdict[`${tag}_noErrors`] = (await g.errs()).length === 0;
      g.page.close();
    }
    numbers[`${tag}_frame`] = row;
    // the height: unchanged, or ONE row of fields (34 px) less where C.1's shorter words ("Your own", was "Your own (dragged)") let the Key and Progression selects share a row
    // (a narrow frame, a key gadget without the text field); any other change is false.
    const oneRowLess = row.before.height - row.after.height === 34 && !/progression_on_the_wheel|free/.test(name);
    // 2026-12-11-1145 C.1 (deliberate): the two gadgets with a moves list (A progression on the wheel, the jobs gadget) no longer reserve the list's height (min-height: 126px was an empty band), so, against files from before 1145, they are SHORTER, by at most 126 px (and the third of the three moves they open with shows the band: 72 px) - never taller.
    const movesGadget = /progression_on_the_wheel|progression_jobs_on_the_wheel/.test(name), shorterByTheBand = movesGadget && row.after.height < row.before.height && row.before.height - row.after.height <= 126 + 34;
    verdict[`${tag}_heightUnchangedOrOneFieldsRowLessByTheShorterSelect`] = row.before.height === row.after.height || oneRowLess || shorterByTheBand; if (shorterByTheBand) numbers[`${tag}_shorterByTheEmptyBand1145`] = [row.before.height, row.after.height]; if (oneRowLess) numbers[`${tag}_oneFieldsRowLess`] = [row.before.height, row.after.height];
    verdict[`${tag}_C2_frameFillsTheColumn`] = row.after.frameWidth === width;
    verdict[`${tag}_C2_rowsAtMost460AndCentred`] = row.after.rows.every((r) => r.w <= 460.5 && Math.abs(r.left - (width - r.right)) <= 1);
  }
  // ---- C.1 and B in the key gadget: a real press of Random that makes `IV V IV V` (the injected chance: 0.5 every time) ------------------------------------------------------------------------------------
  for (const [label, root] of [['before', BEFORE], ['after', AFTER]]) {
    const g = await mount(root, 'progression_play_and_reorder', width), tag = `reorder_${width}_${label}`;
    await g.probe('window.__random = function () { return 0.5; }; 1'); await g.press('#random');
    const m = JSON.parse(await g.probe(MARKS)); numbers[`${tag}_marks`] = m;
    await g.page.shot(path.join(OUT, `reorder-${width}-${label}.png`), { x: 0, y: 0, width, height: await g.height() });
    if (label === 'after') {
      verdict[`reorder_${width}_C1_selectReadsYourOwnAfterRandom`] = m.prog === 'own' && m.progText === 'Your own';
      const [a, b] = [m.marks[0], m.marks[2]], [c, d] = [m.marks[1], m.marks[3]];
      verdict[`reorder_${width}_B_twoMarksOnOneSeat_bothNumbersReadable`] = m.marks.every((x) => x.hitIsOwn);
      verdict[`reorder_${width}_B_twoMarksOnOneSeat_dotsApart`] = apart(a, b, m.k) && apart(c, d, m.k);
      verdict[`reorder_${width}_B_everyMarkInsideItsSeat`] = m.marks.every(inSeat);
      // 2026-12-18-1185: an arrow stands 5 px (wheel units) off each of its marks, so the ends are within the mark's radius + 5 px (scaled) + 1
      verdict[`reorder_${width}_B_everyMoveLineJoinsItsTwoMarks`] = m.lines.length === 3 && m.lines.every((l) => { const f = m.marks[l.from - 1], t = m.marks[l.to - 1]; return Math.hypot(l.x1 - f.cx, l.y1 - f.cy) <= f.r + 5 * m.k + 1 && l.tip && Math.hypot(l.tip[0] - t.cx, l.tip[1] - t.cy) <= t.r + 5 * m.k + 1; });
    }
    g.page.close();
  }
  // ---- B where a page holds a TEXT FIELD: the free gadget (`C Am C G`) and "A progression on the wheel" (`I IV I V`); and one mark per seat unchanged ----------------------------------------------------------
  for (const [name, text] of [['progression_free_on_the_wheel', 'C G C G'], ['progression_on_the_wheel', 'I V I V']]) {
    const got = {};
    for (const [label, root] of [['before', BEFORE], ['after', AFTER]]) {
      const g = await mount(root, name, width); await g.type('#own', text);
      got[label] = JSON.parse(await g.probe(MARKS));
      await g.type('#own', name === 'progression_on_the_wheel' ? 'I IV V vi' : 'C F G Am'); got[`${label}One`] = JSON.parse(await g.probe(MARKS));
      if (label === 'after') await g.page.shot(path.join(OUT, `${name}-${width}-after.png`), { x: 0, y: 0, width, height: await g.height() });
      g.page.close();
    }
    const m = got.after, tag = `${name}_${width}`; numbers[`${tag}_marks`] = { before: got.before.marks, after: m.marks };
    verdict[`${tag}_B_twoMarksOnOneSeat_bothNumbersReadable`] = m.marks.length === 4 && m.marks.every((x) => x.hitIsOwn);
    verdict[`${tag}_B_twoMarksOnOneSeat_dotsApart`] = apart(m.marks[0], m.marks[2], m.k) && apart(m.marks[1], m.marks[3], m.k);
    verdict[`${tag}_B_everyMarkInsideItsSeat`] = m.marks.every(inSeat);
    verdict[`${tag}_B_oneMarkPerSeatUnchanged`] = got.beforeOne.marks.length === 4 && got.afterOne.marks.every((x, i) => Math.hypot(x.cx - got.beforeOne.marks[i].cx, x.cy - got.beforeOne.marks[i].cy) < 0.6);
  }
}
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(numbers, null, 1));
finishMeasure({ tag: 'progression-marks-1142', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true);
console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; numbers and shots in ${OUT}`);
process.exit(ok ? 0 : 1);
