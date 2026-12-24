#!/usr/bin/env node
// 2026-12-24-1258 - "Use a bar", "Copy as bar", swing and levels on the Time board (circle_to_score.html), in real headless Chrome, before and after. Every width is the FRAME's (a 360 px pane of Obsidian gives a frame of about 296, a 700 px pane one of 484). From outside, on what is painted:
// the backbeat's board is drawn as before; no control is cut and nothing scrolls sideways with either box open; the hits of a bar of sixteenths with accents do not run into each other, stay left of their bar line and inside the line's own box; a real copy and a real paste carry a bar round;
// the tallest state (the note's text, the bar's box, the ask with the box) against the note's height line; and the sound, rendered offline by Chrome: a bar of the loudest levels does not clip, a quiet bar is quieter than a plain one.
//   node scripts/dev/drain-run.mjs --cap-min 20 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1258 -- node scripts/dev/measure-shared-bar-1258.mjs --before <the page before> --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { goodBars } from '../../src/test-support/bars-1258.ts';
import { formatRhythmJson } from '../../src/rhythm-edit-core.ts';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve((i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const VAULT = arg('--vault', '~/projects/music-theory'), OUT = arg('--out', '~/.forge-mem-evidence/1258/measure'), BEFORE = arg('--before', '~/.forge-mem-evidence/1258/before/circle_to_score.html'), PAGE = path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html');
fs.mkdirSync(OUT, { recursive: true });
const verdict = {}, numbers = {}, errors = []; countVerdicts(() => verdict);
const say = (name, ok, n) => { numbers[name] = n; verdict[name] = ok; console.log(`${ok ? 'true  ' : 'FALSE '} ${name}: ${JSON.stringify(n)}`); };
const WIDTHS = []; for (let w = 280; w <= 420; w += 4) WIDTHS.push(w); WIDTHS.push(421, 430, 440, 460, 484, 520, 560, 600, 700, 900);
const TALL_AT = [280, 288, 296, 300, 304, 312, 320, 332, 340, 350, 360, 380, 400, 420, 430, 460, 484, 520, 600, 700, 900];
const row = (s) => [...s].map((c) => (c === 'x' ? true : c === 'A' ? 120 : false)), bar = (channels, more = {}) => ({ time_signature: '4/4', steps: 16, group_size: 4, swing_pct: 0, tempo_bpm: 100, channels, ...more });
const DENSE = bar({ kick: row('Axx.xx.xA.x.xxxx'), snare: row('....A.......xAxx'), hihat: row('xxxxxxxxAxxxxxxx') }, { swing_pct: 40 }), WORDY = { ...bar(Object.fromEntries(['kick', 'snare', 'hihat', 'bell', 'claves', 'conga_high', 'conga_low'].map((c) => [c, Array(12).fill(120)]))), time_signature: '3/4', steps: 12 };
const WATCH = '<script>window.__err = []; window.addEventListener("error", function (e) { window.__err.push(e.message); });</script>', MOUNT = '  mount($("app"), { ask: true });';
const load = async (file, prelude = '') => { const h = fs.readFileSync(file, 'utf8').replace(MOUNT, '  window.__b = mount($("app"), { ask: true });').replace('<script>', () => WATCH + prelude + '<script>'); if (!h.includes('window.__b = mount')) throw new Error('the mount line was not found');
  const page = await openPage({ dir: OUT, width: 900, height: 2600, pageHtml: h }); await sleep(500); await page.ev(`window.__key = function (k) { var s = document.getElementById('cs-key'); s.value = k; s.dispatchEvent(new Event('change', { bubbles: true })); }; window.__use = function (t) { if (document.getElementById('cs-barbox').hidden) document.getElementById('cs-bar').click(); document.getElementById('cs-bar-in').value = t; document.getElementById('cs-bar-use').click(); return document.getElementById('cs-bar-say').textContent; }; 1`); return page; };
const setWidth = async (page, w) => { await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: 2600, deviceScaleFactor: 1, mobile: false }); await sleep(40); };
const seat = (n, beats) => ({ seat: { ring: n < 12 ? 'major' : 'minor', sector: n % 12 }, beats }), board = (k, bars) => `window.__key('${k}'); window.__b.setBars(${JSON.stringify(bars)});`, put = (b) => `window.__use(${JSON.stringify(formatRhythmJson(b))})`;
const spot = async (page, id) => JSON.parse(await page.ev(`(function () { var r = document.getElementById('${id}').getBoundingClientRect(); return JSON.stringify([r.left + r.width / 2, r.top + r.height / 2]); })()`)), press = async (page, id) => { await page.click(...await spot(page, id)); await sleep(60); };
const MIX = [4, 2, 1, 1, 2, 2, 4].map((n, i) => seat([18, 5, 23, 7, 19, 6, 17][i], n));
const before = await load(BEFORE), after = await load(PAGE);

{ // ---- the backbeat's board, before and after ----
  const at = {}; const look = `(function () { return JSON.stringify([document.getElementById('cs-strip').innerHTML, [].map.call(document.querySelectorAll('#cs-strip *'), function (e) { var r = e.getBoundingClientRect(), o = document.getElementById('cs-strip').getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height].map(function (x) { return x.toFixed(1); }).join(); })]); })()`;
  for (const w of [280, 296, 360, 430, 484, 700, 900]) for (const k of ['0', '6g']) { const got = []; for (const page of [before, after]) { await setWidth(page, w); await page.ev(board(k, MIX)); got.push(await page.ev(look)); } at[`${w} ${k}`] = [got[0] === got[1], JSON.parse(got[0])[1].length]; }
  say('the backbeat\'s board is drawn as before, piece by piece', Object.values(at).every(([same, n]) => same && n > 100), at);
}
{ // ---- the boxes and the controls at every frame ----
  const bad = [], rows = {}; let read = 0;
  for (const w of WIDTHS) { await setWidth(after, w); await after.ev(board('6g', MIX)); for (const state of ['bar', 'copy']) {
    await after.ev(state === 'bar' ? put(WORDY) : `document.getElementById('cs-barcopy').click()`);
    const r = JSON.parse(await after.ev(`(function () { var out = [], W = document.documentElement.clientWidth; [].forEach.call(document.querySelectorAll('button, textarea, select, input, label, p, output'), function (e) { var b = e.getBoundingClientRect(); if (!b.width || e.closest('.sr') || e.classList.contains('sr')) return; if (b.right > W + 0.5 || b.left < -0.5 || (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1)) out.push(e.id || e.textContent.slice(0, 20)); }); return JSON.stringify({ over: document.documentElement.scrollWidth - W, out: out, n: document.querySelectorAll('button').length, wheel: Math.round(document.getElementById('cs-wheel').getBoundingClientRect().top) }); })()`));
    read++; if (r.over > 0 || r.out.length || r.n < 20) bad.push([w, state, r]); rows[w] = r.wheel; } }
  say('with either box open nothing scrolls sideways and no control or sentence leaves the frame (280 to 900)', bad.length === 0 && read === WIDTHS.length * 2, { frames: read, bad: bad.slice(0, 5), wheelTopWithTheCopyOpen: { 280: rows[280], 360: rows[360], 484: rows[484], 700: rows[700] } });
}
{ // ---- the drum line of a bar of sixteenths with accents ----
  const g = { near: 99, nearAt: '', touch: {}, hits: 0, out: [], line: 99, lineAt: '' };
  for (const w of WIDTHS) { await setWidth(after, w); for (const k of ['0', '6g']) for (const beats of [[4, 4, 4], [1, 1, 1, 1, 2, 2], [2, 4, 1, 1]]) {
    const r = JSON.parse(await after.ev(`(function () { ${board(k, beats.map((n, i) => seat([18, 5, 23, 7, 19, 6][i], n)))} ${put(DENSE)}; return JSON.stringify([].map.call(document.querySelectorAll('.dsc svg.drumline'), function (m) { var b = m.getBoundingClientRect(); return { box: [b.left, b.top, b.right, b.bottom], hits: [].map.call(m.querySelectorAll('.hit'), function (h) { var q = h.querySelector('.head, .xh').getBoundingClientRect(), a = h.querySelector('.accent'), t = [].map.call(h.querySelectorAll('.head, .xh, .stem, .accent'), function (e) { return e.getBoundingClientRect(); }); return { v: h.getAttribute('class'), l: q.left, r: q.right, top: Math.min.apply(null, t.map(function (x) { return x.top; })), low: Math.max.apply(null, t.map(function (x) { return x.bottom; })) }; }) }; })); })()`));
    r.forEach((m, i) => { for (const v of ['hit kick', 'hit snare', 'hit hihat']) { const l = m.hits.filter((h) => h.v === v); l.forEach((h, j) => { g.hits++; if (h.top < m.box[1] - 1 || h.low > m.box[3] + 1) g.out.push([w, k, v, +(m.box[1] - h.top).toFixed(1), +(h.low - m.box[3]).toFixed(1)]); const end = m.box[2] - h.r; if (end < g.line) { g.line = +end.toFixed(1); g.lineAt = `${v} at ${w}, key ${k}, bar ${i + 1}`; }
      if (l[j + 1]) { const gap = l[j + 1].l - h.r; if (gap < g.near) { g.near = +gap.toFixed(2); g.nearAt = `${v} at ${w}, key ${k}, bar ${i + 1} of ${beats.join(' ')}`; } if (gap < 0) g.touch[w] = Math.min(g.touch[w] ?? 0, +gap.toFixed(2)); } }); } }); } }
  say('sixteenths with accents: no two hits of an instrument run into each other', g.hits > 5000 && g.near >= 0, { hits: g.hits, nearest: g.near, at: g.nearAt, touching: g.touch });
  say('every hit stands left of its bar line, and inside the line\'s own height with its accent', g.line >= 0 && g.out.length === 0, { nearestToTheBarLine: g.line, at: g.lineAt, out: g.out.slice(0, 5) });
  for (const w of [280, 360, 484, 700]) { await setWidth(after, w); await after.ev(board('6g', MIX) + put(DENSE)); await sleep(100); await after.shot(path.join(OUT, `dense-${w}.png`)); }
}
{ // ---- a bar round, by a real copy and a real paste ----
  await setWidth(after, 484); const bars = goodBars(5, 31), got = []; await after.ev(board('0', [seat(0, 4), seat(11, 4)]));
  for (const b of bars) { const text = formatRhythmJson(b); await after.ev(put(b)); await press(after, 'cs-barcopy'); const said = await after.ev(`document.getElementById('cs-copied').textContent`); await press(after, 'cs-bar'); await after.ev(`document.getElementById('cs-bar-in').value = ''; document.getElementById('cs-bar-in').focus(); 1`);
    await after.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'v', code: 'KeyV', modifiers: 4, commands: ['paste'] }); await after.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'v', code: 'KeyV', modifiers: 4 }); await sleep(60);
    const pasted = await after.ev(`document.getElementById('cs-bar-in').value`); await press(after, 'cs-bar-use'); got.push([pasted === text, /^Copied\./.test(said), /^The drums play your bar\./.test(await after.ev(`document.getElementById('cs-bar-say').textContent`))]); }
  await press(after, 'cs-bar-reset'); say('five bars go round by a real copy and a real paste, byte for byte', got.flat().length === 15 && got.flat().every(Boolean), got);
}
{ // ---- the heights ----
  const rowsOf = (beats) => { const out = []; let sum = 99; beats.forEach((x) => { if (sum + x > 8) { out.push([]); sum = 0; } out.at(-1).push(x); sum += x; }); return out; }, seen = new Map();
  for (let i = 0; i < 3 ** 8; i++) { const beats = [...Array(8)].map((_, j) => [1, 2, 4][Math.floor(i / 3 ** j) % 3]), key = rowsOf(beats).map((r) => r[0]).join(''); if (!seen.has(key)) seen.set(key, beats); }
  const H = 'Math.ceil(document.body.getBoundingClientRect().height)', tall = {}, was = {}, where = {}, bars = (beats) => beats.map((n, i) => seat([18, 5, 23, 7, 19, 6, 17, 11][i], n)), up = (w, h, s) => { if (h > (tall[w] ?? 0)) { tall[w] = h; where[w] = s; } };
  const noCopy = `(function () { document.execCommand = function () { return false; }; return 1; })()`; for (const page of [before, after]) await page.ev(noCopy);
  for (const w of TALL_AT) { await setWidth(before, w); await setWidth(after, w); was[w] = 0; for (const k of ['0', '6g']) for (const beats of seen.values()) {
    was[w] = Math.max(was[w], await before.ev(`(function () { ${board(k, bars(beats))} document.getElementById('cs-copy').click(); return ${H}; })()`));
    const h = JSON.parse(await after.ev(`(function () { ${board(k, bars(beats))} ${put(WORDY)}; var a = ${H}; document.getElementById('cs-copy').click(); var b = ${H}; document.getElementById('cs-barcopy').click(); return JSON.stringify([a, b, ${H}]); })()`)); h.forEach((x, i) => up(w, x, ['the bar box', 'the note', 'the bar\'s text'][i])); }
    for (const k of ['0', '6g']) { const h = JSON.parse(await after.ev(`(function () { window.__key('${k}'); var ask = document.getElementById('cs-ask'), out = []; if (ask.getAttribute('aria-pressed') === 'false') ask.click(); document.getElementById('cs-show').click(); ${put(WORDY)}; out.push(${H}); document.getElementById('cs-barcopy').click(); out.push(${H}); ask.click(); return JSON.stringify(out); })()`)); h.forEach((x) => up(w, x, 'the ask with a box')); } }
  const top = Math.max(...Object.values(tall)), note = +/circle_to_score\.html\n(\d+)/.exec(fs.readFileSync(path.join(VAULT, 'chord_progressions/drawing a progression on the wheel.md'), 'utf8'))[1];
  say('the note has room for the tallest state', note >= top && top > 1000 && note - top < 60, { note, tallestBefore: Math.max(...Object.values(was)), tallest: top, state: where[Object.keys(tall).find((w) => tall[w] === top)], before: was, after: tall });
}
for (const page of [before, after]) { errors.push(...JSON.parse(await page.ev('JSON.stringify(window.__err)'))); page.close(); }
{ // ---- the sound ----
  const SR = 44100, PRE = `<script>window.__ctxs = []; window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, ${SR * 10}, ${SR}); window.__ctxs.push(this); } get currentTime() { return 0.0123; } resume() { return Promise.resolve(); } close() { return Promise.resolve(); } };</script>`, got = {};
  const all = (v) => bar(Object.fromEntries(['kick', 'snare', 'hihat'].map((c) => [c, Array(16).fill(v)])));
  for (const [name, file, b] of [['backbeat before', BEFORE, null], ['backbeat', PAGE, null], ['plain on every step', PAGE, all(true)], ['127 on every step', PAGE, all(127)], ['30 on every step', PAGE, all(30)]]) { const page = await load(file, PRE);
    if (b) await page.ev(put(b)); await page.ev(board('0', [seat(0, 4), seat(11, 4), seat(1, 4)]) + `document.getElementById('cs-play').click(); 1`); await sleep(200);
    got[name] = await page.ev(`(async function () { var c = window.__ctxs[window.__ctxs.length - 1], buf = await c.startRendering(), pk = 0, ss = 0, n = Math.floor(${SR} * 7.2), d = buf.getChannelData(0); for (var i = 0; i < n; i++) { pk = Math.max(pk, Math.abs(d[i])); ss += d[i] * d[i]; } return { peak: +pk.toFixed(4), rms: +Math.sqrt(ss / n).toFixed(5) }; })()`); errors.push(...JSON.parse(await page.ev('JSON.stringify(window.__err)'))); page.close(); }
  say('the sound: the backbeat as before; the loudest bar does not clip; 127 is louder than a plain hit and 30 is quieter', JSON.stringify(got.backbeat) === JSON.stringify(got['backbeat before']) && got['127 on every step'].peak < 1 && got['127 on every step'].rms > got['plain on every step'].rms && got['30 on every step'].rms < got['plain on every step'].rms, got);
}
verdict['no error on the page'] = errors.length === 0; numbers['no error on the page'] = errors.length; finishMeasure({ tag: '1258', verdict, numbers, errors });
