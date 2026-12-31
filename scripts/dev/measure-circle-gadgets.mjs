// 2026-11-19-0900 - the four CIRCLE OF FIFTHS gadgets (circle_of_fifths, circle_exercise_key_to_signature, _signature_to_key, _neighbours) and, from 2026-11-23-1025, the three RING exercises (circle_exercise_outer_ring, _inner_ring, _signature_counts) and, from 2026-11-25-1041, `hear the distance` (circle_exercise_hear_distance) and the drawing fifths_on_a_line.svg in real headless Chrome, in the SHIPPED mount: a blob: URL inside <iframe sandbox="allow-scripts"> at 800 and at 360 px wide.
// Measured: the CONTENT HEIGHT of each file in every state (the explorer on all twelve sectors and both spellings of the sixth; each exercise on every key in its states), that it is ONE height, that the page does not scroll vertically when the iframe is exactly that tall, and not horizontally;
// one full flow per file with REAL mouse clicks (DevTools Input.dispatchMouseEvent at the real box of each sector, key or button); the explorer's staff, strip and Play (the real Web Audio graph, the pitches heard); and that moving the real pointer over the wheel, the buttons, the staff and the
// strip changes NOTHING (a screenshot and the DOM compared before and after). Light shots.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-circle-gadgets.mjs [--vault ~/projects/music-theory] [--out <dir>] [--only <file fragment>[,<another>]]        exit 0 = every verdict true
// A heavy run: start it as `node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what "<label>" -- node scripts/dev/measure-circle-gadgets.mjs ...`, one at a time. The three ring exercises (one level each since 2026-11-24-1038) are measured in every state (the first state, every wrong answer, every right tap in turn, built, Start over in the middle and after the end)
// and with real clicks; --vault may be a scratch vault holding the generated files WITH their captions (what the embed height has to include).
// 2026-11-29-1061: the ring exercises also ANY ORDER (a later sector tapped first, every empty sector picked, a scrambled run, a placed sector tapped, real keys), the strip in the inner ring too, and the counts' staff: the major scale of the picked key as Chrome lays it out (read back from the
// drawing, with screenshots of each key in <out>/<file>-staff-<key>-<width>.png).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { stripSvgCaption } from './caption-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, probeVerdicts, readingChecker, trackProbe } from './probe-errors-core.mjs';   // 2026-12-18-1195: a probe that answers 'ERR ...' (a tap on a missing element) is a FALSE verdict naming the element and the step
import { pagePath } from './retired-pages.mjs';
countVerdicts(() => { try { reportLeftoverProbeErrors(); } catch { /* nothing mounted yet */ } return verdict; }); // 1142 A.2: the verdict count is printed on every exit, a crash included; 1195: the missing elements found so far are counted in it too

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/circle-gadgets')).replace(/^~/, os.homedir());
const only = arg('--only', '');
fs.mkdirSync(OUT, { recursive: true });
const INSTRUMENT = `<script>(function () {
  var A = window.AudioContext;
  window.AudioContext = class extends A { createGain() { var g = super.createGain(), l = g.gain.linearRampToValueAtTime.bind(g.gain); g.gain.linearRampToValueAtTime = function (v, t) { parent.postMessage({ peak: v, pt: t }, '*'); return l(v, t); }; return g; }   /* 2026-12-18-1201c: the envelope gain of each voice is the only gain that ramps: one ramp = one voice */
    createOscillator() { var o = super.createOscillator(), s = o.start.bind(o); o.start = function (t) { parent.postMessage({ hz: o.frequency.value, t: t }, '*'); return s(t); }; return o; } };
  window.__rnd = []; window.__earRandom = function () { return window.__rnd.length ? window.__rnd.shift() : Math.random(); };
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
// 2026-12-18-1195: every mount keeps the ERR answers of its probe; the first loop and the level walk report theirs per (file, width), reportLeftoverProbeErrors() reports every other mount's at the end
const MOUNTS = []; let STEP = '';
process.on('exit', () => { try { reportLeftoverProbeErrors(); const names = Object.keys(verdict).filter((k) => /_missing /.test(k) && verdict[k] !== true); if (names.length) fs.writeSync(1, `missing elements (${names.length}), each a false verdict:\n  ${names.slice(0, 30).join('\n  ')}${names.length > 30 ? `\n  ... and ${names.length - 30} more` : ''}\n`); } catch { /* nothing to say */ } });   // also on a crash: the names, not only the count
function reportProbeErrors(tag, g) { if (g.reported) return; g.reported = true; Object.assign(verdict, probeVerdicts(tag, g.probeErrors)); }
function reportLeftoverProbeErrors() { for (const g of MOUNTS) reportProbeErrors(g.tag, g); }
async function mount(file, width) {
  const served = fs.readFileSync(pagePath(path.join(VAULT, file)), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:900px;border:0;display:block"></iframe>
<script>
  window.__hz = []; window.__peaks = []; window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.hz !== undefined) window.__hz.push(+d.hz.toFixed(2)); if (d.peak !== undefined) window.__peaks.push([+d.peak.toFixed(4), +d.pt.toFixed(3)]); if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 5); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 960, pageHtml: host });
  await sleep(700);
  const probeErrors = [], probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors, () => STEP);
  const centre = async (sel) => { const r = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`); if (!r || typeof r !== 'object') throw new Error(`no visible ${sel}`); return r; };
  const press = async (sel) => { const c = await centre(sel); await page.click(c.x, c.y); await sleep(120); };
  // 2026-11-30-1067z: the ring pages have no Start over; the note opened again is the frame loaded again
  const reload = async () => { await page.ev(`(function () { var f = document.getElementById('f'); window.__loaded = false; f.onload = function () { window.__loaded = true; }; f.src = f.src; return 1; })()`); for (let i = 0; i < 200 && !(await page.ev('window.__loaded === true')); i++) await sleep(25); await sleep(250); };
  const mounted = {
    page, probe, press, reload, probeErrors, tag: `${file.replace(/^.*\//, '').replace(/\.html$/, '')}@${width}`, reported: false,
    height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'),
    hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'),
    setHeight: (h) => page.ev(`document.getElementById('f').style.height = '${h}px'`),
    vScroll: () => probe('document.documentElement.scrollHeight - document.documentElement.clientHeight'),
    hz: () => page.ev('window.__hz.slice()'), clearHz: () => page.ev('window.__hz.length = 0; window.__peaks.length = 0'), peaks: () => page.ev('window.__peaks.slice()'), errs: () => page.ev('window.__err.slice()'),
    shot: async (name, h) => { for (const scheme of ['light', 'dark', 'light']) {          // 2026-11-30-1078: back to light afterwards: the pages follow the theme now, and the checks that follow read light colours
 await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(120); await page.shot(path.join(OUT, `${name}-${scheme}.png`), { x: 0, y: 0, width, height: h }); } },
  };
  MOUNTS.push(mounted); STEP = mounted.tag;
  return mounted;
}
const DIR = 'circle_of_fifths/resources/html/';
const NAMES = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const SIGNED = (i, alt) => i === 6 ? (alt ? -6 : 6) : i < 6 ? i : i - 12;
const SECTOR_OF = (name) => NAMES.indexOf(name) >= 0 ? NAMES.indexOf(name) : name === 'G♭' ? 6 : -1;
const verdict = {}, numbers = { heights: {} };
const EMBED_1194 = { circle_exercise_neighbours: 557, circle_exercise_hear_distance: 702, circle_exercise_key_to_signature: 284, circle_exercise_signature_to_key: 597 };   // the notes' embed numbers (content + the plugin's 4 px, 1194): the frame of every state must fit 2026-12-29-1324: neighbours 509 to 557, hear the distance 654 to 702 (the outer ring, 48 px)
const keyRandom = (i, alt) => i === 6 ? [(6.5) / 12, alt ? 0.25 : 0.75] : [(i + 0.5) / 12];
for (const f of ['circle_of_fifths', 'circle_exercise_key_to_signature', 'circle_exercise_signature_to_key', 'circle_exercise_neighbours', 'circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_signature_counts', 'circle_exercise_hear_distance'].filter((x) => !only || only.split(',').some((o) => x.includes(o)))) {
  numbers.heights[f] = {};
  for (const width of f === 'circle_exercise_outer_ring' || f === 'circle_exercise_hear_distance' ? [800, 700, 360] : [800, 360]) {   // 2026-12-18-1201c: hear the distance also at 700 (its Together buttons)         // 2026-11-27-1051: the outer-ring file (the middle ring since 2026-12-14-1149) also in a 700 px column
    const g = await mount(DIR + f + '.html', width); const hs = new Set(); const tag = `${f}${width}`;
    const click = (sel) => g.probe(`(function(){ var e = document.querySelector(${JSON.stringify(sel)}); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; })()`);
    let nSamples = 0; const byLabel = {}; const bare = new Set(); const sample = async (label) => { STEP = `${tag} ${label}`; const h = await g.height(); hs.add(h); nSamples++; byLabel[label] = h; if (RING) bare.add(h - await g.probe(`(function () { var e = document.getElementById('feedback'); return e && e.textContent ? Math.round(e.getBoundingClientRect().height + 6) : 0; })()`)); if ((await g.hOverflow()) > 0) verdict[`${tag}_${label}_horizontalScroll`] = false; return h; };
    const text = (sel) => g.probe(`(function(){ var e = document.querySelector(${JSON.stringify(sel)}); return e ? e.textContent : null; })()`);
    const count = (sel) => g.probe(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
    const seed = (i, alt) => g.probe(`(window.__rnd = ${JSON.stringify(keyRandom(i, alt))}, 1)`);
    // the ring exercises (one level, always from C): read the lit sector, play the right answer, play a wrong one
    const RING = ['circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_signature_counts'].includes(f), ONE_LEVEL = RING || f === 'circle_exercise_hear_distance';
    const strip = async () => (await g.probe(`(function () { var s = document.getElementById('notestrip'); if (!s) return null; var t = Array.prototype.slice.call(s.children), r = s.getBoundingClientRect(), tops = t.map(function (e) { return Math.round(e.getBoundingClientRect().top); });
        var spare = t.map(function (e) { var q = document.createRange(); q.selectNodeContents(e); return { room: e.clientWidth - q.getBoundingClientRect().width, lines: q.getClientRects().length }; });
        return { names: t.map(function (e) { return e.textContent; }), now: t.map(function (e, i) { return e.className === 'now' ? i : -1; }).filter(function (i) { return i >= 0; }), rows: tops.filter(function (v, i) { return tops.indexOf(v) === i; }).length,
          fit: spare.every(function (q) { return q.room >= 0 && q.lines === 1; }) && t.every(function (e) { var b = e.getBoundingClientRect(); return b.left >= r.left - 0.5 && b.right <= r.right + 0.5; }), leastSpare: Math.round(Math.min.apply(null, spare.map(function (q) { return q.room; })) * 10) / 10,
          w: Math.round(r.width), h: Math.round(r.height), tile: Math.round(t[0].getBoundingClientRect().width * 10) / 10 }; })()`)) || { names: [], now: [], rows: 0, fit: false };
    // 2026-11-29-1061: real keys (DevTools key events), to the sector that holds the focus
    const key = async (name, code, text) => { await g.page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name === ' ' ? 'Space' : name, windowsVirtualKeyCode: code, ...(text ? { text } : {}) }); await g.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name === ' ' ? 'Space' : name, windowsVirtualKeyCode: code }); await sleep(120); };
    const viewShot = (name) => g.page.shot(path.join(OUT, `${name}-${width}.png`), { x: 0, y: 0, width, height: [...hs][0] ?? 600 });
    const focused = () => g.probe(`(function(){ var e = document.activeElement; return e && e.getAttribute('data-ring') ? e.getAttribute('data-ring') + e.getAttribute('data-sector') : ''; })()`);
    const lit = async (ring) => Number(await g.probe(`(function(){ var e = document.querySelector('.seg.${ring}.lit'); return e ? e.getAttribute('data-sector') : '-1'; })()`));
    const finished = async () => /^Exercise done/.test(await text('#prompt'));
    const wrongTile = async (litSector) => g.probe(`(function(){ var b = Array.prototype.filter.call(document.querySelectorAll('#bank button'), function (x) { return !x.disabled && x.id !== 'tile-${litSector}' && !x.classList.contains('wrongbtn'); })[0]; return b ? b.id : null; })()`);
    const countId = (n) => (n === 0 ? 'count-0' : n > 0 ? `count-s${n}` : `count-f${-n}`);
    verdict[`${tag}_loadsWithoutErrors`] = (await g.errs()).length === 0;
    // 2026-12-16-1168 (circle-family step 4): the last two exercises are built from the one exercise template; false on the pages from before that step
    if (f === 'circle_exercise_key_to_signature' || f === 'circle_exercise_hear_distance') verdict[`${tag}_builtFromTheExerciseTemplate`] = fs.readFileSync(path.join(VAULT, DIR + f + '.html'), 'utf8').split('\n').slice(0, 3).join('\n').includes('templates/circle/circle-exercise.template.html');
    const h0 = await sample('fresh');
    await g.setHeight(h0); const vs = await g.vScroll(); numbers[`${tag}_vScrollAtItsOwnHeight`] = vs; verdict[`${tag}_noVerticalScrollAtItsOwnHeight`] = vs <= 0; await g.setHeight(900);
    if (f === 'circle_of_fifths') {
      for (let k = 0; k < 12; k++) for (const alt of k === 6 ? [false, true] : [false]) {
        await click(`.seg.major[data-sector="${k}"]`); if (alt) await click(`.seg.major[data-sector="6"]`); await sample(`sector${k}${alt ? 'alt' : ''}`);
      }
    } else if (f === 'circle_exercise_key_to_signature') {
      for (let k = 0; k < 12; k++) for (const alt of k === 6 ? [false, true] : [false]) {
        for (const lv of ['easy', 'hard']) {
          await click(`#level-${lv}`); await seed(k, alt); await click('#again'); await sample(`k${k}${alt ? 'alt' : ''}_count`);
          const n = SIGNED(k, alt); const id = n === 0 ? 'count-0' : n > 0 ? `count-s${n}` : `count-f${-n}`;
          await click(`#${id}`); await sample(`k${k}${alt ? 'alt' : ''}_notes`);
          if (lv === 'hard') { await click('.pick[data-letter="0"]'); await sample(`k${k}${alt ? 'alt' : ''}_gaveup`); }
        }
      }
    } else if (f === 'circle_exercise_signature_to_key') {
      for (let k = 0; k < 12; k++) for (const alt of k === 6 ? [false, true] : [false]) {
        await click('#level-hard'); await seed(k, alt); await click('#again'); await sample(`k${k}${alt ? 'alt' : ''}_fresh`);
        await click(`.seg.major[data-sector="${k}"]`); await sample(`k${k}${alt ? 'alt' : ''}_oneRight`);
        await click(`.seg.minor[data-sector="${(k + 5) % 12}"]`); await sample(`k${k}${alt ? 'alt' : ''}_gaveup`);
      }
    } else if (f === 'circle_exercise_hear_distance') {
      // 2026-11-25-1041: every state of the page: fresh; one key picked (all twelve); two keys picked (every one of the 144 pairs: the longest rows are the far pairs and F-sharp's); a new pair after a third tap; the same key twice; Pair A and Pair B marked on the wheel; a wrong answer, a right answer,
      // Next pair (40 draws, each answered wrong then right); Start over in the middle and after an answer. One height in all of them (the rows have a fixed minimum height).
      const sectors = [...Array(12).keys()];
      for (const k of sectors) { await click(`.seg.major[data-sector="${k}"]`); await sample(`one${k}`); for (let j = 0; j < 12; j++) { await click(`.seg.major[data-sector="${k}"]`); await click(`.seg.minor[data-sector="${j}"]`); await sample(`pair${k}_${j}`); } }
      await click('#playA'); await sample('pairA_playing'); await sleep(8600); await click('#playB'); await sample('pairB_playing'); await sleep(8600);
      await click('#togetherA'); await sample('togetherA_playing'); await sleep(5200); await click('#togetherB'); await sample('togetherB_playing'); await sleep(5200);   // 2026-12-18-1201c: the frame holds while a pair sounds together
      for (let n = 0; n < 40; n++) {
        await click('#next'); await sample(`next${n}`);
        const wrongB = n % 2 ? 'ansA' : 'ansB'; await click(`#${wrongB}`); await sample(`answered${n}`); await click('#ansA'); await click('#ansB'); await sample(`answeredBoth${n}`);
      }
      await click('#startover'); await sample('startedOver'); await click('.seg.major[data-sector="6"]'); await click('.seg.major[data-sector="0"]'); await click('#ansA'); await click('#startover'); await sample('startedOverAfterAnswer');
    } else if (RING) {
      const tiles = f !== 'circle_exercise_signature_counts', ring = f === 'circle_exercise_inner_ring' ? 'minor' : 'major';
      await sample('fresh');
      if (tiles) { for (let guard = 0; guard < 12; guard++) { const w = await wrongTile(await lit(ring)); if (!w) break; await click(`#${w}`); await sample(`wrong${guard}`); } }
      else { const first = await lit('major'); for (const n of [1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6, 0].filter((n) => n !== SIGNED(first, false))) { await click(`#${countId(n)}`); await sample(`wrong${n}`); } /* 2026-12-18-1195: the typed-key step (#typed, #typedgo) is gone: the page has had nothing to type since 1068z (verdict _nothingToType) and the step had been failing unseen */ }
      await g.reload(); await sample('reloaded');
      for (let guard = 0; guard < 40 && !(await finished()); guard++) {
        const c = await lit(ring);
        if (tiles) { const w = await wrongTile(c); if (w) { await click(`#${w}`); await sample(`step${guard}_wrong`); } await click(`#tile-${c}`); }
        else { await click(`#${countId(c === 0 ? 1 : 0)}`); await sample(`step${guard}_wrong`); await click(`#${countId(SIGNED(c, false))}`); }
        await sample(`step${guard}`);
      }
      await sample('built'); await g.reload(); await sample('reloadedAfterTheEnd');
      // 2026-11-29-1061: any order. Every sector picked from the first state (with every wrong answer for it: the longest words are the far slots'), then a whole run in a scrambled order, a placed sector tapped after each answer
      const sector = (k) => click(`.seg.${ring}[data-sector="${k}"]`), open = f === 'circle_exercise_outer_ring' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      const everyWrong = async (k, label) => {
        if (tiles) { for (let guard = 0; guard < 12; guard++) { const w = await wrongTile(k); if (!w) break; await click(`#${w}`); await sample(`${label}_wrong${guard}`); } }
        else for (const n of [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6].filter((n) => (k === 6 ? Math.abs(n) !== 6 : n !== SIGNED(k, false)))) { await click(`#${countId(n)}`); await sample(`${label}_wrong${n}`); }
      };
      for (const k of open) { await g.reload(); await sector(k); await sample(`pick${k}`); verdict[`${tag}_pick${k}IsLit`] = (await lit(ring)) === k; await everyWrong(k, `pick${k}`); if (!tiles && k === 6) { await click('.seg.major[data-sector="6"]'); await sample('pick6_flats'); await g.reload(); await sector(6); await sector(6); await sample('pick6_flatsFresh'); await everyWrong(6, 'pick6_flats'); } }
      await g.reload();
      const SCRAMBLED = [6, 11, 3, 9, 1, 7, 4, 10, 2, 8, 5].concat(f === 'circle_exercise_outer_ring' ? [] : [0]);
      for (const [at, k] of SCRAMBLED.entries()) {
        await sector(k); await sample(`any${at}_picked`);
        if (tiles) { const w = await wrongTile(k); if (w) { await click(`#${w}`); await sample(`any${at}_wrong`); } await click(`#tile-${k}`); }
        else { await click(`#${countId(k === 0 ? 1 : 0)}`); await sample(`any${at}_wrong`); await click(`#${countId(SIGNED(k, false))}`); }
        await sample(`any${at}_right`); if (at < SCRAMBLED.length - 1) { await sector(k); await sample(`any${at}_placedTapped`); }
      }
      verdict[`${tag}_anyOrderBuildsItAll`] = await finished(); await sample('builtAnyOrder'); await g.reload(); await sample('reloadedAfterAnyOrder');
      // the six sharps, then six o'clock with the longest words: the in-order run with the sentence about B before it
      if (!tiles) { for (let k = 0; k < 6; k++) await click(`#${countId(SIGNED(k, false))}`); await sample('sixAfterB'); await click('.seg.major[data-sector="6"]'); await sample('sixAfterB_flats'); await click(`#${countId(1)}`); await sample('sixAfterB_flatsWrong'); await g.reload(); }
    } else {
      for (let k = 0; k < 12; k++) {
        await click('#level-hard'); await seed(k, false); await click('#again'); await sample(`k${k}_fresh`);
        await click(`.seg.major[data-sector="${(k + 1) % 12}"]`); await sample(`k${k}_oneRight`);
        await click(`.seg.major[data-sector="${(k + 3) % 12}"]`); await sample(`k${k}_gaveup`);
      }
    }
    numbers.heights[f][width] = [...hs]; numbers[`${tag}_statesSampled`] = nSamples; if (hs.size > 1) { /* which states differ, when they do */ const mode = Object.values(byLabel).sort((a, b) => Object.values(byLabel).filter((x) => x === a).length - Object.values(byLabel).filter((x) => x === b).length).pop(); numbers[`${tag}_statesNotAtTheCommonHeight`] = Object.entries(byLabel).filter(([, h]) => h !== mode).slice(0, 12); }  if (RING) { numbers[`${tag}_heightWithoutTheFeedback`] = [...bare]; verdict[`${tag}_oneHeightInEveryStateWhenTheFeedbackIsTakenAway`] = bare.size === 1; }   // 2026-12-09-1129 (deliberate): the ring pages show their feedback (a wrong tap's words, the done text) in #feedback, which takes height only while it has words; the page height is the same ONE height plus that box (6 px margin + its lines)
    else verdict[`${tag}_oneHeightInEveryState`] = hs.size === 1;
    if (f !== 'circle_of_fifths' && !ONE_LEVEL) { await click('#level-medium'); await click('#reset'); }
    // ---- real mouse flows -----------------------------------------------------------------------------------------------------------------------------
    await g.setHeight([...hs][0] ?? 600);
    if (f === 'circle_of_fifths') {
      await g.press('.seg.major[data-sector="3"]');
      numbers[`${tag}_sectorClick`] = { title: await text('#title'), sig: await count('.acc.sig'), lit: await count('.key.lit'), seg: await count('.seg.lit'), nb: await count('.seg.nb'), opp: await count('.seg.opp') };
      verdict[`${tag}_realClickSectorSetsKey`] = /^A major/.test(await text('#title')) && (await count('.acc.sig')) === 3 && (await count('.key.lit')) === 8 && (await count('.seg.lit')) === 2 && (await count('.seg.nb')) === 4 && (await count('.seg.opp')) === 2;
      // 2026-12-10-1142 A.1: since 1090 the explorer also has the four instrument switches (`data-inst`: Piano, Guitar, Mandolin, Lute); the verdict is still that it has NO step buttons: Play
      // and the instrument switches are the only buttons, no #cw/#ccw, no "Clockwise" (before 1142 it expected Play alone, so it was false since 1090).
      const buttons = await g.probe(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll('button'), function (b) { return [b.textContent.trim(), b.hasAttribute('data-inst')]; }))`), change = await text('#change');
      numbers[`${tag}_buttons`] = { buttons, change };
      verdict[`${tag}_noStepButtons`] = (await count('#cw, #ccw')) === 0 && JSON.parse(buttons).every(([label, inst]) => label === 'Play' ? !inst : inst) && JSON.parse(buttons).filter(([label]) => label === 'Play').length === 1 && change === 'Choose a key on the wheel.' && !/Clockwise/.test(await g.probe('document.body.innerText'));
      await g.press('.seg.major[data-sector="4"]'); verdict[`${tag}_realSecondTapSetsTheKeyToo`] = /^E major/.test(await text('#title')) && (await count('.acc.sig')) === 4;
      await g.press('.seg.major[data-sector="8"]'); verdict[`${tag}_flatKeyShowsFlats`] = (await count('.acc.sig')) === 4 && /^A♭ major/.test(await text('#title'));
      await g.clearHz(); await g.press('#play'); await sleep(4600); const hz = await g.hz();
      verdict[`${tag}_realPlaySoundsTheScale`] = hz.length >= 8 && hz.length % 8 === 0 && JSON.stringify(hz.filter((_, i) => i % (hz.length / 8) === 0).map((x) => (Math.round(69 + 12 * Math.log2(x / 440)) + 1200) % 12)) === JSON.stringify([8, 10, 0, 1, 3, 5, 7, 8]);
    } else if (f === 'circle_exercise_key_to_signature') {
      // 2026-12-13-1147 A.1: a new question never repeats the key on screen (exRandomKey's `not`, since 1025), so seeding D (i = 2) when D was already showing drew a second, unseeded key (B major) and the flow crashed at the F-sharp pick. Move to B first, then seed D: D can never be the key on screen.
      await g.press('#level-easy'); await seed(5, false); await g.press('#again'); await seed(2, false); await g.press('#again');
      verdict[`${tag}_seededKeyIsTheOneOnScreen`] = /^Exercise: D major\./.test(await text('#prompt'));
      await g.press('#count-s2'); await g.press('.pick[data-letter="3"]'); await g.press('.pick[data-letter="0"]');
      verdict[`${tag}_realFlowBuildsTheSignature`] = /^Exercise done: D major has 2 sharps: F♯, C♯\./.test(await text('#prompt')) && /1\/1/.test(await text('#board'));
    } else if (f === 'circle_exercise_signature_to_key') {
      // 2026-12-14-1154: move off the key on screen before seeding the one wanted (a new question never repeats the key shown: with E-flat as the random first question the seed was lost, 1 time in 12; the same repair as key to signature's, 1147 A.1)
      await g.press('#level-easy'); await seed(5, false); await g.press('#again'); await seed(9, false); await g.press('#again');
      await g.press('.seg.major[data-sector="9"]'); await g.press('.seg.minor[data-sector="9"]');
      verdict[`${tag}_realFlowNamesKeyAndRelativeMinor`] = /^Exercise done\. This signature has 3 flats .*it is E♭ major, and its relative minor is Cm|its relative minor is C minor/.test(await text('#prompt')) && /1\/1/.test(await text('#board'));
    } else if (f === 'circle_exercise_outer_ring') {
      // (every real click on a sector goes to the middle of its WEDGE: an empty slot's label has no glyphs, so the middle of the whole group can fall outside it)
      // 2026-11-29-1061: the SEVENTH sector tapped first (real clicks): the question follows, a wrong key, the right one, the placed sector tapped again; then real keys on the wheel
      await g.press('.seg.major[data-sector="6"] path');
      verdict[`${tag}_realPickMarksTheKeyCountedFrom`] = JSON.stringify((await strip()).now) === '[3]' && (await g.probe(`document.getElementById('notestrip').getAttribute('aria-label')`)).endsWith('Marked: C, the key you count from.');
      verdict[`${tag}_realTapSeventhSectorAsksIt`] = (await lit('major')) === 6 && (await text('#prompt')) === 'Exercise: build the middle ring. C is given at the top. Count seven half steps up, six times, from C and tap that key.' && (await text('#sr')) === 'Count seven half steps up, six times, from C and tap that key.'; await viewShot(`${f}-pick7`);
      await g.press('#tile-1'); verdict[`${tag}_realWrongAfterALongerCount`] = /G is not seven half steps up, six times, from C\.$/.test(await text('#prompt')); await viewShot(`${f}-pick7-wrong`);
      await g.press('#tile-6'); verdict[`${tag}_realAnswerFillsTheTappedSector`] = (await count('.seg.major.found')) === 2 && (await count('.seg.major.found[data-sector="6"]')) === 1 && (await lit('major')) === 1 && JSON.stringify((await strip()).now) === '[3]'; await viewShot(`${f}-pick7-answered`);
      const askedBefore = await text('#prompt'); await g.press('.seg.major[data-sector="6"] path'); verdict[`${tag}_realPlacedSectorSaysSo`] = (await text('#sr')) === 'F♯/G♭ is already placed.' && (await text('#prompt')) === askedBefore && (await count('.seg.major.found')) === 2;
      await g.press('.seg.major[data-sector="3"] path'); await key('ArrowRight', 39); await key('ArrowRight', 39); verdict[`${tag}_realArrowsMoveTheFocusAndAskNothing`] = (await focused()) === 'major5' && (await lit('major')) === 3; await viewShot(`${f}-keys-focus`);
      await key('Enter', 13, '\r'); verdict[`${tag}_realEnterAsksTheFocusedSector`] = (await lit('major')) === 5; await viewShot(`${f}-keys-enter`);
      await key('ArrowRight', 39); await key('ArrowRight', 39); await key(' ', 32, ' '); verdict[`${tag}_realSpaceAsksTheFocusedSector`] = (await lit('major')) === 7 && /from F♯\/G♭ and tap that key\.$/.test(await text('#prompt'));
      await g.reload();
      // 2026-11-27-1051 (deliberate): the words count half steps; the strip of the twelve names from A: one row in a 700 or 800 px column, two of six at 360, every name on one line inside its tile (the highlighted, bold one too), the highlight on the key the question counts from (2026-11-29-1065, deliberate: in this default order the last key tapped; none once the ring is built), a real click on it does nothing
      const AFTER = [3, 10, 5, 0, 7, 2, 9, 4, 11, 6, 1, 8], follow = []; let fits = true, least = 1e9;
      const look = async (i) => { const s = await strip(); follow.push(JSON.stringify(s.now) === JSON.stringify(i === null ? [] : [i])); fits = fits && s.fit; least = Math.min(least, s.leastSpare ?? -1); return s; };
      const s0 = await look(AFTER[0]); numbers[`${tag}_strip`] = { rows: s0.rows, width: s0.w, height: s0.h, tile: s0.tile }; numbers[`${tag}_fitsTheEmbed642`] = h0 <= 642;
      verdict[`${tag}_stripTwelveNamesFromA`] = JSON.stringify(s0.names) === JSON.stringify(['A', 'A♯/B♭', 'B', 'C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭']);
      verdict[`${tag}_stripRows`] = s0.rows === (width === 360 ? 2 : 1);
      const domBefore = await g.probe('document.body.innerHTML'); let tapped = false; if (s0.names.length) { await g.press('#notestrip > :nth-child(11)'); tapped = true; } verdict[`${tag}_realClickOnTheStripDoesNothing`] = tapped && (await g.probe('document.body.innerHTML')) === domBefore;
      await g.press('#tile-11'); verdict[`${tag}_realWrongTileSaysWhy`] = /F is five half steps above C, not seven\.$/.test(await text('#prompt')) && (await count('.seg.major.found')) === 1; await look(AFTER[0]);
      for (const k of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) { await g.press(`#tile-${k}`); await look(k === 11 ? null : AFTER[k]); if (k === 6) await g.shot(`${f}-mid-${width}`, h0); }
      numbers[`${tag}_stripLeastSpareWidthInATile`] = least; verdict[`${tag}_stripHighlightFollowsTheRealTaps`] = follow.length === 13 && follow.every(Boolean); verdict[`${tag}_stripNamesFitTheirTilesInEveryState`] = fits;
      verdict[`${tag}_realFlowBuildsTheMiddleRing`] = /^Exercise done\. The middle ring, clockwise from C: C, G, D, A, E, B, F♯\/G♭, D♭, A♭, E♭, B♭, F\./.test(await text('#prompt')) && (await count('.seg.major.found')) === 12;
      await g.reload(); verdict[`${tag}_realReloadStartsAgain`] = (await count('#startover')) === 0 && (await count('.seg.major.found')) === 1 && /^Exercise: build the middle ring\. C is given at the top\./.test(await text('#prompt')) && (await count('#bank button.wrongbtn')) === 0;
    } else if (f === 'circle_exercise_inner_ring') {
      // 2026-11-29-1061: a later minor slot tapped first; the strip (one row wide, two of six at 360, the MAJOR key marked, nothing in it tapped); real keys
      const s0 = await strip(); numbers[`${tag}_strip`] = { rows: s0.rows, width: s0.w, height: s0.h, tile: s0.tile, leastSpare: s0.leastSpare };
      verdict[`${tag}_stripTwelveNamesFromA`] = JSON.stringify(s0.names) === JSON.stringify(['A', 'A♯/B♭', 'B', 'C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭']); verdict[`${tag}_stripRows`] = s0.rows === (width === 360 ? 2 : 1); verdict[`${tag}_stripMarksCAtTheStart`] = JSON.stringify(s0.now) === '[3]' && s0.fit;
      const domBefore = await g.probe('document.body.innerHTML'); await g.press('#notestrip > :nth-child(11)'); verdict[`${tag}_realClickOnTheStripDoesNothing`] = (await g.probe('document.body.innerHTML')) === domBefore;
      await g.press('.seg.minor[data-sector="6"] path'); const s6 = await strip();
      verdict[`${tag}_realTapSeventhSectorAsksIt`] = (await lit('minor')) === 6 && (await text('#prompt')) === 'Exercise: build the inner ring. Tap the relative minor of F♯/G♭ major: it goes under F♯/G♭.' && JSON.stringify(s6.now) === '[9]' && s6.fit && (await count('.seg.major.tonic[data-sector="6"]')) === 1; await viewShot(`${f}-pick7`);
      await g.press('#tile-6'); verdict[`${tag}_realAnswerFillsTheTappedSlot`] = (await count('.seg.minor.found')) === 1 && (await count('.seg.minor.found[data-sector="6"]')) === 1 && (await lit('minor')) === 0 && JSON.stringify((await strip()).now) === '[3]'; await viewShot(`${f}-pick7-answered`);
      await g.press('.seg.minor[data-sector="6"] path'); verdict[`${tag}_realPlacedSlotSaysSo`] = (await text('#sr')) === 'D♯/E♭ minor is already placed.';
      const dom2 = await g.probe('document.body.innerHTML'); await g.press('.seg.major[data-sector="4"] path'); verdict[`${tag}_realOuterRingTapDoesNothing`] = (await g.probe('document.body.innerHTML')) === dom2;
      let fits = true, follows = true; for (let k = 1; k < 12; k++) { if (k === 6) continue; await g.press(`.seg.minor[data-sector="${k}"] path`); const s = await strip(); fits = fits && s.fit; follows = follows && JSON.stringify(s.now) === JSON.stringify([(([0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5][k] + 3) % 12)]); }
      verdict[`${tag}_stripMarksTheMajorOfEveryPickedSlot`] = follows; verdict[`${tag}_stripNamesFitTheirTilesForEveryMark`] = fits;
      await g.press('.seg.minor[data-sector="3"] path'); await key('ArrowRight', 39); await key('Enter', 13, '\r'); verdict[`${tag}_realKeysAskTheFocusedSlot`] = (await focused()) === 'minor4' && (await lit('minor')) === 4; await viewShot(`${f}-keys-enter`);
      await g.reload();
      await g.press('#tile-1'); verdict[`${tag}_realWrongSaysThreeHalfSteps`] = /three half steps below its major\.$/.test(await text('#prompt'));
      for (let k = 0; k < 12; k++) await g.press(`#tile-${k}`);
      verdict[`${tag}_realFlowBuildsTheInnerRing`] = /^Exercise done\. Each relative minor is three half steps below its major: Am under C/.test(await text('#prompt')) && (await count('.seg.minor.found')) === 12;
      await g.reload(); verdict[`${tag}_realReloadStartsAgain`] = (await count('#startover')) === 0 && (await count('.seg.minor.found')) === 0 && /^Exercise: build the inner ring\. /.test(await text('#prompt'));
    } else if (f === 'circle_exercise_hear_distance') {
      const facts = () => g.probe(`Array.prototype.map.call(document.querySelectorAll('#facts div'), function (d) { return d.textContent; })`);
      const silent = async () => { for (let i = 0; i < 60 && (await g.probe(`document.getElementById('playA').disabled`)); i++) await sleep(250); };
      await g.press('#startover'); await g.press('.seg.major[data-sector="3"] path'); await g.press('.seg.minor[data-sector="4"] path');
      verdict[`${tag}_realPickTwoWritesTheNotes`] = JSON.stringify(await facts()) === JSON.stringify(['A major: A B C♯ D E F♯ G♯', 'E major: E F♯ G♯ A B C♯ D♯', 'A major shares 6 of 7 notes with E major, one step apart.', 'Shared: A, B, C♯, E, F♯ and G♯. Different: A has D, E has D♯.']) && (await count('.seg.lit')) === 2 && (await count('.seg.second')) === 2;
      await g.clearHz(); await g.press('#play'); await sleep(9200); const hz = await g.hz();
      verdict[`${tag}_realPlaySoundsTheTwoScales`] = hz.length >= 16 && hz.length % 16 === 0 && JSON.stringify(hz.filter((_, i) => i % (hz.length / 16) === 0).map((x) => (Math.round(69 + 12 * Math.log2(x / 440)) + 1200) % 12)) === JSON.stringify([9, 11, 1, 2, 4, 6, 8, 9, 4, 6, 8, 9, 11, 1, 3, 4]);
      await silent();
      const playPeaks = await g.peaks();   // 2026-12-18-1201c: the envelope peaks of the Play of the pick part above (one per voice)
      // 2026-12-18-1201c: TOGETHER. Fresh state, the pick part, a question; the verdicts name their numbers (voices scheduled, gains, start times, marked seats, rows).
      await g.press('#startover');
      verdict[`${tag}_togetherFreshState: pick part disabled ${await g.probe(`document.getElementById('together').disabled`)}, pair A disabled ${await g.probe(`document.getElementById('togetherA').disabled`)}, pair B disabled ${await g.probe(`document.getElementById('togetherB').disabled`)}`] = (await g.probe(`document.getElementById('together').disabled`)) === true && (await g.probe(`document.getElementById('togetherA').disabled`)) === false && (await g.probe(`document.getElementById('togetherB').disabled`)) === false;
      const rows = await g.probe(`JSON.stringify(['play:together', 'playA:togetherA', 'playB:togetherB'].map(function (p) { var q = p.split(':'), a = document.getElementById(q[0]).getBoundingClientRect(), b = document.getElementById(q[1]).getBoundingClientRect(), box = document.getElementById(q[1]).parentElement.getBoundingClientRect(); return { sameRow: Math.abs(a.top - b.top) < 1, right: Math.round(b.right), box: Math.round(box.right) }; }))`);
      verdict[`${tag}_togetherSitsBesideEachPlay (rows ${rows})`] = JSON.parse(rows).every((r) => r.sameRow);
      await g.press('.seg.major[data-sector="3"] path'); await g.press('.seg.minor[data-sector="4"] path');
      verdict[`${tag}_togetherEnabledWithTwoKeys`] = (await g.probe(`document.getElementById('together').disabled`)) === false;
      await g.clearHz(); await g.press('#together'); await sleep(300);
      const tp = await g.peaks(), tTimes = tp.map((x) => x[1]), starts = new Set(tTimes.map((x) => x.toFixed(3)));
      const marked = await count('.seg.sounding'), locked = await g.probe(`['play', 'playA', 'playB', 'together', 'togetherA', 'togetherB'].map(function (i) { return document.getElementById(i).disabled; }).join()`);
      verdict[`${tag}_togetherSchedules${tp.length}VoicesOn${starts.size}StartTimes (16 voices, 8 step times each used by both keys)`] = tp.length === 16 && starts.size === 8 && tTimes.slice(0, 8).every((x, i) => x === tTimes[8 + i]);
      const tz = await g.hz();
      verdict[`${tag}_togetherSoundsBothScales: ${marked} seats marked sounding, ${tz.length} oscillators`] = marked === 4 && tz.length >= 16 && tz.length % 16 === 0 && JSON.stringify(tz.filter((_, i) => i % (tz.length / 16) === 0).map((x) => (Math.round(69 + 12 * Math.log2(x / 440)) + 1200) % 12)) === JSON.stringify([9, 11, 1, 2, 4, 6, 8, 9, 4, 6, 8, 9, 11, 1, 3, 4]);
      verdict[`${tag}_togetherLocksEveryPlayAndTogether: ${locked}`] = locked === 'true,true,true,true,true,true';
      const pk = Math.max(...tp.map((x) => x[0])), pl = Math.max(...playPeaks.map((x) => x[0]));
      verdict[`${tag}_togetherVoiceGainIsHalfAPlayVoice: Together ${pk} each, Play ${pl}, two voices ${+(2 * pk).toFixed(4)}`] = pl > 0 && Math.abs(2 * pk - pl) < 0.0005 && tp.every((x) => x[0] === pk);
      await sleep(5200); await silent();
      await g.clearHz(); await g.press('#togetherA'); await sleep(300); const ap = await g.peaks();
      verdict[`${tag}_togetherPairASchedules${ap.length}Voices, pair marked ${/\bnow\b/.test(await g.probe(`document.getElementById('pairA').className`))}`] = ap.length === 16 && /\bnow\b/.test(await g.probe(`document.getElementById('pairA').className`)) && (await count('.seg.sounding')) === 4; await sleep(5200); await silent();
      await g.clearHz(); await g.press('#togetherB'); await sleep(300); const bp = await g.peaks();
      verdict[`${tag}_togetherPairBSchedules${bp.length}Voices, pair marked ${/\bnow\b/.test(await g.probe(`document.getElementById('pairB').className`))}`] = bp.length === 16 && /\bnow\b/.test(await g.probe(`document.getElementById('pairB').className`)) && (await count('.seg.sounding')) === 4; await sleep(5200); await silent();
      await g.clearHz(); await g.press('#playB'); await sleep(300); verdict[`${tag}_realPlayMarksThePairAndLocksPlay`] = /\bnow\b/.test(await g.probe(`document.getElementById('pairB').className`)) && (await g.probe(`document.getElementById('playA').disabled`)) === true && (await count('.seg.sounding')) === 2; await sleep(8800); await silent();
      verdict[`${tag}_realPlayPairBSoundsSixteenNotes`] = (await g.hz()).length >= 16 && (await g.hz()).length % 16 === 0;
      await g.press('#ansA'); const r1 = await text('#result'); const first = /^Right\. /.test(r1); if (!first) await g.press('#ansB'); const r2 = await text('#result');
      const why = /A is \w+ steps? apart: they share \w+ notes\. B is \w+ steps? apart: they share \w+\./;
      verdict[`${tag}_realAnswersSayWhy`] = first ? /^Right\. /.test(r1) && why.test(r1) : /^Not that one\. /.test(r1) && why.test(r1) && /The pair that shares more notes sounds closer\.$/.test(r1) && /^Right\. /.test(r2) && why.test(r2);
      await g.press('#next'); verdict[`${tag}_realNextPairClearsTheAnswer`] = /^Play both pairs, then tap A or B/.test(await text('#result'));
      await g.press('#startover'); verdict[`${tag}_realStartOverClearsThePicks`] = (await facts()).length === 0 && (await count('.seg.lit')) === 0 && /^Pick two keys on the wheel/.test(await text('#prompt'));
      verdict[`${tag}_noRemovedControl`] = (await count('#levels, #choose, #start, #random, #again, #reset, #counter, #board, #hint, #nostaff, select, [id^="level-"]')) === 0 && JSON.stringify(await g.probe(`Array.prototype.map.call(document.querySelectorAll('button'), function (b) { return b.textContent.trim(); })`)) === JSON.stringify(['Play', 'Together', 'Play', 'Together', 'Play', 'Together', 'A', 'B', 'Next pair', 'Start over']);   // 2026-12-18-1201c: a Together beside each Play
    } else if (f === 'circle_exercise_signature_counts') {
      // 2026-11-29-1061: a key tapped (real click) draws its MAJOR SCALE: read back from the drawing, for all twelve keys and both spellings of six o'clock: the letters by the height of each head, the sharp or flat beside it, left of its own head, clear of the clef and the note before, inside the staff
      const SCALES = { 0: 'C D E F G A B', 1: 'G A B C D E F♯', 2: 'D E F♯ G A B C♯', 3: 'A B C♯ D E F♯ G♯', 4: 'E F♯ G♯ A B C♯ D♯', 5: 'B C♯ D♯ E F♯ G♯ A♯', 6: 'F♯ G♯ A♯ B C♯ D♯ E♯', '6b': 'G♭ A♭ B♭ C♭ D♭ E♭ F', 7: 'D♭ E♭ F G♭ A♭ B♭ C', 8: 'A♭ B♭ C D♭ E♭ F G', 9: 'E♭ F G A♭ B♭ C D', 10: 'B♭ C D E♭ F G A', 11: 'F G A B♭ C D E' };
      // 2026-12-30-1338: a head and a sign are read in both looks of the score: an ellipse and a letter, or (since 1286) a group with outlines, the sign's name in data-sign and its place in the outline's translate
      const staffNow = () => g.probe(`(function () { var s = document.getElementById('staff'), R = function (e) { return e.getBoundingClientRect(); }, box = R(s), lines = Array.prototype.map.call(s.querySelectorAll('.staffline'), function (l) { return +l.getAttribute('y1'); }).sort(function (a, b) { return a - b; }), half = (lines[1] - lines[0]) / 2, bottom = lines[4];
        var accs = Array.prototype.slice.call(s.querySelectorAll('.acc')), at = function (a) { var m = /translate\\((\\S+) (\\S+)\\)/.exec(a.firstElementChild ? a.firstElementChild.getAttribute('transform') : ''); return m ? { x: +m[1], y: +m[2] } : { x: +a.getAttribute('x'), y: +a.getAttribute('y') - 4.5 }; }, clef = R(s.querySelector('path')), prev = clef.right, ok = true, tight = 1e9;
        var names = Array.prototype.map.call(s.querySelectorAll('.head'), function (h) { var b = R(h), pos = Math.round((bottom - +h.getAttribute('cy')) / half), mine = accs.filter(function (a) { var p = at(a), cx = +h.getAttribute('cx'); return Math.abs(p.y - +h.getAttribute('cy')) < 0.1 && p.x < cx && cx - p.x < 24; })[0];
          if (mine) { var m = R(mine); ok = ok && m.right <= b.left + 0.5 && m.left >= prev - 0.5; tight = Math.min(tight, b.left - m.right, m.left - prev); ok = ok && m.width > 0; } prev = b.right; ok = ok && b.left >= box.left && b.right <= box.right && b.top >= box.top && b.bottom <= box.bottom; return 'CDEFGAB'[(((pos + 2) % 7) + 7) % 7] + (mine ? mine.getAttribute('data-sign') || mine.textContent : ''); });
        return { names: names.join(' '), accs: accs.length, sigs: s.querySelectorAll('.acc.sig').length, ringed: s.querySelectorAll('.head.tonic').length, laid: ok, tight: Math.round(tight * 10) / 10, w: Math.round(box.width), h: Math.round(box.height), label: s.getAttribute('aria-label') }; })()`);
      let tight = 1e9; const staves = {};
      for (const k of [1, 2, 3, 4, 5, 6, '6b', 7, 8, 9, 10, 11, 0]) {
        await g.press(`.seg.major[data-sector="${k === '6b' ? 6 : k}"] path`);
        const d = await staffNow(), want = SCALES[k], marked = want.split(' ').filter((n) => n.length > 1).length; staves[k] = d.names; if (d.accs) tight = Math.min(tight, d.tight);
        verdict[`${tag}_realTapDrawsTheScale_${k}`] = d.names === want && d.accs === marked && d.sigs === 0 && d.ringed === 1 && d.laid; if (k === 1) numbers[`${tag}_staffBox`] = { w: d.w, h: d.h };
        await viewShot(`${f}-staff-${want.split(' ')[0].replace('♯', 'sharp').replace('♭', 'flat')}`);
      }
      numbers[`${tag}_staves`] = staves; numbers[`${tag}_leastRoomAroundAnAccidentalPx`] = tight;
      await g.press('.seg.minor[data-sector="1"] path'); verdict[`${tag}_realInnerRingTapPicksTheKey`] = (await lit('major')) === 1 && (await staffNow()).names === SCALES[1];
      await g.press('#count-f1'); verdict[`${tag}_realWrongKindPointsAtTheScale`] = /No note of the G major scale carries a flat\. Count the notes that carry a sharp\.$/.test(await text('#prompt')); await viewShot(`${f}-wrong`);
      await g.press('#count-s1'); verdict[`${tag}_realCountGoesToTheTappedKey`] = (await text('.seg.major[data-sector="1"] .count')) === '1♯' && (await lit('major')) === 0 && /The G major scale has 1 sharp: F♯\.$/.test(await text('#prompt')) && (await staffNow()).names === SCALES[0]; await viewShot(`${f}-answered`);
      await g.press('.seg.major[data-sector="1"] path'); verdict[`${tag}_realCountedKeySaysSo`] = (await text('#sr')) === 'G major already has its count. The G major scale has 1 sharp: F♯.' && (await lit('major')) === 0 && (await staffNow()).names === SCALES[1]; await sample('looking'); await viewShot(`${f}-looking`);
      await g.press('.seg.major[data-sector="3"] path'); await key('ArrowRight', 39); await key('Enter', 13, '\r'); verdict[`${tag}_realKeysAskTheFocusedKey`] = (await focused()) === 'major4' && (await lit('major')) === 4 && (await staffNow()).names === SCALES[4]; await viewShot(`${f}-keys-enter`);
      await g.reload();
      await g.press('#count-s1'); verdict[`${tag}_realWrongPointsAtTheScale`] = /Look at the C major scale on the staff: count the notes that carry a sharp or a flat\.$/.test(await text('#prompt'));
      for (let k = 0; k < 12; k++) await g.press(`#${countId(SIGNED(k, false))}`);
      verdict[`${tag}_realFlowAddsEveryCount`] = /^Exercise done\. Sharps and flats come from the scale: /.test(await text('#prompt')) && (await count('.seg.major.found')) === 12; await viewShot(`${f}-done`);
      let looks = true; for (let k = 0; k < 12; k++) { await g.press(`.seg.major[data-sector="${k}"] path`); looks = looks && (await staffNow()).names === SCALES[k] && (await count('.seg.major.found')) === 12; await sample(`done-look${k}`); } verdict[`${tag}_realTapAfterTheEndShowsEveryScale`] = looks; await viewShot(`${f}-done-look`);
      // 2026-11-30-1068z (deliberate): nothing is typed. The counts from the keyboard with real keys: Tab goes from one count to the next, Enter and Space press it
      await g.reload(); await g.probe(`(function(){ document.getElementById('count-0').focus(); return 1; })()`); await key('Enter', 13, '\r'); const byEnter = (await text('.seg.major[data-sector="0"] .count')) === '0';
      await key('Tab', 9); const tabbed = await g.probe(`document.activeElement.id`); await key(' ', 32, ' ');
      verdict[`${tag}_realCountsFromTheKeyboard`] = byEnter && tabbed === 'count-s1' && (await text('.seg.major[data-sector="1"] .count')) === '1♯';
      verdict[`${tag}_nothingToType`] = (await count('input, textarea, #typedrow, #typedgo')) === 0;
      verdict[`${tag}_staffIsAlwaysShown`] = (await g.probe(`getComputedStyle(document.getElementById('staff')).display`)) !== 'none' && (await count('#nostaff')) === 0;
    } else {
      await g.press('#level-easy');
      for (const decoy of [5, 7, 3, 9]) { await seed(decoy, false); await g.press('#again'); await seed(0, false); await g.press('#again'); if ((await lit('major')) === 0) break; }   // 1195/1196: the page never draws the same key twice in a row: a decoy on another key first, and again with another decoy until the marked key IS C (a decoy that landed on C made the flow start elsewhere)
      for (const k of [11, 1, 6]) await g.press(`.seg.major[data-sector="${k}"]`);
      verdict[`${tag}_realFlowFindsNeighboursAndOpposite`] = /^Exercise done\. The neighbours of C major are F major/.test(await text('#prompt')) && /1\/1/.test(await text('#board'));
    }
    if (RING) verdict[`${tag}_noRemovedControl`] = (await count('#levels, #choose, #start, #random, #again, #reset, #counter, #board, #hint, #nostaff, select, [id^="level-"]')) === 0 && (await g.probe(`Array.prototype.filter.call(document.querySelectorAll('button'), function (b) { return !/^(tile-|count-)/.test(b.id); }).length`)) === 0 && (await count('#startover, #wrapnote, label')) === 0;
    // ---- the pointer resting changes nothing --------------------------------------------------------------------------------------------------------
    if (f !== 'circle_of_fifths' && !ONE_LEVEL) await g.press('#level-medium');
    const snap = async () => ({ dom: await g.probe('document.body.innerHTML.length + ":" + Array.prototype.reduce.call(document.body.innerHTML, function (a, c) { return (a * 31 + c.charCodeAt(0)) | 0; }, 7)'), px: (await g.page.send('Page.captureScreenshot', { format: 'png' })).data });
    const before = await snap(); let moved = 0;
    for (const sel of ['.seg', 'button', '#staff', '#strip', '#notestrip', '#prompt', '.wheelbox']) {
      const c = await g.probe(`(function(){ var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`);
      if (!c) continue; moved++;
      await g.page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y }); await sleep(450);
    }
    const after = await snap(); await g.page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
    verdict[`${tag}_pointerRestingChangesNothing`] = moved >= 3 && before.dom === after.dom && before.px === after.px;
    await sleep(150); verdict[`${tag}_realNoErrors`] = (await g.errs()).length === 0;
    await g.shot(`${f}-${width}`, [...hs][0] ?? 600);
    if (f === 'circle_exercise_hear_distance') verdict[`${tag}_frameFitsTheNoteEmbed`] = Math.max(...hs) + 4 <= EMBED_1194[f];     // 2026-12-18-1195: hear the distance has one level and the loop above walks all of its states
    reportProbeErrors(tag, g);
    g.page.close();
  }
}
// ---- 2026-12-18-1195 (from 1194): EVERY LEVEL of the three exercises that have levels. The loop above walks only some of them (neighbours and signature to key at hard, key to signature at easy and hard); the pages offer easy 5, medium 3 and hard 1 wrong taps, and every
// ENDING (built, gave up, mixed). Per level and per key (12, both spellings of sector 6), after every tap one height and one horizontal-overflow reading. THE PAGE NEVER DRAWS THE SAME KEY TWICE IN A ROW (a repeated seed gives another key), so every exercise starts after a DECOY on another key.
// Every tap waits for its element (a missing one is a false verdict through the probe tracker, naming it and the step), and the endings are counted: a walk that taps nothing cannot be true.
const ATTEMPTS = { easy: 5, medium: 3, hard: 1 }, SHARPS = [3, 0, 4, 1, 5, 2, 6], FLATS = [6, 2, 5, 1, 4, 0, 3];       // letters C=0 .. B=6, in the order of the sharps (F C G D A E B) and of the flats (B E A D G C F)
const LEVEL_FILES = ['circle_exercise_neighbours', 'circle_exercise_signature_to_key', 'circle_exercise_key_to_signature'].filter((x) => !only || only.split(',').some((o) => x.includes(o)));
numbers.levelWalk = {};
for (const f of LEVEL_FILES) for (const width of [700, 360]) {
  const g = await mount(DIR + f + '.html', width); const tag = `${f}${width}_levels`;
  const click = (sel) => g.probe(`(function(){ var e = document.querySelector(${JSON.stringify(sel)}); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; })()`);
  const text = (sel) => g.probe(`(function(){ var e = document.querySelector(${JSON.stringify(sel)}); return e ? e.textContent : null; })()`);
  const seed = (i, alt) => g.probe(`(window.__rnd = ${JSON.stringify(keyRandom(i, alt))}, 1)`);
  const present = async (sel) => { for (let i = 0; i < 40; i++) { if ((await g.probe(`!!document.querySelector(${JSON.stringify(sel)})`)) === true) return true; await sleep(25); } return false; };
  const hs = new Set(), endings = {}; let level = '', hmax = 0, n = 0;
  const sample = async (label) => { STEP = `${tag} ${level} ${label}`; hs.add(await g.height()); n++; hmax = Math.max(hmax, await g.hOverflow()); };
  const tap = async (sel, label) => { STEP = `${tag} ${level} ${label}`; await present(sel); await click(sel); await sleep(30); await sample(label); };      // a missing element: the probe answers ERR, the tracker records it, the verdict is false
  const ending = async () => { const pr = (await text('#prompt')) ?? ''; const e = /^Exercise done/.test(pr) ? 'built' : /^Exercise over/.test(pr) ? 'gaveup' : 'open'; endings[`${level}:${e}`] = (endings[`${level}:${e}`] ?? 0) + 1; };
  const fresh = async (lv, k, alt, label) => { level = lv; await click(`#level-${lv}`); await seed((k + 5) % 12, false); await click('#again'); await sleep(30); await seed(k, alt); await click('#again'); await sleep(30); await sample(`${label}_fresh`); };
  await sample('load');
  for (const lv of ['easy', 'medium', 'hard']) for (let k = 0; k < 12; k++) for (const alt of k === 6 ? [false, true] : [false]) {
    const A = ATTEMPTS[lv], L = `k${k}${alt ? 'alt' : ''}`;
    if (f === 'circle_exercise_neighbours') {
      const T = [(k + 1) % 12, (k + 11) % 12, (k + 6) % 12], N = [...Array(12).keys()].filter((q) => q !== k && !T.includes(q)), major = (q) => `.seg.major[data-sector="${q}"]`;
      await fresh(lv, k, alt, `${L}_a`); for (const q of T) await tap(major(q), `${L}_a_right${q}`); await ending();
      await fresh(lv, k, alt, `${L}_b`); for (let j = 0; j < A; j++) await tap(major(N[j]), `${L}_b_wrong${j}`); await ending();
      await fresh(lv, k, alt, `${L}_c`); await tap(major(T[0]), `${L}_c_right`); for (let j = 0; j < A; j++) await tap(major(N[j + 2]), `${L}_c_wrong${j}`); await ending();
      await fresh(lv, k, alt, `${L}_d`); for (let j = 0; j < A - 1; j++) await tap(major(N[j + 4]), `${L}_d_wrong${j}`); for (const q of T) await tap(major(q), `${L}_d_right${q}`); await ending();
    } else if (f === 'circle_exercise_key_to_signature') {
      const sg = SIGNED(k, alt), counts = await g.probe(`Array.prototype.map.call(document.querySelectorAll('#counts button'), function (b) { return b.id; })`);
      const idOf = (q) => q === 0 ? 'count-0' : q > 0 ? `count-s${q}` : `count-f${-q}`, right = idOf(sg), wrongIds = (Array.isArray(counts) ? counts : []).filter((x) => x !== right);
      const targets = sg > 0 ? SHARPS.slice(0, sg) : sg < 0 ? FLATS.slice(0, -sg) : [], others = [0, 1, 2, 3, 4, 5, 6].filter((x) => !targets.includes(x)), pick = (x) => `.pick[data-letter="${x}"]`;
      await fresh(lv, k, alt, `${L}_a`); for (let j = 0; j < A; j++) await tap(`#${wrongIds[j]}`, `${L}_a_wrongcount${j}`); await ending();
      await fresh(lv, k, alt, `${L}_b`); await tap(`#${right}`, `${L}_b_count`); for (let j = 0; j < Math.min(A, others.length) && sg !== 0; j++) await tap(pick(others[j]), `${L}_b_wrongnote${j}`); await ending();
      await fresh(lv, k, alt, `${L}_c`); await tap(`#${right}`, `${L}_c_count`); for (const x of targets) await tap(pick(x), `${L}_c_right${x}`); await ending();
      await fresh(lv, k, alt, `${L}_d`); for (let j = 0; j < A - 1; j++) await tap(`#${wrongIds[j]}`, `${L}_d_wrongcount${j}`); await tap(`#${right}`, `${L}_d_count`); for (const x of targets) await tap(pick(x), `${L}_d_right${x}`); await ending();
      await fresh(lv, k, alt, `${L}_e`); await tap(`#${right}`, `${L}_e_count`); for (let j = 0; j < Math.min(A - 1, others.length) && sg !== 0; j++) await tap(pick(others[j]), `${L}_e_wrongnote${j}`); for (const x of targets) await tap(pick(x), `${L}_e_right${x}`); await ending();
    } else {
      const mj = (q) => `.seg.major[data-sector="${q}"]`, mn = (q) => `.seg.minor[data-sector="${q}"]`, W = [], MN = [];
      for (let q = 0; q < 12; q++) if (q !== k) { W.push(mj(q)); W.push(mn(q)); MN.push(mn(q)); }     // after the major is found a second tap on the major ring is IGNORED by the page: the wrong taps of path c go on the minor ring
      await fresh(lv, k, alt, `${L}_a`); await tap(mj(k), `${L}_a_major`); await tap(mn(k), `${L}_a_minor`); await ending();
      await fresh(lv, k, alt, `${L}_b`); for (let j = 0; j < A; j++) await tap(W[j], `${L}_b_wrong${j}`); await ending();
      await fresh(lv, k, alt, `${L}_c`); await tap(mj(k), `${L}_c_major`); for (let j = 0; j < A; j++) await tap(MN[j], `${L}_c_wrong${j}`); await ending();
      await fresh(lv, k, alt, `${L}_d`); for (let j = 0; j < A - 1; j++) await tap(W[j + 3], `${L}_d_wrong${j}`); await tap(mn(k), `${L}_d_minor`); await tap(mj(k), `${L}_d_major`); await ending();
    }
  }
  const tallest = Math.max(...hs);
  numbers.levelWalk[tag] = { heights: [...hs].sort((a, b) => a - b), statesSampled: n, endings, horizontalOverflowMax: hmax };
  verdict[`${tag}_oneHeightInEveryStateAndLevel`] = hs.size === 1;
  verdict[`${tag}_noHorizontalScrollInAnyState`] = hmax <= 0;
  verdict[`${tag}_noPageErrors`] = (await g.errs()).length === 0;
  verdict[`${tag}_everyLevelBuiltAtLeast24AndGaveUpAtLeast13Times`] = ['easy', 'medium', 'hard'].every((lv) => (endings[`${lv}:built`] ?? 0) >= 24 && (endings[`${lv}:gaveup`] ?? 0) >= 13);
  verdict[`${tag}_frameFitsTheNoteEmbed`] = tallest + 4 <= EMBED_1194[f];
  reportProbeErrors(tag, g);
  g.page.close();
}
// ---- 2026-12-18-1196: the sharp / flat COUNTS of the neighbours and the hear-the-distance exercises (driver rule 2026-12-16). Real Chrome, 700 and 360 px, light and dark, every level (neighbours easy, medium, hard; hear the distance has one), in several states
// (first render, the F-sharp / G-flat seat with its two names, a right tap, a wrong tap, the end): twelve counts, one per middle-ring seat, and NO text box of the wheel (a key name or a count) overlaps another one: the covered share of every count's box is 0, and every box lies inside the wheel's drawing.
const COVER_JS = `(function () { var w = document.getElementById('wheel'), wb = w.getBoundingClientRect(), out = { counts: 0, maxShare: 0, maxBoxShare: 0, outside: 0, worst: '', worstBox: '' };
  var scale = wb.width / w.viewBox.baseVal.width, ctx = document.createElement('canvas').getContext('2d');
  var texts = [].slice.call(w.querySelectorAll('text')).filter(function (t) { var b = t.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(t).visibility !== 'hidden'; });
  function boxOf(t) { var b = t.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, a: b.width * b.height }; }
  /* the glyphs' own box (canvas text metrics at the drawn size), a line at a time: a name of two lines (F♯ / G♭) is several tspans */
  function inkOf(t) { var cs = getComputedStyle(t), px = parseFloat(cs.fontSize) * scale; ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + px + 'px ' + cs.fontFamily; var parts = t.querySelectorAll('tspan').length ? [].slice.call(t.querySelectorAll('tspan')) : [t], res = [];
    parts.forEach(function (u) { var b = u.getBoundingClientRect(); if (!(b.width > 0 && b.height > 0)) return; var m = ctx.measureText(u.textContent), cx = (b.left + b.right) / 2, base = b.bottom - (m.fontBoundingBoxDescent || px * 0.2);
      var x0 = cx - m.width / 2, l = x0 - m.actualBoundingBoxLeft, r = x0 + m.actualBoundingBoxRight; res.push({ l: l, r: r, t: base - m.actualBoundingBoxAscent, b: base + m.actualBoundingBoxDescent, a: (r - l) * (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) }); }); return res; }
  function inter(a, b) { var iw = Math.min(a.r, b.r) - Math.max(a.l, b.l), ih = Math.min(a.b, b.b) - Math.max(a.t, b.t); return iw > 0 && ih > 0 ? iw * ih : 0; }
  function rgbv(c) { var m = /rgba?\\(([^)]+)\\)/.exec(c || ''); return m ? m[1].split(/[ ,\\/]+/).map(Number) : null; }
  function lumv(v) { var a = [v[0], v[1], v[2]].map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  out.minRatio = 99; out.minWho = '';
  texts.forEach(function (t) { if (!t.classList.contains('count')) return; var seg = t.closest('.seg'), ink = rgbv(getComputedStyle(t).fill), back = seg ? rgbv(getComputedStyle(seg.querySelector('path')).fill) : null; if (!ink || !back) return; var a = lumv(ink), b = lumv(back), r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (r < out.minRatio) { out.minRatio = r; out.minWho = t.textContent + ' on ' + seg.getAttribute('class'); } });
  var inks = texts.map(inkOf);
  texts.forEach(function (t, i) { var a = boxOf(t); if (a.l < wb.left - 1 || a.r > wb.right + 1 || a.t < wb.top - 1 || a.b > wb.bottom + 1) out.outside++;
    if (!t.classList.contains('count')) return; out.counts++;
    texts.forEach(function (u, j) { if (i === j) return; var b = boxOf(u), x = inter(a, b); if (x > 0) { var share = x / a.a; if (share > out.maxBoxShare) { out.maxBoxShare = share; out.worstBox = t.textContent + ' x ' + u.textContent; } }
      inks[i].forEach(function (p) { inks[j].forEach(function (q) { var y = inter(p, q); if (y > 0) { var sh = y / p.a; if (sh > out.maxShare) { out.maxShare = sh; out.worst = t.textContent + ' x ' + u.textContent; } } }); }); }); });
  return out; })()`;
numbers.countCover = {};
for (const f of ['circle_exercise_neighbours', 'circle_exercise_hear_distance'].filter((x) => !only || only.split(',').some((o) => x.includes(o)))) for (const width of [700, 360]) {
  const g = await mount(DIR + f + '.html', width); const tag = `${f}${width}_counts1196`;
  const seed = (i, alt) => g.probe(`(window.__rnd = ${JSON.stringify(keyRandom(i, alt))}, 1)`);
  const present = async (sel) => { for (let i = 0; i < 40; i++) { if ((await g.probe(`!!document.querySelector(${JSON.stringify(sel)})`)) === true) return true; await sleep(25); } return false; };
  const tapSel = async (sel, label) => { STEP = `${tag} ${label}`; await present(sel); await g.probe(`(function(){ var e = document.querySelector(${JSON.stringify(sel)}); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; })()`); await sleep(40); };
  const worst = { counts: 12, maxShare: 0, maxBox: 0, outside: 0, worst: '', worstBox: '', states: 0, minRatio: 99, minWho: '' }; let allTwelve = true;
  const check = async (label) => { STEP = `${tag} ${label}`; const r = await g.probe(COVER_JS); worst.states++; if (!r || typeof r !== 'object') { allTwelve = false; return; } if (r.counts !== 12) allTwelve = false; if (r.maxShare > worst.maxShare) { worst.maxShare = r.maxShare; worst.worst = `${label}: ${r.worst}`; } if (r.maxBoxShare > worst.maxBox) { worst.maxBox = r.maxBoxShare; worst.worstBox = `${label}: ${r.worstBox}`; } if (r.minRatio < worst.minRatio) { worst.minRatio = r.minRatio; worst.minWho = `${label}: ${r.minWho}`; } worst.outside += r.outside; };
  for (const scheme of ['light', 'dark']) {
    await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150);
    if (f === 'circle_exercise_neighbours') for (const lv of ['easy', 'medium', 'hard']) for (const [k, alt] of [[0, false], [6, false], [6, true], [3, false], [9, false]]) {
      await tapSel(`#level-${lv}`, `${scheme}_${lv}`); await seed((k + 5) % 12, false); await tapSel('#again', `${scheme}_${lv}_decoy`); await seed(k, alt); await tapSel('#again', `${scheme}_${lv}_k${k}`); await check(`${scheme} ${lv} k${k}${alt ? 'alt' : ''} first`);
      const t = [(k + 1) % 12, (k + 11) % 12, (k + 6) % 12];
      await tapSel(`.seg.major[data-sector="${(k + 3) % 12}"]`, `${scheme}_${lv}_wrong`); await check(`${scheme} ${lv} k${k} wrong`);
      await tapSel(`.seg.major[data-sector="${t[0]}"]`, `${scheme}_${lv}_right1`); await check(`${scheme} ${lv} k${k} one found`);
      await tapSel(`.seg.major[data-sector="${t[1]}"]`, `${scheme}_${lv}_right2`); await tapSel(`.seg.major[data-sector="${t[2]}"]`, `${scheme}_${lv}_right3`); await check(`${scheme} ${lv} k${k} built`);
    }
    else for (const picks of [[0, 1], [6, 7], [11, 5], [6, 6], [3, 9]]) {
      for (const k of picks) await tapSel(`.seg.major[data-sector="${k}"]`, `${scheme}_pick${k}`); await check(`${scheme} picks ${picks}`);
      await tapSel('#next', `${scheme}_next`); await check(`${scheme} next after ${picks}`);
      await g.probe(`(function(){ var g = document.querySelector('.seg.major[data-sector="5"]'); g.setAttribute('class', 'seg major sounding'); return 1; })()`); await check(`${scheme} a sounding seat (class set by hand: audio is not played here)`);
    }
  }
  numbers.countCover[tag] = { states: worst.states, maxInkCoveredShare: Math.round(worst.maxShare * 1000) / 1000, worstInk: worst.worst, maxBoxOverlapShare: Math.round(worst.maxBox * 1000) / 1000, worstBox: worst.worstBox, textsOutsideTheWheel: worst.outside, minCountContrast: Math.round(worst.minRatio * 100) / 100, minContrastAt: worst.minWho };
  verdict[`${tag}_twelveCountsInEveryState`] = allTwelve && worst.states >= 10;
  verdict[`${tag}_noCountOrNameCovered`] = worst.maxShare === 0;
  verdict[`${tag}_noTextOutsideTheWheel`] = worst.outside === 0;
  verdict[`${tag}_everyCountReadableOnItsSeat`] = worst.minRatio >= 3 && worst.minRatio < 99;   /* 99 = nothing was measured: not a pass */      // the same floor as the look check (3 to 1) in light and dark, in every state sampled, the marked seat included
  reportProbeErrors(tag, g);
  g.page.close();
}
// the same numbers for two wheels that already print the counts (the explorer and the inner-ring exercise), first render at 700: what "the usual wheel" gives (no verdict, a reference for the two pages above)
numbers.countCoverReference = {};
for (const f of ['circle_of_fifths', 'circle_exercise_inner_ring'].filter((x) => !only || only.split(',').some((o) => x.includes(o)) || only.includes('neighbours'))) {
  const g = await mount(DIR + f + '.html', 700); STEP = `reference ${f}`; const r = await g.probe(COVER_JS);
  numbers.countCoverReference[f] = r && typeof r === 'object' ? { counts: r.counts, maxInkCoveredShare: Math.round(r.maxShare * 1000) / 1000, worstInk: r.worst, maxBoxOverlapShare: Math.round(r.maxBoxShare * 1000) / 1000, worstBox: r.worstBox } : r; g.page.close();
}
// CONTROL: the cover check can go red. A copy of one key name, given the class `count`, is put on top of that name; the check must then see (almost) all of it covered, in the ink as well as in the boxes.
if (!only || only.split(',').some((o) => 'circle_exercise_neighbours'.includes(o) || 'circle_exercise_neighbours'.includes(o.replace(/^circle_exercise_/, '')) || o.includes('neighbours'))) {
  const g = await mount(DIR + 'circle_exercise_neighbours.html', 700); STEP = 'cover control';
  const r = await g.probe(`(function () { var n = document.querySelector('#wheel .seg.major text.name'), c = n.cloneNode(true); c.setAttribute('class', 'count'); n.parentNode.appendChild(c); return 1; })()`);
  const got = await g.probe(COVER_JS);
  numbers.countCoverControl = got; verdict.coverCheckCanFail_inkAndBoxSeeAPlantedOverlap = r === 1 && !!got && typeof got === 'object' && got.maxShare > 0.5 && got.maxBoxShare > 0.5;
  reportProbeErrors('coverControl', g); g.page.close();
}
// ---- 2026-11-30-1066: the ring exercises in NARROW embeds (CCQA saw about 200 and 230 px inside a 360 and 400 px window) and at 360, 400, 700 and 800: every button label whole inside its button, no side scroll, never taller than the note's embed -------------------------------
const EMBED = { circle_exercise_outer_ring: 642, circle_exercise_inner_ring: 625, circle_exercise_signature_counts: 676 };
const RING_FILE = Object.keys(EMBED).filter((x) => !only || only.split(',').some((o) => x.includes(o)));
for (const f of RING_FILE) for (const width of [200, 230, 360, 400, 700, 800]) {
  const g = await mount(DIR + f + '.html', width); const tag = `${f}${width}_narrow`;
  const clipped = await g.probe(`(function () { return Array.prototype.filter.call(document.querySelectorAll('#bank button, #counts button'), function (b) { var q = document.createRange(); q.selectNodeContents(b); var t = q.getBoundingClientRect(), r = b.getBoundingClientRect(); return t.width > r.width - 2 + 0.5 || t.left < r.left + 0.5 || t.right > r.right - 0.5 || r.right > document.documentElement.clientWidth + 0.5; }).map(function (b) { return b.textContent; }); })()`);
  numbers[`${tag}_clippedLabels`] = clipped; verdict[`${tag}_bankLabelsFit`] = clipped.length === 0;
  verdict[`${tag}_noSideScroll`] = (await g.hOverflow()) <= 0;
  const heights = [await g.height()];
  if (f === 'circle_exercise_signature_counts') {              // the longest sentences: looking at a key while another is asked, six o'clock in both spellings
    for (const n of ['count-0', 'count-s1', 'count-s2', 'count-s3', 'count-s4', 'count-s5', 'count-s6']) { await g.press('#' + n); heights.push(await g.height()); }
    for (const k of [6, 6, 0, 5]) { await g.press(`.seg.major[data-sector="${k}"] path`); heights.push(await g.height()); }
    await g.shot(`${f}-looking-narrow-${width}`, Math.max(...heights));
  } else await g.shot(`${f}-narrow-${width}`, heights[0]);
  const tallest = Math.max(...heights); numbers[`${tag}_tallest`] = tallest; numbers[`${tag}_everyHeight`] = heights; if (width >= 360 || f !== 'circle_exercise_signature_counts') verdict[`${tag}_fitsTheEmbed`] = tallest <= EMBED[f];     // the counts page in a 200 or 230 px embed is taller than 676 and was before 1066 (706): recorded, not asserted
  verdict[`${tag}_noErrors`] = (await g.errs()).length === 0;
  g.page.close();
}
// ---- 2026-11-30-1066: one red outline (the inner ring's question; none on the other two) and the keyboard's own look (blue, dashed), only for the keyboard: real clicks and real keys, the strokes Chrome computes ----------------------------------------------------------------
for (const f of RING_FILE) {
  const g = await mount(DIR + f + '.html', 800); const tag = `${f}_outline`; const ring = f === 'circle_exercise_inner_ring' ? 'minor' : 'major'; const reds = f === 'circle_exercise_inner_ring' ? 1 : 0;
  const RED = 'rgb(215, 32, 39)', BLUE = 'rgb(25, 99, 209)';
  const strokes = () => g.probe(`Array.prototype.map.call(document.querySelectorAll('.seg'), function (s) { var c = getComputedStyle(s.querySelector('path')); return { at: s.getAttribute('data-ring') + s.getAttribute('data-sector'), stroke: c.stroke, dash: c.strokeDasharray, focused: s === document.activeElement }; })`);
  const look = async (what, focusedAt, keyboard) => { const all = await strokes(), red = all.filter((s) => s.stroke === RED), at = all.find((s) => s.focused); numbers[`${tag}_${what}`] = { red: red.map((s) => s.at), focused: at ? [at.at, at.stroke, at.dash] : null };
    verdict[`${tag}_${what}_oneRedOutline`] = red.length === reds;
    verdict[`${tag}_${what}_keyboardFocusLook`] = !!at && at.at === focusedAt && (keyboard ? at.stroke === BLUE && at.dash !== 'none' : at.stroke !== BLUE); };
  const key = async (name, code, text) => { await g.page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code, ...(text ? { text } : {}) }); await g.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code }); await sleep(120); };
  await g.press(`.seg.${ring}[data-sector="4"] path`); await look('mouseOnAnEmptySlot', `${ring}4`, false);
  await g.press(f === 'circle_exercise_signature_counts' ? '#count-s4' : '#tile-4');
  await g.press(`.seg.${ring}[data-sector="4"] path`); await look('mouseOnAFilledSlot', `${ring}4`, false); await g.shot(`${f}-outline-mouse`, await g.height());
  await key('ArrowRight', 39); await look('arrow', `${ring}5`, true);
  await key('Enter', 13, '\r'); await look('enterOnTheSlot', `${ring}5`, true); await g.shot(`${f}-outline-keys`, await g.height());
  await key('ArrowLeft', 37); await look('arrowBackToAFilledSlot', `${ring}4`, true);
  verdict[`${tag}_noErrors`] = (await g.errs()).length === 0;
  g.page.close();
}
// ---- the drawing fifths_on_a_line.svg (2026-11-25-1041): its rendered height as an <img> in a 800 px and a 360 px wide column, with its caption and without it, and a screenshot of each -----------------------------------------------------------------------------------
if (!only || only.split(',').some((o) => 'fifths_on_a_line'.includes(o) || o.includes('fifths_on_a_line'))) {
  const REL = 'circle_of_fifths/resources/images/fifths_on_a_line.svg';
  if (fs.existsSync(path.join(VAULT, REL))) {
    const withCap = fs.readFileSync(path.join(VAULT, REL), 'utf8'), bare = stripSvgCaption(withCap); numbers.svg = {};
    for (const [label, svg] of [['captioned', withCap], ['bare', bare]]) for (const width of [800, 360]) {
      const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><div style="width:${width}px"><img id="i" alt="" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" style="display:block;max-width:100%;height:auto"></div>`;
      const page = await openPage({ dir: VAULT, width: width + 20, height: 700, pageHtml: html }); await sleep(500);
      const box = await page.ev(`(function () { var b = document.getElementById('i').getBoundingClientRect(); return { w: b.width, h: b.height, doc: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
      numbers.svg[`${label}${width}`] = { w: Math.round(box.w * 100) / 100, h: Math.round(box.h * 100) / 100 }; verdict[`svg_${label}${width}_noHorizontalScroll`] = box.doc <= 0 && box.w <= width + 0.01;
      for (const scheme of ['light', 'dark']) { await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150); await page.shot(path.join(OUT, `fifths_on_a_line-${label}-${width}-${scheme}.png`), { x: 0, y: 0, width, height: Math.ceil(box.h) }); }
      page.close();
    }
    // 2026-11-25-1043: the geometry as Chrome lays the text out, the captioned svg inline in the column: the rendered size of every caption row (the line is 11 px in a 360 px column), the rows inside the picture, the two arrow labels apart from
    // each other and clear of the curves (gapUnderLabels: from the bottom of `C to G` / `B to F♯` to the top of its arch, in viewBox units; the stroke takes 1.75 of it)
    numbers.svgText = {};
    for (const width of [800, 360]) {
      const page = await openPage({ dir: VAULT, width: width + 20, height: 700, pageHtml: `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><style>svg{display:block;max-width:100%;height:auto}</style><div style="width:${width}px">${withCap}</div>` }); await sleep(500);
      const t = await page.ev(`(function () {
        var s = document.querySelector('svg'), vb = s.viewBox.baseVal, scale = s.getBoundingClientRect().width / vb.width;
        var box = function (e) { var b = e.getBBox(); return { x: b.x, y: b.y, r: b.x + b.width, b: b.y + b.height }; };
        var all = function (sel) { return Array.prototype.map.call(s.querySelectorAll(sel), box); };
        var apart = function (a, c) { return a.r <= c.x || c.r <= a.x || a.b <= c.y || c.b <= a.y; };
        var inside = function (b) { return b.x >= 0 && b.y >= 0 && b.r <= vb.width && b.b <= vb.height; };
        var labels = all('text.arrowlabel'), where = all('text.arrowwhere'), arrows = all('path.arrow');
        var round = function (n) { return Math.round(n * 100) / 100; };
        return { scale: round(scale), labelsInside: labels.concat(where).every(inside),
          labelsApart: apart(labels[0], labels[1]) && apart(where[0], where[1]), labelGap: round(labels[1].x - labels[0].r), gapUnderLabels: where.map(function (w, i) { return round(arrows[i].y - w.b); }), arches: arrows.map(function (a) { return [round(a.r - a.x), round(a.b - a.y)]; }),
          labelPx: Array.prototype.map.call(s.querySelectorAll('text.arrowlabel, text.arrowwhere'), function (e) { return round(parseFloat(e.getAttribute('font-size')) * scale); }) };
      })()`);
      numbers.svgText[width] = t;
      verdict[`svg_text${width}_labelsInsideAndApart`] = t.labelsInside && t.labelsApart; verdict[`svg_text${width}_labelsClearOfTheArches`] = t.gapUnderLabels.every((v) => v >= 4);
      page.close();
    }
    // 2026-11-30-1067z: the caption as a picture of that width draws it. The figure is loaded as a document in a frame exactly as wide as the picture would be (never wider than its own 600), filling it, so `vw` is the picture's width as in an <img>.
    numbers.svgCaption = {};
    for (const column of [360, 400, 480, 700, 800]) {
      const own = Number(/<svg\b[^>]*\swidth="([\d.]+)"/.exec(withCap)[1]), vb = /viewBox="([^"]+)"/.exec(withCap)[1].split(' ').map(Number), shown = Math.min(column, own), high = Math.ceil(shown * vb[3] / vb[2]);
      const filled = withCap.replace(/(<svg\b[^>]*?)\swidth="[\d.]+"\s+height="[\d.]+"/, '$1 width="100%" height="100%"');
      const page = await openPage({ dir: VAULT, width: column + 20, height: 700, pageHtml: `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><iframe id="f" style="width:${shown}px;height:${high}px;border:0;display:block"></iframe><script>document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(filled).replace(/</g, '\\u003c')}], { type: 'image/svg+xml' }));</script>` }); await sleep(600);
      const c = await page.ev(`(function () { var d = document.getElementById('f').contentDocument, s = d.documentElement, scale = ${shown} / s.viewBox.baseVal.width, texts = Array.prototype.slice.call(s.querySelectorAll('text'), -2), r = function (n) { return Math.round(n * 100) / 100; };
        return { rows: texts.map(function (e) { var b = e.getBoundingClientRect(); return { text: e.textContent, px: r(parseFloat(getComputedStyle(e).fontSize) * scale), left: r(b.left), right: r(b.right), top: r(b.top), bottom: r(b.bottom), family: getComputedStyle(e).fontFamily }; }), drawingBottom: r(336 * scale), shown: ${shown}, high: ${high}, wide: window.innerWidth }; })()`);
      numbers.svgCaption[column] = c; const [title, line] = c.rows, exact = column === 360 || column >= 600;
      // 2026-12-10-1142 A.1: since 1132 the caption is drawn by the PAGE, below the figure (captions.json; measured by measure-figures-1132.mjs), and every baked caption was stripped
      // from the svgs. The two verdicts here expected the baked title `Fifths on a line` as the last two rows, so they were false since 1132 (the last two rows are now
      // `1st octave` / `2nd octave`). They now say what is true of the drawing: NO caption is baked in, and its bottom row of labels sits inside the picture, apart.
      void exact; void line;
      verdict[`svg_caption${column}_noCaptionBakedIn`] = !/Fifths on a line/.test(withCap) && !/class="(?:fig-)?cap/.test(withCap) && title.text !== 'Fifths on a line';
      verdict[`svg_caption${column}_bottomRowsInsideAndApart`] = c.rows.length === 2 && c.rows.every((t) => t.left >= 6 && t.right <= c.shown - 6 && t.bottom <= c.high + 0.5) && (c.rows[0].right <= c.rows[1].left || c.rows[1].right <= c.rows[0].left);
      page.close();
    }
  }
}
// ---- 2026-12-02-1084: the history TIMELINE as a horizontal STRIP (replaces 1077's vertical list): at 220, 295, 328, 360, 400, 700 and 800 px its height (one height: no state changes it) is what the note's embed must hold; the page never scrolls
// sideways (the strip scrolls itself); a REAL tap on a date chooses it, centres it in the strip and posts `{ openSection: i }` to the parent; real ArrowRight / ArrowLeft / Home / End move, choose and post; light and dark shots ---------------
if (!only || only.split(',').some((o) => 'circle_history_timeline'.includes(o))) {
  numbers.heights.circle_history_timeline = {};
  for (const width of [220, 295, 328, 360, 400, 700, 800]) {
    const step = (what) => console.error(`[1084-strip ${width}] ${what}`);          // progress on stderr: a run that stops shows where
    step('mount'); const g = await mount(DIR + 'circle_history_timeline.html', width); const tag = `strip${width}`; step('mounted');
    await g.page.ev(`(function () { window.__sections = []; window.addEventListener('message', function (e) { var d = e.data || {}; if (d && typeof d.openSection === 'number') window.__sections.push(d.openSection); }); return 1; })()`);
    const sections = () => g.page.ev('window.__sections.slice()');
    const st = () => g.probe(`(function () { var b = Array.prototype.slice.call(document.querySelectorAll('#strip .node')), s = document.getElementById('strip'), sr = s.getBoundingClientRect(); var p = b.map(function (e, i) { return e.getAttribute('aria-pressed') === 'true' ? i : -1; }).filter(function (i) { return i >= 0; });
      var c = p.length ? b[p[0]].getBoundingClientRect() : null; return { n: b.length, pressed: p, focus: b.indexOf(document.activeElement), off: c ? Math.round((c.left + c.width / 2) - (sr.left + sr.width / 2)) : null, scrollLeft: Math.round(s.scrollLeft), maxScroll: s.scrollWidth - s.clientWidth,
        names: Math.max.apply(null, Array.prototype.map.call(document.querySelectorAll('#strip .date, #strip .name'), function (e) { var q = document.createRange(); q.selectNodeContents(e); return q.getClientRects().length; })), small: Math.min.apply(null, Array.prototype.map.call(document.querySelectorAll('#strip .date, #strip .name, .gap span'), function (e) { return parseFloat(getComputedStyle(e).fontSize); })) }; })()`);
    const key = async (name, code) => { for (const type of ['keyDown', 'keyUp']) await g.page.send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code }); await sleep(120); };
    const tap = async (i) => { step(`tap ${i}: into view`); await g.probe(`(function () { document.getElementById('node-${i}').scrollIntoView({ inline: 'nearest', block: 'nearest' }); return 1; })()`); await sleep(150); step(`tap ${i}: press`); await g.press(`#node-${i}`); step(`tap ${i}: pressed`); };          // a date scrolled out of the strip is brought in by the person first
    verdict[`${tag}_loadsWithoutErrors`] = (await g.errs()).length === 0;
    step('height'); const hs = new Set([await g.height()]); step('state'); const first = await st(); step('first state read');
    verdict[`${tag}_tenDatesNothingChosenNothingPosted`] = first.n === 10 && first.pressed.length === 0 && (await sections()).length === 0;
    let taps = true, centred = true;
    for (const i of [6, 0, 9, 3]) { await tap(i); await sleep(350); const s1 = await st(); hs.add(await g.height()); taps = taps && s1.pressed.join() === String(i); const edge = s1.scrollLeft <= 1 || s1.scrollLeft >= s1.maxScroll - 1; centred = centred && (Math.abs(s1.off) <= 2 || edge); }
    verdict[`${tag}_realTapChoosesAndPosts`] = taps && (await sections()).join() === '6,0,9,3'; verdict[`${tag}_chosenDateIsCentredUnlessAtAnEnd`] = centred;
    step('taps done'); await tap(0); await g.page.ev('window.__sections.length = 0'); step('keys'); await key('ArrowRight', 39); const a = await st(); await key('End', 35); const b = await st(); await key('ArrowLeft', 37); const c = await st(); await key('Home', 36); const d = await st();
    verdict[`${tag}_realKeysMoveChooseAndPost`] = [a, b, c, d].map((x) => `${x.focus}:${x.pressed.join()}`).join(' ') === '1:1 9:9 8:8 0:0' && (await sections()).join() === '1,9,8,0'; numbers[`${tag}_keys`] = [a, b, c, d].map((x) => `${x.focus}:${x.pressed.join()}`).join(' ');
    numbers.heights.circle_history_timeline[width] = [...hs]; verdict[`${tag}_oneHeightInEveryState`] = hs.size === 1; verdict[`${tag}_namesInAtMostTwoRows`] = (await st()).names <= 2; verdict[`${tag}_noTextUnder11px`] = (await st()).small >= 11;
    const h = Math.max(...hs); await g.setHeight(h); await sleep(120); verdict[`${tag}_noScrollInsideTheFrameEitherWay`] = (await g.vScroll()) <= 0 && (await g.hOverflow()) <= 0;
    // 2026-12-11-1145 B (driver R6, R7): the margins are a third of what they were (old: body padding 10 px, 6 up to 400, 0 up to 219, and the shared 460 px cap on the strip), a date stays a 44 px target, the first and the last date mark are inside the frame at the two ends of the scroll,
    // the caption line is not in the gadget (the page draws it, from captions.json), and the frame is the strip's bottom plus at most 12 px (no empty band under it). The numbers are kept in numbers.timelineMargins.
    { const oldPad = width <= 219 ? 0 : width <= 400 ? 6 : 10, oldMargin = oldPad + Math.max(0, (width - 2 * oldPad - 460) / 2);
      const q = await g.probe(`(function () { function R(e) { var b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; } var s = document.getElementById('strip'), w = document.querySelector('.wrap'), nodes = Array.prototype.slice.call(document.querySelectorAll('#strip .node')), rings = document.querySelectorAll('#strip .ring'); var out = { wrap: R(w), strip: R(s), nodeMin: Math.min.apply(null, nodes.map(function (n) { var b = n.getBoundingClientRect(); return Math.min(b.width, b.height); })), bodyH: document.body.getBoundingClientRect().height, text: document.body.innerText, vw: document.documentElement.clientWidth };
        s.scrollLeft = 0; out.first = R(rings[0]); s.scrollLeft = 1e6; out.last = R(rings[rings.length - 1]); s.scrollLeft = 0; return JSON.stringify(out); })()`); const m = JSON.parse(q);
      const left = m.wrap.l, right = m.vw - m.wrap.r; numbers.timelineMargins = { ...(numbers.timelineMargins ?? {}), [width]: { old: oldMargin, left: +left.toFixed(1), right: +right.toFixed(1), firstMarkLeft: +m.first.l.toFixed(1), lastMarkRight: +m.last.r.toFixed(1), nodeMin: Math.round(m.nodeMin), bodyH: Math.round(m.bodyH) } };
      verdict[`${tag}_marginsAreAThirdOfTheOldOnes`] = left <= oldMargin / 3 + 1.5 && right <= oldMargin / 3 + 1.5 && Math.abs(left - right) <= 1;
      verdict[`${tag}_everyDateIsAtLeast44px`] = m.nodeMin >= 44;
      verdict[`${tag}_firstAndLastMarkInsideTheFrame`] = m.first.l >= left - 0.5 && m.first.r <= m.vw && m.last.l >= 0 && m.last.r <= m.vw - right + 0.5;
      verdict[`${tag}_noCaptionLineInTheGadget`] = !/not to scale|Tap a date to read more/i.test(m.text);
      verdict[`${tag}_frameIsTheStripPlusAtMost12px`] = m.bodyH - m.strip.b >= -0.5 && m.bodyH - m.strip.b <= 12; }
    step('shot'); await g.shot(`circle_history_timeline-${width}`, h);
    verdict[`${tag}_noErrors`] = (await g.errs()).length === 0;
    g.page.close();
  }
}
// ---- 2026-12-14-1149: the OUTER (augmented) ring. The two ring exercises draw it grey and the new exercise builds it. 2026-12-14-1154: the counts page draws it grey too (the driver's R3), so it is in the list below. In real Chrome: the wheel keeps its own size (its box takes the grown drawing, so a seat stays as thick as before: 44 px for the middle ring at 360), the grey seats are a picture
// (the browser itself says: no pointer, aria-hidden), the first paint and the state after a resize have the height a fresh page has, and the new exercise is walked through all four chords with REAL clicks.
const AUG_FILES = ['circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_signature_counts', 'circle_exercise_augmented_ring'].filter((x) => !only || only.split(',').some((o) => x.includes(o)));
for (const f of AUG_FILES) for (const width of [800, 700, 360]) {
  const g = await mount(DIR + f + '.html', width); const tag = `${f}${width}_outerRing1149`;
  const geo = () => g.probe(`(function () { var s = document.getElementById('wheel'), r = s.getBoundingClientRect(), vb = s.viewBox.baseVal, w = document.querySelector('.wrap').getBoundingClientRect(), W = document.documentElement.clientWidth, k = r.width / vb.width, bodyH = Math.ceil(document.body.getBoundingClientRect().height);
    return { svgW: Math.round(r.width * 10) / 10, vb: vb.width, scale: Math.round(k * 1000) / 1000, middle: Math.round(44 * k * 10) / 10, inner: Math.round(40 * k * 10) / 10, boxW: Math.round(s.parentNode.getBoundingClientRect().width), bodyH: bodyH, left: Math.round(w.left), right: Math.round(W - w.right), wide: Math.round(w.width),
      aug: document.querySelectorAll('.seg.aug').length, grey: Array.prototype.filter.call(document.querySelectorAll('.seg.aug'), function (e) { return getComputedStyle(e).pointerEvents === 'none' && e.getAttribute('aria-hidden') === 'true' && !e.getAttribute('tabindex') && !e.getAttribute('title') && !e.querySelector('text') && !e.querySelector('title'); }).length }; })()`);
  const first = await geo(); numbers[`${tag}_firstPaint`] = first;
  verdict[`${tag}_wheelKeepsItsOwnSize`] = first.scale >= 0.995 && first.scale <= 1.005 && first.vb === 348 && first.aug === 12;
  verdict[`${tag}_middleSeatsAtLeast44px`] = first.middle >= 43.8; verdict[`${tag}_innerSeatsNoThinnerThanBefore40px`] = first.inner >= 39.8;
  if (f !== 'circle_exercise_augmented_ring') verdict[`${tag}_greySeatsAreAPicture`] = first.grey === 12;
  verdict[`${tag}_noSideScroll`] = (await g.hOverflow()) <= 0;
  if (f === 'circle_exercise_augmented_ring') {
    verdict[`${tag}_fillsItsBlockCentred`] = first.left >= (width <= 400 ? 6 : 10) && Math.abs(first.left - first.right) <= 1 && Math.abs(first.wide - (width - first.left - first.right)) <= 2;
    const heights = [first.bodyH], bare = [first.bodyH], note = async (label) => { const h = await g.height(); heights.push(h); numbers[`${tag}_h_${label}`] = h; bare.push(h - await g.probe(`(function () { var e = document.getElementById('feedback'); return e && e.textContent ? Math.round(e.getBoundingClientRect().height + 6) : 0; })()`)); };
    const text = (sel) => g.probe(`(function(){ var e = document.querySelector(${JSON.stringify(sel)}); return e ? e.textContent : null; })()`);
    const count = (sel) => g.probe(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
    await g.setHeight(first.bodyH + 80);
    const seat = (ring, k) => g.press(`.seg.${ring}[data-sector="${k}"] path`);
    verdict[`${tag}_realStartsFromC`] = (await text('#prompt')) === 'Exercise: build the outer ring. C is given at the top. Count four half steps up from C and tap that key, then count four more.' && (await count('.seg.major.found')) === 1 && (await count('.seg.aug.found')) === 0;
    await seat('major', 3); await note('wrong'); verdict[`${tag}_realWrongNoteSaysHowFar`] = (await text('#feedback')) === 'A is nine half steps above C, not four or eight.' && (await count('.seg.major.wrong')) === 1;
    // 2026-12-17-1180: an empty outer seat tapped while a round is open is ANSWERED since 1167: the hint "First close this triangle: tap the key four half steps above C on the middle ring." is seen (#feedback) and announced (#sr), replaces the wrong-answer line, moves nothing in the round (no outer seat filled, no triangle, the prompt, the lit middle seats and the red one unchanged), and the next ACCEPTED tap (E, the right key) clears it. Before 1180 this verdict was `realOuterSeatInsideARoundDoesNothing` and expected the old wrong-answer line, so it was false since 1167 (3 false in the 1179 run).
    const HINT = 'First close this triangle: tap the key four half steps above C on the middle ring.';
    const round = () => g.probe(`JSON.stringify([document.querySelectorAll('.seg.aug.found').length, document.querySelectorAll('polygon.aug-tri').length, document.querySelectorAll('.seg.major.found').length, document.querySelectorAll('.seg.major.wrong').length, (document.getElementById('prompt') || {}).textContent])`);
    const roundBefore = await round();
    await seat('aug', 1); const hintSeen = await text('#feedback'), hintSaid = await text('#sr'), roundAfter = await round();
    await seat('major', 4); const hintGone = await text('#feedback');
    verdict[`${tag}_realOuterSeatInsideARoundGivesTheHint`] = /^First close this triangle/.test(hintSeen) && hintSeen === HINT && hintSaid === hintSeen && roundAfter === roundBefore && JSON.parse(roundAfter)[0] === 0 && JSON.parse(roundAfter)[1] === 0 && hintGone === '';
    numbers[`${tag}_hint1180`] = { seen: hintSeen, announced: hintSaid, roundBefore, roundAfter, afterNextAcceptedTap: hintGone };
    await note('oneRight'); await seat('major', 8); await note('chord');
    verdict[`${tag}_realRightChordLightsTheTriangleAndNamesItsSeats`] = (await count('polygon.aug-tri')) === 1 && (await count('.seg.aug.found')) === 3 && JSON.stringify(await g.probe(`[0, 4, 8].map(function (k) { return document.querySelector('.seg.aug[data-sector="' + k + '"] text').textContent; })`)) === JSON.stringify(['C+', 'E+', 'A♭+']) && (await text('#feedback')) === 'C+, E+ and A♭+ are one chord with three names. Tap an empty outer seat for the next chord.';
    await g.shot(`${f}-chord1-${width}`, Math.max(...heights));
    await seat('aug', 5); verdict[`${tag}_realEmptyOuterSeatStartsTheNextChord`] = /^Exercise: build the outer ring\. B is given\. /.test(await text('#prompt')) && (await count('.seg.major.found')) === 4;
    await seat('major', 9); await seat('major', 1); await seat('aug', 2); await seat('major', 6); await seat('major', 10); await seat('aug', 3); await seat('major', 7); await note('beforeLast'); await seat('major', 11); await note('done');
    verdict[`${tag}_realFourChordsEndAtTheDoneLine`] = (await text('#feedback')) === 'Exercise done. Twelve seats, four chords.' && (await count('.seg.aug.found')) === 12 && (await count('polygon.aug-tri')) === 4 && /Twelve seats, four chords\.$/.test(await text('#prompt'));
    await g.shot(`${f}-done-${width}`, Math.max(...heights)); numbers[`${tag}_everyHeight`] = heights; numbers[`${tag}_tallest`] = Math.max(...heights);
    numbers[`${tag}_bareHeights`] = bare; verdict[`${tag}_heightMovesOnlyByTheFeedbackLine`] = new Set(bare).size === 1;       // the page minus its feedback block is ONE height in every state
    await g.setHeight(Math.max(...heights)); verdict[`${tag}_noVerticalScrollAtTheTallest`] = (await g.vScroll()) <= 0;
  }
  verdict[`${tag}_noErrors`] = (await g.errs()).length === 0;
  g.page.close();
  // the state AFTER A RESIZE has the height a fresh page has at that width (first paint at 800, then the column narrows or widens): the frame must follow its content
  if (width !== 800) {
    const h = await mount(DIR + f + '.html', 800); await h.page.ev(`document.getElementById('f').style.width = '${width}px'`); await sleep(500);
    const after = await h.height(), fresh = first.bodyH; numbers[`${tag}_afterResize`] = { after, fresh };
    verdict[`${tag}_afterResizeHeightIsTheFreshHeight`] = after === fresh;
    h.page.close();
  }
}
const ALL = ['circle_of_fifths', 'circle_exercise_key_to_signature', 'circle_exercise_signature_to_key', 'circle_exercise_neighbours', 'circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_augmented_ring', 'circle_exercise_signature_counts', 'circle_exercise_hear_distance', 'circle_history_timeline'];
const LOOK = `(function () {
  function rgb(c) { var m = /rgba?\\(([^)]+)\\)/.exec(c || ''); if (!m) return null; var v = m[1].split(/[ ,\\/]+/).map(Number); return v.length > 3 && v[3] === 0 ? null : v; }
  function lum(v) { var a = [v[0], v[1], v[2]].map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function behind(e) { for (; e; e = e.parentElement) { var b = rgb(getComputedStyle(e).backgroundColor); if (b) return b; } return null; }
  function seen(e) { var r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !e.closest('.sr'); }
  var light = [], faint = [];
  Array.prototype.forEach.call(document.body.querySelectorAll('*'), function (e) {
    if (!seen(e)) return; var s = getComputedStyle(e), tag = e.tagName.toLowerCase(), who = tag + '.' + (e.getAttribute('class') || '') + (e.id ? '#' + e.id : '');
    var bg = rgb(s.backgroundColor); if (bg && lum(bg) > 0.5 && !e.matches('.ring')) light.push(who);
    if (/^(rect|path|circle)$/.test(tag) && !e.closest('.key') && !e.closest('#staff')) { var f = rgb(s.fill); if (f && lum(f) > 0.5) light.push(who); }
    var own = Array.prototype.some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); }); if (!own || e.closest('.key') || e.disabled || e.closest(':disabled')) return;
    var ink = rgb(tag === 'text' ? s.fill : s.color), back = tag === 'text' && e.closest('.seg') ? rgb(getComputedStyle(e.closest('.seg').querySelector('path')).fill) : behind(e);
    if (ink && back) { var a = lum(ink), b = lum(back), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (ratio < 3) faint.push(who + ' ' + ratio.toFixed(1)); }
  });
  var wrap = document.querySelector('.wrap').getBoundingClientRect(), cap = document.querySelector('.fig-cap'), W = document.documentElement.clientWidth;
  var panelBg = rgb(getComputedStyle(document.querySelector('.wrap')).backgroundColor);
  return { page: lum(rgb(getComputedStyle(document.body).backgroundColor) || [255, 255, 255]), pageClear: !rgb(getComputedStyle(document.body).backgroundColor) && !rgb(getComputedStyle(document.documentElement).backgroundColor), panel: panelBg ? lum(panelBg) : null, light: light.slice(0, 6), faint: faint.slice(0, 6), left: Math.round(wrap.left), right: Math.round(W - wrap.right), wide: Math.round(wrap.width), capLeft: cap ? Math.round(cap.getBoundingClientRect().left) : null };   // 2026-12-10-1141: no baked caption since 1132 (the page draws it under the frame), so .fig-cap is optional; the probe threw on every file before
})()`;
if (!only || only.split(',').some((o) => '1078'.includes(o) && o === '1078')) {
  const heights1078 = {};
  for (const name of ALL) for (const width of [328, 360, 800]) {
    const g = await mount(DIR + name + '.html', width); const tag = `look1078_${name}_${width}`; const got = {};
    for (const scheme of ['light', 'dark']) {
      await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(200);
      got[scheme] = { h: await g.height(), side: await g.hOverflow(), look: await g.probe(LOOK) };
      await g.setHeight(got[scheme].h); await sleep(100); got[scheme].over = await g.vScroll(); await g.page.shot(path.join(OUT, `look1078-${name}-${width}-${scheme}.png`), { x: 0, y: 0, width, height: got[scheme].h }); await g.setHeight(900);
    }
    const d = got.dark.look, l = got.light.look; (heights1078[name] ??= {})[width] = got.light.h;
    // 2026-12-10-1142 A.1: since 1129 the three ring exercises make html and body TRANSPARENT on purpose (the exercise, .wrap, is the panel; the caption below it sits on
    // whatever is behind the frame, the note's own page in Obsidian), so the body has no colour and `page` read as white: false since 1129 for those three. A
    // transparent page is judged by its panel, which must be dark; a page with a colour still must be dark itself.
    verdict[`${tag}_darkPageAndNoLightBlock`] = (d.page < 0.05 || (d.pageClear && d.panel !== null && d.panel < 0.05)) && d.light.length === 0; if (d.light.length) numbers[`${tag}_lightBlocks`] = d.light;
    numbers[`${tag}_darkPage`] = { page: Math.round(d.page * 1000) / 1000, pageClear: d.pageClear, panel: d.panel === null ? null : Math.round(d.panel * 1000) / 1000 };
    verdict[`${tag}_darkWordsReadable`] = d.faint.length === 0; if (d.faint.length) numbers[`${tag}_faint`] = d.faint;
    verdict[`${tag}_lightStaysLight`] = l.page > 0.9;
    numbers[`${tag}_lookBox`] = { left: l.left, right: l.right, wide: l.wide, capLeft: l.capLeft };   // 2026-12-13-1147: the numbers behind the verdict below, so a false one can be read
    // 2026-12-13-1147 A.1: "at most 460" was true of every gadget in 1078 and is false, on purpose, for three: the outer and inner ring exercises fill their block since 1146 (driver: "fill the block", `.wrap { max-width: none }`, its rows stay 460), and the history
    // timeline is a strip as wide as the column since 1085. For those the verdict is "centred and fills the block": the panel's two margins are equal and it is the frame width less them (2 px of rounding). The other gadgets keep the 460 cap.
    const FILLS_ITS_BLOCK = ['circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_augmented_ring', 'circle_history_timeline'].includes(name);
    verdict[FILLS_ITS_BLOCK ? `${tag}_offTheEdgesCentredAndFillsItsBlock` : `${tag}_offTheEdgesCentredAtMost460`] = l.left >= (width <= 400 ? (name === 'circle_history_timeline' ? 2 : 6) : 10) && Math.abs(l.left - l.right) <= 1 && (FILLS_ITS_BLOCK ? Math.abs(l.wide - (width - l.left - l.right)) <= 2 : l.wide <= 460) && (l.capLeft === null || l.capLeft === l.left);
    verdict[`${tag}_sameHeightInBothThemesNoScroll`] = got.light.h === got.dark.h && got.light.over <= 0 && got.dark.over <= 0 && got.light.side <= 0 && got.dark.side <= 0;
    verdict[`${tag}_noErrors`] = (await g.errs()).length === 0;
    g.page.close();
  }
  numbers.heights1078 = heights1078;
  // the drawing, written into a page exactly as wide as the column, so that 1vw in it is 1 % of the drawn width, as inside an <img> (the helper's server does not give an .svg an image type)
  for (const column of [328, 600]) {
    const svg = fs.readFileSync(path.join(VAULT, 'circle_of_fifths/resources/images/fifths_on_a_line.svg'), 'utf8').replace(' width="600" height="431"', ' style="width:100%;height:auto;display:block"');
    const q = await openPage({ dir: VAULT, width: column, height: 800, pageHtml: `<!doctype html><meta charset="utf-8"><body style="margin:0">${svg}</body>` });
    await sleep(500);
    const got = await q.ev(`(function () { var s = document.querySelector('svg'), k = s.getBoundingClientRect().width / s.viewBox.baseVal.width, out = {}; Array.prototype.forEach.call(s.querySelectorAll('text[class]'), function (e) { var c = e.getAttribute('class'), v = Math.round(parseFloat(getComputedStyle(e).fontSize) * k * 10) / 10; out[c] = Math.min(out[c] === undefined ? 99 : out[c], v); });
      var boxes = Array.prototype.map.call(s.querySelectorAll('text[class]'), function (e) { var r = e.getBoundingClientRect(); return { t: e.textContent, c: e.getAttribute('class'), l: r.left, r: r.right, top: r.top, b: r.bottom }; }), hit = [];
      boxes.forEach(function (a, i) { if (a.l < -0.5 || a.r > s.getBoundingClientRect().width + 0.5) hit.push(a.t + ' outside'); boxes.slice(i + 1).forEach(function (z) { if (a.l < z.r - 0.5 && z.l < a.r - 0.5 && a.top < z.b - 2 && z.top < a.b - 2) hit.push(a.t + ' over ' + z.t); }); });
      return { px: out, hit: hit.slice(0, 8), width: s.getBoundingClientRect().width, height: Math.ceil(s.getBoundingClientRect().height) }; })()`);
    numbers[`drawingLabels@${column}`] = got; await q.shot(path.join(OUT, `look1078-fifths-${column}.png`), { x: 0, y: 0, width: column, height: got.height });
    if (column === 328) verdict.drawing_labelsAtLeast10pxAt328 = ['arrowlabel', 'arrowwhere', 'keylabel', 'octave'].every((c) => got.px[c] >= 10);
    else verdict.drawing_wideLabelsAsWritten = got.px.arrowlabel === 18 && got.px.arrowwhere === 15 && got.px.keylabel === 14 && got.px.octave === 16;
    verdict[`drawing_noLabelOverAnotherOrOutside@${column}`] = got.hit.length === 0;
    q.close();
  }
}
// ---- 2026-12-20-1221 (circle to score, step 3): THE TIME BOARD, circle_of_fifths/resources/html/circle_to_score.html, at 700 and 360, light and dark, REAL clicks and keys. One walk: the fresh board, four bars drawn (C F G C), a bar made 1 beat long, a bar removed with the real Delete key, the key changed (G, F-sharp,
// G-flat, back to C), the board grown to eight bars at one beat and at four beats (the longest key names: G-flat major, where D is E-double-flat), and Play (the voices started are the comping's count, in all three comping patterns; the playhead lights a bar; Stop lets go). In EVERY state: one height read, no
// lane text clipped (symbol, numeral, bar), the lane and its bar as wide as each other (same left edge and width), every bar as wide as its beats, no sideways scroll. The frame height is the largest height of all of them (+ the plugin's 4 px, 1194); EMBED_1221 below is that number, and the verdict
// says every state fits it with no vertical scroll. Verdicts name their numbers (standing answer 3).
const EMBED_1222 = { 700: 1585, 360: 1585 };   // 2026-12-23-1248: 1585 (was 1472): a line for the clef above every row that needs one (tallest 1581 at 360, scripts/dev/measure-ccqa-fixes-1248.mjs). 2026-12-23-1238: 1472 (was 1178): the score lane (tallest 1468 at 360 and 1366 at 700, scripts/dev/measure-score-lane-1238.mjs; this walk does not reach that state). 2026-12-20-1226: 1178 (was 1130): the grey outer ring makes the wheel's box 48 taller (the tallest state at 360 is 1174, + the plugin's 4 px; at 700 it is 1055). 2026-12-20-1222: the number the note embeds with the drum lane ON (the default); (the tallest state is 8 bars of 4 beats at 360: 1126, + the plugin's 4 px; at 700 the tallest is 1007; lane OFF: 1006 at 360, 887 at 700)
const EMBED_1221_LANE_OFF = { 700: 959, 360: 959 };   // the one number the note embeds: the larger of the two widths' tallest states (8 bars of 4 beats at 360: 955) + the plugin's 4 px; at 700 the same frame leaves 100 px of room
const COVER_1221 = `(function () {
  var marks = Array.prototype.map.call(document.querySelectorAll('#cs-wheel .mark circle.dot'), function (c) { return c.getBoundingClientRect(); }), worst = 0, who = '';
  Array.prototype.forEach.call(document.querySelectorAll('#cs-wheel text.name, #cs-wheel text.count'), function (t) {
    var r = t.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return;
    marks.forEach(function (m) { var w = Math.max(0, Math.min(r.right, m.right) - Math.max(r.left, m.left)), h = Math.max(0, Math.min(r.bottom, m.bottom) - Math.max(r.top, m.top)), s = w * h / (r.width * r.height); if (s > worst) { worst = s; who = t.textContent; } });
  });
  return { worst: Math.round(worst * 1000) / 1000, who: who, marks: marks.length };
})()`;
const CLIP_1221 = `(function () {
  var bad = [], texts = 0, cells = Array.prototype.slice.call(document.querySelectorAll('.cell')), misaligned = [], widths = [], unit = null, off = 0;
  Array.prototype.forEach.call(document.querySelectorAll('.sym, .symbol, .num, .numeral, .bar b, .bar i.nm'), function (e) { texts++; if (e.scrollWidth > e.clientWidth + 0.5) bad.push(e.className + ':' + e.textContent + ' ' + e.scrollWidth + '>' + e.clientWidth); });
  cells.forEach(function (c) {
    var bar = c.querySelector('.bar'), b = bar.getBoundingClientRect(), n = +c.style.gridColumn.replace('span ', ''), cw = c.getBoundingClientRect().width;
    ['.sym, .symbol', '.num, .numeral'].forEach(function (s) { var l = c.querySelector(s); if (!l) return; var r = l.getBoundingClientRect(); if (Math.abs(r.left - b.left) > 0.5 || Math.abs(r.width - b.width) > 0.5) misaligned.push(s + ' ' + l.textContent); });
    if (unit === null) unit = (cw - (n - 1) * 6) / n; else off = Math.max(off, Math.abs(cw - (n * unit + (n - 1) * 6)));
    widths.push(Math.round(cw * 10) / 10);
  });
  var drm = [], drmBad = [], drmCols = 0, drmCells = 0;
  cells.forEach(function (c) {
    var d = c.querySelector('.drm'); if (!d) return; var bar = c.querySelector('.bar').getBoundingClientRect(), r = d.getBoundingClientRect(), n = +c.style.gridColumn.replace('span ', ''), cs = getComputedStyle(d).gridTemplateColumns.split(' ').length, kids = d.querySelectorAll('i.d').length;
    drmCells++; if (Math.abs(r.left - bar.left) > 0.5 || Math.abs(r.width - bar.width) > 0.5) drmBad.push('lane edge ' + n); if (cs !== n || kids !== 3 * n) drmBad.push('columns ' + cs + '/' + kids + ' for ' + n + ' beats');
    var k = Array.prototype.slice.call(d.querySelectorAll('i.d.k')).map(function (e) { return Math.round(e.getBoundingClientRect().width * 10) / 10; }); if (k.some(function (w) { return Math.abs(w - k[0]) > 0.6; })) drmBad.push('unequal columns ' + k.join(','));
    drmCols += n;
  });
  return { drmCells: drmCells, drmCols: drmCols, drmBad: drmBad.slice(0, 6), texts: texts, clipped: bad.slice(0, 6), cells: cells.length, misaligned: misaligned.slice(0, 6), widthOff: Math.round(off * 100) / 100, unit: unit === null ? null : Math.round(unit * 10) / 10, side: document.documentElement.scrollWidth - document.documentElement.clientWidth, h: Math.ceil(document.body.getBoundingClientRect().height) };
})()`;
for (const f of ['circle_to_score'].filter((x) => !only || only.split(',').some((o) => x.includes(o) || o === '1221'))) {
  numbers.timeBoard = {}; const allHeights = { 700: [], 360: [] }, offHeights = { 700: [], 360: [] };
  for (const width of [700, 360]) for (const scheme of ['light', 'dark']) {
    const g = await mount(DIR + f + '.html', width); const tag = `${f}${width}_${scheme}`; const R = readingChecker(verdict, numbers); numbers.timeBoard[tag] = { states: 0, heights: [], clipped: 0, misaligned: 0, widthOff: 0, side: 0, drmBad: 0, drmCols: 0 };
    const rec = numbers.timeBoard[tag]; const dark = scheme === 'dark';
    await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150);
    const sel = (s) => JSON.stringify(s), probeNum = (js) => g.probe(js);
    const state = async (label, list = allHeights) => {
      STEP = `${tag} ${label}`; const r = await g.probe(CLIP_1221);
      if (!r || typeof r !== 'object') { rec.states++; rec.clipped += 99; return null; }
      rec.states++; if (list === allHeights) rec.heights.push(r.h); list[width].push(r.h); rec.drmBad += r.drmBad.length; rec.drmCols += r.drmCols; if (r.drmBad.length) rec.drmBadWho = (rec.drmBadWho ?? []).concat(label + ': ' + r.drmBad.join('; ')).slice(0, 6); rec.clipped += r.clipped.length; rec.misaligned += r.misaligned.length; rec.widthOff = Math.max(rec.widthOff, r.widthOff); rec.side = Math.max(rec.side, r.side);
      if (r.clipped.length) rec.clippedWho = (rec.clippedWho ?? []).concat(label + ': ' + r.clipped.join('; ')).slice(0, 6); if (r.misaligned.length) rec.misalignedWho = (rec.misalignedWho ?? []).concat(label + ': ' + r.misaligned.join('; ')).slice(0, 6);
      return r;
    };
    const tap = async (ring, k) => { await g.press(`#cs-wheel g.seg.${ring}[data-sector="${k}"]`); };
    const setKey = async (id) => { await g.probe(`(function () { var s = document.getElementById('cs-key'); s.value = ${sel(id)}; s.dispatchEvent(new Event('change', { bubbles: true })); return s.value; })()`); await sleep(60); };
    const realKey = async (name, code) => { await g.page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code }); await g.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code }); await sleep(80); };
    const bars = () => g.probe(`document.querySelectorAll('button.bar').length`), syms = () => g.probe(`Array.prototype.map.call(document.querySelectorAll('.sym, .symbol'), function (e) { return e.textContent; }).join(' ')`), nums = () => g.probe(`Array.prototype.map.call(document.querySelectorAll('.num, .numeral'), function (e) { return e.textContent; }).join(' ')`);
    const clear = async () => { await g.press('#cs-clear'); await sleep(60); };
    verdict[`${tag}_loadsWithoutErrors`] = (await g.errs()).length === 0;
    await state('fresh'); R.check(`${tag}_freshBarsIs0`, await bars(), (v) => v === 0, { atLeast: 0 });
    for (const k of [0, 11, 1, 0]) await tap('major', k); await state('four bars C F G C');
    R.check(`${tag}_fourTouchesGaveFourBars`, await bars(), (v) => v === 4, { atLeast: 1 }); R.check(`${tag}_symbolLaneSaysCFGC`, await syms(), (v) => v === 'C F G C', { nonEmpty: true }); R.check(`${tag}_numeralLaneSaysIIVVI`, await nums(), (v) => v === 'I IV V I', { nonEmpty: true });
    { const c = await g.probe(COVER_1221); R.check(`${tag}_noMarkCoversASeatNameOrCount_worstShareOfATextBox_${c && c.who}`, c && c.worst, (v) => v === 0, { atLeast: 0, atMost: 1 }); R.check(`${tag}_fourMarksOnTheWheel`, c && c.marks, (v) => v === 4, { atLeast: 1 }); }
    { const lane = (cls) => g.probe(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll('.cell')[0].querySelectorAll('.drm i.d.${cls}.on'), function (e) { return +e.getAttribute('data-beat'); }))`);
      R.check(`${tag}_laneKickBeatsOfBar1`, await lane('k'), (v) => v === '[0,2]', { nonEmpty: true }); R.check(`${tag}_laneSnareBeatsOfBar1`, await lane('s'), (v) => v === '[1,3]', { nonEmpty: true }); R.check(`${tag}_laneHatBeatsOfBar1`, await lane('h'), (v) => v === '[0,1,2,3]', { nonEmpty: true }); }
    const rows4 = await g.probe(`document.querySelectorAll('.srow').length`); R.check(`${tag}_fourBarsOfFourBeatsAreTwoRows`, rows4, (v) => v === 2, { atLeast: 1 });
    const pos = await g.probe(CLIP_1221); R.check(`${tag}_everyBarIsAsWideAsItsBeats_largestDeviationPx`, pos.widthOff, (v) => v <= 1, { atLeast: 0, atMost: 50 }); R.check(`${tag}_aBeatIsAtLeast30pxWide`, pos.unit, (v) => v >= 30, { atLeast: 1, atMost: 400 });
    // a bar 1 beat long: select bar 2, press 1
    await g.press('button.bar[data-i="1"]'); await g.press('.len[data-n="1"]'); await state('bar 2 is one beat'); R.check(`${tag}_barTwoIsOneBeatWide`, await g.probe(`document.querySelectorAll('.cell')[1].style.gridColumn`), (v) => v === 'span 1', { nonEmpty: true });
    // remove bar 3 with the real Delete key (a click on a bar gives it the focus)
    await g.press('button.bar[data-i="2"]'); await realKey('Delete', 46); await state('bar 3 removed'); R.check(`${tag}_deleteKeyRemovedABar`, await syms(), (v) => v === 'C F C', { nonEmpty: true });
    // the key
    for (const id of ['1', '6', '6g', '0']) { await setKey(id); await state(`key ${id}`); } R.check(`${tag}_backInCSaysCFC`, await syms(), (v) => v === 'C F C', { nonEmpty: true });
    await setKey('6g'); R.check(`${tag}_inGFlatTheNumeralsAreSharpIVVIIIsharpIV`, await nums(), (v) => v === '♯IV VII ♯IV', { nonEmpty: true }); await setKey('0');
    // a REAL drag across the wheel (mouse down on C, through G, to D: three adjacent seats of the middle ring) draws three bars, and the click that ends it adds none; a REAL Enter on a focused seat adds one
    await clear(); STEP = `${tag} drag`;
    { const at = async (k) => g.probe(`(function () { var e = document.querySelector('#cs-wheel g.seg.major[data-sector="${k}"]'); var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
      const a = await at(0), b = await at(1), c = await at(2); const send = (type, p) => g.page.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
      await send('mouseMoved', a); await send('mousePressed', a);
      for (const [from, to] of [[a, b], [b, c]]) for (let i = 1; i <= 8; i++) await send('mouseMoved', { x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 });
      await send('mouseReleased', c); await sleep(150);
      R.check(`${tag}_aRealDragFromCThroughGToDDrawsThreeBars`, await syms(), (v) => v === 'C G D', { nonEmpty: true }); await state('after a drag');
      await g.probe(`(function () { document.querySelector('#cs-wheel g.seg.major[data-sector="3"]').focus(); return 1; })()`); await realKey('Enter', 13);
      R.check(`${tag}_aRealEnterOnAFocusedSeatAddsABar`, await syms(), (v) => v === 'C G D A', { nonEmpty: true }); await state('after Enter on a seat'); }
    // Play: the voices started are the comping's count (twenty oscillators to a voice), in all three patterns; the first scheme and width only, the rest is the same code
    if (!dark) {
      await clear(); for (const k of [0, 11, 1, 0]) await tap('major', k);
      await g.press('#cs-drums'); R.check(`${tag}_drumsButtonOffSaysSo`, await g.probe(`document.getElementById('cs-drums').getAttribute('aria-pressed')`), (v) => v === 'false', { nonEmpty: true });   // 1222: the piano alone first
      for (const [comp, want] of [['block', 32], ['arpeggio', 32], ['clave', 80]]) {
        await g.press(`.cmp[data-k="${comp}"]`); await g.clearHz(); await g.press('#cs-play'); await sleep(500);
        const voices = (await g.hz()).length / 20; R.check(`${tag}_play_${comp}_voicesStarted`, voices, (v) => v === want, { atLeast: 1, atMost: 400 });
        if (comp === 'block') { await sleep(2800); const now = await g.probe(`(function () { var b = document.querySelector('button.bar.now'); return b ? +b.getAttribute('data-i') : -1; })()`); R.check(`${tag}_playheadIsOnBar2AtAboutThreeSeconds`, now, (v) => v === 1, { atLeast: 0, atMost: 7 }); await state('playing'); }
        await g.press('#cs-stop'); await sleep(80);
        R.check(`${tag}_stopLetsGoOfTheBar_${comp}`, await g.probe(`document.querySelectorAll('button.bar.now').length`), (v) => v === 0, { atLeast: 0, atMost: 8 });
      }
      await g.press('.cmp[data-k="block"]');
      // 1222: Drums ON again: the kit starts with the chords, in all three comping patterns (the drums do not depend on the comping): oscillators = the piano's 20 a voice + a kick (150 Hz) on beats 1 and 3 of each bar + a snare tone (185 Hz) on beats 2 and 4;
      // the gain ramps of the kit are the levels (2026-12-21-1226a: kick 0.25, snare 0.15, hat 0.10 = DRUM_LEVEL 0.5 x 0.5 / 0.3 / 0.2; they were 0.15 / 0.09 / 0.06 at 0.3) and the kicks are two beats (1.2 s at 100 bpm) apart: the backbeat of 1223, kick on beats 1 and 3, snare on 2 and 4 (kicks 8, snares 8, hats 32)
      await g.press('#cs-drums'); R.check(`${tag}_drumsButtonOnSaysSo`, await g.probe(`document.getElementById('cs-drums').getAttribute('aria-pressed')`), (v) => v === 'true', { nonEmpty: true });
      for (const [comp, want] of [['block', 32], ['arpeggio', 32], ['clave', 80]]) {
        await g.press(`.cmp[data-k="${comp}"]`); await g.clearHz(); await g.press('#cs-play'); await sleep(500);
        const hz = await g.hz(), pk = await g.peaks(), at = (lv) => pk.filter((x) => Math.abs(x[0] - lv) < 0.0006), kicks = at(0.25), ev = (lv) => at(lv).length;
        R.check(`${tag}_drums_${comp}_extraOscillators_kicks8_snareTones8`, hz.length - 20 * want, (v) => v === 16, { atLeast: 1, atMost: 400 });
        R.check(`${tag}_drums_${comp}_kickOscillatorsAt150Hz`, hz.filter((x) => x === 150).length, (v) => v === 8, { atLeast: 1, atMost: 40 }); R.check(`${tag}_drums_${comp}_snareTonesAt185Hz`, hz.filter((x) => x === 185).length, (v) => v === 8, { atLeast: 1, atMost: 40 });
        R.check(`${tag}_drums_${comp}_kickPeaks0.25`, ev(0.25), (v) => v === 8, { atLeast: 1, atMost: 40 }); R.check(`${tag}_drums_${comp}_snarePeaks0.15`, ev(0.15), (v) => v === 8, { atLeast: 1, atMost: 40 }); R.check(`${tag}_drums_${comp}_hatPeaks0.1`, ev(0.1), (v) => v === 32, { atLeast: 1, atMost: 400 });
        R.check(`${tag}_drums_${comp}_kickSpacingSeconds`, Math.round((kicks[1][1] - kicks[0][1]) * 100) / 100, (v) => v === 1.2, { atLeast: 0.1, atMost: 10 });
        await g.press('#cs-stop'); await sleep(80);
      }
      await g.press('.cmp[data-k="block"]');
    }
    // grown to eight bars: at one beat and at four beats; the seats are the ones whose names are longest in G-flat major (E-double-flat, F-flat, E-double-flat minor) and the minor ring
    const wide = [['major', 2], ['major', 4], ['minor', 11], ['minor', 4], ['major', 7], ['major', 6], ['minor', 6], ['minor', 2]];
    for (const [len, id] of [[1, '6g'], [4, '6g'], [4, '6'], [1, '1'], [2, '9']]) {
      await clear(); await setKey(id); await g.press(`.len[data-n="${len}"]`); for (const [ring, k] of wide) await tap(ring, k);
      await state(`eight bars of ${len} in key ${id}`); R.check(`${tag}_eightBarsOf${len}InKey${id}`, await bars(), (v) => v === 8, { atLeast: 1 });
      await g.press('#cs-drums'); await state(`eight bars of ${len} in key ${id}, drums off`, offHeights); R.check(`${tag}_laneOffHasNoLane_${len}_${id}`, await g.probe(`document.querySelectorAll('.drm').length`), (v) => v === 0, { atLeast: 0, atMost: 8 }); await g.press('#cs-drums');
    }
    await tap('major', 0); R.check(`${tag}_theNinthTouchAddsNothing`, await bars(), (v) => v === 8, { atLeast: 1 });
    if (width === 700 && !dark) { await g.setHeight(await g.height()); await g.shot(`${f}-grown-${scheme}`, await g.height()); await g.setHeight(900); }
    await clear(); await setKey('0'); await g.press('.len[data-n="4"]'); for (const k of [0, 11, 1, 0]) await tap('major', k);
    if (!dark) { await g.setHeight(await g.height()); await g.shot(`${f}-cfgc-${width}`, await g.height()); await g.setHeight(900); }
    verdict[`${tag}_noClippedLaneText`] = rec.clipped === 0; R.check(`${tag}_drumLaneIsABarWideWithOneColumnABeat_badStates`, rec.drmBad, (v) => v === 0, { atLeast: 0, atMost: 1000 }); R.check(`${tag}_drumColumnsWalked`, rec.drmCols, (v) => v >= 100, { atLeast: 1, atMost: 100000 }); verdict[`${tag}_laneAndBarAreAsWideAsEachOther`] = rec.misaligned === 0; verdict[`${tag}_noSidewaysScroll`] = rec.side <= 0;
    R.check(`${tag}_statesWalked`, rec.states, (v) => v >= 18, { atLeast: 1, atMost: 400 });
    verdict[`${tag}_noConsoleError`] = (await g.errs()).length === 0; reportProbeErrors(tag, g); g.page.close();
  }
  // the frame: the largest height of every state at each width (+ 4 for the plugin's own, 1194), light and dark together; the numbers are what the note embeds
  for (const width of [700, 360]) {
    const hmax = Math.max(...allHeights[width]), hmin = Math.min(...allHeights[width]), omax = Math.max(...offHeights[width]); numbers.timeBoard[`heights${width}`] = { min: hmin, max: hmax, embed: hmax + 4, states: allHeights[width].length, laneOffMax: omax, laneOffEmbed: omax + 4, laneOffStates: offHeights[width].length };
    verdict[`${f}${width}_everyStateFitsTheEmbedHeight_laneOn_max${hmax}Plus4Is${hmax + 4}Embed${EMBED_1222[width]}`] = allHeights[width].length >= 24 && EMBED_1222[width] >= hmax + 4;
    verdict[`${f}${width}_laneOffIsNeverTallerThanLaneOn_${omax}_${hmax}`] = offHeights[width].length >= 10 && omax <= hmax;
  }
}
reportLeftoverProbeErrors();
finishMeasure({ tag: 'circle-gadgets', verdict, numbers: numbers, errors: [] });          // 2026-12-19-1208
console.log(JSON.stringify(numbers));
console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true);
console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`);
process.exit(ok ? 0 : 1);
