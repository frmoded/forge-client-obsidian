// 2026-12-22-1229 - the drum voices do not click when a start lands on a whole audio frame. An OFFLINE RENDER in a real Chrome of the page's own csDrumVoice (the page's script run as a module on an OfflineAudioContext), for the BEFORE page and the AFTER page:
// a hat, a snare and a kick started exactly on whole frames (when = k / 44100: 0.5, 1, 1.5, 2 s and two odd frames), and the same voices started off a frame (a control): the first sample at the start frame and the peak of the first 10 ms (441 frames from the start).
// A click is a first sample far above the voice's own onset (the envelope starts at 0.0001 and takes 2 ms to reach csDrumPeak: hat 0.10, snare 0.15, kick 0.25). The verdicts: after, no first sample above 0.001 and no 10 ms peak above the voice's own peak
// plus a margin of 0.1; before, at least one frame-exact start clicks (the sentinel: the check can fail); the off-frame control is quiet before and after; the same renders of the kick are the same before and after (it never clicked: a sine starts at 0).
//   node scripts/dev/drain-run.mjs --cap-min 40 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-click-1229 -- node scripts/dev/measure-drum-click-1229.mjs --dir <vault dir> --before <page file> --after <page file> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const home = (p) => p.replace(/^~/, os.homedir());
const DIR = home(arg('--dir', '')), BEFORE = home(arg('--before', '')), AFTER = home(arg('--after', '')), OUT = home(arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/drum-click-1229')));
if (!DIR || !BEFORE || !AFTER) { console.error('--dir, --before and --after are required'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({});
const SR = 44100, TEN_MS = 441;
// the starts the page really makes: a start on the clock's t0 = 0.05 s plus a whole number of eighth notes at 100 bpm (0.15 s = 6615 frames), summed as the page sums them (a float a hair below or above the whole frame), and a few k / 44100
const FRAME_EXACT = [...Array.from({ length: 40 }, (_, j) => 0.05 + j * 0.15), ...Array.from({ length: 12 }, (_, j) => { let w = 0.05; for (let i = 0; i < j + 1; i++) w += 0.3; return w; }), 22050 / SR, 44100 / SR, 12345 / SR];
const OFF_FRAME = [0.5 + 0.4 / SR, 1 + 0.5 / SR, 2 + 0.6 / SR];
const PEAK = { kick: 0.25, snare: 0.15, hat: 0.1 };

async function render(file) {
  const html = fs.readFileSync(file, 'utf8');
  const page = await openPage({ dir: DIR, width: 700, height: 600, pageHtml: html });
  try {
    await sleep(400);
    const code = JSON.stringify(/<script>([\s\S]*?)<\/script>/.exec(html.slice(html.indexOf('<body')))[1]);
    return await page.ev(`(async function () {
      var module = { exports: {} }; new Function('module', 'document', 'window', ${code})(module, undefined, window); var g = module.exports, out = [];
      var cases = [].concat(${JSON.stringify(FRAME_EXACT)}.map(function (w) { return { w: w, exact: true }; }), ${JSON.stringify(OFF_FRAME)}.map(function (w) { return { w: w, exact: false }; }));
      for (var v of ['hat', 'snare', 'kick']) for (var c of cases) {
        var ctx = new OfflineAudioContext(1, Math.ceil((c.w + 0.4) * ${SR}), ${SR}); g.csDrumVoice(ctx, ctx.destination, v === 'hat' && g.CS_DRUM_VOICES.indexOf('hat') < 0 ? 'hihat' : v, c.w);
        var d = (await ctx.startRendering()).getChannelData(0), n0 = Math.round(c.w * ${SR}), pk = 0, i;
        for (i = n0; i < n0 + ${TEN_MS}; i++) if (Math.abs(d[i]) > pk) pk = Math.abs(d[i]);
        out.push({ voice: v, when: c.w, frame: c.exact ? n0 : null, exact: c.exact, first: Math.abs(d[n0]), before: Math.abs(d[n0 - 1]), peak10: pk });
      }
      return out; })()`);
  } finally { page.close(); }
}
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const B = await render(BEFORE), A = await render(AFTER);
for (const [l, o] of [['before', B], ['after', A]]) console.log(l, JSON.stringify(o.map((x) => [x.voice, x.exact ? x.frame : 'off', r4(x.first), r4(x.peak10)])));
const exact = (o, v) => o.filter((x) => x.voice === v && x.exact), off = (o) => o.filter((x) => !x.exact);
for (const v of ['hat', 'snare']) {
  verdict[`${v}_after_noFirstSampleAbove0_001`] = exact(A, v).every((x) => x.first < 0.001);
  verdict[`${v}_after_first10msPeakWithinTheVoicesOwnPeakPlus0_1`] = exact(A, v).every((x) => x.peak10 <= PEAK[v] + 0.1);
  verdict[`${v}_before_atLeastOneFrameExactStartClicks_sentinel`] = exact(B, v).some((x) => x.first > 0.2);
}
verdict.kick_neverClicked_beforeAndAfter = [...exact(B, 'kick'), ...exact(A, 'kick')].every((x) => x.first < 0.001);
verdict.offFrameControl_quietBeforeAndAfter = [...off(B), ...off(A)].every((x) => x.first < 0.001);
verdict.nothingBeforeTheStartFrame = [...B, ...A].every((x) => x.before < 0.001);
verdict.after_peaksNotLouderThanBefore_exceptTheClick = ['hat', 'snare', 'kick'].every((v) => exact(A, v).every((x, i) => x.peak10 <= Math.max(exact(B, v)[i].peak10, PEAK[v] + 0.1)));
const worst = (o, v) => exact(o, v).reduce((m, x) => (x.first > m.first ? x : m), exact(o, v)[0]);
const rows = (o) => (v) => { const w = worst(o, v), n = exact(o, v).filter((x) => x.first > 0.001).length; return `${n} of ${exact(o, v).length} start with a first sample over 0.001; worst first sample ${r4(w.first)} (frame ${w.frame}), 10 ms peak ${r4(w.peak10)}`; };
const md = ['# 1229: first sample and first-10-ms peak of a voice started on a whole frame (real Chrome, offline render, the page\'s own csDrumVoice)', '',
  `frame-exact starts (${FRAME_EXACT.length} starts, each within a millionth of a frame of a whole frame): first sample / peak of the first 10 ms`, '', '| voice | before | after |', '|---|---|---|',
  ...['hat', 'snare', 'kick'].map((v) => `| ${v} | ${rows(B)(v)} | ${rows(A)(v)} |`), '',
  '', 'the start that clicked before, before and after (first sample, peak of the first 10 ms):', '',
  ...['hat', 'snare'].map((v) => { const f = worst(B, v).frame, b = exact(B, v).find((x) => x.frame === f), a = exact(A, v).find((x) => x.frame === f); return `- ${v}, frame ${f}: before ${r4(b.first)} / ${r4(b.peak10)}, after ${r4(a.first)} / ${r4(a.peak10)}`; }), '',
  `off-frame control (three starts): max first sample before ${r4(Math.max(...off(B).map((x) => x.first)))}, after ${r4(Math.max(...off(A).map((x) => x.first)))}`];
fs.writeFileSync(path.join(OUT, 'drum-click.md'), md.join('\n') + '\n'); console.log(md.join('\n'));
const failed = Object.entries(verdict).filter(([, v]) => v !== true).map(([k]) => k);
if (failed.length) console.log('FALSE verdicts:\n' + failed.join('\n'));
fs.writeFileSync(path.join(OUT, 'verdicts.json'), JSON.stringify({ before: B, after: A, verdict }, null, 1));
process.exit(failed.length ? 1 : 0);
