// 2026-12-23-1248 - CCQA's findings of 2026-12-23 on two pages, in real headless Chrome, on the shipped mount's kind of frame. circle_to_score.html: in all 13 keys all 24 seats as one-beat bars at every frame width from 280 to 900 (step 10 up to 480, where the column stops growing, then 600, 700, 900; a 360 px pane of Obsidian leaves the frame about 296): no
// head of a chord crosses a bar line (its own or the one before) and no sign crosses its own; every row of measures has a clef and the key's signature, in its first measure or on the line above it, over EVERY way eight bars of 1, 2 or 4 beats fall into rows that needs one; the tallest board;
// a seventh seat in the ask says so where it can be read. scale_write_the_scale.html: the pair of arrows on one row at every width; the sign buttons wait for a note; the tallest state over all 25 keys with the scales of all 25 keys written in (the longest messages).
// A verdict names its number (standing answer 3). `--before` measures the pages as they were (nothing is judged: the numbers only).
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1248 -- node scripts/dev/measure-ccqa-fixes-1248.mjs --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { pureOf } from '../../src/test-support/interval-ear-core-checks.ts';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve((i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const VAULT = arg('--vault', '~/projects/music-theory'), OUT = arg('--out', '~/.forge-mem-evidence/1248/measure'), BEFORE = process.argv.includes('--before');
fs.mkdirSync(OUT, { recursive: true });
const verdict = {}, numbers = {}, errors = []; countVerdicts(() => verdict);
const say = (name, ok, n) => { numbers[name] = n; if (!BEFORE) verdict[name] = ok; console.log(`${BEFORE ? 'before' : ok ? 'true  ' : 'FALSE '} ${name}: ${JSON.stringify(n)}`); };
const TALL_AT = [280, 288, 296, 300, 304, 306, 308, 310, 312, 320, 340, 360, 380, 400, 430, 460, 480, 700];   // the widths a height is read at: the frame a note gives a page holds the tallest of them
const WIDTHS = []; for (let w = 280; w <= 480; w += 10) WIDTHS.push(w); WIDTHS.push(600, 700, 900);
const KEYS = ['0', '1', '2', '3', '4', '5', '6', '6g', '7', '8', '9', '10', '11'], SIGNS = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, '6g': 6, 7: 5, 8: 4, 9: 3, 10: 2, 11: 1 };
const WATCH = '<script>window.__err = []; window.addEventListener("error", function (e) { window.__err.push(e.message); });</script>';
const load = async (file, patch) => { const t = fs.readFileSync(path.join(VAULT, file), 'utf8'), h = patch(t).replace('<script>', WATCH + '<script>'); const page = await openPage({ dir: OUT, width: 900, height: 1800, pageHtml: h }); await sleep(500); return page; };
const setWidth = async (page, w) => { await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1800, deviceScaleFactor: 1, mobile: false }); await sleep(40); };

{ // ---- the Time board ----
  const page = await load('circle_of_fifths/resources/html/circle_to_score.html', (t) => { const n = t.replace('  mount($("app"), { ask: true });', '  window.__b = mount($("app"), { ask: true });'); if (n === t) throw new Error('the mount line was not found'); return n; });
  await page.ev(`window.__key = function (k) { var s = document.getElementById('cs-key'); s.value = k; s.dispatchEvent(new Event('change', { bubbles: true })); }; 1`);
  const worst = { head: [-99, ''], headLeft: [-99, ''], sign: [-99, ''], signLeft: [-99, ''] }; let chords = 0, crossing = 0;
  for (const w of WIDTHS) {
    await setWidth(page, w);
    const r = JSON.parse(await page.ev(`(function () { var out = [], X = function (e) { return e.getBoundingClientRect(); };
      ${JSON.stringify(KEYS)}.forEach(function (k) { window.__key(k); for (var at = 0; at < 24; at += 8) {
        var bars = []; for (var i = 0; i < 8; i++) bars.push({ seat: { ring: at + i < 12 ? 'major' : 'minor', sector: (at + i) % 12 }, beats: 1 }); window.__b.setBars(bars);
        [].forEach.call(document.querySelectorAll('.sco'), function (s, i) { var b = X(s.querySelector('.barline')), line = b.left + b.width / 2, prev = X(s).left - 6, sym = document.querySelectorAll('.cell .sym, .cell .symbol')[i].textContent, hs = [].map.call(s.querySelectorAll('.chord .head'), X), as = [].map.call(s.querySelectorAll('.chord .acc'), X);
          out.push([k + ' ' + sym, Math.max.apply(null, hs.map(function (h) { return h.right; })) - line, prev - Math.min.apply(null, hs.map(function (h) { return h.left; })), as.length ? Math.max.apply(null, as.map(function (h) { return h.right; })) - line : -99, as.length ? Math.max(prev, 0) - Math.min.apply(null, as.map(function (h) { return h.left; })) : -99]); }); } });
      return JSON.stringify(out); })()`));
    chords = r.length; let c = 0, m = -99, sl = -99;
    for (const [n, a, b, s, l] of r) { if (a > 0 || b > 0) c++; m = Math.max(m, a); sl = Math.max(sl, l); for (const [k, v] of [['head', a], ['headLeft', b], ['sign', s], ['signLeft', l]]) if (v > worst[k][0]) worst[k] = [Math.round(v * 100) / 100, `${n} at ${w}`]; }
    crossing += c; console.log(`  ${w}: heads past the bar line ${m.toFixed(2)} px at worst, ${c} chords cross; signs past the line before ${sl.toFixed(2)}`);
  }
  say('every seat in every key was measured', chords === 312, chords);
  say('no head crosses a bar line, 280 to 900', crossing === 0 && worst.head[0] <= -0.75, { crossing, right: worst.head, left: worst.headLeft });
  say('no sign crosses a bar line either', worst.sign[0] <= 0 && worst.signLeft[0] <= 0, { right: worst.sign, left: worst.signLeft });
  // the rows: every way eight bars fall into rows is known by the rows' first bars; the page's own rule is not asked, the picture is
  const rowsOf = (beats) => { const out = []; let sum = 99; beats.forEach((b) => { if (sum + b > 8) { out.push([]); sum = 0; } out.at(-1).push(b); sum += b; }); return out; };
  const seen = new Map(); for (let i = 0; i < 3 ** 8; i++) { const beats = [...Array(8)].map((_, j) => [1, 2, 4][Math.floor(i / 3 ** j) % 3]), key = rowsOf(beats).map((r) => r[0]).join(''); if (!seen.has(key)) seen.set(key, beats); }
  const sets = [...seen.entries()], tall = {}; let rows = 0, bare = [];
  for (const w of TALL_AT) { await setWidth(page, w); tall[w] = [0, ''];
    for (const k of ['0', '1', '6', '6g']) for (const [heads, beats] of sets) {
      const r = JSON.parse(await page.ev(`(function () { window.__key('${k}'); window.__b.setBars(${JSON.stringify(beats)}.map(function (n) { return { seat: { ring: 'minor', sector: 11 }, beats: n }; }));
        var rows = [].map.call(document.querySelectorAll('.scrow'), function (r) { var up = r.previousElementSibling, lead = r.querySelector('.lead') || (up && up.className === 'kline' ? up.querySelector('.lead') : null); return lead && lead.querySelector('path') ? lead.querySelectorAll('.sig').length : -1; });
        return JSON.stringify([rows, Math.ceil(document.body.getBoundingClientRect().height), document.documentElement.scrollWidth - document.documentElement.clientWidth]); })()`));
      rows += r[0].length; r[0].forEach((n, i) => { if (n !== SIGNS[k]) bare.push(`${k} row ${i + 1} of ${beats.join('')} at ${w}: ${n}`); }); if (r[2] > 0) bare.push(`sideways ${r[2]} at ${w}`); if (r[1] > tall[w][0]) tall[w] = [r[1], `${k} ${beats.join('')}`];
    } }
  say('every row has its clef and the whole signature', rows > 0 && bare.length === 0, { rows, bare: bare.length, first: bare.slice(0, 3) });
  // a seventh seat, by real clicks, and the tallest state of all: the longest question open under the tallest strip of six
  await setWidth(page, 360); await page.ev(`window.__key('2'); 1`);
  const click = async (sel) => { const r = JSON.parse(await page.ev(`(function () { var b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return JSON.stringify([b.left + b.width / 2, b.top + b.height / 2]); })()`)); await page.click(r[0], r[1]); await sleep(40); };
  await click('#cs-ask'); for (const k of [2, 3, 4, 5, 6, 7]) await click(`#cs-wheel g.seg.major[data-sector="${k}"]`);
  const h6 = await page.ev('Math.ceil(document.body.getBoundingClientRect().height)'); await click('#cs-wheel g.seg.major[data-sector="8"]');
  const full = JSON.parse(await page.ev(`(function () { var p = document.getElementById('cs-result'), b = p.getBoundingClientRect(); return JSON.stringify([p.textContent, b.width > 100 && b.height > 10, document.querySelectorAll('button.bar').length, Math.ceil(document.body.getBoundingClientRect().height)]); })()`));
  await page.shot(path.join(OUT, 'ask-full-360.png'));
  say('a seventh seat says the strip is full where it can be read, and nothing moves', /strip is full/.test(full[0]) && full[1] && full[2] === 6 && full[3] === h6, { text: full[0], bars: full[2], before: h6, after: full[3] });
  await click('#cs-ask');
  const askTall = {}; const sixes = new Map(); for (let i = 0; i < 3 ** 6; i++) { const beats = [...Array(6)].map((_, j) => [1, 2, 4][Math.floor(i / 3 ** j) % 3]), key = rowsOf(beats).map((r) => r[0]).join(''); if (!sixes.has(key)) sixes.set(key, beats); }
  for (const w of TALL_AT) { await setWidth(page, w); askTall[w] = 0;
    for (const beats of sixes.values()) askTall[w] = Math.max(askTall[w], await page.ev(`(function () { window.__key('6g'); if (document.getElementById('cs-ask').getAttribute('aria-pressed') !== 'true') document.getElementById('cs-ask').click(); document.getElementById('cs-clear').click();
      ${JSON.stringify(beats)}.forEach(function (n) { document.querySelector('.len[data-n="' + n + '"]').click(); var s = document.querySelector('#cs-wheel g.seg.minor[data-sector="11"]'); s.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); document.getElementById('cs-check').click();
      return document.querySelectorAll('button.bar').length === 6 ? Math.ceil(document.body.getBoundingClientRect().height) : 0; })()`)); await page.ev(`document.getElementById('cs-ask').click(); 1`); }
  // 2026-12-23-1250 (deliberate): it was ===: the tallest state is now the board with the text of Copy as note open, measured exactly by measure-drum-line-1250.mjs
  if (!BEFORE) { const h = +/circle_to_score\.html\n(\d+)/.exec(fs.readFileSync(path.join(VAULT, 'chord_progressions/drawing a progression on the wheel.md'), 'utf8'))[1], top = Math.max(...Object.values(tall).map((t) => t[0]), ...Object.values(askTall)); say('the note holds the board\'s tallest state + 4', h >= top + 4, { note: h, tallest: top }); }
  say('the tallest board, and the tallest question (px)', tall[360][0] > 0 && askTall[360] > 0, { board: tall, ask: askTall });
  await page.ev(`window.__key('6g'); window.__b.setBars([1,4,4,4,1,4,4,4].map(function (n) { return { seat: { ring: 'minor', sector: 11 }, beats: n }; })); 1`); await setWidth(page, 296); await page.shot(path.join(OUT, 'rows-6g-296.png'));
  await page.ev(`window.__key('7'); window.__b.setBars([11,8,9,10,11,0,7,1].map(function (k) { return { seat: { ring: 'major', sector: k }, beats: 1 }; }).map(function (b, i) { return i % 2 ? { seat: { ring: 'minor', sector: (7 + i) % 12 }, beats: 1 } : b; })); 1`); await page.shot(path.join(OUT, 'one-beat-7-296.png'));
  errors.push(...JSON.parse(await page.ev('JSON.stringify(window.__err)'))); page.close();
}
{ // ---- write the scale ----
  const page = await load('scales/resources/html/scale_write_the_scale.html', (t) => t);
  const split = [], early = [];
  for (const w of WIDTHS) { await setWidth(page, w);
    const r = JSON.parse(await page.ev(`(function () { var X = function (i) { return document.getElementById(i).getBoundingClientRect(); }; return JSON.stringify([Math.abs(X('up').top - X('down').top), [].filter.call(document.querySelectorAll('#signs [data-acc]'), function (b) { return !b.disabled; }).length, document.documentElement.scrollWidth - document.documentElement.clientWidth]); })()`));
    if (r[0] > 1) split.push(w); if (r[1] || r[2] > 0) early.push(w); }
  say('the two arrows stand on one row at every width', split.length === 0, split); say('the sign buttons wait for a note (none enabled on the empty page)', early.length === 0, early.length);
  // the tallest state: every key asked, every key's scale written in (the page's own keys do the writing: the piano and the sign buttons), Check, Show answer
  const tall = {}; let answers = 0, claims = 0;
  for (const w of TALL_AT) { await setWidth(page, w);
    const r = JSON.parse(await page.ev(`(function () { var $ = function (i) { return document.getElementById(i); }, sel = $('key'), ids = [].map.call(sel.querySelectorAll('option'), function (o) { return o.value; }), best = [0, '', ''], n = 0, claims = 0;
      var STEPS = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] }, keys = [].slice.call(document.querySelectorAll('#strip [role="button"]')), midi = keys.map(function (k) { return k; });
      var byMidi = {}; keys.forEach(function (k) { byMidi[document.getElementById(k.getAttribute('aria-labelledby')).id.replace('key-name-', '')] = k; });
      ids.forEach(function (id) { ['major', 'minor'].forEach(function (kind) { for (var t = 60; t < 72; t++) { sel.value = id; sel.dispatchEvent(new Event('change', { bubbles: true }));
        STEPS[kind].forEach(function (s) { byMidi[t + s].dispatchEvent(new MouseEvent('click', { bubbles: true })); }); $('check').click(); $('show').click(); n++;
        var h = Math.ceil(document.body.getBoundingClientRect().height); if (h > best[0]) best = [h, sel.selectedOptions[0].textContent, $('msg').textContent];
        var name = sel.selectedOptions[0].textContent, pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[name[0]] + (name[1] === '♯' ? 1 : name[1] === '♭' ? -1 : 0); if (/sounds like/.test($('msg').textContent) && (pc + 12) % 12 !== t % 12) claims++; } }); });
      return JSON.stringify([best, n, claims]); })()`));
    tall[w] = r[0]; answers += r[1]; claims += r[2]; }
  say('never "it sounds like the scale" from another start (every key, 24 scales written in, every width of TALL_AT)', answers === 600 * TALL_AT.length && claims === 0, { answers, claims });
  // answers no scale explains: the longest words wsCheck says over 400,000 random answers (a seeded choice), put in the message box in their own key
  const g = pureOf(/<script>([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(VAULT, 'scales/resources/html/scale_write_the_scale.html'), 'utf8'))[1]), ks = [...g.wsKeys()]; let seed = 1248; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; }; const longest = [];
  for (let i = 0; i < 400000; i++) { const k = rnd(25), text = g.wsCheck(ks[k], [...Array(7)].map(() => ({ pos: rnd(15) - 3, a: rnd(5) - 2 }))).text; if (longest.length < 8 || text.length > longest[7][1].length) { longest.push([k, text]); longest.sort((x, y) => y[1].length - x[1].length); longest.length = Math.min(8, longest.length); } }
  const wild = {}; for (const w of TALL_AT) { await setWidth(page, w); wild[w] = await page.ev(`(function () { var s = document.getElementById('key'), m = document.getElementById('msg'), h = 0; ${JSON.stringify(longest)}.forEach(function (t) { s.selectedIndex = t[0]; s.dispatchEvent(new Event('change', { bubbles: true })); m.className = 'bad'; m.textContent = t[1]; h = Math.max(h, Math.ceil(document.body.getBoundingClientRect().height)); }); return h; })()`); }
  say('the tallest state (px)', tall[360][0] > 0, { scales: Object.fromEntries(Object.entries(tall).map(([w, t]) => [w, t[0]])), wild, longest: longest[0][1] });
  if (!BEFORE) { const h = +/scale_write_the_scale\.html\n(\d+)/.exec(fs.readFileSync(path.join(VAULT, 'scales/writing a scale on the staff.md'), 'utf8'))[1], top = Math.max(...Object.values(tall).map((t) => t[0]), ...Object.values(wild)); say('the note gives the page its tallest state + 4', h >= top + 4 && h >= 500, { note: h, tallest: top }); }
  await setWidth(page, 296); await page.ev(`(function () { var s = document.getElementById('key'); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); [60, 62, 64, 65, 67, 69, 71].forEach(function (m) { document.querySelector('[aria-labelledby="key-name-' + m + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); }); document.getElementById('check').click(); return 1; })()`);
  numbers.words = await page.ev(`document.getElementById('msg').textContent`); console.log(numbers.words); await page.shot(path.join(OUT, 'write-c-for-e-flat-296.png'));
  errors.push(...JSON.parse(await page.ev('JSON.stringify(window.__err)'))); page.close();
}
if (!BEFORE) { verdict['no error on either page'] = errors.length === 0; numbers['no error on either page'] = errors.length; finishMeasure({ tag: '1248', verdict, numbers, errors }); }
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(errors.join('\n')); process.exit(BEFORE || ok ? 0 : 1);
