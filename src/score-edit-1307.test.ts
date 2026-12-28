// 2026-12-28-1307 (goal e, stage e3): EDIT AND UNDO in the score editor (scales/resources/html/score_edit.html), and chord names over the staff. Each gesture is tested by the one-line test of the checklist (forge-moda-bootstrap projects/e0-musescore-checklist-2026-12-24.md, the row's number in front).
// Real keys, pixels and sounds in real Chrome: scripts/dev/measure-score-edit-1307.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

import { SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { nameOf, openPage, rng } from './test-support/staff-names-1251.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), html = fs.readFileSync(path.join(BUNDLE, SCORE_EDIT_FILE), 'utf8'), show = fs.readFileSync(path.join(BUNDLE, 'scales/resources/html/score_show.html'), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!, load = (h: string): any => { const mod: any = { exports: {} }; vm.runInNewContext(scriptOf(h), { module: mod, Math, Array, JSON }); return mod.exports; };
const M = load(html), plain = (v: unknown): any => JSON.parse(JSON.stringify(v));
const NAMES: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', Esc: 'Escape', Del: 'Delete', Space: ' ' };
/** Keys as a person says them: "N 5 C Esc shift+Right cmd+C cmd+shift+Z". */
const event = (word: string): any => { const cmd = word.includes('cmd+'), shift = word.includes('shift+'), k = word.replace(/^(cmd\+|shift\+)+/, ''); return { key: NAMES[k] ?? (/^[A-Z]$/.test(k) && !shift ? k.toLowerCase() : k), cmd, shift, alt: false }; };
const run = (keys: string, start: any = {}): any => { let s = M.edStart(start), r: any = null; for (const w of keys.split(' ')) { r = M.edKey(s, event(w)); assert.ok(r, `${w} in "${keys}" is one of our keys`); s = r.state; } return { s, last: r }; };
const words = (s: any): string => { const d = M.edData(s); return d.notes.map((n: any) => `${n.rest ? 'r' : n.pitch}:${n.length}${n.tie ? '~' : ''}`).join(' ') + (d.chords ? ` | ${d.chords.map((c: any) => `${c.rest ? '-' : c.chord}:${c.beats}`).join(' ')}` : ''); };
const Q = (names: string): string => names.split(' ').map((n) => `${n}:1/4`).join(' ');

const GESTURES: [string, string, string, any?][] = [
  ['18 select a quarter, 6: it is a half', 'N 5 C D E Esc Right 6', 'C5:1/2 E5:1/4'],
  ['18 a shorter one leaves a rest', 'N 6 C D Esc Right 4', 'C5:1/8 r:3/8 D5:1/2'],
  ['18 a longer one takes a part of the next', 'N 5 C 6 D Esc Right 6', 'C5:1/2 r:1/4'],
  ['18 W doubles', 'N 5 C D E Esc Right W', 'C5:1/2 E5:1/4'],
  ['18 Q halves', 'N 5 C D Esc Right Q', 'C5:1/8 r:1/8 D5:1/4'],
  ['18 while writing Shift+W doubles the last one', 'N 5 C shift+W D', 'C5:1/2 D5:1/4'],
  ['18 the dot', 'N 5 C D Esc Right .', 'C5:3/8 r:1/8'],
  ['18 and off again', 'N 5 . C Esc Right .', 'C5:1/4 r:1/8'],
  ['18 a rest too', 'N 5 0 C Esc Right 4', 'r:1/8 r:1/8 C5:1/4'],
  ['18 a longer tied note takes what it was tied to', 'N 5 C T D Esc Right 6', 'C5:1/2 D5:1/4'],
  ['19 select a bar, R: the next bar is the same', 'N 5 C D E F Esc Right cmd+shift+Right R', Q('C5 D5 E5 F5 C5 D5 E5 F5')],
  ['19 R twice', 'N 5 C Esc Right R R', Q('C5 C5 C5')],
  ['19 over what stands there', 'N 5 C D E F Esc Right shift+Right R', Q('C5 D5 C5 D5')],
  ['19 while writing: the last note again', 'N 5 C R D', Q('C5 C5 D5')],
  ['20 a rest stands there', 'N 5 C D E Esc Right Right Del', 'C5:1/4 r:1/4 E5:1/4'],
  ['20 the key above Return too', 'N 5 C D E Esc Right Right Backspace', 'C5:1/4 r:1/4 E5:1/4'],
  ['20 a range', 'N 5 C 4 D E 5 F Esc Right shift+Right shift+Right Del', 'r:1/4 r:1/8 r:1/8 F5:1/4'],
  ['20 the tie goes with it', 'N 5 C T Esc Right Right Del', 'C5:1/4 r:1/4'],
  ['22 three notes, Cmd+Z three times: empty', 'N 5 C D E cmd+Z cmd+Z cmd+Z', ''],
  ['22 and Cmd+Shift+Z brings them back', 'N 5 C D E cmd+Z cmd+Z cmd+Z cmd+shift+Z cmd+shift+Z', Q('C5 D5')],
  ['22 a new note ends the redo', 'N 5 C D cmd+Z E', Q('C5 E5')],
  ['24 select C, Shift+Right twice: three notes', 'N 5 C D E F Esc Right shift+Right shift+Right Del', 'r:1/4 r:1/4 r:1/4 F5:1/4'],
  ['24 Shift+Left takes one back', 'N 5 C D E F Esc Right shift+Right shift+Right shift+Left Del', 'r:1/4 r:1/4 E5:1/4 F5:1/4'],
  ['26 copy bar 1, choose bar 2, paste: the same bar', 'N 5 C D E F 7 G Esc Right cmd+shift+Right cmd+C cmd+Right cmd+V', Q('C5 D5 E5 F5 C5 D5 E5 F5')],
  ['26 bar 2 is empty', 'N 5 C D E F Esc Right cmd+shift+Right cmd+C cmd+Right cmd+V', Q('C5 D5 E5 F5 C5 D5 E5 F5')],
  ['26 bar 1 is not full: bar 2 is still bar 2', 'N 5 C D Esc Right shift+Right cmd+C cmd+Right cmd+V', 'C5:1/4 D5:1/4 r:1/2 C5:1/4 D5:1/4'],
  ['26 cut', 'N 5 C D E F Esc Right cmd+X Right Right cmd+V', 'r:1/4 D5:1/4 C5:1/4 F5:1/4'],
  ['26 paste while writing', 'N 5 C D Esc Right shift+Right cmd+C N cmd+V cmd+V', Q('C5 D5 C5 D5')],
  ['23 and the arrows move what is chosen', 'N 5 C D E Esc cmd+End Left Up', Q('C5 D#5 E5')],
  ['23 a range, an octave', 'N 5 C D E Esc Right shift+Right cmd+Up', Q('C6 D6 E5')],
  ['N writes at the chosen place, over what stands there', 'N 5 C D E F Esc Right Right N G A', Q('C5 G4 A4 F5')],
  ['N, a shorter one over a longer one', 'N 6 C D Esc Right N 4 G', 'G4:1/8 r:3/8 D5:1/2'],
  ['while writing the arrows move the cursor', 'N 5 C D E Left Left G', Q('C5 G4 E5')],
  ['Backspace in the middle leaves a rest', 'N 5 C D E Left Backspace A', Q('C5 A4 E5')],
  ['37 C over bar 1, F over bar 2', 'N 5 C Esc Right cmd+K C cmd+Right F Esc', 'C5:1/4 r:3/4 r:1/1 | C:4 F:4'],
  ['37 Space goes to the next beat', 'N 5 C D E F Esc Right cmd+K C Space Space A m Space shift+# shift+C Backspace Backspace Esc', `${Q('C5 D5 E5 F5')} | C:2 Am:2`],
  ['37 ; does too, and # and b are read', 'N 7 C Esc Right cmd+K B B ; ; F shift+# M Esc', 'C5:1/1 | Bb:2 F#m:2'],
  ['37 the first beat has none', 'N 7 C Esc Right cmd+K Space Space G Esc', 'C5:1/1 | -:2 G:2'],
  ['37 a name is changed', 'N 7 C Esc Right cmd+K C Esc cmd+K M Esc', 'C5:1/1 | Cm:4'],
  ['37 and removed', 'N 7 C Esc Right cmd+K C Esc cmd+K Backspace Esc', 'C5:1/1'],
  ['37 and undone, one step a name', 'N 7 C Esc Right cmd+K C cmd+Right F Esc cmd+Z', 'C5:1/1 | C:4'],
  ['37 in 6/8 a beat is three eighths', 'N 5 . C D Esc Right cmd+K C Space G Esc', 'C5:3/8 D5:3/8 | C:1.5 G:1.5', { time: { n: 6, d: 8 } }],
  ['37 a range is copied with its names', 'N 5 C D E F Esc Right cmd+K C Space Space G Esc cmd+shift+Right cmd+C cmd+Right cmd+V', `${Q('C5 D5 E5 F5 C5 D5 E5 F5')} | C:2 G:2 C:2 G:2`],
];
for (const [name, keys, want, start] of GESTURES) test(`1307, ${name}: ${keys}`, () => assert.equal(words(run(keys, start).s), want));

test('1307, 23: Left and Right go note by note, with Cmd bar by bar, with Cmd+Home and Cmd+End to the ends; each says what is chosen, and a note sounds', () => {
  const start = 'N 5 C D E F G A B C 7 D Esc', at = (keys: string): string => run(`${start} ${keys}`).last.say;
  assert.equal(at('Right'), 'C 5, quarter, bar 1, beat 1.'); assert.equal(at('Right Right'), 'D 5, quarter, bar 1, beat 2.'); assert.equal(at('Left'), 'D 6, whole, bar 3, beat 1.');
  assert.equal(at('Right cmd+Right'), 'G 5, quarter, bar 2, beat 1.'); assert.equal(at('Right cmd+Right Right Right cmd+Left'), 'G 5, quarter, bar 2, beat 1.'); assert.equal(at('Right cmd+Right cmd+Left'), 'C 5, quarter, bar 1, beat 1.');
  assert.equal(at('Right cmd+End'), 'D 6, whole, bar 3, beat 1.'); assert.equal(at('Left cmd+Home'), 'C 5, quarter, bar 1, beat 1.'); assert.equal(at('Left Right'), 'The end: bar 4, beat 1.');
  assert.equal(run(`${start} Right`).last.sound, 72); assert.equal(at('Right shift+Right'), '2 chosen: bar 1, beat 1 to bar 1, beat 2.');
  for (const [keys, say] of [['Right Left', 'That is the start.'], ['Left Right Right', 'That is the end.']]) { const r = run(`${start} ${keys}`).last; assert.deepEqual([r.no, r.say], [true, say]); }
});

test('1307, 22: every change of the score is one step, a choice and a length for the next note are none; the choice comes back with it', () => {
  const KEYS = 'N 5 C . D Up cmd+Up 0 T R shift+W Left Backspace Esc Right 6 . Q Right shift+Right Down R cmd+C cmd+X Right cmd+V Del cmd+K C Space G Esc N A Esc'.split(' ');
  let s = M.edStart({}); const text = (x: any): string => words(x), seen = [text(s)]; for (const w of KEYS) { const r = M.edKey(s, event(w)); assert.ok(r, w); s = r.state; if (text(s) !== seen[seen.length - 1]) seen.push(text(s)); }
  assert.ok(seen.length > 14, `${seen.length} states`); const end = seen.length - 1;
  for (let i = end - 1; i >= 0; i--) { s = M.edKey(s, event('cmd+Z')).state; assert.equal(text(s), seen[i], `back to ${i}`); } let r = M.edKey(s, event('cmd+Z')); assert.deepEqual([r.no, r.say], [true, 'Nothing to undo.']);
  for (let i = 1; i <= end; i++) { s = M.edKey(s, event('cmd+shift+Z')).state; assert.equal(text(s), seen[i], `on to ${i}`); } r = M.edKey(s, event('cmd+shift+Z')); assert.deepEqual([r.no, r.say], [true, 'Nothing to redo.']);
  const chosen = run('N 5 C D E Esc Right Right Del Right cmd+Z').s; assert.deepEqual(plain(chosen.sel), [1, 1]);
});

test('1307: what cannot be is said in one sentence, and the score stays', () => {
  const T = 'N 5 C D Esc'; for (const [keys, say] of [
    [`${T} Right 1`, 'A sixteenth is the shortest note here: key 3.'], ['N 3 C Esc Right Q', 'A sixteenth is the shortest note here.'], ['N 7 C Esc Right W', 'A whole note is the longest one here.'], ['N 3 C Esc Right .', 'A sixteenth has no dot here: it would need a 32nd after it.'],
    [`${T} Right shift+Right 6`, 'Choose one note to change its length.'], [`${T} cmd+V`, 'Nothing is copied yet.'], [`${T} Right cmd+C Esc cmd+V`, 'Choose a place first: the arrows Left and Right choose a note.'], [`${T} Left Right Del`, 'Nothing stands here yet.'], [`${T} R`, 'Choose a note first: the arrows Left and Right.'],
    ['Right', 'Nothing is written yet.'], [`${T} C`, 'Press N to write.'], [`${T} Right cmd+K H Esc`, 'There is no chord "H" here: write a letter with # or b, then nothing, m, dim or aug.'], [`${T} Right cmd+K C 7 Space`, 'There is no chord "C7" here: write a letter with # or b, then nothing, m, dim or aug.'],
    ['N 0 Esc Right Up', 'A rest has no pitch: the arrows move a note.'],
  ] as const) { const before = run(keys.split(' ').slice(0, -1).join(' ') || 'N'), r = run(keys).last; assert.deepEqual([r.no, r.say], [true, say], keys); if (keys !== 'Right') assert.equal(words(r.state), words(before.s)); }
  let s = M.edStart({}); s = M.edKey(s, event('N')).state; for (const w of ['7', ...Array(32).fill('C')]) s = M.edKey(s, event(w)).state; s = M.edKey(M.edKey(s, event('Esc')).state, event('Left')).state; const r = M.edKey(s, event('R')); assert.deepEqual([r.no, r.say], [true, 'The score is full: 32 bars.']);
});

test('1307: keys that are not ours stay with the browser: Cmd+R, Cmd+A, Cmd+C with nothing chosen, Option+Left, Tab, F5, Esc with nothing chosen', () => {
  const s = run('N C Esc').s; for (const e of [{ key: 'r', cmd: true }, { key: 'a', cmd: true }, { key: 'c', cmd: true }, { key: 'x', cmd: true }, { key: 'ArrowLeft', alt: true }, { key: 'Tab' }, { key: 'F5' }, { key: 'Escape' }]) assert.equal(M.edKey(s, e), null, JSON.stringify(e));
});

test('1307: 1,200 random walks over all keys, in every time: the text is always read by the reader with the same pitches, lengths and chords; undo to the start is empty, redo to the end is the same', () => {
  const r = rng(1307), all = 'N N N C D E F G A B 0 T R 3 4 5 6 7 . W Q shift+W shift+Q Up Down cmd+Up cmd+Down Left Right Left Right shift+Left shift+Right cmd+Left cmd+Right cmd+shift+Right cmd+shift+Left cmd+Home cmd+End Del Backspace cmd+C cmd+X cmd+V cmd+V cmd+Z cmd+shift+Z Esc + - = cmd+K Space ;'.split(' '), times = ['2/2', '2/4', '3/4', '4/4', '3/8', '6/8', '9/8', '12/8']; let names = 0, ties = 0, most = 0;
  for (let w = 0; w < 1200; w++) {
    const [n, d] = times[w % 8]!.split('/').map(Number); let s = M.edStart({ key: ['C', 'G', 'F#', 'Bb', 'Cb', 'F#m', 'Ebm'][w % 7], time: { n, d } });
    for (let i = 0; i < 90; i++) { const before = words(s), x = M.edKey(s, event(all[Math.floor(r() * all.length)]!)); if (!x) continue; assert.ok(x.say, 'it says something'); if (x.no) assert.equal(words(x.state), before); s = x.state; assert.ok(s.at >= 0 && s.at <= s.notes.length && (!s.sel || s.sel.every((v: number) => v >= 0 && v <= s.notes.length))); }
    if (s.typing) { s = M.edKey(s, event('cmd+Z')).state; assert.equal(s.typing, null); }
    const drawn = M.edShown(s); assert.equal(drawn.score.error, undefined, JSON.stringify(M.edData(s))); const end = words(s); if (!end) continue;
    const text = M.edText(s), back = M.srRead(JSON.parse(text)); assert.equal(back.error, undefined, text); const flat: string[] = [], want: string[] = [];
    for (const e of back.bars.flat()) for (let k = 0; k < e.len; k++) flat.push(e.rest ? 'r' : String(e.notes[0].midi)); for (const q of s.notes) { for (let k = 0; k < q.len; k++) want.push(q.rest ? 'r' : String(q.midi)); if (q.tie) ties++; }
    assert.deepEqual(flat.slice(0, want.length), want); assert.ok(flat.slice(want.length).every((x) => x === 'r')); assert.deepEqual(plain(back.names.map((c: any) => [c.at, c.text])), plain(s.chords.map((c: any) => [c.at, c.text]))); names += s.chords.length; most = Math.max(most, back.bars.length);
    assert.equal(drawn.own.length, drawn.score.bars.flat().length); let steps = 0; while (s.past.length) { s = M.edKey(s, event('cmd+Z')).state; steps++; } assert.equal(words(s), ''); while (steps--) s = M.edKey(s, event('cmd+shift+Z')).state; assert.equal(words(s), end.replace(/$/, ''));
  }
  assert.ok(names > 40 && ties > 40 && most > 5, `${names} chords, ${ties} ties, ${most} bars`);
});

const press = (win: any, word: string): boolean => { const e = event(word); return !win.document.getElementById('sheet').dispatchEvent(new win.KeyboardEvent('keydown', { key: e.key, metaKey: e.cmd, shiftKey: e.shift, bubbles: true, cancelable: true })); };
const write = (win: any, keys: string): void => { for (const w of keys.split(' ')) press(win, w); };

test('1307, the page: what is chosen is marked, a range has a box, the end has the cursor\'s place; Esc takes the mark away', () => {
  const win = openPage(html), d = win.document, marked = (): string => [...d.querySelectorAll('.entry.chosen')].map((g: any) => g.getAttribute('data-index')).join(' '), boxes = (): any[] => [...d.querySelectorAll('.choice')];
  write(win, 'N 5 C D E F G Esc'); assert.equal(marked(), ''); assert.equal(boxes().length, 0); write(win, 'Right'); assert.equal(marked(), '0'); assert.equal(boxes().length, 1); const w1 = +boxes()[0].getAttribute('width'); write(win, 'shift+Right shift+Right'); assert.equal(marked(), '0 1 2'); assert.equal(boxes().length, 1); assert.ok(+boxes()[0].getAttribute('width') > 2 * w1);
  assert.equal(d.getElementById('msg').textContent, '3 chosen: bar 1, beat 1 to bar 1, beat 3.'); write(win, 'cmd+End Right'); assert.equal(marked(), ''); assert.equal(boxes().length, 1); write(win, 'Esc'); assert.equal(boxes().length, 0); assert.deepEqual(win.__errors, []);
});

test('1307, the page: a click chooses the note at that place, Shift+click the range up to it (edHit, and the click itself)', () => {
  const list = [{ left: 40, top: 0, bottom: 60 }, { left: 70, top: 0, bottom: 60 }, { left: 30, top: 60, bottom: 120 }]; for (const [x, y, want] of [[45, 20, 0], [69, 59, 0], [71, 20, 1], [300, 10, 1], [5, 10, 0], [50, 61, 2], [50, 400, 2]] as const) assert.equal(M.edHit(list, x, y), want, `${x}, ${y}`); assert.equal(M.edHit([], 1, 1), -1);
  const s = run('N 5 C D E Esc').s; assert.deepEqual(plain(M.edChoose(s, 1, false).state.sel), [1, 1]); assert.deepEqual(plain(M.edChoose(M.edChoose(s, 2, false).state, 0, true).state.sel), [2, 0]); assert.equal(words(M.edKey(M.edChoose(M.edChoose(s, 2, false).state, 0, true).state, event('Del')).state), 'r:1/4 r:1/4 r:1/4');
  const win = openPage(html), d = win.document; write(win, 'N 5 C D E Esc'); d.getElementById('sheet').dispatchEvent(new win.MouseEvent('click', { bubbles: true, clientX: 2, clientY: 2 })); assert.equal(d.querySelectorAll('.entry.chosen').length, 1); assert.deepEqual(win.__errors, []);
});

test('1307, 39 and 37, the page: Space starts at what is chosen; the chords sound an octave under their names, with the melody, and are drawn over the staff', () => {
  const win = openPage(html, '#tempo=120'), d = win.document, stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; const later: number[] = []; win.__schedule = (_fn: () => void, ms: number) => { later.push(ms); return later.length; };
  write(win, 'N 5 C D E F G A B C Esc Right cmd+K C cmd+Right G Esc'); assert.deepEqual([...d.querySelectorAll('.chord')].map((t: any) => t.textContent), ['C', 'G']); const midi = (from: number): string[] => stub.osc.slice(from).map((hz, i) => `${Math.round(69 + 12 * Math.log2(hz / 440))}@${(stub.times[from + i]! - 0.05).toFixed(2)}`).sort();
  let n = stub.osc.length; write(win, 'Esc Space'); assert.deepEqual(midi(n), ['72@0.00', '74@0.50', '76@1.00', '77@1.50', '79@2.00', '81@2.50', '83@3.00', '84@3.50', '48@0.00', '52@0.00', '55@0.00', '55@2.00', '59@2.00', '62@2.00'].sort()); assert.equal(Math.max(...later), 4000);
  write(win, 'Space Right cmd+Right'); n = stub.osc.length; later.length = 0; write(win, 'Space'); assert.deepEqual(midi(n), ['79@0.00', '81@0.50', '83@1.00', '84@1.50', '55@0.00', '59@0.00', '62@0.00'].sort()); assert.equal(Math.max(...later), 2000); assert.deepEqual(win.__errors, []);
});

test('1307, 37, the page: while a name is typed it stands over its beat, Space does not play, and the letters write no notes', () => {
  const win = openPage(html), d = win.document; write(win, 'N 7 C Esc Right cmd+K F shift+#'); assert.equal(d.querySelector('.chord.typing').textContent, 'F♯_'); assert.equal(d.querySelectorAll('.head').length, 1); write(win, 'Space'); assert.equal(d.getElementById('play').textContent, '▶ Play'); assert.equal(d.querySelectorAll('.chord').length, 2);
  write(win, 'Esc'); assert.deepEqual([...d.querySelectorAll('.chord')].map((t: any) => t.textContent), ['F♯']); assert.match(nameOf(d.getElementById('staff'))!, /Chords: F sharp over bar 1\.$/); assert.deepEqual(win.__errors, []);
});

test('1307, the reader: chords beside notes are the lane note\'s own list; what cannot be read is said; a lane note and a score without chords are read as before; the locked page has the same reader and engraver', () => {
  const score = (chords: any, notes: any = [{ pitch: 'C5', length: '1/1' }, { pitch: 'D5', length: '1/1' }]): any => M.srRead({ kind: 'score', notes, chords }); assert.deepEqual(plain(score([{ chord: 'C', beats: 4 }, { rest: true, beats: 2 }, { chord: 'F#m', beats: 2 }]).names.map((c: any) => [c.at, c.len, c.text])), [[0, 32, 'C'], [48, 16, 'F#m']]);
  for (const [chords, re] of [[[{ chord: 'H', beats: 4 }], /^Chord 1: there is no chord "H" here/], [[{ chord: 'C', beats: 0.3 }], /^Chord 1 has no length/], [[{ chord: 'C', beats: 8 }, { chord: 'G', beats: 4 }], /^Chord 2 stands after the last bar/]] as const) assert.match(score(chords).error, re);
  const lane = M.srRead({ kind: 'chord_lane', key: 'C', chords: [{ chord: 'C', beats: 4 }] }); assert.equal(lane.bars[0][0].notes.length, 3); assert.deepEqual(plain(lane.names), []);
  const L = load(show), text = { kind: 'score', notes: [{ pitch: 'C5', length: '1/1' }], chords: [{ chord: 'Bb', beats: 4 }] }; assert.deepEqual(plain(L.srRead(text)), plain(M.srRead(text)));
});
