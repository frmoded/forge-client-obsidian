// 2026-12-11-1146 (circle-family migration, step 2; forge-moda-bootstrap projects/circle-family-design-2026-12-10.md section 4): the two ring exercises (outer ring = ex4, inner ring = ex5) are built from ONE
// template, circle-exercise.template.html, and a cfg (`ask`); the failing tests first. They read the BUNDLE (what the plugin ships).
//  1 the generator reproduces both committed files (generated == committed);
//  2 the template has no unknown slot, every slot is filled by a file of every ask, every cfg key of a record is used;
//  3 the bytes moved ONLY by the expected lines: the generated header line and the three "fill the block" lines (the pre-1146 files' SHA-256 are the pin);
//  4 the other circle, progression and triad gadgets are byte for byte what they were before this step;
//  5 the template owns the page frame: no line of 25 characters or more of it is written again in an exercise's own files, and the sources are smaller than the two old templates.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { buildCircleGadget, CIRCLE_FILES, EXERCISE_SLOTS, templateOf } from '../scripts/dev/make-circle-gadgets.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const T = path.resolve(import.meta.dirname, '../scripts/dev/templates/circle');
const DIR = 'circle_of_fifths/resources/html/';
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
const read = (f: string): string => fs.readFileSync(path.join(BUNDLE, f), 'utf8');
type Rec = { file: string; template: string; ask?: string; title: string; dim?: boolean };
const RINGS = (CIRCLE_FILES as Rec[]).filter((f) => f.ask);
// SHA-256 of the files BEFORE this step (music-theory 0.11.181, 78308f4): the two ring files with their old header (ex4 / ex5 template named), and every other gadget of the family.
const BEFORE_RING: Record<string, { sha: string; oldTemplate: string }> = {
  [DIR + 'circle_exercise_outer_ring.html']: { sha: '8f72ca3faee1cec326cb2fb1a020448964349d470813c12ef5864148711b87ec', oldTemplate: 'ex4.template.html' },
  [DIR + 'circle_exercise_inner_ring.html']: { sha: '7005bdf8b48be1ec3a2aed0cdc338729bf83f56c2fbfd96098cd9c5a904c0a71', oldTemplate: 'ex5.template.html' },
};
const BEFORE_OTHERS: Record<string, string> = {
  'chord_progressions/resources/html/progression_cadences_on_the_wheel.html': '0e780001d1f11a2e2efdf55c4d5b033320eae7fe06a9afa41a891d63e3f4e209',
  'chord_progressions/resources/html/progression_free_on_the_wheel.html': 'b1a8ca9706f8d176ef72dd2eaed5e34e750b14b1f602e908f166249b98a6aab3',
  'chord_progressions/resources/html/progression_jobs_on_the_wheel.html': '1f23a32d383c0c30e72e9732fa9e9763cb9a513ed67386944d005ce4200ba495',
  'chord_progressions/resources/html/progression_on_the_wheel.html': 'e8c2d2c22009bb119d05c911ead8e230209ae52c54dfc5f4e5d576f0ece5f316',
  'chord_progressions/resources/html/progression_play_and_reorder.html': '8483714144f212d575f95b88bd294c7d128b1e97b3e6e0ccd83e2e649ae1b8f2',
  'circle_of_fifths/resources/html/circle_exercise_hear_distance.html': '234b891dd81e06dff9ee427564d21e476c2d0d7a5d7a87bb247804b7876641ff',
  'circle_of_fifths/resources/html/circle_exercise_key_to_signature.html': 'ec0a9af9dec0686530279e3b1f76ec6d12d077df5e0c48fe356057336a418a09',
  'circle_of_fifths/resources/html/circle_exercise_neighbours.html': 'c2c9c52694e518efff7e237f72b8068c92790dfbf3b36ace2dfdd02a4f7e6d71',
  'circle_of_fifths/resources/html/circle_exercise_signature_counts.html': '47576cfc20d1d1db6c4f0bb4cc2b2baa815e14b35dbf746d38460504a4bd7b86',
  'circle_of_fifths/resources/html/circle_exercise_signature_to_key.html': 'c73ff3ec1a18b5a507b67685d296f305bff098647383c8baa61f161b36f48332',
  'circle_of_fifths/resources/html/circle_history_timeline.html': 'a8e5b6366e66cf121b91bef87e864d394a900fbaeb36876e0185bb0bf7482f07',
  'circle_of_fifths/resources/html/circle_of_fifths.html': 'b61e496acace3f961c65d5c4275def766fb6e4d402b99529694c9e0a3dff8292',
  'circle_of_fifths/resources/html/circle_of_fifths_with_diminished.html': '809915924a080b935c613efec07cf0cc7f855d15d312a9bc60781df407144165',
  'triads/resources/html/triad_build_a_triad.html': 'f6f925d31fdafb1c303e21a8f6842adfba24daa568536c744ef630991c3e8f4d',
  'triads/resources/html/triad_build_the_triads_of_a_key.html': '4469de006a6f2678f24ad12e8fead36087b57e618bc14c3b87d0aaec333733f9',
  'triads/resources/html/triad_ear_name_the_triad.html': '834dcf57fb93a0664035d28a25cee354afb85d909982cc91147689b27ad59e8c',
};
const FILL_LINES = [
  '  .wrap { max-width: none; }',
  '  .wrap > #notestrip, .wrap > #bank, .wrap > #feedback { max-width: 460px; margin-left: auto; margin-right: auto; }',
];

test('1146.1: the generator reproduces the committed outer and inner ring files, from the one template', () => {
  assert.equal(RINGS.length, 2);
  for (const f of RINGS) {
    assert.equal(f.template, 'circle-exercise.template.html');
    assert.equal(buildCircleGadget(BUNDLE, f as never), read(DIR + f.file), `${f.file}: generated != committed`);
  }
  assert.deepEqual(RINGS.map((f) => f.ask).sort(), ['inner-ring', 'outer-ring']);
});

test('1146.2: no unknown slot, every slot filled by a file of every ask and nothing else in an ask\'s folder, every cfg key of a record used', () => {
  const tpl = fs.readFileSync(path.join(T, 'circle-exercise.template.html'), 'utf8');
  const slots = [...tpl.matchAll(/^@@ASK_(\w+)@@$/gm)].map((m) => m[1]);
  assert.deepEqual([...slots].sort(), Object.keys(EXERCISE_SLOTS).sort(), 'the template\'s slots are exactly the generator\'s slot table, each once');
  assert.equal(new Set(slots).size, slots.length);
  for (const f of RINGS) {
    const files = fs.readdirSync(path.join(T, 'exercise', f.ask!)).sort();
    assert.deepEqual(files, Object.values(EXERCISE_SLOTS).sort(), `${f.ask}: its folder holds the file of every slot, and no other`);
    assert.ok(Object.keys(f).every((k) => ['file', 'template', 'ask', 'title'].includes(k)), `${f.file}: a cfg key nothing uses`);
    assert.doesNotMatch(templateOf(f as never), /@@ASK_/, 'every slot is filled');
  }
  assert.throws(() => templateOf({ ...RINGS[0], ask: 'no-such-ring' } as never), /ENOENT|no such file/);
});

test('1146.3: the bytes moved by the expected lines only: the header line (the new template named) and the lines of the fill-the-block rule', () => {
  for (const [file, before] of Object.entries(BEFORE_RING)) {
    const now = read(file).split('\n');
    const comment = now.findIndex((l) => l.startsWith('  /* 2026-12-11-1146 (driver, "fill the block"'));
    assert.ok(comment > 0, `${file}: the dated comment of the rule`);
    assert.deepEqual(now.slice(comment + 1, comment + 3), FILL_LINES, `${file}: the two rule lines follow their comment`);
    const old = [...now.slice(0, comment), ...now.slice(comment + 3)].join('\n')
      .replace('templates/circle/circle-exercise.template.html', `templates/circle/${before.oldTemplate}`);
    assert.equal(sha(old), before.sha, `${file}: apart from those lines the file is byte for byte the pre-1146 one`);
  }
});

test('1146.4: every other circle, progression and triad gadget is byte for byte what it was before this step', () => {
  for (const [file, expected] of Object.entries(BEFORE_OTHERS)) assert.equal(sha(read(file)), expected, file);
  assert.equal(Object.keys(BEFORE_OTHERS).length, 16);
});

test('1146.5: the template owns the page frame: no long line of it is written again in an exercise\'s files; the sources are smaller than the two old templates (132 + 124 lines)', () => {
  const tplLines = fs.readFileSync(path.join(T, 'circle-exercise.template.html'), 'utf8').split('\n');
  const long = new Set(tplLines.filter((l) => l.trim().length >= 25 && !l.startsWith('@@')));
  const own: Record<string, string[]> = {};
  for (const f of RINGS) own[f.ask!] = Object.values(EXERCISE_SLOTS).flatMap((n) => fs.readFileSync(path.join(T, 'exercise', f.ask!, n), 'utf8').split('\n').filter(Boolean));
  for (const [ask, lines] of Object.entries(own)) for (const l of lines) assert.ok(!long.has(l), `${ask}: the template already has: ${l.slice(0, 80)}`);
  const total = tplLines.filter(Boolean).length + Object.values(own).reduce((n, a) => n + a.length, 0);
  console.log(`1146 sizes: template ${tplLines.filter(Boolean).length} lines; outer-ring files ${own['outer-ring'].length}; inner-ring files ${own['inner-ring'].length}; together ${total} (the old ex4 + ex5 templates: 256)`);
  assert.ok(total < 256 - 20, 'the shared frame is written once: at least 20 lines fewer than the two old templates');
});

test('1146.6: the wheel keeps its own 300 px: no rule of the fill-the-block change reaches .wheelbox (a first version capped it at 460 px and the embeds grew by 16 to 160 px)', () => {
  for (const f of RINGS) {
    const h = read(DIR + f.file);
    const css = /<style>([\s\S]*?)<\/style>/.exec(h)![1];
    assert.match(css, /\n  \.wheelbox \{ max-width: 300px; margin: 3px auto 0; \}/, `${f.file}: the shared 300 px wheel box`);
    const rules = [...css.matchAll(/(^|\n)\s*([^{}\n@/][^{}\n]*)\{([^}]*)\}/g)].filter((m) => /\.wrap\s*>/.test(m[2]) && /max-width/.test(m[3]));
    assert.ok(rules.length >= 1, 'the rows rule exists');
    for (const m of rules) assert.doesNotMatch(m[2], /wheelbox|wheel\b|svg/, `${f.file}: a max-width rule reaches the wheel: ${m[2]}`);
  }
});
