// 2026-12-28-1307a (the end of goal e, stage e3): A DRUM STAFF in the score editor (scales/resources/html/score_edit.html): row 38 of the checklist (forge-moda-bootstrap projects/e0-musescore-checklist-2026-12-24.md). Option+Down and Option+Up go from staff to staff; K, S and H write kick, snare and hi-hat.
// Real keys, pixels and sounds in real Chrome: scripts/dev/measure-score-edit-1307a.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

import { buildScoreEdit, SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { nameOf, openPage, rng } from './test-support/staff-names-1251.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (f: string): string => fs.readFileSync(path.join(BUNDLE, f), 'utf8'), html = read(SCORE_EDIT_FILE), show = read('scales/resources/html/score_show.html'), box = read('music_instruments/resources/html/rhythm_box.html');
const load = (h: string): any => { const mod: any = { exports: {} }; vm.runInNewContext(/<script>([\s\S]*?)<\/script>/.exec(h)![1]!, { module: mod, Math, Array, JSON, Object }); return mod.exports; };
const M = load(html), plain = (v: unknown): any => JSON.parse(JSON.stringify(v));
const NAMES: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', Esc: 'Escape', Del: 'Delete', Space: ' ' };
/** Keys as a person says them: "N 5 C alt+Down 4 K shift+H Esc cmd+Z". */
const event = (word: string): any => { const cmd = word.includes('cmd+'), shift = word.includes('shift+'), alt = word.includes('alt+'), k = word.replace(/^(cmd\+|shift\+|alt\+)+/, ''); return { key: NAMES[k] ?? (/^[A-Z]$/.test(k) && !shift ? k.toLowerCase() : k), cmd, shift, alt }; };
const run = (keys: string, start: any = {}): any => { let s = M.edStart(start), r: any = null; for (const w of keys.split(' ')) { r = M.edKey(s, event(w)); assert.ok(r, `${w} in "${keys}" is one of our keys`); s = r.state; } return { s, last: r }; };
const line = (list: any[]): string => list.map((n: any) => `${n.rest ? 'r' : n.hits ? n.hits.map((h: string) => h[0]).join('') : n.pitch}:${n.length}`).join(' ');
/** The drums as one line: k, s, h for the hits (ks: both at once), r for a rest. */
const drums = (s: any): string => line(M.edData(s).drums ?? []), notes = (s: any): string => line(M.edData(s).notes);
const D = 'N alt+Down', ROCK = '4 H shift+K H H shift+S H H shift+K H H shift+S H';

const GESTURES: [string, string, string, any?][] = [
  ['38 the drum staff, N, 5, K: a kick of one beat', 'alt+Down N 5 K', 'k:1/4'],
  ['38 kick, snare, hi-hat', `${D} 5 K S H`, 'k:1/4 s:1/4 h:1/4'],
  ['38 Shift adds a drum to the last hit', `${D} 5 H shift+K S`, 'kh:1/4 s:1/4'],
  ['38 all three', `${D} 5 H shift+S shift+K`, 'ksh:1/4'],
  ['38 Shift again takes it away', `${D} 5 H shift+K shift+K`, 'h:1/4'],
  ['38 a rock bar', `${D} ${ROCK}`, 'kh:1/8 h:1/8 sh:1/8 h:1/8 kh:1/8 h:1/8 sh:1/8 h:1/8'],
  ['38 a rest', `${D} 5 K 0 S`, 'k:1/4 r:1/4 s:1/4'],
  ['18 another length', `${D} 5 K S H Esc cmd+Home 6`, 'k:1/2 h:1/4'],
  ['18 the dot, W and Q', `${D} 5 K S Esc cmd+Home . W Q`, 'k:3/8 r:3/8'],
  ['19 a bar again', `${D} ${ROCK} Esc cmd+Home cmd+shift+Right R`, 'kh:1/8 h:1/8 sh:1/8 h:1/8 kh:1/8 h:1/8 sh:1/8 h:1/8 kh:1/8 h:1/8 sh:1/8 h:1/8 kh:1/8 h:1/8 sh:1/8 h:1/8'],
  ['19 while writing', `${D} 4 K R S`, 'k:1/8 k:1/8 s:1/8'],
  ['20 a rest stands there', `${D} 5 K S H Esc cmd+Home Right Backspace`, 'k:1/4 r:1/4 h:1/4'],
  ['22 undo and redo', `${D} 5 K S H cmd+Z cmd+Z cmd+shift+Z`, 'k:1/4 s:1/4'],
  ['22 the added drum is one step', `${D} 5 K shift+H cmd+Z`, 'k:1/4'],
  ['24 a range', `${D} 5 K S H K Esc cmd+Home shift+Right shift+Right Del`, 'r:1/4 r:1/4 r:1/4 k:1/4'],
  ['26 copy and paste', `${D} 5 K S Esc cmd+Home shift+Right cmd+C cmd+Right cmd+V`, 'k:1/4 s:1/4 r:1/2 k:1/4 s:1/4'],
  ['26 cut', `${D} 5 K S H Esc cmd+Home cmd+X Right Right cmd+V`, 'r:1/4 s:1/4 k:1/4'],
  ['38 Shift changes the hit that is chosen', `${D} 5 K S Esc cmd+Home shift+H`, 'kh:1/4 s:1/4'],
  ['38 N writes over what is chosen', `${D} 5 K S H Esc cmd+Home Right N K`, 'k:1/4 k:1/4 h:1/4'],
  ['38 in 6/8', `${D} 4 K H H S H H`, 'k:1/8 h:1/8 h:1/8 s:1/8 h:1/8 h:1/8', { time: { n: 6, d: 8 } }],
];
for (const [name, keys, want, start] of GESTURES) test(`1307a, ${name}: ${keys}`, () => assert.equal(drums(run(keys, start).s), want));

test('1307a: Option+Down and Option+Up go to the same place on the other staff, writing or choosing; the notes stay what they were', () => {
  const T = 'N 5 C D E F Esc'; let r = run(`${T} Right Right alt+Down`); assert.equal(r.last.say, 'Drums. The end: bar 1, beat 1.'); r = run(`${T} cmd+Home alt+Down N 5 K S H Esc alt+Up`); assert.equal(notes(r.s), 'C5:1/4 D5:1/4 E5:1/4 F5:1/4'); assert.equal(drums(r.s), 'k:1/4 s:1/4 h:1/4');
  r = run(`${T} alt+Down N 5 K S H Esc cmd+Home Right alt+Up`); assert.deepEqual([r.last.say, r.last.sound, plain(r.s.sel)], ['Notes. D 5, quarter, bar 1, beat 2.', 74, [1, 1]]); r = run(`${T} alt+Down N 5 K S H Esc cmd+Home Right alt+Up Right alt+Down`); assert.deepEqual([r.last.say, plain(r.last.sound)], ['Drums. Hi-hat, quarter, bar 1, beat 3.', ['hihat']]);
  assert.equal(run('N 5 C D alt+Down').last.say, 'Drums. The next hit goes to bar 1, beat 1.'); assert.equal(run('N 5 C D alt+Down K alt+Up').last.say, 'Notes. The next note goes to bar 1, beat 2.'); assert.equal(notes(run('N 5 C D alt+Down K S H alt+Up E').s), 'C5:1/4 D5:1/4 E5:1/4');
  assert.equal(run('N 5 C D E alt+Down alt+Up').last.say, 'Notes. The next note goes to bar 1, beat 4.', 'there and back at once'); assert.equal(run('N 5 C D E Esc cmd+End alt+Down alt+Up').last.say, 'Notes. E 5, quarter, bar 1, beat 3.');
  const at = run('N 7 C Esc alt+Down N 4 K S H K Esc cmd+Home Right Right alt+Up'); assert.deepEqual(plain(at.s.sel), [0, 0], 'the whole note that sounds there');
});

test('1307a: undo goes back over both staves, one step each, and to the staff the change was on', () => {
  const s = run('N 5 C D alt+Down K S alt+Up E alt+Down shift+H').s, seen: string[] = [`${s.low} ${notes(s)} | ${drums(s)}`]; let x = s; for (let i = 0; i < 6; i++) { x = M.edKey(x, event('cmd+Z')).state; seen.push(`${x.low} ${notes(x)} | ${drums(x)}`); }
  const Q = (t: string): string => t.split(' ').map((n) => `${n}:1/4`).join(' '); assert.deepEqual(seen.slice(0, 4), [`true ${Q('C5 D5 E5')} | ${Q('k s')}`.replace('s:1/4', 'sh:1/4'), `true ${Q('C5 D5 E5')} | ${Q('k s')}`, `false ${Q('C5 D5')} | ${Q('k s')}`, `true ${Q('C5 D5')} | ${Q('k')}`]); assert.ok(M.edKey(x, event('cmd+Z')).no); for (let i = 0; i < 6; i++) x = M.edKey(x, event('cmd+shift+Z')).state; assert.equal(`${x.low} ${notes(x)} | ${drums(x)}`, seen[0]);
});

test('1307a: what cannot be is said in one sentence, and the score stays', () => {
  const PITCH = 'Drums have no pitch: K is the kick, S the snare, H the hi-hat.'; for (const [keys, say] of [
    [`${D} C`, PITCH], [`${D} K Up`, PITCH], [`${D} +`, PITCH], [`${D} K T`, 'A hit is not tied: it sounds once.'], [`${D} shift+K`, 'Write a hit first: then Shift and K, S or H adds to it.'], [`${D} 0 shift+K`, 'Write a hit first: then Shift and K, S or H adds to it.'], [`${D} K shift+K`, 'That is the only drum there: Backspace removes it.'],
    ['alt+Down K', 'Press N to write.'], ['alt+Up', 'This is the staff of the notes: Option+Down goes to the drums.'], ['alt+Down alt+Down', 'This is the drum staff: Option+Up goes back to the notes.'], [`${D} K S Esc cmd+Home shift+Right shift+H`, 'Choose one hit to add a drum to it.'], [`${D} K Esc cmd+Home Down`, PITCH],
    ['N C Esc Right cmd+C alt+Down cmd+V', 'Notes were copied: Option+Up goes to their staff.'], [`${D} K Esc Left cmd+C alt+Up cmd+V`, 'Drums were copied: Option+Down goes to their staff.'],
  ] as const) { const before = keys.includes(' ') ? run(keys.split(' ').slice(0, -1).join(' ')).s : M.edStart({}), r = run(keys).last; assert.deepEqual([r.no, r.say], [true, say], keys); assert.equal(`${notes(r.state)}|${drums(r.state)}`, `${notes(before)}|${drums(before)}`); }
  for (const e of [{ key: 'k' }, { key: 'ArrowDown', alt: true, cmd: true }, { key: 'ArrowDown', alt: true, shift: true }, { key: '˚', alt: true }, { key: 'ArrowLeft', alt: true }]) assert.equal(M.edKey(run('N C').s, e), null, JSON.stringify(e)); assert.equal(M.edKey(run('N C cmd+K').s, event('alt+Down')), null, 'not while a chord name is typed');
});

test('1307a, the reader: drums beside the notes; a hit over a bar line sounds once; what cannot be read is said; no drums: null', () => {
  const score = (list: any, o: any = {}): any => M.srRead({ kind: 'score', notes: [{ pitch: 'C5', length: '2/1' }], drums: list, ...o }), bars = (r: any): string => r.drums.map((b: any) => b.map((e: any) => `${e.at}+${e.len}${e.rest ? (e.whole ? 'R' : 'r') : e.hits.map((h: string) => h[0]).join('')}`).join(' ')).join(' | ');
  assert.equal(bars(score([{ hits: ['kick', 'hihat'], length: '1/8' }, { rest: true, length: '1/8' }, { hits: ['snare'], length: '1/4' }])), '0+4kh 4+4r 8+8s 16+16r | 0+32R'); assert.equal(bars(score([{ rest: true, length: '3/4' }, { hits: 'snare', length: '1/2' }])), '0+24r 24+8s | 0+8r 8+8r 16+16r');
  assert.equal(M.srRead({ kind: 'score', notes: [{ pitch: 'C5', length: '1/1' }] }).drums, null); assert.equal(score([]).drums, null);
  for (const [list, re] of [[[{ hits: ['tom'], length: '1/4' }], /^Drums 1: there is no such hit here: write kick, snare or hihat, each once\.$/], [[{ hits: [], length: '1/4' }], /no such hit/], [[{ hits: ['kick', 'kick'], length: '1/4' }], /each once/], [[{ hits: ['toString'], length: '1/4' }], /no such hit/], [[{ hits: ['kick'] }], /^Drums 1 has no length/], [[{ hits: ['kick'], length: '2/1' }, { hits: ['kick'], length: '1/4' }], /^Drums 2 goes on after the last bar\.$/], [[null], /^Drums 1 has no length/]] as const) assert.match(score(list).error, re);
  const L = load(show), text = JSON.parse(M.edText(run(`N 7 C C alt+Down ${ROCK}`).s)); assert.equal(text.drums.length, 8); assert.deepEqual(plain(L.srRead(text)), plain(M.srRead(text)), 'the locked page has the same reader');
});

test('1307a: 1,000 random walks over all keys on both staves, in every time: the text is read back with the same notes and hits; undo to the start is empty, redo to the end is the same', () => {
  const r = rng(13071), all = 'N N N C D E F G 0 K S H K S H shift+K shift+S shift+H T R 3 4 5 6 7 . W Q shift+W shift+Q Up Down Left Right Left shift+Left shift+Right cmd+Left cmd+Right cmd+shift+Right cmd+Home cmd+End Del Backspace cmd+C cmd+X cmd+V cmd+V cmd+Z cmd+shift+Z Esc + cmd+K Space alt+Down alt+Up alt+Down alt+Up'.split(' '), times = ['2/2', '2/4', '3/4', '4/4', '3/8', '6/8', '9/8', '12/8']; let hits = 0, both = 0, longer = 0;
  const text = (s: any): string => JSON.stringify([M.edData(s).notes, M.edData(s).drums ?? [], M.edData(s).chords ?? []]);
  for (let w = 0; w < 1000; w++) {
    const [n, d] = times[w % 8]!.split('/').map(Number); let s = M.edStart({ time: { n, d } }); for (let i = 0; i < 100; i++) { const before = text(s), x = M.edKey(s, event(all[Math.floor(r() * all.length)]!)); if (!x) continue; assert.ok(x.say); if (x.no) assert.equal(text(x.state), before); s = x.state; assert.ok(s.at >= 0 && s.at <= s.notes.length && (!s.sel || s.sel.every((v: number) => v >= 0 && v <= s.notes.length))); }
    if (s.typing) s = M.edKey(s, event('cmd+Z')).state; const drawn = M.edShown(s), end = text(s); assert.equal(drawn.score.error, undefined, end); assert.equal(drawn.own.length, drawn.score.bars.flat().length + (drawn.score.drums ?? []).flat().length); assert.equal(drawn.split, drawn.score.bars.flat().length); assert.equal(!!drawn.score.drums, s.low || M.edData(s).drums !== undefined);
    if (s.on) assert.ok(drawn.cursor >= 0 && drawn.cursor >= drawn.split === s.low, 'the cursor stands on the staff that is worked on'); const low = s.low ? s.notes : s.other, high = s.low ? s.other : s.notes;
    if (low.length) { const back = M.srRead(JSON.parse(M.edText(s))); assert.equal(back.error, undefined); const got: string[] = [], want: string[] = []; let at = 0; for (const e of low) { if (!e.rest) want.push(`${at} ${e.hits.join()}`); at += e.len; } const bar = 32 * n! / d!; back.drums.forEach((b: any, i: number) => b.forEach((e: any) => { if (!e.rest) got.push(`${i * bar + e.at} ${e.hits.join()}`); })); assert.deepEqual(got, want); assert.equal(back.drums.length, back.bars.length); hits += want.length; if (high.length) both++; if (at > high.reduce((t: number, e: any) => t + e.len, 0)) longer++; }
    let steps = 0; while (s.past.length) { s = M.edKey(s, event('cmd+Z')).state; steps++; } assert.ok(!s.notes.length && !s.other.length && !s.chords.length); while (steps--) s = M.edKey(s, event('cmd+shift+Z')).state; assert.equal(text(s), end);
  }
  assert.ok(hits > 500 && both > 200 && longer > 50, `${hits} hits, ${both} on both staves, ${longer} with longer drums`);
});

const press = (win: any, word: string): boolean => { const e = event(word); return !win.document.getElementById('sheet').dispatchEvent(new win.KeyboardEvent('keydown', { key: e.key, metaKey: e.cmd, shiftKey: e.shift, altKey: e.alt, bubbles: true, cancelable: true })); };
const write = (win: any, keys: string): void => { for (const w of keys.split(' ')) press(win, w); };

test('1307a, the page: no drum staff until it is asked for; then five lines, a clef, the time, crosses for the hi-hat, stems up; every hit stands under the note of its beat', () => {
  const win = openPage(html), d = win.document, all = (q: string): any[] => [...d.querySelectorAll(q)]; write(win, 'N 5 C D E F'); assert.equal(all('.drums').length, 0); const before = d.getElementById('staff').outerHTML; write(win, 'alt+Down'); assert.equal(all('.drums').length, 1); write(win, 'alt+Up'); assert.equal(d.getElementById('staff').outerHTML, before, 'going there and back leaves the drawing as it was');
  write(win, `alt+Down ${ROCK} Esc Esc`); assert.equal(all('.drums .staffline').length, 5); assert.equal(all('.drums .clef').length, 2); assert.equal(all('.drums .time').length, 2); assert.equal(all('.drums .cross').length, 8); assert.equal(all('.drums .head:not(.cross)').length, 4); assert.equal(all('.drums .beam').length, 2);
  const stems = all('.drums .stem'); assert.equal(stems.length, 8); assert.ok(stems.every((l) => +l.getAttribute('y2') < +l.getAttribute('y1')), 'stems up'); const x = (e: any): number => +e.querySelector('.stem').getAttribute('x1'), top = all('.system > .entry'), low = all('.drums .entry'); for (let i = 0; i < 4; i++) assert.ok(Math.abs(x(top[i]) - x(low[2 * i])) < 14, `beat ${i + 1}`);
  assert.match(nameOf(d.getElementById('staff'))!, / Drums: bar 1: kick and hi-hat eighth, hi-hat eighth, snare and hi-hat eighth, /); assert.deepEqual(win.__errors, []);
});

test('1307a, the page: a click on the drum staff goes there; what is chosen is marked on its own staff only; the keys are named', () => {
  const win = openPage(html), d = win.document, marked = (): string[] => [...d.querySelectorAll('.chosen')].map((g: any) => `${g.parentNode.getAttribute('class')} ${g.getAttribute('data-index')}`); write(win, 'N 5 C D E F alt+Down K S H K Esc cmd+Home'); assert.deepEqual(marked(), ['drums 4']); write(win, 'alt+Up'); assert.deepEqual(marked(), ['system 0']); assert.equal(d.querySelectorAll('.system > .choice').length, 1);
  const drawn = win.document.querySelectorAll('.entry').length; assert.equal(drawn, 8); const list = [{ left: 40, top: 0, bottom: 40 }, { left: 40, top: 40, bottom: 80 }]; assert.deepEqual([M.edHit(list, 50, 39), M.edHit(list, 50, 41), M.edHit(list, 50, 400)], [0, 1, 1]); assert.match(d.getElementById('keys').textContent, /(Option|Alt) ↓ the drum staff, (Option|Alt) ↑ back: K kick · S snare · H hi-hat, with Shift added to the last one$/); assert.deepEqual(win.__errors, []);
});

test('1307a, the page: Space plays the drums with the notes and the chords, from what is chosen, in the Rhythm box\'s own sounds', () => {
  const voices = /  function masterGain\(c\) \{[^]*?\n(?=  \/\/ World-rhythm voices)/.exec(box)![0]; assert.ok(html.includes(voices.trimEnd()), 'the three voices are the Rhythm box\'s, letter for letter');
  const win = openPage(html, '#tempo=120'), stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; const later: number[] = []; win.__schedule = (_fn: () => void, ms: number) => { later.push(ms); return later.length; }; write(win, 'N 5 C D E F G A B C alt+Down 5 K S K S K S K S Esc'); const n = stub.times.length; write(win, 'Esc Space'); assert.ok(stub.times.length > n + 8); assert.equal(Math.max(...later), 4000); later.length = 0; write(win, 'Space cmd+Home cmd+Right Space'); assert.equal(Math.max(...later), 2000); assert.deepEqual(win.__errors, []);
});

test('1307a: the page in the vault is what the generator writes', () => assert.equal(html, buildScoreEdit(BUNDLE)));
