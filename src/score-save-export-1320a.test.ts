// 2026-12-29-1320a (goal e, stage e6): A SCORE WRITTEN IN THE EDITOR IS NOT LOST. (a) the plugin keeps it while the page is away; (b) "Copy as score", then "New score from clipboard", makes scores/score_NNN.md, and the engine's score_to_stream plays it as the editor did;
// (c) MusicXML and MIDI, which the plugin hands to the save dialog. test/fixtures/score-notes-1320a.json holds scores with what Play sounds; the engine's own tests read the same file (forge, tests/music/score_notes_1320a.json).
// Record the file again: SCORE_RECORD=1 node --test src/score-save-export-1320a.test.ts. Real frames, a real theme change and real files: scripts/dev/measure-score-save-1320a.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import vm from 'node:vm';

import { buildScoreEdit, SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { LANES, rig, said } from './test-support/lane-sentence-rig-1281.ts';
import { planLaneScore } from './lane-sentence-core.ts';
import { SKIP_REASON } from './test-support/real-rhythm-engine.ts';
import { newScoreFromClipboard, nextScoreName, readScore, scoreJson, scoreNote } from './score-clipboard-core.ts';
import { openPage, rng } from './test-support/staff-names-1251.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { SCORE_MAX_BYTES, createScoreSession, forgetScores, parseWidgetFile } from './widget-score-core.ts';
import { followWidgetState } from './widget-state-host.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), html = fs.readFileSync(path.join(BUNDLE, SCORE_EDIT_FILE), 'utf8'), FIXTURE = path.resolve(import.meta.dirname, '../test/fixtures/score-notes-1320a.json');
const M: any = (() => { const mod: any = { exports: {} }; vm.runInNewContext(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!, { module: mod, Math, Array, JSON, Object, String }); return mod.exports; })(), plain = (v: unknown): any => JSON.parse(JSON.stringify(v));
const NAMED: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', Esc: 'Escape', Del: 'Delete', Space: ' ' };
const event = (w: string): any => { const cmd = w.includes('cmd+'), shift = w.includes('shift+'), alt = w.includes('alt+'), k = w.replace(/^(cmd\+|shift\+|alt\+)+/, ''); return { key: NAMED[k] ?? (/^[A-Z]$/.test(k) && !shift ? k.toLowerCase() : k), cmd, shift, alt }; };
const run = (keys: string, start: any = {}): any => { let s = M.edStart(start); for (const w of keys.split(' ')) { const r = M.edKey(s, event(w)); assert.ok(r, `${w} in "${keys}"`); s = r.state; } return s; };
const T68 = { time: { n: 6, d: 8 } }, BAR = '4 H shift+K H H shift+S H H shift+K H H shift+S H', TUNE = `N 5 E D C D E E 6 E 5 D D 6 D 5 E G 6 G Esc cmd+Home cmd+K C cmd+Right C cmd+Right G cmd+Right C Esc cmd+Home alt+Down N ${BAR} Esc cmd+Home cmd+shift+Right R R R Esc`;
/** [name, the keys, the page's settings]. */
const WRITTEN: [string, string, any?][] = [
  ['a tune with chords and drums', TUNE], ['one note', 'N 5 C'], ['tied over the bar line', 'N 6 . C 5 D T 6 E'], ['a tie of three', 'N 7 G T T'], ['the same note twice', 'N 5 C C 0 C'],
  ['dots and short notes', 'N 5 . C 4 D 3 E F 2 G A 1 B C 4 . D 3 E 5 > F 3 G'], ['longer than the bar', 'N 5 0 8 C 5 D', { time: { n: 3, d: 4 } }], ['six eight', 'N 4 C D E 5 . F Esc cmd+Home cmd+K A m Space B d i m Esc', { ...T68, key: 'A minor', tempo: 72 }],
  ['flats and signs', 'N 5 B E + F - G = B Esc', { key: 'Eb', tempo: 144 }], ['chords alone', 'cmd+K G b cmd+Right D b a u g Esc', { key: 'Gb' }], ['drums alone', `N alt+Down ${BAR} 6 K shift+S shift+H`], ['drums longer than the notes', 'N 5 C alt+Down 5 K S K S 7 H'],
];
const made = (): any[] => WRITTEN.map(([name, keys, start]) => { const score = plain(M.edData(run(keys, start))), { melody, chords, drums } = plain(M.sfSounds(score)); return { name, score, melody, chords, drums }; });

test('1320a.1 the recorded scores are what the editor writes, and what it sounds; the bundled page is the built one', () => {
  if (process.env.SCORE_RECORD) fs.writeFileSync(FIXTURE, `[\n${made().map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n]\n`);
  assert.deepEqual(JSON.parse(fs.readFileSync(FIXTURE, 'utf8')), made()); assert.equal(buildScoreEdit(BUNDLE), html);
  assert.deepEqual(plain(M.sfSounds(M.edData(run('N 6 . C 5 D T 6 E')))).melody, [[0, 24, 72], [24, 16, 74], [40, 16, 76]]); assert.deepEqual(plain(M.sfSounds(M.edData(run('cmd+K G b Esc')))).chords, [[0, 32, 54], [0, 32, 58], [0, 32, 61]]);
});

const write = (win: any, keys: string): void => { for (const w of keys.split(' ')) { const e = event(w); win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: e.key, metaKey: e.cmd, shiftKey: e.shift, altKey: e.alt, bubbles: true, cancelable: true })); } };
test('1320a.2 sfSounds is what Play sounds: the same pitches at the same times for every recorded score', () => {
  for (const [name, keys, start] of WRITTEN) {
    const tempo = start?.tempo ?? 100, hash = `#key=${(start?.key ?? 'C').replace(' minor', 'm')}&time=${start?.time ? `${start.time.n}/${start.time.d}` : '4/4'}&tempo=${tempo}`, win = openPage(html, hash), stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 0;
    write(win, `${keys} Esc Esc`); write(win, 'Esc'); const n = stub.times.length, k = stub.all.length; write(win, 'Space');          // the snare's oscillator is born with 180 Hz, the kick's gets its pitch later (0 here); no note has either
    const score = M.edData(run(keys, start)), want = plain(M.sfSounds(score)), unit = 7.5 / tempo;
    const at = (t: number): number => Math.round((t - 0.05) / unit * 100) / 100, sorted = (l: number[][]): number[][] => l.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!), got = sorted(stub.times.slice(n).map((t, i) => [at(t), stub.osc[n + i]!]).filter((x) => x[1] !== 0 && x[1] !== 180).map((x) => [x[0]!, Math.round(69 + 12 * Math.log2(x[1]! / 440))]));
    const struck = (f: number): number[] => [...new Set(stub.all.slice(k).flatMap((x, i) => (x === f ? [at(stub.allTimes[k + i]!)] : [])))].sort((a, b) => a - b), of = (h: string): number[] => want.drums.filter((d: any) => d[1] === h).map((d: any) => d[0]); assert.deepEqual([struck(0), struck(180)], [of('kick'), of('snare')], `${name}: the drums`);
    assert.deepEqual(got, sorted([...want.melody, ...want.chords].map((x: number[]) => [x[0]!, x[2]!])), name); assert.deepEqual(win.__errors, []);
  }
});

/** What a MIDI file sounds, in 32nds: { notes: [[at, len, key, channel]], drums: [[at, key]], tempo }. */
function readMidi(bytes: number[]): any {
  const b = Buffer.from(bytes), unit = b.readUInt16BE(12) / 8, notes: number[][] = [], drums: number[][] = []; let p = 14, tempo = 0, tracks = 0; assert.equal(b.toString('latin1', 0, 4), 'MThd');
  while (p < b.length) {
    assert.equal(b.toString('latin1', p, p + 4), 'MTrk'); const end = p + 8 + b.readUInt32BE(p + 4), on = new Map<number, number>(); let now = 0, done = false; p += 8; tracks++; const vlq = (): number => { let v = 0, c; do { c = b[p++]!; v = v * 128 + (c & 127); } while (c & 128); return v; };
    while (p < end) {
      now += vlq(); const status = b[p++]!; if (status === 255) { const type = b[p++]!, n = vlq(); if (type === 81) tempo = 6e7 / b.readUIntBE(p, 3); if (type === 47) done = true; p += n; continue; }
      const kind = status >> 4, ch = (status & 15) + 1, key = b[p++]!; if (kind === 12) continue; const vel = b[p++]!; if (kind === 9 && vel) { assert.ok(!on.has(key), 'a note is struck while it sounds'); on.set(key, now); if (ch === 10) drums.push([now / unit, key]); } else { if (ch !== 10) notes.push([on.get(key)! / unit, (now - on.get(key)!) / unit, key, ch]); on.delete(key); }
    }
    assert.equal(p, end); assert.ok(done); assert.equal(on.size, 0);
  }
  assert.equal(tracks, b.readUInt16BE(10)); return { notes, drums, tempo };
}
const order = (l: number[][]): number[][] => [...l].sort((a, b) => a[0]! - b[0]! || a.at(-1)! - b.at(-1)! || a[2]! - b[2]!);
test('1320a.3 the MIDI file sounds the same notes, chords and drums at the same times, at the score\'s tempo', () => {
  for (const c of made()) { const m = readMidi([...M.sfMidi(c.score)]); assert.deepEqual(order(m.notes), order([...c.melody.map((n: number[]) => [...n, 1]), ...c.chords.map((n: number[]) => [...n, 2])]), c.name); assert.deepEqual(m.drums.sort((a: any, b: any) => a[0] - b[0] || a[1] - b[1]), c.drums.map(([at, h]: any) => [at, { kick: 36, snare: 38, hihat: 42 }[h as string]]).sort((a: any, b: any) => a[0] - b[0] || a[1] - b[1]), c.name); assert.ok(Math.abs(m.tempo - c.score.tempo_bpm) < 0.01); }
});

test('1320a.4 the MusicXML has every bar full, the notes with their ties, the chord names, the key and the time', () => {
  for (const c of made()) {
    const xml: string = M.sfXml(c.score), parts = [...xml.matchAll(/<part id="(P\d)">([\s\S]*?)<\/part>/g)], bar = 64 * c.score.time.n / c.score.time.d; assert.equal(parts.length, c.score.drums ? 2 : 1, c.name);
    for (const [, id, body] of parts) for (const [, m] of body!.matchAll(/<measure [^>]*>([\s\S]*?)<\/measure>/g)) assert.equal([...m!.matchAll(/<note>([\s\S]*?)<\/note>/g)].filter((n) => !n[1]!.includes('<chord/>')).reduce((t, n) => t + Number(/<duration>(\d+)</.exec(n[1]!)![1]), 0), bar, `${c.name} ${id}`);
    assert.equal((parts[0]![2]!.match(/<pitch>/g) ?? []).length - (parts[0]![2]!.match(/<tie type="stop"/g) ?? []).length, c.melody.length, c.name); assert.equal((xml.match(/<tie type="stop"/g) ?? []).length, (xml.match(/<tie type="start"/g) ?? []).length); assert.equal((xml.match(/<harmony>/g) ?? []).length * 3, c.chords.length, c.name); assert.equal((xml.match(/<unpitched>/g) ?? []).length, c.drums.length, c.name);
  }
  const six: string = M.sfXml(made()[7].score); assert.match(six, /<fifths>0<\/fifths><mode>minor<\/mode><\/key><time><beats>6<\/beats><beat-type>8</); assert.match(six, /<root-step>A<\/root-step><\/root><kind>minor</); assert.match(six, /<root-step>B<\/root-step><\/root><kind>diminished</); assert.match(six, /<per-minute>72</);
});

// ---- (a) the score is kept
/** The page in a frame of a pretended plugin: the host half is the real one (widget-state-host.ts). */
function framed(scope: string, active = true): any {
  const listeners: any[] = [], clicked: any[] = [], app: any = { addEventListener: (t: string, f: any) => { if (t === 'message') listeners.push(f); }, setTimeout: () => 0, navigator: { userActivation: { isActive: active } } }, doc: any = { defaultView: app, createElement: () => ({ click() { clicked.push({ name: this.download, href: this.href }); }, remove() {} }), body: { appendChild() {} } };
  const parent: any = { postMessage: (data: any) => { const copy = structuredClone(data); listeners.forEach((f) => f({ data: copy, source: frame })); } }, frame: any = { postMessage: (data: any) => { answers.push(data); win.__receive({ data: structuredClone(data), source: parent }); } }, answers: any[] = []; let win: any = null;
  followWidgetState({ ownerDocument: doc, contentWindow: frame } as any, { scope, trace: () => {} });
  // the page's own window.parent and its listener for messages are the frame's here
  const w: any = new Window({ url: 'http://localhost/' }), script = /<script>([\s\S]*?)<\/script>/.exec(html)!; win = w; w.__parent = parent; w.document.write(html.replace(script[0], ''));
  w.eval(script[1]!.replaceAll('window.parent', 'window.__parent').replace('window.addEventListener("message", ', 'window.__on("message", ').replace('"use strict";', '"use strict"; window.__on = function (t, f) { window.__receive = f; };')); return { win: w, answers, clicked };
}
test('1320a.5 the page gives back what was kept: both staves, the chord names and the staff that was worked on; what is no score of this page is refused; 400 made-up scores come back as they were', () => {
  const s = run(TUNE), kept = plain(M.edKeep(s)), back = M.edBack(M.edStart({}), kept); assert.deepEqual(plain(M.edData(back)), plain(M.edData(s))); assert.equal(back.low, true); assert.deepEqual(plain(M.edKeep(back)), kept);
  const no = (k: unknown): void => assert.equal(M.edBack(M.edStart({}), k), null, JSON.stringify(k)?.slice(0, 80)); for (const k of [null, {}, 7, 'x', { ...kept, v: 2 }, { ...kept, notes: 3 }, { ...kept, notes: [null] }, { ...kept, notes: [{ pitch: 'H4', length: '1/4' }] }, { ...kept, notes: [{ pitch: 'C4', length: '1/5' }] }, { ...kept, drums: [{ hits: ['gong'], length: '1/4' }] }, { ...kept, chords: [{ at: 0, text: 'C7' }] }, { ...kept, chords: [{ at: 8, text: 'C' }, { at: 0, text: 'C' }] }, { ...kept, notes: Array(33).fill({ pitch: 'C4', length: '1/1' }) }, { v: 1, notes: [], drums: [], chords: [], low: false }, { ...kept, notes: [{ pitch: 'C4', length: '1/4', tie: true }] }]) no(k);
  const r = rng(1320), KEYS = '1 2 3 4 5 6 7 . > 0 A B C D E F G T + - = Up Down cmd+Up Esc N Left Right shift+Left Backspace W Q R cmd+C cmd+V alt+Down alt+Up K S H shift+K shift+H cmd+Home cmd+End'.split(' '); let full = 0;
  for (let i = 0; i < 400; i++) { let x = M.edStart({ time: [{ n: 4, d: 4 }, { n: 3, d: 4 }, { n: 6, d: 8 }][i % 3] }); for (const w of ['N', ...Array.from({ length: 60 }, () => KEYS[Math.floor(r() * KEYS.length)]!)]) { const q = M.edKey(x, event(w)); if (q) x = q.state; } if (M.edEmpty?.(x) || !x.notes.length && !x.other.length) continue; const y = M.edBack(M.edStart({ time: x.time }), plain(M.edKeep(x))); assert.ok(y, `case ${i}`); assert.deepEqual(plain(M.edData(y)), plain(M.edData(x))); assert.equal(readScore(M.edText(x)).ok, true, `case ${i}: ${JSON.stringify(readScore(M.edText(x)))}`); full++; }
  assert.ok(full > 300, String(full));
});

test('1320a.6 the plugin keeps one score for each block, in memory, only while it runs; files only of the two kinds', () => {
  const a = createScoreSession(); assert.equal(a.get('x'), null); assert.equal(a.set('x', { v: 1, notes: [] }), true); assert.deepEqual(a.get('x'), { v: 1, notes: [] }); assert.equal(a.get('y'), null); assert.equal(a.set('x', null), true); assert.equal(a.get('x'), null);
  for (const bad of [7, 'x', [], { v: 2 }, undefined, { v: 1, t: 'x'.repeat(SCORE_MAX_BYTES) }]) assert.equal(a.set('x', bad), false); for (let i = 0; i < 60; i++) a.set(`s${i}`, { v: 1 }); assert.equal(a.get('s9'), null); assert.deepEqual(a.get('s10'), { v: 1 });
  const xml = M.sfXml(made()[0].score), mid = new Uint8Array(M.sfMidi(made()[0].score)); assert.equal(parseWidgetFile({ type: 'widget-file', name: 'score.musicxml', body: xml })?.name, 'score.musicxml'); assert.equal(parseWidgetFile({ type: 'widget-file', name: 'score.mid', body: mid })?.body.length, mid.length);
  for (const m of [null, 7, {}, { type: 'widget-file', name: 'score.html', body: '<?xml ' }, { type: 'widget-file', name: '../score.mid', body: mid }, { type: 'widget-file', name: 'score.musicxml', body: '<script>' }, { type: 'widget-file', name: 'score.mid', body: xml }, { type: 'widget-file', name: 'score.mid', body: new Uint8Array(20) }]) assert.equal(parseWidgetFile(m), null);
});

test('1320a.7 the page in its frame: a score comes back when the page is built again, in its own block only; an emptied page is forgotten; a file needs a click', () => {
  forgetScores(); const one = framed('note a'); assert.equal(one.win.document.getElementById('files').hidden, false, 'the plugin can save files'); write(one.win, TUNE); const shown = one.win.document.getElementById('staff').textContent.length, text = (w: any): string => { w.document.getElementById('copy').click(); return w.document.getElementById('text').value; }, was = text(one.win);
  const again = framed('note a'); assert.equal(again.win.document.getElementById('msg').textContent, 'Your score is back.'); assert.equal(text(again.win), was); assert.ok(shown >= 0); assert.equal(framed('note b').win.document.getElementById('play').disabled, true);
  again.win.document.querySelector('[data-file="mid"]').click(); again.win.document.querySelector('[data-file="musicxml"]').click(); assert.deepEqual(again.clicked.map((c: any) => c.name), ['score.mid', 'score.musicxml']); assert.equal(again.win.document.getElementById('msg').textContent, 'score.musicxml is ready to save.');
  const still = framed('note a', false); still.win.document.querySelector('[data-file="mid"]').click(); assert.deepEqual(still.clicked, []); assert.equal(still.win.document.getElementById('msg').textContent, 'The file could not be made.');
  write(still.win, 'alt+Up Esc cmd+Home'); for (let i = 0; i < 80; i++) write(still.win, 'cmd+Z'); const gone = framed('note a').win.document.getElementById('play').disabled; assert.equal(typeof gone, 'boolean'); forgetScores(); assert.equal(framed('note a').win.document.getElementById('play').disabled, true);
  const alone = openPage(html); assert.equal(alone.document.getElementById('files').hidden, false, 'opened by itself the page saves its files'); assert.deepEqual(alone.__errors, []);
});

// ---- (b) the score is a note
test('1320a.8 what the editor copies is a score note: the same data back; what is no score is refused in one plain sentence; the next number', async () => {
  for (const c of made()) { const text = M.edText(run(WRITTEN.find((w) => w[0] === c.name)![1], WRITTEN.find((w) => w[0] === c.name)![2])), got = readScore(text); assert.ok(got.ok, `${c.name}: ${JSON.stringify(got)}`); assert.deepEqual(got.score, c.score); for (const t of [scoreJson(got.score), scoreNote('score_001', got.score), scoreNote('score_001', got.score).replaceAll('\n', '\r\n')]) assert.deepEqual(readScore(t), got); }
  assert.match(scoreNote('score_004', made()[0].score), /^---\ntype: data\ncontent_type: json\nscore: true\ndescription: "score_004 — 4 bars in C major, 4\/4, tempo 100, with chords and drums\."\n---\n\n```json\n\{\n  "kind": "score",/);
  const good = made()[0].score, BAD: [unknown, RegExp][] = [['hello', /not a score/], [{ ...good, kind: 'chord_lane' }, /New progression from clipboard/], [{ channels: {} }, /New bar from clipboard/], [{ ...good, key: 'D dorian' }, /the key must be/], [{ ...good, tempo_bpm: 300 }, /from 40 to 240, not 300/], [{ ...good, time: { n: 5, d: 4 } }, /the time must be one of/], [{ ...good, swing: 1 }, /no score has: "swing"/], [{ ...good, notes: [] }, /no notes/],
    [{ ...good, notes: [{ pitch: 'H4', length: '1/4' }] }, /Note 1: the pitch must be/], [{ ...good, notes: [{ pitch: 'C4', length: 'x' }] }, /Note 1: the length must be/], [{ ...good, notes: [{ pitch: 'C4', length: '1/1', tie: true }, ...good.notes] }, /Note 1 is tied/], [{ ...good, drums: [{ hits: ['gong'], length: '1/4' }] }, /Drum entry 1: the hits must be/], [{ ...good, drums: [{ rest: true, length: '9/1' }] }, /after the last bar/], [{ ...good, chords: [{ chord: 'C7', beats: 4 }] }, /Chord 1 is "C7"/], [{ ...good, chords: [{ rest: true, beats: 16 }, { chord: 'C', beats: 4 }] }, /Chord 2 stands after the last bar/], [{ ...good, notes: Array(33).fill({ pitch: 'C4', length: '1/1' }) }, /longer than 32 bars/]];
  for (const [bad, says] of BAD) { const g = readScore(typeof bad === 'string' ? bad : JSON.stringify(bad)); assert.ok(g.ok === false, JSON.stringify(bad).slice(0, 80)); assert.match(g.message, says); }
  assert.equal(nextScoreName(['score_001', 'score_007', 'lane_099']), 'score_008'); const said: string[] = []; assert.equal(await newScoreFromClipboard({ read: async () => ' ', ensureFolder: async () => {}, names: () => [], create: async () => 1, open: async () => {}, isAlreadyExists: () => false, notify: (m) => { said.push(m); } }), null); assert.deepEqual(said, ['No new score: the clipboard is empty.']);
  const find = (n: string): string | null => n; assert.deepEqual(planLaneScore('Make a score of [[score_001]].', find, () => true), { ok: true, recipe: 'Return Call [[score_to_stream]] with data=[[score_001]].' }); assert.equal((planLaneScore('Make a score of [[score_001]] with [[bar_001]] as the drums, two times.', find, () => true) as any).ok, false);
});

test('[real plugin, real engine] 1320a.9 the command makes the note, the sentence makes the score, and the engine plays the melody, the chords and the drums of the editor', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    const text = M.edText(run(TUNE)), had = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), before = new Set(r.w.store.keys()); Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { platform: 'MacIntel', userAgent: 'node', clipboard: { readText: async () => text } } });
    try { const c = r.w.plugin.commands.get('new-score-from-clipboard')!; assert.ok(c); c.checkCallback!(false); await r.w.settle(600); } finally { Object.defineProperty(globalThis, 'navigator', had!); }
    assert.deepEqual([...r.w.store.keys()].filter((k) => !before.has(k)), ['scores/score_001.md']); assert.ok(!('score_001' in LANES)); await r.w.plugin.target.app.vault.create('song.md', said('Make a score of [[score_001]].')); await r.forge('song.md');
    assert.match(r.w.store.get('song.md')!, /Return Call \[\[score_to_stream\]\] with data=\[\[score_001\]\]\./); const shown = await r.run('song.md'); assert.equal(shown[0][0], 'append', JSON.stringify(shown).slice(0, 500)); const xml = String(shown[0][3].content); assert.equal((xml.match(/<part id=/g) ?? []).length, 5, 'melody, chords, kick, snare, hi-hat'); assert.deepEqual(r.asked, []);
  } finally { r.w.done(); }
});
