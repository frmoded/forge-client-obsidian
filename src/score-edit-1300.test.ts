// 2026-12-25-1300 (goal e, stage e2): THE SCORE EDITOR (scales/resources/html/score_edit.html): a score written with the keys of MuseScore Studio. Each gesture is tested by the one-line test of the checklist (forge-moda-bootstrap projects/e0-musescore-checklist-2026-12-24.md, the row's number in front).
// The pure part is run as the page runs it; the page is opened in a DOM with key events. Real keys, pixels and sounds in real Chrome: scripts/dev/measure-score-edit-1300.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

import { buildScoreEdit, SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { nameOf, openPage, rng } from './test-support/staff-names-1251.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), html = fs.readFileSync(path.join(BUNDLE, SCORE_EDIT_FILE), 'utf8'), show = fs.readFileSync(path.join(BUNDLE, 'scales/resources/html/score_show.html'), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const M = ((): any => { const mod: any = { exports: {} }; vm.runInNewContext(scriptOf(html), { module: mod, Math, Array, JSON }); return mod.exports; })();
const plain = (v: unknown): any => JSON.parse(JSON.stringify(v));
/** Keys as a person says them: "N 5 C cmd+Up Up . 0 Backspace". */
const event = (word: string): any => { const cmd = word.startsWith('cmd+'), k = cmd ? word.slice(4) : word; return { key: { Up: 'ArrowUp', Down: 'ArrowDown', Esc: 'Escape' }[k] ?? (/^[A-Z]$/.test(k) ? k.toLowerCase() : k), cmd, shift: false, alt: false }; };
const type = (keys: string, start: any = {}): any => { let s = M.edStart(start), r: any = null; const said: string[] = [], sounds: number[] = []; for (const w of keys.split(' ')) { r = M.edKey(s, event(w)); assert.ok(r, `${w} is one of our keys`); s = r.state; said.push(r.say); if (r.sound !== null) sounds.push(r.sound); } return { s, said, sounds, last: r }; };
const notes = (keys: string, start?: any): string => M.edData(type(keys, start).s).notes.map((n: any) => `${n.rest ? 'r' : n.pitch}:${n.length}${n.tie ? '~' : ''}`).join(' ');

const GESTURES: [string, string, string, string, any?][] = [
  ['3 three quarter notes', 'N 5 C D E', 'C5:1/4 D5:1/4 E5:1/4', ''],
  ['3 every length', 'N 3 C 4 C 5 C 6 C 7 C', 'C5:1/16 C5:1/8 C5:1/4 C5:1/2 C5:1/1', ''],
  ['4 a dotted quarter', 'N 5 . C', 'C5:3/8', ''],
  ['5 note, rest, note', 'N 5 C 0 D', 'C5:1/4 r:1/4 D5:1/4', ''],
  ['6 the B just under the C', 'N 5 C B', 'C5:1/4 B4:1/4', ''],
  ['9 C, Up gives C sharp', 'N 5 C Up', 'C#5:1/4', ''],
  ['9 D, Down gives D flat', 'N 5 D Down', 'Db5:1/4', ''],
  ['10 C, Cmd+Up gives the C above', 'N 5 C cmd+Up', 'C6:1/4', ''],
  ['10 and Cmd+Down the one below', 'N 5 C cmd+Down', 'C4:1/4', ''],
  ['12 F sharp', 'N 5 + F', 'F#4:1/4', ''],
  ['12 a flat', 'N 5 - B', 'Bb4:1/4', ''],
  ['12 a natural against the key', 'N 5 = F', 'F4:1/4', '', { key: 'G' }],
  ['12 the sign is for one note', 'N 5 + F G', 'F#4:1/4 G4:1/4', ''],
  ['15 two tied quarter C', 'N 5 C T', 'C5:1/4~ C5:1/4', ''],
  ['Backspace takes the last one away', 'N 5 C D Backspace', 'C5:1/4', ''],
  ['Backspace on a tied note unties', 'N 5 C T Backspace', 'C5:1/4', ''],
  ['an arrow moves a tied note whole', 'N 5 C T Up', 'C#5:1/4~ C#5:1/4', ''],
  ['a letter reads the key', 'N 5 F', 'F#4:1/4', '', { key: 'G' }],
  ['a letter reads the bar: F sharp once, F sharp again', 'N 5 + F F', 'F#4:1/4 F#4:1/4', ''],
  ['and the next bar starts clean', 'N 7 + F F', 'F#4:1/1 F4:1/1', ''],
  ['after a rest the nearest is still to the last note', 'N 5 C cmd+Up 0 B', 'C6:1/4 r:1/4 B5:1/4', ''],
];
for (const [name, keys, want, , start] of GESTURES) test(`1300, ${name}: ${keys}`, () => assert.equal(notes(keys, start), want));

test('1300, 1: N starts and stops writing, Esc stops; before N the note keys say so and write nothing', () => {
  assert.equal(type('N').s.on, true); assert.equal(type('N N').s.on, false); assert.equal(type('N Esc').s.on, false);
  for (const w of ['C', '5', '0', 'Backspace', 'T', '+']) { const r = type(w); assert.equal(r.last.no, true, w); assert.equal(r.last.say, 'Press N to write.'); assert.equal(r.s.notes.length, 0); }
  assert.equal(M.edKey(M.edStart({}), event('Esc')), null, 'nothing to stop: the browser has the key');
});

test('1300, 41 and the spoken words: every new or changed note is heard, a rest, a tie and a removal are not; every action says what it did', () => {
  const r = type('N 5 C Up cmd+Up . 0 T Backspace Backspace Backspace'.replace(' T ', ' '));
  assert.deepEqual(plain(r.sounds), [72, 73, 85]);
  assert.deepEqual(plain(r.said), ['Writing. The next note goes to bar 1, beat 1.', 'Next: quarter.', 'C 5, quarter, bar 1, beat 1.', 'C sharp 5.', 'C sharp 6.', 'Next: dotted quarter.', 'Rest, dotted quarter, bar 1, beat 2.', 'Rest removed.', 'C sharp 6 removed.', 'Nothing to remove.']);
  assert.deepEqual(plain(type('N 5 C T').sounds), [72]); assert.equal(type('N 5 C T').last.say, 'C 5 tied, quarter, bar 1, beat 2.');
});

test('1300: what cannot be is said in one sentence, and nothing changes', () => {
  for (const [keys, say] of [['N 1', 'A sixteenth is the shortest note here: key 3.'], ['N 8', 'A whole note is the longest one here: key 7.'], ['N 3 .', 'A sixteenth has no dot here: it would need a 32nd after it.'], ['N T', 'A tie needs a note before it.'], ['N 0 T', 'A tie needs a note before it.'], ['N Up', 'Nothing is written yet.'], ['N 0 Up', 'The last one is a rest: the arrows move a note.'], ['N C cmd+Up cmd+Up', 'The notes here go from F 3 to G 6.']] as const) { const r = type(keys); assert.equal(r.last.no, true, keys); assert.equal(r.last.say, say); }
  let s = type('N 7').s; for (let i = 0; i < 32; i++) s = M.edKey(s, event('C')).state; const r = M.edKey(s, event('C')); assert.equal(r.say, 'The score is full: 32 bars.'); assert.equal(r.state.notes.length, 32);
  assert.match(M.edStart({ key: 'H' }).error, /There is no key "H"/); assert.match(M.edStart({ time: { n: 5, d: 4 } }).error, /There is no time signature "5\/4"/);
});

test('1300: keys that are not ours stay with the browser: Cmd+R, Cmd+A, Shift+C, Option+3, Tab, F5 (Cmd+C and Cmd+Z are ours since 1307; Cmd+C with nothing chosen is not)', () => {
  const s = type('N C').s; for (const e of [{ key: 'c', cmd: true }, { key: 'a', cmd: true }, { key: 'r', cmd: true }, { key: 'C', shift: true }, { key: '3', alt: true }, { key: 'Tab' }, { key: 'F5' }]) assert.equal(M.edKey(s, e), null, JSON.stringify(e));
  assert.equal(M.edKey(s, { key: 'D' }).state.notes.length, 2, 'caps lock gives a capital without Shift');
});

test('1300: 400 random walks over all keys, in every time and many keys: the text is always read by e1\'s reader, with the same pitches and lengths; the cursor stands after the last note', () => {
  const r = rng(1300), words = 'C D E F G A B C D E F G A B 0 T Up Down cmd+Up cmd+Down + - = . 3 4 5 6 7 Backspace'.split(' '), times = ['2/2', '2/4', '3/4', '4/4', '3/8', '6/8', '9/8', '12/8']; let ties = 0, most = 0;
  for (let w = 0; w < 400; w++) {
    const [n, d] = times[w % 8].split('/').map(Number); let s = M.edStart({ key: ['C', 'G', 'F#', 'Bb', 'Cb', 'F#m', 'Ebm'][w % 7], time: { n, d } }); s = M.edKey(s, event('N')).state;
    for (let i = 0; i < 60; i++) { const before = JSON.stringify(s), x = M.edKey(s, event(words[Math.floor(r() * words.length)])); assert.ok(x.say, 'it says something'); if (x.no) assert.equal(JSON.stringify(x.state), before); s = x.state; }
    const shown = M.edShown(s); assert.equal(shown.score.error, undefined, JSON.stringify(M.edData(s))); if (!s.notes.length) continue;
    const back = M.srRead(JSON.parse(M.edText(s))); assert.equal(back.error, undefined); assert.equal(`${back.time.n}/${back.time.d}`, times[w % 8]);
    const flat: any[] = back.bars.flat(), total = M.edTotal(s); let at = 0; const pieces: string[] = [], want: string[] = [];
    for (const e of flat) { if (at < total) for (let k = 0; k < e.len; k++) pieces.push(e.rest ? 'r' : String(e.notes[0].midi)); at += e.len; } for (const q of s.notes) { for (let k = 0; k < q.len; k++) want.push(q.rest ? 'r' : String(q.midi)); if (q.tie) ties++; }
    assert.deepEqual(pieces, want); most = Math.max(most, back.bars.length);
    const all: any[] = shown.score.bars.flat(); assert.equal(all.slice(0, shown.cursor).reduce((t, e) => t + e.len, 0), total); assert.equal(all[shown.cursor].rest, true);
  }
  assert.ok(ties > 50 && most > 5, `${ties} ties, ${most} bars`);
});

const press = (win: any, word: string): boolean => { const e = event(word); return !win.document.getElementById('sheet').dispatchEvent(new win.KeyboardEvent('keydown', { key: e.key, metaKey: e.cmd, bubbles: true, cancelable: true })); };
const write = (win: any, keys: string): void => { for (const w of keys.split(' ')) press(win, w === 'Space' ? ' ' : w); };

test('1300, the page: N shows the cursor, Esc removes it; the cursor moves on; the names are spoken; nothing is written before N', () => {
  const win = openPage(html), d = win.document, cursor = (): number | null => { const c = d.getElementById('cursor'); return c ? +c.getAttribute('x') : null; };
  assert.equal(cursor(), null); assert.equal(press(win, 'C'), true, 'the key is taken, not left to the page'); assert.equal(d.querySelectorAll('.head').length, 0); assert.equal(d.getElementById('msg').textContent, 'Press N to write.');
  write(win, 'N'); const x0 = cursor()!; assert.ok(x0 > 0); write(win, '5 C'); const x1 = cursor()!; assert.ok(x1 > x0); write(win, 'D E F'); assert.ok(cursor()! > x1); assert.equal(d.querySelectorAll('.head').length, 4); assert.equal(d.querySelectorAll('.barline').length, 2, 'an empty bar for the next note');
  assert.equal(d.getElementById('sr').textContent, 'F 5, quarter, bar 1, beat 4.'); assert.match(nameOf(d.getElementById('staff'))!, /Bar 1: C quarter, D quarter, E quarter, F quarter\. Bar 2: whole bar rest\.$/);
  write(win, 'Esc'); assert.equal(cursor(), null); assert.equal(d.querySelectorAll('.barline').length, 1); assert.deepEqual(win.__errors, []);
});

test('1300, the page: Space plays and stops, the notes light in turn, the sounds are the notes', () => {
  const win = openPage(html, '#tempo=120&key=G'), d = win.document, later: [number, () => void][] = []; win.__schedule = (fn: () => void, ms: number) => { later.push([ms, fn]); return later.length; };
  write(win, 'N 5 C 4 D D 6 T Esc Space'); assert.equal(d.getElementById('play').textContent, '■ Stop'); assert.deepEqual(later.map((l) => l[0]), [0, 500, 750, 1000, 2000]);
  const lit: string[] = []; for (const [, fn] of later) { fn(); lit.push([...d.querySelectorAll('.entry.sounding')].map((g: any) => g.getAttribute('data-index')).join()); } assert.deepEqual(lit, ['0', '1', '2', '3', '']); assert.equal(d.getElementById('play').textContent, '▶ Play');
  write(win, 'Space Space'); assert.equal(d.getElementById('sr').textContent, 'Stopped.'); assert.deepEqual(win.__errors, []);
});

test('1300, the page: "Copy as score" gives e1\'s plain data, no word of Forge in it, and the locked page draws it', () => {
  const win = openPage(html, '#key=Bb&time=3/4&tempo=90'), d = win.document; assert.equal(d.getElementById('copy').disabled, true); write(win, 'N 5 B . D 4 E'); d.getElementById('copy').click(); const text = d.getElementById('text').value;
  assert.deepEqual(JSON.parse(text), { kind: 'score', key: 'Bb major', tempo_bpm: 90, time: { n: 3, d: 4 }, notes: [{ pitch: 'Bb4', length: '1/4' }, { pitch: 'D5', length: '3/8' }, { pitch: 'Eb5', length: '1/8' }] }); assert.doesNotMatch(text, /forge|\[\[/i); assert.equal(d.getElementById('box').hidden, false);
  const mod: any = { exports: {} }; vm.runInNewContext(scriptOf(show), { module: mod, Math, Array }); const read = mod.exports.srRead(JSON.parse(text)); assert.equal(read.error, undefined); assert.equal(mod.exports.srWords(read), 'Treble staff, 3 4 time, B flat major. Bar 1: B flat quarter, D dotted quarter, E flat eighth.');
  write(win, 'C'); assert.equal(d.getElementById('box').hidden, true, 'the text was of the score before');
});

test('1300, the page: the buttons are the same keys; a setting that cannot be read is said in the reader\'s words', () => {
  const win = openPage(html), d = win.document, click = (k: string): void => d.querySelector(`[data-key="${k}"]`).click(); click('6'); assert.equal(d.getElementById('write').getAttribute('aria-pressed'), 'true', 'a length starts writing'); assert.equal(d.querySelector('[data-key="6"]').getAttribute('aria-pressed'), 'true'); click('+'); write(win, 'F'); assert.match(nameOf(d.getElementById('staff'))!, /Bar 1: F sharp half, half rest/);
  assert.match(openPage(html, '#time=5/4').document.getElementById('wrap').textContent, /There is no time signature "5\/4" here/); assert.match(openPage(html, '#time=x').document.getElementById('wrap').textContent, /no time signature/);
});

test('1300: the page is the generator\'s, and it holds the locked page\'s reader and engraver byte for byte', () => {
  assert.equal(html, buildScoreEdit(BUNDLE)); for (const name of ['score reader', 'score engraver']) { const cut = (h: string): string => new RegExp(`  // ==== ${name} BEGIN[^]*?// ==== ${name} END =+`).exec(h)![0]; assert.equal(cut(html), cut(show), name); }
  assert.doesNotMatch(html, /fetch\(|XMLHttpRequest|localStorage|\btitle=/);
});
