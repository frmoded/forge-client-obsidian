// 2026-12-24-1279 (goal h, stage h2; design: forge-moda-bootstrap projects/h-music-theory-without-forge-design-2026-12-24.md): THE RHYTHM PAGE, music_instruments/resources/html/rhythm_show.html: the Rhythm Box with the pattern written after the `#` of the embed line, for the seven plugin blocks in the
// rhythm notes. The page is cut from the box's own page, so grid, circle, tools, sounds and timing are the box's. Asked here: every pattern note and its line say the same rhythm; what plays is the box's; what the notes' challenges ask for can be done; `locked`; no plugin word in the page.
// Pixels: scripts/dev/measure-rhythm-show-1279.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { buildRhythmShow, rhythmLine, RHYTHM_SHOW_FILE } from '../scripts/dev/make-rhythm-show.mjs';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { fakeAudio } from './test-support/rhythm-widget-harness.ts';
import { openPage } from './test-support/staff-names-1251.ts';
import { patternNotes, rhythmDataNote } from './test-support/rhythm-data-fixtures.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (p: string): string => fs.readFileSync(path.join(VAULT, p), 'utf8');
const PAGE = buildRhythmShow(VAULT), BOX = read('music_instruments/resources/html/rhythm_box.html'), scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!, g: any = pureOf(scriptOf(PAGE)), box: any = pureOf(scriptOf(BOX));
const dataOf = (name: string): any => JSON.parse(/```json\n([\s\S]*?)```/.exec(rhythmDataNote(`rhythm_pattern_${name}`))![1]!), plain = (x: unknown): any => JSON.parse(JSON.stringify(x));
const open = (hash: string): any => openPage(PAGE, hash), $ = (w: any, id: string): any => w.document.getElementById(id), press = (n: any): void => n.click(), cell = (w: any, ch: string, s: number): any => w.document.querySelector(`.step[data-channel="${ch}"][data-step="${s}"]`);
const data = (w: any): any => plain(w.__rs.data()), pick = (w: any, id: string, v: string): void => { $(w, id).value = v; $(w, id).dispatchEvent(new w.Event('change', { bubbles: true })); }, close = (w: any): void => w.happyDOM?.abort?.();
/** The seven blocks: the note, the pattern it names, how the block starts, and the line that takes its place. */
export const LINES: [string, string, string, string][] = [
  ['music_instruments/rhythm box.md', 'tresillo', 'grid', '#meter=4/4&tempo=100&kick=x...|..x.|....|x...'], ['percussion/rhythms/tresillo.md', 'tresillo', 'grid', '#meter=4/4&tempo=100&kick=x...|..x.|....|x...'],
  ['percussion/rhythms/hemiola.md', 'hemiola', 'grid', '#meter=3/4&tempo=120&kick=x...|..x.|....&hihat=x...|x...|x...'], ['percussion/rhythms/bell_12_8.md', 'bell_12_8', 'grid', '#meter=12/8&tempo=120&bell=x.x|.xx|.x.|x.x'],
  ['percussion/rhythms/clave.md', 'clave_son_3_2', 'grid', '#meter=4/4&tempo=100&claves=x..x|..x.|..x.|x...'], ['percussion/rhythms/clave.md', 'clave_son_3_2', 'circle', '#meter=4/4&tempo=100&claves=x..x|..x.|..x.|x...&view=circle'],
  ['percussion/rhythms/tha_dhi_gi_na_thom.md', 'tha_dhi_gi_na_thom', 'grid', '#meter=5/4&tempo=90&conga_high=X...|o...|o...|o...|....&conga_low=....|....|....|....|X...'],
];

test('1279.1 each of the seven lines opens with the rhythm of the pattern its block names: meter, steps, tempo, swing, instruments and every hit; and in the block\'s view', () => {
  for (const [note, name, view, line] of LINES) { const w = open(line); assert.deepEqual(w.__errors, [], note); assert.deepEqual(data(w), dataOf(name), note); assert.equal($(w, 'circleView').hidden, view !== 'circle', note); assert.equal($(w, 'gridView').hidden, view === 'circle', note); assert.equal(rhythmLine(dataOf(name)) + (view === 'circle' ? '&view=circle' : ''), line, note); close(w); }
});

test('1279.2 all eight pattern notes, and 300 made-up rhythms with swing in every meter, come back from their line as they went in', () => {
  const names = patternNotes().map((f) => f.replace(/^rhythm_pattern_/, '')); assert.equal(names.length, 8);
  const back = (line: string): any => { const r = g.rsAsk(g.seSplit(line)); assert.ok(r.ok, `${line}: ${r.message}`); return plain(r.data); }; for (const n of names) assert.deepEqual(back(rhythmLine(dataOf(n))), dataOf(n), n);
  let seed = 1279; const r = (m: number): number => { seed = (seed * 48271) % 2147483647; return seed % m; }, meters: [string, number, number][] = [['4/4', 16, 4], ['4/4', 8, 2], ['3/4', 12, 4], ['12/8', 12, 3], ['6/8', 6, 3], ['5/4', 20, 4]], values = [false, true, 112, 80];
  for (let i = 0; i < 300; i++) { const [sig, steps, group] = meters[r(6)]!, channels: any = {}; for (const ch of box.CHANNELS.filter(() => r(3) === 0).concat('kick')) channels[ch] = Array.from({ length: steps }, () => values[r(4)]); const d = { time_signature: sig, steps, group_size: group, swing_pct: r(101), tempo_bpm: 40 + r(201), channels }; assert.deepEqual(back(rhythmLine(d)), d); }
});

test('1279.3 the timing and the shapes are the box\'s own: every pure function of the page has the box\'s text, and Play starts one sound for each hit of the first tenth of a second', () => {
  for (const k of ['stepSeconds', 'swingOffsetSeconds', 'advanceScheduler', 'swingVisualPx', 'circleGeometry', 'circleSizeFor', 'rotatePattern', 'mirrorPattern', 'applyTransform', 'moveRing', 'parseRhythmLoad', 'buildRhythmData', 'normalizeCell', 'resolveGrid', 'polygonPoints', 'isChannelAudible']) assert.equal(String(g[k]).replace(/\s*\/\/.*$/gm, ''), String(box[k]).replace(/\s*\/\/.*$/gm, ''), k);
  const voices = (h: string): string => { const s = h.replace(/\s*\/\/ .*$/gm, ''); return s.slice(s.indexOf('function playKick('), s.indexOf('function scheduleStep(')); }; assert.equal(voices(PAGE), voices(BOX)); assert.ok(voices(PAGE).length > 3000);
  const w = open(LINES[2]![3]), log = fakeAudio(w); press($(w, 'bPlay')); assert.equal($(w, 'bPlay').textContent, 'Stop'); assert.deepEqual(log.map((x) => x.kind).sort(), ['noise', 'osc'], 'step 1 of the hemiola: hi-hat and kick'); press($(w, 'bPlay')); assert.equal($(w, 'bPlay').textContent, 'Play'); close(w);
});

test('1279.4 what the notes ask of the reader: move a hit, mute, add a hi-hat, turn the circle, change the meter; Reset is grey until something differs and puts the line\'s rhythm back', () => {
  const w = open(LINES[1]![3]), was = data(w), reset = (): any => $(w, 'bReset'); assert.equal(reset().disabled, true);
  press(cell(w, 'kick', 12)); press(cell(w, 'kick', 10)); assert.equal(rhythmLine(data(w)), '#meter=4/4&tempo=100&kick=x...|..x.|..x.|....'); assert.equal(reset().disabled, false); press(cell(w, 'kick', 10)); press(cell(w, 'kick', 12)); assert.equal(reset().disabled, true, 'undone by hand');
  press(w.document.querySelector('.mini-btn.mute')); assert.equal(reset().disabled, true, 'mute is not the rhythm'); pick(w, 'addInstrument', 'hihat'); assert.equal(w.document.querySelectorAll('.channel-row').length, 2); assert.equal(reset().disabled, false); press(reset()); assert.deepEqual(data(w), was); assert.equal(w.document.querySelectorAll('.channel-row').length, 1); assert.equal(reset().disabled, true);
  press($(w, 'bBpmUp')); assert.equal(data(w).tempo_bpm, 101); press($(w, 'bViewCircle')); press($(w, 'bRingRotRight')); assert.match(rhythmLine(data(w)), /kick=\.x\.\.\|\.\.\.x\|/); pick(w, 'timeSig', '12/8'); assert.equal(data(w).steps, 12); assert.equal(reset().disabled, false); press(reset()); assert.deepEqual(data(w), was); assert.equal($(w, 'timeSig').value, '4/4'); assert.deepEqual(w.__errors, []); close(w);
});

test('1279.5 `locked`: the same picture and Play, and nothing else: no press changes the rhythm, in both views', () => {
  for (const [, name, , line] of LINES.slice(2)) { const w = open(`${line}&locked`), html = (): string => $(w, 'grid').innerHTML + $(w, 'circle').innerHTML, before = html(); assert.equal(w.document.body.classList.contains('locked'), true); for (const n of [...w.document.querySelectorAll('.step, .cell, .row-pick, .cell .target')]) { n.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); } assert.deepEqual(data(w), dataOf(name)); assert.equal(html(), before); const log = fakeAudio(w); press($(w, 'bPlay')); assert.ok(log.length > 0); press($(w, 'bPlay')); assert.deepEqual(w.__errors, []); close(w); }
});

test('1279.6 a line it cannot read is said in one plain sentence, with nothing drawn; small freedoms are taken as meant', () => {
  const said = (h: string): string => { const w = open(h), t = $(w, 'wrap').textContent; assert.equal(w.document.querySelectorAll('svg, select, button').length, 0, h); assert.doesNotMatch(t, /undefined|NaN/); close(w); return t; };
  assert.match(said(''), /needs a rhythm in its line, like #meter=4\/4&tempo=100&kick=/); assert.match(said('#meter=7\/8&kick=x'), /4\/4, 3\/4, 12\/8, 6\/8 and 5\/4/); assert.match(said('#meter=4/4'), /at least one instrument/); assert.match(said('#meter=4/4&kick=x..x'), /kick has 4 steps; 4\/4 has 16 \(or 8\)/); assert.match(said('#meter=3/4&kick=x...x...x..q'), /"q"/); assert.match(said('#meter=4/4&tuba=x...............'), /no instrument "tuba"/); assert.match(said('#meter=4/4&tempo=fast&kick=x...............'), /tempo/); assert.match(said('#meter=4/4&swing=200&kick=x...............'), /swing/); assert.match(said('#meter=4/4&kick=x.......&snare=x...............'), /snare has 16 steps/);
  const a = plain(g.rsAsk(g.seSplit('#METER=4/4&kick=x.....x.....x...&view=grid')).data); assert.deepEqual({ ...a, tempo_bpm: 100 }, dataOf('tresillo')); assert.equal(a.tempo_bpm, 120); assert.deepEqual(plain(g.rsAsk(g.seSplit('#meter=4/4&hi-hat=x...x...&high_conga=x.......')).data.channels), { hihat: [true, false, false, false, true, false, false, false], conga_high: [true, false, false, false, false, false, false, false] });
});

test('1279.7 one source: the bundled page is the built one; no plugin word, no message to a host, no tooltip, nothing fetched', () => {
  assert.equal(read(RHYTHM_SHOW_FILE), PAGE); assert.doesNotMatch(PAGE.replace(/^<!-- generated by .*$/m, ''), /forge|obsidian|plugin|playground/i); assert.doesNotMatch(PAGE, /postMessage|hostWindow|localStorage|\btitle=|https?:\/\/(?!www\.w3\.org)|fetch\(|import\(/); assert.ok(Buffer.byteLength(PAGE) < Buffer.byteLength(BOX));
});

test('1287.4 the meter box is as wide as the word in it, and at least 72 px, in a narrow frame too (it was 72 px there and cut "3/4 (waltz)"); a browser that cannot do that keeps the 72 px. Pixels: scripts/dev/measure-four-fixes-1287.mjs', () => {
  const narrow = /@media \(max-width: 400px\) \{(.*)\}\n/.exec(PAGE)![1]!; assert.match(narrow, /#timeSig \{ width: 72px; padding: 4px 4px; \} @supports \(field-sizing: content\) \{ #timeSig \{ width: auto; min-width: 72px; field-sizing: content; \} #viewMsg:empty \{ margin-left: -8px; \} \}/);
});
