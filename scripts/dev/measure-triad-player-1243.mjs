#!/usr/bin/env node
// 2026-12-23-1243 - the real-Chrome measure of the triad and chord player's four SHIPPED pages (the 1242 probe, moved from the prototype to them): headless Chrome, REAL DevTools mouse events, 360 and 700 px wide, light and dark. Every verdict names the number it rests on (standing
// answer 3); the music theory below is written here, independently of the pages. Also: each page's tallest state over every choice (the embed height is that number plus 4) and the narrowest frame in which all its controls stand in ONE row (driver 1129z R1).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1243 -- node scripts/dev/measure-triad-player-1243.mjs [--vault <dir>] [--out <dir>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { TRIAD_PLAYER_FILES } from './make-triad-player.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VAULT = arg('--vault', path.resolve(here, '../../assets/vaults/music-theory')), OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1243/measure'));
const PAGES = TRIAD_PLAYER_FILES.map((f) => fs.readFileSync(path.join(VAULT, f), 'utf8'));   // in the order of the four blocks
fs.mkdirSync(OUT, { recursive: true });
const EMBED = [390, 390, 390, 339];   // 2026-12-30-1330: the first three were 276, 280 and 258 until the tabs share one skeleton (1323a); the heights the notes' embeds take: the tallest state at any width from 320 to 900 px, plus 4; 2026-12-24-1263: the seven chords were 340 until the chord lane; 2026-12-24-1286a: 262 to 258 and 355 to 339, as 1286 measured them with the playground's look
const verdict = countVerdicts({}), numbers = {}, errors = [];

// ---- the oracle: names as text, semitones by counting ----
const PCS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, LET = 'CDEFGAB';
const SIGN = { '♯': 1, '♭': -1, '×': 2, '♭♭': -2, '': 0 };
const pcOf = (n) => (((PCS[n[0]] + SIGN[n.slice(1)]) % 12) + 12) % 12;
const STEPS = { major: '2212221', dorian: '2122212', phrygian: '1222122', lydian: '2221221', mixolydian: '2212212', minor: '2122122', locrian: '1221222', harmonic: '2122131', melodic: '2122221' };
const triadPcs = (tonicPc, scale, d) => { const deg = [0]; for (const s of STEPS[scale]) deg.push(deg.at(-1) + +s); return [0, 2, 4].map((k) => (tonicPc + deg[(d + k) % 7]) % 12); };
const KIND = { '4,3': 'major', '3,4': 'minor', '3,3': 'diminished', '4,4': 'augmented' };
const kindOf = (p) => KIND[[(p[1] - p[0] + 12) % 12, (p[2] - p[1] + 12) % 12].join()];
const OPEN = { guitar: [40, 45, 50, 55, 59, 64], mandolin: [55, 62, 69, 76], lute: [43, 48, 53, 57, 62, 67] };
const dotsOf = (inst, pcs) => OPEN[inst].reduce((n, o) => n + Array.from({ length: 16 }, (_, f) => (o + f) % 12).filter((p) => pcs.includes(p)).length, 0);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function run(width, scheme) {
  const tag = `${width}${scheme[0]}`, page = await openPage({ dir: here, width, height: 900, pageHtml: PAGES[0], routes: Object.fromEntries(PAGES.map((h, i) => [`GET /p${i}.html`, (q, a) => { a.writeHead(200, { 'content-type': 'text/html' }); a.end(h); }])) });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  for (const d of ['Runtime', 'Log', 'Network', 'Page']) await page.send(`${d}.enable`);
  // every oscillator the page starts: when (after the first one) and at what pitch
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__osc = []; (function () { var s = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (t) { window.__osc.push([t, this.frequency.value]); return s.call(this, t); }; })();` });
  const origin = await page.ev('location.origin');
  const ev = (js) => page.ev(js), json = async (js) => JSON.parse(await ev(`JSON.stringify(${js})`)), state = () => json('window.__tp.state()');
  const say = (k, n, ok) => { numbers[`${tag}_${k}`] = n; verdict[`${tag}_${k}`] = ok; };
  const press = async (sel) => { const c = await json(`(function () { var b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.75 }; })()`); await page.click(c.x, c.y); await sleep(40); };
  const pick = async (id, v) => { await ev(`(function () { var s = document.getElementById('${id}'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`); await sleep(15); };
  const load = async (i) => { await page.send('Page.navigate', { url: `${origin}/p${i}.html` }); for (let k = 0; k < 60; k++) { await sleep(25); if (await ev(`location.pathname === '/p${i}.html' && !!window.__tp`)) return; } throw new Error(`page ${i} did not load`); };
  const options = (id) => json(`Array.prototype.map.call(document.getElementById('${id}').options, function (o) { return [o.value, o.textContent]; })`);
  const height = () => ev(`Math.ceil(document.querySelector('.wrap').getBoundingClientRect().height)`);
  const osc = async () => { const o = await json('window.__osc'); const t0 = Math.min(...o.map((x) => x[0])); return { count: o.length, times: [...new Set(o.map((x) => Math.round((x[0] - t0) * 100) / 100))], }; };
  const clearOsc = () => ev('window.__osc.length = 0');
  const lit = () => json(`Array.prototype.map.call(document.querySelectorAll('#strip .key.lit'), function (g) { return +g.getAttribute('data-midi'); }).sort(function (a, b) { return a - b; })`);
  const cut = () => ev(`(function () { var bad = 0; ['staff', 'strip', 'neck'].forEach(function (id) { var s = document.getElementById(id); if (!s || s.style.display === 'none') return; var b = s.getBoundingClientRect(); s.querySelectorAll('ellipse, text, .dot circle, .key rect').forEach(function (n) { var r = n.getBoundingClientRect(); if (r.left < b.left - 0.6 || r.right > b.right + 0.6 || r.top < b.top - 0.6 || r.bottom > b.bottom + 0.6) bad++; }); }); return bad; })()`);
  const heights = [];

  // 1. the four blocks open as the notes write them, silent
  const FIRST = [['C', 'E', 'G'], ['D', 'F', 'A'], ['C', 'E♭', 'G'], null];
  for (let i = 0; i < 4; i++) {
    await load(i); const s = await state(); say(`block${i + 1}_opensOn`, s.names ? s.names.join(' ') : 'no chord', eq(s.names, FIRST[i]));
    const over = await ev('document.documentElement.scrollWidth - document.documentElement.clientWidth'); say(`block${i + 1}_sidewaysOverflowPx`, over, over <= 0);
    const h = await height(); heights.push(h); say(`block${i + 1}_heightPx`, h, h > 150 && h < 420);
    const c = await cut(); say(`block${i + 1}_cutMarks`, c, c === 0); await page.shot(path.join(OUT, `block${i + 1}-${tag}.png`));
    const quiet = (await osc()).count; say(`block${i + 1}_soundOnOpening_oscillators`, quiet, quiet === 0);
  }

  // 2. every scale, every tonic, every degree against the oracle: letters root, +2, +4; the pitches; the kind; the stack rises and stays on the strip; the lit keys are the triad
  await load(1); let right = 0, all = 0, cuts = 0; const wrong = [];
  for (const sc of Object.keys(STEPS)) {
    await pick('scale', sc);
    for (const [v, name] of await options('tonic')) {
      await pick('tonic', v);
      for (let d = 0; d < 7; d++) {
        await ev(`(function () { var s = document.getElementById('degree'); s.value = '${d}'; s.dispatchEvent(new Event('change')); })()`); const s = await state(), want = triadPcs(pcOf(name.replace('♯♯', '×')), sc, d); all++;
        const l0 = LET.indexOf(name[0]), letters = [0, 2, 4].map((k) => LET[(l0 + d + k) % 7]).join('');
        const ok = eq(s.names.map(pcOf), want) && s.names.map((n) => n[0]).join('') === letters && s.kind === kindOf(want) && s.midis[0] < s.midis[1] && s.midis[1] < s.midis[2] && s.midis[2] - s.midis[0] <= 8 && s.midis[0] >= 60 && s.midis[2] <= 84 && eq(s.midis.map((m) => m % 12), want) && eq(await lit(), s.midis);
        if (ok) right++; else wrong.push(`${name} ${sc} ${d + 1}`); cuts += await cut();
      }
    }
  }
  say('triadsRight', `${right} of ${all}`, right === all && all >= 9 * 12 * 7); say('cutMarksOverAllTriads', cuts, cuts === 0); if (wrong.length) numbers[`${tag}_wrong`] = wrong.slice(0, 8);
  await pick('scale', 'major'); const names = (await options('tonic')).map((o) => o[1]); say('gFlatAndFSharpMajorBothOffered', names.join(' '), names.includes('G♭') && names.includes('F♯'));

  // 3. the necks: every place of the three notes, and a height that does not move the page's other parts
  await load(0); const staffTop = await ev(`document.getElementById('staff').getBoundingClientRect().top`);
  for (const inst of ['guitar', 'mandolin', 'lute']) {
    await pick('instrument', inst); const n = await ev(`document.querySelectorAll('#neck .dot').length`); say(`${inst}_dots`, n, n === dotsOf(inst, [0, 4, 7]));
    const c = await cut(); say(`${inst}_cutMarks`, c, c === 0); await page.shot(path.join(OUT, `neck-${inst}-${tag}.png`));
  }
  const px = await ev(`Math.round(parseFloat(getComputedStyle(document.querySelector('#neck .dot text')).fontSize) * document.getElementById('neck').getBoundingClientRect().width / 332 * 10) / 10`); say('neckLetterPx', px, px >= 8);
  const moved = (await ev(`document.getElementById('staff').getBoundingClientRect().top`)) - staffTop; say('staffMovesWhenTheInstrumentChangesPx', moved, moved === 0);

  // 4. sound: arpeggio three starts 0.45 s apart, together one start; 20 oscillators a note
  await load(1); await clearOsc(); await pick('degree', '0'); await press('#arp'); let o = await osc(); say('arpeggio_startTimes', o.times.join(' '), eq(o.times, [0, 0.45, 0.9]) && o.count === 60);
  await clearOsc(); await press('#tog'); o = await osc(); say('together_startTimes', o.times.join(' '), eq(o.times, [0]) && o.count === 60);
  const glow = (await state()).sounding; say('together_soundingKeys', glow.join(' '), eq(glow, [60, 64, 67]));
  await pick('degree', '3'); say('aChangeStopsTheSound', (await state()).audio === null ? 'the audio context is closed' : 'still open', (await state()).audio === null);

  // 5. hearing triads: one press flips the kind on the same root and plays it; major to minor moves the middle note only, by one half step, on the same letter; all 12 roots, 4 kinds
  await load(2); await clearOsc(); await press('#kinds [data-kind="major"]'); const maj = await state(); o = await osc(); await press('#kinds [data-kind="minor"]'); const min = await state();
  say('flip_majorToMinor', `${maj.names.join(' ')} to ${min.names.join(' ')}`, maj.midis[0] === min.midis[0] && maj.midis[2] === min.midis[2] && maj.midis[1] - min.midis[1] === 1 && maj.names[1][0] === min.names[1][0]);
  say('flip_playsAtOnce_oscillators', o.count, o.count === 60); let kinds = 0;
  for (const [v, name] of await options('tonic')) { await pick('tonic', v); for (const k of ['major', 'minor', 'diminished', 'augmented']) { await ev(`document.querySelector('#kinds [data-kind="${k}"]').click()`); const s = await state(); if (s.kind === k && s.names[0] === name && kindOf(s.names.map(pcOf)) === k && eq(s.midis.map((m) => m % 12), s.names.map(pcOf)) && (await cut()) === 0) kinds++; } }
  say('chordsRight_12RootsBy4Kinds', kinds, kinds === 48); heights[2] = Math.max(heights[2], await height());

  // 6. the seven chords of a key: numerals, jobs and sound; the chords change with the key, the jobs do not
  await load(3); const chips = () => json(`Array.prototype.map.call(document.querySelectorAll('#chords .chip'), function (c) { return Array.prototype.map.call(c.children, function (x) { return x.textContent; }); })`);
  const c0 = await chips(); say('numerals', c0.map((c) => c[0]).join(' '), eq(c0.map((c) => c[0]), ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'])); say('chordsInC', c0.map((c) => c[1]).join(' '), eq(c0.map((c) => c[1]), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°']));
  await pick('tonic', '2,-1'); const c1 = await chips(); say('chordsInEFlat', c1.map((c) => c[1]).join(' '), eq(c1.map((c) => c[1]), ['E♭', 'Fm', 'Gm', 'A♭', 'B♭', 'Cm', 'D°']));
  say('jobsStayPut', c1.map((c) => c[2] || '-').join(' '), eq(c1.map((c) => c[2]), c0.map((c) => c[2])) && eq(c0.map((c) => c[2]), ['home', 'leaving', '', 'leaving', 'pull', 'home', 'pull']));
  await clearOsc(); await press('#chords [data-degree="4"]'); const v = await state(); o = await osc(); say('pressV_plays', `${v.names.join(' ')}, ${o.count} oscillators`, eq(v.names, ['B♭', 'D', 'F']) && o.count === 60 && eq(await lit(), v.midis));
  const chipOver = await ev(`Array.prototype.filter.call(document.querySelectorAll('#chords .chip span'), function (s) { return s.getBoundingClientRect().width > s.parentNode.getBoundingClientRect().width; }).length`); say('chipWordsWiderThanTheirButton', chipOver, chipOver === 0);
  heights[3] = Math.max(heights[3], await height()); await page.shot(path.join(OUT, `key-eflat-V-${tag}.png`));

  // 7. frame heights, colours, network, errors
  // the tallest state of every page over every choice of its dropdowns, kinds and chords
  const tall = []; for (let i = 0; i < 4; i++) {
    await load(i); tall.push(await ev(`(function () {
      var max = 0, H = function () { max = Math.max(max, document.querySelector('.wrap').getBoundingClientRect().height); }, set = function (id, v) { var s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change')); }, vals = function (id) { var s = document.getElementById(id); return s ? Array.prototype.map.call(s.options, function (o) { return o.value; }) : [null]; };
      vals('scale').forEach(function (sc) { if (sc) set('scale', sc); vals('instrument').forEach(function (n) { if (n) set('instrument', n); vals('tonic').forEach(function (t) { set('tonic', t); H(); if (n && n !== 'piano') return; document.querySelectorAll('#kinds button').forEach(function (b) { b.click(); H(); }); for (var d = 0; d < 7; d++) { var c = document.querySelector('#chords [data-degree="' + d + '"]'); if (c) { c.click(); H(); } } }); }); });
      return Math.ceil(max); })()`)); say(`block${i + 1}_tallestPx`, tall[i], tall[i] >= heights[i] && tall[i] < 420);
    const end = await ev(`Math.ceil(document.documentElement.scrollHeight)`); numbers[`${tag}_block${i + 1}_documentPx`] = end;
  }
  const contrast = await ev(`(function () { function l(c) { return c.match(/\\d+/g).slice(0, 3).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); } var a = l(getComputedStyle(document.body).backgroundColor), b = l(getComputedStyle(document.getElementById('name')).color); return Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100; })()`); say('inkOnPaperContrast', contrast, contrast >= 4.5);
  const net = page.events.filter((e) => e.method === 'Network.requestWillBeSent' && !/^(data|blob):/.test(e.params.request.url)).map((e) => new URL(e.params.request.url).pathname).filter((u) => u !== '/' && u !== '/index.html' && u !== '/favicon.ico' && !/^\/p\d\.html$/.test(u)); say('networkRequests', net.length, net.length === 0);
  const errs = page.events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !/favicon/.test(e.params.entry.url ?? ''))); say('pageErrors', errs.length, errs.length === 0); if (errs.length) numbers[`${tag}_firstError`] = JSON.stringify(errs[0].params).slice(0, 200);
  // the narrowest frame in which every control stands in one row (light, once), found in steps of 1 px from 320 to 900; and at 700 px
  if (width === 700 && scheme === 'light') for (let i = 0; i < 4; i++) {
    await load(i); let from = null; const rows = () => ev(`(function () { var y = {}; document.querySelectorAll('#controls > *').forEach(function (n) { y[Math.round(n.getBoundingClientRect().bottom)] = 1; }); return Object.keys(y).length; })()`), size = (w) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
    let lo = 280, hi = 900; while (lo < hi) { const mid = (lo + hi) >> 1; await size(mid); if (await rows() === 1) hi = mid; else lo = mid + 1; } from = lo; await size(from - 1); const below = from === 280 ? 'not tried' : await rows(); await size(360); const at360 = await rows(); await size(700); const at700 = await rows();
    // every width from 320 to 900 in steps of 10: the tallest state (each instrument; a pressed chord), where it is, and whether anything runs over the side
    let worst = 0, where = 0, side = 0; for (let w = 320; w <= 900; w += 10) {
      await size(w); const [h, over] = await json(`(function () { var m = 0, wrap = document.querySelector('.wrap'), s = document.getElementById('instrument'), c = document.querySelector('#chords [data-degree="6"]'); if (c) c.click(); (s ? ['piano', 'guitar', 'mandolin', 'lute'] : [0]).forEach(function (v) { if (s) { s.value = v; s.dispatchEvent(new Event('change')); } m = Math.max(m, wrap.getBoundingClientRect().height); }); return [m, document.documentElement.scrollWidth - document.documentElement.clientWidth]; })()`);
      if (h > worst) { worst = h; where = w; } side = Math.max(side, over);
    }
    // 2026-12-24-1254: and every width from 280 to 319, where the four kinds of block 3 ran over the side until 1254
    let narrow = 0; for (let w = 280; w < 320; w++) { await size(w); narrow = Math.max(narrow, await ev('document.documentElement.scrollWidth - document.documentElement.clientWidth')); }
    numbers[`block${i + 1}_sidewaysOverflow280to319Px`] = narrow; verdict[`block${i + 1}_sidewaysOverflow280to319Px`] = narrow <= 0;
    numbers[`block${i + 1}_tallestAtWidthPx`] = where; numbers[`block${i + 1}_embedHeightPx`] = Math.ceil(worst) + 4; verdict[`block${i + 1}_embedHeightPx`] = Math.ceil(worst) + 4 <= EMBED[i]; numbers[`block${i + 1}_sidewaysOverflow320to900Px`] = side; verdict[`block${i + 1}_sidewaysOverflow320to900Px`] = side <= 0; await size(700);
    numbers[`block${i + 1}_rowsJustBelow`] = below; numbers[`block${i + 1}_rowsAt360`] = at360; numbers[`block${i + 1}_oneRowFromPx`] = from; verdict[`block${i + 1}_oneRowFromPx`] = from <= 700 && at700 === 1;
  }
  page.close();
}
const banned = PAGES.join('').match(/window\.parent|postMessage|\beval\s*\(|new Function|WebSocket|EventSource|sendBeacon|importScripts|new Worker|https?:\/\/(?!www\.w3\.org)/g) ?? []; numbers.riskyCallsInTheFile = banned.length; verdict.riskyCallsInTheFile = banned.length === 0;
for (const [w, s] of [[360, 'light'], [360, 'dark'], [700, 'light'], [700, 'dark']]) await run(w, s);
const { reds } = finishMeasure({ tag: 'triad-player-1243', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1));
console.log(JSON.stringify(numbers, null, 1)); for (const [k, v] of Object.entries(verdict)) if (v !== true) console.log('RED', k, v);
process.exitCode = reds.length || Object.values(verdict).some((v) => v !== true) ? 1 : 0;
