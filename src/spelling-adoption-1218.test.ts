// 2026-12-19-1218 (score widget step 1b-5, DELIBERATE byte change): the generators include the spelling block (scripts/dev/templates/spelling.js, 1210) in the order scale core, spelling, score view; the scale core, the circle core and the triad ear core
// call it instead of spelling by themselves: `scHeptatonic`, `ciScale`, `ciSignature`, `ciTonic`, `ciMinorTonic`, `ciSigned` and `spellTriad` are calls into spScale, spChord, spSignature, spMajorTonic, spRelativeMinor and spSignedCount, and the visible accidental text
// (`scAccText` in 23 pages, `accText` in 2 triad pages) is ONE function of the block, `spAccText`, whose output is today's (a double sharp is written two sharp signs, driver answer 19) and which is the single place to change if the driver overrides that.
// The reason on the SHA rows: "the spelling rule is one statement". What this test holds: the block is in the 25 pages that spell, and nowhere else; those pages have no spelling code of their own; the table of strings every one of them can show is the table it was
// (letters x accidentals, 12 tonics x 17 scales x up and down, 12 sectors x both spellings, 12 roots x 4 qualities: names, titles, words, signatures, key changes); and NOTHING ELSE moved: with 1218 taken back (undo1218, exact) all 25 pages are the pages of
// client ea5fb87c / vault 5536b068 (0.11.214), byte for byte.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { spellingTemplate, withRegion, withSpelling } from '../scripts/dev/gadget-template-core.mjs';

import { spellingFacts, sha256 } from './test-support/spelling-facts-1218.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';   // 2026-12-20-1219: the older pages come from the undo registry (src/test-support/page-undo-registry.ts), not from a chain of undoNNNN helpers
import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const TEMPLATE = fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/spelling.js'), 'utf8').replace(/\n$/, '');
const DIRS: Record<string, string> = {};
for (const dir of fs.readdirSync(BUNDLE)) { const d = path.join(BUNDLE, dir, 'resources/html'); if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) if (f.endsWith('.html')) DIRS[f.replace(/\.html$/, '')] = dir; }
for (const rel of RETIRED) DIRS[path.posix.basename(rel, '.html')] ??= rel.split('/')[0]!;          // 2026-12-29-1320 (deliberate): the replaced pages are retired; their kept copies are held to the same standard
const rawOf = (name: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, DIRS[name], 'resources/html', `${name}.html`)), 'utf8');
const pageOf = (name: string): string => undoTo(rawOf(name), '1218');   // the page as 1218 left it (a later byte-changing step is taken back by the registry)
const sixteen = (s: string): string => sha256(s).slice(0, 16);
const regionOf = (html: string, name: string): string | null => { const a = html.indexOf(`  // ==== ${name} BEGIN`), e = html.indexOf(`  // ==== ${name} END`); return a < 0 ? null : html.slice(a, html.indexOf('\n', e)); };

/** The 25 pages that spell (every page that inlines the scale core or the triad ear core): bytes and whole-file SHA-256 as vault 5536b068 shipped them, and the table of strings each can show (area: number of strings and a hash). */
const BEFORE: Record<string, { bytes: number; whole: string; facts: Record<string, string> }> = {
  circle_exercise_augmented_ring: { bytes: 65833, whole: '4b2e6034fb85d94b', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_exercise_hear_distance: { bytes: 65268, whole: 'ff21edd225a7fec5', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_exercise_inner_ring: { bytes: 56665, whole: '56614c371a80dc4d', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_exercise_key_to_signature: { bytes: 48740, whole: '39b994cbe3a147c8', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_exercise_neighbours: { bytes: 45606, whole: '13acbfe6810f01c9', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_exercise_outer_ring: { bytes: 58085, whole: 'c36ce5023a8b8fb1', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_exercise_signature_counts: { bytes: 65475, whole: '2b53196d748b4974', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_exercise_signature_to_key: { bytes: 53891, whole: '95008d7a0165d0a1', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_of_fifths: { bytes: 65678, whole: 'f0c78d18e59dae5f', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  circle_of_fifths_with_diminished: { bytes: 73658, whole: '7b23779b7b866757', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  progression_cadences_on_the_wheel: { bytes: 83057, whole: '5fdf00625a53c3ab', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  progression_free_on_the_wheel: { bytes: 83987, whole: 'c66f981e08ccc69e', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  progression_jobs_on_the_wheel: { bytes: 83345, whole: 'ec51abb2da10fcd5', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  progression_on_the_wheel: { bytes: 83477, whole: 'd52eb9ddf7b8e8d5', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  progression_play_and_reorder: { bytes: 84440, whole: '77ec046614313f77', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  scale_build_major: { bytes: 55934, whole: '21803dd86749e6ad', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b'} },
  scale_build_modes_and_minor: { bytes: 58368, whole: 'd09d4fcf7b93df00', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b'} },
  scale_build_natural_minor: { bytes: 55950, whole: '6281aed5fe2c79d7', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b'} },
  scale_build_other_scales: { bytes: 58351, whole: 'a1b1fc653b6de580', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b'} },
  scale_ear_build_the_scale: { bytes: 58331, whole: '9b1b67534ea53a97', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b'} },
  scale_ear_name_the_scale: { bytes: 40976, whole: 'a64b980ca6a036da', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b'} },
  scale_player: { bytes: 39077, whole: '73e92cc15f3530e7', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b'} },
  triad_build_a_triad: { bytes: 39422, whole: '57dae49c2b5e5487', facts: {'notes': '35:125f6b2264ea58c5', 'triads': '48:813eaadc168b355b'} },
  triad_build_the_triads_of_a_key: { bytes: 52561, whole: 'da8022bf7f4f2d27', facts: {'notes': '35:125f6b2264ea58c5', 'scales': '408:206105f25a2e4e7b', 'scaleTitles': '204:6806e5ec2f56540b', 'circle': '24:48e45c8be7324cab', 'changes': '24:8a0f07e66735440d'} },
  triad_ear_name_the_triad: { bytes: 26660, whole: '834dcf57fb93a066', facts: {'notes': '35:125f6b2264ea58c5', 'triads': '48:813eaadc168b355b'} },
};
const NAMES = Object.keys(BEFORE);
const TRIAD_ONLY = ['triad_build_a_triad', 'triad_ear_name_the_triad'];

test('1218.1 the spelling block is in the 25 pages that spell, once, equal to the template, in the order scale core, spelling, (circle core), score view; and in no other bundled page', () => {
  assert.equal(NAMES.length, 25);
  for (const n of NAMES) {
    const h = pageOf(n);
    assert.equal(h.split('// ==== spelling BEGIN').length, 2, `${n}: the spelling block once`);
    assert.equal(regionOf(h, 'spelling'), TEMPLATE, `${n}: the block is the template, byte for byte`);
    const at = (name: string): number => h.indexOf(`  // ==== ${name} BEGIN`), s = at('spelling');
    if (TRIAD_ONLY.includes(n)) assert.ok(s > 0 && s < at('triad ear core') && at('triad ear core') - s < TEMPLATE.length + 4, `${n}: the block sits just before the triad ear core`);
    else {
      assert.ok(at('scale core') > 0 && at('scale core') < s, `${n}: after the scale core`);
      assert.equal(h.indexOf('\n', h.indexOf('  // ==== scale core END')) + 1, s, `${n}: right after the scale core`);
      for (const later of ['circle core', 'scale view']) if (at(later) > 0) assert.ok(s < at(later), `${n}: before the ${later}`);
    }
  }
  // 2026-12-20-1221: the Time board (circle_to_score, built after 1218) is the one later page that spells: it carries the same block once, equal to the template, right after the scale core; every OTHER page still has none.
  // 2026-12-23-1235: the write-the-scale page (scale_write_the_scale, make-write-the-scale.mjs) is the second later page that spells: the same block once, right after the scale core.
  // 2026-12-24-1268: the locked score (score_show, make-score-show.mjs) is the third: the same block once, right after the scale core.
  // 2026-12-24-1277: the locked wheel (wheel_show, make-wheel-show.mjs) is the fourth: the same block once, right after the scale core.
  // 2026-12-25-1300: the score editor (score_edit, make-score-edit.mjs) is the fifth: the same block once, right after the scale core.
  const LATER = ['circle_to_score', 'scale_write_the_scale', 'score_show', 'wheel_show', 'score_edit', 'scale_build_one', 'scale_build_chosen', 'scale_build', 'progression_wheel'];          // 2026-12-31-1356: the last one is the five progression pages in one (make-progression-gadget.mjs); 2026-12-28-1310: the last two are the merged scale-building pages (make-scale-exercises.mjs)
  for (const n of LATER) { const h = pageOf(n); assert.equal(h.split('// ==== spelling BEGIN').length, 2, `${n}: the spelling block once`); assert.equal(regionOf(h, 'spelling'), TEMPLATE, `${n}: the block is the template`); assert.equal(h.indexOf('\n', h.indexOf('  // ==== scale core END')) + 1, h.indexOf('  // ==== spelling BEGIN'), `${n}: right after the scale core`); }
  // 2026-12-23-1243: the four pages of the triad and chord player (make-triad-player.mjs) carry the same block once, before their own core; they have no scale core.
  // 2026-12-24-1278: the chord explorer (chord_explorer, make-chord-explorer.mjs) carries both blocks in the same order.
  const PLAYER = ['triad_from_a_scale', 'triad_from_a_scale_by_degree', 'triad_kinds', 'chords_of_a_key', 'chord_explorer', 'triad_page'];          // 2026-12-28-1311: the last one is the Triad widget: its programs stand in `start`
  for (const n of PLAYER) { const h = pageOf(n); assert.equal(h.split('// ==== spelling BEGIN').length, 2, `${n}: the spelling block once`); assert.equal(regionOf(h, 'spelling'), TEMPLATE, `${n}: the block is the template`); assert.ok(h.indexOf('  // ==== spelling BEGIN') < h.indexOf(n === 'triad_page' ? '  function start(tab) {' : '  // ==== triad player core BEGIN'), `${n}: before the core that calls it`); }
  for (const [n, dir] of Object.entries(DIRS)) if (!NAMES.includes(n) && !LATER.includes(n) && !PLAYER.includes(n)) assert.equal(pageOf(n).includes('// ==== spelling BEGIN'), false, `${n} (${dir}) is not a page that spells`);
});

const OWN = /function scAcc\(|function scAccText|function scAccWords|SC_MAJOR_KEYS|CIRCLE_TONICS|CIRCLE_ALT_TONIC|CI_SHARP_ORDER|CI_FLAT_ORDER|CIRCLE_MAJOR_STEPS|ROOT_SPELLING|function accText|function accWords|\baccText\(|\baccWords\(/;
test('1218.2 the scale core, the circle core and the triad ear core spell by CALLING the block: none of their old tables or helpers is left, and each one has its calls', () => {
  for (const n of NAMES) {
    const h = pageOf(n), outside = h.replace(regionOf(h, 'spelling') ?? '', '');
    assert.doesNotMatch(outside, OWN, `${n}: spelling code of its own is left`);
    if (h.includes('// ==== scale core BEGIN')) { const c = regionOf(h, 'scale core') as string; assert.match(c, /spScale\(/); assert.match(c, /spMajorTonic\(/); assert.match(c, /spNameText\(/); assert.match(c, /spWords\(/); }
    if (h.includes('// ==== circle core BEGIN')) { const c = regionOf(h, 'circle core') as string; for (const f of ['spMajorTonic(', 'spScale(', 'spSignature(', 'spSignedCount(', 'spRelativeMinor(']) assert.ok(c.includes(f), `${n}: the circle core calls ${f}`); }
    if (h.includes('// ==== triad ear core BEGIN')) { const c = regionOf(h, 'triad ear core') as string; assert.ok(c.includes('spChord(') && c.includes('spMajorTonic('), `${n}: the triad ear core calls spChord`); }
  }
});

test('1218.3 the table of strings is what it was: every note name and its words, every scale of every tonic (up and down) with its title, every circle key with its scale, signature, names, count and key change, every triad with its title and notes: identical for all 25 pages', () => {
  for (const n of NAMES) assert.deepEqual(spellingFacts(pageOf(n)), BEFORE[n].facts, `${n}: a string moved`);
});

test('1218.4 the visible text of an accidental is ONE function: spAccText, whose output is today\'s (a double sharp is two sharp signs, driver answer 19); the staff glyph is still the cross sign and the spoken form says "double sharp"', () => {
  assert.equal(TEMPLATE.split('function spAccText(').length, 2, 'spAccText is defined once in the block');
  assert.equal((TEMPLATE.match(/♯♯/g) ?? []).length, 1, 'the two-sharp-signs text is written in ONE place of the block');
  for (const n of NAMES) { const h = pageOf(n); assert.equal((h.match(/♯♯/g) ?? []).length, 1, `${n}: the two-sharp-signs text is written once in the page`); }
  const f = new Function(`${TEMPLATE}\nreturn { spAccText, spAccGlyph, spAccWords, spName, spNameText, spWords };`)() as Record<string, (...a: any[]) => string>;
  assert.deepEqual([-2, -1, 0, 1, 2].map((a) => f.spAccText(a)), ['♭♭', '♭', '', '♯', '♯♯']);
  assert.equal(f.spAccText(3), '', 'out of range: nothing, as the pages did');
  assert.equal(f.spAccGlyph(2), '×', 'the staff glyph stays the cross sign');
  assert.equal(f.spAccWords(2), ' double sharp'); assert.equal(f.spNameText({ l: 4, a: 2 }), 'G♯♯'); assert.equal(f.spName({ l: 4, a: 2 }), 'G×'); assert.equal(f.spWords({ l: 4, a: 2 }), 'G double sharp');
});

/** The 25 pages after the change (bytes). */
const AFTER_BYTES: Record<string, number> = {
  circle_exercise_augmented_ring: 71978,
  circle_exercise_hear_distance: 71413,
  circle_exercise_inner_ring: 62810,
  circle_exercise_key_to_signature: 54885,
  circle_exercise_neighbours: 51751,
  circle_exercise_outer_ring: 64230,
  circle_exercise_signature_counts: 71620,
  circle_exercise_signature_to_key: 60036,
  circle_of_fifths: 71823,
  circle_of_fifths_with_diminished: 79803,
  progression_cadences_on_the_wheel: 89232,
  progression_free_on_the_wheel: 90162,
  progression_jobs_on_the_wheel: 89520,
  progression_on_the_wheel: 89652,
  progression_play_and_reorder: 90615,
  scale_build_major: 62768,
  scale_build_modes_and_minor: 65202,
  scale_build_natural_minor: 62784,
  scale_build_other_scales: 65185,
  scale_ear_build_the_scale: 65165,
  scale_ear_name_the_scale: 47810,
  scale_player: 45911,
  triad_build_a_triad: 46297,
  triad_build_the_triads_of_a_key: 58736,
  triad_ear_name_the_triad: 33531,
};
test('1218.5 the byte table (the reason: the spelling rule is one statement): every page gains the block and loses its own spelling code; the number of bytes each page changes by is pinned', () => {
  for (const n of NAMES) assert.equal(Buffer.byteLength(pageOf(n)), AFTER_BYTES[n], `${n}: bytes`);
});

test('1218.6 NOTHING ELSE moved: with 1218 taken back every one of the 25 pages is the page as vault 5536b068 shipped it, byte for byte (SHA-256 of the whole file)', () => {
  for (const n of NAMES) { const back = undoThrough(rawOf(n), '1218'); assert.equal(Buffer.byteLength(back), BEFORE[n].bytes, `${n}: bytes after undo1218`); assert.equal(sixteen(back), BEFORE[n].whole, `${n}: undo1218 does not give the pre-1218 page`); }
});

test('1218.7 withSpelling: puts the block right after the scale core, or right before the triad ear core, rewrites a hand-edited block back to the template, leaves a page that spells nothing alone, and refuses a broken or doubled block', () => {
  const T = spellingTemplate(), SC = '  // ==== scale core BEGIN\n  x\n  // ==== scale core END ===\n', EAR = '  // ==== triad ear core BEGIN\n  y\n  // ==== triad ear core END\n';
  assert.equal(T, TEMPLATE, 'the template without its trailing newline');
  assert.equal(withSpelling(`a\n${SC}b\n`), `a\n${SC}${T}\nb\n`, 'after the scale core');
  assert.equal(withSpelling(`a\n${EAR}b\n`), `a\n${T}\n${EAR}b\n`, 'before the triad ear core');
  assert.equal(withSpelling(`a\n${SC}${EAR}`), `a\n${SC}${T}\n${EAR}`, 'a page with both takes it after the scale core');
  const once = withSpelling(`a\n${SC}b\n`); assert.equal(withSpelling(once), once, 'idempotent');
  assert.equal(withSpelling(once.replace('SP_MAJOR =', 'SP_MAJOK =')), once, 'a hand-edited block is put back');
  assert.equal(withSpelling('no blocks here\n'), 'no blocks here\n', 'a page that spells nothing is left alone');
  assert.throws(() => withSpelling(once + T + '\n'), /more than one/); assert.throws(() => withSpelling('  // ==== spelling END\n'), /broken/);
  assert.equal(withRegion('x\n  // ==== q BEGIN (d)\n  old\n  // ==== q END ===\ny\n', 'q', 'NEW'), 'x\nNEW\ny\n'); assert.throws(() => withRegion('none', 'q', 'NEW'), /no "q" block/);
});

test('1218.8 every generator puts the block in: the scale exercises (and the player and the ear page by their regions), the circle gadgets, the progressions and the triads; no generator keeps a copy of the rule', () => {
  const src = (f: string): string => fs.readFileSync(path.join(ROOT, 'scripts/dev', f), 'utf8');
  for (const f of ['make-scale-exercises.mjs', 'make-circle-gadgets.mjs', 'make-progression-gadget.mjs', 'make-triad-gadgets.mjs']) assert.match(src(f), /withSpelling\(/, `${f} includes the spelling block`);
  assert.match(src('make-scale-exercises.mjs'), /withRegion\(earOnDisk, 'scale core'/);
  assert.match(src('gadget-template-core.mjs'), /templates\/spelling\.js/);
  for (const f of fs.readdirSync(path.join(ROOT, 'scripts/dev')).filter((x) => /^make-.*\.mjs$/.test(x))) assert.doesNotMatch(src(f), /SP_LETTERS|spScale|spChord|spSignature/, `${f} does not carry the rule itself`);
});

test('1218.9 make-scale-exercises.mjs on a vault whose player and ear page have a hand-edited spelling block or scale core puts both back, and writes the pages the bundle has (run as the script, in a temp vault)', () => {
  const tmp = fs.mkdtempSync(path.join(process.env.FORGE_EVIDENCE_TMP ?? path.join(os.homedir(), '.forge-mem-evidence'), 'spelling-1218-'));
  try {
    const dir = path.join(tmp, 'scales/resources/html'); fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(path.join(BUNDLE, 'captions.json'), path.join(tmp, 'captions.json'));
    const player = rawOf('scale_player'), ear = rawOf('scale_ear_name_the_scale');
    fs.writeFileSync(path.join(dir, 'scale_player.html'), player.replace('SP_MAJOR_TONICS =', 'SP_MAJOR_TONICK ='));
    fs.writeFileSync(path.join(dir, 'scale_ear_name_the_scale.html'), ear.replace('SP_MAJOR_TONICS =', 'SP_MAJOR_TONICK =').replace('function scHeptatonic(', 'function scHeptatonik('));
    execFileSync('node', [path.join(ROOT, 'scripts/dev/make-scale-exercises.mjs'), '--vault', tmp], { stdio: 'pipe' });
    assert.equal(fs.readFileSync(pagePath(path.join(dir, 'scale_player.html')), 'utf8'), player, 'the player is back: its spelling block is the template');
    assert.equal(fs.readFileSync(pagePath(path.join(dir, 'scale_ear_name_the_scale.html')), 'utf8'), ear, 'the ear page is back: its spelling block is the template and its scale core is the player\'s');
    for (const f of ['scale_build_major', 'scale_build_natural_minor', 'scale_build_modes_and_minor', 'scale_build_other_scales', 'scale_ear_build_the_scale']) assert.equal(fs.readFileSync(pagePath(path.join(dir, f + '.html')), 'utf8'), rawOf(f), `${f}: what the bundle has`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
