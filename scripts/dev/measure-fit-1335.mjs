#!/usr/bin/env node
// 2026-12-30-1335 (CCQA card 10) - DOES EACH WIDGET FIT ITS FRAME, in real headless Chrome, before against after: the piano of the Instruments widget (its five lines), the three fretted boards, the rhythm box in three meters, the rhythm page, the score editor with its panels open. For each frame: what scrolls sideways, what stands
// outside, the smallest key and step, the height of the page; a real click on the last key and the last step; and where a page should be as it was, every element's box against the page of before.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-fit-1335.mjs --vault <theory vault> --old <the vault of before> --out <dir>      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { LOOK } from './fit-look-1335.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const OUT = arg('--out'), NEW = arg('--vault'), OLD = arg('--old'); fs.mkdirSync(OUT, { recursive: true });
const M = 'music_instruments/resources/html/', PIANO = `${M}instruments.html`, BOX = `${M}rhythm_box.html`, SHOW = `${M}rhythm_show.html`, EDIT = 'scales/resources/html/score_edit.html', FRAMES = [158, 216, 252, 280, 360, 484, 562, 590, 622, 700], verdict = countVerdicts({});
const say = (k, bad) => { verdict[k] = bad.length === 0; if (bad.length) console.log('FALSE', k, bad.length, JSON.stringify(bad.slice(0, 8))); };
/** name, page, its line, what is done to it before the look */
const CASES = [
  ['piano C3 C4', PIANO, '#locked&instrument=piano&hold=C3,C4'], ...['equal', 'meantone', 'pythagorean', 'well'].map((t) => [`piano ${t}`, PIANO, `#instrument=piano&tuning=${t}&example=scale&locked`]), ['piano with the switch', PIANO, '', `document.querySelector('[data-inst="piano"]').click()`],
  ...['guitar', 'lute', 'mandolin'].map((i) => [i, PIANO, `#locked&instrument=${i}`]),
  ...['4/4', '3/4', '5/4'].map((m) => [`rhythm box ${m}`, BOX, '', `(function () { var s = document.getElementById('timeSig'); s.value = '${m}'; s.dispatchEvent(new Event('change')); })()`]), ['rhythm page', SHOW, '#meter=5/4&tempo=90&conga_high=X...|o...|o...|o...|....&conga_low=....|....|....|....|X...'],
  ['score editor', EDIT, ''], ...[['Mixer', 'faders'], ['Palettes', 'palettes'], ['Properties', 'settings']].map(([n, id]) => [`score editor, ${n}`, EDIT, '', `document.getElementById('${id}').click()`]),
];
/** The address of one look: the server knows whole addresses only. */
const where = (which, w, name, file) => `/${which}/${path.basename(file)}?${w}-${encodeURIComponent(name)}`;
const page = await openPage({ dir: OUT, width: 900, height: 1400, pageHtml: '<!doctype html><title>x</title>', routes: Object.fromEntries([['new', NEW], ['old', OLD]].flatMap(([w, v]) => FRAMES.flatMap((n) => CASES.map(([name, f]) => [`GET ${where(w, n, name, f)}`, (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(path.join(v, f))); }])))) });
const origin = await page.ev('location.origin'), json = async (js) => JSON.parse(await page.ev(`JSON.stringify(${js})`));
const rows = {}, clicks = [];
for (const which of ['old', 'new']) for (const w of FRAMES) { await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1400, deviceScaleFactor: 2, mobile: false });
  for (const [name, file, hash, act] of CASES) { const at = where(which, w, name, file); await page.send('Page.navigate', { url: origin + at + hash }); for (let i = 0; i < 150; i++) { await sleep(20); if (await page.ev(`location.pathname + location.search === ${JSON.stringify(at)} && document.readyState === 'complete'`)) break; }
    if (act) await page.ev(`${act}, 0`); await sleep(40); rows[`${which} ${w} ${name}`] = await json(LOOK); if (which === 'new' && [158, 216, 360, 562].includes(w) || which === 'old' && [216, 562].includes(w)) await page.shot(path.join(OUT, `${which}-${w}-${name.replace(/\W+/g, '_')}.png`), { x: 0, y: 0, width: w, height: Math.min(900, Math.ceil(rows[`${which} ${w} ${name}`].high) + 8) });
    if (which === 'new' && w >= 216 && /^(piano|rhythm box)/.test(name)) { const pick = /^piano/.test(name) ? '.key[data-midi="72"]' : '.channel-row:last-child .step:last-child', was = await page.ev(`document.querySelector('${pick}').getAttribute('aria-pressed')`), c = await json(`(function () { var e = document.querySelector('${pick}'), r = (e.querySelector('rect') || e).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.8 }; })()`);
      for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 }); const now = await page.ev(`document.querySelector('${pick}').getAttribute('aria-pressed')`); clicks.push([w, name, was, now]); } } }
const list = (which, from, re) => Object.entries(rows).filter(([k]) => { const [a, w, ...n] = k.split(' '); return a === which && +w >= from && re.test(n.join(' ')); }), faults = (which, from, re) => list(which, from, re).filter(([, r]) => r.side > 0 || r.scrolls.length || r.out.length || r.keysIn < r.keys || r.stepsIn < r.steps).map(([k, r]) => [k, r.side, r.scrolls, r.out.slice(0, 4), `${r.keysIn}/${r.keys}`, `${r.stepsIn}/${r.steps}`]);
say('the piano: nothing scrolls and all 25 keys are in the frame, 216 to 700 px, six ways to ask for it', [...faults('new', 216, /^piano/), ...list('new', 216, /^piano/).filter(([, r]) => r.keys !== 25).map(([k, r]) => [k, r.keys])]);
say('the piano: every name stands inside its key', list('new', 216, /^piano/).filter(([, r]) => r.letters.length).map(([k, r]) => [k, r.letters.length, r.letters.slice(0, 4)]));
say('the rhythm box: nothing scrolls and every step is in the frame, 216 to 700 px, 12, 16 and 20 steps', [...faults('new', 216, /^rhythm box/), ...list('new', 216, /^rhythm box/).filter(([, r]) => !r.steps).map(([k]) => k)]);
say('the score editor: nothing stands outside a frame of 158 px, its three panels open too', faults('new', 158, /^score editor/));
say('a real click reaches the last key and the last step at every width', clicks.filter(([, , a, b]) => a === b || clicks.length !== 9 * 9)); console.log(`${clicks.length} real clicks`);
/** Every element's box, before and after. The one allowance: the box around the rows (it no longer scrolls) is 2 px shorter, the last row's empty margin; nothing in it or below it moves. */
const margins = new Set(), apart = (was, now) => { const a = JSON.parse(was.boxes), b = JSON.parse(now.boxes); if (a.length !== b.length || a.length < 10) return [`${a.length} elements, now ${b.length}`]; return b.flatMap((e, i) => { const d = e.slice(1).map((n, j) => Math.round((n - a[i][j + 1]) * 100) / 100); if (e[0] === a[i][0] && d.every((n) => n === 0)) return []; if (e[0] === 'DIV' && !d[0] && !d[1] && !d[2] && d[3] === -2) { margins.add(`${i}`); return []; } return [[i, e[0], ...d]]; }); };
const same = (re, from) => list('new', from, re).map(([k, r]) => [k, apart(rows[k.replace('new', 'old')], r)]).filter(([, d]) => d.length);
say('as before, every element: the piano and the rhythm box at 700 px', [...same(/^piano/, 700), ...same(/^rhythm box/, 700)]); say('as before, every element: the fretted boards and the rhythm page at every width, the score editor from 216 px', [...same(/^(guitar|lute|mandolin|rhythm page)/, 158), ...same(/^score editor/, 216)]);
console.log(`boxes 2 px shorter, by place in the page: ${[...margins].join(', ') || 'none'}`); say('CONTROL: the pages of before have the three faults', [/^piano/, /^rhythm box/, /^score editor/].filter((re) => !faults('old', 158, re).length).map(String));
const cell = (which, w, n) => { const r = rows[`${which} ${w} ${n}`], t = r.keys || r.steps ? `, ${r.keys ? `${r.keysIn} of ${r.keys} keys` : `${r.stepsIn} of ${r.steps} steps`} (least ${r.least.toFixed(1)} px)` : ''; return `${r.scrolls[0] ?? (r.side > 0 ? `page ${w + r.side} in ${w}` : 'fits')}${t}, ${r.high} high`; };
for (const n of ['piano equal', 'guitar', 'lute', 'mandolin', 'rhythm box 4/4', 'rhythm box 5/4', 'score editor', 'score editor, Palettes']) for (const w of FRAMES) console.log(`${n} | ${w} | ${cell('old', w, n)} | ${cell('new', w, n)}`);
for (const r of Object.values(rows)) delete r.boxes; fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, clicks, rows }, null, 1)); page.close(); process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
