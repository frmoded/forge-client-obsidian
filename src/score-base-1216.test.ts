// 2026-12-19-1216 (score widget step 1b-3, DELIBERATE byte change): the score block gets `base()`, the empty treble staff (the five lines and the clef), and the circle core stops writing its own: `ciStaffBase` is gone, `ciDrawSignature` and the block's
// own `drawStaff` start from `base()`. The reason on the SHA rows of the pages that move: "the staff base is one statement" (the two statements that drew the lines and the clef were written twice: in `drawStaff` and in `ciStaffBase`).
// What this test holds: the block says what `base()` is, the staff base is written once, `ciStaffBase` is nowhere; and NOTHING ELSE moved: every one of the 14 staff pages is, outside its two shared blocks and with the call written `base()`, what it was at
// client 0adfe773 / vault 6c0965c (0.11.212), and the staff markup each page draws (the first render, `drawStaff` for a scale with ledger lines, `ciDrawSignature` for 12 sectors x both spellings and a label) hashes to what it was.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { scoreViewTemplate } from '../scripts/dev/gadget-template-core.mjs';
import { callSites, regionsRemoved, sha256, staffTranscript } from './test-support/staff-facts-1216.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';   // 2026-12-20-1219: the older pages come from the undo registry (src/test-support/page-undo-registry.ts), not from a chain of undoNNNN helpers
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const TEMPLATES = path.join(ROOT, 'scripts/dev/templates');
const PATHS: Record<string, string> = {
  circle_exercise_key_to_signature: 'circle_of_fifths', circle_exercise_signature_counts: 'circle_of_fifths', circle_exercise_signature_to_key: 'circle_of_fifths', circle_of_fifths: 'circle_of_fifths', circle_of_fifths_with_diminished: 'circle_of_fifths',
  triad_build_a_triad: 'triads', triad_build_the_triads_of_a_key: 'triads', tune_shifter: 'music_instruments',
  scale_build_major: 'scales', scale_build_modes_and_minor: 'scales', scale_build_natural_minor: 'scales', scale_build_other_scales: 'scales', scale_ear_build_the_scale: 'scales', scale_player: 'scales',
};
const rawOf = (name: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, PATHS[name], 'resources/html', `${name}.html`)), 'utf8');
const pageOf = (name: string): string => undoTo(rawOf(name), '1216');   // the page as 1216 left it (every later step taken back by the registry)
/** The six pages that carry the circle staff block (the ones that lose `ciStaffBase`), the other seven pages with the scale view, and tune_shifter (neither block). */
const CIRCLE_PAGES = ['circle_exercise_key_to_signature', 'circle_exercise_signature_counts', 'circle_exercise_signature_to_key', 'circle_of_fifths', 'circle_of_fifths_with_diminished', 'triad_build_the_triads_of_a_key'];
const BLOCK_ONLY = ['scale_build_major', 'scale_build_modes_and_minor', 'scale_build_natural_minor', 'scale_build_other_scales', 'scale_ear_build_the_scale', 'scale_player', 'triad_build_a_triad'];
/** The 14 pages at client 0adfe773 / vault 6c0965c: bytes, the page outside its shared blocks (calls written `base()`), the number of calls to the staff base outside the blocks, and the staff transcript. */
const BEFORE: Record<string, { bytes: number; outside: string; calls: number; transcript: string }> = {
  circle_exercise_key_to_signature: { bytes: 47825, outside: '734af9a3046fe190', calls: 2, transcript: 'e08a0e493f2c7931' },
  circle_exercise_signature_counts: { bytes: 64553, outside: '9944f50abd8f3fde', calls: 1, transcript: '7c79b85be798c994' },
  circle_exercise_signature_to_key: { bytes: 52962, outside: 'dacc501490ec924a', calls: 0, transcript: '9c01c4ed29903486' },
  circle_of_fifths: { bytes: 64756, outside: '0418d1a925eaa2d8', calls: 1, transcript: 'a0b8de3bcc2268fd' },
  circle_of_fifths_with_diminished: { bytes: 72736, outside: '2bedc7e45b895b42', calls: 1, transcript: 'a0b8de3bcc2268fd' },
  scale_build_major: { bytes: 54611, outside: '647908845bc467b6', calls: 0, transcript: 'b2c83ae9eac2008d' },
  scale_build_modes_and_minor: { bytes: 57045, outside: 'f6fec5b0793918aa', calls: 0, transcript: '2a2c68557a11cdaa' },
  scale_build_natural_minor: { bytes: 54627, outside: '36f6f5a66d0af883', calls: 0, transcript: 'b2c83ae9eac2008d' },
  scale_build_other_scales: { bytes: 57028, outside: '9094a7c31e68a28e', calls: 0, transcript: '3c600762b230d4ab' },
  scale_ear_build_the_scale: { bytes: 57008, outside: 'ae3a484055dfe102', calls: 0, transcript: '2a2c68557a11cdaa' },
  scale_player: { bytes: 37754, outside: '7221ab31ec9cdc24', calls: 0, transcript: 'b4b5043d1c8321dd' },
  triad_build_a_triad: { bytes: 38730, outside: 'dfbc6744c97da844', calls: 0, transcript: 'f41886648b5491b3' },
  triad_build_the_triads_of_a_key: { bytes: 52072, outside: 'f2e513cbfac39add', calls: 1, transcript: 'a0b8de3bcc2268fd' },
  tune_shifter: { bytes: 33360, outside: '0e943b1a45edc1eb', calls: 0, transcript: '8dcdfa2f5f5cb279' },
};
const sixteen = (s: string): string => sha256(s).slice(0, 16);

test('1216.1 the block defines base() ONCE and says what it is in its header; the lines and the clef are drawn by that one statement', () => {
  const b = scoreViewTemplate();
  assert.equal(b.split('function base()').length, 2, 'base() is defined once');
  assert.match(b, /^  \/\/ base\(\) \(1216\): the empty treble staff/m, 'the header documents it');
  assert.equal(b.split('line("staffline"').length, 2, 'the staff lines are drawn in one place');
  assert.equal(b.split('"translate(" + STYLE.clefX').length, 2, 'the clef is placed in one place');
  const draw = b.slice(b.indexOf('function drawStaff'), b.indexOf('  // ==== scale view END'));
  assert.match(draw, /^function drawStaff\(notes, midis\) \{\n    base\(\);\n/, 'drawStaff starts from base()');
  assert.doesNotMatch(draw, /"staffline"|CLEF_D/, 'drawStaff no longer draws the lines or the clef itself');
});

test('1216.2 ciStaffBase is nowhere: not in the circle core, the templates, the generators or any of the 14 pages; ciDrawSignature starts from base()', () => {
  // 2026-12-22-1228: circle-staff-view.js is gone (its ciDrawSignature is the score block's signature(), which starts from base(): src/score-signature-1228.test.ts); the block is what is checked here
  const core = scoreViewTemplate();
  assert.doesNotMatch(core, /ciStaffBase/); assert.match(core, /function signature\(sig, label\) \{\n    base\(\);\n/);
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(TEMPLATES)) assert.ok(!/ciStaffBase/.test(fs.readFileSync(f, 'utf8')), `${path.relative(ROOT, f)} still names ciStaffBase`);
  for (const n of Object.keys(PATHS)) assert.ok(!/ciStaffBase/.test(pageOf(n)), `${n} still names ciStaffBase`);
  for (const n of [...CIRCLE_PAGES, ...BLOCK_ONLY]) assert.equal(pageOf(n).split('function base()').length, 2, `${n} defines base() once`);
  assert.equal(pageOf('tune_shifter').includes('function base()'), false, 'tune_shifter carries no block and gets no base()');
});

test('1216.3 NOTHING ELSE moved: outside its shared blocks (calls written base()) every one of the 14 pages is what it was, with the same number of calls; tune_shifter is byte for byte what it was', () => {
  for (const n of Object.keys(BEFORE)) {
    const h = pageOf(n);
    assert.equal(sixteen(regionsRemoved(h)), BEFORE[n].outside, `${n}: the page outside its shared blocks moved`);
    assert.equal(callSites(h), BEFORE[n].calls, `${n}: calls to the staff base`);
  }
  assert.equal(Buffer.byteLength(pageOf('tune_shifter')), BEFORE.tune_shifter.bytes);
});

/** The 13 block pages after the change (bytes): the block is 230 B bigger in every page (base() and its header line, less the two statements drawStaff no longer repeats); the six circle pages also lose ciStaffBase. */
const AFTER_BYTES: Record<string, number> = { circle_exercise_key_to_signature: 47647, circle_exercise_signature_counts: 64382, circle_exercise_signature_to_key: 52798, circle_of_fifths: 64585, circle_of_fifths_with_diminished: 72565, scale_build_major: 54841, scale_build_modes_and_minor: 57275, scale_build_natural_minor: 54857, scale_build_other_scales: 57258, scale_ear_build_the_scale: 57238, scale_player: 37984, triad_build_a_triad: 38960, triad_build_the_triads_of_a_key: 51901 };
const BLOCK_GROWTH = 230;
test('1216.4 the 13 block pages change their bytes (the reason: the staff base is one statement): the seven that only carry the scale view GROW by the block (230 B), the six circle pages shrink by what ciStaffBase cost less that 230 B', () => {
  for (const n of [...CIRCLE_PAGES, ...BLOCK_ONLY]) assert.equal(Buffer.byteLength(pageOf(n)), AFTER_BYTES[n], `${n}: bytes`);
  for (const n of BLOCK_ONLY) assert.equal(AFTER_BYTES[n] - BEFORE[n].bytes, BLOCK_GROWTH, `${n}: grows by the block alone`);
  for (const n of CIRCLE_PAGES) assert.ok(BEFORE[n].bytes - AFTER_BYTES[n] > 0 && BEFORE[n].bytes - AFTER_BYTES[n] < 200, `${n}: saves ${BEFORE[n].bytes - AFTER_BYTES[n]} B (ciStaffBase less the block's growth)`);
  assert.equal(Buffer.byteLength(fs.readFileSync(path.join(ROOT, 'src/test-support/score-view-before-1217.txt'), 'utf8')) - 5373, BLOCK_GROWTH, 'the block was 5,373 B (1209) and was 5,603 B when 1216 shipped (the fixture that 1217 keeps)');
});

test('1216.5 NO HARM: the staff markup of every page (first render, drawStaff with ledger lines above and below, ciDrawSignature for 12 sectors x both spellings and a label) hashes to what it was', () => {
  for (const n of Object.keys(BEFORE)) {
    const t = staffTranscript(pageOf(n)); assert.deepEqual(t.errors, [], `${n}: console errors`);
    assert.equal(sixteen(JSON.stringify(t.steps)), BEFORE[n].transcript, `${n}: the staff markup moved`);
  }
});

/** The 13 block pages at client 0adfe773 / vault 6c0965c: SHA-256 of the whole file, first 16 hex digits. */
const BEFORE_WHOLE: Record<string, string> = {
  circle_exercise_key_to_signature: '92a74f4f2ca3ca01',
  circle_exercise_signature_counts: '53852848261821a9',
  circle_exercise_signature_to_key: '62faf268752531c9',
  circle_of_fifths: '08e998f1c3715feb',
  circle_of_fifths_with_diminished: '3490a43039819ef9',
  triad_build_a_triad: 'f6f925d31fdafb1c',
  triad_build_the_triads_of_a_key: '4469de006a6f2678',
  scale_build_major: 'a457e762a7a7ecb2',
  scale_build_modes_and_minor: '770bb11ad139590c',
  scale_build_natural_minor: '0712d1f15709651d',
  scale_build_other_scales: 'c934141ac1c63f06',
  scale_ear_build_the_scale: '06d1aef6985d68e5',
  scale_player: '44fa6d370c141d44',
};
test('1216.6 the undo the older tests use is exact: every one of the 13 pages with 1216 taken back is the page as music-theory 6c0965c shipped it, byte for byte (SHA-256 of the whole file)', () => {
  for (const [n, want] of Object.entries(BEFORE_WHOLE)) assert.equal(sixteen(undoThrough(rawOf(n), '1216')), want, `${n}: undo1216 does not give the pre-1216 page`);
  assert.equal(undoThrough(rawOf('tune_shifter'), '1216'), pageOf('tune_shifter'), 'a page with neither block is left alone');
});
