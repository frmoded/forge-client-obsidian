// 2026-12-22-1228 (score widget step 3, DELIBERATE byte change): the circle's staff view moves onto the score block. The block gets `signature(sig, label)` (base(), then each mark of a key signature after the clef, and the staff's text for a screen reader)
// and `sigWords(sig)` (the marks in words); `scripts/dev/templates/circle/circle-staff-view.js`, its placeholder `@@CIRCLE_STAFF@@` and the `circle staff` block in six pages are gone; the four call sites (the explorer, the with-diminished page,
// the signature-to-key exercise, triads of a key) call the block with the circle core's `ciSignature`. The reason on the SHA rows: "the circle staff view is the score block's signature()" (the 13 pages carry the block).
// What this test holds: the block says what signature() is, nothing in the templates, the generators or the 13 pages names circle-staff-view, CIRCLE_STAFF or ciDrawSignature any more; and NOTHING ELSE moved: with 1228 taken back (undo1228, exact) all 13 pages are the pages
// of client 151b8781 / vault 515ea30 (0.11.223), the page outside its shared blocks is the same bytes (the call sites aside), and the staff markup each page draws (the first render, drawStaff, 12 sectors x both spellings with and without a label)
// and a scripted walk of each triad page hash to what they were.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { scoreViewTemplate } from '../scripts/dev/gadget-template-core.mjs';
import { regionsRemoved, sha256, staffTranscript } from './test-support/staff-facts-1216.ts';
import { builderWalk, keyWalk, walkSha } from './test-support/triad-walk-1217.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const TEMPLATES = path.join(ROOT, 'scripts/dev/templates');
const PATHS: Record<string, string> = {
  circle_exercise_key_to_signature: 'circle_of_fifths', circle_exercise_signature_counts: 'circle_of_fifths', circle_exercise_signature_to_key: 'circle_of_fifths', circle_of_fifths: 'circle_of_fifths', circle_of_fifths_with_diminished: 'circle_of_fifths',
  triad_build_a_triad: 'triads', triad_build_the_triads_of_a_key: 'triads',
  scale_build_major: 'scales', scale_build_modes_and_minor: 'scales', scale_build_natural_minor: 'scales', scale_build_other_scales: 'scales', scale_ear_build_the_scale: 'scales', scale_player: 'scales',
};
const rawOf = (name: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, PATHS[name], 'resources/html', `${name}.html`)), 'utf8');
const CIRCLE_STAFF_PAGES = ['circle_exercise_key_to_signature', 'circle_exercise_signature_counts', 'circle_exercise_signature_to_key', 'circle_of_fifths', 'circle_of_fifths_with_diminished', 'triad_build_the_triads_of_a_key'];   // the six that carried the circle staff block
const CALL_SITES: Record<string, number> = { circle_of_fifths: 1, circle_of_fifths_with_diminished: 1, circle_exercise_signature_to_key: 1, triad_build_the_triads_of_a_key: 1 };                                        // pages that call signature() outside the block
const sixteen = (s: string): string => sha256(s).slice(0, 16);
/** The 13 pages at client 151b8781 / vault 515ea30 (0.11.223): bytes, SHA-256 of the whole file and of the page outside its shared blocks, the staff transcript and (triad pages) the scripted walk (first 16 hex digits). */
const BEFORE: Record<string, { bytes: number; whole: string; outside: string; transcript: string; walk: string | null }> = {
  circle_exercise_key_to_signature: { bytes: 55524, whole: 'faaa7c8d2e64a714', outside: 'd1849b852a08beb3', transcript: 'e08a0e493f2c7931', walk: null },
  circle_exercise_signature_counts: { bytes: 72290, whole: 'd288db16bab83bec', outside: 'fa756eafc62a3170', transcript: '7c79b85be798c994', walk: null },
  circle_exercise_signature_to_key: { bytes: 60604, whole: '608c17ac7be3c3ec', outside: '395e8355c336f401', transcript: '9c01c4ed29903486', walk: null },
  circle_of_fifths: { bytes: 71823, whole: '9f27b00882a70077', outside: 'd57e9b96fec37775', transcript: 'a0b8de3bcc2268fd', walk: null },
  circle_of_fifths_with_diminished: { bytes: 79803, whole: 'd254ff89ca97903a', outside: 'fa041221cf17b399', transcript: 'a0b8de3bcc2268fd', walk: null },
  triad_build_a_triad: { bytes: 46297, whole: '86000d0104ce6cc9', outside: '45bba928dbcf8df4', transcript: 'f41886648b5491b3', walk: '31d99f52d7dcb230' },
  triad_build_the_triads_of_a_key: { bytes: 58736, whole: 'e3a51828a6a6341b', outside: '15857ac0b74711a1', transcript: 'a0b8de3bcc2268fd', walk: '394eb7cc6fe3931f' },
  scale_build_major: { bytes: 62768, whole: '6942189d359ad0d7', outside: '98c7ea34cdca1385', transcript: 'b2c83ae9eac2008d', walk: null },
  scale_build_modes_and_minor: { bytes: 65202, whole: '6c6739de0e0cffca', outside: '64ea87be9bb4389c', transcript: '2a2c68557a11cdaa', walk: null },
  scale_build_natural_minor: { bytes: 62784, whole: 'ce355a7043105d3a', outside: 'ea9ae73cef617503', transcript: 'b2c83ae9eac2008d', walk: null },
  scale_build_other_scales: { bytes: 65185, whole: '178ee2d04383fdfe', outside: '6b28d7963ea9f24f', transcript: '3c600762b230d4ab', walk: null },
  scale_ear_build_the_scale: { bytes: 65165, whole: '0de3534cd557aa28', outside: '550bdfa7c6ed7b80', transcript: '2a2c68557a11cdaa', walk: null },
  scale_player: { bytes: 45911, whole: 'b0cbe5e2e0b4479a', outside: '075643467db382a1', transcript: 'b4b5043d1c8321dd', walk: null },
};

test('1228.1 the block defines signature() and sigWords() ONCE and says what they are in its header; nothing names circle-staff-view, CIRCLE_STAFF or ciDrawSignature any more (templates, generators, the 13 pages); the file is gone', () => {
  const b = scoreViewTemplate();
  assert.equal(b.split('function signature(').length, 2, 'signature() is defined once');
  assert.equal(b.split('function sigWords(').length, 2, 'sigWords() is defined once');
  assert.match(b, /^  \/\/ signature\(sig, label\) \(1228\): /m, 'the header documents it');
  assert.match(b, /function signature\(sig, label\) \{\n    base\(\);\n/, 'signature() starts from base()');
  assert.ok(!fs.existsSync(path.join(TEMPLATES, 'circle/circle-staff-view.js')), 'circle-staff-view.js is gone');
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const sources = [...walk(TEMPLATES), path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), path.join(ROOT, 'scripts/dev/make-triad-gadgets.mjs')];
  for (const f of sources) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /circle-staff-view|CIRCLE_STAFF|ciDrawSignature/, `${path.relative(ROOT, f)} still names the circle staff view`);
  for (const n of Object.keys(PATHS)) {
    const h = rawOf(n);
    assert.doesNotMatch(h, /ciDrawSignature|circle staff (BEGIN|END)/, `${n}: still carries the circle staff block`);
    assert.equal(h.split('function signature(sig, label)').length, 2, `${n}: carries signature() once`);
    assert.equal((regionsRemoved(h).match(/\bsignature\(/g) ?? []).length, CALL_SITES[n] ?? 0, `${n}: calls signature() outside the block as often as it should`);
  }
});

test('1228.2 NOTHING ELSE moved: with 1228 taken back every one of the 13 pages is the page as vault 515ea30 shipped it, byte for byte (SHA-256 of the whole file); outside its shared blocks the nine pages without a call site are the same bytes', () => {
  for (const n of Object.keys(PATHS)) { const was = undoThrough(rawOf(n), '1228'); assert.equal(sixteen(was), BEFORE[n].whole, `${n}: undo1228 does not give the pre-1228 page`); assert.equal(Buffer.byteLength(was), BEFORE[n].bytes, `${n}: bytes`); }
  // the regions are marked where they stood: the circle staff block is gone, so its marker line is put back before the comparison
  const withMarker = (h: string, n: string): string => CIRCLE_STAFF_PAGES.includes(n) ? h.replace('  // <scale view block removed>', '  // <scale view block removed>\n  // <circle staff block removed>') : h;
  for (const n of Object.keys(PATHS)) if (!CALL_SITES[n]) assert.equal(sixteen(withMarker(regionsRemoved(as1228(n)), n)), BEFORE[n].outside, `${n}: the page outside its shared blocks moved`);   // 2026-12-23-1251: read as 1228 left it (1251 changed the staff's line in the markup)
  for (const n of Object.keys(CALL_SITES)) assert.equal(sixteen(regionsRemoved(undoThrough(rawOf(n), '1228'))), BEFORE[n].outside, `${n}: with 1228 taken back the page outside its blocks is what it was`);
});

// 2026-12-22-1232: step 1232 made the triads-of-a-key page's own staff one step taller (its bytes and its staff markup moved by design), so the two tests below read the pages with every step AFTER 1228 that moved them taken back, as the undo registry is for; the table and the hashes still say what 1228 left.
const as1228 = (n: string): string => undoThrough(rawOf(n), '1232');

/** The 13 pages after the change (bytes). */
const AFTER_BYTES: Record<string, number> = {
  circle_exercise_key_to_signature: 55083,
  circle_exercise_signature_counts: 71849,
  circle_exercise_signature_to_key: 60170,
  circle_of_fifths: 71563,
  circle_of_fifths_with_diminished: 79543,
  triad_build_a_triad: 47186,
  triad_build_the_triads_of_a_key: 58302,
  scale_build_major: 63657,
  scale_build_modes_and_minor: 66091,
  scale_build_natural_minor: 63673,
  scale_build_other_scales: 66074,
  scale_ear_build_the_scale: 66054,
  scale_player: 46800,
};
test('1228.3 the byte table (the reason: the circle staff view is the block\'s signature()): the block grows by the same number of bytes in the seven pages that had no circle staff block; the six that had it lose it (and gain the block and a changed call)', () => {
  const player = as1228('scale_player'), a = player.indexOf('  // ==== scale view BEGIN'), block = player.slice(a, player.indexOf('\n', player.indexOf('  // ==== scale view END')));   // 2026-12-23-1251: the block as 1228 left it (the template has grown since)
  const growth = Buffer.byteLength(block) - 6696; assert.equal(Buffer.byteLength(block), 7585);
  assert.ok(growth > 0, 'the block grows by signature() and sigWords()');
  for (const n of Object.keys(PATHS)) assert.equal(Buffer.byteLength(as1228(n)), AFTER_BYTES[n], `${n}: bytes`);
  for (const n of Object.keys(PATHS)) if (!CIRCLE_STAFF_PAGES.includes(n)) assert.equal(AFTER_BYTES[n] - BEFORE[n].bytes, growth, `${n}: grows by the block alone`);
  for (const n of CIRCLE_STAFF_PAGES) assert.ok(AFTER_BYTES[n] - BEFORE[n].bytes < growth, `${n}: grows by less than the block (the circle staff block is gone)`);
});

test('1228.4 NO HARM: the staff markup of all 13 pages hashes to what it was (the first render, drawStaff with ledger lines above and below, hidden and ghost, a key signature for 12 sectors x both spellings with its default text and with a label), and so does a scripted walk of each triad page', () => {
  for (const n of Object.keys(PATHS)) { const t = staffTranscript(as1228(n)); assert.deepEqual(t.errors, [], `${n}: errors`); assert.equal(sixteen(JSON.stringify(t.steps)), BEFORE[n].transcript, `${n}: the staff markup moved`); }
  const b = builderWalk(as1228('triad_build_a_triad')), k = keyWalk(as1228('triad_build_the_triads_of_a_key'));
  assert.deepEqual([...b.errors, ...k.errors], [], 'errors in the walks');
  assert.ok(b.steps.length >= 91 && k.steps.length >= 121, 'the walks are as long as they were');
  assert.equal(walkSha(b.steps), BEFORE.triad_build_a_triad.walk, 'the builder walk moved');
  assert.equal(walkSha(k.steps), BEFORE.triad_build_the_triads_of_a_key.walk, 'the key walk moved');
});
