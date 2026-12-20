// 2026-12-16-1162 - the inner-ring exercise (circle_exercise_inner_ring.html, "build the inner ring (relative minors)") shows the number of sharps and flats of every key from the first render:
// the wheel's own `counts` option, which prints the count in each MIDDLE-ring (major) seat as the explorer and the signature-counts exercise do. The learner then sees that the relative minor
// wears the same signature as the major it sits inside. Pinned here (the headless half; the height at 360 and 700 px is measured in real Chrome):
//  (E1) from the first render every major seat carries its count, the wheel's own text (0, 1♯ .. 5♯, "6♯ 6♭" on the F-sharp/G-flat seat, 5♭ .. 1♭), the same twelve as the explorer's wheel, before any tap;
//  (E2) the inner (minor) seats carry no count of their own (the relative minor wears its major's), and the major seats carry exactly one;
//  (E3) the counts stay through the whole walk (wrong tile, a picked seat, right tiles, the end);
//  (E4) the exercise is what it was: a frozen transcript (taken from the page BEFORE this change, not from HEAD) of the words, the tiles, the seats' names, classes, labels and tab stops over one walk has the same hash;
//  (E5) the other pages are NOT changed: the middle-ring, neighbours and signature-to-key exercises print no counts, the explorer still prints twelve (the augmented page left this list in 2026-12-16-1170, which gave it the counts);
//  (E6) no tooltip, and the same elements carry an aria-label as before; 2026-12-16-1166 (the driver's [2], changed by title): each MAJOR seat's label ends with its count words, as the signature-counts exercise words them (before: the key alone);
//  (E8, 1166) the labels hold through the whole walk, the minor seats' labels are what they were, and a wheel that prints no count says none;
//  (E9, 1166) the label check can fail: a label without its count words, with a wrong count, or with the six o'clock seat said as sharps only, each go red;
//  (E7) the check can fail: the same page with the option off, or with a count removed, goes red.
import { undoThrough } from './test-support/page-undo-registry.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { seeded } from './test-support/interval-ear-core-checks.ts';
import { accessibleName } from './test-support/accessible-name.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const INNER = 'circle_exercise_inner_ring.html', EXPLORER = 'circle_of_fifths.html';
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1162-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
  fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
// 2026-12-20-1224: the seat names of every wheel became words with both spellings at six; these tests pin the page as it was BEFORE that step (the registry takes it back), and 1224 pins the new names (src/seat-names-1224.test.ts)
const read = (f: string): string => undoThrough(fs.readFileSync(path.join(generatedDir(), f), 'utf8'), '1224');
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const sha16 = (s: string): string => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

function openHtml(h: string, seed = 7) {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const seg = (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  return {
    win, doc, errors, click, seg, html: h,
    text: (id: string): string => doc.getElementById(id).textContent.trim(),
    names: (ring: string): string[] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => (g.querySelector('text.name')?.textContent ?? '').trim()),
    labels: (ring: string): string[] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => accessibleName(g)),   // 2026-12-17-1179: the NAME (the hidden span the seat points at), no longer an aria-label
    classes: (ring: string): string[] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => g.getAttribute('class') ?? ''),
    counts: (ring: string): string[][] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => [...g.querySelectorAll('text.count')].map((t: any) => (t.textContent ?? '').trim())),
  };
}
const open = (file: string, seed = 7) => openHtml(read(file), seed);
type Page = ReturnType<typeof open>;

// the published facts (not read back from the page): the signature of the major key at each seat, clockwise from C; the seat at six o'clock is F-sharp (6 sharps) and G-flat (6 flats)
const COUNTS = ['0', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯ 6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];

/** Every claim about the counts on a freshly drawn or walked page, as a list of failures (empty = all hold). */
function countFailures(p: Page): string[] {
  const bad: string[] = [];
  const maj = p.counts('major'), min = p.counts('minor');
  maj.forEach((c, k) => { if (c.length !== 1) bad.push(`major seat ${k} has ${c.length} count texts`); else if (c[0] !== COUNTS[k]) bad.push(`major seat ${k} says ${JSON.stringify(c[0])}, not ${JSON.stringify(COUNTS[k])}`); });
  min.forEach((c, k) => { if (c.length !== 0) bad.push(`minor seat ${k} has a count of its own`); });
  return bad;
}

/** The inner-ring exercise's walk: a wrong tile, a picked seat answered right, the rest in order. The asked seat is the picked one, else the first empty. `after` is called with the step's name after every action. */
function walk(p: Page, after: (step: string) => void): void {
  const tile = (k: number) => p.doc.getElementById(`tile-${k}`);
  after('first render');
  p.click(tile(5)); after('wrong tile (F-sharp minor for C)');
  p.click(p.seg('minor', 7)); after('seat 7 picked');
  p.click(tile(7)); after('seat 7 filled');
  for (const k of [0, 1, 2, 3, 4, 5, 6, 8, 9, 10]) { p.click(tile(k)); after(`seat ${k} filled`); }
  p.click(tile(11)); after('the end');
}
/** Everything the exercise shows EXCEPT the counts: the words, the tiles, every seat's name, class and aria-label, and the tab stops. */
function outside(p: Page): unknown {
  const stops = [...p.doc.querySelectorAll('#wheel [tabindex="0"]')].map((e: any) => `${e.getAttribute('data-ring')}${e.getAttribute('data-sector')}`);
  const tiles = [...p.doc.querySelectorAll('[id^="tile-"]')].map((b: any) => `${b.id}:${b.disabled ? 'off' : 'on'}:${b.getAttribute('class') ?? ''}`);
  return { prompt: p.text('prompt'), feedback: p.text('feedback'), tiles, major: p.classes('major'), majorAria: p.labels('major'), majorNames: p.names('major'), minor: p.classes('minor'), minorAria: p.labels('minor'), minorNames: p.names('minor'), stops };
}

test('1162 E1: from the first render, before any tap, every middle-ring seat prints its count of sharps or flats (0, 1♯ .. 5♯, 6♯ 6♭ at six o\'clock, 5♭ .. 1♭), the same twelve as the explorer\'s wheel', () => {
  const p = open(INNER); const ex = open(EXPLORER);
  same(countFailures(p), []); same(p.counts('major').map((c) => c[0]), COUNTS); assert.ok(p.counts('major').every((c) => c.length === 1 && c[0].length > 0), 'non-vacuity: twelve non-empty counts');
  same(p.counts('major').map((c) => c[0]), ex.counts('major').map((c) => c[0]), 'the same texts as the explorer wheel'); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
test('1162 E2: the inner seats carry no count of their own (the relative minor wears its major\'s), the major seats carry exactly one each, and the names are still on the seats', () => {
  const p = open(INNER);
  assert.equal(p.doc.querySelectorAll('.seg.minor text.count').length, 0); assert.equal(p.doc.querySelectorAll('.seg.major text.count').length, 12);
  same(p.names('major'), ['C', 'G', 'D', 'A', 'E', 'B', 'F♯G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], 'the middle ring still names its keys'); same(p.names('minor'), Array(12).fill(''), 'the inner ring still starts empty');
});
test('1162 E3: the counts stay on the seats through the whole walk (wrong tile, a picked seat, every right tile, the end), with no page error', () => {
  const p = open(INNER); let steps = 0;
  walk(p, (step) => { steps++; same(countFailures(p), [], step); });
  assert.equal(steps, 15); assert.match(p.text('feedback'), /^Exercise done/); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
// The golden hash was taken from the generated page BEFORE the change (the 2026-12-16 pre-1162 build), over the transcript `outside` records at every step of `walk`; the counts are not in it. A test that took "before" from HEAD would expire on commit.
const GOLDEN_OUTSIDE = '1f8400d79270db49';
/** What 1166 adds to a major seat's label in the page's script: the count words, only on a seat that prints a count. */
const COUNT_WORDS_JS = ' + (segs.major[k].querySelector("text.count") ? ", " + (k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false)) : "")';
/** The published facts again, in words (not read back from the page). */
const MAJOR_LABELS = ['C major, no sharps or flats', 'G major, 1 sharp', 'D major, 2 sharps', 'A major, 3 sharps', 'E major, 4 sharps', 'B major, 5 sharps', 'F♯ major, 6 sharps or 6 flats', 'D♭ major, 5 flats', 'A♭ major, 4 flats', 'E♭ major, 3 flats', 'B♭ major, 2 flats', 'F major, 1 flat'];
function labelFailures(p: Page): string[] {
  return p.labels('major').flatMap((l, k) => (l === MAJOR_LABELS[k] ? [] : [`major seat ${k} is labelled ${JSON.stringify(l)}, not ${JSON.stringify(MAJOR_LABELS[k])}`]));
}
test('1162 E4: the exercise is what it was: the words, the verdicts, the tiles, every seat\'s name, class and label and the tab stops hash to the pre-1162 transcript', () => {
  // 1166: the major labels gained their count words on purpose (E6, E8), so the page is opened with that one addition taken out; everything else must still hash to the pre-1162 transcript
  const p = openHtml(read(INNER).replace(COUNT_WORDS_JS, '')); const t: unknown[] = []; walk(p, (step) => { t.push([step, outside(p)]); });
  assert.equal(t.length, 15); assert.equal(sha16(JSON.stringify(t)), GOLDEN_OUTSIDE, 'the transcript hash');
});
test('1162 E5 (changed by 1170): the other pages are not changed: the middle-ring, neighbours and signature-to-key exercises print no counts on any seat; the explorer still prints twelve', () => {
  // 2026-12-18-1196 (deliberate): the neighbours exercise prints its twelve counts now (src/exercise-counts-1196.test.ts); it leaves this list
  for (const f of ['circle_exercise_outer_ring.html', 'circle_exercise_signature_to_key.html']) {
    const p = openHtml(read(f)); assert.equal(p.doc.querySelectorAll('.seg').length >= 24, true, `${f}: the wheel is drawn`); assert.equal(p.doc.querySelectorAll('text.count').length, 0, `${f}: no counts`);
  }
  assert.equal(open(EXPLORER).doc.querySelectorAll('.seg.major text.count').length, 12); assert.equal(openHtml(read('circle_exercise_neighbours.html')).doc.querySelectorAll('.seg.major text.count').length, 12);
});
test('1162 E6 (changed by 1166): no tooltip (no title attribute, no title element), the same elements carry an aria-label as before, and each major seat\'s label ends with its count words', () => {
  const p = open(INNER); assert.equal(p.doc.querySelectorAll('[title]').length, 0); assert.equal(p.doc.querySelectorAll('svg title').length, 0);
  assert.equal(p.doc.querySelectorAll('[aria-label]').length, WITH_ARIA, 'the number of elements that carry an aria-label'); assert.equal(p.doc.querySelectorAll('text.count[aria-label]').length, 0, 'a count has no label of its own');
  assert.equal(p.doc.querySelectorAll('.seg.major[aria-labelledby], .seg.minor[aria-labelledby]').length, 24, '1179: the 24 seats point at their hidden spans');
  same(p.labels('major'), MAJOR_LABELS, 'each major seat says its key and its count');
});
const WITH_ARIA = 15;       // the elements that carry an aria-label (39 in the page before 1162; 2026-12-17-1179: the 24 seats are named by hidden spans, which leaves 15)
test('1162 E7: CONTROL - the check can fail: the same page with the wheel option off, or with one count taken out, or with a minor seat given one, each go red', () => {
  const h = read(INNER);
  const off = h.replace('counts: true', 'counts: false'); assert.notEqual(off, h, 'the control\'s premise: the page says counts: true'); assert.ok(countFailures(openHtml(off)).length >= 12, 'counts off: every major seat fails');
  const p = openHtml(h); (p.doc.querySelector('.seg.major text.count') as any).textContent = '9♯'; assert.ok(countFailures(p).length > 0, 'a wrong count');
  const q = openHtml(h); const t = q.doc.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('class', 'count'); t.textContent = '0'; q.seg('minor', 0).appendChild(t); assert.ok(countFailures(q).length > 0, 'a minor seat with a count');
  assert.deepEqual(countFailures(openHtml(h)), [], 'the undamaged page passes');
});
test('1166 E8: the major labels hold at every step of the walk, the minor seats\' labels are what they were, the words are the signature-counts exercise\'s own expression, and a wheel that prints no count says none', () => {
  const p = open(INNER); let steps = 0;
  walk(p, (step) => { steps++; same(labelFailures(p), [], step); assert.ok(p.labels('minor').every((l) => !/sharps?|flats?$|no sharps or flats/.test(l.replace(/^[A-G][♯♭]?/, ''))), `${step}: a minor seat says no count`); });
  assert.equal(steps, 15); assert.equal(p.errors.length, 0, p.errors.join('\n'));
  same(p.labels('minor'), ['A minor', 'E minor', 'B minor', 'F♯ minor', 'C♯ minor', 'G♯ minor', 'D♯ minor', 'B♭ minor', 'F minor', 'C minor', 'G minor', 'D minor'], 'the filled minor seats, as before');
  const words = '(k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false))';
  assert.ok(read('circle_exercise_signature_counts.html').includes(words), 'the signature-counts exercise words a count this way');
  assert.equal(read(INNER).split(COUNT_WORDS_JS).length - 1, 1, 'the inner ring adds it once, to the major seats');
  const off = read(INNER).replace('counts: true', 'counts: false');
  same(openHtml(off).labels('major'), MAJOR_LABELS.map((l) => l.replace(/, .*$/, '')), 'no printed count, no spoken count');
});
test('1166 E9: CONTROL - the label check can fail: the page without the count words, a wrong count and a six o\'clock seat said as sharps only each go red; the undamaged page passes', () => {
  const h = read(INNER);
  assert.ok(labelFailures(openHtml(h.replace(COUNT_WORDS_JS, ''))).length === 12, 'no count words: all twelve fail');
  const p = openHtml(h); p.doc.getElementById(p.seg('major', 2).getAttribute('aria-labelledby')).textContent = 'D major, 3 sharps'; same(labelFailures(p), ['major seat 2 is labelled "D major, 3 sharps", not "D major, 2 sharps"']);
  const q = openHtml(h); q.doc.getElementById(q.seg('major', 6).getAttribute('aria-labelledby')).textContent = 'F♯ major, 6 sharps'; assert.equal(labelFailures(q).length, 1);
  assert.deepEqual(labelFailures(openHtml(h)), [], 'the undamaged page passes');
});
