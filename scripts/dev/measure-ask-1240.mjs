// 2026-12-23-1240 - THE ASK of the Time board ("name the chords", circle_of_fifths/resources/html/circle_to_score.html) in real headless Chrome, on the shipped mount (a sandboxed `allow-scripts` iframe on a Blob URL), with real mouse clicks, at 360 and 700 px, light and dark.
// (1) the board mounted WITHOUT the ask against the page before 1240 (--before): the whole markup of the widget, every element's box, the tab stops and the height are the same in every state looked at. (2) the page as shipped: what the button moves, idle. (3) for the 13 keys, by clicks: the six chords are called Correct, and a wrong chord, a wrong order and too few bars
// each get their sentence; the answers come from a table written here by hand, the seats from the names the wheel draws. (4) the wheel does not move while a question is open, whatever the result says; the texts fit; the tallest state, the ask on and off, and the embed height (tallest + the plugin's 4 px), which does not scroll. A verdict names its number (standing answer 3).
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1240 -- node scripts/dev/measure-ask-1240.mjs --vault <after> --before <before> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { undoTo } from '../../src/test-support/page-undo-registry.ts';
import { finishMeasure, readingChecker, trackProbe } from './probe-errors-core.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve((i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const AFTER = arg('--vault', '~/projects/music-theory'), BEFORE = arg('--before', '~/.forge-mem-evidence/1240/vault-before'), OUT = arg('--out', '~/.forge-mem-evidence/1240/measure');
fs.mkdirSync(OUT, { recursive: true });
const FILE = 'circle_of_fifths/resources/html/circle_to_score.html', ASKS = 'mount($("app"), { ask: true });', PLAIN = 'mount($("app"), {});', verdict = {}, numbers = {}, errors = [];
countVerdicts(() => verdict);
const R = readingChecker(verdict, numbers), js = JSON.stringify;
/** By hand: the picker's id, the key in words, the six chords in words, the seventh step. */
const KEYS = [['0', 'C major', 'C, D, E, F, G, A', 'B'], ['1', 'G major', 'G, A, B, C, D, E', 'F sharp'], ['2', 'D major', 'D, E, F sharp, G, A, B', 'C sharp'], ['3', 'A major', 'A, B, C sharp, D, E, F sharp', 'G sharp'], ['4', 'E major', 'E, F sharp, G sharp, A, B, C sharp', 'D sharp'], ['5', 'B major', 'B, C sharp, D sharp, E, F sharp, G sharp', 'A sharp'],
  ['6', 'F sharp major', 'F sharp, G sharp, A sharp, B, C sharp, D sharp', 'E sharp'], ['6g', 'G flat major', 'G flat, A flat, B flat, C flat, D flat, E flat', 'F'], ['7', 'D flat major', 'D flat, E flat, F, G flat, A flat, B flat', 'C'], ['8', 'A flat major', 'A flat, B flat, C, D flat, E flat, F', 'G'], ['9', 'E flat major', 'E flat, F, G, A flat, B flat, C', 'D'], ['10', 'B flat major', 'B flat, C, D, E flat, F, G', 'A'], ['11', 'F major', 'F, G, A, B flat, C, D', 'E']].map(([id, words, roots, seventh]) => ({ id, words, roots: roots.split(', '), seventh }));
const MINOR = [0, 1, 1, 0, 0, 1], ROMAN = ['I', 'ii', 'iii', 'IV', 'V', 'vi'], COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
// the sector of a chord: its root's place on the line of fifths (F C G D A E B, seven further a sharp, seven back a flat), a minor chord three places back (it sits with its relative major)
const seat = (root, minor) => { const [l, sign] = root.split(' '); return [minor ? 'minor' : 'major', ((('FCGDAEB'.indexOf(l) - 1 + (sign === 'sharp' ? 7 : sign === 'flat' ? -7 : 0) - (minor ? 3 : 0)) % 12) + 12) % 12]; };
const INSTRUMENT = `<script>(function () {
  window.addEventListener('error', function (e) { parent.postMessage({ err: String(e.message) }, '*'); });
  var ce = console.error; console.error = function () { parent.postMessage({ err: 'console.error ' + [].join.call(arguments, ' ') }, '*'); return ce.apply(console, arguments); };
  window.addEventListener('message', function (e) { if (e.data && e.data.q) { var r; try { r = (0, eval)(e.data.q); } catch (x) { r = 'ERR ' + x; } parent.postMessage({ a: e.data.id, r: r }, '*'); } });
})();</script>
`;
async function mount(vault, width, scheme, tag, line) {
  let text = fs.readFileSync(path.join(vault, FILE), 'utf8'); if (line) { if (text.split(ASKS).length !== 2) throw new Error('the page has no mount line with the ask'); text = text.replace(ASKS, line); }
  const served = text.replace('<script>', INSTRUMENT + '<script>');
  const host = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><iframe id="f" sandbox="allow-scripts" style="width:${width}px;height:1700px;border:0;display:block"></iframe><script>
  window.__err = []; window.__ans = {}; var n = 0; window.addEventListener('message', function (e) { var d = e.data || {}; if (d.err) window.__err.push(d.err); if (d.a) window.__ans[d.a] = d.r; });
  window.probe = function (q) { var id = ++n; document.getElementById('f').contentWindow.postMessage({ q: q, id: id }, '*'); return new Promise(function (ok) { var t = setInterval(function () { if (id in window.__ans) { clearInterval(t); ok(window.__ans[id]); } }, 3); }); };
  document.getElementById('f').src = URL.createObjectURL(new Blob([${js(served).replace(/</g, '\\u003c')}], { type: 'text/html' }));</script>`;
  const page = await openPage({ dir: vault, width: width + 20, height: 1720, pageHtml: host });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(700);
  const probe = trackProbe((q) => page.ev(`window.probe(${js(q)})`), errors, () => tag);
  const press = async (sel) => { const r = await probe(`(function () { var b = document.querySelector(${js(sel)}).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`); await page.click(r.x, r.y); await sleep(12); };
  const setKey = (id) => probe(`(function () { var s = document.getElementById('cs-key'); s.value = '${id}'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
    /** A strip by real clicks: [ring, sector, beats] each. */
  const draw = async (bars) => { if (await probe(`!document.getElementById('cs-clear').disabled`)) await press('#cs-clear'); let len = 0; for (const [ring, k, beats] of bars) { if (beats !== len) { await press(`.len[data-n="${beats}"]`); len = beats; } await press(`#cs-wheel g.seg.${ring}[data-sector="${k}"]`); } };
  const height = () => probe('Math.ceil(document.body.getBoundingClientRect().height)');
  return { page, probe, press, setKey, draw, height };
}
// everything a reader or a hand meets: the markup, each element's box, the stops, the height
const ALL = `(function () { var r1 = function (x) { return Math.round(x * 10) / 10; }; return JSON.stringify([document.getElementById('app').innerHTML, [].map.call(document.querySelectorAll('#app *'), function (e) { var b = e.getBoundingClientRect(); return [r1(b.left), r1(b.top), r1(b.width), r1(b.height)].join(); }), [].filter.call(document.querySelectorAll('button, select, input, [tabindex]'), function (e) { return e.tabIndex >= 0 && !e.disabled; }).map(function (e) { return e.id || e.className; }), Math.ceil(document.body.getBoundingClientRect().height)]); })()`;
const TOPS = `JSON.stringify([].filter.call(document.querySelectorAll('.fields button, .fields select, .fields input, .wheelbox'), function (e) { return e.id !== 'cs-ask' && !/^cs-(copy|bar)/.test(e.id) && e.getBoundingClientRect().height > 0; }).map(function (e) { var b = e.getBoundingClientRect(); return [e.id || e.className + e.textContent, Math.round(b.left), Math.round(b.top)]; }))`;
const STOPS = `JSON.stringify([].filter.call(document.querySelectorAll('button, select, input, [tabindex]'), function (e) { return e.tabIndex >= 0 && !e.disabled && !/^cs-(copy|bar)/.test(e.id) && e.getBoundingClientRect().height > 0; }).map(function (e) { return e.id || (e.getAttribute('aria-label') || e.textContent).slice(0, 40); }))`;
const SAYS = `JSON.stringify({ q: document.getElementById('cs-q').textContent, r: document.getElementById('cs-result').textContent, k: document.getElementById('cs-result').className, num: [].map.call(document.querySelectorAll('.num'), function (e) { return e.textContent; }).join(' '), names: [].map.call(document.querySelectorAll('button.bar'), function (e) { return e.getAttribute('aria-label'); }).join('|'), heads: document.querySelectorAll('.sco .head').length, wheel: Math.round(document.querySelector('.wheelbox').getBoundingClientRect().top * 10) / 10, over: ['cs-q', 'cs-result'].map(function (id) { var e = document.getElementById(id); return Math.max(e.scrollWidth - e.clientWidth, 0); }).join(), tall: [].map.call([document.getElementById('cs-q'), document.getElementById('cs-result')], function (e) { return Math.round(e.getBoundingClientRect().height); }) })`;
// 2026-12-23-1250 (deliberate): the page has moved on (a drum line, Copy as note). "Without the ask the page is the page before" is a sentence about 1240's own step, so it is asked of the page as 1240 left it (the undo registry); the ask itself, the texts and the heights are asked of the shipped page. The Copy button is left out of the two lists of controls. 2026-12-24-1258 (deliberate): so are Use a bar, Copy as bar and the bar box's buttons.
const AS_1240 = path.join(OUT, 'as-1240-left-it'); fs.mkdirSync(path.dirname(path.join(AS_1240, FILE)), { recursive: true }); fs.writeFileSync(path.join(AS_1240, FILE), undoTo(fs.readFileSync(path.join(AFTER, FILE), 'utf8'), '1240'));
const CFGC = (n) => [['major', 0, n], ['major', 11, n], ['major', 1, n], ['major', 0, n]], WHEEL8 = [['major', 2, 4], ['minor', 11, 4], ['major', 3, 4], ['minor', 4, 4], ['major', 8, 4], ['minor', 9, 4], ['major', 6, 4], ['minor', 1, 4]];
const TALLEST = [1, 4, 4, 4, 1, 4, 4, 4].map((n) => ['minor', 11, n]);                                              // the tallest board (1238): four rows and a line of its own for the clef
const EMBED = +/circle_to_score\.html\n(\d+)/.exec(fs.readFileSync(path.join(AFTER, 'chord_progressions/drawing a progression on the wheel.md'), 'utf8'))[1];   // the height the note gives the page
const shoot = async (m, name) => { const s = await m.page.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(s.result.data, 'base64')); };
for (const width of [360, 700]) for (const scheme of ['light', 'dark']) {
  const t = `${width}${scheme[0]}`, [b, off, a] = await Promise.all([mount(BEFORE, width, scheme, t + ' before'), mount(AS_1240, width, scheme, t + ' ask off', PLAIN), mount(AFTER, width, scheme, t)]);
  try {
    // (1) without the ask: the page before
    const differs = []; let elements = 0; const h = {};
    const compare = async (what) => { const [x, y] = await Promise.all([b.probe(ALL), off.probe(ALL)]); elements += JSON.parse(x)[1].length; if (x !== y) differs.push(what + ' ' + JSON.parse(x).map((v, i) => (js(v) === js(JSON.parse(y)[i]) ? '' : ['markup', 'boxes', 'stops', 'height'][i])).join('')); };
    const two = (f) => Promise.all([f(b), f(off)]);
    await compare('fresh'); await two((m) => m.draw(CFGC(4))); await compare('C F G C'); await two((m) => m.press('button.bar')); await compare('a bar selected'); await two((m) => m.press('#cs-undo')); await compare('undone');
    for (const id of ['2', '6g']) { await two((m) => m.setKey(id)); await two((m) => m.draw(WHEEL8)); await compare('eight in ' + id); }
    await two((m) => m.press('#cs-drums')); await compare('no drums'); await two((m) => m.press('#cs-drums')); await two((m) => m.press('#cs-score')); await compare('no score'); await two((m) => m.press('#cs-score')); await two((m) => m.draw(TALLEST)); await compare('tallest'); h.tallestAskNotMounted = await off.height();
    R.check(`${t}_askOff_statesThatDifferFromBefore`, differs.join('; '), (v) => v === '', {}); R.check(`${t}_askOff_elementsCompared`, elements, (v) => v > 2000, { atLeast: 1 });
    // (2) the page as shipped, idle
    await b.draw([['major', 0, 4]]); await b.press('#cs-clear'); await b.setKey('0'); const [p, q] = [await b.probe(TOPS), await a.probe(TOPS)].map((x) => JSON.parse(x)); numbers[`${t}_idleMoved`] = q.map((e, i) => [e[0], e[1] - p[i][1], e[2] - p[i][2]]).filter((e) => e[1] || e[2]); h.idle = await a.height(); h.idleBefore = await b.height();
    R.check(`${t}_idle_wheelMovedPx`, q[q.length - 1][2] - p[p.length - 1][2], (v) => v >= 0 && v <= 40, { atLeast: 0 }); { const x = JSON.parse(await a.probe(STOPS)), y = JSON.parse(await b.probe(STOPS)); R.check(`${t}_idle_newTabStops`, x.filter((s) => !y.includes(s)).join(), (v) => v === 'cs-ask', {}); }
    await shoot(a, `idle-${t}`); await a.draw(TALLEST); h.tallestAskIdle = await a.height(); await a.press('#cs-clear');
    // (3) the 13 keys (3 of them in the second scheme of each width)
    await a.press('#cs-ask'); const wrong = [], tops = new Set(), over = []; let asked = 0, most = [0, 0];
    const say = async (what, want, kind) => { const s = JSON.parse(await a.probe(SAYS)); asked++; tops.add(s.wheel); if (s.over !== '0,0') over.push(what + ' ' + s.over); most = [Math.max(most[0], s.tall[0]), Math.max(most[1], s.tall[1])]; if (s.r !== want || s.k !== kind) wrong.push(`${what}: "${s.r}" (${s.k}), not "${want}"`); return s; };
    const strip = async (seats) => { if (await a.probe(`!document.getElementById('cs-clear').disabled`)) await a.press('#cs-clear'); for (const [ring, k] of seats) await a.press(`#cs-wheel g.seg.${ring}[data-sector="${k}"]`); };
    for (const key of scheme === (width === 360 ? 'light' : 'dark') ? KEYS : KEYS.filter((k) => ['2', '6g', '7'].includes(k.id))) {
      const good = key.roots.map((r, i) => seat(r, MINOR[i])), name = (i) => `${key.roots[i]} ${MINOR[i] ? 'minor' : 'major'}`; await a.setKey(key.id);
      let s = await say(`${key.words} open`, '', ''); if (s.q !== `Write the chords on the first six steps of ${key.words}, in order.`) wrong.push(`${key.words} asks "${s.q}"`);
      await strip(good); s = await say(`${key.words} filled`, '', ''); if (s.num !== '? ? ? ? ? ?' || /, (I|ii|iii|IV|V|vi),/.test(s.names) || s.heads !== 18) wrong.push(`${key.words}: ${s.num}, ${s.heads} heads, ${s.names}`);
      await a.press('#cs-check'); s = await say(`${key.words} right`, `Correct: ${ROMAN.join(', ')} of ${key.words}. The seventh chord, vii° (${key.seventh} diminished), has no seat on the wheel.`, 'ok'); if (s.num !== ROMAN.join(' ')) wrong.push(`${key.words}: the lane says ${s.num}`);
      if (key.id === '6g') await shoot(a, `right-${t}`);
      const n = KEYS.indexOf(key) % 6, chord = seat(key.roots[n], !MINOR[n]), bad = good.map((x, i) => (i === n ? chord : x)); await strip(bad); await a.press('#cs-check');   // a wrong chord, at another place in each key: the right root, major for minor
      s = JSON.parse(await a.probe(SAYS)); const head = `Place ${n + 1} should be the chord on ${key.roots[n]}, ${MINOR[n] ? 'minor' : 'major'} (${ROMAN[n]}); you have `; await say(`${key.words} wrong chord`, s.r.startsWith(head) && s.r.endsWith(`${MINOR[n] ? 'major' : 'minor'}.`) ? s.r : head + '…', 'no'); if (key.id === '6g' || key.id === '2') await shoot(a, `wrong-${key.id}-${t}`);
      const o = [...good]; [o[1], o[2]] = [o[2], o[1]]; await strip(o); await a.press('#cs-check'); await say(`${key.words} wrong order`, `The right six chords in the wrong order: start on ${name(0)} and go up the scale one step at a time.`, 'no');
      const few = 1 + (KEYS.indexOf(key) % 5); await strip(good.slice(0, few)); await a.press('#cs-check'); await say(`${key.words} ${few} bars`, `Six chords, one for each of the first six steps: you have ${COUNT[few]}.`, 'no');
      await a.press('#cs-show'); await say(`${key.words} answer`, `The answer: ${key.roots.map((_, i) => name(i)).join(', ')}. The seventh chord, vii° (${key.seventh} diminished), has no seat on the wheel.`, ''); if (key.id === '7') await shoot(a, `answer-${t}`); await a.press('#cs-show');
    }
    R.check(`${t}_asksSentencesRead`, asked, (v) => v === (scheme === (width === 360 ? 'light' : 'dark') ? 13 : 3) * 7, { atLeast: 1 }); R.check(`${t}_wrongSentences`, wrong.slice(0, 4).join('; '), (v) => v === '', {});
    R.check(`${t}_wheelTopsWhileAsking`, tops.size, (v) => v === 1, { atLeast: 1 }); numbers[`${t}_questionAndResultPx`] = most; R.check(`${t}_textCutSideways`, over.join('; '), (v) => v === '', {});
    // (4) heights: the tallest question is six bars in three rows with the clef on a line of its own
    await a.setKey('6g'); await a.draw(TALLEST.slice(0, 6)); await a.press('#cs-check'); h.tallestAsking = await a.height(); await a.press('#cs-show'); h.answerShown = await a.height(); await a.press('#cs-show');
    await a.press('#cs-ask'); await a.draw(TALLEST); await a.setKey('6g'); const embed = Math.max(h.tallestAsking, h.answerShown, h.tallestAskIdle) + 4; numbers[`${t}_heights`] = h; numbers[`${t}_embed`] = embed; R.check(`${t}_embedHeightPx`, embed, (v) => v <= EMBED, { atLeast: 300 });
    await a.page.ev(`document.getElementById('f').style.height = '${embed}px'`); await sleep(80); R.check(`${t}_scrollsInItsEmbedHeightPx`, await a.probe('document.documentElement.scrollHeight - document.documentElement.clientHeight'), (v) => v <= 0, { atLeast: 0 }); R.check(`${t}_sidewaysScrollPx`, await a.probe('document.documentElement.scrollWidth - document.documentElement.clientWidth'), (v) => v <= 0, { atLeast: 0 });
    let errs = 0; for (const m of [a, b, off]) errs += (await m.page.ev('window.__err.slice()')).length; R.check(`${t}_pageErrors`, errs, (v) => v === 0, { atLeast: 0 });
  } finally { a.page.close(); b.page.close(); off.page.close(); }
}
finishMeasure({ tag: 'ask-1240', verdict, numbers, errors });
console.log(js(numbers)); console.log(js(verdict, null, 1));
const ok = Object.values(verdict).every((v) => v === true); console.log(`${Object.keys(verdict).length} verdicts, ${ok ? 'all true' : 'NOT all true'}; shots in ${OUT}`); process.exit(ok ? 0 : 1);
