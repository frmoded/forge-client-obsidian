// 2026-12-24-1278 (goal h, stage h1; design: forge-moda-bootstrap projects/h-music-theory-without-forge-design-2026-12-24.md): THE CHORD EXPLORER, chord/resources/html/chord_explorer.html: one page that does the job of the five plugin blocks left in the vault's chord notes. What it opens
// with stands after the `#` of the embed line. Asked here: its notes, names and numerals are the block's own (the block's modules are the judge), for the five lines and for everything their dropdowns offer; the gestures the notes describe; no plugin word in the page.
// Pixels: scripts/dev/measure-chord-explorer-1278.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { buildChordExplorer, CHORD_EXPLORER_FILE } from '../scripts/dev/make-chord-explorer.mjs';
import { CHORD_QUALITIES, CHORD_QUALITY_LABELS, chordNotes, chordRootNamesFor, nameChord } from './chord-names-core.ts';
import { diatonicChords } from './diatonic-chords-core.ts';
import { freeReadout, spellInKey } from './free-mode-core.ts';
import { GUITAR_FRETS, positionsOf } from './guitar-core.ts';
import { parseScaleExplorerSource, scaleNotes, SCALE_TYPES, tonicNamesFor, type ScaleType } from './scale-explorer-core.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { nameOf, openPage } from './test-support/staff-names-1251.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub as stub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (p: string): string => fs.readFileSync(pagePath(path.join(VAULT, p)), 'utf8');
const PAGE = buildChordExplorer(VAULT), g: any = pureOf(/<script>([\s\S]*?)<\/script>/.exec(PAGE)![1]!), plain = (s: string): string => s.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/×/g, '##');
/** The page's word for each scale of the block, and the highest key of its strip (E6): a chord that would pass it stands an octave lower. */
const ID: Record<ScaleType, string> = { major: 'major', dorian: 'dorian', phrygian: 'phrygian', lydian: 'lydian', mixolydian: 'mixolydian', 'natural minor': 'minor', locrian: 'locrian', 'harmonic minor': 'harmonic', 'melodic minor': 'melodic' };
const TOP = 88, LOW = 55, down = (m: number[]): number[] => (Math.max(...m) > TOP ? m.map((x) => x - 12) : m), key = (name: string): any => g.cxKey(name), bare = (n: { name: string }): string => n.name.replace(/\d+$/, '');
const open = (hash: string, ctx?: any): any => { const w = openPage(PAGE, hash); w.AudioContext = ctx; w.__schedule = () => 0; return w; };
/** The stand-in for the sound, with the `close` a page calls when a new sound ends the old one. */
const audioStub = (): any => { const a = stub(); return Object.assign(a, { Ctx: class extends a.Ctx { close(): void {} } }); };
const $ = (w: any, id: string): any => w.document.getElementById(id), press = (w: any, n: any): void => { n.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); }, tap = (w: any, midi: number): void => press(w, w.document.querySelector(`#strip .key[data-midi="${midi}"]`));
const pick = (w: any, id: string, value: string): void => { const s = $(w, id); s.value = value; assert.equal(s.value, value, `${id} ${value}`); s.dispatchEvent(new w.Event('change', { bubbles: true })); };
const lit = (w: any): number[] => [...w.document.querySelectorAll('#strip .key.lit')].map((k: any) => +k.getAttribute('data-midi')).sort((a: number, b: number) => a - b), words = (w: any, id: string): string => plain($(w, id).textContent);
/** The five lines, each with the block it stands for (as the notes have it today). */
export const LINES: Record<string, { hash: string; block: string }> = {
  'chord/function/diatonic_chord.md': { hash: '#free&key=C&scale=major&diatonic', block: 'mode: free\ntonic: C\nscale: major\nshow: piano, staff, diatonic' },
  'chord/Chord.md': { hash: '#chord=major&key=C&guitar', block: 'mode: chord\nchord: major\ntonic: C\nshow: piano, staff, guitar' },
  'chord/construction/triad.md': { hash: '#triad&key=C&scale=major', block: 'mode: triad\ntonic: C\nscale: major\nshow: piano, staff' },
  'chord/construction/chord_quality.md': { hash: '#chord=minor&key=C', block: 'mode: chord\nchord: minor\ntonic: C\nshow: piano, staff' },
  'chord/construction/inversion.md': { hash: '#free&key=C&scale=major', block: 'mode: free\ntonic: C\nscale: major\nshow: piano, staff' },
};

test('1278.1 each of the five lines opens with what its block says: the mode, the key, the scale or the chord, and only the pieces it lists', () => {
  for (const [note, { hash, block }] of Object.entries(LINES)) {
    const p = parseScaleExplorerSource(block); assert.ok(p.ok, note); const o = (p as any).options, w = open(hash), s = w.__cx.state(); assert.deepEqual(w.__errors, [], note);
    assert.equal(s.mode, o.mode, note); assert.equal(plain(s.tonic), o.tonic); if (o.mode === 'chord') assert.equal(s.kind, o.chord); else assert.equal(s.scale, ID[o.scale as ScaleType]);
    assert.equal($(w, 'neck') !== null, o.show.guitar, `${note}: guitar`); assert.equal($(w, 'sevenths') !== null, o.show.diatonic, `${note}: the row of seven chords and its 7ths switch`); assert.equal(w.document.querySelectorAll('#strip .key').length, TOP - LOW + 1); assert.ok(w.document.querySelectorAll('#staff .staffline').length === 5);
    w.happyDOM?.abort?.();
  }
});

test('1278.2 a chord: all twelve kinds on every root the block offers have the block\'s notes, names and dropdown words; what would pass the top key stands an octave lower', () => {
  let n = 0, lower = 0; assert.deepEqual([...g.CX_CHORDS].map((c: any) => [c[0], plain(c[1])]), CHORD_QUALITIES.map((q) => [q, CHORD_QUALITY_LABELS[q]]));
  for (const q of CHORD_QUALITIES) { assert.deepEqual([...g.cxRoots(q)].map((r: any) => plain(g.spNameText(r))), chordRootNamesFor(q)); for (const root of chordRootNamesFor(q)) {
    const theirs = chordNotes(root, q, 4), mine = g.cxChord(key(root), q); assert.deepEqual([...mine.notes].map((x: any) => plain(g.spNameText(x))), theirs.map(bare), `${root} ${q}`); assert.deepEqual([...mine.midis], down(theirs.map((x) => x.midi))); if (mine.midis[0] !== theirs[0]!.midi) lower++;
    assert.equal(plain(mine.title), nameChord(theirs.map((x) => x.name)).title); assert.ok(Math.min(...mine.midis) >= LOW); n++;
  } }
  assert.equal(n, 144); assert.equal(lower, 4, 'only the 13th chords on A flat, A, B flat and B'); assert.deepEqual([...g.cxChord(key('C'), 'dom13').midis], [60, 64, 67, 70, 74, 77, 81]);
});

test('1278.3 the seven chords of a key: triads and sevenths, in the nine scales on every tonic the block offers: names, numerals and notes', () => {
  let n = 0; for (const type of SCALE_TYPES) for (const tonic of tonicNamesFor(type)) for (const sevenths of [false, true]) {
    const theirs = diatonicChords(tonic, type, sevenths, 4), mine = g.cxRow(key(tonic), ID[type], sevenths); assert.equal(mine.length, 7);
    theirs.forEach((t, i) => { const m = mine[i]; assert.equal(m.numeral, t.numeral, `${tonic} ${type} ${i}`); assert.equal(plain(m.symbol), t.label); assert.deepEqual([...m.notes].map((x: any) => plain(g.spNameText(x))), t.notes.map(bare)); assert.deepEqual([...m.midis], down(t.midis)); n++; });
  }
  assert.equal(n, 9 * 12 * 2 * 7);
});

test('1278.4 what is picked is named as the block names it: every set of one to four keys of an octave and a half in C major, and 4,000 sets in other keys', () => {
  const same = (midis: number[], tonic: string, type: ScaleType): void => {
    const a = freeReadout(midis, { tonic, scale: type }), b = g.cxReadout(midis, key(tonic), ID[type]), at = `${midis} ${tonic} ${type}`;
    assert.deepEqual([b.kind, plain(b.head), [...b.also].map(plain), b.roman === null ? null : plain(b.roman), b.outside === null ? null : plain(b.outside)], [a.kind, a.headline.replace(/^Click keys/, 'Press keys'), a.also, a.roman, a.outside], at);
    assert.deepEqual([...b.notes].map((x: any) => plain(g.spNameText(x))), midis.map((m) => spellInKey(m, { tonic, scale: type }).replace(/-?\d+$/, '')), at);
  };
  let n = 0; const keys = Array.from({ length: 18 }, (_, i) => 60 + i), sets = (k: number, from: number, got: number[]): void => { if (got.length) { same(got, 'C', 'major'); n++; } if (k) for (let i = from; i < keys.length; i++) sets(k - 1, i + 1, [...got, keys[i]!]); };
  same([], 'C', 'major'); sets(4, 0, []); assert.equal(n, 18 + 153 + 816 + 3060);
  let seed = 1278; const r = (m: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * m); };
  for (let i = 0; i < 4000; i++) { const type = SCALE_TYPES[r(9)]!, names = tonicNamesFor(type), set = new Set<number>(); for (let k = 1 + r(6); k > 0; k--) set.add(LOW + r(TOP - LOW + 1)); same([...set].sort((x, y) => x - y), names[r(names.length)]!, type); }
});

// 1286 (deliberate): the staff is 28.8 px tall, so two heads a third apart stand 7.2 px apart, as on the playground's score (it was 8.8).
test('1278.5 inversion: E, G, C and G, C, E are read as slash chords, on the staff and in words; a second press takes a key away; Clear empties', () => {
  const w = open(LINES['chord/construction/inversion.md']!.hash); assert.match(words(w, 'name'), /^Press keys to build a chord/);
  for (const m of [64, 67, 72]) tap(w, m); assert.deepEqual(lit(w), [64, 67, 72]); assert.equal(words(w, 'name'), 'C major/E'); assert.match(words(w, 'where'), /I6 in C major/); assert.equal(nameOf($(w, 'staff')), 'Treble staff: E, G, C'); assert.equal(w.document.querySelectorAll('#staff .head').length, 3);
  press(w, $(w, 'clear')); assert.deepEqual(lit(w), []); assert.equal($(w, 'tog').disabled, true); for (const m of [67, 72, 76]) tap(w, m); assert.equal(words(w, 'name'), 'C major/G'); tap(w, 67); assert.equal(words(w, 'name'), 'major third'); tap(w, 73); assert.match(words(w, 'where'), /C# is not in C major/);
  press(w, $(w, 'clear')); for (let m = 60; m <= 66; m++) tap(w, m); const at = [...w.document.querySelectorAll('#staff .head')].map((h: any) => [+h.getAttribute('cx'), +h.getAttribute('cy')]); assert.equal(at.length, 7); at.forEach((a, i) => at.slice(i + 1).forEach((b) => assert.ok(Math.abs(a[0]! - b[0]!) > 9 || Math.abs(a[1]! - b[1]!) > 7, `two heads on one another: ${a} ${b}`))); w.happyDOM?.abort?.();
});

test('1278.6 the diatonic row: a new scale changes the seven chords, 7ths changes them again, a press shows and sounds the chord', () => {
  const a = audioStub(), w = open(LINES['chord/function/diatonic_chord.md']!.hash, a.Ctx), row = (): string => [...w.document.querySelectorAll('#chords .chip')].map((b: any) => `${b.querySelector('.num').textContent} ${b.querySelector('.sym').textContent}`).join(', ');
  assert.equal(row(), 'I C, ii Dm, iii Em, IV F, V G, vi Am, vii° B°'); press(w, w.document.querySelector('#chords .chip[data-degree="4"]')); assert.deepEqual(lit(w), [67, 71, 74]); assert.equal(words(w, 'name'), 'G major'); assert.deepEqual(a.osc.map((f) => Math.round(f)), [392, 494, 587]); assert.equal(new Set(a.times).size, 1);
  press(w, $(w, 'sevenths')); assert.equal(row(), 'Imaj7 Cmaj7, ii7 Dm7, iii7 Em7, IVmaj7 Fmaj7, V7 G7, vi7 Am7, viiø7 Bø7'); assert.equal($(w, 'sevenths').getAttribute('aria-pressed'), 'true'); press(w, $(w, 'sevenths')); pick(w, 'scale', 'minor'); assert.equal(row(), 'i Cm, ii° D°, III E♭, iv Fm, v Gm, VI A♭, VII B♭'); assert.deepEqual(w.__errors, []); w.happyDOM?.abort?.();
});

test('1278.7 a triad from a scale: a press on any note of the staff picks its triad, 1 3 5 stand under the three heads, and the row picks it too', () => {
  const w = open(LINES['chord/construction/triad.md']!.hash), at = (i: number): void => press(w, w.document.querySelector(`#staff .hit[data-index="${i}"]`)); assert.deepEqual(lit(w), [60, 64, 67]); assert.equal(words(w, 'name'), 'C major: C E G'); assert.equal(words(w, 'where'), 'degrees 1, 3 and 5 of C major, the I chord');
  for (let i = 0; i < 8; i++) { at(i); const t = diatonicChords('C', 'major', false, 4)[i % 7]!; assert.deepEqual(lit(w), t.midis, String(i)); assert.equal(w.document.querySelectorAll('#staff .role').length, 3); assert.equal(w.document.querySelectorAll('#staff .head.pick').length, 6); assert.equal(+w.document.querySelector('#chords [aria-pressed="true"]').getAttribute('data-degree'), i % 7); }
  press(w, w.document.querySelector('#chords .chip[data-degree="5"]')); assert.equal(words(w, 'name'), 'A minor: A C E'); assert.equal(words(w, 'where'), 'degrees 6, 1 and 3 of C major, the vi chord'); pick(w, 'scale', 'dorian'); assert.equal(words(w, 'name'), 'A diminished: A C Eb'); w.happyDOM?.abort?.();
});

test('1278.8 a chord: the dropdowns change the name and the notes; the guitar neck shows the block\'s places; a press on a place sounds it', () => {
  const a = audioStub(), w = open(LINES['chord/Chord.md']!.hash, a.Ctx), dots = (): string[] => [...w.document.querySelectorAll('#neck .dot')].map((d: any) => `${d.getAttribute('data-midi')} ${plain(d.textContent)}`).sort(); let n = 0; assert.equal(words(w, 'name'), 'C major: C E G');
  for (const q of CHORD_QUALITIES) { pick(w, 'kind', q); assert.equal(words(w, 'name'), `${nameChord(chordNotes('C', q, 4).map((x) => x.name)).title}: ${chordNotes('C', q, 4).map(bare).join(' ')}`); assert.deepEqual(lit(w), chordNotes('C', q, 4).map((x) => x.midi)); assert.deepEqual(dots(), positionsOf(chordNotes('C', q, 4).map((x) => x.name), GUITAR_FRETS, {}).map((p) => `${p.midi} ${bare(chordNotes('C', q, 4).find((x) => x.midi % 12 === p.pc)!)}`).sort()); n += dots().length; }
  assert.ok(n > 300, String(n)); const dot = w.document.querySelector('#neck .dot'); a.osc.length = 0; press(w, dot); assert.equal(a.osc.length, 1); assert.equal(Math.round(a.osc[0]!), Math.round(440 * 2 ** ((+dot.getAttribute('data-midi') - 69) / 12))); pick(w, 'kind', 'min7'); pick(w, 'tonic', '1'); assert.match(words(w, 'name'), /^C#m7: C# E G# B$/); w.happyDOM?.abort?.();
});

test('1278.9 Play: together at once, one after the other at the block\'s pace, the scale of the triad page; a pick is silent and ends what sounds', () => {
  const a = audioStub(), w = open(LINES['chord/construction/chord_quality.md']!.hash, a.Ctx); assert.equal(a.osc.length, 0); press(w, $(w, 'tog')); assert.deepEqual(a.osc.map((f) => Math.round(f)), [262, 311, 392]); assert.equal(new Set(a.times).size, 1); a.osc.length = 0; a.times.length = 0; press(w, $(w, 'arp')); assert.equal(a.osc.length, 3); assert.ok(Math.abs(a.times[1]! - a.times[0]! - 0.45) < 1e-9); a.osc.length = 0; pick(w, 'kind', 'augmented'); assert.equal(a.osc.length, 0); assert.equal(w.__cx.state().sounding.length, 0);
  const b = audioStub(), t = open(LINES['chord/construction/triad.md']!.hash, b.Ctx); press(t, $(t, 'run')); assert.deepEqual(b.osc.map((f) => Math.round(f)), scaleNotes('C', 'major', 4).map((x) => Math.round(440 * 2 ** ((x.midi - 69) / 12)))); w.happyDOM?.abort?.(); t.happyDOM?.abort?.();
});

test('1278.10 a line it cannot read is said in one plain sentence; no settings at all is a free keyboard in C major', () => {
  const said = (h: string): string => { const w = open(h), t = $(w, 'wrap').textContent; assert.equal(w.document.querySelectorAll('svg, select, button').length, 0, h); assert.doesNotMatch(t, /undefined/); w.happyDOM?.abort?.(); return t; };
  assert.match(said('#chord=blue&key=C'), /no chord "blue"\. The chords are: major, minor/); assert.match(said('#chord'), /no chord ""/); assert.match(said('#free&key=H'), /no key "H"/); assert.match(said('#free&key=C&scale=foo'), /no scale "foo"\. The scales are: major, dorian/); assert.match(said('#free&triad'), /one of free, triad and chord/); assert.match(said('#triad&key=C&guitar'), /guitar/); assert.match(said('#chord=major&diatonic'), /diatonic/);
  const w = open(''); assert.deepEqual(JSON.parse(JSON.stringify(w.__cx.state())), { mode: 'free', tonic: 'C', scale: 'major', kind: null, degree: null, midis: [], picked: [], sounding: [] }); w.happyDOM?.abort?.(); for (const [a, id] of [['harmonic_minor', 'harmonic'], ['natural%20minor', 'minor'], ['Melodic-minor', 'melodic']]) { const x = open(`#triad&key=Eb&scale=${a}`); assert.equal(x.__cx.state().scale, id); x.happyDOM?.abort?.(); }
});

test('1278.12 the staff and what stands on it carry no aria-label and no title in any of the five lines, after presses; the staff has its hidden name', () => {
  for (const { hash } of Object.values(LINES)) { const w = open(hash); for (const m of [60, 63, 70]) tap(w, m); for (const c of [...w.document.querySelectorAll('#chords .chip')].slice(2, 4)) press(w, c); const s = $(w, 'staff'); assert.equal([s, ...s.querySelectorAll('*')].filter((n: any) => n.hasAttribute('aria-label') || n.hasAttribute('title')).length, 0, hash); assert.match(nameOf(s)!, /^Treble staff/); assert.equal(s.getAttribute('role'), 'img'); assert.deepEqual(w.__errors, [], hash); w.happyDOM?.abort?.(); }
});

test('1278.11 one source: the bundled page is the built one, the shared blocks are the other pages\' own text; no plugin word, no tooltip, nothing fetched', () => {
  assert.equal(read(CHORD_EXPLORER_FILE), PAGE); const other = undoThrough(read('triads/resources/html/triad_from_a_scale.html'), '1323b') /* 2026-12-29-1323b (deliberate): that page's core got the voicing of a neck that is played; the explorer's guitar is a picture and keeps the core as it was */, region = (h: string, a: string, b: string): string => h.slice(h.indexOf(a), h.indexOf(b)); for (const n of ['scale view', 'spelling', 'triad player core', 'piano voice']) assert.equal(region(PAGE, `// ==== ${n} BEGIN`, `// ==== ${n} END`), region(other, `// ==== ${n} BEGIN`, `// ==== ${n} END`), n);
  assert.doesNotMatch(PAGE, /forge/i); assert.doesNotMatch(PAGE, /\btitle=|https?:\/\/(?!www\.w3\.org)/); assert.doesNotMatch(PAGE.replace(/^\s*\/\/.*$/gm, ''), /fetch\(|import\(|XMLHttpRequest/);
});
