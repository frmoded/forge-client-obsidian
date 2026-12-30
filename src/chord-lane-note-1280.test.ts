// 2026-12-24-1280 (goal b, stage b5): THE CHORD LANE IS A NOTE. "Copy as lane" on the Time board (circle_to_score.html) puts the board's key, tempo and chords on the clipboard as plain data; "New progression from clipboard" of a music vault makes progressions/lane_NNN.md of it.
// What a lane is has ONE text, src/chord-lane-core.mjs: the plugin imports it and the page carries its lines; every case here is asked of both. Then the page by its buttons, and the REAL plugin in an in-memory vault. Real Chrome: scripts/dev/measure-copy-as-lane-1280.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { lnChord, lnJson, lnRead } from './chord-lane-core.mjs';
import { laneNote, newLaneFromClipboard, nextLaneName } from './lane-clipboard-core.ts';
import { isFileExistsError } from './score-first-core.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { goodBars, random } from './test-support/bars-1258.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), HTML = buildCircleToScore(VAULT);
const script = /<script>([\s\S]*?)<\/script>/.exec(HTML)![1], page: any = pureOf(script), plain = (x: unknown): any => JSON.parse(JSON.stringify(x));
const RINGS = ['major', 'minor'], SEATS = RINGS.flatMap((ring) => [...Array(12).keys()].map((sector) => ({ ring, sector }))), KEYS: { id: string; name: string }[] = plain(page.csKeys());
const LANE = { kind: 'chord_lane', key: 'Gb major', tempo_bpm: 90, chords: [{ chord: 'Gb', beats: 1 }, { chord: 'Abm', beats: 4 }, { chord: 'Fdim', beats: 2 }, { chord: 'Dbaug', beats: 16 }] };
/** The board's data with the notes its staff draws (2026-12-25-1301: the page's data holds a chord's name and its beats, no more). */
const boardOf = (bars: any[], key: any, tempo: number): any => { const b = plain(page.csBoardData(bars, key, tempo)); b.bars.forEach((x: any, i: number) => { x.notes = plain(page.csTriad(bars[i].seat, key)).map((n: any) => 'CDEFGAB'[n.l] + (n.a > 0 ? '#'.repeat(n.a) : '-'.repeat(-n.a)) + (4 + Math.floor((n.pos + 2) / 7))); }); return b; };
const both = (text: string): any => { const a = plain(lnRead(text)); assert.deepEqual(plain(page.lnRead(text)), a, 'the page and the plugin say the same'); return a; };

test('1280.1 one text: the page carries the very lines the plugin imports; without them and the button it is the page before 1280, byte for byte; the bundled page is the built one', () => {
  const core = fs.readFileSync(path.join(import.meta.dirname, 'chord-lane-core.mjs'), 'utf8'), block = /^  \/\/ ==== chord lane BEGIN [\s\S]*?^  \/\/ ==== chord lane END =+$/m.exec(core)![0];
  assert.equal(HTML.split(block).length, 2); assert.equal(core.slice(core.indexOf(block) + block.length).trim(), 'export { lnChord, lnJson, lnRead };');
  const was = undoThrough(HTML, '1280'); assert.equal(Buffer.byteLength(was), 139884); assert.doesNotMatch(was, /cs-lane|lnRead|chord lane BEGIN/);
  assert.equal(fs.readFileSync(path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html'), 'utf8'), HTML);
});

test('1280.2 every chord of the board in every key: 24 seats in 13 keys copied and read back are the board\'s chords, by name and by the notes the board draws', () => {
  let n = 0;
  for (const k of KEYS) for (let from = 0; from < 24; from += 8) {
    const key = page.csKey(k.id), bars = SEATS.slice(from, from + 8).map((seat, i) => ({ seat, beats: [1, 2, 4][i % 3] })), board = boardOf(bars, key, 60 + n % 121), out = plain(page.csLaneText(board)); assert.equal(out.ok, true, `${k.name}: ${out.message}`);
    assert.match(out.text, /^```json\n\{[\s\S]*\}\n```\n$/); const got = both(out.text); assert.equal(got.ok, true); assert.deepEqual([got.lane.key, got.lane.tempo_bpm], [k.name.replace('♯', '#').replace('♭', 'b'), board.tempo_bpm]);
    assert.deepEqual(got.lane.chords.map((c: any) => [lnChord(c.chord)!.pitches, c.beats]), board.bars.map((b: any) => [b.notes, b.beats]), k.name);
    assert.deepEqual(got.lane.chords.map((c: any) => c.chord.replaceAll('#', '♯').replace(/(?<=^[A-G])b+/, (s: string) => '♭'.repeat(s.length))), board.bars.map((b: any) => b.chord)); n += 8;
  }
  assert.equal(n, 13 * 24);
});

/** [what is wrong, the lane, the sentence]. */
const BAD: [string, unknown, RegExp][] = [
  ['a seventh', { ...LANE, chords: [{ chord: 'F', beats: 4 }, { chord: 'C7', beats: 4 }] }, /^chord 2 is "C7", and a lane holds triads only, such as C, F#m, Bdim or Caug\.$/],
  ['a suspended chord', { ...LANE, chords: [{ chord: 'Gsus4', beats: 4 }] }, /^chord 1 is "Gsus4", and a lane holds triads only/], ['a numeral', { ...LANE, chords: [{ chord: 'IV', beats: 4 }] }, /^chord 1 is "IV"/], ['a chord that is a number', { ...LANE, chords: [{ chord: 5, beats: 4 }] }, /^chord 1 is 5,/],
  ['a triad nobody can spell', { ...LANE, chords: [{ chord: 'Fbbdim', beats: 4 }] }, /^chord 1 is "Fbbdim"/],
  ['half a beat', { ...LANE, chords: [{ chord: 'C', beats: 0.5 }] }, /^chord 1 must last a whole number of beats from 1 to 16, not 0\.5\.$/], ['no beats', { ...LANE, chords: [{ chord: 'C' }] }, /^chord 1 must say its chord and its beats\.$/], ['17 beats', { ...LANE, chords: [{ chord: 'C', beats: 17 }] }, /from 1 to 16, not 17/],
  ['a field more in a chord', { ...LANE, chords: [{ chord: 'C', beats: 4, numeral: 'I' }] }, /^chord 1 has a field that no chord has: "numeral"\.$/], ['a chord that is only its name', { ...LANE, chords: ['C'] }, /^chord 1 must say/],
  ['no chords', { ...LANE, chords: [] }, /^the lane has no chords in it\.$/], ['65 chords', { ...LANE, chords: Array(65).fill({ chord: 'C', beats: 1 }) }, /^the lane has 65 chords, and 64 is the most\.$/],
  ['no key', { ...LANE, key: undefined }, /it does not say its key\.$/], ['a mode', { ...LANE, key: 'D dorian' }, /^the key must be a note and major or minor, such as "Gb major", not "D dorian"\.$/], ['no tempo', { ...LANE, tempo_bpm: undefined }, /it does not say its tempo\.$/], ['tempo 300', { ...LANE, tempo_bpm: 300 }, /^the tempo must be a whole number from 40 to 240, not 300\.$/],
  ['a tempo in words', { ...LANE, tempo_bpm: '90' }, /not "90"\.$/], ['another kind', { ...LANE, kind: 'melody' }, /^the kind must be "chord_lane", not "melody"\.$/], ['a field more', { ...LANE, swing: 10 }, /^the lane has a field that no chord lane has: "swing"\.$/],
  ['a drum bar', goodBars(1)[0], /^this is a drum bar, not a chord lane\.$/], ['a list', [LANE], /^this text is not a chord lane\.$/], ['a number', 7, /^this text is not a chord lane\.$/], ['nothing', null, /^this text is not a chord lane\.$/],
];
test('1280.3 what is no lane is refused in one plain sentence, the same on the page and in the plugin; a chord that is no triad is named', () => {
  for (const [what, bad, says] of BAD) { const r = both(JSON.stringify(bad)); assert.equal(r.ok, false, what); assert.match(r.message, says, what); }
  for (const t of ['', 'hello', '{', '```json\nC F G C\n```']) assert.deepEqual(both(t), { ok: false, message: 'this text is not a chord lane.' }); assert.ok(BAD.length >= 10);
});

test('1280.4 a lane typed by hand: signs either way, any order of its fields, alone, in a fence or in a whole note; writing and reading 300 made-up lanes changes nothing; a damaged text never throws', () => {
  assert.deepEqual(both('{"chords":[{"beats":4,"chord":"G♭"},{"chord":"B°","beats":2},{"chord":"C+","beats":1},{"chord":"F♯m","beats":1}],"tempo_bpm":120,"key":"E♭ minor","kind":"chord_lane"}'), { ok: true, lane: { kind: 'chord_lane', key: 'Eb minor', tempo_bpm: 120, chords: [{ chord: 'Gb', beats: 4 }, { chord: 'Bdim', beats: 2 }, { chord: 'Caug', beats: 1 }, { chord: 'F#m', beats: 1 }] } });
  const r = random(1280), int = (n: number): number => Math.floor(r() * n), names = [...'CDEFGAB'].flatMap((l) => ['', '#', 'b'].flatMap((a) => ['', 'm', 'dim', 'aug'].map((k) => l + a + k))).filter((c) => lnChord(c)); assert.ok(names.length > 70, String(names.length)); let refused = 0;
  for (let i = 0; i < 300; i++) {
    const lane: any = { kind: 'chord_lane', key: `${'CDEFGAB'[int(7)]}${['', '#', 'b'][int(3)]} ${['major', 'minor'][int(2)]}`, tempo_bpm: 40 + int(201), chords: Array.from({ length: 1 + int(64) }, () => ({ chord: names[int(names.length)], beats: 1 + int(16) })) }, text = lnJson(lane);
    for (const t of [text, `\`\`\`json\n${text}\n\`\`\``, laneNote('lane_001', lane), laneNote('lane_001', lane).replaceAll('\n', '\r\n')]) assert.deepEqual(both(t), { ok: true, lane }); assert.equal(page.lnJson(lane), text);
    const cut = int(text.length - 1), hurt = both(i % 2 ? text.slice(0, cut) : text.slice(0, cut) + text.slice(cut + 1 + int(9))); if (!hurt.ok) refused++;
  }
  assert.ok(refused > 200, String(refused));
});

test('1280.5 the note: plain data with no plugin syntax, a description that says what is in it; the next name is one past the highest', () => {
  assert.equal(laneNote('lane_002', LANE as any), '---\ntype: data\ncontent_type: json\ndescription: "lane_002 — 4 chords in G♭ major, 23 beats, tempo 90."\n---\n\n```json\n{\n  "kind": "chord_lane",\n  "key": "Gb major",\n  "tempo_bpm": 90,\n  "chords": [\n    { "chord": "Gb", "beats": 1 },\n    { "chord": "Abm", "beats": 4 },\n    { "chord": "Fdim", "beats": 2 },\n    { "chord": "Dbaug", "beats": 16 }\n  ]\n}\n```\n');
  assert.match(laneNote('lane_001', { ...LANE, key: 'B minor', chords: [{ chord: 'Bm', beats: 1 }] } as any), /1 chord in B minor, 1 beat, tempo 90\./);
  assert.deepEqual([nextLaneName([]), nextLaneName(['lane_001', 'lane_007', 'bar_099', 'lane_x', 'my lane_100']), nextLaneName(['lane_1200'])], ['lane_001', 'lane_008', 'lane_1201']);
});

test('1280.6 the ways it can fail: one notice each and no note; a name taken in the same instant takes the next number, three different ones at the most', async () => {
  const run = async (over: any = {}) => { const said: string[] = [], tried: string[] = [], opened: string[] = []; const got = await newLaneFromClipboard<string>({ read: async () => lnJson(LANE as any), ensureFolder: async () => {}, names: () => ['lane_001'], taken: () => false, create: async (p) => { tried.push(p); return p; }, open: async (f) => { opened.push(f); }, isAlreadyExists: isFileExistsError, notify: (m) => said.push(m), ...over }); return { got, said, tried, opened }; };
  assert.deepEqual(await run(), { got: 'progressions/lane_002.md', said: [], tried: ['progressions/lane_002.md'], opened: ['progressions/lane_002.md'] });
  const quiet = console.error; console.error = () => {};
  try {
    for (const [over, says] of [[{ read: async () => ' \n' }, /^No new progression: the clipboard is empty\.$/], [{ read: async () => 'hello' }, /^No new progression: this text is not a chord lane\.$/], [{ read: async () => { throw new Error('denied'); } }, /could not be read: denied$/], [{ read: async () => JSON.stringify(BAD[0][1]) }, /^No new progression: chord 2 is "C7", and a lane holds triads only/], [{ ensureFolder: async () => { throw new Error('no room'); } }, /could not be made: no room$/]] as const) { const r = await run(over); assert.deepEqual([r.got, r.said.length, r.tried], [null, 1, []]); assert.match(r.said[0], says); }
    const shut = await run({ open: async () => { throw new Error('no tab'); } }); assert.deepEqual([shut.got, shut.said], ['progressions/lane_002.md', ['progressions/lane_002.md was made, but it could not be opened: no tab']]);
    const tried: string[] = [], taken = async (p: string): Promise<string> => { tried.push(p); if (tried.length < 3) throw new Error('File already exists.'); return p; }, r = await run({ create: taken }); assert.deepEqual([r.got, tried], ['progressions/lane_004.md', ['lane_002', 'lane_003', 'lane_004'].map((n) => `progressions/${n}.md`)]);
    const never = await run({ create: async () => { throw new Error('File already exists.'); } }); assert.equal(never.got, null); assert.match(never.said[0], /kept being taken/);
  } finally { console.error = quiet; }
});

const MOUNT = '  mount($("app"), { ask: true });';
function open(cfg: unknown, copies = true) {
  const stub = audioStub(), win: any = new Window({ url: 'http://localhost/' }), copied: string[] = []; win.AudioContext = stub.Ctx; win.__schedule = () => 1; win.__unschedule = () => {}; win.__cfg = cfg;
  win.document.execCommand = () => { const t = win.document.getElementById('cs-note'); copied.push(t.value.slice(t.selectionStart, t.selectionEnd)); return copies; };
  assert.equal(script.split(MOUNT).length, 2); win.document.write(HTML.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(script.replace(MOUNT, '  window.__b = mount($("app"), window.__cfg);'));
  const $ = (id: string): any => win.document.getElementById(id); return { $, win, copied, click: (id: string) => $(id).dispatchEvent(new win.MouseEvent('click', { bubbles: true })) };
}
const bar = (ring: string, sector: number, beats: number) => ({ seat: { ring, sector }, beats });
test('1280.7 the button: grey on an empty board and during the ask; the box shows and copies the whole lane; an edit puts the box away', () => {
  const p = open({ ask: true, key: '6g', tempo: 90, bars: [bar('major', 6, 1), bar('minor', 8, 4)] }); assert.equal(p.$('cs-lane').textContent, 'Copy as lane'); assert.equal(p.$('cs-lane').disabled, false);
  p.click('cs-lane'); const got: any = lnRead(p.copied[0]); assert.deepEqual([got.lane.key, got.lane.tempo_bpm, got.lane.chords.map((c: any) => c.beats)], ['Gb major', 90, [1, 4]]); assert.equal(p.$('cs-note').value, p.copied[0]); assert.equal(p.$('cs-copied').textContent, 'Copied: the key, the tempo and the chords.'); assert.equal(p.$('cs-notebox').hidden, false);
  p.click('cs-clear'); assert.deepEqual([p.$('cs-lane').disabled, p.$('cs-notebox').hidden], [true, true]); p.click('cs-undo'); assert.equal(p.$('cs-lane').disabled, false); p.click('cs-ask'); assert.equal(p.$('cs-lane').disabled, true);
  const no = open({ bars: [bar('major', 0, 4)] }, false); no.click('cs-lane'); assert.match(no.$('cs-copied').textContent, /press Cmd\+C or Ctrl\+C/); assert.equal((lnRead(no.copied[0]) as any).ok, true);
});

const ID = 'new-progression-from-clipboard';
test('[real plugin] 1280.8 boards of three keys become the next notes in progressions/, each in a tab of its own, and read back as the boards\' chords; C7 makes no note and is named', async () => {
  const w = await musicTabsWorld(await realMusicPlugin()), was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); let clip = '';
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { ...(globalThis.navigator ?? {}), platform: 'MacIntel', userAgent: 'node', clipboard: { readText: async () => clip } } });
    const make = w.plugin.commands.get(ID)!; assert.equal(make.name, 'New progression from clipboard'); assert.equal(make.checkCallback!(true), true); let n = 0;
    for (const id of ['0', '6g', '9']) {
      const board = boardOf([bar('major', 0, 4), bar('major', 11, 1), bar('minor', 1, 2), bar('major', 7, 4)], page.csKey(id), 100 + n), before = new Set(w.store.keys()); clip = page.csLaneText(board).text; make.checkCallback!(false); await w.settle(400); n++;
      const made = [...w.store.keys()].filter((k) => !before.has(k)); assert.deepEqual(made, [`progressions/lane_00${n}.md`]); const got: any = lnRead(w.store.get(made[0])!); assert.equal(got.ok, true); assert.equal(got.lane.tempo_bpm, 99 + n);
      assert.deepEqual(got.lane.chords.map((c: any) => [lnChord(c.chord)!.pitches, c.beats]), board.bars.map((b: any) => [b.notes, b.beats])); assert.ok(w.leaves.some((l: any) => l.view?.file?.path === made[0]), 'it opened');
    }
    const before = w.store.size, said = w.notices.length; clip = JSON.stringify(BAD[0][1]); make.checkCallback!(false); await w.settle(400); assert.equal(w.store.size, before); assert.deepEqual(w.notices.slice(said), ['[forge-notice] No new progression: chord 2 is "C7", and a lane holds triads only, such as C, F#m, Bdim or Caug.']);
  } finally { if (was) Object.defineProperty(globalThis, 'navigator', was); w.done(); }
});

test('[real plugin] 1280.9 P3: a vault that is not a music vault has no such command; the code that names it stands after the profile\'s gate; no note and no other page of the vault speaks of a lane\'s copy', async () => {
  const w = await musicTabsWorld(await realMusicPlugin(), {}, { toml: 'name = "plain"\nversion = "0.1.0"\n' }); try { await w.settle(300); assert.equal(w.plugin.commands.get(ID), undefined); } finally { w.done(); }
  const src = import.meta.dirname, users = fs.readdirSync(src).filter((f) => /\.m?ts$/.test(f) && !f.endsWith('.test.ts') && fs.readFileSync(path.join(src, f), 'utf8').includes("from './lane-clipboard-core.ts'")); assert.deepEqual(users, ['score-clipboard-core.ts', 'score-first.ts']);          // 2026-12-29-1320a (deliberate): "New score from clipboard" takes the same ports (a type)
 
  const body = fs.readFileSync(path.join(src, 'score-first.ts'), 'utf8'), gate = body.indexOf('if (!newBarAvailable(scoreFirst)) return;'); assert.ok(gate > 0 && body.indexOf('id: LANE_FROM_CLIPBOARD_COMMAND_ID') > gate);
  const files = fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(html|md)$/.test(f)); assert.deepEqual(files.filter((f) => /Copy as lane|lnRead/.test(fs.readFileSync(path.join(VAULT, f), 'utf8'))), ['circle_of_fifths/resources/html/circle_to_score.html']);
});
