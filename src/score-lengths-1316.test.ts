// 2026-12-28-1316 (goal c, stage c3): THE LAST FIVE LILYPOND PICTURES on the locked score (score_show.html), and in the score editor, which shares the reader and the engraver (scripts/dev/templates/score-engrave.js): notes down to C2 on ledger lines, a 32nd and a 64th,
// a second dot, a breve in a bar of 4/2. The same scores against Verovio, the frames and the 24 drawings of before: scripts/dev/measure-score-lengths-1288.mjs (its cases "1316, …").
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';

import { pageCore } from '../scripts/dev/score-cases-1288.mjs';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { rng } from './test-support/staff-names-1251.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), SHOW = fs.readFileSync(path.join(VAULT, 'scales/resources/html/score_show.html'), 'utf8'), EDIT = fs.readFileSync(path.join(VAULT, 'scales/resources/html/score_edit.html'), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!, plain = (v: unknown): any => JSON.parse(JSON.stringify(v)), core: any = pageCore(SHOW), of = (words: string): any => plain(core.srRead(core.seScore(core.seSplit(`#locked&${words}`))));
const M: any = (() => { const mod: any = { exports: {} }; vm.runInNewContext(scriptOf(EDIT), { module: mod, Math, Array, JSON }); return mod.exports; })();
/** A bar in short: `C4:8~` (tied), `r:0.5`; lengths in 32nds of a whole note. */
const bars = (s: any): string[] => s.bars.map((b: any[]) => b.map((e) => `${e.rest ? 'r' : e.notes.map((n: any) => `${'CDEFGAB'[n.l]}${Math.floor((n.midi - n.a) / 12) - 1}`).join('+')}:${e.len}${e.tie ? '~' : ''}`).join(' '));
const W: any = new Window({ url: 'http://localhost/score_show.html' });
function show(words: string, audio?: any): { d: any; timers: [() => void, number][] } { const timers: [() => void, number][] = []; W.document.body.innerHTML = /<body>([\s\S]*?)<script>/.exec(SHOW)![1]!; W.location.hash = `#locked&${words}`; W.AudioContext = audio; W.__schedule = (f: () => void, ms: number) => { timers.push([f, ms]); return timers.length; }; W.eval(scriptOf(SHOW)); return { d: W.document, timers }; }
const count = (d: any, sel: string): number => d.querySelectorAll(`#staff ${sel}`).length;
/** The five lines for the notes, as the wizard gets them. */
const FIVE = { 'pitch class': 'notes=C3,C4,C5&play', '32nd': 'notes=C4:1/32&play', '64th': 'notes=C4:1/64&play', breve: 'time=4/2&notes=C4:2/1&play', 'double dot': 'notes=C4:7/16&play' };

test('1316: the five pictures are read: the notes of the old picture, with their own length, and rests to the end of the bar', () => {
  assert.deepEqual(bars(of(FIVE['pitch class'])), ['C3:8 C4:8 C5:8 r:8']); assert.deepEqual(bars(of(FIVE['32nd'])), ['C4:1 r:1 r:2 r:4 r:8 r:16']); assert.deepEqual(bars(of(FIVE['64th'])), ['C4:0.5 r:0.5 r:1 r:2 r:4 r:8 r:16']);
  assert.deepEqual(bars(of(FIVE.breve)), ['C4:64']); assert.deepEqual(bars(of(FIVE['double dot'])), ['C4:14 r:2 r:16']);
  assert.match(core.srWords(core.srRead(core.seScore(core.seSplit(`#locked&${FIVE['double dot']}`)))), /Bar 1: C double dotted quarter, sixteenth rest, half rest\.$/); assert.match(core.srWords(core.srRead(core.seScore(core.seSplit(`#locked&${FIVE.breve}`)))), /4 2 time, C major\. Bar 1: C breve\.$/);
});

test('1316: they are drawn: ledger lines, flags, rests, dots, the two lines of the breve; Play stands over the staff and plays each note once', () => {
  const five = Object.fromEntries(Object.entries(FIVE).map(([k, w]) => { const stub = audioStub(), { d, timers } = show(w, stub.AC); const n = { ledger: count(d, '.ledger'), head: count(d, '.head'), flag: count(d, '.flag'), rest: count(d, '.rest'), dot: count(d, '.dot'), breve: count(d, '.breve'), stem: count(d, '.stem') }; assert.doesNotMatch(d.getElementById('staff').innerHTML, /NaN|undefined/, k); const p = d.getElementById('play'); assert.equal(p.nextElementSibling.id, 'staff', k); p.click(); return [k, { ...n, steps: timers.length }]; }));
  assert.deepEqual(five, {
    'pitch class': { ledger: 5, head: 3, flag: 0, rest: 1, dot: 0, breve: 0, stem: 3, steps: 5 }, '32nd': { ledger: 1, head: 1, flag: 1, rest: 5, dot: 0, breve: 0, stem: 1, steps: 7 }, '64th': { ledger: 1, head: 1, flag: 1, rest: 6, dot: 0, breve: 0, stem: 1, steps: 8 },
    breve: { ledger: 1, head: 1, flag: 0, rest: 0, dot: 0, breve: 2, stem: 0, steps: 2 }, 'double dot': { ledger: 1, head: 1, flag: 0, rest: 2, dot: 2, breve: 0, stem: 1, steps: 4 } });
});

test('1316: beams: two for a sixteenth, three for a 32nd, four for a 64th, joined over a beat; a stub for one alone', () => {
  const levels = (words: string): string => { const { d } = show(words), n: Record<string, number> = {}; for (const b of d.querySelectorAll('#staff .beam')) n[b.getAttribute('data-level')] = (n[b.getAttribute('data-level')] ?? 0) + 1; return JSON.stringify(n); };
  assert.equal(levels('time=2/4&notes=C4:1/32,D4,E4,F4,G4,A4,B4,C5,r:1/4'), '{"0":1,"1":1,"2":1}'); assert.equal(levels('time=2/4&notes=F4:1/64,F4,F4,F4,F4,F4,F4,F4,F4:1/8,r:1/4'), '{"0":1,"1":1,"2":1,"3":1}'); assert.equal(levels('time=2/4&notes=C5:7/32,B4:1/32,r:1/4'), '{"0":1,"1":1,"2":1}');
});

test('1316: only what could not be written before is written anew: a length that was cut into tied pieces still is, but for a note of two dots; rests get one dot at the most, three eighths stay together in 6/8', () => {
  assert.deepEqual(bars(of('notes=C5:2/1')), ['C5:32~', 'C5:32']); assert.deepEqual(bars(of('notes=C5:5/8,E5:3/8')), ['C5:16~ C5:4 E5:12']); assert.deepEqual(bars(of('notes=C5:5/32,r:27/32')), ['C5:3~ C5:2 r:24 r:3']); assert.deepEqual(bars(of('notes=r:7/16,C5:9/16')), ['r:12 r:2 C5:16~ C5:2']); assert.deepEqual(bars(of('time=6/8&notes=C5:7/16,r:5/16')), ['C5:12~ C5:2 r:8 r:2']);
  const was: any = pageCore(undoThrough(SHOW, '1316')); let same = 0;          // every length in sixteenths, at every place of a bar, against the page of before
  for (const time of ['4/4', '3/4', '2/4', '2/2', '3/8', '6/8', '9/8', '12/8']) for (let at = 0; at < 8; at++) for (let len = 1; len <= 24; len++) for (const p of ['C5', 'r']) {
    const line = `#locked&time=${time}&notes=${at ? `D5:${at}/16,` : ''}${p}:${len}/16`, read = (c: any): string[] => bars(plain(c.srRead(c.seScore(c.seSplit(line))))), now = read(core), then = read(was);
    if (now.some((b) => /:(14|28|7)\b/.test(b))) { assert.ok(!/\/8$/.test(time) && !now.some((b) => /r:(14|28|7)\b/.test(b)), line); continue; } assert.deepEqual(now, then, line); same++; }
  assert.ok(same > 2500, `${same} lines read as before`);
});

const event = (w: string): any => ({ key: w, cmd: false, shift: /^[>:]$/.test(w), alt: false }), type = (keys: string, start: any = {}): any => { let s = M.edStart(start), r: any; for (const w of keys.split(' ')) { r = M.edKey(s, event(w)); assert.ok(r, `${w} in "${keys}"`); s = r.state; } return { s, say: r.say, no: r.no }; };
const text = (s: any): string => M.edData(s).notes.map((n: any) => `${n.rest ? 'r' : n.pitch}:${n.length}${n.tie ? '~' : ''}`).join(' ');

test('1316, the score editor: 1, 2 and 8 are a 64th, a 32nd and a breve, Shift and the dot two dots, the notes go down to C 2', () => {
  assert.equal(text(type('n 1 c 2 c 8 c').s), 'C5:1/64 C5:1/32 C5:2/1'); assert.equal(type('n 2').say, 'Next: 32nd.'); assert.equal(type('n 5 >').say, 'Next: double dotted quarter.'); assert.equal(text(type('n 5 > c').s), 'C5:7/16'); assert.equal(text(type('n 5 : > c').s), 'C5:1/4', 'again: no dot'); assert.equal(text(type('n 5 . > c').s), 'C5:7/16'); assert.equal(text(type('n 5 > . c').s), 'C5:3/8');
  /* 1320d: > over a chosen note is a hairpin, as in MuseScore Studio; the other sign that Shift and the dot give still is two dots */ assert.equal(text(type('n 5 c d Escape ArrowRight :').s), 'C5:7/16 r:1/16'); assert.equal(text(type('n 5 c Escape ArrowRight : :').s), 'C5:1/4 r:3/16'); assert.equal(type('n 2 >').no, true); assert.equal(type('n 2 >').say, 'That length has no sign of its own.');
  let s = type('n 5 c').s; for (let i = 0; i < 3; i++) s = M.edKey(s, { key: 'ArrowDown', cmd: true }).state; assert.equal(text(s), 'C2:1/4'); assert.equal(M.edKey(s, event('ArrowDown')).say, 'The notes here go from C 2 to G 6.');
});

test('1316, the score editor: 400 random walks with the new keys: the text is read back with the same notes, and nothing is refused by the reader', () => {
  const r = rng(1316), words = 'c d e f g a b 0 t r . > 1 1 2 2 3 4 5 6 7 8 ArrowUp ArrowDown Backspace n n Escape ArrowLeft ArrowRight w q'.split(' '), times = ['2/2', '4/2', '2/4', '3/4', '4/4', '3/8', '6/8', '12/8']; let short = 0, twice = 0;
  for (let w = 0; w < 400; w++) {
    const [n, d] = times[w % 8]!.split('/').map(Number); let s = M.edKey(M.edStart({ key: ['C', 'G', 'Cb', 'F#m'][w % 4], time: { n, d } }), event('n')).state;
    for (let i = 0; i < 60; i++) { const x = M.edKey(s, event(words[Math.floor(r() * words.length)]!)); if (x) s = x.state; if (i % 9 === 0) s = M.edKey(s, { key: 'ArrowDown', cmd: true })?.state ?? s; }
    const shown = M.edShown(s); assert.equal(shown.score.error, undefined, text(s)); if (!s.notes.length) continue; const back = M.srRead(JSON.parse(M.edText(s))); assert.equal(back.error, undefined, text(s));
    const sum = (list: any[], len: number): string => { const out: string[] = []; let at = 0; for (const e of list) { if (at >= len) break; const name = e.rest ? 'r' : String(e.midi ?? e.notes[0].midi), last = out[out.length - 1]?.split(' '); if (last && last[0] === name) out[out.length - 1] = `${name} ${+last[1]! + e.len}`; else out.push(`${name} ${e.len}`); at += e.len; } return out.join(', '); };
    const total = M.edTotal(s), read: any[] = back.bars.flat(); let at = 0; const cut = read.map((e) => { const len = Math.min(e.len, Math.max(0, total - at)); at += e.len; return { ...e, len }; }).filter((e) => e.len > 0); assert.equal(sum(cut, total), sum(s.notes, total), text(s));
    short += s.notes.filter((q: any) => q.len < 2).length; twice += s.notes.filter((q: any) => q.len % 7 === 0).length; for (const b of back.bars) assert.equal(b.reduce((t: number, e: any) => t + e.len, 0), 32 * n! / d!);
  }
  assert.ok(short > 200 && twice > 20, `${short} short ones, ${twice} with two dots`);
});
