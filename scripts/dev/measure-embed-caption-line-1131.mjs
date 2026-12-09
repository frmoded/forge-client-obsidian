#!/usr/bin/env node
// 2026-12-09-1131 PART 2 - the optional third line `caption: <text>` of an `html-embed` block, in REAL headless Chrome, in the shipped mount (a sandboxed iframe holding the html from a blob), one gadget (the outer ring),
// at 328, 360, 400, 500, 640 and 800 px, light and dark:
//   - a block of TWO lines: the document the frame holds (documentElement.outerHTML, after the page's own script has run to its first state) is the same string as with the gadget served as it is (P3: innerHTML compare), and the caption line is the one of captions.json;
//   - a block of THREE lines: the caption line on the page is the typed text (a 120-character one too), the title is the gadget's own, the rest of the document is the same, nothing scrolls sideways, and the height the content needs is reported (a long line may wrap: the embed height then needs those pixels).
//   bash scripts/heavy-guard.sh --what embed-caption-measure -- node scripts/dev/measure-embed-caption-line-1131.mjs [--vault ~/projects/music-theory] [--out <dir>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { embedHtmlFor, parseHtmlEmbedSource } from '../../src/html-embed-view-core.ts';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const VAULT = arg('--vault', path.join(os.homedir(), 'projects/music-theory')).replace(/^~/, os.homedir());
const OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1131/embed-caption')).replace(/^~/, os.homedir());
fs.mkdirSync(OUT, { recursive: true });
const FILE = 'circle_of_fifths/resources/html/circle_exercise_outer_ring.html';
const HOST = { light: '#DCE6F5', dark: '#2B1F45' };
const INSTRUMENT = `<script>(function () {
  var seed = 12345; Math.random = function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };   // the gadgets shuffle their tiles at load: the same seed gives the same document, so the compare is about the block's lines and nothing else
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
const html = fs.readFileSync(path.join(VAULT, FILE), 'utf8');
const SHORT = 'Tap an empty slot, then the key that belongs there';
const LONG = 'Each key sits seven half steps above its left neighbour; tap an empty slot, then the key that belongs there, and watch the ring fill clockwise.'.slice(0, 120);
const BLOCKS = {
  asIs: html,
  twoLines: embedHtmlFor(parseHtmlEmbedSource(`${FILE}\n594`), html),
  threeShort: embedHtmlFor(parseHtmlEmbedSource(`${FILE}\n594\ncaption: ${SHORT}`), html),
  threeLong: embedHtmlFor(parseHtmlEmbedSource(`${FILE}\n594\ncaption: ${LONG}`), html),
};
async function mount(served0, width, scheme) {
  const served = served0.replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><html style="color-scheme:${scheme};background:${HOST[scheme]}"><meta charset="utf-8"><body style="margin:0;background:${HOST[scheme]}">
<iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1400px;border:0;display:block"></iframe>
<script>
  window.__ans = {}; var n = 0;
  window.addEventListener('message', function (e) { var d = e.data || {}; if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 20); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${JSON.stringify(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));
</script>`;
  const page = await openPage({ dir: VAULT, width: width + 20, height: 1500, pageHtml: host });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await sleep(900);
  return { page, probe: (js) => page.ev(`window.probe(${JSON.stringify(js)})`) };
}
const GEOM = `(function () { var c = document.querySelector('.fig-cap'), t = c && c.querySelector('.t'), l = c && c.querySelector('.l'); var b = c.getBoundingClientRect();
  return { outer: document.documentElement.outerHTML.replace(/<script>\\(function \\(\\) \\{\\s*window\\.addEventListener\\('message'[\\s\\S]*?<\\/script>/, ''), title: t.textContent, line: l.textContent, capH: Math.round(b.height), lineH: Math.round(l.getBoundingClientRect().height), body: Math.ceil(document.body.getBoundingClientRect().height), hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth, capBottomInBody: b.bottom <= document.body.getBoundingClientRect().bottom + 0.5 }; })()`;
const verdict = {}, numbers = {};
for (const scheme of ['light', 'dark']) for (const width of [328, 360, 400, 500, 640, 800]) {
  const tag = `${width}_${scheme}`, g = {};
  for (const k of Object.keys(BLOCKS)) { const m = await mount(BLOCKS[k], width, scheme); g[k] = await m.probe(GEOM); if (width === 360 && (k === 'threeShort' || k === 'threeLong' || k === 'twoLines')) await m.page.shot(path.join(OUT, `${k}-${scheme}.png`), { x: 0, y: 0, width: width + 20, height: Math.min(1400, g[k].body + 40) }); await m.page.close?.(); }
  const gadgetsCaption = g.asIs.line;
  verdict[`${tag}_twoLinesDocumentIsTheSameAsTheGadgetServedAsItIs`] = g.twoLines.outer === g.asIs.outer;
  verdict[`${tag}_twoLinesCaptionIsCaptionsJson`] = g.twoLines.line === gadgetsCaption && gadgetsCaption.length > 0;
  verdict[`${tag}_threeLinesShowTheTypedLine`] = g.threeShort.line === SHORT && g.threeLong.line === LONG && LONG.length === 120;
  verdict[`${tag}_threeLinesKeepTheTitle`] = g.threeShort.title === g.asIs.title && g.threeLong.title === g.asIs.title && g.asIs.title.length > 0;
  verdict[`${tag}_threeLinesChangeNothingButTheLine`] = g.threeShort.outer.replace(SHORT, gadgetsCaption) === g.asIs.outer && g.threeLong.outer.replace(LONG, gadgetsCaption) === g.asIs.outer;
  verdict[`${tag}_noSidewaysScroll`] = Object.values(g).every((x) => x.hOver <= 0);
  verdict[`${tag}_captionInsideTheDocument`] = Object.values(g).every((x) => x.capBottomInBody);
  numbers[tag] = { gadgetLine: gadgetsCaption, bodyAsIs: g.asIs.body, bodyTwoLines: g.twoLines.body, bodyShort: g.threeShort.body, bodyLong: g.threeLong.body, lineHAsIs: g.asIs.lineH, lineHShort: g.threeShort.lineH, lineHLong: g.threeLong.lineH, extraPxForLong: g.threeLong.body - g.asIs.body };
}
const bad = Object.entries(verdict).filter(([, v]) => v !== true);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict }, null, 2));
for (const [k, v] of Object.entries(numbers)) console.log(k, JSON.stringify(v));
console.log(`\n${Object.keys(verdict).length} verdicts, ${bad.length} false`);
for (const [k] of bad) console.log('FALSE', k);
process.exit(bad.length ? 1 : 0);
