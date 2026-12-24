// 2026-12-24-1281 (goal a, stage a3): the score a sentence makes, on the playground's own score view, in REAL headless Chrome. The REAL plugin over the REAL engine makes the result in Node (Forge, then Run, on "Make a score of [[lane]] with [[bar]] as the drums, N times."); the REAL Forge panel
// (output-view.ts, Verovio, the player) shows it at the panel's widths, and the notes of the bar that plays are lit.
//   node scripts/dev/drain-run.mjs --cap-min 20 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure-1281 -- node scripts/dev/measure-lane-score-1281.ts --out <dir>          (<dir> holds app.css, which browser-proof.mjs takes from Obsidian)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { rig, said } from '../../src/test-support/lane-sentence-rig-1281.ts';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';

const i = process.argv.indexOf('--out'); if (i < 0) { console.error('missing --out'); process.exit(2); }
const OUT = path.resolve(process.argv[i + 1].replace(/^~/, os.homedir())), ROOT = path.resolve(import.meta.dirname, '../..');
const verdict: Record<string, boolean> = countVerdicts({}), numbers: Record<string, unknown> = {}, say = (k: string, n: unknown, ok: boolean): void => { numbers[k] = n; verdict[k] = !!ok; };
const SONGS = { lane_001: [16, 4, 'four'], lane_002: [20, 2, 'two'], lane_003: [4, 3, '3'] } as const;          // the beats to the bar line, the times, the word
const results: Record<string, any> = {}, r = await rig();
try { for (const [name, [, , word]] of Object.entries(SONGS)) { const p = `song_${name}.md`; await r.w.plugin.target.app.vault.create(p, said(`Make a score of [[${name}]] with [[bar_001]] as the drums, ${word} times.`)); await r.forge(p); results[name] = (await r.run(p))[0][3]; } } finally { r.w.done(); }
execFileSync('node', [path.join(ROOT, 'scripts/dev/browser/build.mjs')], { cwd: ROOT, env: { ...process.env, OUT: path.join(OUT, 'harness-panel.js'), EDITION: 'music', ENTRY: 'entry-panel.ts' } });
fs.copyFileSync(path.join(ROOT, 'styles.css'), path.join(OUT, 'plugin-styles.css')); fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results));
const html = `<!doctype html><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0;overflow:auto}</style><body class="theme-light mod-macos"><div id=root></div>
<script>window.__errors=[];const _e=console.error;console.error=(...a)=>{window.__errors.push(a.map(x=>x&&x.stack||String(x)).join(' ').slice(0,300));_e(...a)};window.onerror=(m)=>{window.__errors.push(String(m))}</script><script src="harness-panel.js"></script></body>`;
const p = await openPage({ dir: OUT, width: 940, height: 1000, pageHtml: html });
try {
  const mount = async (name: string, width: number): Promise<void> => {
    await p.ev(`(async () => { const root = document.getElementById('root'); root.style.width = '${width}px'; const all = await (await fetch('results.json')).json(); const lab = window.__panelLab.build(root); const leaf = await lab.openPanelByGesture(); leaf.view.append('song_${name}', '', all['${name}']); })()`);
    for (let w = 0; w < 20000 && !(await p.ev(`!!document.querySelector('.forge-output-score svg g.measure')`)); w += 100) await sleep(100); await sleep(400);
  };
  const seen: any[] = [];
  for (const width of [280, 340, 460, 700, 900]) for (const [name, [beats, times]] of Object.entries(SONGS)) {
    await mount(name, width);
    seen.push({ name, width, bars: (beats / 4) * times, ...(await p.ev(`(() => { const box = document.querySelector('.forge-output-score'), svg = [...box.querySelectorAll('svg')].filter((s) => s.querySelector('g.measure')), b = document.getElementById('root').getBoundingClientRect(), s = svg[0].getBoundingClientRect(); return { drawn: new Set(svg.flatMap((x) => [...x.querySelectorAll('g.measure')].map((g) => g.id))).size, chords: box.querySelectorAll('g.chord').length, wide: Math.round(s.width), out: Math.round(Math.max(0, document.documentElement.scrollWidth - innerWidth)), past: Math.round(Math.max(0, box.getBoundingClientRect().right - b.right)) }; })()`)) });
  }
  numbers.seats = seen; say('every bar is engraved (3 songs, 5 widths)', seen.filter((s) => s.drawn !== s.bars).length, seen.every((s) => s.drawn === s.bars && s.chords > 0)); say('nothing stands past the panel', Math.max(...seen.map((s) => Math.max(s.out, s.past))), seen.every((s) => s.out === 0 && s.past === 0));
  await mount('lane_001', 460); await p.shot(path.join(OUT, 'song-460.png'), { x: 0, y: 0, width: 480, height: 900 });
  numbers.player = await p.ev(`(async () => { const pl = document.querySelector('midi-player'); for (let i = 0; i < 100 && !pl.noteSequence; i++) await new Promise((ok) => setTimeout(ok, 100)); const n = pl.noteSequence; return { notes: n.notes.length, drums: n.notes.filter((x) => x.isDrum).length, keys: [...new Set(n.notes.filter((x) => x.isDrum).map((x) => x.pitch))].sort(), programs: [...new Set(n.notes.filter((x) => !x.isDrum).map((x) => x.program || 0))], tempos: [...new Set(n.tempos.map((t) => Math.round(t.qpm)))], first: Math.min(...n.notes.map((x) => x.startTime)), last: Math.max(...n.notes.map((x) => x.startTime)) }; })()`);
  const n = numbers.player as any; say('the player holds the song: 48 piano notes, 192 drum hits on 35, 38, 42, tempo 90', n, n.notes - n.drums === 48 && n.drums === 192 && String(n.keys) === '35,38,42' && String(n.programs) === '0' && String(n.tempos) === '90');
  // The headless page has no sounds (as every older measure of the player: the sound font does not load there), so the clock is set by hand and the follower is asked, bar by bar, which notes it lights. The sound itself is CCQA's.
  const bars = await p.ev(`(async () => {
    const pl = document.querySelector('midi-player'), box = document.querySelector('.forge-output-score'), all = [...box.querySelectorAll('g.measure')], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), out = [];
    window.__t = 0.16; Object.defineProperty(pl, 'currentTime', { get: () => window.__t, configurable: true }); pl.dispatchEvent(new CustomEvent('start'));
    for (let bar = 0; bar < all.length; bar++) { window.__t = 0.15 + bar * 4 * 60 / 90 + 0.05; await sleep(180); const lit = [...box.querySelectorAll('.is-playing')]; out.push({ bar, lit: lit.length, here: lit.filter((e) => all[bar].contains(e)).length }); }
    return out; })()`);
  say('with the clock at each bar, the chord and the drums of that bar are lit, and nothing else', bars, bars.length === 16 && bars.every((b: any) => b.lit >= 3 && b.here === b.lit));
  const errors = await p.ev('window.__errors'), real = errors.filter((e: string) => !/^\[forge-player\] sounds could not be loaded/.test(e)); say('no error on the page (but the sounds this page cannot load)', { other: real, sounds: errors.length - real.length }, real.length === 0);
} finally { p.close(); }
fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify({ verdict, numbers }, null, 1)); console.log(JSON.stringify({ verdict, player: numbers.player }, null, 1)); process.exitCode = Object.values(verdict).every(Boolean) ? 0 : 1;
