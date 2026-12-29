#!/usr/bin/env node
// 2026-12-19-1218 - the 25 pages that spell, in REAL headless Chrome, in the shipped mount (a sandboxed iframe holding the page as a blob, light and dark, at 360 and 700 px), before and after the spelling rule became ONE statement (the spelling block, spelling.js, in the page).
// Per page, width, scheme and STATE (the first render, then the learner's own clicks and selects) it records, as numbers and strings: the frame height (the body's box and the scroll height), the visible text of the page (body innerText), every aria-label, and the position (left, top, width, height to 0.01 px) and text of EVERY mark under an svg (the staff, the wheel, the rings) and of the strip, the letters and the note line.
// And once per page: the page's OWN spelling functions asked in Chrome (src/test-support/spelling-facts-1218.ts asks them in happy-dom): every note name and its words, every scale of every tonic with its title, every circle key, every triad (the table of strings), as a hash per area.
// It is a RECORDER: run it on two vaults and compare the two numbers.json files (`--against <numbers.json>` adds one verdict per state: the same text, the same frame height and the same marks as before). 1218 names its before: vault 5536b068 (0.11.214), never HEAD (its pages are in ~/.forge-mem-evidence/1218/before-vault).
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what spelling-1218 -- node scripts/dev/measure-spelling-1218.mjs [--vault <dir>] [--out <dir>] [--against <numbers.json>] [--widths 360,700] [--pages a,b] [--seed 1218]
//   --report: print every number and verdict and exit 0.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure, trackProbe } from './probe-errors-core.mjs';
import { SPELLING_DUMP } from './spelling-dump-1218.mjs';
import { pagePath } from './retired-pages.mjs';
const probeErrors = [];
countVerdicts(() => verdict);

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/spelling-1218')).replace(/^~/, os.homedir());
const AGAINST = arg('--against', null);
const REPORT = process.argv.includes('--report');
const WIDTHS = arg('--widths', '360,700').split(',').map(Number);
const SEED = Number(arg('--seed', '1218'));
const MATH = process.argv.includes('--seed-math');   // also seed Math.random (the progression pages' Random button uses it: without this its progressions differ run to run, before and after alike)
if (!Number.isFinite(SEED)) { console.error('--seed needs a number'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
/** The 25 pages: found by name under <vault>/*\/resources/html. */
const ALL = ['progression_cadences_on_the_wheel', 'progression_free_on_the_wheel', 'progression_jobs_on_the_wheel', 'progression_on_the_wheel', 'progression_play_and_reorder',
  'circle_exercise_augmented_ring', 'circle_exercise_hear_distance', 'circle_exercise_inner_ring', 'circle_exercise_key_to_signature', 'circle_exercise_neighbours', 'circle_exercise_outer_ring', 'circle_exercise_signature_counts', 'circle_exercise_signature_to_key', 'circle_of_fifths', 'circle_of_fifths_with_diminished',
  'scale_build_major', 'scale_build_modes_and_minor', 'scale_build_natural_minor', 'scale_build_other_scales', 'scale_ear_build_the_scale', 'scale_ear_name_the_scale', 'scale_player', 'triad_build_a_triad', 'triad_build_the_triads_of_a_key', 'triad_ear_name_the_triad'];
const NAMES = (arg('--pages', null)?.split(',')) ?? ALL;
const dirOf = (name) => { for (const d of fs.readdirSync(VAULT)) if (fs.existsSync(path.join(VAULT, d, 'resources/html', name + '.html'))) return d; throw new Error(`${name}: not in ${VAULT}`); };
const HOST = { light: '#DCE6F5', dark: '#2B1F45' };
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
const seededRandom = (seed) => `<script>window.__earRandom = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(${seed}); if (${MATH}) Math.random = window.__earRandom;</script>
`;
async function mount(name, width, scheme) {
  let html = fs.readFileSync(pagePath(path.join(VAULT, dirOf(name), 'resources/html', name + '.html')), 'utf8');
  const m = /<script>([\s\S]*?)<\/script>/.exec(html); const tail = m[1].lastIndexOf('})();'); if (tail < 0) throw new Error(`${name}: the page script does not end with })();`);
  html = html.replace(m[0], '<script>' + m[1].slice(0, tail) + SPELLING_DUMP + m[1].slice(tail) + '</script>');   // the dump runs INSIDE the page's closure (as in happy-dom) and leaves window.__spelling
  const served = html.replace('<script>', INSTRUMENT + seededRandom(SEED) + '<script>');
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
/** One state: the frame height, the visible text, the aria-labels, and every mark (tag, class, left, top, width, height to 0.01 px, text of a text mark). */
const SNAP = `(function () {
  var r2 = function (v) { return Math.round(v * 100) / 100; }, seen = [], marks = [];
  var add = function (n) { if (seen.indexOf(n) >= 0) return; seen.push(n); var b = n.getBoundingClientRect(), t = (n.tagName === 'text' || n.tagName === 'tspan') ? ' "' + n.textContent + '"' : '';
    marks.push([n.tagName.toLowerCase(), (n.getAttribute('class') || '') + (n.id ? '#' + n.id : ''), r2(b.left), r2(b.top), r2(b.width), r2(b.height)].join(' ') + t); };
  Array.prototype.forEach.call(document.querySelectorAll('svg, svg *, #strip *, #letters *, #note, #prompt, #hint, #counter, #verdict, #moves'), add);
  var labels = Array.prototype.map.call(document.querySelectorAll('[aria-label]'), function (n) { return n.tagName.toLowerCase() + ':' + n.getAttribute('aria-label'); });
  return { body: Math.ceil(document.body.getBoundingClientRect().height), scrollH: document.documentElement.scrollHeight, hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth, text: document.body.innerText, labels: labels, marks: marks };
})()`;
const verdict = {}, numbers = {}, spellings = {};
const before = AGAINST ? JSON.parse(fs.readFileSync(AGAINST.replace(/^~/, os.homedir()), 'utf8')) : null;
const centre = (g, sel) => g.probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return null; var b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`);
const press = async (g, sel) => { const c = await centre(g, sel); if (!c) return false; await g.page.click(c.x, c.y); await sleep(160); return true; };
const choose = (g, id, value) => g.probe(`(function () { var s = document.getElementById(${JSON.stringify(id)}); if (!s) return false; s.value = ${JSON.stringify(String(value))}; s.dispatchEvent(new Event('change', { bubbles: true })); s.dispatchEvent(new Event('input', { bubbles: true })); return s.value === ${JSON.stringify(String(value))}; })()`);
const optionsOf = (g, id) => g.probe(`(function () { var s = document.getElementById(${JSON.stringify(id)}); return s ? Array.prototype.map.call(s.options, function (o) { return o.value; }) : []; })()`);
const count = (g, sel) => g.probe(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
/** The learner builds one note on a builder page: slot, letter (0 C .. 6 B), accidental button (0 double flat .. 4 double sharp). */
const spell = async (g, slot, letter, acc) => { await press(g, `#slots button:nth-child(${slot + 1})`); await press(g, `#letters button:nth-child(${letter + 1})`); await press(g, `#accs button:nth-child(${acc + 1})`); };
const EXTRA = process.argv.includes('--extra');   // the second pass: the scale build pages' own controls (the shelf of scales, the levels, the step chips), run on its own so the first pass stays the first pass
const ANSWERS = ['#answers button', '#bank button', '#chips button', '#letters button', '#choose button', '#play'];
for (const scheme of ['light', 'dark']) for (const width of WIDTHS) for (const name of NAMES) {
  const tag = `${name}@${width}_${scheme}`; const g = await mount(name, width, scheme);
  const states = {}; const snap = async (st) => { states[st] = await g.probe(SNAP); };
  await snap('first');
  const sp = await g.probe('JSON.stringify(window.__spelling || null)'); const spObj = sp && sp !== 'null' ? JSON.parse(sp) : {};
  spellings[tag] = Object.fromEntries(Object.entries(spObj).map(([k, v]) => [k, `${v.length}:${sha(JSON.stringify(v))}`]));
  if (width === WIDTHS[0] && scheme === 'light') fs.writeFileSync(path.join(OUT, `spelling_${name}.json`), JSON.stringify(spObj));
  // 1. pages with a wheel: a real click on every sector (both rings)
  const sectors = await count(g, '[data-sector]');
  for (let i = 0; i < Math.min(sectors, 24); i++) {
    const c = await g.probe(`(function () { var e = document.querySelectorAll('[data-sector]')[${i}]; var b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`);
    if (!c) continue; await g.page.click(c.x, c.y); await sleep(160); await snap(`sector${i}`);
  }
  // 2. progression pages: the key select and a progression typed in
  if (await count(g, 'select#key')) for (const v of await optionsOf(g, 'key')) { await choose(g, 'key', v); await sleep(120); await snap(`key_${v}`); }
  if (await count(g, '#prog')) for (const p of ['C Am F G', 'Bb Gm Eb F', 'F#m B E C#7', 'Db Bbm Gb Ab']) { await g.probe(`(function () { var e = document.getElementById('prog'); e.value = ${JSON.stringify(p)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(160); await snap(`prog_${p.replace(/\W/g, '')}`); }
  // 3. scale pages with a tonic and a scale select: every scale at six tonics (the other tonics are in the table of strings)
  if (await count(g, 'select#tonic') && await count(g, 'select#scale')) {
    for (const sc of await optionsOf(g, 'scale')) for (const t of [0, 1, 3, 6, 8, 10]) { await choose(g, 'scale', sc); await choose(g, 'tonic', t); await sleep(80); await snap(`${sc}_${t}`); }
    for (const id of ['form-down', 'form-up']) if (await press(g, '#' + id)) await snap(id);
    await choose(g, 'scale', 'major'); await choose(g, 'tonic', 6); await snap('back-to-major-6');
  }
  if (EXTRA) {
    for (const group of ['#shelf button', '#levels button']) { const n = await count(g, group); for (let i = 1; i <= Math.min(n, 12); i++) { if (!(await press(g, `${group}:nth-of-type(${i})`))) continue; await snap(`${group.replace(/\W/g, '')}${i}`);
      for (let j = 1; j <= 8; j++) { if (!(await press(g, `#chips button:nth-of-type(${j})`))) break; await snap(`${group.replace(/\W/g, '')}${i}_chip${j}`); } } }
    for (const id of ['hint', 'again', 'play', 'reset']) if (await press(g, '#' + id)) await snap(`extra_${id}`);
  } else
  // 4. exercises: a new question, then the answer buttons one after the other (right or wrong, the same before and after: the questions come from the seeded random)
  if (name === 'triad_build_a_triad') {
    await press(g, '#next'); await snap('new');
    for (let slot = 0; slot < 3; slot++) for (let letter = 0; letter < 7; letter++) for (const acc of [0, 1, 2, 3, 4]) { await spell(g, slot, letter, acc); if (letter % 3 === 0 || acc === 4) await snap(`s${slot}_l${letter}_a${acc}`); }
    for (let i = 1; i <= 3; i++) { await press(g, '#check'); await snap(`check${i}`); }
  } else if (name === 'triad_build_the_triads_of_a_key') {
    for (let k = 1; k <= 3; k++) { await press(g, '#next'); await snap(`key${k}`); for (let d = 1; d <= 7; d++) { if (await press(g, `g.chord[data-degree="${d}"] rect.hit`)) { await snap(`key${k}_chord${d}`); for (let a = 1; a <= 7; a++) { if (!(await press(g, `#answers button:nth-child(${a})`))) break; await snap(`key${k}_chord${d}_answer${a}`); } } } }
  } else {
    for (const id of ['next', 'again', 'random']) for (let i = 1; i <= 4; i++) {
      if (!(await press(g, '#' + id))) break; await snap(`${id}${i}`);
      for (const sel of ANSWERS) for (let a = 1; a <= 8; a++) { if (!(await press(g, `${sel}:nth-of-type(${a})`))) break; await snap(`${id}${i}_${sel.replace(/\W/g, '')}${a}`); }
    }
  }
  for (const [st, v] of Object.entries(states)) {
    numbers[`${tag}_${st}`] = { body: v.body, scrollH: v.scrollH, hOver: v.hOver, textSha: sha(v.text), labelsSha: sha(JSON.stringify(v.labels)), marksSha: sha(JSON.stringify(v.marks)), marks: v.marks.length, text: v.text };
    verdict[`${tag}_${st}_noSidewaysScroll`] = v.hOver <= 0;
    if (before) {
      const was = before.numbers[`${tag}_${st}`], now = numbers[`${tag}_${st}`];
      verdict[`${tag}_${st}_theVisibleTextTheFrameHeightAndEveryMarkAreTheSameAsBefore`] = !!was && JSON.stringify([was.body, was.scrollH, was.textSha, was.labelsSha, was.marksSha, was.marks]) === JSON.stringify([now.body, now.scrollH, now.textSha, now.labelsSha, now.marksSha, now.marks]);
    }
  }
  verdict[`${tag}_theSpellingTableWasAskedInChrome`] = Object.keys(spellings[tag]).length > 0;
  if (before) verdict[`${tag}_theSpellingTableIsTheSameAsBefore`] = JSON.stringify(before.spellings[tag] ?? null) === JSON.stringify(spellings[tag]);
  fs.writeFileSync(path.join(OUT, `marks_${tag}.json`), JSON.stringify(Object.fromEntries(Object.entries(states).map(([k, v]) => [k, v.marks]))));
  await g.page.close?.();
  console.error(`${tag}: ${Object.keys(states).length} states`);
}
finishMeasure({ tag: 'spelling-1218', verdict, numbers, errors: probeErrors });
const bad = Object.entries(verdict).filter(([, v]) => v !== true);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, spellings, verdict }, null, 1));
{ const rows = Object.entries(numbers).map(([k, v]) => `${k} body=${v.body} scroll=${v.scrollH} marks=${v.marks} text=${v.textSha}`); if (REPORT) console.log(rows.join('\n')); }
console.log(`\n${Object.keys(verdict).length} verdicts, ${bad.length} false${REPORT ? ' (report only)' : ''}${before ? ` (compared with ${AGAINST})` : ''}`);
for (const [k] of bad.slice(0, 40)) console.log('FALSE', k);
process.exit(REPORT || !bad.length ? 0 : 1);
