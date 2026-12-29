// 2026-12-21-1226a - the drum lane a little louder: DRUM_LEVEL 0.3 to 0.5 in circle_to_score.html. An OFFLINE RENDER in a real Chrome (an OfflineAudioContext stands in for the page's AudioContext, so the page's own piano voices, its own soft
// limiter (threshold -10 dB, ratio 12) and its own drum voices make the samples): C F G C at 100 bpm, Block comping, four bars of four beats. Rendered for the BEFORE page and the AFTER page:
//   kit alone  (csDrumVoice of the page's own code on a fresh offline context): raw, and through a copy of the page's soft limiter,
//   piano alone (the page's Play with the Drums button off),
//   kit plus piano (the page's Play with Drums on).
// Peak and RMS (over the first 9.6 s, the four bars) of each. The verdicts: the kit's raw peak grew by 20 log10(0.5 / 0.3) = 4.44 dB (within 0.1), the piano alone is unchanged, the limited peak of kit plus piano stays under 0.9 (the prompt's stop line),
// the sound of the piano alone is bit for bit the same before and after, and a sentinel (a render with no kit differs from one with it) proves the check can fail.
//   node scripts/dev/drain-run.mjs --cap-min 40 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-drum-level-1226a.mjs --dir <vault dir> --before <page file> --after <page file> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const home = (p) => p.replace(/^~/, os.homedir());
const DIR = home(arg('--dir', '')), BEFORE = home(arg('--before', '')), AFTER = home(arg('--after', '')), OUT = home(arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/drum-level-1226a')));
if (!DIR || !BEFORE || !AFTER) { console.error('--dir, --before and --after are required'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({});
// A start time that falls within float error of a frame boundary makes Chrome play the first samples of a noise voice at the gain parameter's default 1 (a one-frame click of about 0.5 on a hat, 0.9 on a snare, found while measuring: the same click
// before and after, independent of DRUM_LEVEL). The real clock is never that exact, so the render's clock starts at 0.0123 s (the page's t0 = 0.0623 s = frame 2747.4, and every hit is a whole number of frames after it): no click.
const SR = 44100, SECONDS = 14, MEASURED = 9.6;
const PRELUDE = `<script>window.__ctxs = []; window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, ${SR * SECONDS}, ${SR}); window.__ctxs.push(this); } get currentTime() { return 0.0123; } resume() { return Promise.resolve(); } close() { return Promise.resolve(); } };</script>\n`;
const STATS = `function (buf) { var n = Math.floor(${SR * MEASURED}), pk = 0, ss = 0, c, i, d; for (c = 0; c < buf.numberOfChannels; c++) { d = buf.getChannelData(c); for (i = 0; i < n; i++) { var a = Math.abs(d[i]); if (a > pk) pk = a; ss += d[i] * d[i]; } } return { peak: pk, rms: Math.sqrt(ss / (n * buf.numberOfChannels)) }; }`;

async function render(file, mode) {
  const html = fs.readFileSync(file, 'utf8'), withHook = html.replace('<script>', PRELUDE + '<script>');
  const page = await openPage({ dir: DIR, width: 700, height: 1300, pageHtml: withHook });
  try {
    await sleep(500);
    const press = (sel) => page.ev(`(function () { var e = document.querySelector(${JSON.stringify(sel)}); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; })()`);
    for (const [ring, k] of [['major', 0], ['major', 11], ['major', 1], ['major', 0]]) await press(`#cs-wheel g.seg.${ring}[data-sector="${k}"]`);
    const tempo = await page.ev(`document.getElementById('cs-tempo').value`), block = await page.ev(`document.querySelector('.cmp[data-k="block"]').getAttribute('aria-pressed')`);
    const bars = await page.ev(`[...document.querySelectorAll('.cell .sym, .cell .symbol')].map(function (e) { return e.textContent; }).join(' ')`);
    if (mode === 'kit') {
      const code = JSON.stringify(/<script>([\s\S]*?)<\/script>/.exec(html.slice(html.indexOf('<body')))[1]);
      return { tempo, block, bars, ...(await page.ev(`(async function () {
        var module = { exports: {} }; new Function('module', 'document', 'window', ${code})(module, undefined, window); var g = module.exports, stats = ${STATS};
        var plan = g.csDrumPlan([{ seat: { ring: 'major', sector: 0 }, beats: 4 }, { seat: { ring: 'major', sector: 11 }, beats: 4 }, { seat: { ring: 'major', sector: 1 }, beats: 4 }, { seat: { ring: 'major', sector: 0 }, beats: 4 }]), spb = 60 / 100, out = {};
        for (var limited = 0; limited < 2; limited++) {
          var ctx = new OfflineAudioContext(2, ${SR * SECONDS}, ${SR}), dest = ctx.destination;
          if (limited) { var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 12; comp.attack.value = 0.002; comp.release.value = 0.12; comp.connect(ctx.destination); dest = comp; }
          plan.forEach(function (h) { g.csDrumVoice(ctx, dest, h.voice, 0.0623 + h.at * spb); });
          out[limited ? 'kitLimited' : 'kitRaw'] = stats(await ctx.startRendering());
        }
        out.drumLevel = g.DRUM_LEVEL; out.hits = plan.length; return out; })()`)) };
    }
    if (mode === 'piano') await press('#cs-drums');
    const drums = await page.ev(`document.getElementById('cs-drums').getAttribute('aria-pressed')`);
    await press('#cs-play'); await sleep(300);
    const n = await page.ev(`window.__ctxs.length`);
    const res = await page.ev(`(async function () { var ctx = window.__ctxs[window.__ctxs.length - 1], stats = ${STATS}; return stats(await ctx.startRendering()); })()`);
    return { tempo, block, bars, drums, contexts: n, ...res };
  } finally { page.close(); }
}

const db = (a, b) => 20 * Math.log10(a / b), r4 = (x) => Math.round(x * 1e4) / 1e4;
const out = {};
for (const [label, file] of [['before', BEFORE], ['after', AFTER]]) {
  out[label] = { kit: await render(file, 'kit'), piano: await render(file, 'piano'), mix: await render(file, 'mix') };
  console.log(label, JSON.stringify(out[label]));
}
const B = out.before, A = out.after;
verdict.setupIsCFGC100Block = [B, A].every((o) => ['kit', 'piano', 'mix'].every((m) => o[m].tempo === '100' && o[m].block === 'true' && o[m].bars.replace(/\s+/g, '') === 'CFGC'));
verdict.drumLevelBeforeIs0_3 = B.kit.drumLevel === 0.3; verdict.drumLevelAfterIs0_5 = A.kit.drumLevel === 0.5;
verdict.kitHitsAre8Kicks8Snares32Hats = B.kit.hits === 48 && A.kit.hits === 48;
verdict.kitRawPeakGrewBy4_44dB = Math.abs(db(A.kit.kitRaw.peak, B.kit.kitRaw.peak) - 4.437) < 0.1;
verdict.kitRawRmsGrewBetween3_9And4_5dB = db(A.kit.kitRaw.rms, B.kit.kitRaw.rms) > 3.9 && db(A.kit.kitRaw.rms, B.kit.kitRaw.rms) < 4.5;   // (not exactly 4.44: every voice's envelope falls to the same 0.0001, so a louder hit falls faster)
verdict.pianoAloneUnchanged = Math.abs(B.piano.peak - A.piano.peak) < 1e-6 && Math.abs(B.piano.rms - A.piano.rms) < 1e-6 && B.piano.drums === 'false' && A.piano.drums === 'false';
verdict.mixDrumsWereOn = B.mix.drums === 'true' && A.mix.drums === 'true';
verdict.mixLimitedPeakUnder0_9_after = A.mix.peak < 0.9; verdict.mixLimitedPeakUnder0_9_before = B.mix.peak < 0.9;
verdict.mixLouderAfterThanBefore = A.mix.peak > B.mix.peak && A.mix.rms > B.mix.rms;
verdict.sentinel_aRenderWithoutTheKitDiffersFromOneWith = B.piano.rms !== B.mix.rms && A.piano.rms !== A.mix.rms;
const row = (o) => `${r4(o.peak)} | ${r4(o.rms)}`;
const md = ['# 1226a: offline render, C F G C at 100 bpm, Block comping (real Chrome, the page\'s own voices and limiter)', '', '| render | peak before | RMS before | peak after | RMS after | change of RMS (dB) |', '|---|---|---|---|---|---|',
  `| kit alone, raw | ${row(B.kit.kitRaw)} | ${row(A.kit.kitRaw)} | ${r4(db(A.kit.kitRaw.rms, B.kit.kitRaw.rms))} |`,
  `| kit alone, through the page's soft limiter | ${row(B.kit.kitLimited)} | ${row(A.kit.kitLimited)} | ${r4(db(A.kit.kitLimited.rms, B.kit.kitLimited.rms))} |`,
  `| piano alone (Drums off) | ${row(B.piano)} | ${row(A.piano)} | ${r4(db(A.piano.rms, B.piano.rms))} |`,
  `| kit plus piano (Drums on) | ${row(B.mix)} | ${row(A.mix)} | ${r4(db(A.mix.rms, B.mix.rms))} |`, '',
  `Kit's share of the mix: the limited peak moved by ${r4(B.mix.peak - B.piano.peak)} before and ${r4(A.mix.peak - A.piano.peak)} after (the page's comment says 0.025 and 0.042).`];
fs.writeFileSync(path.join(OUT, 'drum-level.md'), md.join('\n') + '\n'); console.log(md.join('\n'));
const failed = Object.entries(verdict).filter(([, v]) => v !== true).map(([k]) => k);
if (failed.length) console.log('FALSE verdicts:\n' + failed.join('\n'));
fs.writeFileSync(path.join(OUT, 'verdicts.json'), JSON.stringify({ out, verdict }, null, 1));
process.exit(failed.length ? 1 : 0);
