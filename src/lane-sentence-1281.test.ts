// 2026-12-24-1281 (goal a, stage a3): "Make a score of [[lane_001]] with [[bar_001]] as the drums, four times." in a note's Description: the plugin writes the Recipe itself. The REAL plugin (its Forge press and its Run) over the REAL engine (Pyodide, the bundled engine):
// no request leaves the plugin, the Score has the lane's chords and the bar's drums, and any other text takes the way it took before.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { laneHint, planLaneScore, readLaneSentence } from './lane-sentence-core.ts';
import { LANES, rig, said, SENTENCE } from './test-support/lane-sentence-rig-1281.ts';
import { SKIP_REASON } from './test-support/real-rhythm-engine.ts';

const recipe = (text: string): string => /# Recipe\n+([\s\S]*?)(?=\n# |$)/.exec(text)?.[1].trim() ?? '';
const front = (text: string, key: string): string | undefined => new RegExp(`^${key}: (.*)$`, 'm').exec(text.slice(0, text.indexOf('\n---\n')))?.[1];

test('1281.1 the two sentences, read: a number or a word up to ten; anything else is not this sentence', () => {
  assert.deepEqual(readLaneSentence(SENTENCE), { lane: 'lane_001', drums: { bar: 'bar_001', times: 4 } });
  for (const [i, n] of ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].entries()) assert.equal(readLaneSentence(`Make a score of [[a]] with [[b]] as the drums, ${n} time${i ? 's' : ''}.`)?.drums?.times, i + 1);
  assert.equal(readLaneSentence('make a score of [[a]] with [[b]] as the drums, 12 times')?.drums?.times, 12); assert.deepEqual(readLaneSentence('Make a score of [[lane_001]].'), { lane: 'lane_001', drums: null });
  for (const other of ['', 'Make a score.', 'Make a score of lane_001.', 'Play [[a]] with [[b]] as the drums, four times.', 'Make a score of [[a]] with [[b]].', 'Make a score of [[a]] with [[b]] as the drums.', 'Make a score of [[a]] with [[b]] as the drums, eleven times.', 'Make a score of [[a]] with [[b]] as the drums, 1.5 times.', `${SENTENCE} Slowly.`, `Please ${SENTENCE}`, 'Make a score of [[a]] and [[b]].', 'Make a score of [[a|b]].']) assert.equal(readLaneSentence(other), null, other);
});

test('1281.2 the Recipe, and one plain sentence when a note is not there or the number is out of range', () => {
  const find = (n: string): string | null => (['lane_001', 'bar_001'].includes(n) ? n : null);
  assert.deepEqual(planLaneScore(SENTENCE, find), { ok: true, recipe: 'Return Call [[chord_lane_to_stream]] with data=[[lane_001]], drums=[[bar_001]], n=4.' });
  assert.deepEqual(planLaneScore('Make a score of [[lane_001]].', find), { ok: true, recipe: 'Return Call [[chord_lane_to_stream]] with data=[[lane_001]].' }); assert.equal(planLaneScore('Play it.', find), null);
  const no = (s: string): string => { const p = planLaneScore(s, find); assert.ok(p !== null && p.ok === false, s); return p.message; };
  assert.equal(no('Make a score of [[lane_001]] with [[bar_099]] as the drums, 4 times.'), 'There is no note named bar_099 in this vault, so there are no drums to play.');
  assert.equal(no('Make a score of [[lane_099]].'), 'There is no note named lane_099 in this vault, so there is no score to make.'); assert.equal(no('Make a score of [[lane_001]] with [[bar_001]] as the drums, 0 times.'), 'A score plays from 1 to 64 times, not 0.');
});

test('1287.3 the hint under the engine\'s sentence about a chord names the lane note; any other sentence, or a note that does not call one lane, keeps its usual hint', () => {
  const says = "chord_lane_to_stream: chord 2 is 'C7'; a lane plays triads, written like C, F#m, Bdim, Caug", note = '# Recipe\n\nReturn Call [[chord_lane_to_stream]] with data=[[lane_004]], drums=[[bar_001]], n=2.\n';
  assert.equal(laneHint(says, note), 'Chord 2 stands in the note lane_004. Write a triad there, then run this note again.');
  assert.equal(laneHint('chord_lane_to_stream: chord 11 needs beats, a number above 0, got 0', note), 'Chord 11 stands in the note lane_004. Repair it there, then run this note again.');
  for (const [cause, text] of [["chord_lane_to_stream: n must be a whole number from 1, got 0", note], ["sequence: chord 2 is 'C7'", note], [says, 'Return 3.'], [says, `${note}${note.replace('lane_004', 'lane_005')}`]]) assert.equal(laneHint(cause!, text!), null, cause);
});

test('[real plugin, real engine] 1281.3 the sentence, Forge, Run: the Recipe is in the note, nothing asked the model, the Score comes back; a second Forge changes nothing', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    await r.w.plugin.target.app.vault.create('song.md', said(SENTENCE)); await r.forge('song.md');
    const text = r.w.store.get('song.md')!; assert.equal(recipe(text), 'Return Call [[chord_lane_to_stream]] with data=[[lane_001]], drums=[[bar_001]], n=4.'); assert.equal(front(text, 'source_facet'), 'description');
    assert.match(text, /def compute\(context\):[\s\S]*chord_lane_to_stream\(data=lane_001\(\), drums=bar_001\(\), n=4\)/); assert.deepEqual(r.asked, []); assert.ok(text.includes(SENTENCE));
    const shown = await r.run('song.md'); assert.equal(shown.length, 1, JSON.stringify(shown).slice(0, 600)); assert.equal(shown[0][0], 'append'); assert.match(JSON.stringify(shown[0][3]), /score-partwise/);
    const after = r.w.store.get('song.md')!; await r.forge('song.md'); assert.equal(r.w.store.get('song.md'), after); assert.deepEqual(r.asked, []); assert.deepEqual(r.w.errors, []);
  } finally { r.w.done(); }
});

// ---- what the Score holds, read from outside: the MIDI the player sounds (keys, beats, the piano, one tempo) and the MusicXML the page engraves
interface Midi { drums: Array<[number, number]>; piano: Array<[number, number, number]>; tempos: number[]; programs: Set<number> }
function readMidi(b64: string): Midi {
  const b = Buffer.from(b64, 'base64'), ppq = b.readUInt16BE(12), out: Midi = { drums: [], piano: [], tempos: [], programs: new Set() }; let p = 14;
  while (p < b.length) {
    const end = p + 8 + b.readUInt32BE(p + 4), on = new Map<number, number>(); let now = 0, status = 0; p += 8;
    const vlq = (): number => { let v = 0, c; do { c = b[p++]; v = v * 128 + (c & 127); } while (c & 128); return v; };
    while (p < end) {
      now += vlq(); if (b[p] & 128) status = b[p++]; const kind = status >> 4, ch = (status & 15) + 1;
      if (status === 255) { const type = b[p++], n = vlq(); if (type === 81) out.tempos.push(Math.round(60e6 / b.readUIntBE(p, 3))); p += n; continue; }
      if (status === 240 || status === 247) { p += vlq(); continue; }
      const key = b[p++]; if (kind === 12) { if (ch !== 10) out.programs.add(key); continue; } if (kind === 13) continue; const vel = b[p++];
      if (kind === 9 && vel > 0) { if (ch === 10) out.drums.push([now / ppq, key]); else on.set(key, now); } else if ((kind === 8 || kind === 9) && on.has(key)) { out.piano.push([on.get(key)! / ppq, now / ppq, key]); on.delete(key); }
    }
    p = end;
  }
  const first = Math.min(...[...out.drums, ...out.piano].map((x) => x[0])), byAll = (x: number[], y: number[]): number => x[0] - y[0] || x[1] - y[1] || (x[2] ?? 0) - (y[2] ?? 0);
  out.drums = out.drums.map(([a, k]): [number, number] => [a - first, k]).sort(byAll); out.piano = out.piano.map(([a, z, k]): [number, number, number] => [a - first, z - first, k]).sort(byAll); return out;
}
const PC: Record<string, number[]> = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2], Gb: [6, 10, 1], Cb: [11, 3, 6], Abm: [8, 11, 3], Db: [1, 5, 8], Ebm: [3, 6, 10], Bbm: [10, 1, 5], Fdim: [5, 8, 11], Am: [9, 0, 4] };
const ON = { kick: [0, 2], snare: [1, 3], hihat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] };

test('[real plugin, real engine] 1281.4 three lanes with a bar of 4 beats: every chord on the piano at its place and length, the bar under it to the bar line, the keys 35, 38 and 42, one tempo', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    for (const [name, times, words] of [['lane_001', 4, 'four'], ['lane_002', 2, 'two'], ['lane_003', 3, '3']] as const) {
      const file = `${name} song.md`; await r.w.plugin.target.app.vault.create(file, said(`Make a score of [[${name}]] with [[bar_001]] as the drums, ${words} times.`)); await r.forge(file);
      const [[how, , , result]] = await r.run(file); assert.equal(how, 'append'); const data = JSON.parse(/```json\n([\s\S]*?)```/.exec(LANES[name])![1]), midi = readMidi(result.multi_staff_midi_base64);
      const total = data.chords.reduce((a: number, c: any) => a + c.beats, 0), bars = Math.ceil(total / 4); const want: Array<[number, number, number[]]> = [];
      for (let k = 0; k < times; k++) { let at = k * bars * 4; for (const c of data.chords) { want.push([at, at + c.beats, [...PC[c.chord]].sort((a, b) => a - b)]); at += c.beats; } }
      const got = new Map<string, number[]>(); for (const [a, z, key] of midi.piano) got.set(`${a}-${z}`, [...(got.get(`${a}-${z}`) ?? []), key % 12].sort((x, y) => x - y));
      assert.deepEqual([...got], want.map(([a, z, pcs]) => [`${a}-${z}`, pcs]), name);
      const drums: Array<[number, number]> = []; for (let k = 0; k < bars * times; k++) { for (const [v, key] of [['kick', 35], ['snare', 38], ['hihat', 42]] as const) for (const at of ON[v]) drums.push([k * 4 + at, key]); }
      assert.deepEqual(midi.drums, drums.sort((a, b) => a[0] - b[0] || a[1] - b[1]), name); assert.deepEqual([...new Set(midi.tempos)], [data.tempo_bpm], name); assert.deepEqual([...midi.programs], [0], 'a piano');
      const xml = String(result.content); assert.equal((xml.match(/<per-minute>/g) ?? []).length, 1, name); assert.equal((/<part id="[^"]*">([\s\S]*?)<\/part>/.exec(xml)![1].match(/<measure /g) ?? []).length, bars * times, name);
    }
    assert.deepEqual(r.asked, []); assert.deepEqual(r.w.errors, []);
  } finally { r.w.done(); }
});

test('[real plugin, real engine] 1281.5 a chord that is no triad: the engine says so in one sentence; a bar or a lane that is not there: the plugin says so and the note is not written', { skip: SKIP_REASON }, async () => {
  const r = await rig(), make = (p: string, s: string): Promise<unknown> => r.w.plugin.target.app.vault.create(p, said(s)); try {
    await make('seven.md', 'Make a score of [[lane_004]] with [[bar_001]] as the drums, two times.'); await r.forge('seven.md'); const shown = await r.run('seven.md');
    assert.equal(shown.length, 1); assert.deepEqual(shown[0].slice(0, 2), ['appendForgeError', 'seven']); assert.equal(shown[0][2].cause, "chord_lane_to_stream: chord 2 is 'C7'; a lane plays triads, written like C, F#m, Bdim, Caug");
    assert.equal(shown[0][2].suggested_fix, 'Chord 2 stands in the note lane_004. Write a triad there, then run this note again.');          // 1287: the lane is the note to repair, not this one
    for (const [p, sentence, message] of [['no bar.md', 'Make a score of [[lane_001]] with [[bar_077]] as the drums, four times.', 'There is no note named bar_077 in this vault, so there are no drums to play.'], ['no lane.md', 'Make a score of [[lane_077]].', 'There is no note named lane_077 in this vault, so there is no score to make.']]) {
      await make(p, sentence); r.shown.length = 0; await r.forge(p); assert.deepEqual(r.shown.map((x) => x[2]), [`Forge: ${p.slice(0, -3)}: ${message}`]); assert.ok(r.opened.length > 0, 'the panel, where the sentence stands, is opened'); assert.equal(r.w.store.get(p), said(sentence));
    }
    assert.deepEqual(r.asked, []);
  } finally { r.w.done(); }
});

test('[real plugin, real engine] 1281.6 the number changed by hand in the sentence, then Forge: the Recipe follows; without the drums part: the chords alone; a Recipe edited by hand is kept', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    await r.w.plugin.target.app.vault.create('song.md', said(SENTENCE)); await r.forge('song.md'); const change = (fn: (t: string) => string): Promise<void> => r.w.handEdit('song.md', fn);
    await change((t) => t.replace('four times', '2 times')); await r.forge('song.md'); assert.equal(recipe(r.w.store.get('song.md')!), 'Return Call [[chord_lane_to_stream]] with data=[[lane_001]], drums=[[bar_001]], n=2.');
    await change((t) => t.replace(' with [[bar_001]] as the drums, 2 times', '')); await r.forge('song.md'); assert.equal(recipe(r.w.store.get('song.md')!), 'Return Call [[chord_lane_to_stream]] with data=[[lane_001]].');
    const alone = (await r.run('song.md'))[0][3]; assert.equal(alone.has_percussion, false); assert.equal((String(alone.content).match(/<score-part /g) ?? []).length, 1); assert.equal((String(alone.content).match(/<pitch>/g) ?? []).length, 12, 'four triads');
    await change((t) => t.replace('data=[[lane_001]].', 'data=[[lane_003]].')); await r.forge('song.md'); assert.equal(recipe(r.w.store.get('song.md')!), 'Return Call [[chord_lane_to_stream]] with data=[[lane_003]].', 'the person\'s own Recipe is not written over'); assert.deepEqual(r.asked, []);
  } finally { r.w.done(); }
});

test('[real plugin, real engine] 1281.7 any other sentence, and this sentence in a vault that is not score-first, go the way they went: the model is asked, and nothing here writes a Recipe', { skip: SKIP_REASON }, async () => {
  for (const [toml, sentence] of [[undefined, 'Play [[lane_001]] with [[bar_001]] as the drums, four times.'], [undefined, `${SENTENCE} Slowly.`], ['name = "v"\nversion = "0.0.1"\ndomains = ["music"]\n', SENTENCE]] as const) {
    const r = await rig(toml); try { await r.w.plugin.target.app.vault.create('song.md', said(sentence)); await r.forge('song.md'); assert.deepEqual(r.asked, ['model'], sentence); assert.equal(r.w.store.get('song.md'), said(sentence)); } finally { r.w.done(); }
  }
});
