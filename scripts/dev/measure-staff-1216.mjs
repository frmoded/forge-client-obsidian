#!/usr/bin/env node
// 2026-12-19-1216 - the staff pages in REAL headless Chrome, in the shipped mount (a sandboxed iframe holding the page as a blob, light and dark, at 360 and 700 px): the frame height (the body's box and the scroll height) and the POSITION of every mark
// on the staff (the five lines, the clef, every ledger line, head and accidental, every key-signature mark: left, top, width, height of each `#staff` child, to 0.01 px), at the first render and after a real click on each of several keys where the page has a wheel.
// It is a RECORDER: run it on two vaults and compare the two numbers.json files (`--against <numbers.json>` adds one verdict per page, width, scheme and state: the staff marks are the same numbers). 1216 uses it for "before = the commit before, named, against after".
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what staff-1216 -- node scripts/dev/measure-staff-1216.mjs [--vault ~/projects/music-theory] [--out <dir>] [--against <numbers.json>] [--widths 360,700] [--pages a,b] [--report]
//   --report: print every number and verdict and exit 0.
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
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/staff-1216')).replace(/^~/, os.homedir());
const AGAINST = arg('--against', null);
const REPORT = process.argv.includes('--report');
const WIDTHS = arg('--widths', '360,700').split(',').map(Number);
const SEED = Number(arg('--seed', '1216'));       // the exercises draw their questions from window.__earRandom (seeded): another seed asks other keys, so other key signatures are on the staff
if (!Number.isFinite(SEED)) { console.error('--seed needs a number'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
/** The 13 pages that carry the score block (tune_shifter has its own drawer and is not in 1216). */
const PAGES = {
  circle_exercise_key_to_signature: 'circle_of_fifths', circle_exercise_signature_counts: 'circle_of_fifths', circle_exercise_signature_to_key: 'circle_of_fifths', circle_of_fifths: 'circle_of_fifths', circle_of_fifths_with_diminished: 'circle_of_fifths',
  triad_build_a_triad: 'triads', triad_build_the_triads_of_a_key: 'triads',
  scale_build_major: 'scales', scale_build_modes_and_minor: 'scales', scale_build_natural_minor: 'scales', scale_build_other_scales: 'scales', scale_ear_build_the_scale: 'scales', scale_player: 'scales',
};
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
/** The frame's height and every child of #staff (tag, class, then left, top, width, height to 0.01 px). */
const STAFF = `(function () {
  var r2 = function (v) { return Math.round(v * 100) / 100; }, s = document.getElementById('staff'), sb = s.getBoundingClientRect();
  var marks = Array.prototype.map.call(s.children, function (n) { var b = n.getBoundingClientRect(); return [n.tagName.toLowerCase(), n.getAttribute('class') || '', r2(b.left), r2(b.top), r2(b.width), r2(b.height)].join(' '); });
  return { body: Math.ceil(document.body.getBoundingClientRect().height), scrollH: document.documentElement.scrollHeight, hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    staffBox: [r2(sb.left), r2(sb.top), r2(sb.width), r2(sb.height)].join(' '), viewBox: s.getAttribute('viewBox'), count: marks.length, ledgers: marks.filter(function (m) { return /^line ledger/.test(m); }).length, heads: marks.filter(function (m) { return /^ellipse/.test(m); }).length,
    signature: marks.filter(function (m) { return /^text acc sig/.test(m); }).length, marks: marks,
    // 2026-12-22-1228: the tab stops and the accessible names too (the staff's own label, every aria-label of the page, every element with a tabindex of 0 or more)
    staffLabel: s.getAttribute('aria-labelledby') ? document.getElementById(s.getAttribute('aria-labelledby')).textContent : s.getAttribute('aria-label'), labels: Array.prototype.map.call(document.querySelectorAll('[aria-label]'), function (n) { return n.tagName.toLowerCase() + ':' + n.getAttribute('aria-label'); }), tabs: Array.prototype.filter.call(document.querySelectorAll('[tabindex]'), function (n) { return +n.getAttribute('tabindex') >= 0; }).map(function (n) { return n.tagName.toLowerCase() + '#' + (n.id || '') + '.' + (n.getAttribute('class') || '') + '[' + (n.getAttribute('data-sector') || '') + ']'; }) };
})()`;
const verdict = {}, numbers = {};
const before = AGAINST ? JSON.parse(fs.readFileSync(AGAINST.replace(/^~/, os.homedir()), 'utf8')).numbers : null;
for (const scheme of ['light', 'dark']) for (const width of WIDTHS) for (const name of NAMES) {
  const tag = `${name}@${width}_${scheme}`; const g = await mount(name, width, scheme);
  const states = { first: await g.probe(STAFF) };
  for (const k of KEYS) {
    const c = await g.probe(`(function () { var e = document.querySelector('.seg.major[data-sector="${k}"]'); if (!e) return null; var b = e.getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`);
    if (!c) continue; await g.page.click(c.x, c.y); await sleep(250); states[`key${k}`] = await g.probe(STAFF);
  }
  for (const id of ['next', 'again']) for (let i = 1; i <= 3; i++) {       // the exercises' own "New key" / "New exercise" button: three more questions, three more staves
    const c = await g.probe(`(function () { var e = document.getElementById(${JSON.stringify(id)}); if (!e) return null; var b = e.getBoundingClientRect(); return b.width > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`);
    if (!c) break; await g.page.click(c.x, c.y); await sleep(250); states[`${id}${i}`] = await g.probe(STAFF);
  }
  for (const [st, v] of Object.entries(states)) {
    numbers[`${tag}_${st}`] = v;
    verdict[`${tag}_${st}_noSidewaysScroll`] = v.hOver <= 0;
    verdict[`${tag}_${st}_theStaffIsDrawn`] = v.count >= 6 && v.marks.some((m) => /^path /.test(m)) && v.marks.filter((m) => /^line staffline/.test(m)).length === 5;   // five lines and the clef, at least
    if (before) { const was = before[`${tag}_${st}`]; verdict[`${tag}_${st}_theStaffMarksAndTheFrameHeightAreTheSameNumbersAsBefore`] = !!was && JSON.stringify([was.body, was.scrollH, was.staffBox, was.viewBox, was.marks, was.staffLabel, was.labels, was.tabs]) === JSON.stringify([v.body, v.scrollH, v.staffBox, v.viewBox, v.marks, v.staffLabel, v.labels, v.tabs]); }
  }
  await g.page.close?.();
}
finishMeasure({ tag: 'staff-1216', verdict, numbers, errors: probeErrors });
const bad = Object.entries(verdict).filter(([, v]) => v !== true);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict }, null, 1));
{ const rows = Object.entries(numbers).map(([k, v]) => `${k} body=${v.body} scroll=${v.scrollH} staff=${v.staffBox} marks=${v.count} (ledgers ${v.ledgers}, heads ${v.heads}, signature ${v.signature})`); console.log(rows.join('\n')); }
console.log(`\n${Object.keys(verdict).length} verdicts, ${bad.length} false${REPORT ? ' (report only)' : ''}${before ? ` (compared with ${AGAINST})` : ''}`);
for (const [k] of bad.slice(0, 40)) console.log('FALSE', k);
process.exit(REPORT || !bad.length ? 0 : 1);
