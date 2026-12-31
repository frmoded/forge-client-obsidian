#!/usr/bin/env node
// 2026-12-31-1354 - THE WAY BACK FROM THE WHEEL, in real Chrome, framed as the website frames a widget (its fixed height, its sandbox, all pages in one folder). "Hear it on the wheel" is pressed with the mouse, then "Back to the chords" beside Play;
// the wheel keeps its size and nothing is cut; and NO HARM: the three changed pages, opened as every note opens them, draw what they drew before.
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-way-back-1354.mjs --before <the vault before 1354> --vault <the vault> --out <dir>      exit 0 = every verdict true
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); if (i < 0) { console.error(`missing ${name}`); process.exit(2); } return path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())); };
const DIRS = { before: arg('--before'), now: arg('--vault') }, OUT = arg('--out'), verdict = countVerdicts({}), numbers = {}, say = (k, ok, n) => { verdict[k] = !!ok; numbers[k] = n; }; fs.mkdirSync(OUT, { recursive: true });
const PAGES = ['chord_progressions/resources/html/chords_of_a_key.html', 'triads/resources/html/triad_page.html', 'circle_of_fifths/resources/html/wheel_show.html'], routes = {};
for (const [k, dir] of Object.entries(DIRS)) for (const p of PAGES) routes[`GET /${k}/${path.basename(p)}`] = (q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(path.join(dir, p))); };
const p = await openPage({ dir: OUT, routes, width: 1000, height: 900, pageHtml: '<!doctype html><body style="margin:0;background:#fff"><div id="host"></div>' });
await p.send('Runtime.enable');
const D = "document.querySelector('iframe').contentDocument";
/** One page in a frame of the website's kind; `own`: the frame may be read from here (the same page, the same drawing), else the website's own sandbox. */
const open = async (url, wide, high, own = true) => { await p.ev(`document.getElementById('host').innerHTML = '<iframe sandbox="allow-scripts${own ? ' allow-same-origin' : ''}" src="${url}" style="display:block;border:0;width:${wide}px;height:${high}px"></iframe>', 1`); await sleep(900); };
const still = async (wide, high) => { let last = null; for (let i = 0; i < 20; i++) { const r = await p.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: wide, height: high, scale: 1 } }); if (r.result.data === last) return last; last = r.result.data; await sleep(200); } return last; };
const box = async (js) => JSON.parse(await p.ev(`(function () { var e = ${js}; if (!e) return 'null'; var r = e.getBoundingClientRect(); return JSON.stringify({ x: r.left, y: r.top, w: r.width, h: r.height }); })()`)), mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
const here = () => p.ev(`${D}.location.pathname.split('/').pop() + ${D}.location.hash`), save = (name, data) => fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
// 1. no harm
const LINES = [['chords_of_a_key.html', 339], ...['build', 'degree', 'ear', 'key', 'kinds', 'scale'].map((t) => [`triad_page.html#tab=${t}&locked`, 453]), ['triad_page.html#tab=scale', 453], ['triad_page.html#tab=scale&dev', 453], ['wheel_show.html#locked&key=C', 380], ['wheel_show.html#locked&key=C&chords=I,ii,iii,IV,V,vi,vii°&play', 420], ['wheel_show.html#locked&key=C&dev', 700]];
const moved = [], pictures = {}; for (const [line, high] of LINES) for (const wide of [216, 520, 900]) {
  const two = []; for (const k of ['before', 'now']) { await open(`/${k}/${line}`, wide, high); await p.ev(`(function () { var a = ${D}.getElementById('onwheel'); if (a) a.setAttribute('href', ''); })()`); two.push(await still(wide, high)); }
  pictures[two[1]] = 1; if (two[0] !== two[1]) { moved.push([line, wide]); save(`moved-${moved.length}-before`, two[0]); save(`moved-${moved.length}-now`, two[1]); }
}
say(`the three pages draw what they drew, ${LINES.length} lines at 3 widths`, !moved.length, moved); say('the pictures are different pages (control)', Object.keys(pictures).length > 25, Object.keys(pictures).length);
// 2. there and back, by the mouse
for (const wide of [216, 520, 900]) for (const [name, line, high] of [['chords', 'chords_of_a_key.html', 339], ['key', 'triad_page.html#tab=key&locked', 453]]) {
  const at = `${name} at ${wide}`, ready = async (k, own = true) => { await open(`/${k}/${line}`, wide, high, own); };
  const prepare = name === 'key' ? `(function () { var d = ${D}, hit = function (s) { var e = d.querySelector(s); if (!e) throw new Error(s); e.dispatchEvent(new d.defaultView.MouseEvent('click', { bubbles: true })); }; hit('#level-hard'); hit('#next'); hit('#staff [data-degree="1"]'); for (var i = 0; i < 4 && !d.getElementById('onwheel'); i++) { var b = d.querySelectorAll('#answers [data-kind]')[i]; if (b) b.dispatchEvent(new d.defaultView.MouseEvent('click', { bubbles: true })); } })()` : null;
  const seen = {}; for (const k of ['before', 'now']) {
    await ready(k); const first = await here(); if (prepare) await p.ev(prepare); await sleep(500); await p.ev(`${D}.getElementById('onwheel').scrollIntoView({ block: 'nearest' }), 1`); const link = await box(`${D}.getElementById('onwheel')`); await p.click(...mid(link)); await sleep(1200); const wheel = await here();
    seen[k] = { first, link, wheel: wheel.split('#')[0], svg: await box(`${D}.querySelector('svg')`), play: await box(`${D}.getElementById('play')`), back: await box(`${D}.getElementById('back')`), over: await p.ev(`(function (e) { return [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]; })(${D}.documentElement)`), errors: 0 }; save(`${name}-${wide}-${k}-wheel`, await still(wide, high));
  }
  const { before: b, now: n } = seen; numbers[`seen, ${at}`] = seen;
  say(`${at}: the press opens the wheel, and only now it has a way back beside Play`, b.wheel === 'wheel_show.html' && n.wheel === 'wheel_show.html' && !b.back && !!n.back && Math.abs(mid(n.back)[1] - mid(n.play)[1]) <= 2 && n.back.x >= n.play.x + n.play.w + 6, [n.play, n.back]);
  say(`${at}: Play and the link are whole in the frame, on one line`, !!n.back && n.back.h < 24 && [n.play, n.back].every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= wide && r.y + r.h <= high), [n.back, wide, high]);
  say(`${at}: the wheel keeps its size and place, and nothing more is cut`, ['x', 'y', 'w', 'h'].every((c) => Math.abs(b.svg[c] - n.svg[c]) <= 0.5) && b.svg.w > 100 && n.over.every((v, i) => v <= Math.max(0, b.over[i])), [b.svg, n.svg, b.over, n.over]);
  if (n.back) { await p.click(...mid(n.back)); await sleep(1200); const again = await here(); say(`${at}: the link leads back to the same page and tab`, again === n.first, [n.first, again]); save(`${name}-${wide}-now-again`, await still(wide, high)); }
}
// 3. the website's own sandbox: the same presses, judged by the pictures
{ const wide = 520, high = 339, look = async (own) => { await open('/now/chords_of_a_key.html', wide, high, own); const a = await still(wide, high); return a; };
  const first = await look(false); const n = numbers['seen, chords at 520'].now; await p.click(...mid(n.link)); await sleep(1200); const wheel = await still(wide, high); await p.click(...mid(n.back)); await sleep(1200); await p.hover(990, 890); const again = await still(wide, high); save('sandbox-wheel', wheel); save('sandbox-again', again);
  say('in the sandbox of the website the press opens the wheel and the link leads back', wheel !== first && again === first, [first.length, wheel.length, again.length]); }
const faults = p.events.filter((e) => e.method === 'Runtime.exceptionThrown').map((e) => e.params.exceptionDetails.text); say('no error in a page', !faults.length, faults);
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1)); for (const [k, v] of Object.entries(verdict)) console.log(v ? 'true ' : 'FALSE', k, JSON.stringify(numbers[k]).slice(0, 420));
p.close(); process.exit(Object.values(verdict).every(Boolean) ? 0 : 1);
