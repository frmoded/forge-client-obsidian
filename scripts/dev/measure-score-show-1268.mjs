#!/usr/bin/env node
// 2026-12-24-1268 - THE LOCKED SCORE (score_show.html) in real headless Chrome. (1) The page at 11 FRAME widths from 280 to 900, light and dark: nothing outside the frame, a real mouse on every head and beside it changes nothing, no focus stop, the name is there for a screen reader (Chrome's own tree),
// Play only with `&play`; the staff's pixels are the Scales player's own (its svg boxes compared at the same width). (2) The hash through the plugin's own frame code: a sandboxed blob frame reads its settings, and still does after a change of theme; control: without a hash the page says what is missing.
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1268 -- node scripts/dev/measure-score-show-1268.mjs --vault <vault> --harness <harness.js> --out <dir>
//   (the harness: OUT=<dir>/harness.js EDITION=music ENTRY=entry-embed-hash-1268.ts node scripts/dev/browser/build.mjs)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), HARNESS = arg('--harness'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const DIR = path.join(VAULT, 'scales/resources/html'), read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8').replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>');
const FRAMES = [280, 300, 320, 340, 360, 400, 440, 484, 560, 700, 900], verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const SHOWN = { scale: '#locked&key=C&scale=major', flats: '#locked&key=Gb&scale=harmonic_minor', nine: '#locked&key=B&scale=diminished_wh', chord: '#locked&chord=F%23dim', play: '#locked&key=C&scale=major&play', chordPlay: '#locked&chord=Am&play' };
let page; const json = async (js) => JSON.parse(await page.ev(`JSON.stringify(${js})`));
const size = async (width, height = 200) => { await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(25); };
const go = async (hash) => { await page.ev(`location.hash = ${JSON.stringify(hash)}`); await page.send('Page.reload'); await sleep(350); };
const BOX = `(function () { var r = function (b) { return [b.left, b.top, b.right, b.bottom]; }; return { side: document.documentElement.scrollWidth - innerWidth, tall: document.documentElement.scrollHeight, wrap: Math.ceil(document.getElementById('wrap').getBoundingClientRect().height), staff: r(document.getElementById('staff').getBoundingClientRect()), heads: [].map.call(document.querySelectorAll('#staff .head'), function (h) { return r(h.getBoundingClientRect()); }), marks: [].map.call(document.querySelectorAll('#staff .head, #staff .acc, #staff .ledger'), function (h) { return r(h.getBoundingClientRect()); }), text: document.body.innerHTML.length, html: document.getElementById('wrap').innerHTML, play: !!document.getElementById('play'), err: (window.__err || []).length }; })()`;
const mouse = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); };
try {
  page = await openPage({ dir: os.tmpdir(), width: 484, height: 200, pageHtml: read('score_show.html') }); await sleep(300);
  const heights = {};
  for (const scheme of ['light', 'dark']) {
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); const a = { side: 0, out: 0, marks: 0, err: 0, changed: 0, presses: 0, stops: 0 };
    for (const [k, hash] of Object.entries(SHOWN)) {
      await go(hash);
      for (const w of FRAMES) { await size(w); const r = await json(BOX); a.side = Math.max(a.side, r.side); a.err += r.err; for (const m of r.marks) { a.marks++; if (m[0] < 0 || m[2] > w || m[1] < 0 || m[3] > r.wrap) a.out++; } (heights[k] ??= {})[w] = r.wrap; }
      if (/play/i.test(k)) continue; await size(360); const r = await json(BOX);
      for (const h of r.heads) for (const dx of [0, 14]) { await mouse((h[0] + h[2]) / 2 + dx, (h[1] + h[3]) / 2); a.presses++; const n = await json(BOX); if (n.html !== r.html) a.changed++; }
      for (let i = 0; i < 4; i++) { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); if (await page.ev('document.activeElement !== document.body && document.activeElement !== document.documentElement')) a.stops++; }
    }
    say(`${scheme}_marksOutsideTheFrame`, `${a.out} of ${a.marks}`, a.out === 0 && a.marks > 500); say(`${scheme}_sidewaysScrollPx`, a.side, a.side <= 0); say(`${scheme}_pageErrors`, a.err, a.err === 0); say(`${scheme}_pressesThatChangedThePicture`, `${a.changed} of ${a.presses}`, a.changed === 0 && a.presses > 50); say(`${scheme}_focusStops`, a.stops, a.stops === 0);
    const colours = await json(`(function () { var c = function (s, p) { return getComputedStyle(document.querySelector(s))[p]; }; return [c('body', 'backgroundColor'), c('.head', 'stroke'), c('.staffline', 'stroke'), c('#staff path', 'fill')]; })()`); say(`${scheme}_paperHeadLineClef`, colours, colours[0] !== colours[1] && colours[0] !== colours[2] && colours[0] !== colours[3]); await size(360); for (const k of ['flats', 'chord', 'play']) { await go(SHOWN[k]); await page.shot(path.join(OUT, `${scheme}_${k}_360.png`)); }
  }
  numbers.heightByFrame = heights; say('tallestWithoutPlayPx', Math.max(...['scale', 'flats', 'nine', 'chord'].flatMap((k) => Object.values(heights[k]))), Math.max(...['scale', 'flats', 'nine', 'chord'].flatMap((k) => Object.values(heights[k]))) <= 110); say('tallestWithPlayPx', Math.max(...Object.values(heights.play)), Math.max(...Object.values(heights.play)) <= 150);
  // spoken: Chrome's own tree
  await go(SHOWN.flats); const tree = (await page.send('Accessibility.getFullAXTree')).nodes ?? (await page.send('Accessibility.getFullAXTree')).result?.nodes ?? [], img = tree.filter((n) => /img|image/i.test(n.role?.value ?? '') && !n.ignored); say('spokenName', img.map((n) => n.name?.value), img.length === 1 && /^Treble staff: G flat, A flat, B double flat, C flat, D flat, E double flat, F, G flat$/.test(img[0].name?.value ?? ''));
  // Play: only when asked for; a real click lights the heads one after the other
  await go(SHOWN.scale); say('playWithoutTheSetting', (await json(BOX)).play, (await json(BOX)).play === false); await go(SHOWN.play); await size(360); say('playWithTheSetting', (await json(BOX)).play, (await json(BOX)).play === true);
  const b = await json(`(function () { var r = document.getElementById('play').getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; })()`); await mouse(...b); const lit = new Set(); for (let i = 0; i < 45; i++) { await sleep(100); const n = await page.ev(`[].findIndex.call(document.querySelectorAll('.head'), function (h) { return h.classList.contains('sounding'); })`); if (n >= 0) lit.add(n); } say('headsLitByPlay', [...lit], [...lit].join() === '0,1,2,3,4,5,6,7'); say('litAfterTheEnd', await json(`document.querySelectorAll('.sounding').length`), await json(`document.querySelectorAll('.sounding').length`) === 0);
  // the player's staff at the same width of the drawing: every mark in the same place (1286, deliberate: each page is loaded AT the width, because a page decides its staff's size when it opens)
  const own = {}; for (const w of [280, 360, 460]) { await size(w + 8); await go('#locked&key=D&scale=harmonic_minor'); own[w] = await json(BOX); } page.close(); page = await openPage({ dir: os.tmpdir(), width: 484, height: 700, pageHtml: read('scale_player.html') }); await sleep(300);
  let worst = 0, marks = 0; for (const w of [280, 360, 460]) { await size(w, 700); await page.ev('location.reload()').catch(() => {}); await sleep(400); await page.ev(`(function () { var t = document.getElementById('tonic'), s = document.getElementById('scale'); t.value = '2'; t.dispatchEvent(new Event('change')); s.value = 'harmonic_minor'; s.dispatchEvent(new Event('change')); })()`); const p = await json(BOX.replace("document.getElementById('wrap')", "document.querySelector('.wrap')").replace("document.getElementById('wrap').innerHTML", "''")); if (p.marks.length !== own[w].marks.length) worst = 999; p.marks.forEach((m, i) => { marks++; m.forEach((v, j) => { const o = own[w]; worst = Math.max(worst, Math.abs((v - p.staff[j % 2]) - (o.marks[i][j] - o.staff[j % 2]))); }); }); }
  say('againstThePlayersStaff_worstPx', `${Math.round(worst * 100) / 100} over ${marks} marks`, worst < 0.1 && marks >= 30); page.close();
  // the hash through the plugin's frame
  const probe = '<script>parent.postMessage({ probe1268: 1, hash: location.hash, heads: document.querySelectorAll(".head").length, said: document.querySelector("svg") ? "" : document.body.textContent.trim().slice(0, 60), paper: getComputedStyle(document.body).backgroundColor }, "*")</script></body>';
  fs.copyFileSync(HARNESS, path.join(OUT, 'harness.js')); page = await openPage({ dir: OUT, width: 600, height: 600, pageHtml: '<!doctype html><body><div id="host"></div><script src="/harness.js"></script></body>' }); await sleep(300);
  const widget = JSON.stringify(fs.readFileSync(path.join(DIR, 'score_show.html'), 'utf8').replace('</body>', () => probe)).replace(/<\//g, '<\\/'), src = await page.ev(`window.__mount(${widget}, ${JSON.stringify(SHOWN.scale)}, 120)`); await sleep(500); const one = await json('window.__said');
  say('frameAddress', src, src === `blob${SHOWN.scale}`); say('frameReadsItsSettings', one, one.length === 1 && one[0].hash === SHOWN.scale && one[0].heads === 8 && one[0].sandboxed === true);
  const rebuilt = await page.ev('window.__theme(true)'); await sleep(500); const two = await json('window.__said'); say('afterAThemeChange', { rebuilt, said: two[1] }, rebuilt === 1 && two.length === 2 && two[1].hash === SHOWN.scale && two[1].heads === 8 && two[1].paper !== one[0].paper);
  await page.ev(`window.__mount(${widget}, undefined, 120)`); await sleep(500); const three = await json('window.__said'); say('controlWithoutSettings', three[2], three.length === 3 && three[2].heads === 0 && /needs #locked/.test(three[2].said));
} catch (e) { errors.push(String(e?.stack ?? e)); }
page?.close?.(); finishMeasure({ tag: 'measure-1268', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
for (const [k, v] of Object.entries(numbers)) console.log(verdict[k] === undefined ? '       ' : verdict[k] ? 'true   ' : 'FALSE  ', k, JSON.stringify(v)); if (errors.length) console.log(errors);
process.exit(Object.values(verdict).every(Boolean) && !errors.length ? 0 : 1);
