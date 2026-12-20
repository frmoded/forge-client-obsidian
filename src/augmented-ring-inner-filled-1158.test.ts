// 2026-12-15-1158 - the augmented-ring exercise (circle_exercise_augmented_ring.html, "build the outer ring") starts with the INNER ring filled in: the twelve relative minors are shown from the first
// render, as the middle ring shows the major keys; the learner builds only the outer (augmented) ring. Pinned here (the headless half; the height at 360 and 700 px is measured in real Chrome):
//  (D1) the twelve minor names are on the inner ring from the first render, spelled as the wheel's own minor names (the explorer's), F-sharp/G-flat seat included;
//  (D2) every inner seat says what it is ("A minor" ...), through the aria-label the seat already had (the same twelve elements, nothing new), and nothing on the page says "empty" about the inner ring;
//  (D3) the inner seats are not buttons: no tab stop at any time, role img, a click does nothing, and the cursor is not a pointer;
//  (D4) the filled names and labels stay through the whole exercise (wrong tap, right tap, a chord, a round, the end);
//  (D5) the exercise itself is what it was: a frozen transcript (taken from the page BEFORE this change, not from HEAD) of everything but the inner ring over one whole walk has the same hash;
//  (D6) the middle-ring exercise, which has the same inner-ring-empty lines, is NOT changed: its inner ring is still empty;
//  (D7) no tooltip (no `title`, no `<title>`), and the elements that carry an aria-label are the same count as before.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { seeded } from './test-support/interval-ear-core-checks.ts';
import { labelOf } from './test-support/wheel-names-1179.ts';
import { undoAll, undoThrough } from './test-support/page-undo-registry.ts';   // 2026-12-20-1219: the older pages come from the undo registry (one ordered list), not from a chain of undoNNNN helpers

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const AUG = 'circle_exercise_augmented_ring.html', MIDDLE = 'circle_exercise_outer_ring.html', INNER = 'circle_exercise_inner_ring.html', EXPLORER = 'circle_of_fifths.html';
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1158-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
  fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
// 2026-12-20-1224: the seat names of every wheel became words with both spellings at six; these tests pin the page as it was BEFORE that step (the registry takes it back), and 1224 pins the new names (src/seat-names-1224.test.ts)
const read = (f: string): string => undoThrough(fs.readFileSync(path.join(generatedDir(), f), 'utf8'), '1224');
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const sha16 = (s: string): string => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

function open(file: string, seed = 7, transform: (h: string) => string = (h) => h) {
  const h = transform(read(file)); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const seg = (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  return {
    win, doc, errors, click, seg, html: h,
    keydown: (e: any, k: string) => e.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })),
    text: (id: string): string => doc.getElementById(id).textContent.trim(),
    names: (ring: string): string[] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => (g.querySelector('text.name')?.textContent ?? '').trim()),
    labels: (ring: string): string[] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => labelOf(g)),   // 2026-12-17-1179 (1179): a seat's name is the hidden span it points at, no longer an aria-label: the test reads the NAME
    classes: (ring: string): string[] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => g.getAttribute('class') ?? ''),
  };
}
type Page = ReturnType<typeof open>;

/** The one walk of the whole exercise (the 1149 page test's walk): a wrong tap, a no-op outer tap, a chord, a second round, and so on to the end. `after` is called with the step's name after every action. */
function walk(p: Page, after: (step: string) => void): void {
  const g = (k: number) => p.seg('major', k), a = (k: number) => p.seg('aug', k);
  after('first render');
  p.click(g(3)); after('wrong tap'); p.click(a(1)); after('outer tap inside a round'); p.click(g(4)); after('one right tap'); p.click(g(8)); after('first chord');
  p.click(a(5)); after('second round given'); p.click(g(9)); p.click(g(1)); after('second chord'); p.click(a(2)); p.click(g(6)); p.click(g(10)); after('third chord'); p.click(a(3)); p.click(g(7)); p.click(g(11)); after('the end');
}
/** Everything the exercise shows EXCEPT the inner ring: the words, the middle and outer rings (class and aria-label), the outer names, the triangles and the tab stops. */
function outside(p: Page): unknown {
  const stops = [...p.doc.querySelectorAll('#wheel [tabindex="0"]')].map((e: any) => `${e.getAttribute('data-ring')}${e.getAttribute('data-sector')}`);
  return { prompt: p.text('prompt'), feedback: p.text('feedback'), sr: p.text('sr'), major: p.classes('major'), majorAria: p.labels('major'), aug: p.classes('aug'), augAria: p.labels('aug'), augNames: p.names('aug'), majorNames: p.names('major'), tris: p.doc.querySelectorAll('polygon.aug-tri').length, stops };
}
const MINOR_NAMES = ['Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m', 'D♯mE♭m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm'];
// the page's own rgMinorTitle (the words of the middle ring's aria-labels use rgMajorTitle the same way): the two-name seat reads D♯/E♭ minor
const MINOR_LABELS = ['A minor', 'E minor', 'B minor', 'F♯ minor', 'C♯ minor', 'G♯ minor', 'D♯/E♭ minor', 'B♭ minor', 'F minor', 'C minor', 'G minor', 'D minor'];

test('1158 D1: from the first render the inner ring shows the twelve relative minors, spelled as the explorer wheel spells them (A minor under C at the top, the F-sharp/G-flat seat with both names)', () => {
  const p = open(AUG); const ex = open(EXPLORER);
  same(p.names('minor'), ex.names('minor'), 'the same names as the wheel\'s own inner ring');
  same(p.names('minor'), MINOR_NAMES); assert.ok(p.names('minor').every((n) => n.length > 0), 'non-vacuity: twelve non-empty names');
  assert.equal(p.names('minor')[0], 'Am', 'C major\'s relative minor is at the top');
  same(p.names('major'), ['C', 'G', 'D', 'A', 'E', 'B', 'F♯G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], 'the middle ring is as it was');
  same(p.names('aug'), Array(12).fill(''), 'only the outer ring starts empty'); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
test('1158 D2: every inner seat is named by the aria-label it already had ("A minor" ...); nothing on the inner ring says "empty", in a class or in a label', () => {
  const p = open(AUG);
  same(p.labels('minor').map((l) => l.split(',')[0]), MINOR_LABELS); assert.equal(p.labels('minor').filter((l) => /empty/i.test(l)).length, 0);
  assert.equal(p.classes('minor').filter((c) => /\bempty\b/.test(c)).length, 0, 'no inner seat is drawn as an empty slot');
  assert.doesNotMatch(p.html.slice(p.html.indexOf('<script>')), /Inner ring, empty/, 'the words are gone from the page\'s script');
});
test('1158 D3: the inner seats are not buttons: no tab stop at any step, role img, a click or a key on one changes nothing, and the cursor over one is not a pointer', () => {
  const p = open(AUG);
  const inert = (step: string) => { const m = [...p.doc.querySelectorAll('.seg.minor')]; assert.equal(m.length, 12); m.forEach((e: any, k: number) => { assert.equal(e.getAttribute('tabindex'), null, `${step}: seat ${k} has no tab stop`); assert.equal(e.getAttribute('role'), 'img', `${step}: seat ${k} is an image`); }); };
  walk(p, inert);
  const q = open(AUG); const before = JSON.stringify(outside(q)); const minors = [...q.doc.querySelectorAll('.seg.minor')];
  minors.forEach((e: any) => { q.click(e); q.click(e.querySelector('path')); q.keydown(e, 'Enter'); q.keydown(e, ' '); });
  assert.equal(JSON.stringify(outside(q)), before, 'tapping every inner seat changes nothing in the exercise'); same(q.names('minor'), MINOR_NAMES);
  const cs = q.win.getComputedStyle(minors[0]); assert.notEqual(cs.cursor, 'pointer', 'the cursor over an inner seat is not a pointer (the seats of the other rings still are)');
  assert.equal(q.win.getComputedStyle(q.seg('major', 1)).cursor, 'pointer', 'control: the middle ring is still a pointer, so the check can tell');
});
test('1158 D4: the filled inner ring stays filled through the whole walk (wrong tap, chord, rounds, the end), with no page error', () => {
  const p = open(AUG); let steps = 0;
  walk(p, (step) => { steps++; same(p.names('minor'), MINOR_NAMES, step); same(p.labels('minor').map((l) => l.split(',')[0]), MINOR_LABELS, step); assert.equal(p.classes('minor').filter((c) => /empty/.test(c)).length, 0, step); });
  assert.equal(steps, 9); assert.equal(p.text('feedback'), 'Exercise done. Twelve seats, four chords.'); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
// The golden hash was taken from the generated page BEFORE the change (the 2026-12-15 pre-1158 build), over the transcript `outside` records at every step of `walk`; the inner ring is not in it. A test that took "before" from HEAD would expire on commit.
const GOLDEN_OUTSIDE = '60733650c2c8659d';
// 2026-12-16-1167: that exercise gained two hints and a gold seat on purpose (src/outer-ring-start-1167.test.ts); the page is opened with those two switched off, and must still hash to the same transcript
const before1167 = (h: string): string => {
  const hint = 'function auHint(s, ring, k) {', gold = 'function auGold(s) {'; assert.ok(h.includes(hint) && h.includes(gold), 'the two functions 1167 added');
  return h.replace(hint, hint + ' return "";').replace(gold, gold + ' return -1;');
};
// 2026-12-16-1170: and it gained the sharps / flats counts on the middle ring (src/outer-ring-counts-1170.test.ts); opened with that option off (no printed count, so no count words either)
// 2026-12-17-1179: and its seats are named by hidden spans (the naming hook); the page's script is opened with that taken back too (undo1179, pinned exact in wheel-naming-hook-1179.test.ts)
const before1170 = (h: string): string => { assert.ok(h.includes('counts: true'), 'the option 1170 added'); return before1167(undoAll(h)).replace('counts: true', 'counts: false'); };
test('1158 D5: everything but the inner ring is what it was: the words, the verdicts (wrong / found), the finished line, the outer names, the triangles and the tab stops hash to the pre-1158 transcript', () => {
  const p = open(AUG, 7, before1170); const t: unknown[] = []; walk(p, (step) => { t.push([step, outside(p)]); });
  assert.equal(t.length, 9); assert.equal(sha16(JSON.stringify(t)), GOLDEN_OUTSIDE);
  const last = t[8] as [string, { feedback: string }]; assert.equal(last[1].feedback, 'Exercise done. Twelve seats, four chords.');
  const other = open(AUG, 11, before1170); const u: unknown[] = []; walk(other, (step) => { u.push([step, outside(other)]); }); assert.equal(sha16(JSON.stringify(u)), GOLDEN_OUTSIDE, 'another random seed: the same transcript (the walk does not depend on it)');
});
test('1158 D6: the middle-ring exercise (same lines) is NOT changed: its inner ring is still empty, and the inner-ring exercise still fills its own seats by the learner', () => {
  const m = open(MIDDLE); same(m.names('minor'), Array(12).fill('')); assert.equal(m.labels('minor').every((l) => l === 'Inner ring, empty'), true); assert.equal(m.classes('minor').every((c) => /\bempty\b/.test(c)), true);
  const i = open(INNER); same(i.names('minor'), Array(12).fill('')); assert.equal(i.classes('minor').every((c) => /\bempty\b/.test(c)), true, 'the inner-ring exercise starts with an empty inner ring');
});
test('1158 D7 (changed by 1179): no tooltip (no title attribute, no title element); the 24 middle- and inner-ring seats are named by hidden spans (aria-labelledby) and only the two elements outside the seats still carry an aria-label', () => {
  const p = open(AUG); assert.equal(p.doc.querySelectorAll('[title]').length, 0); assert.equal(p.doc.querySelectorAll('svg title').length, 0);
  const withAria = [...p.doc.querySelectorAll('[aria-label]')].map((e: any) => e.getAttribute('class') ?? e.tagName).sort();
  assert.equal(withAria.filter((c) => /seg/.test(c)).length, 0, 'no seat carries an aria-label any more (1179)'); assert.equal(withAria.length, 2, 'the wheel and the note strip: the two that were not seats (26 before 1179 with the twenty-four seats)');
  assert.equal(p.doc.querySelectorAll('.seg.minor[aria-labelledby], .seg.major[aria-labelledby]').length, 24, 'the twelve minor and twelve major seats each point at their hidden span');
});
