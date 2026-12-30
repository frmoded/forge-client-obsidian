// 2026-12-29-1323b (driver: "playing a guitar with two notes on the same string does not make sense") - a string sounds one note at a time, in the Triad widget (Scale and Degree with the guitar, the mandolin, the lute) and in the instruments widget.
//   * the Play buttons of the Triad widget pluck a voicing that a hand can take: a string for each of the three notes, inside four frets, the root lowest; those places are lit, the other places of the three notes are faint;
//   * a press on a place takes its string over, as a finger does; what sounds on the other strings goes on;
//   * the instruments widget gives each held pitch a string of its own; a press on a string lets go of what that string held; the piano is as it was.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';

import { TRIAD_PAGE } from '../scripts/dev/make-triad-page.mjs';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (f: string): string => fs.readFileSync(path.join(VAULT, f), 'utf8'), scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!;
const OPEN = { guitar: [40, 45, 50, 55, 59, 64], mandolin: [55, 62, 69, 76], lute: [43, 48, 53, 57, 62, 67] } as const, INSTRUMENTS = Object.keys(OPEN) as (keyof typeof OPEN)[], KINDS = { major: [0, 4, 7], minor: [0, 3, 7], diminished: [0, 3, 6], augmented: [0, 4, 8] };
type Place = { string: number; fret: number; midi: number; role: number };

/** The Triad widget with each plucked note written down: { hz, when, out } and the moments at which a string's own way to the speakers was closed. */
function triad(hash: string): any {
  const html = read(TRIAD_PAGE), errors: string[] = [], notes: any[] = [], timers: { fn: () => void; ms: number }[] = [], closed: any[] = [], stub = audioStub(), win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  win.AudioContext = class extends stub.Ctx { close() {} createGain(): any { const g = super.createGain(), set = g.gain.setTargetAtTime?.bind(g.gain); g.gain.setTargetAtTime = (v: number, t: number, c: number) => { if (v === 0) closed.push(g); set?.(v, t, c); }; return g; } };
  win.__schedule = (fn: () => void, ms: number) => { timers.push({ fn, ms }); return timers.length; }; win.__note = (n: any) => { notes.push(n); };
  const code = scriptOf(html).replace(/^ *function (piano|plucked)Voice\(ctx, destination, hz, when, length, velocity(?:, kind)?, level(?:, params)?\) \{$/gm, (l, v) => `${l}\n window.__note({ voice: ${v === 'piano' ? '"piano"' : 'kind'}, hz: hz, when: when, level: level, out: destination });`);
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(code); const d = win.document;
  return { win, d, errors, notes, timers, closed, pick: (id: string, v: string) => { const s = d.getElementById(id); s.value = v; s.dispatchEvent(new win.Event('change', { bubbles: true })); }, press: (x: any) => { notes.length = 0; timers.length = 0; closed.length = 0; x.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); },
    places: (sel: string): string[] => [...d.querySelectorAll(`#neck ${sel}`)].map((x: any) => `${x.getAttribute('data-string')}/${x.getAttribute('data-fret')}`).sort(), dot: (s: number, f: number) => d.querySelector(`#neck .dot[data-string="${s}"][data-fret="${f}"]`) };
}
const midiOf = (hz: number): number => Math.round(69 + 12 * Math.log2(hz / 440));
const voicing = (() => { const src = /\n( *)function tpVoicing\([\s\S]*?\n\1\}\n/.exec(read(TRIAD_PAGE))![0]; return vm.runInNewContext(`${src}; (function (t, f, p) { return JSON.stringify(tpVoicing(t, f, p)); })`) as (t: readonly number[], f: number, p: number[]) => string; })();

test('1323b: every triad on every root has a voicing on each of the three instruments: a string for each note, the three notes, inside four frets, the root lowest', () => {
  let seen = 0; for (const i of INSTRUMENTS) for (const steps of Object.values(KINDS)) for (let root = 0; root < 12; root++) {
    const pcs = steps.map((x) => (x + root) % 12), v = JSON.parse(voicing(OPEN[i], 15, pcs)) as Place[], what = `${i} ${pcs.join()}`; seen++; assert.equal(v.length, 3, what);
    assert.equal(new Set(v.map((p) => p.string)).size, 3, `${what}: one note a string`); assert.deepEqual(v.map((p) => p.midi % 12).sort(), [...pcs].sort(), `${what}: the three notes`); for (const p of v) assert.equal(p.midi, OPEN[i][p.string]! + p.fret, what);
    const f = v.map((p) => p.fret); assert.ok(Math.max(...f) - Math.min(...f) <= 4, `${what}: ${f.join()}`); assert.ok(Math.max(...f) <= 7, `${what}: near the nut`); assert.equal(v[0]!.midi % 12, root, `${what}: the root is the lowest`); assert.deepEqual(v.map((p) => p.midi), v.map((p) => p.midi).sort((a, b) => a - b));
  }
  assert.equal(seen, 144); assert.equal(voicing([40], 15, [0, 4, 7]), 'null', 'one string has no triad');
});
test('1323b: known shapes on the guitar: C major 3-2-0, G major 3-2-0, A minor and E minor', () => {
  const shape = (pcs: number[]): string => (JSON.parse(voicing(OPEN.guitar, 15, pcs)) as Place[]).map((p) => `${p.string}/${p.fret}`).join(' ');
  assert.deepEqual([[0, 4, 7], [7, 11, 2], [9, 0, 4], [4, 7, 11]].map(shape), ['1/3 2/2 3/0', '0/3 1/2 2/0', '1/0 4/1 5/0', '0/0 3/0 4/0']);
});
for (const tab of ['scale', 'degree']) test(`1323b: the ${tab} tab: Together plucks the three lit places and no other; Arpeggio the same, low to high`, () => {
  const p = triad(`#tab=${tab}&key=E&scale=minor`); for (const i of INSTRUMENTS) {
    p.pick('instrument', i); const on = p.places('.dot.on'), all = p.places('.dot'); assert.equal(on.length, 3, i); assert.equal(new Set(on.map((x: string) => x.split('/')[0])).size, 3, `${i}: three strings`); assert.ok(all.length > 9, `${i}: the other places are still there`);
    p.press(p.d.getElementById('tog')); assert.deepEqual(p.notes.map((n: any) => n.voice), [i, i, i]); assert.deepEqual(p.places('.dot.sounding'), on); assert.equal(p.d.querySelectorAll('#staff .chordhead.sounding').length, 3, 'and the three notes on the staff'); const sung = p.notes.map((n: any) => midiOf(n.hz));
    assert.deepEqual(sung, on.map((x: string) => { const [s, f] = x.split('/').map(Number); return OPEN[i][s!]! + f!; }).sort((a: number, b: number) => a - b)); assert.equal(new Set(p.notes.map((n: any) => n.when)).size, 1);
    p.press(p.d.getElementById('arp')); assert.deepEqual(p.notes.map((n: any) => midiOf(n.hz)), sung); assert.equal(new Set(p.notes.map((n: any) => n.when)).size, 3); assert.equal(p.places('.dot.sounding').length, 1, 'one after the other: the note that begins is marked');
  }
  assert.deepEqual(p.errors, []);
});
test('1323b: by hand: two strings sound together; a second place on a string ends the first one, its dot goes out, and the other string goes on', () => {
  const p = triad('#tab=scale&key=E&scale=minor'); p.pick('instrument', 'guitar'); const at = (s: number): number[] => p.places('.dot').filter((x: string) => +x.split('/')[0]! === s).map((x: string) => +x.split('/')[1]!).sort((a: number, b: number) => a - b), [a, b] = at(3), [c] = at(1);
  p.press(p.dot(3, a!)); assert.deepEqual(p.places('.dot.sounding'), [`3/${a}`]); assert.equal(p.notes.length, 1); const low = p.notes[0].out;
  p.press(p.dot(1, c!)); assert.deepEqual(p.places('.dot.sounding'), [`1/${c}`, `3/${a}`], 'two strings'); assert.equal(p.notes.length, 1); assert.ok(!p.closed.includes(low), 'the first string is not plucked again and not stopped'); const other = p.notes[0].out;
  p.press(p.dot(3, b!)); assert.deepEqual(p.places('.dot.sounding'), [`1/${c}`, `3/${b}`], 'the string sounds its new place only'); assert.ok(p.closed.includes(low), 'the first note of that string ends'); assert.ok(!p.closed.includes(other), 'the other string goes on'); assert.equal(midiOf(p.notes[0].hz), OPEN.guitar[3] + b!);
  p.timers.forEach((t: any) => t.fn()); assert.deepEqual(p.places('.dot.sounding'), [`1/${c}`], 'a dot goes out when its own note has died away'); assert.deepEqual(p.errors, []);
});
test('1323b: a finger after Together takes one string over; an arpeggio that still runs ends at the first finger', () => {
  const p = triad('#tab=scale&key=E&scale=minor'); p.pick('instrument', 'guitar'); p.press(p.d.getElementById('tog')); const on = p.places('.dot.sounding'), s = +on[0]!.split('/')[0]!, other = p.places('.dot').find((x: string) => +x.split('/')[0]! === s && !on.includes(x))!;
  p.press(p.dot(s, +other.split('/')[1]!)); assert.deepEqual(p.places('.dot.sounding'), [...on.slice(1), other].sort());
  p.press(p.d.getElementById('arp')); p.press(p.dot(s, +other.split('/')[1]!)); assert.deepEqual(p.places('.dot.sounding'), [other]); p.pick('tonic', p.d.getElementById('tonic').options[3].value); assert.deepEqual(p.places('.dot.sounding'), [], 'a pick is silent');
});

const W = 'music_instruments/resources/html/instruments.html';
function pure(): any { const mod: { exports: any } = { exports: {} }; vm.runInNewContext(scriptOf(read(W)), { module: mod, Math, Array, Set, Object, Float32Array, isFinite }); return mod.exports; }
function widget(hash = '#instrument=guitar'): any {
  const html = read(W), stub = audioStub(), errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(scriptOf(html)); const d = win.document;
  const press = (x: any): void => { x.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); }, at = (c: string): string[] => [...d.querySelectorAll(`#svg .pt.${c}`)].map((x: any) => /pn-(\d+)-(\d+)/.exec(x.getAttribute('aria-labelledby'))!.slice(1).join('/')).sort();
  return { d, errors, at, finger: (s: number, f: number) => press(d.getElementById(`pn-${s}-${f}`).parentNode), choose: (i: string) => press(d.querySelector(`#sw [data-inst="${i}"]`)), press: (id: string): number[] => { stub.osc.length = 0; press(d.getElementById(id)); return stub.osc.map(midiOf); } };
}
test('1323b: the instruments widget: held pitches never share a string, on any set of pitches; as many sound as find a string', () => {
  const g = pure(); let r = 5; const rnd = (n: number): number => { r = (r * 48271) % 2147483647; return r % n; };
  for (let i = 0; i < 600; i++) {
    const inst = INSTRUMENTS[i % 3]!, frets = g.INSTRUMENTS[inst].frets, set = new Set(Array.from({ length: 1 + rnd(8) }, () => 40 + rnd(52))), plan = JSON.parse(JSON.stringify(g.planPlay(inst, set, 'up', 'equal'))); assert.equal(new Set(plan.map((n: any) => n.s)).size, plan.length, `${inst} ${[...set].join()}: one note a string`);
    for (const n of plan) { assert.ok(set.has(n.midi)); assert.equal(OPEN[inst][n.s]! + n.f, n.midi); assert.ok(n.f >= 0 && n.f <= frets); }
    const most = (ms: number[], free: number[]): number => (ms.length ? Math.max(most(ms.slice(1), free), ...free.filter((s) => ms[0]! >= OPEN[inst][s]! && ms[0]! <= OPEN[inst][s]! + frets).map((s) => 1 + most(ms.slice(1), free.filter((x) => x !== s)))) : 0); if (set.size <= 5) assert.equal(plan.length, most([...set], OPEN[inst].map((_, s) => s)), `${inst} ${[...set].join()}: no pitch is left out that could have a string`);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(g.planPlay('guitar', new Set([40, 41]), 'together', 'equal').map((n: any) => n.midi))), [40], 'E2 and F2 are both on the lowest string only: one sounds');
});
test('1323b: by hand on the guitar: a second place on a string lets the first go; places on two strings sound together; the same pitch elsewhere is faint', () => {
  const p = widget(); p.finger(3, 5); assert.deepEqual([p.at('held'), p.at('twin')], [['3/5'], ['2/10', '4/1']], 'C4 where the finger is, faint on its other two strings'); p.finger(3, 7); assert.deepEqual(p.at('held'), ['3/7'], 'D4 took the string over'); assert.deepEqual(p.press('bT'), [62]);
  p.finger(1, 3); assert.deepEqual(p.at('held'), ['1/3', '3/7']); assert.deepEqual(p.press('bT').sort(), [48, 62]); assert.deepEqual([p.press('bU'), p.press('bD')], [[48, 62], [62, 48]]); p.finger(1, 3); assert.deepEqual(p.at('held'), ['3/7'], 'pressed again: let go');
  p.choose('piano'); assert.equal(p.d.querySelectorAll('.key.held').length, 1); p.choose('mandolin'); assert.deepEqual([p.at('held'), p.at('twin')], [['1/0'], ['0/7']], 'the pitch is held on the mandolin too, on one string'); assert.deepEqual(p.errors, []);
});
test('1323b: the piano is as it was: keys do not take each other over', () => {
  const p = widget('#instrument=piano'); for (const m of [60, 61, 62, 64]) p.d.querySelector(`#svg [data-midi="${m}"]`).dispatchEvent(new p.d.defaultView.MouseEvent('click', { bubbles: true })); assert.equal(p.d.querySelectorAll('.key.held').length, 4); assert.deepEqual([...new Set(p.press('bT'))].sort(), [60, 61, 62, 64]);
});
