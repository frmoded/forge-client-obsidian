#!/usr/bin/env node
// 2026-12-19-1217 - the two triad pages in REAL headless Chrome, in the shipped mount (a sandboxed iframe holding the page as a blob, light and dark, at 360 and 700 px), before and after the head loops became calls to the score block's heads():
// the frame height, and the position (left, top, width, height to 0.01 px) of EVERY element under `#staff` (lines, clef, ledger lines, heads, accidentals, the chord groups and their hit areas), after REAL clicks:
//   triad_build_a_triad: New triad, then the learner's own clicks: C major (C, E, G naturals), a chord with accidentals (E-flat, G, B-flat; then F-double-sharp, A-flat, C-double-flat to move every slot's accidental), then Check until the attempts are given up (the shown heads);
//   triad_build_the_triads_of_a_key: New key (three keys), a click on the hit area of EACH of the seven chords (the selected chord is the one clicked) and the first answer button after each.
// It is a RECORDER: run it on two vaults and compare the two numbers.json files (`--against <numbers.json>` adds one verdict per state: the same numbers as before). 1217 names its before: vault f2c28f3c (0.11.213), never HEAD.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what triad-heads-1217 -- node scripts/dev/measure-triad-heads-1217.mjs [--vault ~/projects/music-theory] [--out <dir>] [--against <numbers.json>] [--widths 360,700] [--seed n] [--report]
// 2026-12-23-1251 (deliberate): the staff's name is a hidden text the staff points at (an aria-label until then); both are read, so an older vault still compares.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';
import { pagePath } from './retired-pages.mjs';
const probeErrors = [];
countVerdicts(() => verdict);

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/triad-heads-1217')).replace(/^~/, os.homedir());
const AGAINST = arg('--against', null);
const REPORT = process.argv.includes('--report');
const WIDTHS = arg('--widths', '360,700').split(',').map(Number);
const SEED = Number(arg('--seed', '1217'));       // the exercises draw their questions from window.__earRandom (seeded): another seed asks other keys, so other key signatures are on the staff
if (!Number.isFinite(SEED)) { console.error('--seed needs a number'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
/** The two triad pages. */
const PAGES = { triad_build_a_triad: 'triads', triad_build_the_triads_of_a_key: 'triads' };
const NAMES = (arg('--pages', null)?.split(',')) ?? Object.keys(PAGES);
const HOST = { light: '#DCE6F5', dark: '#2B1F45' };
const KEYS = [0, 2, 5, 7, 10];   // sectors clicked on the middle ring (C, D, F, G, B-flat) where the page has a wheel: sharps, flats, none
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
const seededRandom = (seed) => `<script>window.__earRandom = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(${seed});</script>\n`;

async function mount(name, width, scheme) {
  const served = fs.readFileSync(pagePath(path.join(VAULT, PAGES[name], 'resources/html', name + '.html')), 'utf8').replace('<script>', INSTRUMENT + seededRandom(SEED) + '<script>');
  const host = `<!doctype html><html style="color-scheme:${scheme};background:${HOST[scheme]}"><meta charset="utf-8"><body style="margin:0;background:${HOST[scheme]}">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1400px;border:0;display:block"></iframe>
<script>
  window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 20); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 1500, pageHtml: host });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await sleep(900);
  const probe = trackProbe((js) => page.ev(`window.probe(${JSON.stringify(js)})`), probeErrors);
  return { page, probe };
}
/** The frame's height and EVERY element under #staff (tag, class, data-degree / data-slot, then left, top, width, height to 0.01 px); and, per chord group, its class. */
const STAFF = `(function () {
  var r2 = function (v) { return Math.round(v * 100) / 100; }, s = document.getElementById('staff'), sb = s.getBoundingClientRect();
  var marks = Array.prototype.map.call(s.querySelectorAll('*'), function (n) { var b = n.getBoundingClientRect(); return [n.tagName.toLowerCase(), n.getAttribute('class') || '', n.getAttribute('data-slot') || n.getAttribute('data-degree') || '', r2(b.left), r2(b.top), r2(b.width), r2(b.height)].join(' '); });
  var chords = Array.prototype.map.call(s.querySelectorAll('g.chord'), function (g) { var h = g.querySelector('rect.hit').getBoundingClientRect(); return g.getAttribute('data-degree') + ':' + g.getAttribute('class') + ':' + r2(h.left) + ' ' + r2(h.top) + ' ' + r2(h.width) + ' ' + r2(h.height); });
  return { body: Math.ceil(document.body.getBoundingClientRect().height), scrollH: document.documentElement.scrollHeight, hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    staffBox: [r2(sb.left), r2(sb.top), r2(sb.width), r2(sb.height)].join(' '), viewBox: s.getAttribute('viewBox'), aria: s.getAttribute('aria-labelledby') ? document.getElementById(s.getAttribute('aria-labelledby')).textContent : s.getAttribute('aria-label'), count: marks.length,
    ledgers: marks.filter(function (m) { return /^line ledger/.test(m); }).length, heads: marks.filter(function (m) { return /^ellipse head/.test(m); }).length, accs: marks.filter(function (m) { return /^text acc/.test(m); }).length, chords: chords, marks: marks };
})()`;
const verdict = {}, numbers = {};
const before = AGAINST ? JSON.parse(fs.readFileSync(AGAINST.replace(/^~/, os.homedir()), 'utf8')).numbers : null;
const centre = (g, sel) => g.probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return null; var b = e.getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`);
const press = async (g, sel) => { const c = await centre(g, sel); if (!c) return false; await g.page.click(c.x, c.y); await sleep(200); return true; };
/** The learner builds one note: the slot, the letter (0 C .. 6 B), the sharp / flat / natural button (0 double flat, 1 flat, 2 natural, 3 sharp, 4 double sharp). */
const spell = async (g, slot, letter, acc) => { await press(g, `#slots button:nth-child(${slot + 1})`); await press(g, `#letters button:nth-child(${letter + 1})`); await press(g, `#accs button:nth-child(${acc + 1})`); };
for (const scheme of ['light', 'dark']) for (const width of WIDTHS) for (const name of NAMES) {
  const tag = `${name}@${width}_${scheme}`; const g = await mount(name, width, scheme);
  const states = { first: await g.probe(STAFF) };
  const snap = async (st) => { states[st] = await g.probe(STAFF); };
  if (name === 'triad_build_a_triad') {
    await press(g, '#next'); await snap('new');
    await spell(g, 0, 0, 2); await snap('c-root'); await spell(g, 1, 2, 2); await snap('c-third'); await spell(g, 2, 4, 2); await snap('c-major');
    await spell(g, 0, 2, 1); await spell(g, 1, 4, 2); await spell(g, 2, 6, 1); await snap('e-flat-major');
    await spell(g, 0, 3, 4); await snap('f-double-sharp'); await spell(g, 1, 5, 1); await snap('a-flat-third'); await spell(g, 2, 0, 0); await snap('c-double-flat-fifth');
    await spell(g, 0, 0, 3); await spell(g, 1, 6, 0); await spell(g, 2, 3, 3); await snap('low-and-high');
    for (let i = 1; i <= 3; i++) { await press(g, '#check'); await snap(`check${i}`); }
    await press(g, '#next'); await snap('new2'); await spell(g, 0, 6, 1); await spell(g, 1, 1, 3); await spell(g, 2, 3, 3); await snap('second-triad'); await press(g, '#check'); await snap('second-check');
  } else {
    for (let k = 1; k <= 3; k++) {
      await press(g, '#next'); await snap(`key${k}`);
      for (let d = 1; d <= 7; d++) {
        const c = await g.probe(`(function () { var e = document.querySelector('g.chord[data-degree="${d}"] rect.hit'); if (!e) return null; var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
        if (!c) continue; await g.page.click(c.x, c.y); await sleep(200); await snap(`key${k}_chord${d}`);
        const sel = await g.probe(`(function () { var s = document.querySelector('g.chord.sel'); return s ? s.getAttribute('data-degree') : null; })()`);
        verdict[`${tag}_key${k}_chord${d}_clickSelectsThatChord`] = sel === String(d);
      }
      // answers: chord 1 with the first answer button (right or wrong, the same before and after), then chord 2 until the exercise gives up (the "shown" look of all seven)
      for (const d of [1, 2]) {
        const c = await g.probe(`(function () { var e = document.querySelector('g.chord[data-degree="${d}"] rect.hit'); if (!e) return null; var b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
        if (!c) continue; await g.page.click(c.x, c.y); await sleep(200);
        for (let a = 1; a <= 7; a++) { if (!(await press(g, `#answers button:nth-child(${a})`))) break; await snap(`key${k}_chord${d}_answer${a}`); }
      }
    }
  }
  for (const [st, v] of Object.entries(states)) {
    numbers[`${tag}_${st}`] = v;
    verdict[`${tag}_${st}_noSidewaysScroll`] = v.hOver <= 0;
    verdict[`${tag}_${st}_theStaffIsDrawn`] = v.count >= 6 && v.marks.some((m) => /^path /.test(m)) && v.marks.filter((m) => /^line staffline/.test(m)).length === 5;
    if (name === 'triad_build_the_triads_of_a_key' && /^key\d$/.test(st)) verdict[`${tag}_${st}_sevenChordsWithAHitArea`] = v.chords.length === 7 && v.chords.every((c) => Number(c.split(':')[2].split(' ')[2]) > 0 && Number(c.split(':')[2].split(' ')[3]) > 0);
    if (before) { const was = before[`${tag}_${st}`]; verdict[`${tag}_${st}_theMarksTheHitAreasAndTheFrameHeightAreTheSameNumbersAsBefore`] = !!was && JSON.stringify([was.body, was.scrollH, was.staffBox, was.viewBox, was.aria, was.chords, was.marks]) === JSON.stringify([v.body, v.scrollH, v.staffBox, v.viewBox, v.aria, v.chords, v.marks]); }
  }
  await g.page.close?.();
}
finishMeasure({ tag: 'triad-heads-1217', verdict, numbers, errors: probeErrors });
const bad = Object.entries(verdict).filter(([, v]) => v !== true);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict }, null, 1));
{ const rows = Object.entries(numbers).map(([k, v]) => `${k} body=${v.body} scroll=${v.scrollH} staff=${v.staffBox} marks=${v.count} (ledgers ${v.ledgers}, heads ${v.heads}, accidentals ${v.accs}, chords ${v.chords.length})`); console.log(rows.join('\n')); }
console.log(`\n${Object.keys(verdict).length} verdicts, ${bad.length} false${REPORT ? ' (report only)' : ''}${before ? ` (compared with ${AGAINST})` : ''}`);
for (const [k] of bad.slice(0, 40)) console.log('FALSE', k);
process.exit(REPORT || !bad.length ? 0 : 1);
