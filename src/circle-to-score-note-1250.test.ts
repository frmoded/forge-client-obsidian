// 2026-12-23-1250 (circle to score, steps 7 and 8): THE DRUMS ON THE SCORE and COPY AS NOTE, on circle_of_fifths/resources/html/circle_to_score.html. Written before the page had either (red first).
// One drum bar in the data shape of the playground's rhythm notes is the only statement of the beat: the lane, the sound, the drum line and the copied note all read it, and the hits are the ones the rule csDrumHits gave. The drum line stands under the chord staff when Score and Drums are both on.
// Copy as note writes the text of one whole note (Description and Recipe); a sample runs here on the real parser and engine, all 650 in scripts/dev/prove-board-notes-1250.mjs. Real Chrome (bar lines, beats, heights, the clipboard): scripts/dev/measure-drum-line-1250.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { boardNotes } from './test-support/board-notes-1250.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const HTML = buildCircleToScore(BUNDLE);
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const plain = (x: unknown): any => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const wrap = (raw: any): any => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'function' ? (...a: unknown[]) => plain((v as (...x: unknown[]) => unknown)(...a)) : plain(v)]));
const g: any = wrap(pureOf(scriptOf(HTML)));
const bar = (ring: string, sector: number, beats = 4) => ({ seat: { ring, sector }, beats });
const CFGC = (beats = 4) => [bar('major', 0, beats), bar('major', 11, beats), bar('major', 1, beats), bar('major', 0, beats)];
const steps = (s: string): boolean[] => [...s].map((c) => c === 'x');

test('1250.1 one drum bar in the playground\'s data shape: the keys of a bars/ note, sixteen true or false for each channel; the rule csDrumHits is gone', () => {
  const d = g.CS_DRUM_BAR; assert.deepEqual(Object.keys(d), ['time_signature', 'steps', 'group_size', 'swing_pct', 'tempo_bpm', 'channels']); assert.deepEqual([d.time_signature, d.steps, d.group_size, d.swing_pct], ['4/4', 16, 4, 0]);
  assert.deepEqual(d.channels, { kick: steps('x.......x.......'), snare: steps('....x.......x...'), hihat: steps('x.x.x.x.x.x.x.x.') }); assert.deepEqual(g.CS_DRUM_VOICES, ['kick', 'snare', 'hihat'], 'the engine\'s names');
  assert.equal(HTML.includes('csDrumHits'), false); assert.equal(g.DRUM_LEVEL, 0.5);
});

test('1250.2 the same beat as before: for bars of 1, 2 and 4 beats, alone and in every mix of four, the hits, their order, the lane\'s columns and the words are what the page before 1250 said', () => {
  const was: any = wrap(pureOf(scriptOf(undoThrough(HTML, '1250')))), named = (l: any[]): any[] => l.map((h) => ({ ...h, voice: h.voice === 'hat' ? 'hihat' : h.voice })); let n = 0;
  for (const b of [1, 2, 4]) { assert.deepEqual(g.csBarHits(b), named(was.csDrumHits(b)), `${b}`); assert.equal(g.csDrumWords(b), was.csDrumWords(b)); assert.deepEqual(g.csDrumColumns(b).map((c: any) => [c.kick, c.snare, c.hihat]), was.csDrumColumns(b).map((c: any) => [c.kick, c.snare, c.hat])); }
  for (let i = 0; i < 81; i++) { const bars = CFGC().map((b, j) => ({ ...b, beats: [1, 2, 4][Math.floor(i / 3 ** j) % 3] })); assert.deepEqual(g.csDrumPlan(bars), named(was.csDrumPlan(bars))); n++; } assert.equal(n, 81);
  for (const [now, then] of [['kick', 'kick'], ['snare', 'snare'], ['hihat', 'hat']]) assert.equal(g.csDrumPeak(now), was.csDrumPeak(then));
});

const MOUNT = '  mount($("app"), { ask: true });';
type Page = { win: any; doc: any; errors: string[]; stub: ReturnType<typeof audioStub> };
function open(cfg: unknown = {}, html = HTML): Page {
  const errors: string[] = [], stub = audioStub(); const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.AudioContext = stub.Ctx; win.__schedule = () => 1; win.__unschedule = () => {};
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; assert.equal(m[1].split(MOUNT).length, 2); win.__cfg = cfg; win.document.write(html.replace(m[0], '')); win.eval(m[1].replace(MOUNT, '  window.__b = mount($("app"), window.__cfg);'));
  return { win, doc: win.document, errors, stub };
}
const $ = (p: Page, s: string): any => p.doc.querySelector(s);
const $$ = (p: Page, s: string): any[] => [...p.doc.querySelectorAll(s)];
const click = (p: Page, s: string): void => { $(p, s).dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
/** The hits a drum measure draws, read back from the picture: [voice, beat]. */
const drawnHits = (m: any, beats: number): [string, number][] => [...m.querySelectorAll('.hit')].map((h: any) => [h.getAttribute('class').replace('hit ', ''), parseFloat(h.getAttribute('x')) / 100 * beats - 0.25]);

test('1250.3 everything reads the one bar: move the snare in the data and the lane, the words, the sound, the drum line and the note all move with it', () => {
  const S = 'snare: csSteps("....x.......x...")'; assert.equal(HTML.split(S).length, 2); const moved = HTML.replace(S, 'snare: csSteps("..x.....x.......")'), h: any = wrap(pureOf(scriptOf(moved))), snares = (l: any[]): number[] => l.filter((x) => x.voice === 'snare').map((x) => x.at);
  assert.deepEqual(snares(h.csBarHits(4)), [0.5, 2]); assert.deepEqual(snares(h.csDrumPlan(CFGC(2))), [0.5, 2.5, 4.5, 6.5]); assert.deepEqual(h.csDrumColumns(4).map((c: any) => c.snare), [1, 0, 1, 0]); assert.match(h.csDrumWords(4), /snare on beats 1\.5 and 3/);
  assert.match(h.csNoteText(h.csBoardData([bar('major', 0)], h.csKey('0'), 100, true)), /instrument=\[\[snare\]\], offsets=\[\[0\.5, 2\]\]/);
  const p = open({ bars: CFGC() }, moved); assert.deepEqual(drawnHits($$(p, '.dsc')[0], 4).filter((x) => x[0] === 'snare').map((x) => x[1]), [0.5, 2]); assert.deepEqual([...$(p, '.cell').querySelectorAll('.d.s')].map((e: any) => e.classList.contains('on')), [true, false, true, false]);
});

test('1250.4 the drum line: under every chord staff one line, a measure a bar on the bar\'s own columns, every hit of the bar on its beat; the hat an x with its stem up, the snare a head on the line, the kick a head under it with its stem down; the two hats of a beat share a beam', () => {
  const beats = [4, 2, 1, 1, 4, 4], p = open({ key: '6g', bars: beats.map((b, i) => bar('major', i, b)) });
  assert.deepEqual($$(p, '#cs-strip > *').map((e) => e.className), ['srow', 'scrow', 'drow', 'srow', 'scrow', 'drow']); assert.deepEqual($$(p, '.dsc').map((e) => e.style.gridColumn), $$(p, '.cell').map((e) => e.style.gridColumn));
  $$(p, '.dsc').forEach((m, i) => {
    const got = drawnHits(m, beats[i]).map((x) => JSON.stringify(x)).sort(), want = g.csBarHits(beats[i]).map((h: any) => JSON.stringify([h.voice, h.at])).sort(); assert.deepEqual(got, want, `bar ${i + 1}`);
    assert.equal(m.querySelectorAll('.drumline .staffline').length, 1); assert.equal(m.querySelectorAll('.barline').length, 1); assert.equal(m.querySelectorAll('.beam').length - m.querySelectorAll('.clef .beam').length, beats[i]);
    const line = +m.querySelector('.drumline .staffline').getAttribute('y1');
    for (const h of m.querySelectorAll('.hit')) { const v = h.getAttribute('class').replace('hit ', ''), head = h.querySelector('.head'), stem = h.querySelector('.stem'), down = +stem.getAttribute('y2') > +stem.getAttribute('y1');
      assert.equal(!!h.querySelector('.xh'), v === 'hihat'); assert.equal(down, v === 'kick'); if (head) assert.ok(v === 'snare' ? +head.getAttribute('cy') === line : +head.getAttribute('cy') > line, v); }
  });
  for (const r of $$(p, '.drow')) { assert.equal(r.getAttribute('aria-hidden'), 'true'); assert.equal(r.querySelectorAll('[aria-label],[tabindex],title').length, 0); } assert.deepEqual(p.errors, []);
});

test('1250.5 every drum row has a percussion clef: under the treble clef and as wide as it and the signature, or, where they stand on a line of their own, two strokes before the first measure', () => {
  const clefs = (p: Page): number[] => $$(p, '.drow').map((r) => r.querySelectorAll('.clef').length), wide = (e: any): string => /width:\s*([\d.]+px)/.exec(e.getAttribute('style'))![1];
  for (const key of ['0', '1', '5', '6g']) { const p = open({ key, bars: CFGC() }); assert.deepEqual(clefs(p), [1, 1]); $$(p, '.drow .lead').forEach((l, i) => assert.equal(wide(l), wide($$(p, '.scrow .lead')[i]), key)); assert.equal($$(p, '.drow .lead').length, 2); }
  const p = open({ key: '6g', bars: [1, 4, 4, 4, 1, 4, 4, 4].map((b) => bar('major', 6, b)) }); assert.deepEqual(clefs(p), [1, 1, 1, 1]); assert.deepEqual($$(p, '.drow').map((r) => r.querySelectorAll('.lead').length), $$(p, '.scrow').map((r) => r.querySelectorAll('.lead').length)); assert.ok($$(p, '.kline').length === 2);
  // found in Chrome: four beats beside four signs or more (or two beside one) leave under 19 px a beat in a 280 px frame: that first measure, and no other, is marked for the narrow rule
  const tight = (key: string, beats: number[]): boolean[] => $$(open({ key, bars: beats.map((b) => bar('major', 0, b)) }), '.dsc .meas').map((m) => m.classList.contains('tight'));
  for (const [key, want] of [['0', false], ['2', false], ['3', false], ['8', true], ['7', true], ['6g', true]] as const) assert.deepEqual(tight(key, [4, 4]), [want, false], key); assert.deepEqual(tight('1', [2, 2]), [true, false]); assert.deepEqual(tight('0', [2, 2]), [false, false]); assert.deepEqual(tight('6g', [1, 4]), [false, false], 'the signature stands on its own line'); assert.match(HTML, /@media \(max-width: 350px\) \{ \.tight \.hit g \{ transform: scaleX\(0\.6\)/);
});

test('1250.6 the line shows when Score and Drums are both on, and no new switch; with the Score off the lane of marks stays; Drums off leaves the chord staff as it was', () => {
  const p = open({ bars: CFGC() }), n = (s: string): number => $$(p, s).length, staff = (): string => $$(p, '.scrow').map((e) => e.outerHTML).join(''), before = staff();
  assert.deepEqual([n('.drow'), n('.scrow'), n('.drm')], [2, 2, 4]); click(p, '#cs-score'); assert.deepEqual([n('.drow'), n('.scrow'), n('.drm')], [0, 0, 4]); click(p, '#cs-drums'); assert.deepEqual([n('.drow'), n('.scrow'), n('.drm')], [0, 0, 0]);
  click(p, '#cs-score'); assert.deepEqual([n('.drow'), n('.scrow'), n('.drm')], [0, 2, 0]); assert.equal(staff(), before); click(p, '#cs-drums'); assert.deepEqual([n('.drow'), n('.scrow'), n('.drm')], [2, 2, 4]); assert.equal(staff(), before); assert.deepEqual(p.errors, []);
});

test('1250.7 the note: a Description and a Recipe; the chords as the staff shows them, spelled for the key, with their lengths and the tempo; the hits bar by bar of 4/4; without the drums only the chords', () => {
  const g: any = wrap(pureOf(scriptOf(undoTo(HTML, '1250'))));                                                             // 2026-12-23-1253: the text as 1250 wrote it; the stamps that came later: src/ccqa-fixes-1253.test.ts
  const text = (bars: any[], key: string, drums: boolean, tempo = 100): string => g.csNoteText(g.csBoardData(bars, g.csKey(key), tempo, drums));
  assert.equal(text([bar('major', 0, 2), bar('minor', 0, 1), bar('major', 1, 4)], '0', true, 132), [
    '---', 'type: action', '---', '', '# Description', '', 'A progression in C major: C for 2 beats, Am for 1 beat, G for 4 beats.', '', '# Recipe', '',
    'Let chords = Call [[chord_stream]] with chords=[["C4", "E4", "G4"], ["A4", "C5", "E5"], ["G4", "B4", "D5"]], tempo=132, durations=[2, 1, 4].',
    'Let kicks = Call [[play_at_offsets]] with instrument=[[kick]], offsets=[[0, 2, 3], [1]], duration=0.5, bars=2, tempo_bpm=132.',
    'Let snares = Call [[play_at_offsets]] with instrument=[[snare]], offsets=[[1], [0, 2]], duration=0.5, bars=2, tempo_bpm=132.',
    'Let hats = Call [[play_at_offsets]] with instrument=[[closed_hihat]], offsets=[[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], [0, 0.5, 1, 1.5, 2, 2.5]], duration=0.5, bars=2, tempo_bpm=132.',
    'Return Call [[voices_list]] with sections=[chords, kicks, snares, hats].', ''].join('\n'));
  const one = text([bar('major', 0, 1)], '0', true); assert.doesNotMatch(one, /snare/, 'a one-beat bar has no snare, so the note has no empty part'); assert.match(one, /sections=\[chords, kicks, hats\]/);
  const bare = text(CFGC(), '0', false); assert.doesNotMatch(bare, /kick|snare|hat|play_at_offsets/); assert.match(bare, /sections=\[chords\]\.\n$/); assert.match(text([bar('major', 2)], '6g', false), /chords=\[\["E--4", "G-4", "B--4"\]\]/); assert.match(text([bar('major', 6)], '6', false), /\["F#4", "A#4", "C#5"\]/);
  const d = g.csBoardData([bar('major', 1, 2)], g.csKey('0'), 90, true); assert.deepEqual(d.bars, [{ chord: 'G', numeral: 'V', notes: ['G4', 'B4', 'D5'], beats: 2 }]); assert.deepEqual([d.key, d.tempo_bpm, d.drum_bar.tempo_bpm], ['C major', 90, 90]); assert.deepEqual(d.drum_bar.channels, g.CS_DRUM_BAR.channels); assert.equal(g.csBoardData([], g.csKey('0'), 90, false).drum_bar, null);
});

test('1250.8 a sample of the notes on the real parser and the real engine: every key, bars of 1, 2 and 4 beats mixed; the Score holds the board\'s chords, lengths and drum hits', (t) => {
  const repo = path.resolve(import.meta.dirname, '..'), py = [path.resolve(repo, '../forge/.venv/bin/python'), 'python3'].find((x) => spawnSync(x, ['-c', 'import music21, numpy, yaml']).status === 0); if (!py) { t.skip('no python with music21'); return; }
  const all = boardNotes(pureOf(scriptOf(HTML))); assert.equal(all.length, 650); const some = all.filter((_: unknown, i: number) => i % 10 === 3); assert.equal(new Set(some.map((n: any) => n.key)).size, 13); assert.ok(some.some((n: any) => n.beats.join() === '2,1,4,1'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'board-notes-1250-')), file = path.join(dir, 'notes.json');
  const run = (notes: unknown[]): any => { fs.writeFileSync(file, JSON.stringify(notes)); const r = spawnSync(py, [path.join(import.meta.dirname, 'test-support/board-note-engine.py'), path.join(repo, 'assets/engine'), file], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
  try { assert.deepEqual(run(some), { notes: 65, equal: 65, different: [] });
    const wrong = plain(some.slice(0, 2)); wrong[0].plan.pop(); wrong[1].text = wrong[1].text.replace('[[kick]]', '[[kick'); assert.equal(run(wrong).equal, 0, 'the proof can fail: a missing hit, a broken Recipe'); } finally { fs.rmSync(dir, { recursive: true }); }
});

test('1250.9 Copy as note: waits for a bar, and for the ask to end; copies the whole text, shows it selected, and says what to do, also when the copy is refused; any change of the board puts the old text away', () => {
  const p = open({ ask: true }), box = (): any => $(p, '#cs-notebox'), area = (): any => $(p, '#cs-note'), said = (): string => $(p, '#cs-copied').textContent, got: string[] = []; let answer: () => boolean = () => true;
  p.doc.execCommand = (c: string) => { const ok = answer(); const a = area(); got.push(c + ':' + a.value.slice(a.selectionStart, a.selectionEnd)); return ok; };
  const seat = (k: number): void => click(p, `#cs-wheel g.seg[data-ring="major"][data-sector="${k}"]`), want = (bars: any[], tempo = 100, drums = true): string => g.csNoteText(g.csBoardData(bars, g.csKey('0'), tempo, drums));
  assert.equal($(p, '#cs-copy').disabled, true); assert.equal(box().hidden, true); seat(0); seat(1); assert.equal($(p, '#cs-copy').disabled, false); assert.equal($(p, '#cs-copy').textContent, 'Copy as note');
  click(p, '#cs-copy'); assert.deepEqual(got, ['copy:' + want([bar('major', 0), bar('major', 1)])]); assert.equal(box().hidden, false); assert.equal(area().readOnly, true); assert.equal(said(), 'Copied. Paste it into a new note.');
  seat(11); assert.equal(box().hidden, true, 'the text would be the old board\'s'); answer = () => false; click(p, '#cs-copy'); assert.equal(said(), 'The text is selected: press Cmd+C or Ctrl+C to copy it.'); assert.equal(area().selectionEnd - area().selectionStart, area().value.length);
  answer = () => { throw new Error('refused'); }; click(p, '#cs-copy'); assert.equal(said(), 'The text is selected: press Cmd+C or Ctrl+C to copy it.');
  const t = $(p, '#cs-tempo'); t.value = '140'; t.dispatchEvent(new p.win.Event('input', { bubbles: true })); assert.equal(box().hidden, true, 'the tempo'); answer = () => true; click(p, '#cs-drums'); click(p, '#cs-copy'); assert.equal(got.at(-1), 'copy:' + want([bar('major', 0), bar('major', 1), bar('major', 11)], 140, false));
  click(p, '#cs-ask'); assert.equal(box().hidden, true); assert.equal($(p, '#cs-copy').disabled, true, 'the note would answer the question'); seat(3); assert.equal($(p, '#cs-copy').disabled, true); click(p, '#cs-ask'); assert.equal($(p, '#cs-copy').disabled, false, 'the board is back'); assert.deepEqual(p.errors, []);
});

test('1250.10 with 1250 taken back the page is the one music-theory 0.11.240 shipped; the note gives the board room for its new tallest state', () => {
  const back = undoThrough(HTML, '1250'); assert.equal(crypto.createHash('sha256').update(back).digest('hex'), '9a18e35647d2ed3ef8206996c4ff9317a505843366114bd8c23105165a8f3597'); assert.notEqual(back, HTML);
  const h = +/circle_to_score\.html\n(\d+)\n/.exec(fs.readFileSync(path.join(BUNDLE, 'chord_progressions/drawing a progression on the wheel.md'), 'utf8'))![1]; assert.ok(h >= 1585 + 4 * 46, `${h}`);
});
