// 2026-12-23-1238 (circle to score, step 6): THE SCORE under the bars of circle_of_fifths/resources/html/circle_to_score.html (scripts/dev/make-circle-to-score.mjs, templates/circle-to-score/). Written before the lane existed (red first).
// The staff shows the HARMONY: each bar's chord as a stacked triad in root position, spelled by the spelling rule, with the bar's note value (1 beat a quarter, 2 a half, 4 a whole). The clef, the signature and the heads are the score block's (scripts/dev/templates/score-view.js, unchanged); the bar lines, the stems and the
// accidentals (only where a note differs from the signature) are the board's. Chrome (alignment, nothing cut, heights): scripts/dev/measure-score-lane-1238.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { scoreViewTemplate } from '../scripts/dev/gadget-template-core.mjs';
import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const HTML = buildCircleToScore(path.resolve(import.meta.dirname, '../assets/vaults/music-theory'));
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const plain = (x: unknown): any => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const raw: any = pureOf(scriptOf(HTML));
const g: any = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'function' ? (...a: unknown[]) => plain((v as (...x: unknown[]) => unknown)(...a)) : plain(v)]));
const bar = (ring: string, sector: number, beats = 4) => ({ seat: { ring, sector }, beats });
const CFGC = (beats = 4) => [bar('major', 0, beats), bar('major', 11, beats), bar('major', 1, beats), bar('major', 0, beats)];
const LET = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11], ACC: Record<string, string> = { '-2': '♭♭', '-1': '♭', 0: '', 1: '♯', 2: '×' };
const say = (n: any): string => LET[n.l] + ACC[n.a];
const KEYS: any[] = g.csKeys();

test('1238.1 the triad of a bar, all 24 seats in all 13 keys: root, third and fifth on neighbouring lines or spaces from the root in octave 4, the pitches of the chord, the root the symbol names', () => {
  let n = 0;
  for (const key of KEYS) for (const ring of ['major', 'minor']) for (let s = 0; s < 12; s++) {
    const t = g.csTriad({ ring, sector: s }, key), c = g.csChord({ ring, sector: s }, key), who = `${key.name} ${c.symbol}`; n++;
    assert.deepEqual(t.map((x: any) => x.pos), [c.root.l - 2, c.root.l, c.root.l + 2], who); assert.deepEqual(t.map((x: any) => x.l), [0, 2, 4].map((k) => (c.root.l + k) % 7), who); assert.equal(t[0].a, c.root.a, who);
    assert.deepEqual(t.map((x: any) => x.midi - t[0].midi), ring === 'minor' ? [0, 3, 7] : [0, 4, 7], who); assert.equal(((t[0].midi % 12) + 12) % 12, c.pc, who);
    for (const x of t) { assert.ok(Math.abs(x.a) <= 2, `${who}: ${x.a}`); assert.equal((x.pos + 30 - x.l) % 7, 0, who); assert.equal(((x.pos + 30 - x.l) / 7 + 1) * 12 + PC[x.l] + x.a, x.midi, `${who}: the position is the one its name needs`); }
  }
  assert.equal(n, 312);
  const of = (id: string, ring: string, s: number): string => g.csTriad({ ring, sector: s }, g.csKey(id)).map(say).join(' ');
  assert.equal(of('0', 'major', 0), 'C E G'); assert.equal(of('0', 'major', 11), 'F A C'); assert.equal(of('0', 'major', 1), 'G B D'); assert.equal(of('0', 'minor', 0), 'A C E');
  assert.equal(of('6g', 'major', 2), 'E♭♭ G♭ B♭♭', 'D in G flat major is E double flat, as the symbols lane says'); assert.equal(of('6', 'major', 0), 'B♯ D× F×');
});

test('1238.2 the accidental beside a head: nothing when the signature already says it, a natural when it takes the signature back, the sign itself otherwise; the seven chords of every key need none', () => {
  const sig = (id: string) => { const k = g.csKey(id); return g.ciSignature(k.sector, k.alt); };
  assert.equal(g.csMark({ l: 3, a: 1 }, sig('1')), '', 'F sharp in G major'); assert.equal(g.csMark({ l: 3, a: 0 }, sig('1')), '♮', 'F natural in G major'); assert.equal(g.csMark({ l: 0, a: 0 }, sig('0')), ''); assert.equal(g.csMark({ l: 0, a: 1 }, sig('0')), '♯');
  assert.equal(g.csMark({ l: 6, a: -1 }, sig('0')), '♭'); assert.equal(g.csMark({ l: 2, a: -2 }, sig('6g')), '♭♭'); assert.equal(g.csMark({ l: 2, a: -1 }, sig('6g')), ''); assert.equal(g.csMark({ l: 3, a: 2 }, sig('6')), '×');
  for (const key of KEYS) for (const [ring, d] of [['major', 0], ['major', 1], ['major', -1], ['minor', 0], ['minor', 1], ['minor', -1]] as [string, number][]) {
    const t = g.csTriad({ ring, sector: (key.sector + d + 12) % 12 }, key); assert.deepEqual(t.map((x: any) => g.csMark(x, g.ciSignature(key.sector, key.alt))), ['', '', ''], `${key.name} ${ring} ${d}`);
  }
});

test('1238.3 the note value by the bar\'s length; the stem: up on the right of a low chord, down on the left of a high one, a stem only for a quarter and a half; nothing leaves the staff\'s box', () => {
  assert.deepEqual([1, 2, 4].map((n) => g.csNoteValue(n)), [{ name: 'quarter', open: false, stem: true }, { name: 'half', open: true, stem: true }, { name: 'whole', open: true, stem: false }]);
  assert.deepEqual(g.csStem([-2, 0, 2]), { up: true, from: -2, to: 7 }); assert.deepEqual(g.csStem([1, 3, 5]), { up: true, from: 1, to: 10 }); assert.deepEqual(g.csStem([2, 4, 6]), { up: false, from: 6, to: -3 }); assert.deepEqual(g.csStem([4, 6, 8]), { up: false, from: 8, to: -1 });
  for (let r = -2; r <= 4; r++) { const s = g.csStem([r, r + 2, r + 4]); for (const p of [s.from, s.to]) assert.ok(p <= g.CS_STAFF_TOP && p >= g.CS_STAFF_BOTTOM, `${r}: ${p}`); }
});

test('1238.4 where the clef and the signature stand: in the first measure of a row when it is four beats long, or two beats with at most one sign; never in one beat', () => {
  for (let n = 0; n <= 6; n++) { assert.equal(g.csLeadFits(4, n), true, `4 beats, ${n}`); assert.equal(g.csLeadFits(2, n), n <= 1, `2 beats, ${n}`); assert.equal(g.csLeadFits(1, n), false, `1 beat, ${n}`); }
  assert.ok(g.csLeadUnits(0) > 24, 'the clef has room'); for (let n = 1; n <= 6; n++) assert.ok(g.csLeadUnits(n) >= g.csLeadUnits(n - 1) + (n > 1 ? 11 : 0), 'eleven more a sign');
});

test('1238.5 the score in words: the key, how many bars, each chord with its note value; one bar is one bar; no bars, no words', () => {
  assert.equal(g.csScoreWords(CFGC(), g.csKey('0')), 'Score: C major, four bars: C major whole note, F major whole note, G major whole note, C major whole note.');
  assert.equal(g.csScoreWords([bar('major', 2, 2)], g.csKey('6g')), 'Score: G flat major, one bar: E double flat major half note.'); assert.equal(g.csScoreWords([bar('minor', 0, 1), bar('major', 0, 4)], g.csKey('0')), 'Score: C major, two bars: A minor quarter note, C major whole note.');
  assert.equal(g.csScoreWords([], g.csKey('0')), '');
});

const MOUNT = '  mount($("app"), { ask: true });';   // 2026-12-23-1240 (deliberate): the page mounts with its first ask; the tests here mount it as a host does, without one: the board they pin has no trace of it
type Page = { win: any; doc: any; errors: string[]; ticks: Array<() => void>; ctxs: any[] };
function open(cfg: unknown = {}): Page {
  const errors: string[] = [], ticks: Array<() => void> = [], ctxs: any[] = [], stub = audioStub(); const win: any = new Window({ url: 'http://localhost/#look=classic' });   // 2026-12-24-1286 (deliberate): the look before 1286, where a sign is a letter and a head an ellipse; that both looks draw the same notes and signs is 1270.2
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  win.AudioContext = class extends stub.Ctx { constructor() { super(); ctxs.push(this); } close() {} }; win.__schedule = (fn: () => void) => { ticks.push(fn); return ticks.length; }; win.__unschedule = () => {};
  const m = /<script>([\s\S]*?)<\/script>/.exec(HTML)!; assert.equal(m[1].split(MOUNT).length, 2); win.__cfg = cfg; win.document.write(HTML.replace(m[0], '')); win.eval(m[1].replace(MOUNT, '  mount($("app"), window.__cfg);'));
  return { win, doc: win.document, errors, ticks, ctxs };
}
const $ = (p: Page, s: string): any => p.doc.querySelector(s);
const $$ = (p: Page, s: string): any[] => [...p.doc.querySelectorAll(s)];
const click = (p: Page, e: any): void => { e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
const setKey = (p: Page, id: string): void => { const s = $(p, '#cs-key'); s.value = id; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); };
const HALF = 4.4, posOf = (e: any): number => Math.round((g.CS_STAFF_TOP + 0.5 - +e.getAttribute('cy') / HALF) * 100) / 100;
const chords = (p: Page): number[][] => $$(p, '.sco .chord').map((c) => [...c.querySelectorAll('.head')].map(posOf));

test('1238.6 the page: C, F, G, C draws one measure a bar in rows like the strip\'s, each as many columns as its bar; whole notes are open with no stem; five lines and one bar line a measure; the clef in each row', () => {
  const p = open({ bars: CFGC() });
  assert.equal($$(p, '.scrow').length, 2); assert.deepEqual($$(p, '.sco').map((e) => e.style.gridColumn), $$(p, '.cell').map((e) => e.style.gridColumn)); assert.equal($$(p, '.sco').length, 4);
  assert.deepEqual($$(p, '#cs-strip > *').map((e) => e.className), ['srow', 'scrow', 'drow', 'srow', 'scrow', 'drow'], 'the score of a row stands under its bars and drums; its drum line under it (2026-12-23-1250, deliberate)');
  assert.deepEqual(chords(p), [[-2, 0, 2], [1, 3, 5], [2, 4, 6], [-2, 0, 2]]); assert.equal($$(p, '.sco .stem').length, 0); assert.equal($$(p, '.sco .head.full').length, 0); assert.equal($$(p, '.sco .chord .ledger').length, 2, 'middle C twice');
  for (const s of $$(p, '.sco .meas')) { assert.equal(s.querySelectorAll('.staffline').length, 5); assert.equal(s.querySelectorAll('.barline').length, 1); }
  assert.equal($$(p, '.sco .lead path').length, 2, 'a clef at the start of each row'); assert.equal($$(p, '.sco .acc').length, 0); assert.equal($(p, '.kline'), null); assert.deepEqual(p.errors, []);
});

test('1238.7 the note values on the page: half notes are open with a stem, quarters are filled with a stem; a length change changes the note', () => {
  const p = open({ bars: CFGC(2) }); assert.equal($$(p, '.sco .stem').length, 4); assert.equal($$(p, '.sco .head.full').length, 0);
  const q = open({ bars: CFGC(1) }); assert.equal($$(q, '.sco .stem').length, 4); assert.equal($$(q, '.sco .head.full').length, 12);
  click(q, $$(q, 'button.bar')[1]); click(q, $(q, '.len[data-n="4"]')); assert.deepEqual($$(q, '.sco .chord').map((c) => c.querySelectorAll('.stem').length), [1, 0, 1, 1]); assert.equal($$(q, '.sco')[1].style.gridColumn, 'span 4');
});

test('1238.8 a first bar too short for the clef and the signature: they stand on a line of their own above that row\'s score; a later row has its own too (2026-12-23-1248, deliberate: it did without)', () => {
  const p = open({ bars: CFGC(1) }); assert.equal($$(p, '.kline').length, 1); assert.equal($$(p, '.kline .lead path').length, 1); assert.equal($$(p, '.sco .lead').length, 0); assert.deepEqual($$(p, '#cs-strip > *').map((e) => e.className), ['srow', 'kline', 'scrow', 'drow']);
  const q = open({ key: '6g', bars: [bar('major', 6, 4), bar('major', 6, 4), bar('major', 6, 2), bar('major', 6, 4)] }); assert.equal($$(q, '.kline').length, 1); assert.deepEqual($$(q, '.scrow').map((r) => r.querySelectorAll('.lead').length), [1, 0]); assert.equal($$(q, '.scrow')[1].previousElementSibling.className, 'kline');
});

test('1238.9 the key: six flats in G flat major, D is E double flat with its signs; F sharp major has six sharps; the signs follow the key picker', () => {
  const p = open({ key: '6g', bars: [bar('major', 6), bar('major', 2)] }); assert.deepEqual($$(p, '.scrow .lead .sig').map((t) => t.textContent), Array(6).fill('♭'));
  const signs = (i: number): string[] => [...$$(p, '.sco')[i].querySelectorAll('.chord .acc')].map((t: any) => t.textContent);
  assert.deepEqual(signs(0), []); assert.deepEqual(chords(p)[1], [0, 2, 4]); assert.deepEqual(signs(1), ['♭♭', '♭♭'], 'E and B double flat; G flat is in the signature');
  setKey(p, '6'); assert.deepEqual($$(p, '.scrow .lead .sig').map((t) => t.textContent), Array(6).fill('♯')); setKey(p, '0'); assert.equal($$(p, '.lead .sig').length, 0); assert.deepEqual(chords(p)[1], [-1, 1, 3]); assert.deepEqual(signs(1), ['♯'], 'D major in C: F sharp');
});

test('1238.10 the name is ONE hidden span and the drawing is hidden from a screen reader; no aria-label and no tab stop in the score; the readout says what the staff leaves out', () => {
  const p = open({ bars: CFGC() }); const n = $$(p, '#cs-score-name'); assert.equal(n.length, 1); assert.equal(n[0].className, 'sr'); assert.equal(n[0].textContent, g.csScoreWords(CFGC(), g.csKey('0')));
  for (const r of $$(p, '.scrow')) { assert.equal(r.getAttribute('aria-hidden'), 'true'); assert.equal(r.querySelectorAll('[aria-label],[tabindex],title').length, 0); }
  assert.match($(p, '#readout').textContent, /^4 bars, 16 beats, in C major: C – F – G – C\. The staff shows each bar's chord as a stack; Comping changes only the sound\.$/);
  assert.equal($(p, '#strip'), null, 'the block\'s own piano strip is not on the page'); assert.equal($(p, '#staff'), null);
});

test('1238.11 the Score button: on by default, off takes the staff, its name and its sentence away and leaves the other lanes; lanes.score sets it; Play goes on', () => {
  const p = open({ bars: CFGC() }), b = $(p, '#cs-score'); assert.equal(b.textContent, 'Score'); assert.equal(b.getAttribute('aria-pressed'), 'true');
  const others = (): string => $$(p, '.srow').map((r) => r.outerHTML).join('').replaceAll(' now', ''); const before = others(); click(p, $(p, '#cs-play'));
  click(p, b); assert.equal(b.getAttribute('aria-pressed'), 'false'); assert.equal($$(p, '.scrow, .kline').length, 0); assert.equal($(p, '#cs-score-name').textContent, ''); assert.equal($(p, '#readout').textContent, '4 bars, 16 beats, in C major: C – F – G – C'); assert.equal(others(), before); assert.equal($(p, '#cs-sr').textContent, 'Score off.');
  assert.equal($(p, '#cs-stop').disabled, false, 'the sound does not stop'); click(p, b); assert.equal($$(p, '.sco').length, 4); assert.equal($(p, '#cs-sr').textContent, 'Score on.');
  const off = open({ bars: CFGC(), lanes: { score: false } }); assert.equal($$(off, '.sco').length, 0); assert.equal($(off, '#cs-score').getAttribute('aria-pressed'), 'false'); const none = open(); assert.equal($$(none, '.sco').length, 0); assert.equal($(none, '#cs-score-name').textContent, '');
});

test('1238.12 Play lights the measure of the bar that sounds, and lets go at the end', () => {
  const p = open({ bars: CFGC() }); click(p, $(p, '#cs-play')); const tick = (): void => { p.ticks.splice(0).forEach((f) => f()); }, lit = (): number[] => $$(p, '.sco').flatMap((e, i) => (e.classList.contains('now') ? [i] : []));
  p.ctxs[0].currentTime = 0.05 + 0.6; tick(); assert.deepEqual(lit(), [0]); p.ctxs[0].currentTime = 0.05 + 9 * 0.6; tick(); assert.deepEqual(lit(), [2]); p.ctxs[0].currentTime = 0.05 + 16 * 0.6 + 0.01; tick(); assert.deepEqual(lit(), []); assert.deepEqual(p.errors, []);
});

test('1238.14 found in Chrome: a one-beat measure is 38 px wide, so its chord moves right by half of what its signs take (heads and signs together stand in the middle); a longer bar\'s chord stays under its symbol', () => {
  assert.equal(g.csLean(4, ['♭♭', '♭♭', '♭♭']), 0); assert.equal(g.csLean(2, ['', '♯', '']), 0); assert.equal(g.csLean(1, ['', '', '']), 0); assert.equal(g.csLean(1, ['', '♯', '']), 5.5); assert.equal(g.csLean(1, ['♭♭', '', '♭♭']), 8); assert.equal(g.csLean(1, ['♭♭', '♭♭', '♭♭']), 14.5);
  const p = open({ key: '6g', bars: [bar('minor', 11, 1), bar('minor', 11, 4)] }), cx = $$(p, '.sco .chord').map((c) => +c.querySelector('.head').getAttribute('cx')); assert.deepEqual(cx, [14.5, 0]); assert.equal(+$(p, '.sco .stem').getAttribute('x1'), 14.5 + 5.1);
});

test('1238.15 found in Chrome: the clef takes the ink of the theme (the block gives it a fixed dark fill, unreadable on the dark page), and the Score button stands in the row of the lengths, where it moves no other control', () => {
  assert.match(HTML, /\n  \.lead path \{ fill: var\(--ink\); \}/); const p = open(); assert.equal($(p, '#cs-score').closest('.fields').querySelectorAll('.len').length, 3); assert.equal($(p, '#cs-drums').closest('.fields').querySelector('#cs-score'), null);
});

test('1238.13 the score block is on the page byte for byte, once; with 1238 taken back the page is the one music-theory 0.11.231 shipped', () => {
  const t = scoreViewTemplate(); assert.equal(HTML.split(t).length, 2);
  assert.equal(crypto.createHash('sha256').update(undoThrough(HTML, '1238')).digest('hex'), '98690916c2f4cdc98d09e4915d210ee4f0a448ed46b1d8806977dee4e0441bf0');
});
