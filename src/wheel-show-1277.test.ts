// 2026-12-24-1277 (goal c, stage c4; design: forge-moda-bootstrap projects/c-one-score-locked-mode-design-2026-12-24.md): THE LOCKED WHEEL, circle_of_fifths/resources/html/wheel_show.html. A key, or chords on the wheel, as a picture, told by the settings after the `#` of the
// embed line (1268). Asked here: what is drawn is what the interactive wheels draw in the same state (the explorer for a key, the five progression pages for chords); nothing can be pressed; one spoken name; Play only when asked for; a plain sentence for a line it cannot read.
// Pixels: scripts/dev/measure-wheel-show-1277.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { cut } from '../scripts/dev/gadget-template-core.mjs';
import { PROGRESSION_GADGETS } from '../scripts/dev/make-progression-gadget.mjs';
import { buildWheelShow, WHEEL_SHOW_FILE } from '../scripts/dev/make-wheel-show.mjs';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { nameOf, openPage } from './test-support/staff-names-1251.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';          // 1356: the five pages are kept copies; progression_wheel.html holds the same engine (progression-wheel-page-1356.test.ts)

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (p: string): string => fs.readFileSync(pagePath(path.join(VAULT, p)), 'utf8');
const PAGE = buildWheelShow(VAULT), script = /<script>([\s\S]*?)<\/script>/.exec(PAGE)![1]!, g: any = pureOf(script), BODY = /<body>([\s\S]*?)<script>/.exec(PAGE)![1]!;
const W: any = new Window({ url: 'http://localhost/wheel_show.html' });          // one window for every state, as in score-show-1268.test.ts
function show(hash: string, audio?: any): { win: any; d: any; timers: [() => void, number][] } {
  const timers: [() => void, number][] = []; W.document.body.innerHTML = BODY; W.location.hash = hash; W.AudioContext = audio; W.__schedule = (f: () => void, ms: number) => { timers.push([f, ms]); return timers.length; };
  W.eval(script); return { win: W, d: W.document, timers };
}
/** What a wheel DRAWS, in order: every shape and text with its classes, place and words. Left out: what is no picture (roles, names, tab stops, data) and the see-through circle that makes a mark easier to grab. */
function drawn(svg: any): string[] {
  const out: string[] = [`box ${svg.getAttribute('viewBox')}`];
  const walk = (n: any, over: string): void => { for (const c of n.children) {
    const cls = (c.getAttribute('class') ?? '').trim(), tag = c.tagName.toLowerCase(); if (cls === 'hit') continue;
    if (tag === 'g') { walk(c, `${over}/${cls}`); continue; }
    const at = ['d', 'cx', 'cy', 'r', 'x', 'y', 'dy', 'points'].map((a) => c.getAttribute(a)).filter((v) => v !== null).join(' '); out.push(`${over} ${tag}.${cls} ${at} ${c.children.length ? '' : c.textContent}`); walk(c, over);
  } };
  walk(svg, ''); return out;
}
const wheelOf = (d: any): string[] => drawn(d.getElementById('wheel')), press = (win: any, n: any): void => { n.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true })); };
const pick = (win: any, id: string, value: string): void => { const s = win.document.getElementById(id); s.value = value; assert.equal(s.value, value); s.dispatchEvent(new win.Event('change', { bubbles: true })); };
/** The 13 keys by the names the wheel prints, each with its seat (0 = C at the top, clockwise). */
const KEYS: [string, number][] = [['C', 0], ['G', 1], ['D', 2], ['A', 3], ['E', 4], ['B', 5], ['F#', 6], ['Gb', 6], ['Db', 7], ['Ab', 8], ['Eb', 9], ['Bb', 10], ['F', 11]];
/** What the line says for each of the five progression pages, besides its key and chords. */
const LOOKS: Record<string, string> = { progression_on_the_wheel: '&fifths', progression_jobs_on_the_wheel: '&fifths&jobs', progression_play_and_reorder: '', progression_cadences_on_the_wheel: '&ending', progression_free_on_the_wheel: '' };

test('1277.1 a key: for the 13 keys the wheel is the explorer\'s with that key chosen, shape for shape (the key and its relative minor lit, the neighbours, the opposite)', () => {
  const win = openPage(read('circle_of_fifths/resources/html/circle_of_fifths.html')), d = win.document; let things = 0; const seen = new Set<string>();
  for (const [key, k] of KEYS) {
    press(win, d.querySelector(`#wheel .seg.major[data-sector="${k}"]`)); const mine = wheelOf(show(`#locked&key=${key}`).d); assert.deepEqual(mine, wheelOf(d), key); things += mine.length; seen.add(mine.join());
    assert.equal(mine.filter((l) => /\/seg (major|minor) lit path/.test(l)).length, 2, key);
  }
  assert.equal(seen.size, 12, 'F sharp and G flat are one seat'); assert.ok(things > 13 * 70, String(things)); assert.deepEqual(win.__errors, []); win.happyDOM?.abort?.();
});

test('1277.2 chords: every progression the five pages offer, in all their keys, is drawn as they draw it: seats, numbered marks, arrows', () => {
  let states = 0, starts = 0, arrows = 0; assert.equal(Object.keys(PROGRESSION_GADGETS).length, 5);
  for (const [file, spec] of Object.entries(PROGRESSION_GADGETS) as [string, any][]) {
    const win = openPage(read(file)), d = win.document, look = LOOKS[path.basename(file, '.html')]!, free = spec.cfg.scope === 'free'; assert.notEqual(look, undefined);
    for (const p of spec.cfg.presets) { pick(win, 'prog', p.id); for (const [key, k] of free ? [['', -1] as [string, number]] : KEYS) {
      if (!free) pick(win, 'key', String(k)); const hash = `#locked${key ? `&key=${key}` : ''}&chords=${p.text.split(' ').join(',')}${look}`, mine = wheelOf(show(hash).d);
      assert.deepEqual(mine, wheelOf(d), `${file} ${hash}`); states++; if (p.id === spec.cfg.start && k <= 0) starts++; arrows += mine.filter((l) => /path\.arrow/.test(l)).length;
    } }
    assert.deepEqual(win.__errors, []); win.happyDOM?.abort?.();
  }
  assert.equal(starts, 5, 'the five states the pages open with'); assert.equal(states, 15 * 13 + 3); assert.ok(arrows > 500, String(arrows));
});

test('1277.3 nothing to press: no control, no tab stop, no role but the one picture; a click or a key on any seat, mark or arrow changes nothing; the picture takes no pointer', () => {
  for (const h of ['#locked&key=E', '#locked&key=C&chords=I,vi,IV,V', '#locked&chords=C,Am,F,G']) {
    const { win, d } = show(h), before = d.body.innerHTML; assert.equal(d.querySelectorAll('button, select, input, textarea, a, summary, [tabindex], [role="button"], [contenteditable]').length, 0, h);
    assert.equal(d.querySelectorAll('[role]').length, 1, h); assert.equal(d.querySelectorAll('[aria-label], [title], title').length, 0, h); const things = [...d.querySelectorAll('#wheel, #wheel *')]; assert.ok(things.length > 100);
    for (const n of things as any[]) { press(win, n); for (const key of ['Enter', ' ', 'ArrowRight']) n.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); } assert.equal(d.body.innerHTML, before, h);
  }
  assert.match(PAGE, /svg \{[^}]*pointer-events: none/); assert.doesNotMatch(PAGE.replace(/^\s*\/\/.*$/gm, ''), /cursor: (grab|grabbing)/);
});

test('1277.4 one spoken name for the picture, in words, with the key as the line names it', () => {
  const name = (h: string): string => { const { d } = show(h), s = d.getElementById('wheel'); assert.equal(s.getAttribute('role'), 'img'); assert.equal(s.hasAttribute('aria-label'), false); return nameOf(s)!; };
  assert.equal(name('#locked&key=C'), 'The circle of fifths. C major is lit with its relative minor, A minor: no sharps or flats. Its neighbours are F major and G major; opposite is F sharp or G flat major.');
  assert.match(name('#locked&key=Gb'), /^The circle of fifths\. G flat major is lit with its relative minor, E flat minor: 6 flats\./); assert.match(name('#locked&key=F%23'), /F sharp major is lit with its relative minor, D sharp minor: 6 sharps/);
  assert.equal(name('#locked&key=C&chords=I,vi,IV,V'), 'The circle of fifths in the key of C major. The chords in order: 1 C major, 2 A minor, 3 F major, 4 G major.');
  assert.match(name('#locked&key=Gb&chords=I,IV,vii°'), /1 G flat major, 2 C flat major, 3 F diminished \(no seat on the wheel\)\.$/); assert.match(name('#locked&key=G&chords=ii,V,I&jobs'), /1 A minor \(subdominant\), 2 D major \(dominant\), 3 G major \(tonic\)\.$/);
  assert.equal(name('#locked&chords=Eb,F%23m'), 'The circle of fifths. The chords in order: 1 E flat major, 2 F sharp minor.'); for (const h of ['#locked&key=Gb&chords=I,ii', '#locked&key=Db']) assert.doesNotMatch(name(h), /[♯♭°#]/);
});

test('1277.5 Play is there only with `&play`: chords one after the other with the sounding mark lit, a key as its scale; the picture is then as before', () => {
  assert.equal(show('#locked&key=C&chords=I,V').d.getElementById('play') === null, true);
  const a = audioStub(), s = show('#locked&key=C&chords=I,vi,IV,V&play', a.Ctx), still = wheelOf(s.d); assert.deepEqual([...s.d.querySelectorAll('button')].map((b: any) => b.textContent), ['▶ Play']); press(s.win, s.d.getElementById('play'));
  assert.equal(a.osc.length, 12); assert.deepEqual(a.osc.slice(0, 6).map((f) => Math.round(f)), [262, 330, 392, 220, 262, 330]); assert.equal(s.timers.length, 5); const lit = (): number[] => [...s.d.querySelectorAll('.mark')].map((m: any) => +m.classList.contains('now'));
  s.timers[2]![0](); assert.deepEqual(lit(), [0, 0, 1, 0]); s.timers[4]![0](); assert.deepEqual(lit(), [0, 0, 0, 0]); assert.deepEqual(wheelOf(s.d), still);
  const b = audioStub(), k = show('#locked&key=A&play', b.Ctx); press(k.win, k.d.getElementById('play')); assert.deepEqual(b.osc.map((f) => Math.round(f)), [440, 494, 554, 587, 659, 740, 831, 880]);
});

test('1277.6 the notes Play sounds are the interactive page\'s, for its opening progression in every key', () => {
  const file = Object.keys(PROGRESSION_GADGETS)[0]!, a = audioStub(), win = openPage(read(file)); win.AudioContext = a.Ctx; win.__schedule = () => 0;
  for (const [key, k] of KEYS) { pick(win, 'key', String(k)); const at = a.osc.length; press(win, win.document.getElementById('play')); const b = audioStub(), s = show(`#locked&key=${key}&chords=ii,V,I&play`, b.Ctx); press(s.win, s.d.getElementById('play')); assert.deepEqual(b.osc, a.osc.slice(at), key); assert.equal(b.osc.length, 9); }
  win.happyDOM?.abort?.();
});

test('1277.7 a line it cannot read is said in one plain sentence and no wheel is left', () => {
  const said = (h: string): string => { const { d } = show(h); assert.equal(d.getElementById('wheel') === null, true, h); assert.equal(d.querySelectorAll('svg, button').length, 0, h); const t = d.getElementById('wrap').textContent; assert.doesNotMatch(t, /undefined|\n/); return t; };
  assert.match(said(''), /needs #locked/); assert.match(said('#key=C'), /needs #locked/); assert.match(said('#locked'), /name a key .* or chords/); assert.match(said('#locked&key'), /no key ""/); assert.match(said('#locked&key=H'), /no key "H" on the wheel\. The keys are: C, G, D, A, E, B, F♯, G♭, D♭, A♭, E♭, B♭, F\./);
  assert.match(said('#locked&key=C%23'), /no key "C#"/); assert.match(said('#locked&key=Am'), /no key "Am"/); assert.match(said('#locked&key=C&chords=I,H'), /could not read “H”.*with commas between them/); assert.match(said('#locked&key=C&chords=C,F'), /could not read “C”\. Write chords as I, ii/); assert.match(said('#locked&chords=I,V'), /number.*name the key/);
  assert.match(said('#locked&chords=C,Bdim'), /no seat on the wheel/); assert.match(said('#locked&chords'), /at least/); assert.match(said('#locked&key=C&chords=I,I,I,I,I,I,I,I,I'), /more than 8/); assert.match(said('#locked&chords=C,G&jobs'), /jobs.*key/); assert.match(said('#locked&key=C&jobs'), /name the chords/);
  assert.equal(show('#locked&key=<b>x').d.querySelectorAll('b').length, 0, 'text, never markup');
});

test('1277.8 how a line may be written: commas, spaces or dashes, any order, a small key letter, vii or vii°, sharp and flat signs', () => {
  const same = (a: string, b: string): void => assert.deepEqual(wheelOf(show(a).d), wheelOf(show(b).d), `${a} ${b}`), one = '#locked&key=Bb&chords=I,vi,IV,V';
  same('#chords=I-vi-IV-V&key=bb&locked', one); same('#locked&key=B♭&chords=I%20vi%20IV%20V', one); same('#locked&key=C&chords=vii,I', '#locked&key=C&chords=vii°,I'); same('#locked&chords=Eb,F%23m', '#locked&chords=E♭,F♯m');
});

test('1277.9 one source: the bundled page is the built one; the wheel, the circle core and the arrows are the other pages\' own text; the colours of the jobs are said', () => {
  assert.equal(read(WHEEL_SHOW_FILE), PAGE); const other = read(Object.keys(PROGRESSION_GADGETS)[0]!), region = (h: string, from: string, to: string): string => { const a = h.indexOf(from), e = h.indexOf(to, a); assert.ok(a >= 0 && e > a, from); return h.slice(a, e); };
  for (const [from, to] of [['  // ==== circle wheel BEGIN', '  // ==== circle wheel END'], ['  // ==== circle core BEGIN', '  // ==== circle core END'], ['  function drawArrows(', '  function placeMark('], ['  function markXY(', '  function paintSegs(']] as const) assert.ok(PAGE.includes(region(other, from, to)), from);
  const { d } = show('#locked&key=C&chords=I,IV,V&jobs'); assert.equal(d.getElementById('legend').textContent, 'tonicsubdominantdominant'); assert.equal(show('#locked&key=C&chords=I,IV,V').d.getElementById('legend') === null, true); assert.equal(typeof g.whWhat, 'function');
});

test('1277.10 a cut takes the lines between two marks and refuses to guess: a start that is missing or stands twice, an end that does not follow', () => {
  assert.equal(cut('a\nFROM b\nTO c', 'FROM', 'TO'), 'FROM b\n'); assert.throws(() => cut('a TO', 'FROM', 'TO'), /nothing to cut/); assert.throws(() => cut('TO FROM', 'FROM', 'TO'), /nothing to cut/); assert.throws(() => cut('FROM x TO FROM', 'FROM', 'TO'), /stands twice/);
});
