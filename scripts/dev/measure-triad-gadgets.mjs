#!/usr/bin/env node
// 2026-12-03-1088 - the triads chapter's exercise gadgets in REAL headless Chrome, in the shipped mount (a sandboxed iframe holding the file from a blob, as the renderer does): at 328, 360, 400, 700 and 800 px, the CONTENT
// HEIGHT in every state (idle, asked, a wrong answer, answered, after a level change) is ONE height (the embed height the wizard writes), nothing scrolls either way, REAL mouse clicks (DevTools Input.dispatchMouseEvent at the
// box of each button) on Play and on the answers, the real Web Audio graph asked for the notes (20 oscillators a piano note), no page error; light and dark shots.
// 2026-12-03-1091 / 1092: also "Build the triads of a key" (seven stacked triads, each marked by REAL clicks) and "Build a triad" (a root and a kind; the letters and accidentals clicked); --only name|key|build measures one.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what triad-measure -- node scripts/dev/measure-triad-gadgets.mjs [--vault ~/projects/music-theory] [--out <dir>] [--only name|key|build]        exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';   // 2026-12-19-1208: every probe goes through trackProbe, every recorded number through the sentinel rule
import { pagePath } from './retired-pages.mjs';
const probeErrors = [];
countVerdicts(() => verdict); // 1142 A.2: the verdict count is printed on every exit, a crash included

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/triads')).replace(/^~/, os.homedir());
fs.mkdirSync(OUT, { recursive: true });
const INSTRUMENT = `<script>(function () {
  var A = window.AudioContext;
  window.AudioContext = class extends A { createOscillator() { var o = super.createOscillator(), s = o.start.bind(o); o.start = function (t) { parent.postMessage({ hz: o.frequency.value }, '*'); return s(t); }; return o; } };
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(file, width) {
  const served = fs.readFileSync(pagePath(path.join(VAULT, file)), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:900px;border:0;display:block"></iframe>
<script>
  window.__hz = []; window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.hz !== undefined) window.__hz.push(d.hz); if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 20); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 960, pageHtml: host });
  await sleep(700);
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors);
  const press = async (sel) => { const c = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); if (!c) throw new Error(`no ${sel}`); await page.click(c.x, c.y); await sleep(150); };
  return { page, probe, press, height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'), hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth') };
}
const verdict = {}, numbers = { heights: {} };
const ONLY = arg('--only', null); const want = (k) => !ONLY || ONLY === k;
const FILE = 'triads/resources/html/triad_ear_name_the_triad.html';
if (want('name')) for (const width of [328, 360, 400, 700, 800]) {
  const g = await mount(FILE, width); const tag = `name${width}`; const hs = {};
  const sample = async (label) => { hs[label] = await g.height(); if ((await g.hOverflow()) > 0) verdict[`${tag}_${label}_noSidewaysScroll`] = false; };
  await sample('idle');
  await g.page.ev('window.__hz.length = 0'); await g.press('#next'); await sleep(300); await sample('asked');
  verdict[`${tag}_realClickOnPlaySoundsSixPianoNotes`] = (await g.page.ev('window.__hz.length')) === 6 * 20;
  const right = await g.probe('(function(){ var b = document.querySelectorAll("#answers button"); return b.length; })()');
  const answer = await g.probe('(function(){ var p = document.getElementById("prompt").textContent; return p; })()');
  numbers[`${tag}_answers`] = right; numbers[`${tag}_prompt`] = answer;
  const quality = await g.probe('(function(){ var k = document.querySelector(".key.tonic"); return k ? 1 : 0; })()');
  verdict[`${tag}_theRootIsLit`] = quality === 1;
  // a wrong answer then the right one, both REAL clicks: the right one is found by trying (the page never says it before)
  const order = ['major', 'minor', 'diminished', 'augmented']; let solved = false, wrongSeen = false;
  for (const q of order) {
    await g.press(`#answers button[data-quality="${q}"]`);
    const t = await g.probe(`document.querySelector('#answers button[data-quality="${q}"]').textContent`);
    if (/×$/.test(t)) { wrongSeen = true; await sample('wrong'); }
    if (/✓$/.test(t) || /^It was/.test(await g.probe('document.getElementById("prompt").textContent'))) { solved = true; break; }
  }
  await sample('answered');
  verdict[`${tag}_realClicksAnswerAndTheThreeKeysShow`] = solved && (await g.probe('document.querySelectorAll(".key.right").length')) === 3;
  numbers[`${tag}_aWrongAnswerSeen`] = wrongSeen;
  await g.press('#level-hard'); await sample('levelHard');
  const set = new Set(Object.values(hs)); numbers.heights[width] = hs;
  verdict[`${tag}_oneHeightInEveryState`] = set.size === 1;
  await g.page.ev(`document.getElementById('f').style.height = '${[...set][0]}px'`); await sleep(150);
  verdict[`${tag}_noScrollAtItsHeight`] = (await g.probe('document.documentElement.scrollHeight - document.documentElement.clientHeight')) <= 0;
  verdict[`${tag}_noPageError`] = (await g.page.ev('window.__err.length')) === 0;
  if (width === 360) for (const scheme of ['light', 'dark']) { await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150); await g.page.shot(path.join(OUT, `name-the-triad-360-${scheme}.png`), { x: 0, y: 0, width: 360, height: [...set][0] }); }
  if (width === 360) { await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }); await sleep(150); verdict.name360_darkPage = await g.probe('(function(){ var c = getComputedStyle(document.body).backgroundColor.match(/\\d+/g).map(Number); return (0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255 < 0.2; })()'); }
  g.page.close();
}

// ---- 2026-12-03-1091: Build the triads of a key -------------------------------------------------------------------------------------------------------
const KINDS = ['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished'];
if (want('key')) for (const width of [328, 360, 400, 700, 800]) {
  const g = await mount('triads/resources/html/triad_build_the_triads_of_a_key.html', width); const tag = `key${width}`; const hs = {};
  const chord = async (d) => { await g.probe('[].forEach.call(document.querySelectorAll("#staff g.chord"), function (c, i) { c.setAttribute("data-m", i); })'); await g.press(`#staff g.chord[data-m="${d}"] ellipse`); };   // the index marks are the measure's own (re-set before each click: a render redraws the chords)
  const sample = async (label) => { hs[label] = await g.height(); if ((await g.hOverflow()) > 0) verdict[`${tag}_${label}_noSidewaysScroll`] = false; };
  await sample('idle');
  await g.press('#next'); await sleep(200); await sample('asked');
  verdict[`${tag}_sevenTriadsOfThreeHeads`] = (await g.probe('(function(){ var c = document.querySelectorAll("#staff g.chord"); return c.length === 7 && [].every.call(c, function (x) { return x.querySelectorAll("ellipse.head").length === 3; }); })()')) === true;
  await g.page.ev('window.__hz.length = 0'); await chord(4); await sleep(300); await sample('selected');
  const hz = await g.page.ev('window.__hz.length');
  verdict[`${tag}_realClickOnATriadSoundsIt_(${hz} oscillators)`] = hz === 3 * 20;
  const sel = await g.probe('[].map.call(document.querySelectorAll("#staff g.chord"), function (c, i) { return c.classList.contains("sel") ? i : -1; }).filter(function (i) { return i >= 0; }).join(",")');
  await g.press('#answers button[data-kind="minor"]'); await sample('wrong');
  const wrongMarked = /×$/.test(await g.probe('document.querySelector(\'#answers button[data-kind="minor"]\').textContent'));
  for (let d = 0; d < 7; d++) { await chord(d); await g.press(`#answers button[data-kind="${KINDS[d]}"]`); }
  await sample('solved');
  const right = await g.probe('document.querySelectorAll("#staff g.chord.right").length'); const prompt = await g.probe('document.getElementById("prompt").textContent');
  verdict[`${tag}_realClicksSelect_(${sel})_aWrongKindMarked_(${wrongMarked})_andAllSevenNamed_(${right})`] = sel === '4' && wrongMarked && right === 7 && /^All seven triads of .+ major named\.$/.test(prompt);
  numbers[`${tag}_prompt`] = prompt;
  await g.press('#level-hard'); await sample('levelHard');
  const set = new Set(Object.values(hs)); numbers.heights[`key${width}`] = hs;
  verdict[`${tag}_oneHeightInEveryState (${[...set].join(', ')} px)`] = set.size === 1;
  await g.page.ev(`document.getElementById('f').style.height = '${Math.max(...set)}px'`); await sleep(150);
  verdict[`${tag}_noScrollAtItsHeight`] = (await g.probe('document.documentElement.scrollHeight - document.documentElement.clientHeight')) <= 0;
  verdict[`${tag}_noPageError`] = (await g.page.ev('window.__err.length')) === 0;
  numbers[`${tag}_tallest`] = Math.max(...set);
  if (width === 360) { await g.press('#next'); await chord(1); for (const scheme of ['light', 'dark']) { await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150); await g.page.shot(path.join(OUT, `triads-of-a-key-360-${scheme}.png`), { x: 0, y: 0, width: 360, height: Math.max(...set) }); } }
  g.page.close();
}

// ---- 2026-12-03-1092: Build a triad ----------------------------------------------------------------------------------------------------------------------
// The answer is not on the page before Check, so the measure asks the SHIPPED core (the file's own script, run in Node as the tests do) for the spelling of the asked title.
function shippedCore(file) {
  const h = fs.readFileSync(pagePath(path.join(VAULT, file)), 'utf8'); const code = /<script>([\s\S]*?)<\/script>/.exec(h)[1];
  const m = { exports: {} }; new Function('module', 'document', code)(m, undefined); return m.exports;
}
if (want('build')) {
  const BUILD = 'triads/resources/html/triad_build_a_triad.html'; const c = shippedCore(BUILD); const byTitle = new Map();
  for (let i = 0; i < 4000; i++) { const q = c.bkPick(Math.random, null); byTitle.set(c.bkTitle(q), q.answer); }
  numbers.build_titles = byTitle.size;
  for (const width of [328, 360, 400, 700, 800]) {
    const g = await mount(BUILD, width); const tag = `build${width}`; const hs = {};
    const sample = async (label) => { hs[label] = await g.height(); if ((await g.hOverflow()) > 0) verdict[`${tag}_${label}_noSidewaysScroll`] = false; };
    const spell = async (notes) => { for (const n of notes) { await g.press(`#letters button:nth-child(${n.l + 1})`); await g.press(`#accs button:nth-child(${[-2, -1, 0, 1, 2].indexOf(n.a) + 1})`); } };
    await sample('idle');
    await g.press('#next'); await sleep(150); await sample('asked');
    const title = /^Build (.+): a letter/.exec(await g.probe('document.getElementById("prompt").textContent'))[1]; const ans = byTitle.get(title);
    verdict[`${tag}_theAskedTitleIsAKnownTriad_(${title})`] = !!ans;
    const wrong = ans.map((n, i) => (i === 1 ? { l: (n.l + 1) % 7, a: 0 } : n));
    await spell(wrong); await sample('spelled');
    verdict[`${tag}_threeHeadsOnTheStaff`] = (await g.probe('document.querySelectorAll("#staff ellipse.head").length')) === 3;
    await g.page.ev('window.__hz.length = 0'); await g.press('#play'); await sleep(900);
    const hz = await g.page.ev('window.__hz.length'); verdict[`${tag}_realClickOnPlaySoundsTheThreeNotesOneAfterTheOtherThenTogether_(${hz} oscillators)`] = hz === 6 * 20;
    await g.press('#check'); await sample('wrong');
    const marked = await g.probe('[].map.call(document.querySelectorAll("#slots button"), function (b) { return b.className; }).join(",")');
    await g.press('#slots button:nth-child(2)'); await spell([ans[1]]); await g.press('#check'); await sample('solved');
    const yes = await g.probe('document.getElementById("prompt").textContent');
    verdict[`${tag}_aWrongThirdMarked_(${marked})_thenTheRightSpellingSolves`] = marked === ',wrong,' && /^Yes: /.test(yes);
    await g.press('#level-hard'); await sample('levelHard');
    const set = new Set(Object.values(hs)); numbers.heights[`build${width}`] = hs;
    verdict[`${tag}_oneHeightInEveryState (${[...set].join(', ')} px)`] = set.size === 1;
    await g.page.ev(`document.getElementById('f').style.height = '${Math.max(...set)}px'`); await sleep(150);
    verdict[`${tag}_noScrollAtItsHeight`] = (await g.probe('document.documentElement.scrollHeight - document.documentElement.clientHeight')) <= 0;
    verdict[`${tag}_noPageError`] = (await g.page.ev('window.__err.length')) === 0;
    numbers[`${tag}_tallest`] = Math.max(...set);
    if (width === 360) { await g.press('#next'); const t2 = /^Build (.+): a letter/.exec(await g.probe('document.getElementById("prompt").textContent'))[1]; await spell(byTitle.get(t2).slice(0, 2)); for (const scheme of ['light', 'dark']) { await g.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150); await g.page.shot(path.join(OUT, `build-a-triad-360-${scheme}.png`), { x: 0, y: 0, width: 360, height: Math.max(...set) }); } }
    g.page.close();
  }
}
finishMeasure({ tag: 'triad-gadgets', verdict, numbers: numbers, errors: probeErrors });          // 2026-12-19-1208
console.log(JSON.stringify(numbers)); console.log(JSON.stringify(verdict, null, 1));
const ok = Object.values(verdict).length > 0 && Object.values(verdict).every((v) => v === true);
console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`);
process.exit(ok ? 0 : 1);
