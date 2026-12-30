// 2026-12-24-1288 (goal e, stage e1; the model: forge-moda-bootstrap projects/e1-data-model-2026-12-24.md): A SCORE WITH LENGTHS on the locked page score_show.html: notes= time= key= tempo= after the #. Asked here: the model and its reader (the lane note of 1262 too), the bars, the ties, the beams, the refusals, the words spoken,
// what stands in the drawing, Play; and that the lines of 1268 and every other page are as they were. The measures against Verovio, and the frames: scripts/dev/measure-score-lengths-1288.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { CASES, pageCore, signsOf } from '../scripts/dev/score-cases-1288.mjs';
import { buildScoreShow, SCORE_SHOW_FILE } from '../scripts/dev/make-score-show.mjs';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (p: string): string => fs.readFileSync(path.join(VAULT, p), 'utf8');
const PAGE = buildScoreShow(VAULT), core: any = pageCore(PAGE), script = /<script>([\s\S]*?)<\/script>/.exec(PAGE)![1]!, BODY = /<body>([\s\S]*?)<script>/.exec(PAGE)![1]!;
const plain = (v: unknown): any => JSON.parse(JSON.stringify(v)), of = (words: string): any => plain(core.srRead(core.seScore(core.seSplit(`#locked&${words}`))));
/** A bar in short: `F4+A4:12~` (what sounds, in 32nds of a whole note, tied), `r:8`. */
const bars = (s: any): string[] => s.bars.map((b: any[]) => b.map((e) => `${e.rest ? 'r' : e.notes.map((n: any) => `${'CDEFGAB'[n.l]}${({ '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' } as any)[n.a]}${Math.floor((n.midi - n.a) / 12) - 1}`).join('+')}:${e.len}${e.tie ? '~' : ''}`).join(' '));
const W: any = new Window({ url: 'http://localhost/score_show.html' });
function show(words: string, audio?: any): { d: any; timers: [() => void, number][] } { const timers: [() => void, number][] = []; W.document.body.innerHTML = BODY; W.location.hash = `#locked&${words}`; W.AudioContext = audio; W.__schedule = (f: () => void, ms: number) => { timers.push([f, ms]); return timers.length; }; W.eval(script); return { d: W.document, timers }; }
const count = (d: any, sel: string): number => d.querySelectorAll(`#staff ${sel}`).length;

test('1288.1 the words of the line are the model: a length carries on, a chord, a rest, a tie, the time, the key and the tempo', () => {
  assert.deepEqual(plain(core.seScore(core.seSplit('#locked&time=3/4&key=F#m&tempo=90&notes=F#4:1/8,A4,C4+E4~:3/8,C4+E4:1/4,r'))), { kind: 'score', time: { n: 3, d: 4 }, key: 'F#m', tempo_bpm: 90, notes: [{ length: '1/8', pitch: 'F#4' }, { length: '1/8', pitch: 'A4' }, { length: '3/8', pitch: ['C4', 'E4'], tie: true }, { length: '1/4', pitch: ['C4', 'E4'] }, { length: '1/4', rest: true }] });
  const s = of('time=3/4&key=F#m&notes=F#4'); assert.deepEqual([s.time, s.fifths, s.minor, s.key, s.tempo], [{ n: 3, d: 4 }, 3, true, 'F♯', 100]);
  for (const [k, f] of [['C', 0], ['G', 1], ['Gb', -6], ['Cb', -7], ['C#', 7], ['Am', 0], ['Ebm', -6], ['A#m', 7]] as const) assert.equal(of(`key=${k}&notes=C5`).fifths, f, k);
});

test('1288.2 bars: a note over the bar line, and a length with no sign of its own, become tied pieces; the last bar is filled with rests on their own beats; every bar is full', () => {
  assert.deepEqual(bars(of('time=3/4&notes=C5:1/2,A4:1/2,F4:1/2')), ['C5:16 A4:8~', 'A4:8 F4:16']); assert.deepEqual(bars(of('notes=C5:5/8,E5:3/8')), ['C5:16~ C5:4 E5:12']); assert.deepEqual(bars(of('notes=C5:2/1')), ['C5:32~', 'C5:32']);
  assert.deepEqual(bars(of('notes=C5:1/16')), ['C5:2 r:2 r:4 r:8 r:16']); assert.deepEqual(bars(of('time=6/8&notes=C5:1/8')), ['C5:4 r:4 r:4 r:12']); assert.deepEqual(bars(of('notes=C5:1/1,r:1/1')), ['C5:32', 'r:32']); assert.equal(of('time=3/4&notes=r:3/4').bars[0][0].whole, true);
  for (const [name, words] of CASES) { const s = of(words); assert.equal(s.error, undefined, name); for (const b of s.bars) { let at = 0; for (const e of b) { assert.equal(e.at, at, name); at += e.len; } assert.equal(at, 32 * s.time.n / s.time.d, name); } }
});

test('1288.3 one reader for two notes: the lane note of 1262 (chords and beats) is the same score as its chords written out', () => {
  const lane = core.srRead({ kind: 'chord_lane', key: 'Gb major', tempo_bpm: 72, chords: [{ chord: 'Gb', beats: 1 }, { chord: 'Cb', beats: 4 }, { chord: 'Fdim', beats: 2 }, { chord: 'Bbm', beats: 1 }] });
  assert.deepEqual(bars(plain(lane)), ['Gb4+Bb4+Db5:8 Cb4+Eb4+Gb4:24~', 'Cb4+Eb4+Gb4:8 F4+Ab4+Cb5:16 Bb4+Db5+F5:8']); assert.deepEqual([lane.tempo, lane.fifths], [72, -6]);
  const out = of('key=Gb&tempo=72&notes=Gb4+Bb4+Db5:1/4,Cb4+Eb4+Gb4:1/1,F4+Ab4+Cb5:1/2,Bb4+Db5+F5:1/4'); assert.deepEqual(plain(lane), out);
});

test('1288.4 beams: by half a bar of 4/4, by the bar in 3/4 and 2/4, by three eighths in 6/8, by the beat with a sixteenth among them; a rest ends a beam', () => {
  const beams = (words: string): string => { const s = of(words); return s.bars.map((b: any) => core.srBeams(b, s.time).map((r: number[]) => r.map((i) => i + 1).join('')).join(' ')).join(' | '); };
  const e = (n: number): string => Array(n).fill('G4').join(',').replace('G4', 'G4:1/8');
  assert.equal(beams(`notes=${e(8)}`), '1234 5678'); assert.equal(beams(`time=3/4&notes=${e(6)}`), '123456'); assert.equal(beams(`time=2/4&notes=${e(4)}`), '1234'); assert.equal(beams(`time=6/8&notes=${e(6)}`), '123 456'); assert.equal(beams('notes=G4:1/8,G4:1/16,G4,G4:1/8,G4,G4:1/2'), '123 45'); assert.equal(beams('notes=G4:1/8,r,G4,G4,r:1/2'), '34'); assert.equal(beams('notes=G4:1/8,G4:1/4,G4:1/8,G4:1/2'), '');
});

test('1288.5 what cannot be read is said in one sentence, and nothing is drawn', () => {
  const says: [string, string][] = [
    ['time=5/4&notes=C4', 'There is no time signature "5/4" here. There are: 2/2, 4/2, 2/4, 3/4, 4/4, 3/8, 6/8, 9/8, 12/8.'], ['key=H&notes=C4', 'There is no key "H": write a letter from A to G, with # or b, then m for minor (G, Bb, F#m).'], ['key=G#&notes=C4', 'The key "G#" would need more than seven signs: choose its other name.'],
    ['notes', 'The score has no notes.'], ['notes=C4,H4', 'Note 2: there is no pitch "H4" here: write a letter, # or b, and an octave, from C2 to G6 (F#4, Bb3).'], ['notes=B1', 'Note 1: there is no pitch "B1" here: write a letter, # or b, and an octave, from C2 to G6 (F#4, Bb3).'],
    ['notes=C4:1/7', 'Note 1 has no length that can be read: write a part of a whole note, such as 1/4 (a quarter) or 3/8 (a dotted quarter).'], ['notes=C4~,D4', 'Note 1 is tied, but the next one has none of its pitches.'], ['notes=C4~', 'Note 1 is tied, but the next one has none of its pitches.'],
  ];
  for (const [words, error] of says) { assert.equal(of(words).error, error, words); const { d } = show(words); assert.ok(d.getElementById('wrap').textContent.includes(error), words); assert.equal(d.querySelectorAll('.head').length, 0); }
  assert.equal(core.srRead({ notes: [{ pitch: 'C4', length: '1/4', voice: 3 }] }).error, 'Note 1 is in voice 3: a staff has two voices here, 1 and 2.'); assert.equal(core.srRead({ chords: [{ chord: 'C7', beats: 4 }] }).error, 'Chord 1: there is no chord "C7" here: write a letter with # or b, then nothing, m, dim or aug.');
});

test('1288.6 the drawing holds what the score holds, in all the compared scores: heads, stems, flags, beams, dots, rests, bar lines, ties; the signs are those of the rule written once more', () => {
  assert.ok(CASES.length >= 30);
  for (const [name, words] of CASES) {
    const s = of(words), { d } = show(words), all = s.bars.flat(), on = s.bars.map((b: any) => new Set(core.srBeams(b, s.time).flat())), beamed = s.bars.flatMap((b: any[], k: number) => b.map((_, i) => on[k].has(i))), notes = all.filter((e: any) => !e.rest);
    assert.equal(count(d, '.entry'), all.length, name); assert.equal(count(d, '.head'), notes.reduce((n: number, e: any) => n + e.notes.length, 0), name); assert.equal(count(d, '.rest'), all.length - notes.length, name); assert.equal(count(d, '.stem'), notes.filter((e: any) => e.len < 32).length, name); assert.equal(count(d, '.flag'), all.filter((e: any, i: number) => !e.rest && e.len < 8 && !beamed[i]).length, name);
    assert.equal(count(d, '.dot'), all.filter((e: any) => !e.whole).reduce((n: number, e: any) => n + (e.len % 7 ? (2 * e.len) % 3 ? 0 : 1 : 2) * (e.notes.length || 1), 0), name); assert.equal(count(d, '.barline'), s.bars.length, name); assert.equal(count(d, '.beam[data-level="0"]'), s.bars.reduce((n: number, b: any) => n + core.srBeams(b, s.time).length, 0), name);
    assert.equal(count(d, '.acc:not(.sig)'), signsOf(s).flat().length, `${name}: signs`); assert.equal(count(d, '.sig'), Math.abs(s.fifths) * count(d, '.system'), name); assert.equal(count(d, '.time'), String(s.time.n).length + 1, name); if (!all.some((e: any) => e.tie)) assert.equal(count(d, '.tie'), 0, name); else assert.ok(count(d, '.tie') > 0, name);
    assert.doesNotMatch(d.getElementById('staff').innerHTML, /NaN|undefined/, name);
  }
});

test('1288.7 the staff is spoken: the time, the key, and for every note and rest its length', () => {
  assert.equal(show('time=3/4&key=G&notes=D5:1/4,G4:1/8,F#4,r:1/4,C4+E4:3/8,G4~:1/8,G4:1/4').d.getElementById('staff-name').textContent, 'Treble staff, 3 4 time, G major. Bar 1: D quarter, G eighth, F sharp eighth, quarter rest. Bar 2: C and E dotted quarter, G eighth tied, G quarter.');
  assert.equal(show('time=2/4&key=F#m&notes=r:1/2,G4:3/16,G4:1/16').d.getElementById('staff-name').textContent, 'Treble staff, 2 4 time, F sharp minor. Bar 1: whole bar rest. Bar 2: G dotted eighth, G sixteenth, quarter rest.');
});

test('1288.8 locked: nothing to press without play; with play one button, and the score sounds in its own rhythm, a tied note once', () => {
  const silent = show('notes=C4,D4').d; assert.equal(silent.querySelectorAll('#wrap button, #wrap select, #wrap input').length, 0);
  const a = audioStub(), { d, timers } = show('tempo=120&notes=C4:1/4,E4~:1/4,E4:1/8,r,G4:1/4&play', a.Ctx), still = d.getElementById('staff').innerHTML; assert.equal(d.querySelectorAll('#wrap button').length, 1); d.getElementById('play').dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
  assert.deepEqual(a.osc.map((f) => Math.round(f)), [262, 330, 392], 'the tied E sounds once'); assert.deepEqual(a.times.map((t) => Math.round((t - a.times[0]!) * 1000)), [0, 500, 1500]); assert.deepEqual(timers.map((t) => t[1]), [0, 500, 1000, 1250, 1500, 2000]);
  timers[2]![0](); assert.deepEqual([...d.querySelectorAll('#staff .sounding')].map((e: any) => e.getAttribute('data-index')), ['2']); timers[5]![0](); assert.equal(d.getElementById('staff').innerHTML, still);
});

test('1288.9 the page in the vault is what the generator writes; it and the score editor (1300) are the only pages with the two blocks; with 1288 taken back it is the page of 0.11.261', () => {
  assert.equal(read(SCORE_SHOW_FILE), PAGE); assert.equal(crypto.createHash('sha256').update(undoThrough(PAGE, '1288')).digest('hex').slice(0, 16), '24c82b8c511204cd'); const walk = (dir: string): string[] => fs.readdirSync(path.join(VAULT, dir), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html')); const pages = walk('.'); assert.ok(pages.length >= 33);          // 2026-12-29-1320 (deliberate): 67 pages until the 30 replaced ones were retired
  assert.deepEqual(pages.filter((f) => /==== score (reader|engraver) BEGIN/.test(read(f))).sort(), ['scales/resources/html/score_edit.html', SCORE_SHOW_FILE]);          // 2026-12-25-1300 (deliberate): and the score editor
});
