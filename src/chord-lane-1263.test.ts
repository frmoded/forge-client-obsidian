// 2026-12-24-1263 (goal b, stage b2; design: forge-moda-bootstrap projects/b1-chord-lane-prototype-2026-12-24.md): THE CHORD LANE. The score block has `lane(chords, show, words)`: a row of chord names and a row of numerals under the staff, each label starting where its chord's heads start.
// Two pages use it: `chords_of_a_key` (numerals only: that page teaches what each chord does) and `triad_build_the_triads_of_a_key` (both; it is a question, so a chord has its label once it is named or the answers are shown). The pixels are measured in real Chrome (scripts/dev/measure-chord-lane-1263.mjs).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { scoreViewTemplate } from '../scripts/dev/gadget-template-core.mjs';
import { nameOf, openPage } from './test-support/staff-names-1251.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), CHORDS = 'chord_progressions/chords_of_a_key', QUIZ = 'triads/triad_build_the_triads_of_a_key';
const raw = (p: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, `${p.replace('/', '/resources/html/')}.html`)), 'utf8'), page = (p: string): string => undoTo(raw(p), '1263');
const sha = (h: string): string => crypto.createHash('sha256').update(h).digest('hex').slice(0, 16);
/** The 19 pages with the score block as music-theory 0.11.245 shipped them. */
const BEFORE: Record<string, string> = {
  'chord_progressions/chords_of_a_key': 'b34610222b77c797',
  'circle_of_fifths/circle_exercise_key_to_signature': '8a8b8b9d0dbd54ee',
  'circle_of_fifths/circle_exercise_signature_counts': '2a97ec2b08f6a124',
  'circle_of_fifths/circle_exercise_signature_to_key': 'db7a360203829229',
  'circle_of_fifths/circle_of_fifths': '74f7c0bea970fb3a',
  'circle_of_fifths/circle_of_fifths_with_diminished': '6f7a3a6a584f5821',
  'circle_of_fifths/circle_to_score': '285614d662042d25',          // 2026-12-24-1267 (deliberate): was ca2040136aaf9586 (0.11.245); 1258 left the page, so without 1263 it is the one 0.11.244 shipped
  'scales/scale_build_major': '0f3ff8e43c1cd44c',
  'scales/scale_build_modes_and_minor': 'e247118e665a49be',
  'scales/scale_build_natural_minor': 'def93ac98cbfbcff',
  'scales/scale_build_other_scales': 'c4e51b936393bece',
  'scales/scale_ear_build_the_scale': '561d0ff9f2429051',
  'scales/scale_player': '0d9f56cfb18116fa',
  'scales/scale_write_the_scale': '339c019a0093c804',
  'triads/triad_build_a_triad': '0395988c2b7fa7ed',
  'triads/triad_build_the_triads_of_a_key': '2160a2d52ce2f024',
  'triads/triad_from_a_scale': '80076ed786480325',
  'triads/triad_from_a_scale_by_degree': '50e91430c3271b61',
  'triads/triad_kinds': '605c3a96ddf98902',
};
const click = (win: any, n: any): void => { n.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); };
interface Label { row: string; text: string; left: number; cls: string }
const labels = (d: any): Label[] => [...d.querySelectorAll('#lane > div')].flatMap((r: any) => [...r.children].map((s: any) => ({ row: r.className, text: s.textContent, left: parseFloat(s.style.left), cls: s.className })));
const texts = (d: any, row: string): string => labels(d).filter((l) => l.row === row).map((l) => l.text).join(' ');
/** Where the heads of each chord start, in per cent of the staff: the tilted head's own edge and half its line. */
const edges = (d: any): number[] => [...d.querySelectorAll('#staff .chord')].map((g: any) => { const e = g.querySelector('ellipse'), rx = +e.getAttribute('rx'), ry = +e.getAttribute('ry'), t = Math.PI / 9; return (+e.getAttribute('cx') - Math.hypot(rx * Math.cos(t), ry * Math.sin(t)) - 0.7) / 460 * 100; });
const close = (a: number, b: number, why: string): void => assert.ok(Math.abs(a - b) < 0.1, `${why}: ${a} and ${b} per cent of the staff`);          // 0.1 % of 460 px: under half a pixel

const NUMERALS = 'I ii iii IV V vi vii°';
const SYMBOLS: Record<string, string> = { C: 'C Dm Em F G Am B°', G: 'G Am Bm C D Em F♯°', D: 'D Em F♯m G A Bm C♯°', A: 'A Bm C♯m D E F♯m G♯°', E: 'E F♯m G♯m A B C♯m D♯°', B: 'B C♯m D♯m E F♯ G♯m A♯°', 'F♯': 'F♯ G♯m A♯m B C♯ D♯m E♯°',
  'D♭': 'D♭ E♭m Fm G♭ A♭ B♭m C°', 'A♭': 'A♭ B♭m Cm D♭ E♭ Fm G°', 'E♭': 'E♭ Fm Gm A♭ B♭ Cm D°', 'B♭': 'B♭ Cm Dm E♭ F Gm A°', F: 'F Gm Am B♭ C Dm E°', 'G♭': 'G♭ A♭m B♭m C♭ D♭ E♭m F°' };

test('1263.1 the block draws the lane: both rows, one row or none, the symbols first; a new lane takes the old one\'s place; it is spoken as one hidden text, and with nothing to say it is not there for a screen reader', () => {
  const t = scoreViewTemplate(); assert.equal(t.split('function lane(').length, 2, 'defined once, in the block');
  const src = (n: string): string => new RegExp(`  function ${n}\\([\\s\\S]*?\\n  \\}\\n`).exec(t)![0];
  const win = openPage('<svg id="staff"></svg><div id="lane"></div><p id="after"></p><script>void 0;</script>'), d = win.document;
  const lane = win.eval(`(function () { var ST = { width: 460, headRx: 5.6 }, $ = function (id) { return document.getElementById(id); };\n${src('nameIt')}${src('lane')} return lane; })()`);
  const two = [{ x: 100, symbol: 'C', numeral: 'I', role: '' }, { x: 200, symbol: 'F♯m', numeral: 'ii', role: 'shown' }], box = d.getElementById('lane');
  const rows = (): string => [...box.children].map((r: any) => `${r.className}:${[...r.children].map((s: any) => s.textContent).join()}`).join(' ');
  lane(two, 'both', 'C major, F sharp minor'); assert.equal(rows(), 'symbol:C,F♯m numeral:I,ii'); assert.deepEqual(labels(d).map((l) => l.cls), ['', 'shown', '', 'shown']);
  assert.equal(box.getAttribute('role'), 'img'); assert.equal(box.getAttribute('aria-hidden'), 'false'); assert.equal(nameOf(box), 'C major, F sharp minor'); assert.equal(d.getElementById('lane-name').className, 'sr');
  lane(two, 'symbols', 'x'); assert.equal(rows(), 'symbol:C,F♯m'); lane(two, 'numerals', 'x'); assert.equal(rows(), 'numeral:I,ii'); lane(two, 'off', ''); assert.equal(rows(), '');
  lane([], 'both', ''); assert.equal(rows(), 'symbol: numeral:', 'an empty lane keeps its rows, so the page keeps its height'); assert.equal(box.getAttribute('aria-hidden'), 'true'); assert.equal(nameOf(box).trim(), '', 'the last words are gone');
  assert.equal(d.querySelectorAll('#lane-name').length, 1); assert.equal(box.hasAttribute('aria-label') || box.hasAttribute('title'), false); assert.throws(() => lane(two, 'numeral', 'x'), /numeral/, 'a setting that does not exist is refused');
  win.happyDOM?.abort?.();
});

test('1263.2 the triads of a key, 13 keys: no label before a chord is named, then its name and numeral where its heads start; the rest stay empty; at the end all seven', () => {
  const win = openPage(page(QUIZ)), d = win.document, seen = new Set<string>();
  assert.equal(labels(d).length, 0); assert.equal(d.querySelectorAll('#lane > div').length, 2); assert.equal(d.getElementById('marks'), null, 'the lane stands where the names stood');
  for (let k = 0; k < 13; k++) {
    win.__earRandom = () => (k + 0.5) / 13; click(win, d.getElementById('next')); assert.equal(labels(d).length, 0, 'a new key: nothing given away'); assert.equal(d.getElementById('lane').getAttribute('aria-hidden'), 'true'); assert.equal(d.getElementById('lane-name').textContent.trim(), '');
    const kinds = ['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished'], order = [4, 0, 6, 2, 1, 5, 3];
    order.forEach((deg, n) => {
      click(win, d.querySelector(`#staff [data-degree="${deg + 1}"]`)); assert.equal(labels(d).length, 2 * n, 'a chord chosen, not named: no label'); click(win, d.querySelector(`#answers [data-kind="${kinds[deg]}"]`)); assert.equal(labels(d).length, 2 * n + 2);
      const e = edges(d), here = order.slice(0, n + 1).sort(); labels(d).forEach((l, i) => close(l.left, e[here[i % (n + 1)]!]!, l.text));
    });
    const key = /triads of ([A-G][♯♭]?)/.exec(d.getElementById('prompt').textContent)![1]!; seen.add(key); assert.equal(texts(d, 'symbol'), SYMBOLS[key], key); assert.equal(texts(d, 'numeral'), NUMERALS, key);
    const words = nameOf(d.getElementById('lane'))!; assert.match(words, /^Under the staff: I, [A-G]( sharp| flat)? major; ii, .* minor; .*vii°, .* diminished$/); assert.equal(words.split(';').length, 7);
  }
  assert.equal(seen.size, 13); assert.deepEqual(win.__errors, []); win.happyDOM?.abort?.();
});

test('1263.3 the triads of a key: when the attempts are used up the shown chords have their labels too, marked as shown', () => {
  const win = openPage(page(QUIZ)), d = win.document; win.__earRandom = () => 0.01; click(win, d.querySelector('#levels button:last-child')); click(win, d.getElementById('next'));
  click(win, d.querySelector('#staff [data-degree="1"]')); click(win, d.querySelector('#answers [data-kind="major"]')); assert.equal(labels(d).length, 2);
  for (let i = 0; i < 9 && labels(d).length === 2; i++) { click(win, d.querySelector('#staff [data-degree="2"]')); const b = [...d.querySelectorAll('#answers button')].find((x: any) => x.getAttribute('data-kind') !== 'minor' && !x.disabled && !x.classList.contains('wrong')); if (b) click(win, b); }
  assert.equal(labels(d).length, 14); assert.deepEqual(labels(d).filter((l) => l.row === 'symbol').map((l) => l.cls), ['', ...Array(6).fill('shown')]); win.happyDOM?.abort?.();
});

test('1263.4 the chords of a key: numerals only, in every key of all nine scales, the ones of the buttons, where the heads start', () => {
  const win = openPage(page(CHORDS)), d = win.document, change = (id: string, v: string): void => { d.getElementById(id).value = v; d.getElementById(id).dispatchEvent(new win.Event('change', { bubbles: true })); }; let keys = 0, major = 0;
  for (const s of [...d.getElementById('scale').options].map((o: any) => o.value)) {
    change('scale', s);
    for (const t of [...d.getElementById('tonic').options].map((o: any) => o.value)) {
      change('tonic', t); const l = labels(d), e = edges(d); keys++; assert.equal(l.length, 7); assert.ok(l.every((x) => x.row === 'numeral')); l.forEach((x, i) => close(x.left, e[i]!, x.text));
      assert.deepEqual(l.map((x) => x.text), [...d.querySelectorAll('#chords .num')].map((n: any) => n.textContent)); if (s === 'major') { major++; assert.equal(texts(d, 'numeral'), NUMERALS); }
    }
  }
  assert.equal(major, 13); assert.ok(keys >= 108, String(keys)); change('scale', 'major'); change('tonic', '6,-1');
  assert.equal(nameOf(d.getElementById('lane')), 'Under the staff: I, B flat major; ii, C minor; iii, D minor; IV, E flat major; V, F major; vi, G minor; vii°, A diminished'); assert.deepEqual(win.__errors, []); win.happyDOM?.abort?.();
});

test('1263.5 the chords of a key: the numeral lights while its chord sounds, only that one, and not for a single key of the strip', () => {
  const win = openPage(page(CHORDS)), d = win.document, jobs: (() => void)[] = []; win.__schedule = (fn: () => void) => { jobs.push(fn); return 0; };
  const lit = (): string => labels(d).filter((l) => /\bnow\b/.test(l.cls)).map((l) => l.text).join(); assert.equal(lit(), '');
  click(win, d.querySelector('#chords [data-degree="3"]')); assert.equal(lit(), 'IV'); jobs.splice(0).forEach((f) => f()); assert.equal(lit(), '', 'the sound is over');
  click(win, d.querySelector('#chords [data-degree="6"]')); assert.equal(lit(), 'vii°'); click(win, d.querySelector('#strip .key')); assert.equal(lit(), '', 'one key is not the chord'); win.happyDOM?.abort?.();
});

test('1263.6 the two pages style the lane alike; NOTHING ELSE moved: with 1263 taken back the 19 pages are the ones 0.11.245 shipped, 17 of them changed by the block alone, and any other page comes back as it is', () => {
  const css = (p: string): string => /  #lane \{[^\n]*\n/.exec(page(p))![0]; assert.equal(css(CHORDS), css(QUIZ));
  const block = (h: string): string => { const a = h.indexOf('  // ==== scale view BEGIN'); return h.slice(a, h.indexOf('  // ==== scale view END')); };
  assert.equal(Object.keys(BEFORE).length, 19);
  for (const [p, was] of Object.entries(BEFORE)) {
    const back = undoThrough(raw(p), '1263'), now = page(p); assert.equal(sha(back), was, p); assert.notEqual(now, back, p); assert.ok(block(now).includes('function lane('), p); assert.ok(!back.includes('function lane('), p);
    assert.equal(now.replace(block(now), '') === back.replace(block(back), ''), p !== CHORDS && p !== QUIZ, `${p}: outside the block`);
  }
  const other = raw('music_instruments/tune_shifter'); assert.equal(undoThrough(other, '1263'), undoTo(other, '1263'));
});
