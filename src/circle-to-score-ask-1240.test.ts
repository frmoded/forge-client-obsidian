// 2026-12-23-1240 (circle to score): THE FIRST ASK, "name the chords", on circle_of_fifths/resources/html/circle_to_score.html (scripts/dev/make-circle-to-score.mjs, templates/circle-to-score/). Written before the ask existed (red first).
// The wheel has no seat for a diminished chord, so the question is about the first SIX steps (I ii iii IV V vi) and the answer says where the seventh, vii°, stands. While a question is open the Roman numerals are question marks: the lane would answer it. The board that was there comes back when the ask ends.
// Chrome (13 keys by clicks, the board unchanged with the ask off, heights): scripts/dev/measure-ask-1240.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const HTML = buildCircleToScore(path.resolve(import.meta.dirname, '../assets/vaults/music-theory'));
const plain = (x: unknown): any => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const raw: any = pureOf(/<script>([\s\S]*?)<\/script>/.exec(HTML)![1]);
const g: any = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'function' ? (...a: unknown[]) => plain((v as (...x: unknown[]) => unknown)(...a)) : plain(v)]));
/** The oracle, written by hand: the six chords and the seventh of every key the picker offers. */
const ORACLE: Record<string, [string, string, string]> = {
  0: ['C major', 'C Dm Em F G Am', 'B'], 1: ['G major', 'G Am Bm C D Em', 'F sharp'], 2: ['D major', 'D Em F♯m G A Bm', 'C sharp'], 3: ['A major', 'A Bm C♯m D E F♯m', 'G sharp'], 4: ['E major', 'E F♯m G♯m A B C♯m', 'D sharp'], 5: ['B major', 'B C♯m D♯m E F♯ G♯m', 'A sharp'],
  6: ['F sharp major', 'F♯ G♯m A♯m B C♯ D♯m', 'E sharp'], '6g': ['G flat major', 'G♭ A♭m B♭m C♭ D♭ E♭m', 'F'], 7: ['D flat major', 'D♭ E♭m Fm G♭ A♭ B♭m', 'C'], 8: ['A flat major', 'A♭ B♭m Cm D♭ E♭ Fm', 'G'], 9: ['E flat major', 'E♭ Fm Gm A♭ B♭ Cm', 'D'], 10: ['B flat major', 'B♭ Cm Dm E♭ F Gm', 'A'], 11: ['F major', 'F Gm Am B♭ C Dm', 'E'],
};
const IDS = Object.keys(ORACLE), bars = (seats: any[]): any[] => seats.map((s) => ({ seat: s, beats: 4 })), sw = (l: any[], i: number, j: number): any[] => { const o = [...l]; [o[i], o[j]] = [o[j], o[i]]; return o; };

test('1240.1 the six chords of the 13 keys against the hand-written table, as seats of the wheel (all different) and as bars of four beats', () => {
  assert.equal(IDS.length, 13); assert.deepEqual(g.csKeys().map((k: any) => k.id).sort(), [...IDS].sort());
  for (const id of IDS) { const key = g.csKey(id), seats = g.csAskSeats(key); assert.equal(key.words, ORACLE[id][0]); assert.deepEqual(seats.map((s: any) => g.csChord(s, key).symbol).join(' '), ORACLE[id][1], id); assert.deepEqual(seats.map((s: any) => g.csChord(s, key).numeral), ['I', 'ii', 'iii', 'IV', 'V', 'vi'], id); assert.equal(new Set(seats.map((s: any) => s.ring + s.sector)).size, 6); assert.deepEqual(g.csAskBars(key), bars(seats)); }
});

test('1240.2 the question and the right answer in words, in every key: the six numerals, and the seventh chord, which has no seat', () => {
  assert.equal(g.csAskWords(g.csKey('2')), 'Write the chords on the first six steps of D major, in order.');
  for (const id of IDS) { const key = g.csKey(id); assert.deepEqual(g.csAskCheck(g.csAskBars(key), key), { ok: true, kind: 'right', text: `Correct: I, ii, iii, IV, V, vi of ${ORACLE[id][0]}. The seventh chord, vii° (${ORACLE[id][2]} diminished), has no seat on the wheel.` }); }
});

test('1240.3 the lengths of the bars do not count', () => {
  const key = g.csKey('9'), b = g.csAskBars(key).map((x: any, i: number) => ({ ...x, beats: [1, 2, 4][i % 3] })); assert.equal(g.csAskCheck(b, key).ok, true);
});

test('1240.4 too few chords (and too many) say how many, before anything else', () => {
  const key = g.csKey('2'), all = g.csAskBars(key);
  assert.deepEqual(g.csAskCheck(all.slice(0, 4), key), { ok: false, kind: 'count', text: 'Six chords, one for each of the first six steps: you have four.' }); assert.equal(g.csAskCheck([], key).text, 'Six chords, one for each of the first six steps: you have none yet.');
  assert.equal(g.csAskCheck([...all, all[0], all[1]], key).text, 'Six chords, one for each of the first six steps: you have eight.'); for (let n = 0; n < 6; n++) assert.equal(g.csAskCheck([...all].reverse().slice(0, n), key).kind, 'count');
});

test('1240.5 the right six in a wrong order say so, in every key; a doubled chord is not a wrong order', () => {
  for (const id of IDS) { const key = g.csKey(id), r = g.csAskCheck(sw(g.csAskBars(key), 1, 4), key); assert.deepEqual(r, { ok: false, kind: 'order', text: `The right six chords in the wrong order: start on ${ORACLE[id][1].split(' ')[0].replace('♯', ' sharp').replace('♭', ' flat')} major and go up the scale one step at a time.` }); }
  const key = g.csKey('0'), b = g.csAskBars(key); b[5] = b[0]; assert.equal(g.csAskCheck(b, key).kind, 'place');
});

test('1240.6 a wrong chord: the first wrong place, what should stand there, what does; and how many more', () => {
  const key = g.csKey('2'), b = g.csAskBars(key); b[2] = { seat: { ring: 'major', sector: 6 }, beats: 4 };
  assert.deepEqual(g.csAskCheck(b, key), { ok: false, kind: 'place', text: 'Place 3 should be the chord on F sharp, minor (iii); you have F sharp major.' });
  b[4] = { seat: { ring: 'minor', sector: 2 }, beats: 4 }; assert.equal(g.csAskCheck(b, key).text, 'Place 3 should be the chord on F sharp, minor (iii); you have F sharp major. One more place is wrong.');
  b[5] = b[0]; assert.equal(g.csAskCheck(b, key).text, 'Place 3 should be the chord on F sharp, minor (iii); you have F sharp major. Two more places are wrong.');
  const flat = g.csKey('6g'), c = g.csAskBars(flat); c[3] = { seat: { ring: 'major', sector: 2 }, beats: 4 }; assert.equal(g.csAskCheck(c, flat).text, 'Place 4 should be the chord on C flat, major (IV); you have E double flat major.');
});

test('1240.7 a bar\'s name can leave its numeral out', () => {
  const b = { seat: { ring: 'major', sector: 11 }, beats: 4 }, key = g.csKey('0'); assert.equal(g.csBarWords(1, b, key, false, false, true), 'Bar 2: F major, 4 beats'); assert.equal(g.csBarWords(1, b, key, false), 'Bar 2: F major, IV, 4 beats');
});

const MOUNT = '  mount($("app"), { ask: true });';
type Page = { win: any; doc: any; errors: string[]; ctxs: any[]; osc: number[] };
function open(line = '  window.__api = mount($("app"), { ask: true });', html = HTML): Page {
  const errors: string[] = [], ctxs: any[] = [], stub = audioStub(); const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.AudioContext = class extends stub.Ctx { constructor() { super(); ctxs.push(this); } close() {} }; win.__schedule = () => 1; win.__unschedule = () => {}; win.__earRandom = () => 0;
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; assert.equal(m[1].split(MOUNT).length, 2, 'the page asks: its own mount line'); win.document.write(html.replace(m[0], '')); win.eval(m[1].replace(MOUNT, line));
  return { win, doc: win.document, errors, ctxs, osc: stub.osc };
}
const $ = (p: Page, s: string): any => p.doc.querySelector(s), $$ = (p: Page, s: string): any[] => [...p.doc.querySelectorAll(s)], txt = (p: Page, s: string): string => $(p, s).textContent, texts = (p: Page, s: string): string[] => $$(p, s).map((e) => e.textContent);
const click = (p: Page, e: any): void => { e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
const tap = (p: Page, s: any): void => click(p, $(p, `#cs-wheel g.seg[data-ring="${s.ring}"][data-sector="${s.sector}"]`));
const setKey = (p: Page, id: string): void => { const s = $(p, '#cs-key'); s.value = id; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); };
const ask = (p: Page, id: string): void => { if ($(p, '#cs-ask').getAttribute('aria-pressed') !== 'true') click(p, $(p, '#cs-ask')); setKey(p, id); };
const answer = (p: Page, id: string): void => { for (const s of g.csAskSeats(g.csKey(id))) tap(p, s); };

test('1240.8 without `ask` the host\'s board has no trace of it; the page itself asks; idle, the ask is one button and nothing else', () => {
  const off = open('  mount($("app"), {});'); assert.equal($$(off, '#cs-ask, #cs-panel, #cs-check').length, 0); assert.deepEqual(off.errors, []);
  const p = open(); assert.equal(txt(p, '#cs-ask'), 'Ask me'); assert.equal($(p, '#cs-ask').getAttribute('aria-pressed'), 'false'); assert.equal($(p, '#cs-panel').hidden, true); tap(p, { ring: 'major', sector: 0 }); assert.deepEqual(texts(p, '.numeral'), ['I']);
  assert.deepEqual(p.errors, []);
});

test('1240.9 a whole ask in every key by touches: the picker names the key, the numerals are question marks until the answer is right, then the lane shows them', () => {
  for (const id of IDS) {
    const p = open(); ask(p, id); assert.equal($(p, '#cs-panel').hidden, false); assert.equal($(p, '#cs-key').value, id); assert.equal(txt(p, '#cs-q'), g.csAskWords(g.csKey(id))); assert.equal($(p, '#cs-check').disabled, true); assert.equal(txt(p, '#cs-result'), '');
    answer(p, id); assert.deepEqual(texts(p, '.symbol').join(' '), ORACLE[id][1]); assert.deepEqual(texts(p, '.numeral'), Array(6).fill('?')); assert.ok($$(p, 'button.bar').every((b) => !/, (I|ii|iii|IV|V|vi),/.test(b.getAttribute('aria-label')))); assert.ok(!/ (I|ii|iii|IV|V|vi),/.test(txt(p, '#cs-sr')), txt(p, '#cs-sr')); assert.equal($$(p, '.sco').length, 6);
    click(p, $(p, '#cs-check')); assert.equal(txt(p, '#cs-result'), g.csAskCheck(g.csAskBars(g.csKey(id)), g.csKey(id)).text); assert.ok($(p, '#cs-result').classList.contains('ok')); assert.deepEqual(texts(p, '.numeral'), ['I', 'ii', 'iii', 'IV', 'V', 'vi']); assert.deepEqual(p.errors, []);
  }
});

test('1240.10 a wrong answer says its sentence and keeps the numerals hidden; an edit takes the sentence away; a free retry is right', () => {
  const p = open(); ask(p, '2'); const s = g.csAskSeats(g.csKey('2')); for (const x of [s[0], s[1], { ring: 'major', sector: 6 }, s[3], s[4], s[5]]) tap(p, x);
  click(p, $(p, '#cs-check')); assert.equal(txt(p, '#cs-result'), 'Place 3 should be the chord on F sharp, minor (iii); you have F sharp major.'); assert.ok($(p, '#cs-result').classList.contains('no')); assert.deepEqual(texts(p, '.numeral'), Array(6).fill('?'));
  click(p, $$(p, 'button.bar')[2]); tap(p, s[2]); assert.equal(txt(p, '#cs-result'), ''); assert.equal($(p, '#cs-result').className.includes('no'), false); click(p, $(p, '#cs-check')); assert.match(txt(p, '#cs-result'), /^Correct/);
  click(p, $(p, '#cs-undo')); assert.equal(txt(p, '#cs-result'), ''); assert.deepEqual(texts(p, '.numeral'), Array(6).fill('?'), 'undo opens the question again');
});

test('1240.11 six places: a seventh touch is refused with a word; Clear empties them', () => {
  const p = open(); ask(p, '0'); answer(p, '0'); tap(p, { ring: 'major', sector: 0 }); assert.equal($$(p, 'button.bar').length, 6); assert.equal(txt(p, '#cs-result'), 'The strip is full: six bars, one for each step.');   // 2026-12-23-1248 (deliberate): in the visible message place; it was in the hidden line #cs-sr
  click(p, $(p, '#cs-clear')); assert.equal($$(p, 'button.bar').length, 0); assert.equal($(p, '#cs-check').disabled, true); assert.equal(txt(p, '#cs-q'), g.csAskWords(g.csKey('0')));
});

test('1240.12 Show answer: six ghost bars with their numerals and notes, which can be heard and not edited; the learner\'s bars come back, by the button or by a touch', () => {
  const p = open(); ask(p, '9'); tap(p, { ring: 'major', sector: 0 }); const b = $(p, '#cs-show'); click(p, b); assert.equal(b.getAttribute('aria-pressed'), 'true');
  assert.equal(texts(p, '.cell.ghost .symbol').join(' '), ORACLE[9][1]); assert.deepEqual(texts(p, '.numeral'), ['I', 'ii', 'iii', 'IV', 'V', 'vi']); assert.ok($$(p, 'button.bar').every((x) => x.disabled)); assert.equal($$(p, '.sco.ghost').length, 6); assert.equal($(p, '#cs-check').disabled, true); assert.deepEqual(plain(p.win.__api.bars()).length, 1, 'the API still gives the learner\'s bars');
  assert.equal(txt(p, '#cs-result'), 'The answer: E flat major, F minor, G minor, A flat major, B flat major, C minor. The seventh chord, vii° (D diminished), has no seat on the wheel.');
  click(p, $(p, '#cs-play')); assert.ok(p.osc.length >= 6 * 8, `${p.osc.length} voices: the six bars sound`); click(p, $(p, '#cs-stop'));
  click(p, b); assert.deepEqual(texts(p, '.symbol').length, 1); assert.equal($$(p, '.ghost').length, 0); assert.equal(txt(p, '#cs-result'), ''); click(p, b); tap(p, { ring: 'major', sector: 9 }); assert.equal($$(p, 'button.bar').length, 2); assert.equal($$(p, '.ghost').length, 0); assert.deepEqual(p.errors, []);
});

test('1240.13 Next key asks another key and empties the strip; the picker asks the key it is set to', () => {
  const p = open(); ask(p, '0'); answer(p, '0'); click(p, $(p, '#cs-next')); assert.equal($(p, '#cs-key').value, '1', 'the random 0 is the first key that is not this one'); assert.equal($$(p, 'button.bar').length, 0); assert.equal(txt(p, '#cs-q'), g.csAskWords(g.csKey('1')));
  p.win.__earRandom = () => 0.9999; click(p, $(p, '#cs-next')); assert.equal($(p, '#cs-key').value, '11'); setKey(p, '6g'); assert.equal(txt(p, '#cs-q'), 'Write the chords on the first six steps of G flat major, in order.');
});

test('1240.14 the board comes back when the ask ends: its bars, its key, its history; setBars by the host ends the ask too', () => {
  const p = open(); for (const k of [0, 11, 1]) tap(p, { ring: 'major', sector: k }); setKey(p, '3'); const before = $(p, '#cs-strip').innerHTML; click(p, $(p, '#cs-ask')); assert.equal($$(p, 'button.bar').length, 0); assert.equal($(p, '#cs-undo').disabled, true); tap(p, { ring: 'minor', sector: 3 }); click(p, $(p, '#cs-next')); assert.notEqual($(p, '#cs-key').value, '3'); tap(p, { ring: 'minor', sector: 3 });
  click(p, $(p, '#cs-ask')); assert.equal($(p, '#cs-ask').getAttribute('aria-pressed'), 'false'); assert.equal($(p, '#cs-panel').hidden, true); assert.equal($(p, '#cs-key').value, '3'); assert.equal($(p, '#cs-strip').innerHTML, before); click(p, $(p, '#cs-undo')); assert.equal($$(p, 'button.bar').length, 2);
  click(p, $(p, '#cs-ask')); p.win.__api.setBars([{ seat: { ring: 'major', sector: 5 }, beats: 2 }]); assert.equal($(p, '#cs-panel').hidden, true); assert.equal($$(p, 'button.bar').length, 1); assert.notEqual($$(p, '.numeral')[0].textContent, '?');
});

test('1240.15 the question and the result are live regions with words; no aria-label or title in the panel; while a question is open Play sounds the learner\'s bars', () => {
  const p = open(); ask(p, '0'); for (const id of ['cs-q', 'cs-result']) { assert.equal($(p, '#' + id).getAttribute('role'), 'status'); assert.equal($(p, '#' + id).getAttribute('aria-live'), 'polite'); } assert.equal($(p, '#cs-panel').querySelectorAll('[aria-label],[title]').length, 0);
  tap(p, { ring: 'major', sector: 0 }); click(p, $(p, '#cs-play')); assert.equal(p.osc.length > 0, true); click(p, $(p, '#cs-ask')); assert.equal($(p, '#cs-stop').disabled, true, 'ending the ask ends the sound');
});

test('1240.17 the bars of a question are four beats long even when the board was set to one; the board\'s own length comes back with it, and the length buttons still work inside the question', () => {
  const p = open(), len = (n: number): any => $(p, `.len[data-n="${n}"]`), span = (): string[] => $$(p, '.cell').map((c) => c.style.gridColumn); click(p, len(1)); tap(p, { ring: 'major', sector: 0 }); assert.deepEqual(span(), ['span 1']);
  ask(p, '0'); tap(p, { ring: 'major', sector: 0 }); assert.deepEqual(span(), ['span 4']); click(p, len(2)); for (const s of g.csAskSeats(g.csKey('0')).slice(1)) tap(p, s); assert.deepEqual(span(), ['span 4', ...Array(5).fill('span 2')]); click(p, $(p, '#cs-check')); assert.match(txt(p, '#cs-result'), /^Correct/);
  click(p, $(p, '#cs-ask')); assert.deepEqual(span(), ['span 1']); assert.equal(len(1).getAttribute('aria-pressed'), 'true');
});

test('1240.16 with 1240 taken back the page is the one 1238 shipped', () => {
  assert.equal(crypto.createHash('sha256').update(undoThrough(HTML, '1240')).digest('hex'), 'ccf36e1ae50caca0c5c4aaa6fdbd555e362dfb0767fdc327167de522f8cfa6ea');
});
