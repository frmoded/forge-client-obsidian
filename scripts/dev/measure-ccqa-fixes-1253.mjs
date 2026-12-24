#!/usr/bin/env node
// 2026-12-23-1253 - CCQA's findings on the Time board (circle_to_score.html), in real headless Chrome, before and after. Every width is the FRAME's (a 360 px pane of Obsidian gives a frame of about 296, a 700 px pane one of 484). From outside, on what is painted:
// F2 the bar, its chord measure and its drum measure are lit at the same moment during Play (a real click, sampled in one read); F3 all 312 one-beat chords (13 keys, 24 seats): no name and no numeral is cut or reaches its neighbour; the copy box: the first line you see is the Description's, and no control moved; the tallest state with the text open against the note's height line.
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1253 -- node scripts/dev/measure-ccqa-fixes-1253.mjs --before <the page before> --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { undoTo } from '../../src/test-support/page-undo-registry.ts';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve((i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const VAULT = arg('--vault', '~/projects/music-theory'), OUT = arg('--out', '~/.forge-mem-evidence/1253/measure'), BEFORE = arg('--before', '~/.forge-mem-evidence/1253/before/circle_to_score.html'), PAGE = path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html');
fs.mkdirSync(OUT, { recursive: true });
const verdict = {}, numbers = {}, errors = []; countVerdicts(() => verdict);
const say = (name, ok, n) => { numbers[name] = n; verdict[name] = ok; console.log(`${ok ? 'true  ' : 'FALSE '} ${name}: ${JSON.stringify(n)}`); };
const WIDTHS = []; for (let w = 280; w <= 420; w += 4) WIDTHS.push(w); WIDTHS.push(440, 460, 484, 600, 700, 900);
const TALL_AT = [280, 288, 296, 300, 304, 306, 308, 310, 312, 320, 340, 360, 380, 400, 430, 460, 484, 700];
const WATCH = '<script>window.__err = []; window.addEventListener("error", function (e) { window.__err.push(e.message); });</script>';
const load = async (file) => { const t = fs.readFileSync(file, 'utf8'), h = t.replace('  mount($("app"), { ask: true });', '  window.__b = mount($("app"), { ask: true });').replace('<script>', () => WATCH + '<script>'); if (!h.includes('window.__b = mount')) throw new Error('the mount line was not found');
  const page = await openPage({ dir: OUT, width: 900, height: 2200, pageHtml: h }); await sleep(500); await page.ev(`window.__key = function (k) { var s = document.getElementById('cs-key'); s.value = k; s.dispatchEvent(new Event('change', { bubbles: true })); }; 1`); return page; };
const setWidth = async (page, w) => { await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: 2200, deviceScaleFactor: 1, mobile: false }); await sleep(40); };
const board = (k, bars) => `window.__key('${k}'); window.__b.setBars(${JSON.stringify(bars)});`, seat = (n, beats) => ({ seat: { ring: n < 12 ? 'major' : 'minor', sector: n % 12 }, beats });
const copyBy = `(function () { var was = document.execCommand; document.execCommand = function () { return false; }; document.getElementById('cs-copy').click(); document.execCommand = was; })();`;

// 2026-12-24-1258 (deliberate): the page has a row of buttons more (Use a bar, Copy as bar). "No control moved" and "no state is higher" are sentences about 1253's own step: they are asked of the page as 1253 left it (the undo registry); all the rest, the note's room included, of the shipped page.
const AS_1253 = path.join(OUT, 'as-1253-left-it.html'); fs.writeFileSync(AS_1253, undoTo(fs.readFileSync(PAGE, 'utf8'), '1253'));
const pages = { before: await load(BEFORE), left: await load(AS_1253), after: await load(PAGE) }, got = { before: {}, left: {}, after: {} }; let keys = [];
for (const [side, page] of Object.entries(pages)) {
  const g = got[side]; keys = JSON.parse(await page.ev(`JSON.stringify([].map.call(document.getElementById('cs-key').options, function (o) { return o.value; }))`));
  { // ---- F3: the names ----
    const f = g.names = { read: 0, cut: 0, worst: 0, at: '', near: 99, nearAt: '', numCut: 0, smallest: 99, cutAt: {} };
    for (const w of WIDTHS) { await setWidth(page, w); for (const k of keys) for (let i = 0; i < 24; i += 8) {
      const r = JSON.parse(await page.ev(`(function () { ${board(k, [...Array(8)].map((_, j) => seat(i + j, 1)))} return JSON.stringify(['.sym', '.num'].map(function (s) { return [].map.call(document.querySelectorAll(s), function (e) { var a = document.createRange(), b = e.getBoundingClientRect(), t; a.selectNodeContents(e); t = a.getBoundingClientRect(); return { text: e.textContent, box: [b.left, b.right], ink: [t.left, t.right], hidden: getComputedStyle(e).overflowX !== 'visible', size: parseFloat(getComputedStyle(e).fontSize) }; }); })); })()`));
      r.forEach((row, q) => row.forEach((e, j) => { f.read++; const cut = e.hidden ? Math.max(e.ink[1] - e.box[1], e.box[0] - e.ink[0]) : 0; if (cut > 0.5) { if (q) f.numCut++; else { f.cut++; (f.cutAt[w] ??= new Set()).add(e.text); } if (cut > f.worst) { f.worst = +cut.toFixed(1); f.at = `${e.text} in ${k} at ${w}`; } }
        if (!q) f.smallest = Math.min(f.smallest, e.size); const next = row[j + 1]; if (next) { const gap = (next.hidden ? Math.max(next.ink[0], next.box[0]) : next.ink[0]) - (e.hidden ? Math.min(e.ink[1], e.box[1]) : e.ink[1]); if (gap < f.near) { f.near = +gap.toFixed(1); f.nearAt = `${e.text} ${next.text} in ${k} at ${w}`; } } })); } }
    f.cutAt = Object.fromEntries(Object.entries(f.cutAt).map(([w, s]) => [w, [...s].join(' ')]));
  }
  { // ---- the copy box ----
    g.box = {}; g.places = {};
    for (const w of [280, 296, 360, 484, 700]) { await setWidth(page, w); const r = JSON.parse(await page.ev(`(function () { ${board('0', [0, 11, 1, 0].map((n) => seat(n, 4)))} ${copyBy} var t = document.getElementById('cs-note'), b = t.getBoundingClientRect(), at = function (y) { var c = document.caretPositionFromPoint(b.left + 8, y); return c && c.offsetNode === t ? c.offset : -1; }, a = at(b.top + 13), z = at(b.top + 45); return JSON.stringify({ first: t.value.slice(a, a + 40), last: t.value.slice(z, z + 40), all: t.selectionEnd - t.selectionStart === t.value.length, off: a, places: [].map.call(document.querySelectorAll('button, select, input, #cs-wheel, #cs-note'), function (e) { var r = e.getBoundingClientRect(); return [e.id || e.textContent, r.left, r.top, r.width, r.height]; }) }); })()`)); g.places[w] = JSON.stringify(r.places); delete r.places; g.box[w] = r; } }
  { // ---- F2: Play, by a real click ----
    await setWidth(page, 700); await page.ev(board('0', [seat(0, 4), seat(11, 2), seat(1, 1), seat(0, 1)]) + `var t = document.getElementById('cs-tempo'); t.value = '180'; t.dispatchEvent(new Event('input', { bubbles: true })); window.__seen = []; window.__t = setInterval(function () { var on = function (s) { return [].map.call(document.querySelectorAll(s), function (e, i) { return e.classList.contains('now') ? i : -1; }).filter(function (i) { return i >= 0; }).join(); }, d = document.querySelector('.dsc.now .stem'), c = document.querySelector('.sco.now .head'); window.__seen.push([on('.bar'), on('.sco'), on('.dsc'), d ? getComputedStyle(d).stroke : '', c ? getComputedStyle(c).stroke : '']); }, 20); 1`);
    const spot = JSON.parse(await page.ev(`(function () { var r = document.getElementById('cs-play').getBoundingClientRect(); return JSON.stringify([r.left + r.width / 2, r.top + r.height / 2]); })()`)); await page.click(...spot); await sleep(4200);
    const seen = JSON.parse(await page.ev('clearInterval(window.__t); JSON.stringify(window.__seen)')), lit = seen.filter((s) => s[0] !== ''); g.play = { samples: seen.length, lit: lit.length, bars: [...new Set(lit.map((s) => s[0]))], chordSame: lit.filter((s) => s[1] === s[0]).length, drumSame: lit.filter((s) => s[2] === s[0]).length, colours: [...new Set(lit.map((s) => `${s[3]}|${s[4]}`))], after: seen.at(-1).slice(0, 3) }; }
  { // ---- the heights ----
    const rowsOf = (beats) => { const out = []; let sum = 99; beats.forEach((x) => { if (sum + x > 8) { out.push([]); sum = 0; } out.at(-1).push(x); sum += x; }); return out; }, seen = new Map();
    for (let i = 0; i < 3 ** 8; i++) { const beats = [...Array(8)].map((_, j) => [1, 2, 4][Math.floor(i / 3 ** j) % 3]), key = rowsOf(beats).map((r) => r[0]).join(''); if (!seen.has(key)) seen.set(key, beats); }
    g.tall = {}; for (const w of TALL_AT) { await setWidth(page, w); g.tall[w] = 0; for (const k of ['0', '6g']) for (const beats of seen.values()) g.tall[w] = Math.max(g.tall[w], await page.ev(`(function () { ${board(k, beats.map((n, i) => seat([18, 5, 23, 7, 19, 6, 17, 11][i], n)))} ${copyBy} return Math.ceil(document.body.getBoundingClientRect().height); })()`)); }
  }
}
const b = got.before, a = got.after, l = got.left;
say('F3: no name or numeral of the 312 one-beat chords is cut (frames 280 to 900)', a.names.read === WIDTHS.length * 312 * 2 && keys.length === 13 && a.names.cut === 0 && a.names.numCut === 0, { before: b.names, after: a.names });
say('F3: two names never touch (1 px or more between them)', a.names.near >= 1 && a.names.near < 99, { before: b.names.near, after: a.names.near, at: a.names.nearAt });
say('the copy box opens at the Description, the whole text selected', Object.values(a.box).every((r) => r.first.startsWith('# Description') && r.all), { before: b.box, after: a.box });
say('with the text open no control, nor the wheel, stands anywhere else than before', Object.keys(l.places).every((w) => JSON.parse(l.places[w]).length > 20 && l.places[w] === b.places[w]), { widths: Object.keys(l.places), pieces: JSON.parse(l.places[280]).length });
say('F2: during Play the bar, its chord measure and its drum measure are lit together, in one colour, and Play ends dark', a.play.lit > 50 && a.play.bars.join() === '0,1,2,3' && a.play.chordSame === a.play.lit && a.play.drumSame === a.play.lit && a.play.colours.every((c) => c.split('|')[0] === c.split('|')[1] && c.length > 5) && a.play.after.join('') === '', { before: b.play, after: a.play });
const top = Math.max(...Object.values(a.tall)), note = +/circle_to_score\.html\n(\d+)/.exec(fs.readFileSync(path.join(VAULT, 'chord_progressions/drawing a progression on the wheel.md'), 'utf8'))[1];
say('no state is higher than before, and the note has room for the tallest', TALL_AT.every((w) => l.tall[w] > 500 && l.tall[w] <= b.tall[w]) && note >= top, { note, tallestBefore: Math.max(...Object.values(b.tall)), tallestAs1253LeftIt: Math.max(...Object.values(l.tall)), tallestNow: top, before: b.tall, as1253LeftIt: l.tall, now: a.tall });
await setWidth(pages.after, 280); await pages.after.ev(board('6g', [...Array(8)].map((_, j) => seat(16 + j, 1))) + copyBy + '1'); await sleep(100); await pages.after.shot(path.join(OUT, 'names-6g-280.png'));
for (const page of Object.values(pages)) { errors.push(...JSON.parse(await page.ev('JSON.stringify(window.__err)'))); page.close(); }
verdict['no error on the page'] = errors.length === 0; numbers['no error on the page'] = errors.length; finishMeasure({ tag: '1253', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(errors.join('\n')); process.exit(ok ? 0 : 1);
