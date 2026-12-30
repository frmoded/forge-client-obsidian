// 2026-12-20-1224: ONE RULE for what a seat of a wheel says (the driver, 2026-12-19, "[4] accept recommendation" on 1220): WORDS ("D flat major, 5 flats"), and the sixth seat names BOTH spellings ("F sharp major or G flat major, 6 sharps or 6 flats"),
// on every wheel. The explorer, the diminished explorer and the four key progression wheels already said so; this step brings the seven circle exercises that have a wheel (neighbours, hear the distance, signature to key, signature counts, inner ring,
// augmented ring, outer ring) to it through ONE shared function (`exSeatWords` in the exercise core), and gives the free progression wheel the naming hook (its seats are no buttons, but a seat is an image with a name, as the other four have names).
// VISIBLE text does not change (the glyphs stay on the seats; real Chrome compares them, scripts/dev/measure-seat-names-1224.mjs). Written before the change (red first). The pages' accessible names are read in happy-dom with the suite's accessibleName.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { open } from './test-support/wheel-names-1179.ts';
import { accessibleName } from './test-support/accessible-name.ts';
import crypto from 'node:crypto';
import { UNDO_STEPS, undoAll, undoThrough } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const page = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8');
const EX = (n: string): string => page(`circle_of_fifths/resources/html/circle_exercise_${n}.html`);
const FREE = (): string => page('chord_progressions/resources/html/progression_free_on_the_wheel.html');
/** the rule, written here on its own: the major ring and its relative minors by words, both spellings at six o'clock */
const MAJOR = ['C major', 'G major', 'D major', 'A major', 'E major', 'B major', 'F sharp major or G flat major', 'D flat major', 'A flat major', 'E flat major', 'B flat major', 'F major'];
const MINOR = ['A minor', 'E minor', 'B minor', 'F sharp minor', 'C sharp minor', 'G sharp minor', 'D sharp minor or E flat minor', 'B flat minor', 'F minor', 'C minor', 'G minor', 'D minor'];
const COUNT = ['no sharps or flats', '1 sharp', '2 sharps', '3 sharps', '4 sharps', '5 sharps', '6 sharps or 6 flats', '5 flats', '4 flats', '3 flats', '2 flats', '1 flat'];
const ring = (p: { doc: any }, r: string): string[] => [...p.doc.querySelectorAll(`#wheel g.seg.${r}`)].map((g: any) => accessibleName(g));
const twelve = (f: (k: number) => string): string[] => [...Array(12).keys()].map(f);

test('1224.1 the rule table is the one the explorer says (the sixth seat names both spellings, words everywhere): the explorer, the diminished explorer and a key progression wheel read the same twelve major and twelve minor names', () => {
  for (const f of ['circle_of_fifths/resources/html/circle_of_fifths.html', 'chord_progressions/resources/html/progression_on_the_wheel.html']) {
    const p = open(page(f)); const major = ring(p, 'major');
    assert.deepEqual(major.map((n, k) => n.replace(`, ${COUNT[k]}`, '')), MAJOR, f); assert.deepEqual(ring(p, 'minor').map((n) => n.split(',')[0]), MINOR, f);
  }
});

test('1224.2 neighbours: every major seat is words with both spellings at six and its count words; every minor seat is words with both spellings at six', () => {
  const p = open(EX('neighbours'));
  assert.deepEqual(ring(p, 'major'), twelve((k) => `${MAJOR[k]}, ${COUNT[k]}`)); assert.deepEqual(ring(p, 'minor'), MINOR); assert.deepEqual(p.errors, []);
});

test('1224.3 hear the distance: the sixth seat names G flat as well as F sharp, the minor seats say their major in the same words', () => {
  const p = open(EX('hear_distance'));
  assert.deepEqual(ring(p, 'major'), twelve((k) => `${MAJOR[k]}, ${COUNT[k]}`)); assert.deepEqual(ring(p, 'minor'), twelve((k) => `${MINOR[k]}, the relative minor of ${MAJOR[k]}`)); assert.deepEqual(p.errors, []);
});

test('1224.4 signature to key: words before an answer (no count: the count would be the answer), both spellings at six on both rings', () => {
  const p = open(EX('signature_to_key'));
  assert.deepEqual(ring(p, 'major'), MAJOR); assert.deepEqual(ring(p, 'minor'), MINOR); assert.deepEqual(p.errors, []);
});

test('1224.5 signature counts: the major seats say words (both spellings at six) with their count state, the minor seats words', () => {
  const p = open(EX('signature_counts'));
  assert.deepEqual(ring(p, 'major'), twelve((k) => `${MAJOR[k]}, empty count${k === 0 ? ', lit' : ''}`)); assert.deepEqual(ring(p, 'minor'), MINOR); assert.deepEqual(p.errors, []);
  // a counted key says its count in words: tap E flat (seat 9), then the count 3 flats
  p.doc.querySelector('#wheel g.seg.major[data-sector="9"]').dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); p.doc.getElementById('count-f3').dispatchEvent(new p.win.MouseEvent('click', { bubbles: true }));
  assert.equal(ring(p, 'major')[9], 'E flat major, 3 flats'); assert.equal(ring(p, 'major')[0].replace(', lit', ''), 'C major, empty count'); assert.deepEqual(p.errors, []);
});

test('1224.6 inner ring: the major seats say words and their count, an empty inner seat says which major it is under, in words with both spellings at six', () => {
  const p = open(EX('inner_ring'));
  assert.deepEqual(ring(p, 'major'), twelve((k) => `${MAJOR[k]}, ${COUNT[k]}`)); assert.deepEqual(ring(p, 'minor'), twelve((k) => `Empty slot under ${MAJOR[k]}${k === 0 ? ', lit' : ''}`)); assert.deepEqual(p.errors, []);
});

test('1224.7 augmented ring: words on both rings, both spellings at six (the slash form is gone from what a screen reader says)', () => {
  const p = open(EX('augmented_ring'));
  assert.deepEqual(ring(p, 'major'), twelve((k) => `${MAJOR[k]}${k === 0 ? ', in the chord' : ''}, ${COUNT[k]}`)); assert.deepEqual(ring(p, 'minor'), MINOR); assert.deepEqual(p.errors, []);
});

test('1224.8 outer ring: an empty slot still says its o\'clock; a placed key says its words (both spellings at six once the climb gets there)', () => {
  const p = open(EX('outer_ring'));
  assert.equal(ring(p, 'major')[6], "Empty slot at six o'clock"); assert.equal(ring(p, 'major')[0], 'C major');
  for (let k = 1; k <= 6; k++) p.doc.getElementById(`tile-${k}`).dispatchEvent(new p.win.MouseEvent('click', { bubbles: true }));   // the bank's tiles: tile k goes into the slot asked
  assert.deepEqual(ring(p, 'major').slice(0, 7), MAJOR.slice(0, 7)); assert.equal(ring(p, 'minor')[3], 'Inner ring, empty'); assert.deepEqual(p.errors, []);
});

test('1224.9 the free progression wheel has the naming hook: every seat is an image (no button, no tab stop) that points at a hidden span with its words and its count; the other four progression wheels are as they were (buttons)', () => {
  const p = open(FREE()); const segs = [...p.doc.querySelectorAll('#wheel g.seg:not(.aug)')];   // 2026-12-20-1226: the grey third ring (g.seg.aug) is a picture, not a seat
  assert.equal(segs.length, 24);
  for (const g of segs) { assert.equal(g.getAttribute('role'), 'img', 'a named image'); assert.equal(g.getAttribute('tabindex'), null, 'not a tab stop'); assert.ok(g.getAttribute('aria-labelledby'), 'points at its words'); assert.equal(g.getAttribute('aria-label'), null, 'no aria-label (a tooltip in some browsers)'); }
  assert.deepEqual(ring(p, 'major'), twelve((k) => `${MAJOR[k]}, ${COUNT[k]}`)); assert.deepEqual(ring(p, 'minor'), MINOR); assert.deepEqual(p.errors, []);
  const keyed = open(page('chord_progressions/resources/html/progression_on_the_wheel.html')); assert.ok([...keyed.doc.querySelectorAll('#wheel g.seg:not(.aug)')].every((g: any) => g.getAttribute('role') === 'button'));   // 2026-12-20-1226: not the grey third ring
});

test('1224.10 ONE shared function, not seven copies: the exercise core carries exSeatWords and exSeatCountWords, the pages call them, and no exercise page builds a seat name from the glyph helpers any more', () => {
  for (const n of ['neighbours', 'hear_distance', 'signature_to_key', 'signature_counts', 'inner_ring', 'augmented_ring', 'outer_ring']) {
    const h = EX(n); assert.equal(h.split('function exSeatWords(').length, 2, `${n}: the function once`); assert.ok(h.includes('exSeatWords('), n);
    for (const bad of ['ciName(6, false) + " or " + ciName(6, true)', 'ciMinorName(6, false) + " or "', 'rgMajorTitle(k) + (foundNow', 'seatNames.say(segs.major[k], ciKeyTitle(k, false)', 'seatNames.say(segs.minor[k], ciMinorTitle(k, false))', 'ciKeyTitle(k, false) + (segs.major[k].querySelector']) assert.equal(h.includes(bad), false, `${n}: still builds a name from the glyphs: ${bad}`);
  }
});

test('1224.11 the visible text did not move: the seats still print glyphs (F♯ and G♭, D♭, E♭m ...) in the neighbours exercise, and the registry knows the step (its undo gives back the page as 1223 left it)', () => {
  const p = open(EX('neighbours')); const printed = [...p.doc.querySelectorAll('#wheel g.seg.major text.name')].map((t: any) => t.textContent).join(' ');
  assert.match(printed, /F♯/); assert.match(printed, /G♭/); assert.match(printed, /D♭/);
  assert.ok(UNDO_STEPS.some((s) => s.id === '1224'), 'registered'); const back = undoAll(EX('neighbours')); assert.equal(back.includes('function exSeatWords('), false, 'the registry takes the new function back');
});

test('1224.12 the undo is exact: every page it takes back is, byte for byte, the page 1223 left (SHA-256 recorded from music-theory 3b93620)', () => {
  const before = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'test-support/wheel-before-1224-shas.json'), 'utf8')) as Record<string, string>;
  assert.equal(Object.keys(before).length, 9);
  for (const [name, want] of Object.entries(before)) {
    const f = [`circle_of_fifths/resources/html/${name}`, `chord_progressions/resources/html/${name}`].find((x) => fs.existsSync(pagePath(path.join(VAULT, x))))!;
    const now = page(f), back = undoThrough(now, '1224'); const sha = crypto.createHash('sha256').update(back).digest('hex').slice(0, 16);
    assert.equal(sha, want, `${name}: the 1224 undo restores the 1223 page`); assert.notEqual(back, now, `${name}: it really changed`);
  }
});
