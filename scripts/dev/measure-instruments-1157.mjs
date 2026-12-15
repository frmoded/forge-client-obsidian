// 2026-12-15-1157 - the ONE instruments widget (music-theory: music_instruments/resources/html/instruments.html: guitar, lute, mandolin, piano) in real headless Chrome, in the SHIPPED mount: a blob: URL inside <iframe sandbox="allow-scripts">
// (no allow-same-origin) at 360 and at 700 px wide, framed by a stand-in HOST that records what the page posts (the state bridge itself is the client's; this measures the page's side of it).
// Measured, for each of the four instruments at each width: the CONTENT HEIGHT (the body's own box, as measure-mini-gadgets.mjs and measure-circle-gadgets.mjs read it) against the ONE declared height H; no horizontal overflow; the page names the
// instrument it shows; nothing reserved under the controls (the frame follows its content, style guide 26: space is reserved only for a line the page shows anyway); real clicks: the switch changes the DRAWN instrument (four different drawings),
// a position held by a click survives switching away and back, the message posted after a click has the right shape (and is far under the host's 4 KB cap); the tuning dropdown is on the page only for the instruments that offer a choice; no page error.
//   node scripts/dev/measure-instruments-1157.mjs [--vault ~/projects/music-theory] [--out <dir>] [--height <H>]        exit 0 = every verdict true
// A heavy run (a real Chrome): start it as `bash scripts/heavy-guard.sh --what "measure instruments 1157" -- node scripts/dev/measure-instruments-1157.mjs`, one at a time. openPage (cdp.mjs) takes the heavy lock and the memory guard itself.
// THE ONE HEIGHT H: the number a note declares for the widget (an html-embed block's hint; the plugin then follows the content). It is the tallest content height over all four instruments at both widths. 1157's arithmetic (design.md) puts it at the
// lute at 360 px (two rows of controls, a sideways scrollbar): 414 as MEASURED in real headless Chrome (1157; the arithmetic said 413 without a scrollbar and 428 with a classic 15 px one: this Chrome draws no classic scrollbar). `--height` sets another number; the verdicts say "every instrument is at or under H" and "the tallest fills H to within 2 px".
// This script must be able to FAIL: the CONTROL verdicts feed the very same checkers a deliberately wrong H and four identical drawings, and are true only when the checker says no.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => verdict);   // the verdict count is printed on every exit, a crash included

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1157/measure')).replace(/^~/, os.homedir());
const H = Number(arg('--height', '414'));
const FILE = 'music_instruments/resources/html/instruments.html';
const WIDTHS = [360, 700];
const INSTS = [['guitar', 'Guitar'], ['lute', 'Lute'], ['mandolin', 'Mandolin'], ['piano', 'Piano']];
const OFFERS_A_CHOICE = { guitar: false, lute: true, mandolin: true, piano: false };
fs.mkdirSync(OUT, { recursive: true });

// ---- the checkers (pure), and the controls that feed them wrong input ----------------------------------------------------------------------------------------------------------------------------
/** Every measured content height is at or under H (half a pixel for rounding). */
const allUnderH = (heights, h) => heights.length > 0 && heights.every((x) => Number.isFinite(x) && x <= h + 0.5);
/** The tallest one fills H: within 2 px (no dead space under the tallest). */
const tallestFillsH = (heights, h) => heights.length > 0 && Math.abs(Math.max(...heights) - h) <= 2;
/** The drawings are all different from each other (a switch that changes nothing would give the same fingerprint four times). */
const allDistinct = (prints) => new Set(prints).size === prints.length && prints.length > 1;
/** What the posted state message must look like: type, key, and a state with an instrument, a tuning system and four held lists of integers, small enough for the host. */
function stateMessageOk(m) {
  if (!m || m.type !== 'widget-state' || m.key !== 'instruments' || !m.state || typeof m.state !== 'object') return false;
  const s = m.state, keys = Object.keys(s).sort().join(',');
  if (keys !== 'held,instrument,tuning') return false;
  if (!['guitar', 'lute', 'mandolin', 'piano'].includes(s.instrument) || !['roe', 'equal', 'pythagorean', 'meantone', 'well'].includes(s.tuning)) return false;
  if (!s.held || Object.keys(s.held).sort().join(',') !== 'guitar,lute,mandolin,piano') return false;
  const pair = (e) => Array.isArray(e) && e.length === 2 && e.every(Number.isInteger);
  for (const n of ['guitar', 'lute', 'mandolin']) if (!Array.isArray(s.held[n]) || !s.held[n].every(pair)) return false;
  if (!Array.isArray(s.held.piano) || !s.held.piano.every((x) => Number.isInteger(x) && x >= 48 && x <= 72)) return false;
  return JSON.stringify(m).length < 4096;
}

// ---- the mount: the shipped one (a blob: URL in a sandbox="allow-scripts" iframe) under a host that records the page's messages --------------------------------------------------------------------
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(width) {
  const served = fs.readFileSync(path.join(VAULT, FILE), 'utf8').replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:900px;border:0;display:block"></iframe>
<script>
  window.__posts = []; window.__err = []; window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; if (d.type && /^widget-state/.test(d.type)) window.__posts.push(JSON.parse(JSON.stringify(d))); });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 10); setTimeout(function () { clearInterval(t); ok('TIMEOUT'); }, 5000); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 960, pageHtml: host });
  await sleep(900);
  const probe = (js) => page.ev(`window.probe(${JSON.stringify(js)})`);
  const centre = async (sel) => { const r = await probe(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`); if (!r || typeof r !== 'object') throw new Error(`no visible ${sel}`); return r; };
  const press = async (sel) => { const c = await centre(sel); await page.click(c.x, c.y); await sleep(220); };   // a REAL mouse click at the element's real box (the iframe sits at 0,0 of the host)
  return {
    page, probe, press, centre,
    height: () => probe('Math.ceil(document.body.getBoundingClientRect().height)'),
    hOverflow: () => probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'),
    vScroll: () => probe('document.documentElement.scrollHeight - document.documentElement.clientHeight'),
    setHeight: (h) => page.ev(`document.getElementById('f').style.height = '${h}px'`),
    posts: () => page.ev('window.__posts.slice()'), errs: () => page.ev('window.__err.slice()'),
    held: () => probe(`JSON.stringify(Array.prototype.map.call(document.querySelectorAll('#svg [aria-pressed="true"]'), function (e) { return e.getAttribute('aria-labelledby'); }))`),
    print: () => probe(`JSON.stringify((function () { var s = document.getElementById('svg'); return { vb: s.getAttribute('viewBox'), pts: s.querySelectorAll('.pt').length, keys: s.querySelectorAll('.key').length, which: document.getElementById('which').textContent }; })())`),
    which: () => probe(`document.getElementById('which').textContent`),
    dropdownShown: () => probe(`(function () { var s = document.getElementById('tuning'), b = s.getBoundingClientRect(); return !s.hidden && b.width > 0 && b.height > 0 && s.options.length > 1; })()`),
    // how far the controls' bottom edge is from the bottom of the body: the controls' own bottom margin (10) plus the body's bottom padding (14) and nothing else
    below: () => probe(`(function () { var c = document.querySelector('.controls').getBoundingClientRect(), b = document.body.getBoundingClientRect(); return b.bottom - c.bottom; })()`),
  };
}

const verdict = {};
const numbers = { H, heights: {} };
const all = [];
for (const width of WIDTHS) {
  const g = await mount(width);
  const w = `w${width}`;
  numbers.heights[w] = {};
  const posts0 = await g.posts();
  verdict[`${w}_pageAsksTheHostOnLoadAndPostsNothingElse`] = posts0.length === 1 && JSON.stringify(posts0[0]) === JSON.stringify({ type: 'widget-state-get', key: 'instruments' });
  const prints = [], heldOnce = {};
  for (const [inst, name] of INSTS) {
    await g.press(`#sw button[data-inst="${inst}"]`);
    const tag = `${w}_${inst}`;
    const h = await g.height(); numbers.heights[w][inst] = h; all.push(h);
    prints.push(await g.print());
    verdict[`${tag}_namesItsInstrument`] = (await g.which()).startsWith(`${name}:`);
    verdict[`${tag}_noHorizontalOverflow`] = (await g.hOverflow()) <= 0;
    verdict[`${tag}_dropdownOnlyWhereOffered`] = (await g.dropdownShown()) === OFFERS_A_CHOICE[inst];
    verdict[`${tag}_noSpaceUnderTheControls`] = Math.abs((await g.below()) - 24) <= 1;       // 10 px margin + 14 px body padding: nothing reserved below
    await g.setHeight(h); const vs = await g.vScroll(); await g.setHeight(900);
    verdict[`${tag}_noVerticalScrollAtItsOwnHeight`] = vs <= 0;
    // a REAL click on a position (or key) holds it, and the page tells the host
    const before = (await g.posts()).length;
    await g.press(inst === 'piano' ? '#svg [data-midi="50"]' : '#svg .pt');          // D3 on the keyboard; else the first position drawn: the open lowest string, left of the nut
    const after = await g.posts();
    heldOnce[inst] = await g.held();
    verdict[`${tag}_clickHoldsAPosition`] = JSON.parse(heldOnce[inst]).length >= (inst === 'piano' ? 3 : 1);
    verdict[`${tag}_clickPostsOneStateMessageOfTheRightShape`] = after.length === before + 1 && stateMessageOk(after[after.length - 1]) && after[after.length - 1].state.instrument === inst;
  }
  verdict[`${w}_switchChangesTheDrawnInstrument`] = allDistinct(prints);
  // switching away and back keeps what was held: guitar -> piano -> lute -> mandolin -> guitar, each instrument's hold intact
  for (const [inst] of INSTS.slice().reverse()) await g.press(`#sw button[data-inst="${inst}"]`);
  await g.press('#sw button[data-inst="guitar"]');
  for (const [inst] of INSTS) {
    await g.press(`#sw button[data-inst="${inst}"]`);
    verdict[`${w}_${inst}_holdSurvivesSwitchingAwayAndBack`] = (await g.held()) === heldOnce[inst];
  }
  const last = (await g.posts()).pop();
  verdict[`${w}_lastPostedStateKeepsEveryInstrumentsHold`] = stateMessageOk(last) && last.state.held.guitar.length >= 1 && last.state.held.lute.length >= 1 && last.state.held.mandolin.length >= 1 && last.state.held.piano.length >= 3;
  verdict[`${w}_noPageError`] = (await g.errs()).length === 0;
  await g.page.shot(path.join(OUT, `instruments-${width}.png`), { x: 0, y: 0, width, height: Math.max(...Object.values(numbers.heights[w])) });
  g.page.close();
}

// ---- the one declared height ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
verdict.oneH_everyInstrumentAtEveryWidthIsAtOrUnderH = allUnderH(all, H);
verdict.oneH_theTallestFillsHToWithin2px = tallestFillsH(all, H);
// ---- the controls: the same checkers, fed wrong input, must say no -------------------------------------------------------------------------------------------------------------------------------------
verdict.control_aTooSmallHIsRejected = !allUnderH(all, H - 20);
verdict.control_aTooBigHIsRejected = !tallestFillsH(all, H + 20);
verdict.control_fourIdenticalDrawingsAreNotFourInstruments = !allDistinct(['a', 'a', 'a', 'a']) && allDistinct(['a', 'b', 'c', 'd']);
verdict.control_aMalformedStateMessageIsRejected = !stateMessageOk({ type: 'widget-state', key: 'instruments', state: { instrument: 'banjo', tuning: 'roe', held: { guitar: [], lute: [], mandolin: [], piano: [] } } })
  && !stateMessageOk({ type: 'widget-state', key: 'instruments', state: { instrument: 'lute', tuning: 'roe', held: { guitar: [[0, 'x']], lute: [], mandolin: [], piano: [] } } })
  && !stateMessageOk({ type: 'widget-state', key: 'other', state: { instrument: 'lute', tuning: 'roe', held: { guitar: [], lute: [], mandolin: [], piano: [] } } })
  && stateMessageOk({ type: 'widget-state', key: 'instruments', state: { instrument: 'lute', tuning: 'roe', held: { guitar: [], lute: [[0, 0]], mandolin: [], piano: [48] } } });

fs.writeFileSync(path.join(OUT, 'instruments-1157.json'), JSON.stringify({ numbers, verdict }, null, 1));
const names = Object.keys(verdict), bad = names.filter((k) => verdict[k] !== true);
for (const k of bad) console.log('FAIL', k);
console.log('content heights (px), declared H =', H);
for (const w of Object.keys(numbers.heights)) console.log(`  ${w}: ${INSTS.map(([i]) => `${i} ${numbers.heights[w][i]}`).join(', ')}`);
console.log(`tallest measured: ${Math.max(...all)}`);
process.exit(bad.length === 0 ? 0 : 1);
