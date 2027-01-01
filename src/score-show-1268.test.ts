// 2026-12-24-1268 (goal c, stage c1; design: forge-moda-bootstrap projects/c-one-score-locked-mode-design-2026-12-24.md): THE LOCKED SCORE, scales/resources/html/score_show.html. A scale or a chord as a picture, told by the settings after the `#` of the embed line
// (src/embed-hash-1268.test.ts: how they get there). Asked here: the settings and their refusals; the picture is the very staff the Scales player and the triad page draw; nothing can be pressed; the staff is still spoken; Play only when it is asked for. Pixels: scripts/dev/measure-score-show-1268.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { scoreViewTemplate } from '../scripts/dev/gadget-template-core.mjs';
import { buildScoreShow, SCORE_SHOW_FILE } from '../scripts/dev/make-score-show.mjs';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { nameOf, openPage } from './test-support/staff-names-1251.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (p: string): string => fs.readFileSync(pagePath(path.join(VAULT, p)), 'utf8');
/** The 19 pages with the score block as music-theory 0.11.247 shipped them. */
const BEFORE: Record<string, string> = {
  'chord_progressions/resources/html/chords_of_a_key.html': 'fbc01c6412034cb7',
  'circle_of_fifths/resources/html/circle_exercise_key_to_signature.html': '58127703c5f15548',
  'circle_of_fifths/resources/html/circle_exercise_signature_counts.html': 'd3532617b652fc79',
  'circle_of_fifths/resources/html/circle_exercise_signature_to_key.html': 'b51a5078faf7e0f3',
  'circle_of_fifths/resources/html/circle_of_fifths.html': '4cd3e978d3ce7788',
  'circle_of_fifths/resources/html/circle_of_fifths_with_diminished.html': '6cb83f8cb4b8467f',
  'circle_of_fifths/resources/html/circle_to_score.html': 'fa03c7d56a8eb740',
  'scales/resources/html/scale_build_major.html': '27ee6449ad19f806',
  'scales/resources/html/scale_build_modes_and_minor.html': '282b8cf4704f5744',
  'scales/resources/html/scale_build_natural_minor.html': 'abdd27e84cd31cc3',
  'scales/resources/html/scale_build_other_scales.html': 'a8cf99bdfc9ad80b',
  'scales/resources/html/scale_ear_build_the_scale.html': '32bc13969c78d195',
  'scales/resources/html/scale_player.html': '7420358c3c51c0e3',
  'scales/resources/html/scale_write_the_scale.html': 'cf4df5e142e7c275',
  'triads/resources/html/triad_build_a_triad.html': '5acdc3d7e4f85703',
  'triads/resources/html/triad_build_the_triads_of_a_key.html': 'e065bf3b3e3f033a',
  'triads/resources/html/triad_from_a_scale.html': '09e67e0ed6e89c7e',
  'triads/resources/html/triad_from_a_scale_by_degree.html': 'd46fdc6ed9871fd6',
  'triads/resources/html/triad_kinds.html': 'f263ccf517a03649',
};
const PAGE = buildScoreShow(VAULT), script = /<script>([\s\S]*?)<\/script>/.exec(PAGE)![1]!, g: any = pureOf(script);
/** The page with this hash, in ONE window for all of them (a window each took the test out of memory); every listener it adds is written down. */
const W: any = new Window({ url: 'http://localhost/score_show.html' }), BODY = /<body>([\s\S]*?)<script>/.exec(PAGE)![1]!, heard: string[] = [];
const TARGET: any = (() => { let o: any = W.document.createElement('button'); while (!Object.prototype.hasOwnProperty.call(o, 'addEventListener')) o = Object.getPrototypeOf(o); return o; })(), add = TARGET.addEventListener;          // the one all elements use (not W.EventTarget's): 1268.15 hears Play with it, so 1268.14's silence means something
TARGET.addEventListener = function (t: string, ...a: any[]) { heard.push(`${this.id || this.tagName || 'window'}:${t}`); return add.call(this, t, ...a); };
function show(hash: string, audio?: any): { win: any; d: any; listeners: string[]; timers: [() => void, number][] } {
  const timers: [() => void, number][] = []; W.document.body.innerHTML = BODY; W.location.hash = hash; W.AudioContext = audio; W.__schedule = (f: () => void, ms: number) => { timers.push([f, ms]); return timers.length; };
  heard.length = 0; W.eval(script); return { win: W, d: W.document, listeners: [...heard], timers };
}
const staffOf = (d: any): string => { const s = d.getElementById('staff'); return `${s.getAttribute('viewBox')} ${s.innerHTML}`; };
const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const pick = (win: any, id: string, value: string): void => { const s = win.document.getElementById(id); s.value = value; assert.equal(s.value, value); s.dispatchEvent(new win.Event('change', { bubbles: true })); };

test('1268.10 the settings: names and texts, a name alone is yes, percent signs are read, the order does not matter', () => {
  const plain = (h: string): any => JSON.parse(JSON.stringify(g.seSplit(h)));
  assert.deepEqual(plain('#locked&key=F#&scale=major&play'), { locked: true, key: 'F#', scale: 'major', play: true }); assert.deepEqual(plain('#play&chord=C%E2%99%AFm&locked'), { play: true, chord: 'C♯m', locked: true }); assert.deepEqual(plain(''), {}); assert.deepEqual(plain('#key=%'), { key: '%' }); assert.deepEqual(plain('#Locked&KEY=C'), { locked: true, key: 'C' });
});

test('1268.11 the same staff as the Scales player: all 17 scales on all 12 tonics, the drawing equal letter for letter and spoken alike', () => {
  const edit = openPage(read('scales/resources/html/scale_player.html')), ids: string[] = g.SC_SCALES.map((s: any) => s.id), ACC: Record<string, string> = { '-1': 'b', '0': '', '1': '#' }; assert.equal(ids.length, 17); let n = 0;
  for (const id of ids) { pick(edit, 'scale', id); for (let pc = 0; pc < 12; pc++) {
    pick(edit, 'tonic', String(pc)); const t = g.scTonicSpelling(pc, id), key = 'CDEFGAB'[t.l] + ACC[t.a], { d } = show(`#locked&key=${key}&scale=${id}`);
    assert.equal(staffOf(d), staffOf(edit.document), `${key} ${id}`); assert.equal(nameOf(d.getElementById('staff')), nameOf(edit.document.getElementById('staff'))); assert.ok(nameOf(d.getElementById('staff')).startsWith('Treble staff: ')); n++;
  } }
  assert.equal(n, 204); edit.happyDOM?.abort?.();
});

test('1268.12 the 13 keys, major and minor (F sharp and G flat are two keys): the heads, ledger lines and signs of the triad page, which offers both names', () => {
  const edit = openPage(read('triads/resources/html/triad_from_a_scale.html')), d = edit.document, tonics = (): any[] => [...d.getElementById('tonic').options]; let n = 0;
  const marks = (root: any, heads: any[]): string => { const last = heads.length; return JSON.stringify([heads.map((h) => h.getAttribute('cy')), [...root.querySelectorAll('.ledger')].filter((l: any) => l.parentNode.id === 'staff').map((l: any) => l.getAttribute('y1')), [...root.querySelectorAll('.acc')].filter((a: any) => a.parentNode.id === 'staff').map((a: any) => a.textContent + a.getAttribute('y')), last]); };
  const top = (doc: any): any[] => [...doc.querySelectorAll('#staff .head')].filter((h: any) => h.parentNode.id === 'staff');
  for (const [scale, theirs] of [['major', 'major'], ['minor', 'minor']] as const) { pick(edit, 'scale', theirs); for (const o of tonics()) {
    const key = o.textContent.trim().replace('♯', '#').replace('♭', 'b'); pick(edit, 'tonic', o.value); const s = show(`#locked&key=${key}&scale=${scale}`); const a = top(s.d), b = top(d); assert.equal(a.length, 8, key); assert.equal(marks(s.d.getElementById('staff'), a), marks(d.getElementById('staff'), b), `${key} ${scale}`); n++;
  } }
  const majors = (pick(edit, 'scale', 'major'), tonics().map((o) => o.textContent.trim().replace('♯', '#').replace('♭', 'b'))); assert.deepEqual([...majors].sort(), [...KEYS].sort()); assert.ok(n >= 25, String(n)); edit.happyDOM?.abort?.();
});

test('1268.13 a chord: the four kinds on the twelve roots are the drawing of the page of the four kinds (its data for taps aside), and the three ways to say one are one', () => {
  const edit = openPage(read('triads/resources/html/triad_kinds.html')), d = edit.document, bare = (s: string): string => s.replace(/ data-(midi|degree)="[^"]*"/g, '').replace(/ sounding"/g, '"'); let n = 0;          // that page sounds the chord you press: its heads are lit then
  for (const o of [...d.getElementById('tonic').options] as any[]) { pick(edit, 'tonic', o.value); for (const [i, kind] of ['', 'm', 'dim', 'aug'].entries()) {
    const b = d.querySelectorAll('#kinds button')[i]; b.dispatchEvent(new edit.MouseEvent('click', { bubbles: true })); const s = show(`#locked&chord=${o.textContent.trim().replace('♯', '#').replace('♭', 'b')}${kind}`);
    assert.equal(bare(staffOf(s.d)), bare(staffOf(d)), `${o.textContent}${kind}`); assert.equal(nameOf(s.d.getElementById('staff')), nameOf(d.getElementById('staff'))); n++;
  } }
  assert.equal(n, 48); const same = (h: string): string => staffOf(show(h).d);
  assert.equal(same('#locked&key=G&scale=major&chord=V'), same('#locked&chord=D')); assert.equal(same('#locked&key=G&scale=major&chord=vii°'), same('#locked&chord=F#dim')); assert.equal(same('#locked&key=A&scale=harmonic_minor&chord=III'), same('#locked&chord=Caug')); assert.equal(same('#locked&chord=C+'), same('#locked&chord=Caug')); assert.equal(same('#locked&chord=B°'), same('#locked&chord=Bdim')); assert.equal(same('#locked&chord=F♯m'), same('#locked&chord=F#m')); assert.equal(same('#locked&chord=B♭'), same('#locked&chord=Bb')); edit.happyDOM?.abort?.();
});

test('1268.14 nothing can be pressed: no key strip, no control, nothing in the tab order, not one listener; the staff takes no pointer', () => {
  for (const h of ['#locked&key=C&scale=major', '#locked&chord=Am', '#locked&key=C&scale=major&chord=ii']) {
    const { d, listeners } = show(h); assert.equal(d.querySelectorAll('button, select, input, textarea, a, summary, [tabindex], [role="button"], [contenteditable], #strip, .key').length, 0, h); assert.deepEqual(listeners, [], h); assert.equal(d.querySelectorAll('svg:not(#rings)').length, 1); assert.equal(d.querySelectorAll('.sig').length, 0, 'no key signature'); assert.equal(d.querySelectorAll('[aria-label], [title]').length, 0, 'named by a hidden text (1251)');
  }
  assert.match(PAGE, /svg \{[^}]*pointer-events: none/);
});

test('1268.21 LOCKED is what takes the keys away: with a strip in the page a locked block draws none, an unlocked one draws the 25', () => {
  const keys = (text: string): number => { show('#locked&chord=C'); W.document.body.innerHTML = `<svg id="strip"></svg>${BODY}`; W.eval(text); return W.document.querySelectorAll('.key').length; };
  assert.equal(keys(script), 0); assert.equal(keys(script.replace('var LOCKED = true,', 'var LOCKED = false,')), 25);
});

test('1268.15 Play is there only with `&play`, and is then the one thing to press: a scale note by note, a chord at once, the sounding heads lit and then not', () => {
  assert.equal(show('#locked&key=C&scale=major').d.getElementById('play') === null, true);
  const a = audioStub(), s = show('#locked&key=C&scale=major&play', a.Ctx); assert.deepEqual(s.listeners, ['play:click']); const still = staffOf(s.d), press = (x: any): void => { x.d.getElementById('play').dispatchEvent(new x.win.MouseEvent('click', { bubbles: true })); };
  press(s); assert.equal(a.osc.length, 8); assert.ok(a.times[7]! - a.times[0]! > 3); assert.equal(s.timers.length, 9); s.timers[2]![0](); assert.deepEqual([...s.d.querySelectorAll('.head')].map((h: any) => +h.classList.contains('sounding')), [0, 0, 1, 0, 0, 0, 0, 0]); s.timers[8]![0](); assert.equal(staffOf(s.d), still);
  const b = audioStub(), c = show('#locked&chord=Am&play', b.Ctx), chord = staffOf(c.d); press(c); assert.equal(b.osc.length, 3); assert.equal(new Set(b.times).size, 1); assert.deepEqual(b.osc.map((f) => Math.round(f)), [440, 523, 659]); assert.equal(c.timers.length, 2); c.timers[0]![0](); assert.equal(c.d.querySelectorAll('.head.sounding').length, 3); c.timers[1]![0](); assert.equal(staffOf(c.d), chord);
});

test('1268.16 a line it cannot draw is said in one plain sentence, and no empty staff is left', () => {
  const said = (h: string): string => { const { d } = show(h); assert.equal(d.getElementById('staff') === null, true, h); return d.getElementById('wrap').textContent; };
  assert.match(said(''), /needs #locked/); assert.match(said('#key=C&scale=major'), /needs #locked/); assert.match(said('#locked'), /name a key and a scale/); assert.match(said('#locked&key=C'), /name a key and a scale/); assert.match(said('#locked&scale=major'), /name a key and a scale/);
  assert.match(said('#locked&key=H&scale=major'), /no key "H"/); assert.match(said('#locked&key=C&scale=foo'), /no scale "foo"\. The scales are: major, /); assert.match(said('#locked&chord=C7'), /no chord "C7"/); assert.match(said('#locked&chord=V'), /name its key and scale/); assert.match(said('#locked&key=C&scale=blues&chord=I'), /seven notes/);
  assert.match(said('#locked&chord=B%23aug'), /past the double one/); const x = show('#locked&key=<b>&scale=major'); assert.equal(x.d.querySelectorAll('b').length, 0, 'text, never markup');
});

test('1268.17 the scale names: as in the Scales player, with spaces or hyphens too, `minor` is the natural minor', () => {
  const same = (a: string, b: string): void => assert.equal(staffOf(show(`#locked&key=A&scale=${a}`).d), staffOf(show(`#locked&key=A&scale=${b}`).d)); same('minor', 'natural_minor'); same('Harmonic%20minor', 'harmonic_minor'); same('whole-tone', 'whole_tone');
  assert.equal(staffOf(show('#locked&key=bb&scale=major').d), staffOf(show('#locked&key=Bb&scale=major').d), 'a small letter is the key too');
});

test('1268.18 one source: the bundled page is the built one and carries the block of the other 19 pages, letter for letter; only this page locks it', () => {
  assert.equal(read(SCORE_SHOW_FILE), PAGE); assert.ok(PAGE.includes(scoreViewTemplate())); const html = [...fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html')), ...RETIRED];          // 2026-12-29-1320 (deliberate): the replaced pages are retired; their kept copies are held to the same standard
  assert.equal(html.filter((f) => read(f).includes(scoreViewTemplate())).length, 27);   // 2026-12-31-1357 (deliberate): and the one page that builds a scale; 2026-12-28-1311 (deliberate): and the merged triad page (triad-page-1311.test.ts); 2026-12-28-1310 (deliberate): and the two merged scale-building pages; 2026-12-25-1300 (deliberate): and the score editor; 2026-12-24-1278 (deliberate): and the chord explorer; 2026-12-24-1276 (deliberate): 20 until the Tune Shifter took the block
  assert.deepEqual(html.filter((f) => /^  var LOCKED = true/m.test(read(f))), [SCORE_SHOW_FILE]);
});

test('1268.19 every key by any of its names (21) in every scale (17) can be drawn, each note at its pitch; a seven-note scale uses seven letters', () => {
  let n = 0; for (const l of 'CDEFGAB') for (const a of ['', '#', 'b']) for (const sc of g.SC_SCALES) {
    const r = g.seWhat(g.seSplit(`#locked&key=${l}${a}&scale=${sc.id}`)); assert.equal(r.error, undefined, `${l}${a} ${sc.id}`); const root = r.midis[0]; assert.deepEqual([...r.midis].map((m: number) => m - root), [0, ...sc.steps.map((_: number, i: number) => sc.steps.slice(0, i + 1).reduce((x: number, y: number) => x + y, 0))]);
    [...r.notes].forEach((t: any, i: number) => assert.equal((((t.a + [0, 2, 4, 5, 7, 9, 11][t.l]!) % 12) + 12) % 12, r.midis[i] % 12)); if (sc.steps.length === 7) assert.equal(new Set([...r.notes].map((t: any) => t.l)).size, 7); n++;
  } assert.equal(n, 357); assert.equal(g.seWhat(g.seSplit('#locked&key=Gb&scale=whole_tone')).notes[0].l, 4, 'a symmetric scale starts on the name that was asked for');
});

test('1268.20 the 19 older pages: with 1268 taken back each is the page music-theory 0.11.247 shipped; outside the block not one byte moved; the locked page has no older self', () => {
  const block = (h: string): string => h.slice(h.indexOf('  // ==== scale view BEGIN'), h.indexOf('  // ==== scale view END')); assert.equal(Object.keys(BEFORE).length, 19);
  for (const [f, sha] of Object.entries(BEFORE)) { const raw = read(f), now = undoTo(raw, '1268'), was = undoThrough(raw, '1268'); assert.equal(crypto.createHash('sha256').update(was).digest('hex').slice(0, 16), sha, f); assert.equal(now.replace(block(now), ''), was.replace(block(was), ''), f); assert.doesNotMatch(now, /^\s*var LOCKED/m, f); }
});
