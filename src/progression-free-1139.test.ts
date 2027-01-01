// 2026-12-10-1139: THE PROGRESSION FAMILY, ONE TEMPLATE WITH VARIANTS, and its fifth variant, the FREE one (chord_progressions/resources/html/progression_free_on_the_wheel.html, for the first section of `what a progression is`: any chords, no key).
// Every progression gadget is written by scripts/dev/make-progression-gadget.mjs from scripts/dev/templates/progressions/progression-on-the-wheel.template.html and one config record (PROGRESSION_GADGETS). The free variant keeps the engine
// and swaps its model: the `key` blocks of the template (the key select, its options and listener, the key's sector pick) are left out and the `free` blocks put in (the 24 seats are the chords, named by symbol). The four key variants are
// byte for byte what they were, apart from the one header line "generated; edit the template" (P3: the SHA-256 of each file minus that line is the SHA-256 it had at db43842). The pure rules run in node; the page runs in happy-dom
// (a 300 x 300 wheel, a Web Audio stub, an injected scheduler and source of chance). What Chrome paints (heights at 360, 500 and 700 px, no sideways scroll) is measured by scripts/dev/measure-progression-free-1139.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { gadgetSha } from './test-support/gadget-shas.ts';
import { GENERATED_HEADER, PROGRESSION_FILES, PROGRESSION_GADGETS, buildProgressionGadget } from '../scripts/dev/make-progression-gadget.mjs';
import { pagePath } from '../scripts/dev/retired-pages.mjs';          // 1356: the five pages are kept copies; progression_wheel.html holds the same engine (progression-wheel-page-1356.test.ts)

const BUNDLE = process.env.PROG_TEST_BUNDLE ?? path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const DIR = 'chord_progressions/resources/html/';
const [ON_WHEEL, JOBS, REORDER, CADENCES, FREE] = ['progression_on_the_wheel', 'progression_jobs_on_the_wheel', 'progression_play_and_reorder', 'progression_cadences_on_the_wheel', 'progression_free_on_the_wheel'].map((n) => `${DIR}${n}.html`);
const KEYED = [ON_WHEEL, JOBS, REORDER, CADENCES];
const read = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const bodyOf = (h: string): string => /<body>([\s\S]*)<\/body>/.exec(h)![1];
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
const plain = (x: unknown): any => JSON.parse(JSON.stringify(x));
const g = (f: string = FREE): any => pureOf(scriptOf(read(f)));
const OUTER = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], INNER = ['Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m', 'D♯m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm'];   // the wheel's seats, sector 0..11

// P3: the SHA-256 of the four key variants as they were shipped (bundle at db43842, vault at e871ad7). The only change 1139 makes to them is the header line.
// 2026-12-10-1142 (deliberate): B (two marks on one seat 18 apart, was 15), C.1 ("Your own", "(dragged)" only after a drag) and C.2 (the panel spans the frame) change
// the one template, so every progression file moved; the values below are 1142's bytes (minus the header line). Before 1142: ON_WHEEL b805a0f7e252, JOBS f4e6138eee65, REORDER 92f30d19cacc, CADENCES 6df174ef29da.
const SHIPPED: Record<string, string> = {
  [ON_WHEEL]: gadgetSha(ON_WHEEL).minusHeader, [JOBS]: gadgetSha(JOBS).minusHeader, [REORDER]: gadgetSha(REORDER).minusHeader, [CADENCES]: gadgetSha(CADENCES).minusHeader,   // 2026-12-13-1147 (B): the pins are rows of the ONE table src/test-support/gadget-shas.json (minus-header), not numbers kept here
};
const withoutHeader = (h: string): string => h.replace(`${GENERATED_HEADER}\n`, '');

// ---- the page, in happy-dom (the 1130 harness) ---------------------------------------------------------------------------------------------------------------
type Page = { win: any; doc: any; audio: ReturnType<typeof audioStub>; timers: Array<{ fn: () => void; ms: number; id: number; live: boolean }> };
function page(file: string = FREE, random?: () => number): Page {
  const win: any = new Window({ url: 'https://localhost/', settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  const audio = audioStub(), timers: Page['timers'] = [];
  win.document.write(read(file).replace(/<script>[\s\S]*?<\/script>/, ''));
  win.document.getElementById('wheel').getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300 });
  win.AudioContext = audio.Ctx; win.__schedule = (fn: () => void, ms: number) => { timers.push({ fn, ms, id: timers.length + 1, live: true }); return timers.length; }; win.__unschedule = (id: number) => { if (timers[id - 1]) timers[id - 1].live = false; };
  if (random) win.__random = random;
  const run = new Function('window', 'document', 'module', scriptOf(read(file))); run.call(win, win, win.document, undefined);
  return { win, doc: win.document, audio, timers };
}
const change = (win: any, el: any, value: string): void => { el.value = value; el.dispatchEvent(new win.Event('change', { bubbles: true })); };
const typeIn = (win: any, el: any, value: string): void => { el.value = value; el.dispatchEvent(new win.Event('input', { bubbles: true })); };
const click = (win: any, el: any): void => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
const markEls = (doc: any): any[] => [...doc.querySelectorAll('#marks .mark')];
const chordsOf = (doc: any): string => markEls(doc).map((m: any) => m.getAttribute('data-numeral')).join(' ');
const seatsOf = (doc: any): string[] => markEls(doc).map((m: any) => `${m.getAttribute('data-ring')}${m.getAttribute('data-sector')}`);
const keyDown = (win: any, el: any, key: string): boolean => { const e = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; };
const at = (ring: 'major' | 'minor', sector: number): { x: number; y: number } => { const rr = ring === 'major' ? 122 : 80, t = (sector * 30 - 90) * Math.PI / 180; return { x: 150 + rr * Math.cos(t), y: 150 + rr * Math.sin(t) }; };
const ptr = (win: any, el: any, type: string, p: { x: number; y: number }): void => { const e = new win.MouseEvent(type, { clientX: p.x, clientY: p.y, button: 0, bubbles: true, cancelable: true }); Object.defineProperty(e, 'pointerId', { value: 1 }); el.dispatchEvent(e); };
const dragTo = (win: any, doc: any, step: number, ring: 'major' | 'minor', sector: number): void => { const m = markEls(doc)[step], c = m.querySelector('circle'), from = { x: +c.getAttribute('cx'), y: +c.getAttribute('cy') }; ptr(win, m, 'pointerdown', from); ptr(win, markEls(doc)[step], 'pointermove', at(ring, sector)); ptr(win, markEls(doc)[step], 'pointerup', at(ring, sector)); };
const seq = (...v: number[]): (() => number) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
const lcg = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

test('1139 A0/A1: ONE table of variants, five files; each file is the generator\'s output, starts with the "generated; edit the template" line, and has no marker or placeholder left', () => {
  assert.deepEqual(PROGRESSION_FILES, [ON_WHEEL, JOBS, REORDER, CADENCES, FREE]);
  assert.deepEqual(PROGRESSION_FILES.map((f) => PROGRESSION_GADGETS[f].cfg.scope ?? 'key'), ['key', 'key', 'key', 'key', 'free']);
  assert.match(GENERATED_HEADER, /^<!-- generated by scripts\/dev\/make-progression-gadget\.mjs .*edit the template.* -->$/);
  for (const f of PROGRESSION_FILES) {
    const h = read(f);
    assert.equal(h, buildProgressionGadget(BUNDLE, f), `regenerate: node scripts/dev/make-progression-gadget.mjs --also assets/vaults/music-theory (${f})`);
    assert.equal(h.split('\n')[1], GENERATED_HEADER, `${f}: the header is the second line, after the doctype`);
    assert.doesNotMatch(h, /<!-- (key|free|typed|jobs|verdict|moves|random) (BEGIN|END) -->/); assert.doesNotMatch(h, /@@\w+@@/);
  }
});

test('1139 A1 P3: the four key variants are byte for byte what was shipped, apart from the header line (the SHA-256 of each file minus that line); none carries the free model', () => {
  for (const f of KEYED) {
    assert.equal(sha(withoutHeader(read(f))), SHIPPED[f], `${f} must be what it was apart from the header`);
    assert.doesNotMatch(read(f), /pfSeatOfSymbol|"scope"/, `${f}: no free code`);
    assert.ok(page(f).doc.getElementById('key'), `${f} keeps its key select`);
  }
  const k = g(ON_WHEEL);
  assert.equal(k.pgSeatAt(0, 'minor', 9), -1, 'the key variant still has no seat for C minor in C major (no access to the seats outside the key)');
  assert.equal(k.PG_SEATS.length, 6); assert.equal(k.PG_NUMERALS.length, 7);
});

test('1139 A2: the free model: the 24 seats are the chords, outer ring major and inner ring minor, named as the wheel names them; seat from symbol and symbol from seat agree for all 24', () => {
  const f = g();
  assert.deepEqual(plain(f.PG_SEATS.map((s: any) => s.id)), [...OUTER, ...[...INNER].reverse()], 'the walk: the outer ring clockwise, then the inner ring back, so the end meets the start');
  assert.equal(f.PG_NUMERALS.length, 24);
  f.PG_SEATS.forEach((s: any, i: number) => {
    assert.equal(f.pfSeatOfSymbol(s.id), i, s.id);
    assert.equal(s.ring, i < 12 ? 'major' : 'minor'); assert.equal(s.sector, i < 12 ? i : 23 - i);
    assert.equal(f.pgSeatAt(0, s.ring, s.sector), i, 'every ring and sector is a seat, whatever the key');
    assert.equal(f.pgSeatAt(5, s.ring, s.sector), i);
    const c = f.pgChord(0, s); assert.equal(c.title, s.id); assert.equal(c.ring, s.ring); assert.equal(c.sector, s.sector); assert.equal(c.noSeat, false); assert.equal(c.hollow, false);
  });
  for (const [typed, id] of [['Bb', 'B♭'], ['C#m', 'C♯m'], ['Gb', 'F♯'], ['Ebm', 'D♯m'], ['Db', 'D♭'], ['A#', 'B♭'], ['Fm', 'Fm'], ['E♭', 'E♭'], ['F♯m', 'F♯m']]) assert.equal(f.PG_SEATS[f.pfSeatOfSymbol(typed)].id, id, `${typed} is the seat ${id}`);
  for (const bad of ['H', 'c', 'Cmaj7', 'C7', 'Am7', '', 'Cdim', 'C°', 'Caug', 'C+']) assert.equal(f.pfSeatOfSymbol(bad), -1, bad);
  assert.equal(f.pgChord(0, f.PG_SEATS[f.pfSeatOfSymbol('Am')]).pc, 9); assert.equal(f.pgChord(0, f.PG_SEATS[f.pfSeatOfSymbol('E♭')]).pc, 3);
  assert.equal(f.pgChord(0, f.PG_SEATS[f.pfSeatOfSymbol('F♯m')]).words, 'F sharp minor'); assert.equal(f.pgChord(0, f.PG_SEATS[f.pfSeatOfSymbol('B♭')]).words, 'B flat major');
});

test('1139 A2: the parser of chord symbols: C, Am, E♭, F♯m, Bb, C#m are read; an unknown symbol, a diminished or augmented chord, nothing and too many are one plain sentence each', () => {
  const f = g();
  assert.deepEqual(plain(f.pgParse('C Am E♭ F♯m Bb C#m').numerals.map((n: any) => n.id)), ['C', 'Am', 'E♭', 'F♯m', 'B♭', 'C♯m']);
  assert.deepEqual(plain(f.pgParse('C-Am-F-G').numerals.map((n: any) => n.id)), ['C', 'Am', 'F', 'G']);
  assert.equal(f.pgParse('C H G').ok, false); assert.match(f.pgParse('C H G').sentence, /could not read “H”.*C, Am, E♭/);
  assert.equal(f.pgParse('C Bdim').ok, false); assert.match(f.pgParse('C Bdim').sentence, /diminished and augmented chords/);
  assert.match(f.pgParse('Caug F').sentence, /diminished and augmented chords/);
  assert.match(f.pgParse('').sentence, /at least two chords, for example C Am F G/); assert.match(f.pgParse('Am').sentence, /at least two chords/, 'the free variant runs 2 to 8 steps');
  assert.match(f.pgParse('C G Am F C G Am F C').sentence, /more than 8/);
});

test('1139 A2: the page: no key select, no numerals, no jobs; the start preset C Am F G on its seats; plain arrows join the marks; the readout names the chords; the seats are not buttons; three presets not in one key; Random in the control row', () => {
  const { doc } = page();
  assert.equal(doc.getElementById('key'), null, 'no key select'); assert.equal(doc.getElementById('legend'), null); assert.equal(doc.getElementById('verdict'), null); assert.equal(doc.getElementById('moves'), null);
  assert.equal(chordsOf(doc), 'C Am F G'); assert.deepEqual(seatsOf(doc), ['major0', 'minor0', 'major11', 'major1']);
  assert.equal(doc.getElementById('chords').textContent, 'C, Am, F, G.');
  assert.deepEqual([...doc.querySelectorAll('#arrows .move')].map((m: any) => `${m.getAttribute('data-from')}>${m.getAttribute('data-to')}:${m.getAttribute('data-kind')}`), ['1>2:plain', '2>3:plain', '3>4:plain']);
  assert.ok(markEls(doc).every((m: any) => m.getAttribute('data-hollow') === 'false' && !/ hollow/.test(m.getAttribute('class'))), 'no hollow mark');
  assert.equal(doc.querySelectorAll('.seg[role="button"]').length, 0, 'a seat is not a button (no key to pick)'); assert.equal(doc.querySelectorAll('.seg.tonic').length, 0, 'no seat is the tonic');
  assert.equal(doc.querySelectorAll('.seg:not(.aug)').length, 24);   // 2026-12-20-1226: the twelve grey seats of the third ring (g.seg.aug, a picture) are not seats of the page
  assert.deepEqual([...doc.getElementById('prog').options].map((o: any) => o.textContent), ['C Am F G', 'C E♭ B♭ F', 'Am G F E', 'Your own (written below)']);
  assert.match(doc.getElementById('how').textContent, /chord names/); assert.match(doc.getElementById('drag').textContent, /any seat of the wheel/);
  const b = doc.getElementById('random'); assert.equal(b.textContent, 'Random'); assert.equal(b.getAttribute('title'), null); assert.equal(b.getAttribute('aria-label'), null);
  assert.ok(b.closest('.fields').contains(doc.getElementById('play')));
  assert.doesNotMatch(bodyOf(read(FREE)), /\stitle="/);
  for (const p of ['C E♭ B♭ F', 'Am G F E']) { const { win, doc: d } = page(); change(win, d.getElementById('prog'), p.replace(/ /g, '-')); assert.equal(chordsOf(d), p); assert.equal(d.getElementById('own').value, p); }
});

test('1139 A2: a drag lands on ANY of the 24 seats (C minor, F♯, D♯m: none is in C major); the readout, the written list and the select follow; a drop off the rings snaps back', () => {
  const { win, doc } = page();
  dragTo(win, doc, 0, 'minor', 9); assert.equal(chordsOf(doc), 'Cm Am F G'); assert.deepEqual(seatsOf(doc)[0], 'minor9');
  dragTo(win, doc, 1, 'major', 6); assert.equal(chordsOf(doc), 'Cm F♯ F G');
  dragTo(win, doc, 3, 'minor', 6); assert.equal(chordsOf(doc), 'Cm F♯ F D♯m');
  assert.equal(doc.getElementById('chords').textContent, 'Cm, F♯, F, D♯m.'); assert.equal(doc.getElementById('own').value, 'Cm F♯ F D♯m'); assert.equal(doc.getElementById('prog').value, 'own');
  const m = markEls(doc)[2], c = m.querySelector('circle'); ptr(win, m, 'pointerdown', { x: +c.getAttribute('cx'), y: +c.getAttribute('cy') }); ptr(win, markEls(doc)[2], 'pointermove', { x: 150, y: 150 }); ptr(win, markEls(doc)[2], 'pointerup', { x: 150, y: 150 });
  assert.equal(chordsOf(doc), 'Cm F♯ F D♯m', 'the centre is no seat: the mark snaps back');
  dragTo(win, doc, 0, 'major', 0); dragTo(win, doc, 1, 'minor', 0); dragTo(win, doc, 3, 'major', 1); assert.equal(doc.getElementById('prog').value, 'C-Am-F-G', 'back on a preset: the select names it');
});

test('1139 A2: the arrow keys walk all 24 seats and come round: the right arrow from C visits every seat once in 24 presses; the left arrow undoes it', () => {
  const { win, doc } = page(), seen: string[] = [];
  for (let i = 0; i < 24; i++) { keyDown(win, markEls(doc)[0], 'ArrowRight'); seen.push(markEls(doc)[0].getAttribute('data-numeral')); }
  assert.equal(new Set(seen).size, 24); assert.equal(seen[23], 'C'); assert.deepEqual(seen.slice(0, 3), ['G', 'D', 'A']); assert.deepEqual(seen.slice(11, 14), ['Dm', 'Gm', 'Cm']);
  keyDown(win, markEls(doc)[0], 'ArrowLeft'); assert.equal(markEls(doc)[0].getAttribute('data-numeral'), 'Am', 'left from C is the last of the walk, A minor');
});

test('1139 A2: the written list: chord symbols redraw the marks; an unreadable list is one sentence and switches Play and the step buttons off; plus adds a C, minus removes the last (2 to 8 steps)', () => {
  const { win, doc } = page(), own = doc.getElementById('own');
  typeIn(win, own, 'Bb Gm Eb F'); assert.equal(chordsOf(doc), 'B♭ Gm E♭ F'); assert.equal(doc.getElementById('prog').value, 'own');
  typeIn(win, own, 'C Bdim'); assert.match(doc.getElementById('chords').textContent, /diminished and augmented/); assert.equal(markEls(doc).length, 0);
  assert.equal(doc.getElementById('play').disabled, true); assert.equal(doc.getElementById('more').disabled, true);
  typeIn(win, own, 'C G'); assert.equal(chordsOf(doc), 'C G'); assert.equal(doc.getElementById('play').disabled, false);
  click(win, doc.getElementById('more')); assert.equal(chordsOf(doc), 'C G C');
  click(win, doc.getElementById('less')); click(win, doc.getElementById('less')); assert.equal(chordsOf(doc), 'C G', 'two steps at least'); assert.equal(doc.getElementById('less').disabled, true);
  typeIn(win, own, 'C G Am F C G Am F'); assert.equal(doc.getElementById('more').disabled, true, 'eight at most'); click(win, doc.getElementById('more')); assert.equal(markEls(doc).length, 8);
});

test('1139 A2: Random: the same number of steps, every step one of the 24 chords, no two neighbours the same (300 presses), silent; the injected source decides exactly', () => {
  const { win, doc, audio } = page(undefined, lcg(1139)), all = new Set<string>();
  for (let i = 0; i < 300; i++) {
    const n = 2 + (i % 7); typeIn(win, doc.getElementById('own'), Array.from({ length: n }, () => 'C').join(' ').replace(/C C/g, 'C G'));
    const before = markEls(doc).length; click(win, doc.getElementById('random'));
    const ids = chordsOf(doc).split(' '); assert.equal(ids.length, before);
    ids.forEach((id, j) => { assert.ok([...OUTER, ...INNER].includes(id), id); all.add(id); if (j > 0) assert.notEqual(id, ids[j - 1]); });
  }
  assert.equal(all.size, 24, 'every chord comes up'); assert.equal(audio.osc.length, 0, 'nothing sounded');
  const p0 = page(undefined, seq(0)); click(p0.win, p0.doc.getElementById('random')); assert.equal(chordsOf(p0.doc), 'C G C G', 'r = 0: the first seat, then the first of the 23 others');
  const p5 = page(undefined, seq(0.5)); click(p5.win, p5.doc.getElementById('random')); assert.equal(chordsOf(p5.doc), 'Dm F Dm F', 'r = 0.5: seat 12, then the 11th of the 23 others');
  assert.equal(p5.doc.getElementById('prog').value, 'own'); assert.match(p5.doc.getElementById('sr').textContent, /^Random progression\./);
});

test('1139 A2: Play sounds the chords in order (a major or minor triad on each root) and a Random press while it sounds stops it', () => {
  const { win, doc, audio, timers } = page(undefined, seq(0.3));
  click(win, doc.getElementById('play')); const n = audio.osc.length; assert.equal(n, 12, 'four chords of three notes');
  timers.find((t) => t.live)!.fn(); click(win, doc.getElementById('random'));
  assert.equal(doc.getElementById('stop').disabled, true); assert.ok(timers.every((t) => !t.live)); assert.equal(audio.osc.length, n, 'nothing more was played');
});

test('1139 A2: the caption is the vault\'s (captions.json); the page carries none (1132: the plugin draws it under the frame), and the title is the caption\'s', () => {
  const caps = JSON.parse(fs.readFileSync(path.join(BUNDLE, 'captions.json'), 'utf8'));
  const own = caps[`${DIR}progression_wheel.html#mode=free`];          // 2026-12-31-1356 (deliberate): the key of the page that took its place
  assert.ok(own && own.title && own.line, 'captions.json has the free variant\'s title and line');
  assert.equal(read(FREE).includes(own.line), false, 'no caption baked in the page');
  assert.match(read(FREE), new RegExp(`<title>${own.title}</title>`));
});

test('1139 A2: the words of the free page: no aria-label and no title anywhere (zero tooltips: every name is a visible word or a hidden span by aria-labelledby), no emoji, no network, nothing stored; one dark block, the last style', () => {
  const h = read(FREE), body = h.slice(h.indexOf('<body>'), h.indexOf('<script>'));
  assert.doesNotMatch(h, /aria-label[=":]/, 'no aria-label in the markup or the script'); assert.doesNotMatch(h, /\stitle="/); assert.doesNotMatch(h, /\p{Extended_Pictographic}/u); assert.doesNotMatch(h, /style_guide|\bforge\b|forge[-_]|quiz/i);
  assert.doesNotMatch(h, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|importScripts|EventSource)\b/); assert.doesNotMatch(h, /\b(src|href)=/i); assert.doesNotMatch(h, /localStorage|sessionStorage|document\.cookie/);
  for (const id of ['prog', 'own']) assert.match(body, new RegExp(`<label for="${id}">[^<]+</label>`), `${id} has a label`);
  const { doc } = page(), name = (el: any): string => (el.getAttribute('aria-labelledby') ?? '').split(' ').map((i: string) => doc.getElementById(i)?.textContent ?? '').join(' ').trim();
  assert.equal(name(doc.getElementById('less')), 'Remove the last step'); assert.equal(name(doc.getElementById('more')), 'Add a step'); assert.match(name(doc.getElementById('wheel')), /major chords on the middle ring, the minor chords on the inner ring/);
  assert.deepEqual(markEls(doc).map(name), ['Step 1 of 4, C major', 'Step 2 of 4, A minor', 'Step 3 of 4, F major', 'Step 4 of 4, G major'].map((s) => `${s}. Drag it to another seat, or press the left or right arrow key.`));
  const dark = [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)].filter((m) => /@media \(prefers-color-scheme: dark\)\s*\{/.test(m[1]));
  assert.equal(dark.length, 1); assert.ok(h.lastIndexOf('<style>') === h.indexOf(dark[0][0]), 'the dark block is the last style');
});
