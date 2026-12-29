#!/usr/bin/env node
// 2026-12-24-1263 - THE CHORD LANE in real headless Chrome, on the shipped pages: chords_of_a_key (numerals) and triad_build_the_triads_of_a_key (names and numerals), 11 FRAME widths from 280 to 900, light and dark, 13 keys. Every label starts within 1 px of its chord's heads; none reaches the next chord's
// heads (these pages have no bar lines: this is stricter), leaves the lane or scrolls the page; before a chord is named the lane is empty and keeps its height; the numeral of the chord that sounds is lit; the tallest state of every width fits the height of the note's embed.
//   node scripts/dev/drain-run.mjs --cap-min 20 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1263 -- node scripts/dev/measure-chord-lane-1263.mjs --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { pagePath } from './retired-pages.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const PAGES = { chords: ['chord_progressions/resources/html/chords_of_a_key.html', 'chord_progressions/the three jobs of a chord.md'], quiz: ['triads/resources/html/triad_build_the_triads_of_a_key.html', 'triads/naming triads.md'] };
const FRAMES = [280, 300, 320, 340, 360, 400, 440, 484, 560, 700, 900], verdict = countVerdicts({}), numbers = {}, errors = [];
const html = (k) => fs.readFileSync(pagePath(path.join(VAULT, PAGES[k][0])), 'utf8').replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>');
const embed = Object.fromEntries(Object.entries(PAGES).map(([k, [file, note]]) => { const l = fs.readFileSync(path.join(VAULT, note), 'utf8').split('\n'); return [k, +l[l.indexOf(file) + 1]]; }));
const say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
// each chord's heads (their drawn edge: half the line outside the ellipse; since 1286 a head is an outline, and its own edge counts: 2026-12-25-1298), and each label by row
const READ = `(function () {
  var S = document.getElementById('staff').getBoundingClientRect().width / 460, box = document.getElementById('lane').getBoundingClientRect();
  var H = [].map.call(document.querySelectorAll('#staff .chord'), function (g) { var l = 1e9, r = -1e9; g.querySelectorAll('ellipse').forEach(function (e) { var b = e.getBoundingClientRect(); l = Math.min(l, b.left); r = Math.max(r, b.right); }); g.querySelectorAll('path[clip-path]').forEach(function (e) { var b = e.getBBox(), m = e.getScreenCTM(); l = Math.min(l, m.e + b.x * m.a); r = Math.max(r, m.e + (b.x + b.width) * m.a); }); return [l, r]; });
  var T = []; document.querySelectorAll('#lane > div').forEach(function (d) { [].forEach.call(d.children, function (s, i) { var b = s.getBoundingClientRect(); T.push({ c: i, t: s.textContent, l: b.left, r: b.right, top: b.top, bottom: b.bottom }); }); });
  return { H: H, T: T, box: [box.left, box.top, box.right, box.bottom], side: document.documentElement.scrollWidth - innerWidth, wrap: document.querySelector('.wrap').getBoundingClientRect().height, tall: document.documentElement.scrollHeight, err: window.__err.length }; })()`;
let page;
const json = async (js) => JSON.parse(await page.ev(`JSON.stringify(${js})`)), size = async (width, height) => { await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(25); };
const load = async (k) => { page?.close?.(); page = await openPage({ dir: os.tmpdir(), width: 484, height: embed[k], pageHtml: html(k) }); await sleep(500); };
const KEYS_QUIZ = `(function (i) { window.__earRandom = function () { return (i + 0.5) / 13; }; document.getElementById('next').click(); })`;
const NAME_ALL = `['major','minor','minor','major','major','minor','diminished'].forEach(function (k, d) { document.querySelector('#staff [data-degree="' + (d + 1) + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); document.querySelector('#answers [data-kind="' + k + '"]').click(); })`;
try {
  for (const k of ['chords', 'quiz']) {
    await load(k); const tonics = k === 'chords' ? await json(`[].map.call(document.getElementById('tonic').options, function (o) { return o.value; })`) : [...Array(13).keys()]; numbers[`${k}_embedPx`] = embed[k];
    for (const scheme of ['light', 'dark']) {
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
      const a = { labels: 0, edge: 0, gap: 1e9, out: 0, side: 0, err: 0, over: -1e9, before: 0, laneHeights: new Set(), names: new Set() }, heights = {};
      for (const w of FRAMES) {
        await size(w, embed[k]); const see = (r) => { a.side = Math.max(a.side, r.side); a.err += r.err; a.over = Math.max(a.over, r.tall - embed[k]); a.laneHeights.add(Math.round(r.box[3] - r.box[1])); heights[w] = Math.max(heights[w] ?? 0, Math.ceil(r.wrap)); };
        see(await json(READ));
        for (const t of tonics) {
          if (k === 'chords') await page.ev(`(function () { var s = document.getElementById('tonic'); s.value = ${JSON.stringify(t)}; s.dispatchEvent(new Event('change')); })()`);
          else { await page.ev(`${KEYS_QUIZ}(${t})`); const r = await json(READ); a.before += r.T.length; see(r); await page.ev(NAME_ALL); }
          const r = await json(READ); see(r);
          for (const l of r.T) { a.labels++; const e = l.l - r.H[l.c][0]; if (Math.abs(e) > Math.abs(a.edge)) a.edge = Math.round(e * 100) / 100; if (l.c < 6) a.gap = Math.min(a.gap, Math.round((r.H[l.c + 1][0] - l.r) * 100) / 100); if (l.l < r.box[0] || l.r > r.box[2] || l.top < r.box[1] - 0.5 || l.bottom > r.box[3] + 0.5) a.out++; }
          a.names.add(r.T.map((l) => l.t).join(' '));
        }
      }
      const tag = `${k}_${scheme}`, rows = k === 'chords' ? 1 : 2;
      say(`${tag}_labelsRead`, a.labels, a.labels === FRAMES.length * 13 * 7 * rows); say(`${tag}_labelAgainstItsHeads_worstPx`, a.edge, Math.abs(a.edge) <= 1); say(`${tag}_spaceToTheNextChord_leastPx`, a.gap, a.gap > 0); say(`${tag}_labelsOutsideTheLane`, a.out, a.out === 0);
      say(`${tag}_differentLanes`, a.names.size, a.names.size === (k === 'chords' ? 1 : 13)); say(`${tag}_laneHeightsPx`, [...a.laneHeights], a.laneHeights.size === 1 && a.laneHeights.has(15 * rows)); say(`${tag}_sidewaysScrollPx`, a.side, a.side <= 0);
      say(`${tag}_tallerThanItsEmbedPx`, a.over, a.over <= 0); say(`${tag}_pageErrors`, a.err, a.err === 0); numbers[`${tag}_tallestByFrame`] = heights; if (k === 'quiz') say(`${tag}_labelsBeforeAnAnswer`, a.before, a.before === 0);
      if (k === 'chords') { await page.ev(`document.querySelector('#chords [data-degree="3"]').click()`); const lit = await json(`[].map.call(document.querySelectorAll('#lane .now'), function (s) { return s.textContent; })`); say(`${tag}_litWhileFourSounds`, lit, lit.join() === 'IV'); await sleep(2100); const after = await page.ev(`document.querySelectorAll('#lane .now').length`); say(`${tag}_litAfterwards`, after, after === 0); }
      for (const w of [280, 484]) { await size(w, embed[k]); await page.shot(path.join(OUT, `${tag}_${w}.png`)); }
    }
  }
} catch (e) { errors.push(String(e?.stack ?? e)); }
page?.close?.(); finishMeasure({ tag: 'measure-1263', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
for (const [k, v] of Object.entries(numbers)) console.log(verdict[k] === undefined ? '       ' : verdict[k] ? 'true   ' : 'FALSE  ', k, JSON.stringify(v)); if (errors.length) console.log(errors);
process.exit(Object.values(verdict).every(Boolean) && !errors.length ? 0 : 1);
