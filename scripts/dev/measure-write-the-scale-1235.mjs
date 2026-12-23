// 2026-12-23-1235 - the "write the scale" page (scales/resources/html/scale_write_the_scale.html) in real headless Chrome, on the SHIPPED mount (a sandboxed iframe, `allow-scripts` only, loaded from a Blob URL as the plugin loads a widget), with REAL DevTools mouse events (and one touch tap),
// at 360 and 700 px wide, light and dark. Adapted from the prototype's probe (forge-moda-bootstrap/projects/ux-prototype-write-the-scale-probe.mjs, 1231) and the mount of measure-circle-gadgets.mjs.
// Measured: a step of the staff in pixels against the block's own step; the frame height of the first render and of the TALLEST state (all 25 keys, written in full and checked, the wrong-name message, Show answer) and the embed height (tallest + 4, the plugin's own 4 px, 1194); that nothing is cut at the
// frame's bottom (a frame of exactly that height does not scroll) and nothing scrolls sideways; that real clicks place the seven notes in the right staff positions and the signs on the right notes in every key; that Check says "Correct." with seven ticks for every key, and the three wrong families and
// "right pitches, wrong names" say their sentences; Clear and Show answer; the arrow keys; one touch tap; no console error; the tab stops and the browser's own accessible names (the staff, the seven buttons); the contrast of the ink on the paper in both schemes.
// Every verdict names its number (standing answer 3); a sentinel value fails (finishMeasure).
//   node scripts/dev/drain-run.mjs --cap-min 40 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1235 -- node scripts/dev/measure-write-the-scale-1235.mjs --vault <vault dir> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, readingChecker, trackProbe } from './probe-errors-core.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const home = (p) => p.replace(/^~/, os.homedir());
const VAULT = home(arg('--vault', path.join(os.homedir(), 'projects/music-theory'))), OUT = home(arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1235/measure')));
fs.mkdirSync(OUT, { recursive: true });
const FILE = 'scales/resources/html/scale_write_the_scale.html';
const verdict = {}, numbers = {}, errors = [];
countVerdicts(() => verdict);
const R = readingChecker(verdict, numbers);

// The oracle, written here independently of the page: every key the menu asks, in menu order (13 majors with G flat after F sharp, then 12 minors), and its seven spelled notes (b flat, # sharp, x double sharp).
const MAJOR = [['C', 'C D E F G A B'], ['Db', 'Db Eb F Gb Ab Bb C'], ['D', 'D E F# G A B C#'], ['Eb', 'Eb F G Ab Bb C D'], ['E', 'E F# G# A B C# D#'], ['F', 'F G A Bb C D E'], ['F#', 'F# G# A# B C# D# E#'], ['Gb', 'Gb Ab Bb Cb Db Eb F'], ['G', 'G A B C D E F#'], ['Ab', 'Ab Bb C Db Eb F G'], ['A', 'A B C# D E F# G#'], ['Bb', 'Bb C D Eb F G A'], ['B', 'B C# D# E F# G# A#']];
const MINOR = [['C', 'C D Eb F G Ab Bb'], ['C#', 'C# D# E F# G# A B'], ['D', 'D E F G A Bb C'], ['Eb', 'Eb F Gb Ab Bb Cb Db'], ['E', 'E F# G A B C D'], ['F', 'F G Ab Bb C Db Eb'], ['F#', 'F# G# A B C# D E'], ['G', 'G A Bb C D Eb F'], ['G#', 'G# A# B C# D# E F#'], ['A', 'A B C D E F G'], ['Bb', 'Bb C Db Eb F Gb Ab'], ['B', 'B C# D E F# G A']];
const KEYS = [...MAJOR.map(([n, s]) => ({ kind: 'major', name: n, scale: s })), ...MINOR.map(([n, s]) => ({ kind: 'minor', name: n, scale: s }))];
const LET = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11], ACC = { '': 0, '#': 1, b: -1, x: 2, bb: -2 };
const parse = (s) => s.split(' ').map((n) => ({ l: LET.indexOf(n[0]), a: ACC[n.slice(1)] }));
const midiOfLetter = (l, a, octave) => (octave + 1) * 12 + PC[l] + a;
const MAJ = [2, 2, 1, 2, 2, 2], MIN = [2, 1, 2, 2, 1, 2];
function layout(key) {
  const notes = parse(key.scale), steps = key.kind === 'major' ? MAJ : MIN;
  let midi = 60 + ((((PC[notes[0].l] + notes[0].a) % 12) + 12) % 12); const pos = [];
  for (let i = 0; i < 7; i++) {
    const n = notes[i], pc = (((midi - n.a) % 12) + 12) % 12; const oct = Math.floor((midi - n.a) / 12) - 1;
    if (pc !== PC[n.l]) throw new Error(`oracle: ${key.name} ${i}`);
    pos.push((oct - 4) * 7 + n.l - 2); if (i < 6) midi += steps[i];
  }
  return { notes, pos };
}
const SIGN_ID = { '-2': 'sign0', '-1': 'sign1', 0: 'sign2', 1: 'sign3', 2: 'sign4' };

const INSTRUMENT = `<script>(function () {
  window.__err = []; window.__rnd = []; window.__earRandom = function () { return window.__rnd.length ? window.__rnd.shift() : Math.random(); };
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('unhandledrejection', function (e) { parent.postMessage({ err: String(e.reason) }, '*'); });
  var ce = console.error; console.error = function () { parent.postMessage({ err: 'console.error ' + [].join.call(arguments, ' ') }, '*'); return ce.apply(console, arguments); };
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;

async function mount(width) {
  const served = fs.readFileSync(path.join(VAULT, FILE), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:900px;border:0;display:block"></iframe>
<script>
  window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 5); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 960, pageHtml: host });
  await sleep(800);
  let step = '';
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), errors, () => step);
  const frameBox = async () => { const r = await page.ev(`(function () { var b = document.getElementById('f').getBoundingClientRect(); return { x: b.left, y: b.top }; })()`); return r; };
  const origin = await frameBox();
  const staffBox = async () => probe(`(function () { var b = document.getElementById('staff').getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }; })()`);
  const gap = (460 - 44 - 12) / 7;
  const pt = async (slot, pos) => { const b = await staffBox(); return { x: origin.x + b.l + (44 + gap * slot + gap / 2 + 6) * (b.w / 460), y: origin.y + b.t + (12 - pos + 0.5) * 8 * (b.h / 136), step: 8 * (b.w / 460), w: b.w, h: b.h }; };
  const centre = async (sel) => { const r = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`); if (!r || typeof r !== 'object') throw new Error(`no visible ${sel}`); return { x: origin.x + r.x, y: origin.y + r.y }; };
  const press = async (sel) => { const c = await centre(sel); await page.click(c.x, c.y); await sleep(25); };
  const text = (sel) => probe(`document.querySelector(${JSON.stringify(sel)}).textContent`);
  const selectKey = async (i) => { await probe(`(function () { var s = document.getElementById('key'); s.value = '${i}'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`); await sleep(25); };
  const slots = async () => JSON.parse(await probe(`JSON.stringify([].map.call(document.querySelectorAll('#staff g.slot:not(.ghost)'), function (g) { return [+g.getAttribute('data-slot'), +g.getAttribute('data-pos'), +g.getAttribute('data-acc')]; }))`));
  const count = (sel) => probe(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
  const setFrame = (h) => page.ev(`document.getElementById('f').style.height = '${h}px'`);
  const height = () => probe('Math.ceil(document.body.getBoundingClientRect().height)');
  const scene = async (key) => { const { notes, pos } = layout(key); for (let i = 0; i < 7; i++) { const p = await pt(i, pos[i]); await page.click(p.x, p.y); await sleep(15); if (notes[i].a !== 0) await press('#' + SIGN_ID[notes[i].a]); } return { notes, pos }; };
  return { page, probe, press, text, selectKey, slots, count, setFrame, height, scene, pt, centre, origin, setStep: (s) => { step = s; }, close: () => page.close() };
}

const tallest = {};
for (const width of [360, 700]) {
  for (const scheme of ['light', 'dark']) {
    const tag = `${width}${scheme[0]}`, m = await mount(width), { page, probe } = m;
    m.setStep(`${tag}`);
    try {
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(250);
      const first = await m.pt(0, 0), blockStep = 4.4 * (first.w / 460);
      R.check(`${tag}_stepPx`, Math.round(first.step * 100) / 100, (v) => v >= 1.7 * blockStep, { atLeast: 1 }); numbers[`${tag}_blocksStepPx`] = Math.round(blockStep * 100) / 100; numbers[`${tag}_staffPx`] = [Math.round(first.w), Math.round(first.h)];
      const h0 = await m.height(); R.check(`${tag}_frameHeightFirstRender`, h0, (v) => v > 150 && v < 900, { atLeast: 1 });
      R.check(`${tag}_noSidewaysScroll_overflowPx`, await probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'), (v) => v <= 0, { atLeast: -2000 });
      R.check(`${tag}_startsEmpty_heads`, await m.count('#staff g.slot'), (v) => v === 0, { atLeast: 0 });
      R.check(`${tag}_checkIsOffAtStart`, await probe(`document.getElementById('check').disabled`), (v) => v === true, {});
      R.check(`${tag}_prompt`, await m.text('#prompt'), (v) => v === 'Write the E flat major scale: seven notes going up, a letter and a sign for each.', {});
      // contrast of ink on paper in this scheme
      const lum = (c) => { const v = c.match(/\d+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const cols = JSON.parse(await probe(`JSON.stringify({ bg: getComputedStyle(document.body).backgroundColor, ink: getComputedStyle(document.getElementById('prompt')).color, muted: getComputedStyle(document.body).color })`));
      const contrast = (a, b) => { const hi = Math.max(lum(a), lum(b)), lo = Math.min(lum(a), lum(b)); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; };
      R.check(`${tag}_inkOnPaperContrast`, contrast(cols.bg, cols.ink), (v) => v >= 4.5, { atLeast: 1 }); R.check(`${tag}_mutedOnPaperContrast`, contrast(cols.bg, cols.muted), (v) => v >= 4.5, { atLeast: 1 });
      R.check(`${tag}_thePageIs${scheme}_bgLuminance`, Math.round(lum(cols.bg) * 1000) / 1000, (v) => (scheme === 'dark' ? v < 0.2 : v > 0.8), { atLeast: 0 });

      // the browser's own accessible names (the staff, the seven buttons) and the tab stops
      // the browser's own accessible names: read from the SAME bytes served as the top-level document (a sandboxed opaque-origin frame is not in the DevTools tree the way the 1234 measure reads names; the clicks above are on the shipped mount)
      let nameOf = async () => '';
      let top = null;
      if (scheme === 'light') {
        top = await openPage({ dir: VAULT, width, height: 900, pageHtml: fs.readFileSync(path.join(VAULT, FILE), 'utf8') }); await sleep(600);
        nameOf = async (id) => { const n = await top.findNode((_, at) => at.id === id); if (!n) return `ERR no #${id}`; const ax = (await top.send('Accessibility.getPartialAXTree', { nodeId: n.nodeId, fetchRelatives: false })).result.nodes[0]; return ax?.name?.value ?? ''; };
      }
      if (scheme === 'light') {
        R.check(`${tag}_staffAccessibleName`, await nameOf('staff'), (v) => /^Treble staff with seven note places\./.test(v), {});
        const names = []; for (const id of ['sign0', 'sign1', 'sign2', 'sign3', 'sign4', 'up', 'down']) names.push(await nameOf(id));
        R.check(`${tag}_sevenButtonNames`, names.join(' | '), (v) => v === 'double flat | flat | natural | sharp | double sharp | Move the chosen note up one step | Move the chosen note down one step', {});
        R.check(`${tag}_tabindexElements`, (await probe(`[].filter.call(document.querySelectorAll('[tabindex]'), function (e) { return +e.getAttribute('tabindex') >= 0; }).map(function (e) { return e.id; }).join(',')`)), (v) => v === 'staff', {});
        R.check(`${tag}_noAriaLabelOnNotesOrSigns_and_noTitle`, await probe(`document.querySelectorAll('#staff [aria-label], [title]').length`), (v) => v === 0, { atLeast: 0 });
        top.close();
      }

      // E flat major by real clicks, then the whole flow
      const eb = KEYS[3]; await m.selectKey(3); const lay = await m.scene(eb);
      const placed = await m.slots();
      R.check(`${tag}_realClicksPlacedSevenPositions`, JSON.stringify(placed.map((s) => s[1])), (v) => v === JSON.stringify(lay.pos), {});
      R.check(`${tag}_realClicksSetTheSigns`, JSON.stringify(placed.map((s) => s[2])), (v) => v === JSON.stringify(lay.notes.map((n) => n.a)), {});
      R.check(`${tag}_checkOnAtSevenNotes`, await probe(`document.getElementById('check').disabled`), (v) => v === false, {});
      await m.press('#check'); const okMsg = await m.text('#msg');
      R.check(`${tag}_checkSaysCorrectOnEbMajor`, okMsg.slice(0, 40), (v) => /^Correct\. E♭ F G A♭ B♭ C D/.test(v), {});
      R.check(`${tag}_sevenTicksNoCross`, `${await m.count('#staff .mark.ok')}/${await m.count('#staff .mark.no')}`, (v) => v === '7/0', {});
      numbers[`${tag}_heightAfterCorrect`] = await m.height();
      // the wrong spellings
      await m.press('#clear'); await m.selectKey(3); await m.scene(eb);
      const g3 = await m.pt(3, lay.pos[3] - 1); await page.click(g3.x, g3.y); await sleep(15); await m.press('#sign3'); await m.press('#check');   // A flat tapped one step down and sharpened: G sharp
      const wrong = await m.text('#msg'); R.check(`${tag}_namesWrongSentence`, wrong.slice(0, 120), (v) => /Each letter once: you used G twice and no A\./.test(v) && /names are wrong/.test(v), {});
      R.check(`${tag}_oneCrossAfterWrongName`, `${await m.count('#staff .mark.ok')}/${await m.count('#staff .mark.no')}`, (v) => v === '6/1', {});
      numbers[`${tag}_heightAfterWrongName`] = await m.height();
      await m.press('#show'); R.check(`${tag}_showAnswerDrawsSevenGhosts`, await m.count('#staff g.slot.ghost'), (v) => v === 7, { atLeast: 1 }); numbers[`${tag}_heightWithAnswerShown`] = await m.height();
      await m.press('#show'); await m.press('#clear'); R.check(`${tag}_clearEmptiesTheStaff`, await m.count('#staff g.slot'), (v) => v === 0, { atLeast: 0 });
      // a wrong start and wrong half steps by clicks (all natural, E flat major asked)
      for (let i = 0; i < 7; i++) { const p = await m.pt(i, i - 2); await page.click(p.x, p.y); await sleep(15); }   // C D E F G A B: right letters from C, wrong start
      await m.press('#check'); const w2 = await m.text('#msg'); numbers[`${tag}_heightAfterWrongStart`] = await m.height(); R.check(`${tag}_wrongStartSentence`, w2.slice(0, 100), (v) => /^Start: the scale starts on E flat; place 1 is C\./.test(v), {});
      await m.press('#clear');

      // every key: written by real clicks, Check says "Correct." with seven ticks; the frame height of each; the tallest
      let hmax = h0, bad = [];
      const keyList = scheme === 'light' || width === 360 ? KEYS : KEYS.slice(0, 4);
      for (const key of keyList) {
        const i = KEYS.indexOf(key); await m.selectKey(i); const l = await m.scene(key); await m.press('#check');
        const msg = await m.text('#msg'), ticks = await m.count('#staff .mark.ok'), crosses = await m.count('#staff .mark.no'), h = await m.height(); hmax = Math.max(hmax, h);
        if (!/^Correct\. /.test(msg) || ticks !== 7 || crosses !== 0) bad.push(`${key.kind} ${key.name}: ${msg.slice(0, 50)} ${ticks}/${crosses}`);
        await m.press('#clear');
      }
      R.check(`${tag}_everyKeyWrittenByClicksIsCorrect_${keyList.length}keys`, bad.join('; '), (v) => v === '', {}); numbers[`${tag}_keysTried`] = keyList.length;
      // the tallest state: the answer shown over a wrong full staff with the longest message (the tallest key's wrong families)
      hmax = Math.max(hmax, numbers[`${tag}_heightAfterWrongName`], numbers[`${tag}_heightWithAnswerShown`], numbers[`${tag}_heightAfterWrongStart`]); tallest[tag] = hmax; numbers[`${tag}_tallestFrameHeightPx`] = hmax; numbers[`${tag}_embedHeightPx`] = hmax + 4;
      // nothing is cut at the frame bottom: a frame of exactly the tallest height + 4 does not scroll, in a long-message state
      await m.selectKey(7); await m.scene(KEYS[7]);   // G flat major (the tallest ledger-line case is a key written high)
      await m.press('#show'); await m.press('#check'); await m.setFrame(hmax + 4); await sleep(150);
      R.check(`${tag}_frameOfTallestPlus4_vScrollPx`, await probe('document.documentElement.scrollHeight - document.documentElement.clientHeight'), (v) => v <= 0, { atLeast: -2000 });
      R.check(`${tag}_frameOfTallestPlus4_hScrollPx`, await probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'), (v) => v <= 0, { atLeast: -2000 });
      await m.setFrame(900);
      if (scheme === 'light' || width === 700) { await page.shot(path.join(OUT, `write-the-scale-${tag}.png`), { x: 0, y: 0, width: width + 20, height: Math.min(hmax + 20, 900) }); }

      // keyboard: arrows on the focused staff (a real key press)
      await m.press('#clear'); const c0 = await m.pt(0, 4); await page.click(c0.x, c0.y); await sleep(20);
      const key = async (k) => { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: { ArrowUp: 38, ArrowDown: 40, ArrowRight: 39, ArrowLeft: 37, Delete: 46 }[k] }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: { ArrowUp: 38, ArrowDown: 40, ArrowRight: 39, ArrowLeft: 37, Delete: 46 }[k] }); await sleep(20); };
      await key('ArrowUp'); await key('ArrowUp'); const afterUp = await m.slots(); R.check(`${tag}_twoArrowUpsMoveTheNoteTwoSteps`, JSON.stringify(afterUp[0]), (v) => v === JSON.stringify([0, 6, 0]), {});
      await key('ArrowRight'); await key('ArrowDown'); const afterDown = await m.slots(); R.check(`${tag}_arrowDownOnAnEmptyPlaceStartsAtE4`, JSON.stringify(afterDown.map((s) => s.slice(0, 2))), (v) => v === JSON.stringify([[0, 6], [1, 0]]), {});
      await key('Delete'); R.check(`${tag}_deleteClearsTheChosenPlace`, await m.count('#staff g.slot'), (v) => v === 1, { atLeast: 0 });
      // the nudge buttons by real clicks
      await m.press('#clear'); const c1 = await m.pt(2, 3); await page.click(c1.x, c1.y); await sleep(20); await m.press('#up'); await m.press('#up'); await m.press('#down'); const nudged = await m.slots();
      R.check(`${tag}_nudgeButtons`, JSON.stringify(nudged[0]), (v) => v === JSON.stringify([2, 4, 0]), {});

      // one touch tap at 360 (a real touch event the browser turns into a click)
      if (width === 360 && scheme === 'light') {
        await m.press('#clear'); await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
        const p = await m.pt(4, 5); await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(200);
        R.check(`${tag}_oneTouchTapPlacesAnote`, JSON.stringify(await m.slots()), (v) => v === JSON.stringify([[4, 5, 0]]), {});
        await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      }
      const errs = await page.ev('window.__err.slice()'); R.check(`${tag}_noConsoleOrPageError_count`, errs.length, (v) => v === 0, { atLeast: 0 }); if (errs.length) numbers[`${tag}_errors`] = errs.slice(0, 3);
    } finally { m.close(); }
  }
}
numbers.tallestByRun = tallest;
finishMeasure({ tag: 'write-the-scale-1235', verdict, numbers, errors });
console.log(JSON.stringify(numbers));
console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true);
console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`);
process.exit(ok ? 0 : 1);
