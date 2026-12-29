// 2026-12-23-1234 - the grey outer ring on the circle explorer wheel (circle_of_fifths.html); the diminished page (same template) must be identical before and after. Adapted from scripts/dev/measure-outer-ring-1234.mjs (same checks, same words). The BEFORE / AFTER proof in a REAL Chrome (the real accessibility tree through DevTools): BEFORE (a vault commit given by name, never HEAD)
// against AFTER (the vault tree of the step), for the six pages, at 360 and 700 wide, light and dark, in two states (the first render, and after one press on a seat of the middle ring):
//   - the frame height (the body's height) before and after, the box of the wheel before and after (the box grows by its margin, the wheel keeps its size at 700),
//   - the tab stops (every element with a tabindex of 0 or more): the same list, no new one; the browser's own accessible name of every seat of the middle and inner rings: identical; the twelve grey seats are NOT in the accessibility tree,
//   - the grey ring: twelve seats, the pale fill in light (#F1ECF7) and the dark fill (#2D2638) in dark, no text, and a real pointer point on a grey seat reaches no seat (pointer-events none),
//   - the seats of the two rings stand in the same place in the wheel's own coordinates (the point of every seat's box centre through the SVG's screen matrix), and the visible text of every seat and of the page is identical.
// The tallest state of each page (every preset in every key; the Time board's 8 bars) is the job of the three existing measures (measure-progression-wheels-1130, -free-1139, measure-circle-gadgets --only circle_to_score); this one is the proof of the rest.
// A measure names its numbers: `verdicts: N true, M false`; a sentinel proves the check can fail.
//   node scripts/dev/drain-run.mjs --cap-min 40 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-outer-ring-1234.mjs --before <vault dir at the commit before> --after <vault dir of the step> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { pagePath } from './retired-pages.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const home = (p) => p.replace(/^~/, os.homedir());
const BEFORE = home(arg('--before', '')), AFTER = home(arg('--after', '')), OUT = home(arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/outer-ring-1234')));
if (!BEFORE || !AFTER) { console.error('--before <vault dir> and --after <vault dir> are required'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({});
const PAGES = [{ file: 'circle_of_fifths/resources/html/circle_of_fifths.html', wheel: 'wheel' }, { file: 'circle_of_fifths/resources/html/circle_of_fifths_with_diminished.html', wheel: 'wheel', untouched: true }];   // the explorer, and the diminished page that shares its template and must not move
const WIDTHS = [360, 700];

async function read(vault, p, width) {
  const html = fs.readFileSync(pagePath(path.join(vault, p.file)), 'utf8').replace('<script>', '<script>window.__earRandom = function () { return 0.5; }; window.__random = function () { return 0.5; };</script>\n<script>');
  const page = await openPage({ dir: vault, width, height: 1500, pageHtml: html });
  const out = {};
  try {
    await sleep(500);
    for (const scheme of ['light', 'dark']) {
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150);
      for (const state of ['first', 'pressed']) {
        if (state === 'pressed') { await page.ev(`(function () { var g = document.querySelector('#${p.wheel} g.seg.major[data-sector="1"]'); if (g) g.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; })()`); await sleep(300); }
        const dom = await page.ev(`(function () {
          var w = document.getElementById(${JSON.stringify(p.wheel)}), r1 = function (n) { return Math.round(n * 10) / 10; }, ctm = w.getScreenCTM(), inv = ctm.inverse();
          function userPoint(e) { var b = e.getBoundingClientRect(), pt = new DOMPoint(b.left + b.width / 2, b.top + b.height / 2).matrixTransform(inv); return [r1(pt.x), r1(pt.y)]; }
          var seats = [].map.call(w.querySelectorAll('g.seg'), function (g) { return { ring: g.getAttribute('data-ring'), k: g.getAttribute('data-sector'), at: userPoint(g.querySelector('path')), text: [].map.call(g.querySelectorAll('text'), function (t) { return t.textContent; }).join('|'), fill: getComputedStyle(g.querySelector('path')).fill, pe: getComputedStyle(g).pointerEvents }; });
          var grey = seats.filter(function (s) { return s.ring === 'aug'; });
          var greyHit = [].map.call(w.querySelectorAll('g.seg.aug'), function (g) { var b = g.querySelector('path').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = document.elementFromPoint(x, y); return !!hit && !hit.closest('g.seg.aug'); });
          var tabs = [].filter.call(document.querySelectorAll('[tabindex]'), function (e) { return +e.getAttribute('tabindex') >= 0; }).map(function (e) { return (e.id || e.getAttribute('data-ring') + ':' + e.getAttribute('data-sector') || e.tagName); });
          var wb = w.getBoundingClientRect();
          var c = document.body.cloneNode(true); [].forEach.call(c.querySelectorAll('.sr, script, style'), function (e) { e.remove(); });
          return { height: Math.ceil(document.body.getBoundingClientRect().height), scroll: document.documentElement.scrollHeight, hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, box: [r1(wb.width), r1(wb.height)], viewBox: w.getAttribute('viewBox'),
            seats: seats.filter(function (s) { return s.ring !== 'aug'; }), grey: grey, greyHit: greyHit, tabs: tabs, text: c.textContent.replace(/\\s+/g, ' ') };
        })()`);
        const ids = (await page.send('DOM.querySelectorAll', { nodeId: (await page.send('DOM.getDocument', { depth: 1 })).result.root.nodeId, selector: `#${p.wheel} g.seg` })).result.nodeIds;
        const names = [], ignoredGrey = [];
        for (const nodeId of ids) {
          const attrs = (await page.send('DOM.getAttributes', { nodeId })).result.attributes; const cls = attrs[attrs.indexOf('class') + 1] ?? '';
          const ax = (await page.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).result.nodes[0];
          if (/\baug\b/.test(cls)) ignoredGrey.push(!ax || ax.ignored === true); else names.push(ax?.name?.value ?? '');
        }
        out[`${scheme}-${state}`] = { ...dom, names, ignoredGrey };
      }
    }
  } finally { page.close(); }
  return out;
}

const table = []; let sentinelDone = false;
for (const p of PAGES) {
  const short = p.file.replace(/^.*\//, '').replace(/\.html$/, '');
  for (const width of WIDTHS) {
    const tag = `${short}@${width}`;
    const before = await read(BEFORE, p, width), after = await read(AFTER, p, width);
    for (const key of Object.keys(before)) {
      const b = before[key], a = after[key], t = `${tag}_${key}`;
      if (p.untouched) {   // the diminished page: the same template, nothing may move (a sentinel below proves the check can fail)
        verdict[`${t}_noGreySeats`] = a.grey.length === 0 && b.grey.length === 0; verdict[`${t}_sameFrameHeight`] = a.height === b.height; verdict[`${t}_sameBox`] = JSON.stringify(a.box) === JSON.stringify(b.box) && a.viewBox === b.viewBox;
        verdict[`${t}_sameTabStops`] = JSON.stringify(b.tabs) === JSON.stringify(a.tabs); verdict[`${t}_sameAccessibleNames`] = b.names.length > 0 && JSON.stringify(b.names) === JSON.stringify(a.names);
        verdict[`${t}_seatsInTheSamePlace`] = b.seats.length > 0 && JSON.stringify(b.seats.map((s) => [s.ring, s.k, s.at])) === JSON.stringify(a.seats.map((s) => [s.ring, s.k, s.at])); verdict[`${t}_sameVisibleText`] = b.text === a.text; verdict[`${t}_noSidewaysScroll`] = a.hscroll <= 0;
        if (key === 'light-first') table.push({ page: short, width, hBefore: b.height, hAfter: a.height, boxBefore: b.box.join(' x '), boxAfter: a.box.join(' x '), tabsBefore: b.tabs.length, tabsAfter: a.tabs.length, namesBefore: b.names.length, namesAfter: a.names.length });
        continue;
      }
      verdict[`${t}_twelveGreySeats`] = a.grey.length === 12 && b.grey.length === 0;
      verdict[`${t}_greyIsNotInTheAccessibilityTree`] = a.ignoredGrey.length === 12 && a.ignoredGrey.every((x) => x === true);
      verdict[`${t}_greyTakesNoPointer`] = a.greyHit.length === 12 && a.greyHit.every((x) => x === true) && a.grey.every((s) => s.pe === 'none' && s.text === '');
      verdict[`${t}_greyLook`] = a.grey.every((s) => s.fill === (key.startsWith('light') ? 'rgb(241, 236, 247)' : 'rgb(45, 38, 56)'));
      verdict[`${t}_sameTabStops`] = JSON.stringify(b.tabs) === JSON.stringify(a.tabs);
      verdict[`${t}_sameAccessibleNames`] = b.names.length === 24 && JSON.stringify(b.names) === JSON.stringify(a.names);
      verdict[`${t}_seatsInTheSamePlaceOfTheWheel`] = b.seats.length === 24 && JSON.stringify(b.seats.map((s) => [s.ring, s.k, s.at])) === JSON.stringify(a.seats.map((s) => [s.ring, s.k, s.at]));
      verdict[`${t}_sameVisibleText`] = b.text === a.text && JSON.stringify(b.seats.map((s) => s.text)) === JSON.stringify(a.seats.map((s) => s.text));
      verdict[`${t}_noSidewaysScroll`] = a.hscroll <= 0;
      verdict[`${t}_boxGrew`] = a.viewBox === '-24 -24 348 348' && b.viewBox === '0 0 300 300' && a.box[0] >= b.box[0];
      if (key === 'light-first') table.push({ page: short, width, hBefore: b.height, hAfter: a.height, boxBefore: b.box.join(' x '), boxAfter: a.box.join(' x '), tabsBefore: b.tabs.length, tabsAfter: a.tabs.length, namesBefore: b.names.length, namesAfter: a.names.length });
    }
    if (!sentinelDone) { sentinelDone = true; const b = before['light-first'], a = JSON.parse(JSON.stringify(after['light-first'])); a.tabs.push('x'); verdict.sentinel_aNewTabStopIsSeen = JSON.stringify(b.tabs) !== JSON.stringify(a.tabs); }
    console.log(`${tag}: frame ${before['light-first'].height} -> ${after['light-first'].height}, box ${before['light-first'].box.join('x')} -> ${after['light-first'].box.join('x')}, tab stops ${before['light-first'].tabs.length} -> ${after['light-first'].tabs.length}`);
  }
}
const md = ['# 1234: before and after (real Chrome, first render, light)', '', '| page | width | frame height before | after | wheel box before | after | tab stops before | after | seat names before | after |', '|---|---|---|---|---|---|---|---|---|---|',
  ...table.map((r) => `| ${r.page} | ${r.width} | ${r.hBefore} | ${r.hAfter} | ${r.boxBefore} | ${r.boxAfter} | ${r.tabsBefore} | ${r.tabsAfter} | ${r.namesBefore} | ${r.namesAfter} |`)];
fs.writeFileSync(path.join(OUT, 'before-after.md'), md.join('\n') + '\n');
const failed = Object.entries(verdict).filter(([, v]) => v !== true).map(([k]) => k);
if (failed.length) console.log('FALSE verdicts:\n' + failed.join('\n'));
fs.writeFileSync(path.join(OUT, 'verdicts.json'), JSON.stringify(verdict, null, 1));
process.exit(failed.length ? 1 : 0);
