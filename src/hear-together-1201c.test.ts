// 2026-12-18-1201c: HEAR THE DISTANCE gets a "Together" button beside every Play (the pick part, pair A, pair B): the two keys' major scales sound AT THE SAME TIME, step for step on one clock,
// each voice at half the level so two voices never peak above one. Written FAILING FIRST against the page as it was (no Together). They read the BUNDLE (what the plugin ships), through the real page script
// with a fake AudioContext that records every voice's envelope peak and start time and the pitch of its first oscillator. No audio device.
//  1 the buttons: three of them, the label "Together", an aria-label that names the pair, disabled until two keys are picked (pick part);
//  2 the sound: both scales start on the same instant and step on the same clock, the same pitches the old Play gives, one pitch per voice per step;
//  3 the level: each voice peaks at half of a single Play's voice, so the two together peak where one voice did;
//  4 the wheel and the words: both keys of the pair are `.sounding` at once, the status line names the pair, every Play and Together button is disabled while sound plays and back after;
//  5 Play is unchanged: one scale, a pause, the other scale, full level.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { seeded } from './test-support/interval-ear-core-checks.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const PAGE = fs.readFileSync(path.join(BUNDLE, 'circle_of_fifths/resources/html/circle_exercise_hear_distance.html'), 'utf8');
type Voice = { peak: number; at: number; hz: number | null };

function mount() {
  const win: any = new Window({ url: 'http://localhost/' });
  const timers: { fn: () => void; ms: number }[] = []; const voices: Voice[] = [];
  win.__earRandom = seeded(7);
  win.__schedule = (fn: () => void, ms: number) => { timers.push({ fn, ms }); return timers.length; }; win.__unschedule = () => {};
  const param = (onRamp?: (v: number, t: number) => void) => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime(v: number, t: number) { onRamp?.(v, t); }, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  win.AudioContext = function () {
    return {
      state: 'running', currentTime: 0, destination: {}, sampleRate: 44100, resume() {},
      createPeriodicWave() { return {}; },
      createGain() { return { gain: param((v, t) => voices.push({ peak: v, at: t, hz: null })), connect() {} }; },   // the envelope gain is the only one that ramps: one ramp = one voice
      createBiquadFilter() { return { type: '', frequency: param(), Q: param(), gain: param(), connect() {} }; },
      createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) }; },
      createBufferSource() { return { buffer: null, connect() {}, start() {}, stop() {} }; },
      createDynamicsCompressor() { return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect() {} }; },
      createOscillator() { const o: any = { type: '', frequency: { value: 0 }, setPeriodicWave() {}, connect() {}, start() { const v = voices[voices.length - 1]; if (v && v.hz === null) v.hz = o.frequency.value; }, stop() {} }; return o; },
    };
  };
  const m = /<script>([\s\S]*?)<\/script>/.exec(PAGE)!; win.document.write(PAGE.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (sel: string) => doc.querySelector(sel).dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const seat = (k: number) => click(`.seg.major[data-sector="${k}"]`);
  const sounding = () => [...doc.querySelectorAll('.seg.major')].filter((g: any) => g.getAttribute('class').includes('sounding')).map((g: any) => Number(g.getAttribute('data-sector'))).sort((a: number, b: number) => a - b);
  const drain = () => { while (timers.length) timers.splice(0).forEach((t) => t.fn()); };
  const stepSeconds = Number(/STEP_SECONDS = ([\d.]+)/.exec(PAGE)![1]);
  return { win, doc, click, seat, voices, timers, sounding, drain, stepSeconds, status: () => doc.getElementById('sr').textContent as string, disabled: (id: string) => doc.getElementById(id).disabled as boolean };
}
const hzOf = (pc: number): number[] => { const base = 60 + pc; return [0, 2, 4, 5, 7, 9, 11, 12].map((s) => 440 * Math.pow(2, (base + s - 69) / 12)); };   // the page's BASE is checked below, not assumed

test('1201c.1: three Together buttons, each beside its Play, labelled "Together", the pair named in the aria-label, the pick part\'s disabled until two keys are picked', () => {
  const p = mount();
  for (const [id, play, aria] of [['together', 'play', 'Play the two picked keys together'], ['togetherA', 'playA', 'Play pair A together'], ['togetherB', 'playB', 'Play pair B together']]) {
    const b = p.doc.getElementById(id); assert.ok(b, `${id} exists`);
    assert.equal(b.textContent, 'Together', `${id}: the label`); assert.equal(b.getAttribute('aria-label'), aria, `${id}: the spoken name`);
    assert.equal(b.parentElement, p.doc.getElementById(play).parentElement, `${id} sits in the same row (same parent) as ${play}`);
    assert.equal(b.getAttribute('title'), null, `${id}: no tooltip`);
  }
  assert.equal(p.disabled('together'), true, 'no key picked: disabled'); p.seat(0); assert.equal(p.disabled('together'), true, 'one key: still disabled'); p.seat(1); assert.equal(p.disabled('together'), false, 'two keys: enabled');
  assert.equal(p.disabled('togetherA'), false); assert.equal(p.disabled('togetherB'), false);
  p.seat(2); assert.equal(p.disabled('together'), true, 'a third tap starts a new pair: disabled again');
  const one = mount(); one.seat(3); one.click('#together'); assert.equal(one.voices.length, 0, 'a press with one key picked sounds nothing (a press that gets past the disabled state does nothing either)'); assert.equal(one.timers.length, 0);
});

test('1201c.2: Together sounds both scales on the same instant, step for step on one clock, one pitch per voice per step; nothing sounds before a button is pressed', () => {
  const p = mount(); assert.equal(p.voices.length, 0, 'nothing plays by itself');
  p.seat(0); p.seat(1); p.click('#together');                                  // C and G
  assert.equal(p.voices.length, 16, 'two scales of eight notes');
  const A = p.voices.slice(0, 8), B = p.voices.slice(8);
  A.forEach((v, j) => { assert.equal(v.at, B[j].at, `step ${j}: both voices start on the same instant`); if (j) assert.ok(Math.abs(v.at - A[j - 1].at - p.stepSeconds) < 1e-9, `step ${j}: one step later`); });
  assert.deepEqual(A.map((v) => Math.round(v.hz!)), hzOf(0).map(Math.round), 'voice 1 is the C major scale up'); assert.deepEqual(B.map((v) => Math.round(v.hz!)), hzOf(7).map(Math.round), 'voice 2 is the G major scale up');
  assert.match(PAGE, /BASE = 60\b/, 'the register the pitches above assume');
});

test('1201c.3: the level: each Together voice peaks at half of a Play voice, so two voices together peak where one did', () => {
  const one = mount(); one.seat(0); one.seat(1); one.click('#play');
  const single = one.voices[0].peak; assert.ok(single > 0.2 && single < 0.4, `a Play voice peaks at ${single}`); assert.ok(one.voices.every((v) => v.peak === single), 'every Play voice the same');
  const two = mount(); two.seat(0); two.seat(1); two.click('#together');
  const each = two.voices[0].peak; assert.ok(two.voices.every((v) => v.peak === each), 'every Together voice the same');
  assert.ok(Math.abs(each * 2 - single) < 1e-12, `two voices (${each} each) sum to one Play voice (${single})`); assert.ok(Math.abs(each / single - 0.5) < 1e-12, 'the factor is 0.5');
  const same = mount(); same.seat(4); same.seat(4); same.click('#together');                              // the same key twice: both voices on one pitch, still no louder than one voice
  assert.equal(same.voices.length, 16); assert.ok(Math.abs(same.voices[0].peak + same.voices[8].peak - single) < 1e-12);
});

test('1201c.4: both keys of the pair are marked sounding at once, the status names the pair, every Play and Together button is disabled while sound plays', () => {
  const p = mount(); p.seat(0); p.seat(1); p.click('#together');
  assert.match(p.status(), /^Playing C major and G major together\.$/);
  assert.ok(p.timers.some((t) => t.ms === 0), 'the marks start at once');
  const first = p.timers.filter((t) => t.ms === 0); first.forEach((t) => t.fn());
  assert.deepEqual(p.sounding(), [0, 1], 'sector 0 (C) and sector 1 (G) at the same time');
  for (const id of ['play', 'playA', 'playB', 'together', 'togetherA', 'togetherB']) assert.equal(p.disabled(id), true, `${id} disabled while sounding`);
  p.drain(); assert.deepEqual(p.sounding(), [], 'nobody sounds at the end');
  for (const id of ['play', 'playA', 'playB', 'together', 'togetherA', 'togetherB']) assert.equal(p.disabled(id), false, `${id} enabled again`);
  const q = mount();
  q.click('#togetherA'); assert.match(q.status(), /^Playing pair A together: [A-G]( sharp| flat)? major and [A-G]( sharp| flat)? major\.$/); assert.equal(q.voices.length, 16);
  q.drain(); q.click('#togetherB'); assert.match(q.status(), /^Playing pair B together: /); assert.equal(q.voices.length, 32);
  assert.equal(q.doc.getElementById('pairB').getAttribute('class').includes('now'), true, 'the pair that plays is marked');
  // Together A and Together B sound the keys of the pair their own Play sounds (the same seeded question): the same two scales, by pitch
  const hz = (vs: Voice[]): number[][] => [vs.slice(0, 8), vs.slice(8, 16)].map((x) => x.map((v) => Math.round(v.hz!)));
  for (const [t, pl] of [['togetherA', 'playA'], ['togetherB', 'playB']]) { const a1 = mount(), a2 = mount(); a1.click('#' + t); a2.click('#' + pl); assert.deepEqual(hz(a1.voices), hz(a2.voices), `${t} sounds the keys ${pl} sounds`); }
  const wA = mount(), wB = mount(); wA.click('#togetherA'); wB.click('#togetherB'); assert.notDeepEqual(hz(wA.voices), hz(wB.voices), 'the two pairs of the seeded question differ (non-vacuity of the comparison above)');
});

test('1201c.5: Play is unchanged: one scale, a pause, the other scale, at full level (the frozen transcript in 1168.3 pins the pitches and times)', () => {
  const p = mount(); p.seat(0); p.seat(1); p.click('#play');
  assert.equal(p.voices.length, 16); const first = p.voices.slice(0, 8), second = p.voices.slice(8);
  assert.ok(second[0].at > first[7].at, 'the second scale starts after the first has ended'); assert.ok(second[0].at - first[7].at >= 0.6, 'with the pause');
  assert.match(p.status(), /^Playing C major, then G major\.$/);
  p.timers.filter((t) => t.ms === 0).forEach((t) => t.fn()); assert.deepEqual(p.sounding(), [0], 'one key at a time');
});
