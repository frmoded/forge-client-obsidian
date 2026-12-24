// 2026-12-24-1258 (goal a, stage a2): THE BOARD TAKES A BAR AND GIVES ONE BACK, on circle_of_fifths/resources/html/circle_to_score.html. Written before the page had any of it (red first).
// "Use a bar" takes the json of a rhythm note (bars/bar_NNN.md) by the plugin's own rules (compared here on 200 generated bars), and from then on the lane, the sound, the drum line and Copy as note follow that bar; "Copy as bar" gives it back, byte for byte (100 generated bars).
// The two commands of the plugin are in src/bar-clipboard-1258.test.ts; real Chrome (widths, heights, the sound's peak) in scripts/dev/measure-shared-bar-1258.mjs; the 650 notes with a loaded bar in scripts/dev/prove-board-notes-1258.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { formatRhythmJson, validateRhythmData } from './rhythm-edit-core.ts';
import { badBars, FAULTS, goodBars, LOADED } from './test-support/bars-1258.ts';
import { boardNotes } from './test-support/board-notes-1250.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const HTML = buildCircleToScore(path.resolve(import.meta.dirname, '../assets/vaults/music-theory'));
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1], plain = (x: unknown): any => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const g: any = Object.fromEntries(Object.entries(pureOf(scriptOf(HTML)) as any).map(([k, v]) => [k, typeof v === 'function' ? (...a: unknown[]) => plain((v as any)(...a)) : plain(v)]));
const seat = (sector: number, beats = 4, ring = 'major') => ({ seat: { ring, sector }, beats }), row = (s: string): (boolean | number)[] => [...s].map((c) => (c === 'x' ? true : c === 'A' ? 120 : c === 'g' ? 30 : false));
const bar = (channels: Record<string, (boolean | number)[]>, more: object = {}) => ({ time_signature: '4/4', steps: 16, group_size: 4, swing_pct: 0, tempo_bpm: 100, channels, ...more });

// ---- the rules ------------------------------------------------------------------------------------------------------------------------------------
test('1258.1 the page takes and refuses the same bars as the plugin, and reads the same bar: 200 generated good and bad ones, every kind of fault among them', () => {
  const good = goodBars(100), bad = badBars(100); let took = 0, refused = 0;
  for (const b of good) { const mine = g.csReadBar(JSON.stringify(b)), its: any = validateRhythmData(plain(b)); assert.equal(its.ok, true); assert.equal(mine.ok, true, mine.message); assert.equal(JSON.stringify(mine.bar), JSON.stringify(its.value)); took++; }
  for (const { fault, bar: b } of bad) { const mine = g.csReadBar(JSON.stringify(b)), its = validateRhythmData(plain(b)); assert.equal(its.ok, false, fault); assert.equal(mine.ok, false, fault); assert.equal(mine.bar, undefined); refused++; }
  assert.deepEqual([took, refused], [100, 100]); assert.ok(FAULTS.length <= 100, 'every fault is among them');
  const noSwing = plain(good[0]); delete noSwing.swing_pct; assert.equal(g.csReadBar(JSON.stringify(noSwing)).bar.swing_pct, 0, 'a bar without swing is a bar with swing 0');
  for (const n of [64, 65]) { const b = { ...bar({ kick: Array(n).fill(true) }), steps: n, group_size: 1 }; assert.equal(g.csReadBar(JSON.stringify(b)).ok, n === 64); assert.equal(validateRhythmData(b).ok, n === 64); }
});

test('1258.2 a refusal is one plain sentence that says what is wrong; the fence of a note and the space around the text do not matter', () => {
  const said = (b: unknown): string => g.csReadBar(typeof b === 'string' ? b : JSON.stringify(b)).message, ok = bar({ kick: row('x...............') });
  for (const { fault, bar: b } of badBars(FAULTS.length)) { const s = said(b); assert.match(s, /^[A-Z][^\n]{8,130}\.$/, `${fault}: ${s}`); assert.doesNotMatch(s, /undefined|null|NaN|_|\{\}/, `${fault}: ${s}`); }
  assert.match(said(''), /Paste/); assert.match(said('kick kick'), /not a bar/); assert.match(said({ ...ok, steps: 65, group_size: 5 }), /65 steps.*64/); assert.match(said({ ...ok, notes: [] }), /"notes"/); assert.match(said({ ...ok, group_size: 5 }), /Groups of 5.*16/);
  assert.match(said({ ...ok, channels: { tom: row('x...............') } }), /"tom"/); assert.match(said({ ...ok, channels: { kick: row('x') } }), /kick.*16/); assert.match(said({ ...ok, channels: { kick: [...row('xxx'), 200, ...row('............')] } }), /Step 4 of the kick/);
  assert.ok(said({ ...ok, ['n'.repeat(500)]: 1 }).length < 140, 'a long name is cut');
  const text = g.csBarJson(ok); for (const t of [`\n  ${text}\n`, `\`\`\`json\n${text}\n\`\`\`\n`, `---\ntype: data\n---\n\nmade by hand\n\n\`\`\`json\r\n${text}\r\n\`\`\``]) assert.deepEqual(g.csReadBar(t).bar, ok);
});

test('1258.3 the round trip: 100 generated bars, with swing, levels and all seven instruments in any order, come back byte for byte as the plugin writes them', () => {
  const bars = goodBars(100, 4242); for (const b of bars) { const text = formatRhythmJson(b), read = g.csReadBar(text); assert.equal(read.ok, true, read.message); assert.equal(g.csBarJson(read.bar), text); }
  assert.ok(bars.filter((b) => b.swing_pct > 0).length > 30 && bars.filter((b) => JSON.stringify(b).match(/[[ ,]1[0-2]\d[,\]]/)).length > 20 && bars.some((b) => 'conga_low' in b.channels), 'there is something in them');
});

// ---- one beat of the board, and bars that are not 4/4 in sixteenths -----------------------------------------------------------------------------------
test('1258.4 a beat of the board is a beat of the bar whatever its steps; a chord takes the bar\'s first beats, and on a longer chord the bar starts again', () => {
  const at = (beats: number, b: unknown): number[] => g.csBarHits(beats, b).map((h: any) => h.at), k = (s: string, sig: string, group: number): any => bar({ kick: row(s) }, { time_signature: sig, steps: s.length, group_size: group });
  assert.deepEqual(at(4, k('x...x...x...x...', '4/4', 4)), [0, 1, 2, 3]); assert.deepEqual(at(1, k('xx..x...x...x...', '4/4', 4)), [0, 0.25]); assert.deepEqual(at(2, k('x...x...x...x...', '4/4', 4)), [0, 1]);
  assert.deepEqual(at(4, k('x.x.x.x.', '4/4', 2)), [0, 1, 2, 3]); assert.deepEqual(at(4, k('x.x.x.x.', '4/4', 4)), [0, 1, 2, 3], 'eighths in groups of a half bar: still a beat is two steps');
  assert.deepEqual(at(4, k('x.......x...', '3/4', 4)), [0, 2, 3], 'three beats, then it starts again'); assert.deepEqual(at(2, k('x.......x...', '3/4', 4)), [0]);
  assert.deepEqual(at(2, k('x.xx.x', '6/8', 3)), [0, 0.666666667, 1, 1.666666667], 'a beat of 6/8 is three eighths'); assert.deepEqual(at(4, k('x..x..', '6/8', 3)), [0, 1, 2, 3]);
  assert.deepEqual(at(4, k('x...............x...', '5/4', 4)), [0], 'the fifth beat is never reached'); assert.deepEqual(at(4, k('x.x.x.', 'waltz', 2)), [0, 1, 2, 3], 'a time signature nobody can read: a group is a beat');
  assert.deepEqual([4, 2, 1].map((n) => g.csBarHits(n, g.CS_DRUM_BAR)), [4, 2, 1].map((n) => g.csBarHits(n)), 'no bar given: the backbeat');
  assert.deepEqual(g.csBarBeat(k('x.xx.x', '6/8', 3)), { quarters: 1.5, beats: 2 }); assert.deepEqual(g.csBarBeat(g.CS_DRUM_BAR), { quarters: 1, beats: 4 });
});

test('1258.5 swing and levels: every second step is late as in the Beat Box (half a step at 100), a number is a level and 100 or more an accent; plain hits carry neither', () => {
  const b = bar({ kick: row('A...............'), hihat: row('xxg.............') }, { swing_pct: 60 }), hits = g.csBarHits(1, b);
  assert.deepEqual(hits, [{ at: 0, voice: 'kick', vel: 120, accent: true }, { at: 0, voice: 'hihat' }, { at: 0.25, voice: 'hihat', late: 0.075 }, { at: 0.5, voice: 'hihat', vel: 30 }]);
  assert.equal(g.csBarHits(1, bar({ kick: [99, ...row('...............')] }))[0].accent, undefined); assert.equal(g.csBarHits(1, bar({ kick: [100, ...row('...............')] }))[0].accent, true); assert.deepEqual(g.csBarHits(1, bar({ kick: [0, ...row('...............')] })), [], '0 is a rest');
  const triple = bar({ kick: row('.x....') }, { time_signature: '6/8', steps: 6, group_size: 3, swing_pct: 100 }); assert.equal(g.csBarHits(2, triple)[0].late, 0.166666667, 'half of a third of a beat');
  assert.equal(g.csDrumGain(undefined), 1); assert.equal(g.csDrumGain(90), 1, 'a plain hit is 90, as in the engine'); assert.ok(g.csDrumGain(127) > 1.2 && g.csDrumGain(127) < 1.45 && g.csDrumGain(30) < 0.5 && g.csDrumGain(1) > 0);
  const plan = g.csDrumPlan([seat(0, 1), seat(1, 1)], b); assert.deepEqual(plan.filter((h: any) => h.late).map((h: any) => [h.at, h.late]), [[0.25, 0.075], [1.25, 0.075]]); assert.equal(plan.filter((h: any) => h.vel === 120).length, 2);
});

test('1258.6 the words and the lane follow the bar: other hats, no hats, no drums at all', () => {
  const w = (n: number, c: any, more?: object): string => g.csDrumWords(n, bar(c, more)); assert.equal(w(4, { hihat: row('xxxxxxxxxxxxxxxx') }), 'hat on every quarter of a beat'); assert.equal(w(4, { hihat: row('x...x...x...x...') }), 'hat on every beat');
  assert.equal(w(4, { kick: row('x.......x.......'), hihat: row('....x...........') }), 'kick on beats 1 and 3, hat on beat 2'); assert.equal(w(4, { bell: row('x...x...x...x...') }), 'none'); assert.equal(w(1, { kick: row('....x...........') }), 'none');
  assert.deepEqual(g.csDrumColumns(2, bar({ kick: row('xx..x...........') })), [{ kick: 2, snare: 0, hihat: 0 }, { kick: 1, snare: 0, hihat: 0 }]);
  const say = (b: any): string => g.csBarSay(b); assert.equal(say(bar({ kick: row('x...............') })), 'The drums play your bar.'); assert.match(say(bar({ kick: row('x...........') }, { time_signature: '3/4', steps: 12 })), /3 beats.*first beats.*starts again/);
  assert.match(say(bar({ kick: row('x...............'), bell: row('x...............'), claves: row('x...............') })), /bell and claves.*not/i); assert.doesNotMatch(say(bar({ bell: row('................'), kick: row('x...............') })), /bell/, 'a silent bell is not missed');
});

// ---- the copied note ---------------------------------------------------------------------------------------------------------------------------------
test('1258.7 Copy as note writes the loaded bar: its hits on the beat, no hit longer than the way to the next one or to the bar line, its levels; the backbeat\'s note is what it was', () => {
  const note = (b?: any, bars = [seat(0), seat(1)]): string => g.csNoteText(g.csBoardData(bars, g.csKey('0'), 100, true, b)), line = (t: string, v: string): string => t.split('\n').find((l) => l.startsWith(`Let ${v} `)) ?? '';
  assert.equal(note(), note(g.CS_DRUM_BAR)); assert.doesNotMatch(note(), /velocity/); assert.match(line(note(), 'hats'), /duration=0\.5, bars=2, tempo_bpm=100\.$/);
  const t = note(bar({ kick: row('A...........x..x'), hihat: row('................') }, { swing_pct: 100 })); assert.match(line(t, 'kicks'), /offsets=\[\[0, 3, 3\.75\], \[0, 3, 3\.75\]\], duration=0\.25, bars=2, tempo_bpm=100, velocity=\[120, 90, 90, 120, 90, 90\]\.$/); assert.equal(line(t, 'hats'), '');
  assert.match(line(note(bar({ snare: row('.x....') }, { time_signature: '6/8', steps: 6, group_size: 3 })), 'snares'), /offsets=\[\[0\.333333333, 2\.333333333\]/);
});

// ---- the page ----------------------------------------------------------------------------------------------------------------------------------------
const MOUNT = '  mount($("app"), { ask: true });';
type Page = { win: any; doc: any; errors: string[]; stub: ReturnType<typeof audioStub>; copied: string[] };
function open(cfg: unknown = { ask: true, bars: [seat(0), seat(11), seat(1, 2)] }): Page {
  const errors: string[] = [], copied: string[] = [], stub = audioStub(), win: any = new Window({ url: 'http://localhost/' }), m = /<script>([\s\S]*?)<\/script>/.exec(HTML)!;
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.AudioContext = stub.Ctx; win.__schedule = () => 1; win.__unschedule = () => {}; assert.equal(m[1].split(MOUNT).length, 2);
  win.__cfg = cfg; win.document.write(HTML.replace(m[0], '')); win.document.execCommand = (c: string) => { assert.equal(c, 'copy'); const a: any = win.document.activeElement; copied.push(a.value.slice(a.selectionStart, a.selectionEnd)); return true; };
  win.eval(m[1].replace(MOUNT, '  window.__b = mount($("app"), window.__cfg);')); return { win, doc: win.document, errors, stub, copied };
}
const $ = (p: Page, s: string): any => p.doc.querySelector(s), $$ = (p: Page, s: string): any[] => [...p.doc.querySelectorAll(s)], click = (p: Page, s: string): void => { $(p, s).dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
const use = (p: Page, b: unknown): void => { if ($(p, '#cs-barbox').hidden) click(p, '#cs-bar'); $(p, '#cs-bar-in').value = typeof b === 'string' ? b : JSON.stringify(b); click(p, '#cs-bar-use'); };
const picture = (p: Page): string => $(p, '#cs-strip').innerHTML, slide = (p: Page, n: number): void => { const t = $(p, '#cs-tempo'); t.value = String(n); t.dispatchEvent(new p.win.Event('input', { bubbles: true })); };

test('1258.8 the page: "Use a bar" opens a box; a bar put in it is on the board at once: the lane, the drum line, the words, the tempo; Reset brings the backbeat back; Copy as bar gives the bar back', () => {
  const p = open(), before = picture(p), mine = { ...goodBars(1, 5, { grid: ['4/4', 16, 4], channels: ['bell', 'snare', 'kick'] })[0], tempo_bpm: 87 };
  assert.equal($(p, '#cs-barbox').hidden, true); assert.equal($(p, '#cs-bar').textContent, 'Use a bar'); assert.equal($(p, '#cs-barcopy').textContent, 'Copy as bar'); assert.equal($(p, '#cs-bar-reset').disabled, true);
  use(p, formatRhythmJson(mine)); assert.equal($(p, '#cs-barbox').hidden, false); assert.match($(p, '#cs-bar-say').textContent, /^The drums play your bar\./); assert.match($(p, '#readout').textContent, /your drum bar/); assert.notEqual(picture(p), before); assert.equal($(p, '#cs-tempo').value, '87');
  const m = $$(p, '.dsc')[0]; assert.equal(m.querySelectorAll('.hit').length, g.csBarHits(4, mine).length); assert.equal(m.querySelectorAll('.accent').length, g.csBarHits(4, mine).filter((h: any) => h.accent).length); assert.equal(m.querySelectorAll('.hit.hihat').length, 0); assert.ok($$(p, '.cell')[0].querySelectorAll('.d.h.on').length === 0);
  click(p, '#cs-barcopy'); assert.equal(p.copied.at(-1), formatRhythmJson(mine)); assert.equal($(p, '#cs-note').value, formatRhythmJson(mine)); assert.equal($(p, '#cs-notebox').hidden, false); assert.equal($(p, '#cs-barbox').hidden, true, 'one box at a time');
  click(p, '#cs-copy'); assert.match(p.copied.at(-1)!, /# Recipe/); assert.doesNotMatch(p.copied.at(-1)!, /\bhats\b/);
  click(p, '#cs-bar'); assert.equal($(p, '#cs-notebox').hidden, true); click(p, '#cs-bar-reset'); assert.equal(picture(p), before); assert.equal($(p, '#cs-bar-reset').disabled, true); assert.doesNotMatch($(p, '#readout').textContent, /your drum bar/); assert.deepEqual(p.errors, []);
});

test('1258.9 a bar that cannot be used changes nothing and says why; the bar in use stays', () => {
  const p = open(), good = bar({ kick: row('x..x..x...x.....') }); use(p, good); const was = picture(p); use(p, { ...good, steps: 65 }); assert.equal(picture(p), was); assert.match($(p, '#cs-bar-say').textContent, /65 steps/); assert.equal($(p, '#cs-bar-say').className, 'no');
  use(p, 'not a bar'); assert.equal(picture(p), was); click(p, '#cs-barcopy'); assert.deepEqual(JSON.parse(p.copied.at(-1)!), good);
});

test('1258.10 the tempo: the bar keeps its own until you move the slider, then it is the slider\'s; a tempo the slider does not have is the nearest one; a beat of 6/8 is three eighths', () => {
  const p = open(), t = (): number => { click(p, '#cs-barcopy'); return JSON.parse(p.copied.at(-1)!).tempo_bpm; }; assert.equal(t(), 100); slide(p, 120); assert.equal(t(), 120, 'the backbeat has the board\'s tempo');
  use(p, bar({ kick: row('x...............') }, { tempo_bpm: 230 })); assert.equal($(p, '#cs-tempo').value, '180'); assert.equal(t(), 230, 'its own'); slide(p, 90); assert.equal(t(), 90);
  use(p, bar({ kick: row('x..x..') }, { time_signature: '6/8', steps: 6, group_size: 3, tempo_bpm: 120 })); assert.equal($(p, '#cs-tempo').value, '80', '120 quarters are 80 beats of three eighths'); assert.equal(t(), 120); slide(p, 100); assert.equal(t(), 150);
});

test('1258.11 Play sounds the bar: a hit at its own time (late when it swings) and at its own level; the drums come on when a bar is used, and Play stops', () => {
  const p = open({ bars: [seat(0, 1)] }); click(p, '#cs-drums'); assert.equal($(p, '#cs-drums').getAttribute('aria-pressed'), 'false'); use(p, bar({ kick: row('xx..............') }, { swing_pct: 100, tempo_bpm: 60 })); assert.equal($(p, '#cs-drums').getAttribute('aria-pressed'), 'true');
  click(p, '#cs-play'); const kicks = p.stub.all.flatMap((hz, i) => (hz === g.CS_KICK_HZ ? [+(p.stub.allTimes[i] - 0.05).toFixed(4)] : [])); assert.deepEqual(kicks, [0, 0.375]);
  use(p, bar({ kick: row('x...............') })); assert.equal($(p, '#cs-stop').disabled, true); assert.deepEqual(p.errors, []);
  const peaks: number[] = [], ctx: any = { sampleRate: 8000, createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime(v: number) { peaks.push(v); }, exponentialRampToValueAtTime() {} }, connect() {} }), createOscillator: () => ({ frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }) };
  const voice = (pureOf(scriptOf(HTML)) as any).csDrumVoice; voice(ctx, {}, 'kick', 0); voice(ctx, {}, 'kick', 0, 45); assert.deepEqual(peaks, [g.csDrumPeak('kick'), g.csDrumPeak('kick') / 2]);
});

test('1258.12 the drum line of any bar: every hit left of its bar line and in its own beat, on the straight beat when it swings; sixteenths have a second beam; the backbeat\'s line is drawn as before', () => {
  const p = open({ bars: [seat(0, 4), seat(1, 1), seat(2, 2)] }); use(p, bar({ kick: row('x..x..x...x....x'), hihat: row('xxxxx.x.x..xA...') }, { swing_pct: 100 }));
  $$(p, '.dsc').forEach((m, i) => { const beats = [4, 1, 2][i], xs = [...m.querySelectorAll('.hit')].map((h: any) => parseFloat(h.getAttribute('x')) / 100 * beats), want = g.csBarHits(beats, bar({ kick: row('x..x..x...x....x'), hihat: row('xxxxx.x.x..xA...') })).map((h: any) => h.at); xs.forEach((x, j) => { assert.ok(x < beats - 0.05, `bar ${i + 1}`); assert.equal(Math.floor(x), Math.floor(want[j])); assert.ok(Math.abs(x - want[j] - 0.125) < 1e-6); }); assert.equal(xs.length, want.length); });
  assert.equal($$(p, '.dsc')[1].querySelectorAll('.beam.two').length, 3, 'four sixteenths: three gaps under a second beam'); assert.equal($$(p, '.dsc')[1].querySelectorAll('.accent').length, 0);
  assert.equal(open({ bars: [seat(0)] }).doc.querySelectorAll('.beam.two, .accent').length, 0);
});

test('1258.13 the page stays a page of its own: no clipboard interface of the browser, the new controls have names, the text of the box is not stored', () => {
  assert.equal(HTML.includes('navigator.clipboard'), false); assert.equal(/localStorage|sessionStorage/.test(scriptOf(HTML)), false); const p = open(), l = $(p, `label[for="cs-bar-in"]`); assert.ok(l && l.textContent.length > 10);
  assert.equal($(p, '#cs-bar').getAttribute('aria-expanded'), 'false'); click(p, '#cs-bar'); assert.equal($(p, '#cs-bar').getAttribute('aria-expanded'), 'true'); click(p, '#cs-bar'); assert.equal($(p, '#cs-barbox').hidden, true);
  assert.match(HTML, /#cs-barbox:not\(\[hidden\]\) ~ \.hint \{ display: none; \}/); assert.equal($(p, '#cs-barbox').parentNode, $(p, '.hint').parentNode, 'the help is a later sibling of the box, so the rule reaches it');
  click(p, '#cs-ask'); assert.equal($(p, '#cs-copy').disabled, true); assert.equal($(p, '#cs-barcopy').disabled, false, 'the drum bar is no answer to the ask');
});

test('1258.14 a sample of the notes with a loaded bar on the real parser and engine: the Score, the exported MIDI and the levels are the board\'s; a hit less and none is (all 650: scripts/dev/prove-board-notes-1258.mjs)', (t) => {
  const repo = path.resolve(import.meta.dirname, '..'), py = [path.resolve(repo, '../forge/.venv/bin/python'), 'python3'].find((x) => spawnSync(x, ['-c', 'import music21, numpy, yaml']).status === 0); if (!py) { t.skip('no python with music21'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loaded-bar-')), file = path.join(dir, 'notes.json'), notes = boardNotes(pureOf(scriptOf(HTML)), LOADED).filter((_, i) => i % 65 < 2);
  const run = (l: unknown[]): any => { fs.writeFileSync(file, JSON.stringify(l)); const r = spawnSync(py, [path.join(import.meta.dirname, 'test-support/board-note-engine.py'), path.join(repo, 'assets/engine'), file, 'midi'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
  try { const a = run(notes); assert.deepEqual([a.notes, a.equal, a.midi_equal, a.levels_equal], [20, 20, 20, a.with_levels], JSON.stringify(a.different)); assert.ok(a.with_levels >= 5); assert.deepEqual(a.drum_keys, [35, 38, 42]); const c = run(notes.map((n) => ({ ...n, plan: n.plan.slice(1) }))); assert.deepEqual([c.equal, c.midi_equal], [0, 0]); } finally { fs.rmSync(dir, { recursive: true }); }
});

test('1258.15 with 1258 taken back the page is the one music-theory 0.11.244 shipped; the note gives it the height its tallest state needs', () => {
  const was = undoThrough(HTML, '1258'); assert.deepEqual([Buffer.byteLength(was), crypto.createHash('sha256').update(was).digest('hex').slice(0, 16)], [130599, '285614d662042d25']);
  assert.match(fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory/chord_progressions/drawing a progression on the wheel.md'), 'utf8'), /circle_to_score\.html\n1904\n/);
});
