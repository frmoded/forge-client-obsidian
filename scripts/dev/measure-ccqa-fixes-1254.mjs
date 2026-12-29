#!/usr/bin/env node
// 2026-12-24-1254 - the real-Chrome measure of two of CCQA's findings (report 2026-12-23-2240): F3, "Triad kinds" scrolled sideways in a 280 px frame; F2, an emptied staff of "the triads of a key" kept the last key's name.
// The four pages of the triad and chord player at EVERY frame width from 280 to 900 px, before and after: sideways overflow, how far a control stands outside the frame, and where every control and drawing stands (nothing else may move). Every verdict names its number.
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1254 -- node scripts/dev/measure-ccqa-fixes-1254.mjs --before <vault before> --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage, sleep } from './cdp.mjs';
import { TRIAD_PLAYER_FILES } from './make-triad-player.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { pagePath } from './retired-pages.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VAULT = arg('--vault', path.resolve(here, '../../assets/vaults/music-theory')), BEFORE = arg('--before', VAULT), OUT = arg('--out', path.join(os.homedir(), '.forge-mem-evidence/1254/measure'));
const KEY_PAGE = 'triads/resources/html/triad_build_the_triads_of_a_key.html', FILES = [...TRIAD_PLAYER_FILES, KEY_PAGE], LO = 280, HI = 900;
fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({}), numbers = {}, errors = [], say = (k, n, ok) => { numbers[k] = n; verdict[k] = ok; };
const nameOf = (f) => path.basename(f, '.html');

// one page over all the widths: [width, sideways overflow, px a control stands outside the frame on either side, the places of everything, the height]
async function walk(page, url) {
  await page.send('Page.navigate', { url }); let there = false; for (let k = 0; k < 80 && !there; k++) { await sleep(25); there = await page.ev(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`); } if (!there) throw new Error(`${url} did not load`);
  const out = [];
  for (let w = LO; w <= HI; w++) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
    out.push(JSON.parse(await page.ev(`JSON.stringify((function () {
      var d = document.documentElement, r = function (e) { var b = e.getBoundingClientRect(); return [e.id || e.textContent.slice(0, 12), Math.round(b.left * 10) / 10, Math.round(b.top * 10) / 10, Math.round(b.right * 10) / 10, Math.round(b.bottom * 10) / 10]; };
      var all = Array.prototype.map.call(document.querySelectorAll('select, button, #name, #staff, #strip, #chords, #keyline'), r).filter(function (x) { return x[3] > x[1]; });
      return { w: innerWidth, over: d.scrollWidth - d.clientWidth, out: Math.max.apply(null, all.map(function (x) { return Math.max(-x[1], x[3] - innerWidth); })), all: all, h: Math.ceil(document.querySelector('.wrap').getBoundingClientRect().height) };
    })())`)));
  }
  return out;
}
const routes = {}; [['b', BEFORE], ['a', VAULT]].forEach(([v, dir]) => FILES.forEach((f, i) => { const h = fs.readFileSync(pagePath(path.join(dir, f)), 'utf8'); routes[`GET /${v}${i}.html`] = (q, a) => { a.writeHead(200, { 'content-type': 'text/html' }); a.end(h); }; }));
const page = await openPage({ dir: here, width: LO, height: 900, pageHtml: '<!DOCTYPE html><title>1254</title>', routes }); await page.send('Runtime.enable'); await page.send('Page.enable'); const origin = await page.ev('location.origin');
for (let i = 0; i < TRIAD_PLAYER_FILES.length; i++) {
  const n = nameOf(FILES[i]), was = await walk(page, `${origin}/b${i}.html`), now = await walk(page, `${origin}/a${i}.html`), most = (l, k) => l.reduce((m, x) => (x[k] > m[k] ? x : m)), last = (l, k) => Math.max(0, ...l.filter((x) => x[k] > 0).map((x) => x.w));
  const sum = (l) => ({ frames: l.length, overflow: most(l, 'over').over, overflowAt: most(l, 'over').w, overflowUpTo: last(l, 'over'), controlOutside: Math.max(0, most(l, 'out').out), outsideUpTo: last(l, 'out') });
  numbers[`${n}_before`] = sum(was); const s = sum(now);
  say(`F3 ${n}: no sideways scroll at any frame from ${LO} to ${HI}`, s, s.frames === HI - LO + 1 && was[0].w === LO && s.overflow <= 0);
  say(`F3 ${n}: no control stands outside the frame`, { outside: s.controlOutside, upTo: s.outsideUpTo }, now[0].all.length >= 6 && s.controlOutside <= 0);
  // what moved: everything but the four kind buttons, at every width; those only in the frames where they did not fit
  const kinds = ['Major', 'Minor', 'Diminished', 'Augmented'], moved = [], kindsMoved = [];
  was.forEach((x, k) => { const y = now[k]; if (x.h !== y.h || x.all.length !== y.all.length) moved.push(`${x.w}: height ${x.h} to ${y.h}`); x.all.forEach((e, j) => { if (JSON.stringify(e) === JSON.stringify(y.all[j])) return; if (kinds.includes(e[0]) && e[2] === y.all[j][2] && e[4] === y.all[j][4]) kindsMoved.push(x.w); else moved.push(`${x.w}: ${e[0]}`); }); });
  say(`F3 ${n}: nothing else moved, and no height`, { moved: moved.length, first: moved.slice(0, 3), kindButtonsNarrowerUpTo: Math.max(0, ...kindsMoved) }, was[0].all.length >= 6 && moved.length === 0);
  numbers[`${n}_heightAt280`] = now[0].h;
}
for (const [v, i] of [['b', 2], ['a', 2]]) { await page.send('Emulation.setDeviceMetricsOverride', { width: LO, height: 340, deviceScaleFactor: 2, mobile: false }); await page.send('Page.navigate', { url: `${origin}/${v}${i}.html` }); await sleep(300); await page.shot(path.join(OUT, `kinds-280-${v === 'b' ? 'before' : 'after'}.png`)); }

// F2: open, New key, another level, New key again: the name of the staff each time, and how many heads stand on it
const names = async (v) => {
  await page.send('Emulation.setDeviceMetricsOverride', { width: 484, height: 900, deviceScaleFactor: 1, mobile: false }); await page.send('Page.navigate', { url: `${origin}/${v}${FILES.length - 1}.html` }); await sleep(400);
  const read = () => page.ev(`document.getElementById(document.getElementById('staff').getAttribute('aria-labelledby')).textContent + ' | ' + document.querySelectorAll('#staff ellipse').length`), press = async (sel) => { const c = JSON.parse(await page.ev(`(function () { var b = document.querySelector('${sel}').getBoundingClientRect(); return JSON.stringify({ x: b.left + b.width / 2, y: b.top + b.height / 2 }); })()`)); await page.click(c.x, c.y); await sleep(60); };
  const out = [await read()]; await press('#next'); out.push(await read()); await press('#levels button[aria-pressed="false"]'); out.push(await read()); await press('#next'); out.push(await read()); return out;
};
const nb = await names('b'), na = await names('a'); numbers.staffNames_before = nb;
say('F2: the emptied staff is "Treble staff", as on opening; a staff with triads has its key', na, na[0] === 'Treble staff | 0' && na[2] === na[0] && [na[1], na[3]].every((x) => /^Treble staff: the seven triads of .+, under its key signature \| 21$/.test(x)));
const errs = page.events.filter((e) => e.method === 'Runtime.exceptionThrown').length; say('no error on the pages', errs, errs === 0);
page.close();
finishMeasure({ tag: 'ccqa-fixes-1254', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1));
console.log(JSON.stringify(numbers, null, 1)); for (const [k, v] of Object.entries(verdict)) if (v !== true) console.log('FALSE', k);
process.exitCode = Object.values(verdict).some((v) => v !== true) ? 1 : 0;
