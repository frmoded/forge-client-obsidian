// 2026-12-23-1249 - do the four instruments of the two triad pages SOUND different? No ears: real headless Chrome, the pages' own buttons pressed with real mouse events, the page's AudioContext replaced by an OfflineAudioContext, so what is read is the sound the page makes, sample by sample.
// Per instrument, for the C major triad: the peak, the time the level takes to fall 30 dB for good (as the page plays it, 1.8 s and then the mute; and left to ring, the same page with its 1.8 s made 9), the spectral centroid of the first half second; and for each button when every note starts and at what pitch.
// The control: the same renders of the pages BEFORE 1249 (--before <dir>), where all four must be the same samples (to 1e-5). A piano and a guitar are close in centroid and in decay, so the overtones of one note are compared too. A verdict names its number (standing answer 3).
//   node scripts/dev/drain-run.mjs --cap-min 10 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1249 -- node scripts/dev/measure-triad-voices-1249.mjs --before <dir of the vault at 0.11.239> [--vault <dir>] [--out <dir>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { finishMeasure } from './probe-errors-core.mjs';
import { pagePath } from './retired-pages.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve((i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const VAULT = arg('--vault', '~/projects/music-theory'), BEFORE = arg('--before', '~/.forge-mem-evidence/1249/before'), OUT = arg('--out', '~/.forge-mem-evidence/1249/measure');
fs.mkdirSync(OUT, { recursive: true });
const verdict = {}, numbers = {}, errors = []; countVerdicts(() => verdict);
const say = (name, ok, n) => { numbers[name] = n; verdict[name] = ok; console.log(`${ok ? 'true  ' : 'FALSE '} ${name}: ${JSON.stringify(n)}`); };
const PAGES = ['triads/resources/html/triad_from_a_scale.html', 'triads/resources/html/triad_from_a_scale_by_degree.html'], INST = ['piano', 'guitar', 'mandolin', 'lute'], SECONDS = 10;
const HOOK = `<script>window.__err = []; window.addEventListener('error', function (e) { window.__err.push(e.message); }); window.__starts = [];
(function () { var s = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (t) { window.__starts.push([t, this.frequency.value]); return s.call(this, t); }; })();
window.AudioContext = function () { var c = new OfflineAudioContext(1, 44100 * ${SECONDS}, 44100); c.close = function () {}; window.__ctx = c; return c; };
window.__read = async function () {
  var x = (await window.__ctx.startRendering()).getChannelData(0), sr = 44100, peak = 0, i, k; for (i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  var W = 882, env = []; for (i = 0; i + W <= x.length; i += W) { var e = 0; for (k = 0; k < W; k++) e += x[i + k] * x[i + k]; env.push(Math.sqrt(e / W)); }                 // 20 ms windows
  var top = Math.max.apply(null, env), at = env.indexOf(top), last = at; for (i = at; i < env.length; i++) if (env[i] >= top * Math.pow(10, -30 / 20)) last = i;
  var N = 32768, re = new Float64Array(N), im = new Float64Array(N), from = Math.round(0.05 * sr), L = Math.round(0.5 * sr); for (i = 0; i < L; i++) re[i] = x[from + i] * (0.5 + 0.5 * Math.cos(Math.PI * i / L));   // the first half second, faded out
  for (var j = 0, a = 1; a < N; a++) { var bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (a < j) { var t = re[a]; re[a] = re[j]; re[j] = t; } }
  for (var len = 2; len <= N; len <<= 1) { var w = -2 * Math.PI / len; for (i = 0; i < N; i += len) for (k = 0; k < len / 2; k++) { var c = Math.cos(w * k), s = Math.sin(w * k), p = i + k, q = p + len / 2, r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c; re[q] = re[p] - r; im[q] = im[p] - m; re[p] += r; im[p] += m; } }
  var sum = 0, wsum = 0; for (i = 1; i < N / 2; i++) { var P = re[i] * re[i] + im[i] * im[i]; sum += P; wsum += P * i * sr / N; }
  // one note alone (C4: the first 0.4 s of an arpeggio): the level of its first ten partials against the strongest, dB, floor -60; and how long the level takes to its top, ms
  var S = 32768, rr = 0, parts = [], f0 = 440 * Math.pow(2, -9 / 12), a0 = Math.round(0.1 * sr), n0 = Math.round(0.35 * sr);
  for (var n = 1; n <= 10; n++) { var best = 0; for (var q0 = -6; q0 <= 30; q0++) { var w0 = 2 * Math.PI * (n * f0 + q0) / sr, cr = 0, ci = 0; for (i = 0; i < n0; i++) { var h0 = x[a0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n0)); cr += h0 * Math.cos(w0 * i); ci += h0 * Math.sin(w0 * i); } best = Math.max(best, cr * cr + ci * ci); } parts.push(best); }
  var pm = Math.max.apply(null, parts); parts = parts.map(function (v) { return Math.max(-60, 10 * Math.log10(v / pm)); });
  var on0 = Math.round(0.05 * sr), U = 88, tops = []; for (i = 0; i < 400 * sr / 1000 / U; i++) { var mx = 0; for (k = 0; k < U; k++) mx = Math.max(mx, Math.abs(x[on0 + i * U + k])); tops.push(mx); } var mt = Math.max.apply(null, tops), rise = tops.findIndex(function (v) { return v >= 0.9 * mt; }) * U / sr * 1000;
  window.__x = x; return { partials: parts, rise: rise, peak: peak, decay: (last - at) * 0.02, centroid: wsum / sum, samples: x.length };
};</script>`;
const page = await openPage({ dir: OUT, width: 700, height: 700, pageHtml: '<p>start</p>', routes: Object.fromEntries([['now', VAULT], ['was', BEFORE]].flatMap(([tag, root]) => PAGES.flatMap((f, i) => ['', 'long'].map((long) => {
  let h = fs.readFileSync(pagePath(path.join(root, f)), 'utf8'); if (long) { const n = h.replace('var TOGETHER_LEN = 1.8;', 'var TOGETHER_LEN = 9;'); if (n === h) throw new Error('TOGETHER_LEN was not found'); h = n; }
  h = h.replace('<script>', () => HOOK + '<script>'); return [`GET /${tag}${i}${long}.html`, (q, a) => { a.writeHead(200, { 'content-type': 'text/html' }); a.end(h); }]; })))) });
const origin = await page.ev('location.origin'), json = async (js) => JSON.parse(await page.ev(`(async function () { return JSON.stringify(await (${js})); })()`));
const load = async (p) => { await page.send('Page.navigate', { url: `${origin}/${p}.html` }); for (let k = 0; k < 80; k++) { await sleep(25); if (await page.ev(`location.pathname === '/${p}.html' && !!window.__tp && document.readyState === 'complete'`)) return; } throw new Error(`${p} did not load`); };
const press = async (id) => { const c = await json(`(function () { var b = document.getElementById('${id}').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`); await page.click(c[0], c[1]); await sleep(30); };
const pick = (id, v) => page.ev(`(function () { var s = document.getElementById('${id}'); if (!s) return; s.value = '${v}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const render = async (inst, button) => { await pick('degree', '0'); await pick('instrument', inst); await page.ev('window.__starts.length = 0; window.__ctx = null; 1'); await press(button);
  const starts = await json('window.__starts'), r = await json('window.__read()'), t0 = Math.min(...starts.map((s) => s[0])), at = {}; for (const [t, hz] of starts) (at[(t - t0).toFixed(2)] ??= []).push(hz);
  return { ...r, oscillators: starts.length, times: Object.keys(at).map(Number).sort((a, b) => a - b), at }; };
const r2 = (n) => Math.round(n * 100) / 100, HZ = [60, 64, 67].map((m) => 440 * 2 ** ((m - 69) / 12)), near = (a, b, c = 4) => Math.abs(1200 * Math.log2(a / b)) <= c, apart = (a, b) => Math.max(a, b) / Math.min(a, b) - 1;

for (let i = 0; i < 2; i++) {
  const name = path.basename(PAGES[i], '.html'), table = {}, shape = {};
  for (const inst of INST) {
    await load(`now${i}`); const tog = await render(inst, 'tog'), arp = await render(inst, 'arp'); await load(`now${i}long`); const ring = await render(inst, 'tog');
    table[inst] = { peakTogether: r2(tog.peak), peakArpeggio: r2(arp.peak), decay30dB_asPlayed_s: r2(tog.decay), decay30dB_leftToRing_s: r2(ring.decay), centroid_Hz: Math.round(tog.centroid), oscillators: tog.oscillators, rise_ms: Math.round(arp.rise) }; shape[inst] = arp.partials.map((v) => Math.round(v * 10) / 10);
    say(`${name} ${inst}: Arpeggio starts C4, E4, G4 at 0, 0.45, 0.9 s; Together all three at 0`, JSON.stringify(arp.times) === '[0,0.45,0.9]' && JSON.stringify(tog.times) === '[0]' && arp.times.every((t, k) => near(Math.min(...arp.at[t.toFixed(2)]), HZ[k])) && HZ.every((h) => tog.at['0.00'].some((x) => near(x, h))),
      { arpeggio: arp.times.map((t) => [t, r2(Math.min(...arp.at[t.toFixed(2)]))]), together: tog.times });
  }
  console.table(table);
  say(`${name}: every instrument is heard and none clips`, INST.every((k) => [table[k].peakTogether, table[k].peakArpeggio].every((p) => p > 0.03 && p < 0.95)), INST.map((k) => [k, table[k].peakTogether, table[k].peakArpeggio]));
  const diff = (a, b) => ({ centroid: Math.round(apart(table[a].centroid_Hz, table[b].centroid_Hz) * 100), decay: Math.round(apart(table[a].decay30dB_leftToRing_s, table[b].decay30dB_leftToRing_s) * 100), overtones_dB: dB(a, b) });
  const dB = (a, b) => Math.round(Math.sqrt(shape[a].reduce((t, v, k) => t + (v - shape[b][k]) ** 2, 0) / 10) * 10) / 10;   // how far apart the two notes' overtones are: root mean square over ten partials
  numbers[`${name} overtones of C4, dB`] = shape; console.log(JSON.stringify(shape));
  const pairs = INST.flatMap((a, k) => INST.slice(k + 1).map((b) => [`${a} and ${b}`, diff(a, b)]));
  say(`${name}: the piano and each plucked instrument are at least 25 % apart in centroid or in decay, or 3 dB in their overtones`, pairs.filter(([n]) => n.startsWith('piano')).every(([, d]) => d.centroid >= 25 || d.decay >= 25 || d.overtones_dB >= 3), Object.fromEntries(pairs.filter(([n]) => n.startsWith('piano'))));
  say(`${name}: the three plucked instruments are at least 15 % apart from each other in centroid or in decay`, pairs.filter(([n]) => !n.startsWith('piano')).every(([, d]) => d.centroid >= 15 || d.decay >= 15), Object.fromEntries(pairs.filter(([n]) => !n.startsWith('piano'))));
  numbers[`${name} table`] = table;
  // the control and the no-harm check: before 1249 all four are the same samples; the piano of today is the piano of before, sample by sample
  const same = {}; for (const tag of ['was', 'now']) { await load(`${tag}${i}`); await render('piano', 'tog'); await page.ev('window.__p = window.__x; 1'); same[tag] = {}; for (const inst of INST.slice(1)) { await render(inst, 'tog'); same[tag][inst] = await page.ev('(function () { var m = 0; for (var i = 0; i < window.__x.length; i++) m = Math.max(m, Math.abs(window.__x[i] - window.__p[i])); return m; })()'); } }
  say(`${name}: control, before 1249 the four instruments are the same samples; now none is the piano`, Object.values(same.was).every((d) => d < 1e-5) && Object.values(same.now).every((d) => d > 0.05), same);
  // two renders of the same page differ by about 1e-7 (Chrome adds the oscillators in no fixed order), so "the same" is under 1e-5 of full scale
  const wave = async (tag) => { await load(`${tag}${i}`); await render('piano', 'arp'); return json('Array.from(window.__x.slice(0, 44100 * 2))'); };
  const a = await wave('was'), b = await wave('now'), most = a.reduce((m, v, k) => Math.max(m, Math.abs(v - b[k])), 0); say(`${name}: the piano is unchanged, sample by sample (under 1e-5)`, a.length === 88200 && Math.max(...a) > 0.1 && most < 1e-5, { samples: a.length, most }); errors.push(...await json('window.__err'));
}
say('no error on either page', errors.length === 0, errors.length); page.close();
finishMeasure({ tag: 'triad-voices-1249', verdict, numbers, errors });
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers, errors }, null, 1)); process.exitCode = Object.values(verdict).every((v) => v === true) ? 0 : 1;
