// 2026-12-20-1222 (circle to score, step 4): THE DRUM LANE of the Time board, circle_of_fifths/resources/html/circle_to_score.html (scripts/dev/make-circle-to-score.mjs, templates/circle-to-score/). Written before the lane existed (red first).
// 2026-12-20-1223 (the backbeat): the rule the lane keeps is now the one the driver's picture shows (prototype 2, Ideas tab, idea 3): a 4-beat bar has the KICK on beats 1 and 3, the SNARE on beats 2 and 4, the HAT on every half beat (the picture's hat
// every second step of sixteen is the eighth note, which is also the arpeggio's pace, so the hat still reads the arpeggio's steps). A shorter bar does not hit past its end: 2 beats = kick on 1, snare on 2; 1 beat = kick on 1 only. (1222 had kick on 1, snare on
// 1 and 3, which followed the prompt's words; 1223 replaced it: the tests that pinned it are 1222.1, 1222.2, 1222.3, 1222.4, 1222.p1, 1222.p2, 1222.p3 and 1222.p4, re-pinned below with dated comments.) One column a beat; the lane is as wide as its bar.
// Pure half: the hit list, the columns, the words, the levels, the voices on a fake audio context. Page half: the Drums button, the lane in
// the strip, the lane following a length change, Play scheduling the drums on the piano's clock, the config. Chrome (heights, real audio graph): scripts/dev/measure-circle-gadgets.mjs.
// 2026-12-23-1250 (deliberate): the beat is data now (CS_DRUM_BAR, a rhythm note's shape): csDrumHits became csBarHits, which reads it, and the hat has the engine's name, hihat. Every hit, column, level and word below is the one it was; only those two names moved.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const HTML = buildCircleToScore(BUNDLE);
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const plain = (x: unknown): any => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const raw: any = pureOf(scriptOf(HTML));
const g: any = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'function' ? (...a: unknown[]) => plain((v as (...x: unknown[]) => unknown)(...a)) : plain(v)]));
const seat = (ring: string, sector: number) => ({ ring, sector });
const bar = (ring: string, sector: number, beats = 4) => ({ seat: seat(ring, sector), beats });
const CFGC = [bar('major', 0), bar('major', 11), bar('major', 1), bar('major', 0)];   // C F G C, 4 beats each
const at = (list: Array<{ at: number; voice: string }>, voice: string): number[] => list.filter((h) => h.voice === voice).map((h) => h.at);

test('1222.1 the hit list of ONE bar at 1, 2 and 4 beats (1223: the backbeat): kick on the even beats (1 and 3), snare on the odd beats (2 and 4), hat on every half beat; nothing past the bar\'s end; in time order, kick before snare before hat at the same time', () => {
  assert.deepEqual(g.csBarHits(1), [{ at: 0, voice: 'kick' }, { at: 0, voice: 'hihat' }, { at: 0.5, voice: 'hihat' }]);
  assert.deepEqual(g.csBarHits(2), [{ at: 0, voice: 'kick' }, { at: 0, voice: 'hihat' }, { at: 0.5, voice: 'hihat' }, { at: 1, voice: 'snare' }, { at: 1, voice: 'hihat' }, { at: 1.5, voice: 'hihat' }]);
  const four = g.csBarHits(4);
  assert.deepEqual(at(four, 'kick'), [0, 2]); assert.deepEqual(at(four, 'snare'), [1, 3]); assert.deepEqual(at(four, 'hihat'), [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]); assert.equal(four.length, 12);
  for (let i = 1; i < four.length; i++) assert.ok(four[i].at >= four[i - 1].at, 'time order');
  for (const n of [1, 2, 4]) for (const h of g.csBarHits(n)) assert.ok(h.at >= 0 && h.at < n, `${n} beats: a hit at ${h.at} is inside the bar`);
  // the kick and the snare are on the beats (whole numbers), the kick never on the same beat as the snare
  for (const n of [1, 2, 4]) { const hits = g.csBarHits(n), k = at(hits, 'kick'), s = at(hits, 'snare'); assert.ok(k.concat(s).every(Number.isInteger), `${n}: on the beats`); assert.deepEqual(k.filter((x: number) => s.includes(x)), [], `${n}: kick and snare never together`); }
  // the hat is the arpeggio's pace (the picture's hat: every second sixteenth)
  for (const n of [1, 2, 4]) assert.deepEqual(at(g.csBarHits(n), 'hihat'), g.csHits('arpeggio', n).map((h: any) => h.at), `hat = arpeggio steps at ${n}`);
});

test('1222.2 the plan of a known 4-bar progression (C F G C) at 1, 2 and 4 beats a bar: the hit list table (kicks, snares, hats, the beat of each kick) and the whole list in time order', () => {
  const table: Record<number, { kicks: number[]; snares: number[]; hats: number }> = { 1: { kicks: [0, 1, 2, 3], snares: [], hats: 8 }, 2: { kicks: [0, 2, 4, 6], snares: [1, 3, 5, 7], hats: 16 }, 4: { kicks: [0, 2, 4, 6, 8, 10, 12, 14], snares: [1, 3, 5, 7, 9, 11, 13, 15], hats: 32 } };   // 1223: the backbeat (1222 had kicks 4 and snares 4 / 4 / 8)
  for (const n of [1, 2, 4]) {
    const plan = g.csDrumPlan(CFGC.map((b) => ({ ...b, beats: n })));
    assert.deepEqual(at(plan, 'kick'), table[n].kicks, `${n} beats: kicks`); assert.deepEqual(at(plan, 'snare'), table[n].snares, `${n} beats: snares`); assert.equal(at(plan, 'hihat').length, table[n].hats, `${n} beats: hats`);
    assert.equal(plan.length, table[n].kicks.length + table[n].snares.length + table[n].hats, `${n} beats: all hits`);
    for (let i = 1; i < plan.length; i++) assert.ok(plan[i].at >= plan[i - 1].at, `${n} beats: time order`);
    assert.ok(plan.every((h: any) => h.bar >= 0 && h.bar < 4), 'each hit names its bar');
  }
  // a mixed list: bars of 2, 4, 1 beats start at 0, 2, 6
  const mixed = g.csDrumPlan([{ ...CFGC[0], beats: 2 }, { ...CFGC[1], beats: 4 }, { ...CFGC[2], beats: 1 }]);
  assert.deepEqual(at(mixed, 'kick'), [0, 2, 4, 6]); assert.deepEqual(at(mixed, 'snare'), [1, 3, 5]);   // 2 beats: kick 0, snare 1; 4 beats from 2: kick 2 and 4, snare 3 and 5; 1 beat at 6: kick 6 assert.deepEqual(g.csDrumPlan([]), []);
});

test('1222.3 the lane follows a bar: changing ONE bar\'s length changes that bar\'s hits and the start of every later bar; moving a bar moves its hits; removing a bar removes them', () => {
  const four = g.csDrumPlan(CFGC);
  const shorter = g.csDrumPlan(g.csSetLength(CFGC, 1, 1));            // bar 2 becomes 1 beat: it keeps its kick and loses its snares, every later bar starts 3 beats earlier
  assert.deepEqual(at(shorter, 'kick'), [0, 2, 4, 5, 7, 9, 11]); assert.equal(shorter.filter((h: any) => h.bar === 1).length, 3); assert.equal(four.filter((h: any) => h.bar === 1).length, 12); assert.deepEqual(at(shorter, 'snare').filter((x: number) => x >= 4 && x < 5), []);
  const moved = g.csDrumPlan(g.csMove([bar('major', 0, 4), bar('major', 11, 1)], 1, -1).bars);     // [1-beat bar, 4-beat bar]: the kicks are at 0, 1 and 3
  assert.deepEqual(at(moved, 'kick'), [0, 1, 3]);
  assert.deepEqual(at(g.csDrumPlan(g.csRemove(CFGC, 3)), 'kick'), [0, 2, 4, 6, 8, 10]);
  // the columns of a bar: one per beat, each with its kick / snare / hat counts (the lane draws these)
  assert.deepEqual(g.csDrumColumns(4), [{ kick: 1, snare: 0, hihat: 2 }, { kick: 0, snare: 1, hihat: 2 }, { kick: 1, snare: 0, hihat: 2 }, { kick: 0, snare: 1, hihat: 2 }]);
  assert.deepEqual(g.csDrumColumns(1), [{ kick: 1, snare: 0, hihat: 2 }]); assert.deepEqual(g.csDrumColumns(2), [{ kick: 1, snare: 0, hihat: 2 }, { kick: 0, snare: 1, hihat: 2 }]); assert.equal(g.csDrumColumns(2).length, 2);
  for (const n of [1, 2, 4]) { const cols = g.csDrumColumns(n), sum = (k: string) => cols.reduce((s: number, c: any) => s + c[k], 0), hits = g.csBarHits(n); assert.equal(cols.length, n, 'columns = beats'); assert.equal(sum('kick'), at(hits, 'kick').length); assert.equal(sum('snare'), at(hits, 'snare').length); assert.equal(sum('hihat'), at(hits, 'hihat').length); }
});

test('1222.4 the words of a bar\'s drums (for the bar\'s accessible name): where the kick, the snare and the hat are, and the bar name carries them only when the lane is on', () => {
  assert.equal(g.csDrumWords(4), 'kick on beats 1 and 3, snare on beats 2 and 4, hat on every half beat');
  assert.equal(g.csDrumWords(2), 'kick on beat 1, snare on beat 2, hat on every half beat'); assert.equal(g.csDrumWords(1), 'kick on beat 1, hat on every half beat');   // 1223: a 1-beat bar has no snare
  const key = g.csKey(0), b = bar('major', 11, 4);
  assert.equal(g.csBarWords(1, b, key, false), 'Bar 2: F major, IV, 4 beats');                         // the 1221 name, unchanged with no lane
  assert.equal(g.csBarWords(1, b, key, false, true), 'Bar 2: F major, IV, 4 beats, drums: kick on beats 1 and 3, snare on beats 2 and 4, hat on every half beat');
  assert.equal(g.csBarWords(1, b, key, true, true).endsWith(', drums: kick on beats 1 and 3, snare on beats 2 and 4, hat on every half beat'), true);
});

// ---- the voices on a fake audio context: a graph recorder (nodes, their connections, the values a gain is given) -------------------------------------------------
function fakeCtx() {
  const nodes: any[] = []; const dest = { kind: 'destination' };
  const param = (n: any) => ({ value: 0, calls: [] as Array<[string, number, number]>, setValueAtTime(v: number, t: number) { this.calls.push(['set', v, t]); n.values.push(v); }, linearRampToValueAtTime(v: number, t: number) { this.calls.push(['lin', v, t]); n.values.push(v); }, exponentialRampToValueAtTime(v: number, t: number) { this.calls.push(['exp', v, t]); n.values.push(v); }, setTargetAtTime() {} });
  const make = (kind: string, extra: object = {}): any => { const n: any = { kind, to: [] as any[], values: [] as number[], connect(x: any) { n.to.push(x); return x; }, ...extra }; nodes.push(n); return n; };
  const ctx: any = {
    currentTime: 0, destination: dest, sampleRate: 44100,
    createGain() { const n = make('gain'); n.gain = param(n); return n; },
    createBiquadFilter() { const n = make('biquad', { type: '' }); n.frequency = param(n); n.Q = param(n); n.gain = param(n); return n; },
    createOscillator() { const n = make('osc', { type: '', startAt: NaN as number, stopAt: NaN as number, startHz: NaN as number }); n.frequency = param(n); n.start = (t: number) => { n.startAt = t; n.startHz = n.frequency.value; }; n.stop = (t: number) => { n.stopAt = t; }; return n; },
    createBuffer(_c: number, len: number) { return { getChannelData: () => new Float32Array(len), length: len }; },
    createBufferSource() { const n = make('noise', { buffer: null, startAt: NaN as number, stopAt: NaN as number, loop: false }); n.start = (t: number) => { n.startAt = t; }; n.stop = (t: number) => { n.stopAt = t; }; return n; },
    createDynamicsCompressor() { const n = make('comp'); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = param(n); return n; },
  };
  const reaches = (from: any, target: any, seen = new Set<any>()): boolean => { if (from === target) return true; if (seen.has(from)) return false; seen.add(from); return from.to.some((x: any) => reaches(x, target, seen)); };
  return { ctx, dest, nodes, of: (kind: string) => nodes.filter((n) => n.kind === kind), reaches };
}
const play = (voice: string, when = 2.5) => { const f = fakeCtx(); raw.csDrumVoice(f.ctx, f.dest, voice, when); return f; };
const peakOf = (n: any): number => Math.max(...n.values);

test('1222.5 the three voices are the widget\'s own synth (oscillators and generated noise: no sample, no network), each starts exactly when asked and reaches the destination; the kick is one falling sine, the snare a tone with noise, the hat only high noise', () => {
  const kick = play('kick'), snare = play('snare'), hat = play('hihat');
  assert.equal(kick.of('osc').length, 1); assert.equal(kick.of('noise').length, 0); assert.equal(kick.of('osc')[0].type, 'sine'); assert.equal(kick.of('osc')[0].startAt, 2.5);
  const kf = kick.of('osc')[0].frequency.calls; assert.ok(kf.some((c: any) => c[0] === 'exp' && c[1] < kick.of('osc')[0].startHz), 'the kick falls: its frequency ramps below where it starts'); assert.ok(kick.of('osc')[0].startHz >= 100 && kick.of('osc')[0].startHz <= 200, 'the kick starts at about 150 Hz');
  assert.equal(snare.of('osc').length, 1); assert.equal(snare.of('noise').length, 1); assert.equal(snare.of('osc')[0].startAt, 2.5); assert.equal(snare.of('noise')[0].startAt, 2.5); assert.ok(snare.of('biquad').some((b: any) => b.type === 'highpass'), 'the snare noise is high-passed');
  assert.equal(hat.of('osc').length, 0); assert.equal(hat.of('noise').length, 1); assert.equal(hat.of('noise')[0].startAt, 2.5); const hp = hat.of('biquad').find((b: any) => b.type === 'highpass'); assert.ok(hp && hp.frequency.value >= 5000, 'the hat is noise above 5 kHz');
  for (const f of [kick, snare, hat]) for (const n of [...f.of('osc'), ...f.of('noise')]) { assert.ok(f.reaches(n, f.dest), `${n.kind} reaches the destination`); assert.ok(n.stopAt > n.startAt, `${n.kind} stops after it starts`); }
  // a voice is short: it ends within a third of a second (so a 1-beat bar at 180 bpm, 0.33 s, is not smeared into the next)
  for (const [name, f] of [['kick', kick], ['snare', snare], ['hihat', hat]] as const) for (const n of [...f.of('osc'), ...f.of('noise')]) assert.ok(n.stopAt - 2.5 <= 0.35, `${name} ends within 0.35 s (${n.stopAt - 2.5})`);
  assert.throws(() => raw.csDrumVoice(fakeCtx().ctx, {}, 'cowbell', 0), /voice/);
});

test('1222.6 the LEVELS, by arithmetic: one constant (DRUM_LEVEL) times a share per voice (the shares add to 1), so the whole kit at its loudest instant is DRUM_LEVEL; each voice\'s output gain peaks at exactly its own level; the kit plus the piano chord stays under the limiter\'s budget', () => {
  const share = g.CS_DRUM_SHARE, level = g.DRUM_LEVEL;
  // 2026-12-21-1226a (driver: "the drums are a bit too weak"): DRUM_LEVEL went 0.3 to 0.5 and the shares stay 0.5 / 0.3 / 0.2, so the kit's voices peak at 0.25 / 0.15 / 0.10 (they were 0.15 / 0.09 / 0.06)
  assert.equal(level, 0.5, 'DRUM_LEVEL'); assert.deepEqual([share.kick, share.snare, share.hihat], [0.5, 0.3, 0.2], 'the shares'); assert.deepEqual(['kick', 'snare', 'hihat'].map((v) => Math.round(g.csDrumPeak(v) * 1e6) / 1e6), [0.25, 0.15, 0.1], 'the voices\' peaks');
  assert.equal(typeof level, 'number'); assert.ok(level > 0 && level <= 0.5); assert.ok(Math.abs(share.kick + share.snare + share.hihat - 1) < 1e-9, 'the shares add to 1'); assert.ok(share.kick > share.snare && share.snare > share.hihat, 'kick loudest, hat quietest');
  for (const v of ['kick', 'snare', 'hihat']) assert.ok(Math.abs(g.csDrumPeak(v) - level * share[v]) < 1e-12, `${v} peak = level x share`);
  const sum = g.csDrumPeak('kick') + g.csDrumPeak('snare') + g.csDrumPeak('hihat'); assert.ok(Math.abs(sum - level) < 1e-12, 'the kit at its loudest instant = DRUM_LEVEL');
  for (const v of ['kick', 'snare', 'hihat']) {
    const f = play(v), direct = f.of('gain').filter((n: any) => n.to.includes(f.dest));
    assert.equal(direct.length, 1, `${v}: one output gain feeds the destination`); assert.ok(Math.abs(peakOf(direct[0]) - g.csDrumPeak(v)) < 1e-9, `${v}: the output gain peaks at ${g.csDrumPeak(v)} (got ${peakOf(direct[0])})`);
    for (const n of f.of('gain')) if (n !== direct[0]) assert.ok(peakOf(n) <= 1 + 1e-9, `${v}: an inner mix gain is a share of 1`);
  }
  // the worst instant: the first beat of a bar, a Block chord (CS_CHORD_VOICES piano voices at the comping's velocity, each peak 0.1 + 0.2 v at level 1: the piano voice) and the whole kit; the bus is the piano's soft limiter
  // (threshold -10 dB, ratio 12): above the threshold th the output is th + (x - th) / 12.
  const pianoPeak = 0.1 + 0.2 * g.CS_VELOCITY, chord = g.CS_CHORD_VOICES * pianoPeak, th = Math.pow(10, -10 / 20), limit = (x: number) => (x > th ? th + (x - th) / 12 : x);
  assert.ok(level <= chord / 2, `the kit (${level}) is at most half of the chord (${chord})`);   // 2026-12-21-1226a: was a third (0.3 of 1.04/3 = 0.347); at 0.5 the kit is 0.48 of the chord
  assert.ok(limit(chord + level) < 0.95, `the loudest instant after the limiter is ${limit(chord + level)}, under 0.95`); assert.ok(limit(chord + level) - limit(chord) < 0.05, 'the kit adds under 0.05 to the limited peak'); assert.ok(Math.abs(limit(chord + level) - 0.418) < 0.001, 'the limited peak of kit plus chord is about 0.42 (1226a: 1.54 gives 0.316 + 1.224 / 12)');
});

// ---- the page ------------------------------------------------------------------------------------------------------------------------------------------------
const MOUNT = '  mount($("app"), { ask: true });';   // 2026-12-23-1240 (deliberate): the page mounts with its first ask; the tests here mount it as a host does, without one: the board they pin has no trace of it
type Page = { win: any; doc: any; errors: string[]; stub: ReturnType<typeof audioStub>; ticks: Array<() => void>; ctxs: any[] };
function open(cfg?: unknown): Page {
  const errors: string[] = [], ticks: Array<() => void> = [], ctxs: any[] = [], stub = audioStub(); const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  win.AudioContext = class extends stub.Ctx { constructor() { super(); ctxs.push(this); } close() {} };
  win.__schedule = (fn: () => void) => { ticks.push(fn); return ticks.length; }; win.__unschedule = () => {};
  const m = /<script>([\s\S]*?)<\/script>/.exec(HTML)!; let code = m[1];
  if (cfg !== undefined) { assert.equal(code.split(MOUNT).length, 2); win.__cfg = cfg; code = code.replace(MOUNT, '  mount($("app"), window.__cfg);'); }
  win.document.write(HTML.replace(m[0], '')); win.eval(code);
  return { win, doc: win.document, errors, stub, ticks, ctxs };
}
const $ = (p: Page, sel: string): any => p.doc.querySelector(sel);
const $$ = (p: Page, sel: string): any[] => [...p.doc.querySelectorAll(sel)];
const click = (p: Page, el: any): void => { el.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
const tap = (p: Page, ring: string, sector: number): void => click(p, $(p, `#cs-wheel g.seg[data-ring="${ring}"][data-sector="${sector}"]`));
const drawCFGC = (p: Page): void => { for (const s of [0, 11, 1, 0]) tap(p, 'major', s); };
const cols = (p: Page, i: number): any[] => [...$$(p, '.cell')[i].querySelectorAll('.drm i.d')];
const onCols = (p: Page, i: number, cls: string): number[] => cols(p, i).filter((e) => e.classList.contains(cls) && e.classList.contains('on')).map((e) => +e.getAttribute('data-beat'));

test('1222.p1 the Drums button: there from the start, pressed (the default is ON), no audio context before Play; the lane is in every cell, three rows of one column a beat', () => {
  const p = open(); const btn = $(p, '#cs-drums'); assert.ok(btn, 'a Drums button'); assert.equal(btn.getAttribute('aria-pressed'), 'true'); assert.equal(btn.textContent.trim(), 'Drums');
  assert.equal($$(p, '.drm').length, 0, 'no bars, no lane yet'); drawCFGC(p);
  assert.equal($$(p, '.cell').length, 4); assert.equal($$(p, '.drm').length, 4, 'a lane under every bar');
  for (let i = 0; i < 4; i++) { assert.equal(cols(p, i).length, 3 * 4, `bar ${i + 1}: 3 rows x 4 beats`); assert.equal($$(p, '.cell')[i].querySelector('.drm').getAttribute('aria-hidden'), 'true'); }
  assert.deepEqual(onCols(p, 0, 'k'), [0, 2]); assert.deepEqual(onCols(p, 0, 's'), [1, 3]); assert.deepEqual(onCols(p, 0, 'h'), [0, 1, 2, 3]);   // 1223: the backbeat
  assert.equal(p.ctxs.length, 0, 'touching, drawing and the button start no audio'); assert.deepEqual(p.errors, []);
});

test('1222.p2 the lane follows the strip: a bar made 1 beat or 2 beats long has 1 or 2 columns; a moved bar takes its lane; a removed bar loses it; the grid is as wide as the cell (one column a beat)', () => {
  const p = open(); drawCFGC(p); click(p, $$(p, 'button.bar')[1]); click(p, $(p, '.len[data-n="1"]'));
  assert.equal(cols(p, 1).length, 3, 'bar 2 is 1 beat: 3 cells'); assert.deepEqual(onCols(p, 1, 'k'), [0]); assert.deepEqual(onCols(p, 1, 's'), []); assert.equal($$(p, '.cell')[1].style.gridColumn, 'span 1');   // 1223: a 1-beat bar has a kick and no snare
  click(p, $(p, '.len[data-n="2"]')); assert.equal(cols(p, 1).length, 6, 'bar 2 is 2 beats: 6 cells'); assert.deepEqual(onCols(p, 1, 'k'), [0]); assert.deepEqual(onCols(p, 1, 's'), [1]);
  for (const c of $$(p, '.cell')) { const n = +c.style.gridColumn.replace('span ', ''); assert.equal(c.querySelector('.drm').style.gridTemplateColumns, `repeat(${n}, minmax(0, 1fr))`, 'one column a beat'); }
  click(p, $(p, '.len[data-n="4"]')); click(p, $$(p, 'button.bar')[0]); click(p, $$(p, 'button.bar')[0]);   // deselect
  click(p, $$(p, 'button.bar')[3]); click(p, $(p, '#cs-del')); assert.equal($$(p, '.drm').length, 3, 'a removed bar loses its lane');
});

test('1222.p3 Drums OFF: the lane is gone, the button says so, the bar names drop the drums, and Play sounds the piano only (20 oscillators a voice); ON again: the lane is back', () => {
  const p = open(); drawCFGC(p); const btn = $(p, '#cs-drums'); click(p, btn);
  assert.equal(btn.getAttribute('aria-pressed'), 'false'); assert.equal($$(p, '.drm').length, 0); assert.ok(!$$(p, 'button.bar').some((b) => /drums/.test(b.getAttribute('aria-label'))));
  click(p, $(p, '#cs-play')); assert.equal(p.stub.all.length, 32 * 20, 'the piano only: 32 voices of 20 oscillators'); assert.equal(p.stub.nodes.bufferSource, 32, 'one hammer noise a piano voice, no drum noise');
  click(p, $(p, '#cs-stop')); click(p, btn); assert.equal(btn.getAttribute('aria-pressed'), 'true'); assert.equal($$(p, '.drm').length, 4);
  assert.ok($$(p, 'button.bar').every((b) => /, drums: kick on beats 1 and 3, snare on beats 2 and 4, hat on every half beat$/.test(b.getAttribute('aria-label'))), 'every bar name carries its drums');
});

test('1222.p4 Play with Drums ON schedules the kit on the SAME clock as the chords (1223: the backbeat): kicks on beats 1 and 3 of each bar, snares on beats 2 and 4, the hats on the half beats; the counts for C F G C at 4 beats are 8 / 8 / 32', () => {
  const p = open(); drawCFGC(p); click(p, $(p, '#cs-play')); const spb = 60 / 100;
  const KICK_HZ = raw.CS_KICK_HZ; assert.ok(typeof KICK_HZ === 'number');
  const kicks = p.stub.allTimes.filter((_t: number, i: number) => p.stub.all[i] === KICK_HZ), t0 = p.stub.times[0];
  assert.equal(kicks.length, 8, 'eight kicks'); kicks.forEach((t: number, i: number) => assert.ok(Math.abs(t - (t0 + i * 2 * spb)) < 1e-9, `kick ${i + 1} on beat ${i * 2} (beats 1 and 3 of bar ${Math.floor(i / 2) + 1})`));
  const SNARE_HZ = raw.CS_SNARE_HZ, snares = p.stub.allTimes.filter((_t: number, i: number) => p.stub.all[i] === SNARE_HZ);
  assert.equal(snares.length, 8, 'eight snares'); snares.forEach((t: number, i: number) => assert.ok(Math.abs(t - (t0 + (i * 2 + 1) * spb)) < 1e-9, `snare ${i + 1} on beat ${i * 2 + 1} (beats 2 and 4 of bar ${Math.floor(i / 2) + 1})`));
  assert.equal(p.stub.all.length, 32 * 20 + 8 + 8, 'the piano voices plus one kick oscillator and one snare tone each'); assert.equal(p.stub.nodes.bufferSource, 32 + 8 + 32, 'hammer noise 32, snare noise 8, hat noise 32');
  assert.equal(p.ctxs.length, 1); assert.deepEqual(p.errors, []);
});

test('1222.p5 the config: lanes.drums false starts with the lane off, true or missing with it on; the button follows; the API still reports the bars', () => {
  const off = open({ lanes: { drums: false }, bars: [bar('major', 0)] }); assert.equal($(off, '#cs-drums').getAttribute('aria-pressed'), 'false'); assert.equal($$(off, '.drm').length, 0); assert.equal($$(off, 'button.bar').length, 1);
  const on = open({ lanes: { symbols: true, drums: true }, bars: [bar('major', 0, 2)] }); assert.equal($(on, '#cs-drums').getAttribute('aria-pressed'), 'true'); assert.equal($$(on, '.drm').length, 1);
  const dflt = open({ bars: [bar('major', 0, 1)] }); assert.equal($(dflt, '#cs-drums').getAttribute('aria-pressed'), 'true'); assert.equal(cols(dflt, 0).length, 3);
});

test('1222.p6 a hat cell is two ticks (the half beats) and a kick or snare cell none; turning the Drums button while the music plays stops the music (the key picker does the same), so a half-played kit is never left', () => {
  const p = open(); drawCFGC(p);
  const hat = $$(p, '.cell')[0].querySelectorAll('.drm i.d.h'); assert.equal(hat.length, 4); for (const h of hat) assert.equal(h.querySelectorAll('b').length, 2, 'two ticks in a hat cell');
  for (const c of $$(p, '.cell')[0].querySelectorAll('.drm i.d.k, .drm i.d.s')) assert.equal(c.querySelectorAll('b').length, 0, 'a kick or snare cell is a shape, no ticks');
  click(p, $(p, '#cs-play')); assert.equal($(p, '#cs-stop').disabled, false, 'playing'); click(p, $(p, '#cs-drums')); assert.equal($(p, '#cs-stop').disabled, true, 'the Drums button stopped the music'); assert.equal($(p, '#cs-play').disabled, false);
});
