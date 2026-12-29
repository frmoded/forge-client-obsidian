// 2026-12-19-1217 (score widget step 1b-4, DELIBERATE byte change): the score block gets `heads(notes, midis, x, parent, cls, slots)`, the heads of one chord (ledger lines, the head, and for the builder its data-slot and the accidental beside it),
// and the two triad pages call it: the builder's `drawBuilt` loop and the chord loop of triads of a key are gone. The reason on the SHA rows: "the head loop is one statement" (13 rows: the block is in 13 pages).
// What this test holds: the block says what heads() is and the two triad pages no longer draw a head, a ledger line or an accidental of their own; and NOTHING ELSE moved: with 1217 taken back (undo1217, exact) all 13 pages are the pages of
// client 24a19d10 / vault f2c28f3c (0.11.213); the staff markup each page draws (every draw the pages offer, and a scripted walk of each triad page: clicks, answers, the keyboard, solved and given-up looks) hashes to what it was.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { scoreViewTemplate } from '../scripts/dev/gadget-template-core.mjs';
import { regionsRemoved, sha256, staffTranscript } from './test-support/staff-facts-1216.ts';
import { builderWalk, keyWalk, walkSha } from './test-support/triad-walk-1217.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';   // 2026-12-20-1219: the older pages come from the undo registry (src/test-support/page-undo-registry.ts), not from a chain of undoNNNN helpers
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const PATHS: Record<string, string> = {
  circle_exercise_key_to_signature: 'circle_of_fifths', circle_exercise_signature_counts: 'circle_of_fifths', circle_exercise_signature_to_key: 'circle_of_fifths', circle_of_fifths: 'circle_of_fifths', circle_of_fifths_with_diminished: 'circle_of_fifths',
  triad_build_a_triad: 'triads', triad_build_the_triads_of_a_key: 'triads',
  scale_build_major: 'scales', scale_build_modes_and_minor: 'scales', scale_build_natural_minor: 'scales', scale_build_other_scales: 'scales', scale_ear_build_the_scale: 'scales', scale_player: 'scales',
};
const rawOf = (name: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, PATHS[name], 'resources/html', `${name}.html`)), 'utf8');
const pageOf = (name: string): string => undoTo(rawOf(name), '1217');   // 2026-12-19-1218: these tests describe the pages as 1217 left them: read with 1218 taken back
const TRIADS = ['triad_build_a_triad', 'triad_build_the_triads_of_a_key'];
const OTHERS = Object.keys(PATHS).filter((n) => !TRIADS.includes(n));
/** The 13 pages at client 24a19d10 / vault f2c28f3c: bytes, SHA-256 of the whole file and of the page outside its shared blocks, the staff transcript and (triad pages) the scripted walk (first 16 hex digits). */
const BEFORE: Record<string, { bytes: number; whole: string; outside: string; transcript: string; walk: string | null }> = {
  circle_exercise_key_to_signature: { bytes: 47647, whole: '15cbd4031e5ea540', outside: '734af9a3046fe190', transcript: 'e08a0e493f2c7931', walk: null },
  circle_exercise_signature_counts: { bytes: 64382, whole: '546fe243a5a80603', outside: '9944f50abd8f3fde', transcript: '7c79b85be798c994', walk: null },
  circle_exercise_signature_to_key: { bytes: 52798, whole: 'cbac86f9688c584f', outside: 'dacc501490ec924a', transcript: '9c01c4ed29903486', walk: null },
  circle_of_fifths: { bytes: 64585, whole: '00d6f5607664e205', outside: '0418d1a925eaa2d8', transcript: 'a0b8de3bcc2268fd', walk: null },
  circle_of_fifths_with_diminished: { bytes: 72565, whole: '89d3d05cb57f117b', outside: '2bedc7e45b895b42', transcript: 'a0b8de3bcc2268fd', walk: null },
  scale_build_major: { bytes: 54841, whole: 'c1eb7953114b2b84', outside: '647908845bc467b6', transcript: 'b2c83ae9eac2008d', walk: null },
  scale_build_modes_and_minor: { bytes: 57275, whole: '174bf2e0d94a0c96', outside: 'f6fec5b0793918aa', transcript: '2a2c68557a11cdaa', walk: null },
  scale_build_natural_minor: { bytes: 54857, whole: 'ba4f3e6739dde603', outside: '36f6f5a66d0af883', transcript: 'b2c83ae9eac2008d', walk: null },
  scale_build_other_scales: { bytes: 57258, whole: 'c2c5dc413f20d0ae', outside: '9094a7c31e68a28e', transcript: '3c600762b230d4ab', walk: null },
  scale_ear_build_the_scale: { bytes: 57238, whole: 'd9f18ef1e1797110', outside: 'ae3a484055dfe102', transcript: '2a2c68557a11cdaa', walk: null },
  scale_player: { bytes: 37984, whole: 'c54e6d65b1138edf', outside: '7221ab31ec9cdc24', transcript: 'b4b5043d1c8321dd', walk: null },
  triad_build_a_triad: { bytes: 38960, whole: '072634a58ce89aba', outside: 'dfbc6744c97da844', transcript: 'f41886648b5491b3', walk: '31d99f52d7dcb230' },
  triad_build_the_triads_of_a_key: { bytes: 51901, whole: 'ef1b41aee9970937', outside: 'f2e513cbfac39add', transcript: 'a0b8de3bcc2268fd', walk: '394eb7cc6fe3931f' },
};
const sixteen = (s: string): string => sha256(s).slice(0, 16);

test('1217.1 the block defines heads() ONCE and says what it is in its header; the two triad pages draw no head, ledger line or accidental of their own and call it once', () => {
  const b = scoreViewTemplate();
  assert.equal(b.split('function heads(').length, 2, 'heads() is defined once');
  assert.match(b, /^  \/\/ heads\(notes, midis, x, parent, cls, slots, shape\) \(1217\): /m, 'the header documents it');
  for (const n of TRIADS) {
    const outside = regionsRemoved(pageOf(n));
    assert.equal(outside.split('heads(').length, 2, `${n}: calls heads() once`);
    assert.doesNotMatch(outside, /el\("ellipse"|"ledger"|ledgersOf\(/, `${n}: no head or ledger line of its own`);
    assert.doesNotMatch(outside, /"class": "acc"/, `${n}: no accidental of its own`);
  }
});

test('1217.2 NOTHING ELSE moved: with 1217 taken back every one of the 13 pages is the page as vault f2c28f3c shipped it, byte for byte (SHA-256 of the whole file); the 11 pages that call nothing differ by the block alone', () => {
  for (const n of Object.keys(PATHS)) assert.equal(sixteen(undoThrough(rawOf(n), '1217')), BEFORE[n].whole, `${n}: undo1217 does not give the pre-1217 page`);
  for (const n of OTHERS) assert.equal(sixteen(regionsRemoved(pageOf(n))), BEFORE[n].outside, `${n}: the page outside its shared blocks moved`);
});

/** The 13 pages after the change (bytes). */
const AFTER_BYTES: Record<string, number> = {
  circle_exercise_key_to_signature: 48740,
  circle_exercise_signature_counts: 65475,
  circle_exercise_signature_to_key: 53891,
  circle_of_fifths: 65678,
  circle_of_fifths_with_diminished: 73658,
  scale_build_major: 55934,
  scale_build_modes_and_minor: 58368,
  scale_build_natural_minor: 55950,
  scale_build_other_scales: 58351,
  scale_ear_build_the_scale: 58331,
  scale_player: 39077,
  triad_build_a_triad: 39422,
  triad_build_the_triads_of_a_key: 52561,
};
test('1217.3 the byte table (the reason: the head loop is one statement): the block grows by the same number of bytes in every page; the two triad pages lose their own loops on top of that', () => {
  const growth = Buffer.byteLength(fs.readFileSync(path.join(ROOT, 'src/test-support/score-view-before-1228.txt'), 'utf8')) - 5603;   // 2026-12-22-1228: the block as 1217 left it (6,696 B) is kept as a text file; the template has grown since
  assert.ok(growth > 0, 'the block grows by heads()');
  for (const n of Object.keys(PATHS)) assert.equal(Buffer.byteLength(pageOf(n)), AFTER_BYTES[n], `${n}: bytes`);
  for (const n of OTHERS) assert.equal(AFTER_BYTES[n] - BEFORE[n].bytes, growth, `${n}: grows by the block alone`);
  for (const n of TRIADS) assert.ok(AFTER_BYTES[n] - BEFORE[n].bytes < growth, `${n}: grows by less than the block (its own loop is gone)`);
});

test('1217.4 NO HARM: the staff markup of all 13 pages hashes to what it was, and so does a scripted walk of each triad page (builder: every letter and every sharp or flat on every slot, Check until given up, a solved triad; triads of a key: every chord by click and keyboard, every answer, four keys)', () => {
  for (const n of Object.keys(PATHS)) { const t = staffTranscript(pageOf(n)); assert.deepEqual(t.errors, [], `${n}: errors`); assert.equal(sixteen(JSON.stringify(t.steps)), BEFORE[n].transcript, `${n}: the staff markup moved`); }
  const b = builderWalk(pageOf('triad_build_a_triad')), k = keyWalk(pageOf('triad_build_the_triads_of_a_key'));
  assert.deepEqual([...b.errors, ...k.errors], [], 'errors in the walks');
  assert.ok(b.steps.length >= 91 && k.steps.length >= 121, 'the walks are as long as they were');
  assert.equal(walkSha(b.steps), BEFORE.triad_build_a_triad.walk, 'the builder walk moved');
  assert.equal(walkSha(k.steps), BEFORE.triad_build_the_triads_of_a_key.walk, 'the key walk moved');
});
