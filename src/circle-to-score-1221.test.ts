// 2026-12-20-1221 (circle to score, step 3): THE TIME BOARD, circle_of_fifths/resources/html/circle_to_score.html, written by scripts/dev/make-circle-to-score.mjs from scripts/dev/templates/circle-to-score/. This file is the PURE half (the bar list, the lengths, the Roman numerals of 12 keys,
// the lead-sheet lane's text, the playhead, the comping's voices); written before the page existed (red first: the generator was not there). The page half (the wheel, the strip, Play, the config) is src/circle-to-score-page-1221.test.ts; what Chrome paints is scripts/dev/measure-circle-gadgets.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const plain = (x: unknown): any => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
// the page's functions run in their own realm: what they return is copied into this one, so deepEqual compares plain values
const raw: any = pureOf(scriptOf(buildCircleToScore(BUNDLE)));
const g: any = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'function' ? (...a: unknown[]) => plain((v as (...x: unknown[]) => unknown)(...a)) : plain(v)]));
const seat = (ring: string, sector: number) => ({ ring, sector });
const bar = (ring: string, sector: number, beats = 4) => ({ seat: seat(ring, sector), beats });
const SECTOR: Record<string, number> = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F♯': 6, 'D♭': 7, 'A♭': 8, 'E♭': 9, 'B♭': 10, F: 11 };
const KEYS = g.csKeys();

test('1221.1 the keys: thirteen, F-sharp and G-flat both (the caller chooses the spelling); a key comes from an id, a sector, or { sector, alt }; anything else is C major', () => {
  assert.deepEqual(KEYS.map((k: any) => k.name), ['C major', 'G major', 'D major', 'A major', 'E major', 'B major', 'F♯ major', 'G♭ major', 'D♭ major', 'A♭ major', 'E♭ major', 'B♭ major', 'F major']);
  assert.equal(g.csKey('6g').name, 'G♭ major'); assert.equal(g.csKey(6).name, 'F♯ major'); assert.equal(g.csKey({ sector: 6, alt: true }).name, 'G♭ major'); assert.equal(g.csKey(11).words, 'F major');
  for (const bad of [undefined, null, 'x', 99, {}]) assert.equal(g.csKey(bad).name, 'C major', String(bad));
  assert.equal(g.csKey('6g').words, 'G flat major');
});

test('1221.2 the Roman numerals of all twelve major chords and all twelve minor chords in all 13 keys: the half steps above the tonic, lower case for a minor chord', () => {
  const ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];   // written here on its own, not read from the page
  // C major, by hand: the middle ring clockwise from C
  assert.deepEqual([...Array(12).keys()].map((s) => g.csChord(seat('major', s), g.csKey(0)).numeral), ['I', 'V', 'II', 'VI', 'III', 'VII', '♯IV', '♭II', '♭VI', '♭III', '♭VII', 'IV']);
  // the inner ring is the relative minors: Am (vi) at sector 0, Em (iii) at 1, Bm (vii) at 2 ... Dm (ii) at 11
  assert.deepEqual([...Array(12).keys()].map((s) => g.csChord(seat('minor', s), g.csKey(0)).numeral), ['vi', 'iii', 'vii', '♯iv', '♭ii', '♭vi', '♭iii', '♭vii', 'iv', 'i', 'v', 'ii']);
  let n = 0;
  for (const k of KEYS) {
    const tonic = (7 * k.sector) % 12;
    for (const ring of ['major', 'minor']) for (let s = 0; s < 12; s++) {
      const pc = ring === 'major' ? (7 * s) % 12 : (7 * s + 9) % 12, rel = (pc - tonic + 12) % 12, c = g.csChord(seat(ring, s), k);
      assert.equal(c.numeral, ring === 'major' ? ROMAN[rel] : ROMAN[rel].toLowerCase(), `${k.name} ${ring} ${s}`); assert.equal(c.rel, rel); assert.equal(c.pc, pc); n++;
    }
  }
  assert.equal(n, 13 * 24);
});

test('1221.3 the lead-sheet lane\'s symbols are spelled by the spelling rule in the chosen key: in C they are the wheel\'s names; F-sharp and G-flat each get their own; the root always is the seat\'s pitch', () => {
  const names = (k: string, ring: string) => [...Array(12).keys()].map((s) => g.csChord(seat(ring, s), g.csKey(k)).symbol);
  assert.deepEqual(names('0', 'major'), ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F']);
  assert.deepEqual(names('0', 'minor'), ['Am', 'Em', 'Bm', 'F♯m', 'D♭m', 'A♭m', 'E♭m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm']);
  const in6 = (id: string, s: string) => g.csChord(seat('major', SECTOR[s]), g.csKey(id)).symbol;
  assert.deepEqual(['F♯', 'B', 'D♭'].map((s) => in6('6', s)), ['F♯', 'B', 'C♯']);                          // F-sharp major: I, IV, V
  assert.deepEqual([g.csChord(seat('major', 6), g.csKey('6')).symbol, g.csChord(seat('major', 11), g.csKey('6')).symbol], ['F♯', 'E♯']);   // F-sharp major's seventh degree is E-sharp: the chord on F is E♯, VII
  assert.deepEqual([g.csChord(seat('major', 6), g.csKey('6g')).symbol, g.csChord(seat('major', 7), g.csKey('6g')).symbol, g.csChord(seat('major', 11), g.csKey('6g')).symbol], ['G♭', 'D♭', 'F']);   // G-flat major: I, V, VII (F)
  assert.equal(g.csChord(seat('major', 4), g.csKey('6g')).symbol, 'F♭'); assert.equal(g.csChord(seat('major', 4), g.csKey('6g')).numeral, '♭VII');      // E in G-flat is the lowered seventh: F-flat
  assert.equal(g.csChord(seat('major', 2), g.csKey('6g')).symbol, 'E♭♭'); assert.equal(g.csChord(seat('major', 2), g.csKey('6g')).numeral, '♭VI');   // D is the lowered sixth of G-flat (E-flat lowered): the rule's answer
  assert.equal(g.csChord(seat('minor', 6), g.csKey('5')).symbol, 'D♯m'); assert.equal(g.csChord(seat('minor', 6), g.csKey('5')).numeral, 'iii');   // B major: D♯m is iii
  assert.equal(g.csChord(seat('major', 0), g.csKey('9')).symbol, 'C'); assert.equal(g.csChord(seat('major', 0), g.csKey('9')).numeral, 'VI');      // in E-flat major C is the sixth degree
  for (const k of KEYS) for (const ring of ['major', 'minor']) for (let s = 0; s < 12; s++) { const c = g.csChord(seat(ring, s), k); assert.equal(c.root.pc, c.pc, `${k.name} ${ring} ${s}: the spelled root is the seat's pitch`); }
  assert.equal(g.csChord(seat('minor', 1), g.csKey(0)).words, 'E minor'); assert.equal(g.csChord(seat('major', 7), g.csKey(0)).words, 'D flat major'); assert.equal(g.csChord(seat('major', 6), g.csKey('6')).words, 'F sharp major');
  assert.equal(g.csChord(seat('major', 7), g.csKey(0)).numeralWords, 'flat II'); assert.equal(g.csChord(seat('major', 6), g.csKey(0)).numeralWords, 'sharp IV'); assert.equal(g.csChord(seat('major', 11), g.csKey(0)).numeralWords, 'IV');
});

test('1221.4 a bar says its name in words: "Bar 2: F major, IV, 4 beats"; the readout says bars, beats and key in words', () => {
  const key = g.csKey(0), bars = [bar('major', 0), bar('major', 11), bar('major', 1, 2), bar('major', 0, 1)];
  assert.equal(g.csBarWords(1, bars[1], key, false), 'Bar 2: F major, IV, 4 beats');
  assert.equal(g.csBarWords(2, bars[2], key, true), 'Bar 3: G major, V, 2 beats, selected');
  assert.equal(g.csBarWords(3, bars[3], key, false), 'Bar 4: C major, I, 1 beat');
  assert.equal(g.csStatus(bars, key), '4 bars, 11 beats, in C major: C – F – G – C');
  assert.equal(g.csStatus(bars.slice(0, 1), g.csKey('6g')), '1 bar, 4 beats, in G flat major: C');
  assert.equal(g.csStatus([], key), 'No bars yet: touch a seat of the wheel.');
});

test('1221.5 the bar list: a touch appends, goes in after the selected bar, replaces it on the first touch of a gesture, and stops at the limit; remove, length and move never change the list they were given', () => {
  assert.deepEqual([g.CS_LENGTHS, g.CS_MAX_BARS, g.CS_TEMPO_MIN, g.CS_TEMPO_MAX, g.CS_TEMPO, g.CS_COMPING], [[1, 2, 4], 8, 60, 180, 100, ['block', 'arpeggio', 'clave']]);
  const c = seat('major', 0), f = seat('major', 11), gg = seat('major', 1);
  const a = g.csTouch([], -1, c, 4, true); assert.deepEqual(plain(a), { bars: [bar('major', 0)], sel: -1, did: 'added', index: 0 });
  const b = g.csTouch(a.bars, -1, f, 2, true); assert.deepEqual(plain(b.bars), [bar('major', 0), bar('major', 11, 2)]);
  // a bar selected: the FIRST touch of a gesture replaces its seat (its length stays), the next touches go in after it
  const r = g.csTouch(b.bars, 0, gg, 1, true); assert.deepEqual(plain(r), { bars: [{ seat: gg, beats: 4 }, bar('major', 11, 2)], sel: 0, did: 'replaced', index: 0 });
  const i = g.csTouch(b.bars, 0, gg, 1, false); assert.deepEqual(plain(i), { bars: [bar('major', 0), { seat: gg, beats: 1 }, bar('major', 11, 2)], sel: 1, did: 'added', index: 1 });
  // the limit
  let full: any[] = []; for (let k = 0; k < g.CS_MAX_BARS; k++) full = g.csTouch(full, -1, c, 1, true).bars;
  assert.equal(full.length, 8); const over = g.csTouch(full, -1, c, 1, true); assert.equal(over.did, 'full'); assert.equal(over.bars.length, 8);
  // never in place
  const before = JSON.stringify(b.bars); g.csRemove(b.bars, 0); g.csSetLength(b.bars, 0, 1); g.csMove(b.bars, 0, 1); g.csTouch(b.bars, 0, gg, 1, true); assert.equal(JSON.stringify(b.bars), before);
  assert.deepEqual(plain(g.csRemove(b.bars, 0)), [bar('major', 11, 2)]); assert.deepEqual(plain(g.csRemove(b.bars, 5)), plain(b.bars));
  assert.deepEqual(plain(g.csSetLength(b.bars, 1, 1)), [bar('major', 0), bar('major', 11, 1)]); assert.deepEqual(plain(g.csSetLength(b.bars, -1, 1)), plain(b.bars));
  assert.deepEqual(plain(g.csMove(b.bars, 0, 1)), { bars: [bar('major', 11, 2), bar('major', 0)], index: 1 });
  assert.deepEqual(plain(g.csMove(b.bars, 0, -1)), { bars: plain(b.bars), index: 0 }); assert.deepEqual(plain(g.csMove(b.bars, 1, 1)), { bars: plain(b.bars), index: 1 });
  assert.equal(g.csValidBar(bar('major', 3), [1, 2, 4]), true); assert.equal(g.csValidBar(bar('major', 3, 3), [1, 2, 4]), false); assert.equal(g.csValidBar(bar('aug', 3), [1, 2, 4]), false); assert.equal(g.csValidBar(bar('minor', 12), [1, 2, 4]), false); assert.equal(g.csValidBar(null, [1, 2, 4]), false);
  assert.equal(g.csValidBar(bar('minor', 3, 2), [1, 4]), false, 'a length the config does not offer');
});

test('1221.6 the strip: every bar is as wide as its beats, in rows of eight beats; a longer bar takes a new row; the lane and the bar share the width', () => {
  assert.deepEqual(g.csRows([], 8), []);
  assert.deepEqual(g.csRows([bar('major', 0), bar('major', 1), bar('major', 2), bar('major', 3)], 8), [[0, 1], [2, 3]]);
  assert.deepEqual(g.csRows([bar('major', 0, 4), bar('major', 1, 2), bar('major', 2, 4), bar('major', 3, 1), bar('major', 3, 1)], 8), [[0, 1], [2, 3, 4]]);
  assert.deepEqual(g.csRows([...Array(8)].map(() => bar('major', 0, 1)), 8), [[0, 1, 2, 3, 4, 5, 6, 7]]);
  assert.deepEqual(g.csRows([...Array(9)].map(() => bar('major', 0, 1)), 8), [[0, 1, 2, 3, 4, 5, 6, 7], [8]]);
  assert.deepEqual(plain(g.csStarts([bar('major', 0, 4), bar('major', 1, 2), bar('major', 2, 1)])), { starts: [0, 4, 6], total: 7 }); assert.deepEqual(plain(g.csStarts([])), { starts: [], total: 0 });
});

test('1221.7 the playhead from beats: the bar that sounds and how far through it is; nothing before the start and nothing from the end', () => {
  const bars = [bar('major', 0, 4), bar('major', 1, 2), bar('major', 2, 1)];
  const at = (b: number) => plain(g.csPlayhead(bars, b));
  assert.deepEqual(at(0), { bar: 0, progress: 0 }); assert.deepEqual(at(3), { bar: 0, progress: 0.75 }); assert.deepEqual(at(3.999), { bar: 0, progress: 0.99975 });
  assert.deepEqual(at(4), { bar: 1, progress: 0 }); assert.deepEqual(at(5), { bar: 1, progress: 0.5 }); assert.deepEqual(at(6), { bar: 2, progress: 0 }); assert.deepEqual(at(6.5), { bar: 2, progress: 0.5 });
  for (const b of [7, 8, -0.01, NaN, Infinity]) assert.equal(g.csPlayhead(bars, b), null, String(b));
  assert.equal(g.csPlayhead([], 0), null);
});

test('1221.8 the comping: the hits of a bar of 1, 2 and 4 beats, and the voices of a whole progression (a chord hit is the bass and a triad: 4 voices; an arpeggio hit is 1)', () => {
  const hits = (c: string, n: number) => g.csHits(c, n).map((h: any) => [h.at, h.len]);
  assert.deepEqual(hits('block', 4), [[0, 2], [2, 2]]); assert.deepEqual(hits('block', 2), [[0, 2]]); assert.deepEqual(hits('block', 1), [[0, 1]]);
  assert.deepEqual(hits('clave', 4), [[0, 2], [0.75, 2], [1.5, 2], [2.5, 1.5], [3, 1]]); assert.deepEqual(hits('clave', 2), [[0, 2], [0.75, 1.25], [1.5, 0.5]]); assert.deepEqual(hits('clave', 1), [[0, 1], [0.75, 0.25]]);
  assert.deepEqual(hits('arpeggio', 1), [[0, 1], [0.5, 0.5]]); assert.equal(g.csHits('arpeggio', 4).length, 8); assert.deepEqual(g.csHits('arpeggio', 4).map((h: any) => h.step), [0, 1, 2, 3, 0, 1, 2, 3]);
  const count = (c: string, ...bs: number[]) => g.csPlan(bs.map((n) => bar('major', 0, n)), c).length;
  assert.equal(g.CS_CHORD_VOICES, 4);
  assert.deepEqual([count('block', 4), count('block', 2), count('block', 1), count('block', 4, 2, 1)], [8, 4, 4, 16]);
  assert.deepEqual([count('clave', 4), count('clave', 2), count('clave', 1)], [20, 12, 8]);
  assert.deepEqual([count('arpeggio', 4), count('arpeggio', 2), count('arpeggio', 1)], [8, 4, 2]);
  // C F G C at four beats, Block: the bass and the triad of each chord, on beat 0 and beat 2 of its bar, in time order
  const prog = [bar('major', 0), bar('major', 11), bar('major', 1), bar('major', 0)], plan = g.csPlan(prog, 'block');
  assert.equal(plan.length, 32); assert.deepEqual(plan.map((v: any) => v.at).filter((t: number, i: number) => i % 4 === 0), [0, 2, 4, 6, 8, 10, 12, 14]);
  assert.deepEqual(plain(plan.slice(0, 4).map((v: any) => v.midi)), [36, 60, 64, 67]);                                         // C: the bass C2 and C4 E4 G4
  assert.deepEqual(plain(plan.slice(8, 12).map((v: any) => v.midi)), [41, 65, 69, 72]);                                         // F: F2 F4 A4 C5
  assert.deepEqual(plain(plan.slice(16, 20).map((v: any) => v.midi)), [43, 55, 59, 62]);                                        // G: the voicing of a root of 7 and over sits an octave lower
  assert.deepEqual(plain(g.csPlan([bar('minor', 0)], 'block').slice(0, 4).map((v: any) => v.midi)), [45, 57, 60, 64]);          // Am: the third is a minor third
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i].at >= plan[i - 1].at, 'in time order');
  assert.deepEqual(plain(g.csPlan([bar('major', 0, 2)], 'arpeggio').map((v: any) => v.midi)), [60, 64, 67, 76]);                // one voice per eighth: root, third, fifth, third an octave up
  // the same progression, the whole plan is as long as the beats say
  for (const comp of g.CS_COMPING) for (const v of g.csPlan(prog, comp)) assert.ok(v.at >= 0 && v.at < 16 && v.len > 0 && v.at + v.len <= 16 + 1e-9, `${comp}: a voice inside the progression`);
  assert.deepEqual(g.csPlan([], 'block'), []);
});
