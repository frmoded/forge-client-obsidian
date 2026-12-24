// 2026-12-23-1250 - the drum line on the score and Copy as note (circle_to_score.html), in real headless Chrome, before and after. Frame widths 280 to 900 (a 360 px pane of Obsidian leaves the page's frame about 296). From outside, on what is painted: every bar line of the drum line against the staff's above it; every hit against its beat of the staff's own measure;
// how near two hats, a kick and a clef, a hit and a bar line come; nothing cut, nothing sideways; the clefs one under the other; the bars, the lanes and the chord staff are what they were, piece by piece; the tallest state with the note's text open; and the copy, by a real click, inside the plugin's sandbox flags (the copy event is caught: the machine's clipboard is not written).
// A verdict names its number (standing answer 3).
//   node scripts/dev/drain-run.mjs --cap-min 15 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1250 -- node scripts/dev/measure-drum-line-1250.mjs --before <the page before> --vault <vault> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { undoTo } from '../../src/test-support/page-undo-registry.ts';
import { pureOf } from '../../src/test-support/interval-ear-core-checks.ts';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve((i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const VAULT = arg('--vault', '~/projects/music-theory'), OUT = arg('--out', '~/.forge-mem-evidence/1250/measure'), BEFORE = arg('--before', '~/.forge-mem-evidence/1250/before/circle_to_score.html'), PAGE = path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html');
fs.mkdirSync(OUT, { recursive: true });
const verdict = {}, numbers = {}, errors = []; countVerdicts(() => verdict);
const say = (name, ok, n) => { numbers[name] = n; verdict[name] = ok; console.log(`${ok ? 'true  ' : 'FALSE '} ${name}: ${JSON.stringify(n)}`); };
const WIDTHS = []; for (let w = 280; w <= 480; w += 10) WIDTHS.push(w); WIDTHS.push(296, 600, 700, 900);
const TALL_AT = [280, 288, 296, 300, 304, 306, 308, 310, 312, 320, 340, 360, 380, 400, 430, 460, 480, 700];
const BOARDS = [[4, 4, 4, 4], [4, 2, 1, 1, 4, 4], [1, 4, 4, 4, 1, 4, 4, 4], [2, 2, 2, 2, 2, 1, 1, 2], [1, 1, 1, 1, 1, 1, 1, 1]], KEYS = ['0', '1', '2', '3', '8', '7', '6g'];
const WATCH = '<script>window.__err = []; window.addEventListener("error", function (e) { window.__err.push(e.message); });</script>';
const load = async (file) => { const t = fs.readFileSync(file, 'utf8'), h = t.replace('  mount($("app"), { ask: true });', '  window.__b = mount($("app"), { ask: true });').replace('<script>', WATCH + '<script>'); if (!h.includes('window.__b = mount')) throw new Error('the mount line was not found');
  const page = await openPage({ dir: OUT, width: 900, height: 2200, pageHtml: h }); await sleep(500); await page.ev(`window.__key = function (k) { var s = document.getElementById('cs-key'); s.value = k; s.dispatchEvent(new Event('change', { bubbles: true })); }; 1`); return page; };
const setWidth = async (page, w) => { await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: 2200, deviceScaleFactor: 1, mobile: false }); await sleep(40); };
const set = (k, beats) => `window.__key('${k}'); window.__b.setBars(${JSON.stringify(beats)}.map(function (n, i) { return { seat: { ring: i % 3 ? 'major' : 'minor', sector: (i * 5 + 11) % 12 }, beats: n }; }));`;
const core = pureOf(/<script>([\s\S]*?)<\/script>/.exec(fs.readFileSync(PAGE, 'utf8'))[1]);

const a = await load(PAGE), b = await load(BEFORE);
{ // ---- the line ----
  const worst = { barLine: 0, beat: 0, hats: 99, clefToKick: 99, hitToBar: 99, clefLeft: 99, clefUnder: 0, side: -99 }, at = {}; let hits = 0, lines = 0, wanted = 0, clefs = 0, rows = 0, changed = [];
  const low = (k, v, where) => { if (v < worst[k]) { worst[k] = v; at[k] = where; } }, high = (k, v, where) => { if (v > worst[k]) { worst[k] = v; at[k] = where; } };
  for (const w of WIDTHS) { await setWidth(a, w); await setWidth(b, w);
    for (const k of KEYS) for (const beats of BOARDS) { const where = `${k} ${beats.join('')} at ${w}`;
      await a.ev(set(k, beats) + '1'); await b.ev(set(k, beats) + '1');
      const r = JSON.parse(await a.ev(`(function () { var X = function (e) { var r = e.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; }, all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
        return JSON.stringify({ rows: all('.drow').map(function (d) { var up = d.previousElementSibling; return { up: up.className, chord: all('.meas', up).map(function (m) { return { box: X(m), bar: X(m.querySelector('.barline')) }; }), lead: all('.lead', up).map(X), dlead: all('.lead', d).map(X), clef: all('.clef', d).map(X),
          drum: all('.meas', d).map(function (m) { return { bar: X(m.querySelector('.barline')), hits: all('.hit', m).map(function (h) { return [h.getAttribute('class').replace('hit ', ''), X(h.querySelector('.xh, .head')), X(h.querySelector('.stem'))]; }) }; }) }; }), side: document.documentElement.scrollWidth - document.documentElement.clientWidth }); })()`));
      high('side', r.side, where); let i = 0; rows += r.rows.length;
      for (const row of r.rows) { if (row.up !== 'scrow' || row.chord.length !== row.drum.length) changed.push(`${where}: rows`); clefs += row.clef.length; for (const c of row.clef) low('clefLeft', c[0], where);
        if (row.lead.length) { high('clefUnder', Math.max(Math.abs(row.lead[0][0] - row.dlead[0][0]), Math.abs(row.lead[0][1] - row.dlead[0][1])), where); }
        const hats = []; let first = true;
        row.drum.forEach((m, j) => { const c = row.chord[j], n = beats[i++], width = c.box[1] - c.box[0], plan = [...core.csBarHits(n)]; lines++; high('barLine', Math.abs((m.bar[0] + m.bar[1]) / 2 - (c.bar[0] + c.bar[1]) / 2), where); wanted += plan.length;
          for (const v of ['kick', 'snare', 'hihat']) { const got = m.hits.filter((h) => h[0] === v), want = plan.filter((h) => h.voice === v); if (got.length !== want.length) { changed.push(`${where}: ${v}`); continue; }
            got.forEach((h, q) => { hits++; high('beat', Math.abs((h[1][0] + h[1][1]) / 2 - (c.box[0] + (want[q].at + 0.25) / n * width)), where); low('hitToBar', c.bar[0] - Math.max(h[1][1], h[2][1]), where); if (v === 'hihat') hats.push(h[1]); if (v === 'kick' && first && q === 0) low('clefToKick', Math.min(h[1][0], h[2][0]) - row.clef[0][1], where); }); }
          first = false; });
        hats.sort((x, y) => x[0] - y[0]); for (let q = 1; q < hats.length; q++) low('hats', hats[q][0] - hats[q - 1][1], where); }
      // (2026-12-23-1253: a long name's mark for narrow frames is not a difference)
      // what stood there before: the bars, the lanes, the clef lines and the chord staff, the same text and the same place in their row
      const PIECES = `(function () { return JSON.stringify([].map.call(document.querySelectorAll('.srow, .kline, .scrow'), function (e) { var r = e.getBoundingClientRect(); return [e.outerHTML.split('"sym long"').join('"sym"'), r.left, r.width, r.height]; })); })()`; if ((await a.ev(PIECES)) !== (await b.ev(PIECES))) changed.push(`${where}: a piece moved`);
    } }
  const R2 = (x) => Math.round(x * 100) / 100, n = (k) => [R2(worst[k]), at[k] ?? 'everywhere'];
  say('the bar lines of the two staves stand on each other (0 px)', lines > 0 && worst.barLine <= 0.02, { lines, worst: n('barLine') });
  say('every hit is drawn, on its beat (0 px)', hits > 0 && hits === wanted && worst.beat <= 0.02, { hits, wanted, worst: n('beat') });
  say('two hats never touch', worst.hats >= 2 && worst.hats < 99, n('hats')); say('no hit reaches its bar line', worst.hitToBar >= 1.25 && worst.hitToBar < 99, n('hitToBar'));
  say('one percussion clef a row, not cut and clear of the kick', clefs === rows && rows > 0 && worst.clefLeft >= 0 && worst.clefToKick >= 0.5 && worst.clefToKick < 99, { rows, clefs, left: n('clefLeft'), kick: n('clefToKick') });
  say('the lead of the drum line is as wide as the clef and the signature above it', worst.clefUnder <= 0.02, n('clefUnder')); say('nothing sideways', worst.side <= 0, n('side'));
  say('the bars, the lanes and the chord staff are what they were', changed.length === 0, { boards: WIDTHS.length * KEYS.length * BOARDS.length, changed: changed.slice(0, 4) });
}
{ // ---- the heights: every way eight bars fall into rows, the note's text open; one row; the ask ----
  const rowsOf = (beats) => { const out = []; let sum = 99; beats.forEach((x) => { if (sum + x > 8) { out.push([]); sum = 0; } out.at(-1).push(x); sum += x; }); return out; }, seen = new Map();
  for (let i = 0; i < 3 ** 8; i++) { const beats = [...Array(8)].map((_, j) => [1, 2, 4][Math.floor(i / 3 ** j) % 3]), key = rowsOf(beats).map((r) => r[0]).join(''); if (!seen.has(key)) seen.set(key, beats); }
  const H = 'Math.ceil(document.body.getBoundingClientRect().height)', tall = {}, open = {}, was = {}, four = {}; let failed = 0;
  // 2026-12-24-1258 (deliberate): Use a bar and Copy as bar add a row of buttons at some widths. How much higher 1250 made the board is asked of the page as 1253 left it (the undo registry); the tallest state, of the shipped page.
  const LEFT = path.join(OUT, 'as-1253-left-it.html'); fs.writeFileSync(LEFT, undoTo(fs.readFileSync(PAGE, 'utf8'), '1253')); const l = await load(LEFT);
  for (const w of TALL_AT) { await setWidth(a, w); await setWidth(b, w); await setWidth(l, w); tall[w] = open[w] = was[w] = 0;
    for (const k of ['0', '6g']) for (const beats of seen.values()) { const r = JSON.parse(await a.ev(`(function () { ${set(k, beats)} var h = ${H}, was = document.execCommand; document.execCommand = function () { return false; }; document.getElementById('cs-copy').click(); document.execCommand = was; return JSON.stringify([h, ${H}, document.getElementById('cs-notebox').hidden]); })()`)); if (r[2]) failed++; tall[w] = Math.max(tall[w], await l.ev(`(function () { ${set(k, beats)} return ${H}; })()`)); open[w] = Math.max(open[w], r[1]); was[w] = Math.max(was[w], await b.ev(`(function () { ${set(k, beats)} return ${H}; })()`)); }
    four[w] = [await b.ev(`(function () { ${set('0', [4, 4, 4, 4])} return ${H}; })()`), await a.ev(`(function () { ${set('0', [4, 4, 4, 4])} return ${H}; })()`)]; }
  say('a full board is higher by the drum lines (46 px a row), by the button\'s row under 308 px and from 480, and lower by the line the shorter hint saves at some widths', TALL_AT.every((w) => { const more = tall[w] - was[w] - 184; return more >= -17 && more <= (w < 308 || w >= 480 ? 34 : 0); }), { before: was, after: tall }); numbers['four bars of four beats, before and after'] = four; console.log('four bars', JSON.stringify(four));
  const top = Math.max(...Object.values(open)), note = +/circle_to_score\.html\n(\d+)/.exec(fs.readFileSync(path.join(VAULT, 'chord_progressions/drawing a progression on the wheel.md'), 'utf8'))[1];
  l.close();
  // 2026-12-24-1258 (deliberate): the tallest state is now one with a bar of its own loaded (one more line under the text); measure-shared-bar-1258 pins the note to it + 4. Here: the built-in bar's tallest state has its room.
  say('the note gives the board the room of its tallest state, the text open, + 4', failed === 0 && top > 500 && note >= top + 4 && note <= top + 40, { note, tallest: top, open, failed });
}
for (const [w, k, beats, dark, copy] of [[296, '6g', [1, 4, 4, 4, 1, 4, 4, 4], false, false], [360, '0', [4, 4, 4, 4], false, true], [460, '7', [4, 2, 1, 1, 4, 4], true, true], [700, '0', [4, 4, 4, 4], false, false]]) {
  await setWidth(a, w); await a.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] }); await a.ev(set(k, beats) + (copy ? `document.getElementById('cs-copy').click();` : '') + '1'); await sleep(100); await a.shot(path.join(OUT, `line-${k}-${w}${dark ? '-dark' : ''}.png`)); }
errors.push(...JSON.parse(await a.ev('JSON.stringify(window.__err)'))); a.close(); b.close();
{ // ---- the copy, by a real click, in a frame with the plugin's and the site's sandbox flags ----
  const html = fs.readFileSync(PAGE, 'utf8').replace('  mount($("app"), { ask: true });', '  mount($("app"), { ask: true, key: "6g", tempo: 90, bars: [{ seat: { ring: "major", sector: 6 }, beats: 4 }, { seat: { ring: "minor", sector: 6 }, beats: 2 }] });');
  const spy = '<script>addEventListener("copy",function(e){var t=document.getElementById("cs-note");window.__c=t.value.slice(t.selectionStart,t.selectionEnd);e.preventDefault()});addEventListener("click",function(){setTimeout(function(){parent.postMessage({said:document.getElementById("cs-copied").textContent,text:window.__c||""},"*")},200)});addEventListener("load",function(){setTimeout(function(){var r=document.getElementById("cs-copy").getBoundingClientRect();parent.postMessage({x:r.left+r.width/2,y:r.top+r.height/2},"*")},300)});</scr' + 'ipt></body>';
  const host = '<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><iframe id="f" sandbox="allow-scripts" style="border:0;width:700px;height:1900px"></iframe><script>window.got=[];addEventListener("message",function(e){got.push(e.data)});f.src=URL.createObjectURL(new Blob([' + JSON.stringify(html.slice(0, html.lastIndexOf('</body>')) + spy).replaceAll('</script', '<\\/script') + '],{type:"text/html"}))</scr' + 'ipt></body>';
  const p = await openPage({ dir: OUT, width: 700, height: 1900, pageHtml: host }); await sleep(1500); const spot = JSON.parse(await p.ev('JSON.stringify(got.find(function (g) { return g && g.x; }) || null)')); await p.click(spot.x, spot.y); await sleep(600);
  const got = JSON.parse(await p.ev('JSON.stringify(got.find(function (g) { return g && g.said !== undefined; }) || null)')), want = core.csNoteText(core.csBoardData([{ seat: { ring: 'major', sector: 6 }, beats: 4 }, { seat: { ring: 'minor', sector: 6 }, beats: 2 }], core.csKey('6g'), 90, true));
  say('a real click copies the whole text in the sandboxed frame', !!got && got.said === 'Copied. Paste it into a new note.' && got.text === want && want.length > 300, { said: got?.said, characters: got?.text.length }); p.close();
}
verdict['no error on the page'] = errors.length === 0; numbers['no error on the page'] = errors.length; finishMeasure({ tag: '1250', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ numbers, verdict, errors }, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(errors.join('\n')); process.exit(ok ? 0 : 1);
