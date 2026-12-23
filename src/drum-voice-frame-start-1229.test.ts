// 2026-12-22-1229: the drum voices do not click when a start lands on a whole audio frame. The finding of 1226a: a voice whose start time `when` is within float error of a whole frame of the audio clock plays its first samples BEFORE the gain's first
// event takes hold, at the gain parameter's DEFAULT value 1 (a GainNode's gain is 1 until an event says otherwise): the hat's noise at about 0.56 and the snare's at about 0.88 for one frame, independent of DRUM_LEVEL. The fix is one line in csDrumVoice: the
// output gain is set to 0 at `when - 0.001`, before its own ramp. Here the voice is built on a fake audio context that keeps the automation of every gain and can say what a gain is at an instant (the Web Audio rules for set / linear / exponential events and the default 1),
// and the level of a voice's first samples is the product of the gains on its path to the destination at the instant just before `when` (float error is a nanosecond, not a millisecond): it must be inaudible, below 0.001 (-60 dBFS, a thousandth of the full scale,
// next to a kit that peaks at 0.25). The real render in Chrome (first 10 ms of a hat and a snare at a frame-exact start, before and after): scripts/dev/measure-drum-click-1229.mjs.
// 2026-12-23-1250 (deliberate): the hat's name is the engine's now, hihat (it was hat); the voice is the same.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { undoThrough } from './test-support/page-undo-registry.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const HTML = buildCircleToScore(BUNDLE);
const raw: any = pureOf(/<script>([\s\S]*?)<\/script>/.exec(HTML)![1]);
type Ev = ['set' | 'lin' | 'exp', number, number];
/** The value of an AudioParam at time t, by the Web Audio rules for the three events the voices use; before the first event it is the default. */
function valueAt(events: Ev[], t: number, dflt: number): number {
  const ev = [...events].sort((a, b) => a[2] - b[2]);
  if (!ev.length || t < ev[0][2]) return dflt;
  let prev: { v: number; t: number } = { v: dflt, t: 0 }, cur = dflt;
  for (let i = 0; i < ev.length; i++) {
    const [kind, v, et] = ev[i];
    if (t >= et) { prev = { v, t: et }; cur = v; continue; }
    if (kind === 'lin') return prev.v + (v - prev.v) * ((t - prev.t) / (et - prev.t));
    if (kind === 'exp') return prev.v * Math.pow(v / prev.v, (t - prev.t) / (et - prev.t));
    return cur;   // a 'set' in the future: the value holds
  }
  return cur;
}
function fakeCtx() {
  const nodes: any[] = []; const dest = { kind: 'destination' };
  const param = (dflt: number) => ({ value: dflt, dflt, events: [] as Ev[], setValueAtTime(v: number, t: number) { if (t < 0) throw new RangeError('negative time'); this.events.push(['set', v, t]); }, linearRampToValueAtTime(v: number, t: number) { this.events.push(['lin', v, t]); }, exponentialRampToValueAtTime(v: number, t: number) { this.events.push(['exp', v, t]); } });
  const make = (kind: string, extra: object = {}): any => { const n: any = { kind, to: [] as any[], connect(x: any) { n.to.push(x); return x; }, ...extra }; nodes.push(n); return n; };
  const ctx: any = {
    currentTime: 0, destination: dest, sampleRate: 44100,
    createGain() { const n = make('gain'); n.gain = param(1); return n; },
    createBiquadFilter() { const n = make('biquad', { type: '' }); n.frequency = param(350); n.Q = param(1); n.gain = param(0); return n; },
    createOscillator() { const n = make('osc', { type: '' }); n.frequency = param(440); n.start = () => {}; n.stop = () => {}; return n; },
    createBuffer(_c: number, len: number) { return { getChannelData: () => new Float32Array(len), length: len }; },
    createBufferSource() { const n = make('noise', { buffer: null, loop: false }); n.start = () => {}; n.stop = () => {}; return n; },
  };
  return { ctx, dest, nodes };
}
const voice = (name: string, when: number) => { const f = fakeCtx(); raw.csDrumVoice(f.ctx, f.dest, name, when); return f; };
/** Every path from a source node (oscillator or noise) to the destination: the gain nodes on it. */
function paths(nodes: any[], dest: any): any[][] {
  const out: any[][] = [];
  const walk = (n: any, gains: any[]): void => { if (n === dest) { out.push(gains); return; } for (const x of n.to) walk(x, n.kind === 'gain' ? [...gains, n] : gains); };
  for (const s of nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise')) walk(s, []);
  return out;
}
/** The level a voice's first samples can have at instant t: the largest product of the gains on any path (a source is at most 1; a high-pass is at most about 1). */
const levelAt = (f: ReturnType<typeof fakeCtx>, t: number): number => Math.max(...paths(f.nodes, f.dest).map((gains) => gains.reduce((p, g) => p * Math.abs(valueAt(g.gain.events, t, g.gain.dflt)), 1)));
const FRAME = 1 / 44100, THRESHOLD = 0.001;

test('1229.1 at the instant just before a start that lands on a whole frame (float error: a nanosecond early) every voice is inaudible: the product of the gains on every path is below 0.001, and a millisecond early too', () => {
  for (const name of ['kick', 'snare', 'hihat']) for (const when of [0.5, 2.5, 3, 12345 * FRAME, 2.5000123]) {
    const f = voice(name, when);
    for (const early of [1e-9, 1e-7, FRAME / 2, 0.0005]) assert.ok(levelAt(f, when - early) < THRESHOLD, `${name} at ${when}: ${levelAt(f, when - early)} at ${early} s before the start`);
  }
});

test('1229.2 the fix is ONE line and nothing else moved: the output gain starts with a 0 at (when - 0.001), and its own events (0.0001 at when, the peak 2 ms later, the fall to 0.0001 at the end of the voice) are exactly what they were; the level of the voice after its start is what it was', () => {
  for (const [name, len] of [['kick', 0.28], ['snare', 0.16], ['hihat', 0.05]] as const) {
    const f = voice(name, 2.5), direct = f.nodes.filter((n) => n.kind === 'gain' && n.to.includes(f.dest)); assert.equal(direct.length, 1, `${name}: one output gain`);
    const ev: Ev[] = direct[0].gain.events;
    assert.equal(ev.length, 4, `${name}: four events on the output gain (one more than before)`);
    assert.deepEqual(ev[0], ['set', 0, 2.5 - 0.001], `${name}: the first event is the 0 a millisecond early`);
    assert.deepEqual(ev.slice(1).map((e) => [e[0], e[1], Math.round(e[2] * 1e9) / 1e9]), [['set', 0.0001, 2.5], ['lin', raw.csDrumPeak(name), 2.502], ['exp', 0.0001, Math.round((2.5 + len) * 1e9) / 1e9]], `${name}: its own events`);
    assert.ok(Math.abs(valueAt(ev, 2.502, 1) - raw.csDrumPeak(name)) < 1e-12, `${name}: the peak is at 2 ms`);
  }
});

test('1229.3 a voice at the very start of the clock does not throw (the early 0 is never at a negative time)', () => {
  for (const name of ['kick', 'snare', 'hihat']) for (const when of [0, 0.0004, 0.001]) { const f = voice(name, when); const direct = f.nodes.find((n) => n.kind === 'gain' && n.to.includes(f.dest)); assert.ok(Math.min(...direct.gain.events.map((e: Ev) => e[2])) >= 0, `${name} at ${when}`); }
});

test('1229.4 the check can fail: the same voice WITHOUT the early 0 (the first event removed) is loud at the instant before its start (the gain is its default 1 there: about 1 for the hat, the snare and the kick)', () => {
  for (const name of ['kick', 'snare', 'hihat']) {
    const f = voice(name, 2.5), direct = f.nodes.find((n) => n.kind === 'gain' && n.to.includes(f.dest));
    direct.gain.events = direct.gain.events.filter((e: Ev) => !(e[0] === 'set' && e[1] === 0));
    assert.ok(levelAt(f, 2.5 - 1e-9) > 0.5, `${name}: ${levelAt(f, 2.5 - 1e-9)} without the fix`);
  }
});

test('1229.5 NOTHING ELSE moved: with 1229 taken back the page is the page as music-theory 0.11.224 shipped it, byte for byte (   93477 B, SHA-256 fe9eec26015e0c8f); today\'s page is two lines longer and is exactly what the template builds', () => {
  const page = fs.readFileSync(path.join(BUNDLE, 'circle_of_fifths/resources/html/circle_to_score.html'), 'utf8');
  assert.equal(page, HTML, 'the bundle copy is what the generator writes (node scripts/dev/make-circle-to-score.mjs --also assets/vaults/music-theory)');
  const was = undoThrough(page, '1229'), then = undoThrough(page, '1238');   // 2026-12-23-1238 (deliberate): 1229's own two lines are counted on the page before the score lane
  assert.equal(Buffer.byteLength(was),    93477); assert.equal(crypto.createHash('sha256').update(was).digest('hex'), 'fe9eec26015e0c8fe0d552beff9a84706c3dd034eadfd7d94da0442aac1c7315');
  assert.equal(Buffer.byteLength(then) - Buffer.byteLength(was), 392, 'the byte difference: the comment and the one line'); assert.equal(then.split('\n').length - was.split('\n').length, 2, 'two lines');
});
