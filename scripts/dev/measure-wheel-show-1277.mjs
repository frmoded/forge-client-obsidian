#!/usr/bin/env node
// 2026-12-24-1277 - THE LOCKED WHEEL (wheel_show.html) in real headless Chrome. (1) Its PICTURE is the interactive wheel's: the 13 keys against the circle of fifths page, and the state each of the five progression pages opens with, photographed at the same wheel size, light and dark, byte for byte.
// (2) At 11 frame widths from 280 to 900, light and dark: nothing outside the frame, no sideways scroll, the heights a note must give; a real mouse on every seat and mark changes nothing; no focus stop; one spoken name in Chrome's own tree. (3) Play only with `&play`. (4) The settings reach the page through the plugin's own frame.
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1277 -- node scripts/dev/measure-wheel-show-1277.mjs --vault <vault> --harness <harness.js> --out <dir>
//   (the harness: OUT=<dir>/harness.js EDITION=music ENTRY=entry-embed-hash-1268.ts node scripts/dev/browser/build.mjs)
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const VAULT = arg('--vault'), HARNESS = arg('--harness'), OUT = arg('--out'); fs.mkdirSync(OUT, { recursive: true });
const CIRCLE = path.join(VAULT, 'circle_of_fifths/resources/html'), PROG = path.join(VAULT, 'chord_progressions/resources/html');
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8').replace('<script>', '<script>window.__err = []; addEventListener("error", function (e) { window.__err.push(e.message); });</script><script>');
const FRAMES = [280, 300, 320, 340, 360, 400, 440, 484, 560, 700, 900], verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = !!ok; };
const KEYS = [['C', 0], ['G', 1], ['D', 2], ['A', 3], ['E', 4], ['B', 5], ['F%23', 6], ['Gb', 6], ['Db', 7], ['Ab', 8], ['Eb', 9], ['Bb', 10], ['F', 11]];
const STATES = { progression_on_the_wheel: '#locked&key=C&chords=ii,V,I&fifths', progression_jobs_on_the_wheel: '#locked&key=C&chords=I,IV,V,I&fifths&jobs', progression_play_and_reorder: '#locked&key=C&chords=I,V,vi,IV', progression_cadences_on_the_wheel: '#locked&key=C&chords=I,IV,V,I&ending', progression_free_on_the_wheel: '#locked&chords=C,Am,F,G' };
const SHOWN = { key: '#locked&key=C', chords: '#locked&key=C&chords=I,vi,IV,V', free: '#locked&chords=C,Am,F,G', jobs: '#locked&key=C&chords=I,IV,V,I&fifths&jobs', play: '#locked&key=C&chords=I,vi,IV,V&play', keyPlay: '#locked&key=C&play', jobsPlay: '#locked&key=G&chords=ii,V,I&jobs&play' };
let page; const json = async (js) => JSON.parse(await page.ev(`JSON.stringify(${js})`));
const size = async (width, height = 460) => { await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(25); };
const theme = (value) => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
const go = async (hash) => { await page.ev(`location.hash = ${JSON.stringify(hash)}`); await page.send('Page.reload'); await sleep(300); };
/** The wheel alone, in the page's top left corner at a fixed size, as a PNG: where a page puts its wheel is not the question. */
const photo = async () => {
  await page.ev(`(function () { var s = document.getElementById('wheel'); if (document.activeElement) document.activeElement.blur(); s.setAttribute('style', 'position: fixed; left: 0; top: 0; width: 348px; height: 348px; z-index: 9; background: var(--paper)'); })()`); await sleep(40);
  const r = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 348, height: 348, scale: 1 } }), data = r.data ?? r.result?.data; await page.ev(`document.getElementById('wheel').removeAttribute('style')`); return data;
};
const same = (list) => { let n = 0; for (const [a, b] of list) if (a && a === b) n++; return n; };
const BOX = `(function () { var r = function (b) { return [b.left, b.top, b.right, b.bottom]; }; return { side: document.documentElement.scrollWidth - innerWidth, body: Math.ceil(document.body.getBoundingClientRect().height), wheel: r(document.getElementById('wheel').getBoundingClientRect()), marks: [].map.call(document.querySelectorAll('#wheel path, #wheel text, #wheel .dot, #legend span, #play'), function (m) { return r(m.getBoundingClientRect()); }), html: document.body.innerHTML.length + ':' + [].map.call(document.querySelectorAll('#wheel g'), function (x) { return x.getAttribute('class'); }).join(), err: window.__err.length, play: !!document.getElementById('play') }; })()`;
const mouse = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); };
try {
  // (1) the pictures: the interactive pages first, then the locked one
  const theirs = { light: {}, dark: {} }, mine = { light: {}, dark: {} };
  page = await openPage({ dir: os.tmpdir(), width: 700, height: 900, pageHtml: read(CIRCLE, 'circle_of_fifths.html') }); await sleep(400); await size(700, 900);
  for (const s of ['light', 'dark']) { await theme(s); for (const [key, k] of KEYS) { await page.ev(`document.querySelector('#wheel .seg.major[data-sector="${k}"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`); theirs[s][`#locked&key=${key}`] = await photo(); } }
  page.close();
  for (const [name, hash] of Object.entries(STATES)) { page = await openPage({ dir: os.tmpdir(), width: 700, height: 900, pageHtml: read(PROG, `${name}.html`) }); await sleep(400); await size(700, 900); for (const s of ['light', 'dark']) { await theme(s); theirs[s][hash] = await photo(); } page.close(); }
  page = await openPage({ dir: os.tmpdir(), width: 700, height: 900, pageHtml: read(CIRCLE, 'wheel_show.html') }); await sleep(300); await size(700, 900);
  for (const s of ['light', 'dark']) { await theme(s); for (const hash of Object.keys(theirs[s])) { await go(hash); mine[s][hash] = await photo(); } }
  for (const s of ['light', 'dark']) {
    const all = Object.keys(theirs[s]), keys = all.filter((h) => !/chords/.test(h)), chords = all.filter((h) => /chords/.test(h)), differ = all.filter((h) => theirs[s][h] !== mine[s][h]);
    for (const [i, h] of differ.entries()) { fs.writeFileSync(path.join(OUT, `differs-${s}-${i}-theirs.png`), Buffer.from(theirs[s][h], 'base64')); fs.writeFileSync(path.join(OUT, `differs-${s}-${i}-mine.png`), Buffer.from(mine[s][h], 'base64')); } if (differ.length) numbers[`${s}_differs`] = differ;
    say(`${s}_keysPicturedAsTheCirclePage`, `${same(keys.map((h) => [theirs[s][h], mine[s][h]]))} of ${keys.length}`, keys.length === 13 && same(keys.map((h) => [theirs[s][h], mine[s][h]])) === 13); say(`${s}_progressionsPicturedAsTheirPages`, `${same(chords.map((h) => [theirs[s][h], mine[s][h]]))} of ${chords.length}`, chords.length === 5 && same(chords.map((h) => [theirs[s][h], mine[s][h]])) === 5);
    say(`${s}_differentPictures`, new Set(Object.values(mine[s]).map((d) => crypto.createHash('sha256').update(d).digest('hex'))).size, new Set(Object.values(mine[s])).size === 17);          // F sharp and G flat are one picture: 12 + 5
    fs.writeFileSync(path.join(OUT, `wheel-key-${s}.png`), Buffer.from(mine[s]['#locked&key=C'], 'base64')); fs.writeFileSync(path.join(OUT, `wheel-jobs-${s}.png`), Buffer.from(mine[s][STATES.progression_jobs_on_the_wheel], 'base64'));
  }
  // (2) the frames
  const heights = {};
  for (const s of ['light', 'dark']) {
    await theme(s); const a = { side: 0, out: 0, marks: 0, err: 0, changed: 0, presses: 0, stops: 0 };
    for (const [k, hash] of Object.entries(SHOWN)) {
      await go(hash);
      for (const w of FRAMES) { await size(w); const r = await json(BOX); a.side = Math.max(a.side, r.side); a.err += r.err; for (const m of r.marks) { a.marks++; if (m[0] < 0 || m[2] > w || m[1] < 0 || m[3] > r.body) a.out++; } (heights[k] ??= {})[w] = r.body; }
      if (/play/i.test(k)) continue; await size(360); const r = await json(BOX);
      for (const m of r.marks) { await mouse((m[0] + m[2]) / 2, (m[1] + m[3]) / 2); a.presses++; if ((await json(BOX)).html !== r.html) a.changed++; }
      for (let i = 0; i < 4; i++) { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); if (await page.ev('document.activeElement !== document.body && document.activeElement !== document.documentElement')) a.stops++; }
    }
    say(`${s}_marksOutsideTheFrame`, `${a.out} of ${a.marks}`, a.out === 0 && a.marks > 3000); say(`${s}_sidewaysScrollPx`, a.side, a.side <= 0); say(`${s}_pageErrors`, a.err, a.err === 0); say(`${s}_pressesThatChangedThePicture`, `${a.changed} of ${a.presses}`, a.changed === 0 && a.presses > 200); say(`${s}_focusStops`, a.stops, a.stops === 0);
  }
  numbers.heightByFrame = heights; const top = (k) => Math.max(...Object.values(heights[k])); say('tallestPx', { key: top('key'), chords: top('chords'), free: top('free') }, top('key') === 356 && top('chords') === 356 && top('free') === 356); say('tallestWithJobsPx', top('jobs'), top('jobs') === 379); say('tallestWithPlayPx', { key: top('keyPlay'), chords: top('play') }, top('keyPlay') === 392 && top('play') === 392); say('tallestWithJobsAndPlayPx', top('jobsPlay'), top('jobsPlay') === 415);
  await theme('light'); await go('#locked&key=Gb&chords=I,IV'); const raw = await page.send('Accessibility.getFullAXTree'), tree = raw.nodes ?? raw.result?.nodes ?? [], img = tree.filter((n) => /^(img|image)$/i.test(n.role?.value ?? '') && !n.ignored); say('spokenName', img.map((n) => n.name?.value), img.length === 1 && img[0].name?.value === 'The circle of fifths in the key of G flat major. The chords in order: 1 G flat major, 2 C flat major.');
  // (3) Play
  await go(SHOWN.chords); say('playWithoutTheSetting', (await json(BOX)).play, (await json(BOX)).play === false); await go(SHOWN.play); await size(360); const b = await json(`(function () { var r = document.getElementById('play').getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; })()`); await mouse(...b);
  const lit = []; for (let i = 0; i < 60; i++) { await sleep(100); const n = await page.ev(`[].findIndex.call(document.querySelectorAll('.mark'), function (m) { return m.classList.contains('now'); })`); if (lit.at(-1) !== n) lit.push(n); } say('playLightsTheMarksInOrder', lit, lit.filter((n) => n >= 0).join() === '0,1,2,3' && lit.at(-1) === -1); page.close();
  // (4) through the plugin's frame
  const probe = '<script>parent.postMessage({ probe1268: 1, hash: location.hash, heads: document.querySelectorAll(".mark").length, said: document.querySelector("svg") ? "" : document.body.textContent.trim().slice(0, 60), paper: getComputedStyle(document.body).backgroundColor }, "*")</script></body>';
  fs.copyFileSync(HARNESS, path.join(OUT, 'harness.js')); page = await openPage({ dir: OUT, width: 600, height: 600, pageHtml: '<!doctype html><body><div id="host"></div><script src="/harness.js"></script></body>' }); await sleep(300);
  const widget = JSON.stringify(fs.readFileSync(path.join(CIRCLE, 'wheel_show.html'), 'utf8').replace('</body>', () => probe)).replace(/<\//g, '<\\/'); await page.ev(`window.__mount(${widget}, ${JSON.stringify(SHOWN.chords)}, 356)`); await sleep(500); const one = await json('window.__said'); say('frameReadsItsSettings', one, one.length === 1 && one[0].hash === SHOWN.chords && one[0].heads === 4 && one[0].sandboxed === true);
  await page.ev('window.__theme(true)'); await sleep(500); const two = await json('window.__said'); say('afterAThemeChange', two[1], two.length === 2 && two[1].hash === SHOWN.chords && two[1].heads === 4 && two[1].paper !== one[0].paper);
  await page.ev(`window.__mount(${widget}, undefined, 356)`); await sleep(500); const three = await json('window.__said'); say('controlWithoutSettings', three[2], three.length === 3 && three[2].heads === 0 && /needs #locked/.test(three[2].said));
} catch (e) { errors.push(String(e?.stack ?? e)); }
page?.close?.(); finishMeasure({ tag: 'measure-1277', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
for (const [k, v] of Object.entries(numbers)) console.log(verdict[k] === undefined ? '       ' : verdict[k] ? 'true   ' : 'FALSE  ', k, JSON.stringify(v)); if (errors.length) console.log(errors);
process.exit(Object.values(verdict).every(Boolean) && !errors.length ? 0 : 1);
