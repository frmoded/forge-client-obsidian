#!/usr/bin/env node
// 2026-12-23-1251 - the proof of score widget step 5 on the REAL pages (the design's probe, forge-moda-bootstrap projects/score-widget-step-5-probe.mjs, compared the shipped pages with patched copies). Two vaults: before (0.11.241) and after. Each of the 19 pages with the score block is
// mounted in real headless Chrome from both, walked the same seeded way at three FRAME widths (280, 360, 700), and after every step the names and roles of the staff and of what you can press on it (Chrome's own accessibility tree) and the place of every element are compared. Every verdict names its number.
//   node scripts/dev/drain-run.mjs --cap-min 20 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1251 -- node scripts/dev/measure-staff-names-1251.mjs --before <vault> --after <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { widgetFrameHtml } from '../../src/widget-iframe-core.ts';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const BEFORE = arg('--before'), AFTER = arg('--after'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const pagesOf = (vault) => fs.readdirSync(vault, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(vault, d.name, 'resources/html'))).flatMap((d) => fs.readdirSync(path.join(vault, d.name, 'resources/html')).filter((f) => f.endsWith('.html')).map((f) => path.join(vault, d.name, 'resources/html', f)))
  .map((f) => [path.basename(f, '.html'), fs.readFileSync(f, 'utf8')]).filter(([, t]) => t.includes('// ==== scale view BEGIN')).sort((a, b) => a[0].localeCompare(b[0]));
// 2026-12-24-1268, 1269 (deliberate): score_show.html has nothing to press, so it is not walked here; its name is asked for in measure-score-show-1268.mjs.
const OLD = new Map(pagesOf(BEFORE)), PAGES = pagesOf(AFTER).filter(([n]) => OLD.has(n) && n !== 'score_show'), bytes = (t) => Buffer.byteLength(t), sizes = PAGES.map(([n, t]) => ({ page: n, before: bytes(OLD.get(n)), after: bytes(t), delta: bytes(t) - bytes(OLD.get(n)) }));
for (const s of sizes) console.log(`${s.page} ${s.before} ${s.after} +${s.delta}`);
console.log(`${sizes.length} pages, +${sizes.reduce((a, s) => a + s.delta, 0)} bytes in all`);

const ALSO = process.argv.indexOf('--also') > 0 ? process.argv[process.argv.indexOf('--also') + 1].split(',').map((w) => [+w, 8]) : [];          // 1269: --also 484,900: more frames, 8 presses each (6 verdicts a page)
const verdict = countVerdicts({}), numbers = {}, errors = [];
const SEED = '<script>(function () { var a = 12345; Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.__errs = []; window.addEventListener("error", function (e) { window.__errs.push(e.message); }); })();</script>';
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const SEL = '#staff, #staff [role="button"]';
// 2026-12-25-1298: the link "Hear it on the wheel" is new on two pages and left out; what it moves still counts
// 2026-12-29-1321: the lane's box in a bar and the span inside each of its rows are new on the Time board and left out; the rows themselves count (what stands in them: measure-drum-line-1250.mjs)
// where everything stands: every element with a box, the hidden texts left out (they are what the proposal adds)
const BOXES = `Array.prototype.filter.call(document.body.querySelectorAll('*'), function (e) { return !e.closest('.sr') && !e.matches('.cell > .lane, .cell > .lane span') && e.id !== 'onwheel' && e.tagName !== 'SCRIPT' && e.tagName !== 'STYLE'; }).map(function (e) { var b = e.getBoundingClientRect(); return e.tagName + (e.id ? '#' + e.id : '') + ' ' + [b.x, b.y, b.width, b.height].map(function (v) { return Math.round(v * 10) / 10; }).join(',') + (e.querySelector(':scope > #onwheel') ? '~' : ''); })`;
const CANDS = `(function () { window.__c = Array.prototype.filter.call(document.querySelectorAll('button, #staff [role="button"], #strip [role="button"], #wheel [role="button"], #cs-wheel [role="button"], select'), function (e) { return !e.disabled && !/play|stop|hear/i.test(e.id + ' ' + e.textContent.slice(0, 12)) && e.getBoundingClientRect().width > 0; }); return window.__c.length; })()`;
async function walk(name, html, width, steps) {
  const page = await openPage({ dir: os.tmpdir(), width, height: 1200, pageHtml: widgetFrameHtml(html, false, true).replace('<script>', SEED + '<script>') }), rand = rng(777 + name.length), snaps = [];
  await sleep(700);
  const snap = async () => {
    const root = (await page.send('DOM.getDocument', { depth: 0 })).result.root.nodeId, ids = (await page.send('DOM.querySelectorAll', { nodeId: root, selector: SEL })).result.nodeIds, back = [];
    for (const nodeId of ids) back.push((await page.send('DOM.describeNode', { nodeId })).result.node.backendNodeId);
    const tree = new Map((await page.send('Accessibility.getFullAXTree')).result.nodes.map((n) => [n.backendDOMNodeId, n]));
    snaps.push({ names: back.map((b) => { const n = tree.get(b); return n && !n.ignored ? [n.role?.value, n.name?.value ?? ''] : null; }), boxes: await page.ev(BOXES), labels: await page.ev(`Array.prototype.filter.call(document.querySelectorAll(${JSON.stringify(SEL)}), function (e) { return e.hasAttribute('aria-label') || e.hasAttribute('title'); }).length`) });
  };
  await snap();
  for (let i = 0; i < steps; i++) {
    const n = await page.ev(CANDS); if (!n) break; const k = Math.floor(rand() * n), r = rand();
    await page.ev(`(function () { var e = window.__c[${k}]; if (e.tagName === 'SELECT') { e.selectedIndex = Math.floor(${r} * e.options.length); e.dispatchEvent(new Event('change', { bubbles: true })); } else e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); })()`);
    await sleep(60); await snap();
  }
  const errs = await page.ev('window.__errs'); await page.close?.(); return { snaps, errs };
}
const diffs = (a, b, key) => { let n = Math.abs(a.length - b.length); for (let i = 0; i < Math.min(a.length, b.length); i++) if (JSON.stringify(a[i][key]) !== JSON.stringify(b[i][key])) n++; return n; };
try {
  const only = process.argv.indexOf('--only') > 0 ? process.argv[process.argv.indexOf('--only') + 1] : null;
  for (const [name, html] of PAGES.filter(([n]) => !only || n === only)) for (const [width, steps] of [[280, 8], [360, 30], [700, 8], ...ALSO]) {
    const tag = `${name}_${width}`, before = await walk(name, OLD.get(name), width, steps), after = await walk(name, html, width, steps);
    // 1298: the element that holds the link is as much wider as the link (marked ~): its width is left out, its place and height still count
    const place = (t) => t.replace(/~$/, '').replace(/,[^,]+(,[^,]+)$/, '$1');
    after.snaps.forEach((s, i) => { const was = before.snaps[i]?.boxes ?? []; s.boxes = s.boxes.map((b, j) => b.endsWith('~') && was[j] && place(was[j]) === place(b) ? was[j] : b); });
    const read = after.snaps.flatMap((s) => s.names).filter(Boolean), say = (k, n, ok) => { numbers[`${tag}_${k}`] = n; verdict[`${tag}_${k}`] = ok; };
    say('stepsRead', after.snaps.length, after.snaps.length === steps + 1 && before.snaps.length === steps + 1);
    if (name !== 'circle_to_score') say('namesRead', read.length, read.length >= after.snaps.length && read.every((r) => r[1].length > 0));          // the Time board hides the block's own staff
    say('stepsWithAnotherName', diffs(before.snaps, after.snaps, 'names'), diffs(before.snaps, after.snaps, 'names') === 0);
    say('stepsWithABoxMoved', diffs(before.snaps, after.snaps, 'boxes'), diffs(before.snaps, after.snaps, 'boxes') === 0);
    say('ariaLabelsLeft', Math.max(...after.snaps.map((s) => s.labels)), after.snaps.every((s) => s.labels === 0));
    say('pageErrors', after.errs.length, after.errs.length === 0);
    if (width === 360) numbers[`${tag}_sample`] = { labelsBefore: Math.max(...before.snaps.map((s) => s.labels)), distinct: [...new Set(read.map((r) => r[1]))].length, last: after.snaps.at(-1).names[0] ?? 'the block\'s staff is hidden on this page' };
    if (diffs(before.snaps, after.snaps, 'names')) { const i = before.snaps.findIndex((s, j) => JSON.stringify(s.names) !== JSON.stringify(after.snaps[j]?.names)); numbers[`${tag}_firstRenamed`] = { step: i, before: before.snaps[i].names.map(String), after: after.snaps[i].names.map(String) }; }
    if (diffs(before.snaps, after.snaps, 'boxes')) { const i = before.snaps.findIndex((s, j) => JSON.stringify(s.boxes) !== JSON.stringify(after.snaps[j]?.boxes)), a = before.snaps[i].boxes, b = after.snaps[i].boxes; numbers[`${tag}_firstMoved`] = { step: i, count: [a.length, b.length], at: a.map((x, j) => [x, b[j]]).filter(([x, y]) => x !== y).slice(0, 4) }; }
  }
  numbers.all = { states: 0, names: 0 }; for (const [k, v] of Object.entries(numbers)) { const m = /_(\d+)_(stepsRead|namesRead)$/.exec(k); if (m) { const w = numbers.all[m[1]] ??= { states: 0, names: 0 }, f = m[2] === 'stepsRead' ? 'states' : 'names'; w[f] += v; numbers.all[f] += v; } } console.log('read', JSON.stringify(numbers.all));
  // the control: one word changed in the patched page must be seen
  const [cn, ch] = PAGES.find(([n]) => n === 'scale_player'), a = await walk(cn, ch, 360, 3), b = await walk(cn, ch.replaceAll('"Treble staff: "', '"Staff: "'), 360, 3), n = diffs(a.snaps, b.snaps, 'names');
  numbers.control_aRewordedNameIsSeen = n; verdict.control_aRewordedNameIsSeen = n > 0;
} catch (e) { errors.push(String(e?.stack ?? e)); }
finishMeasure({ tag: 'measure-1251', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ sizes, numbers, verdict, errors }, null, 1));
const bad = Object.keys(verdict).filter((k) => !verdict[k]); console.log('FALSE', bad.map((k) => `${k}=${JSON.stringify(numbers[k])}`)); if (errors.length) console.log(errors);
process.exit(bad.length || errors.length ? 1 : 0);
