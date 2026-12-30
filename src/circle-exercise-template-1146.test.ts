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
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const T = path.resolve(import.meta.dirname, '../scripts/dev/templates/circle');
const DIR = 'circle_of_fifths/resources/html/';
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
const read = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8');
type Rec = { file: string; template: string; ask?: string; title: string; dim?: boolean };
// 2026-12-14-1154 (deliberate): the template builds more than the ring-frame exercises now (the counts page, then the two level exercises); these tests are about the ring frame (no `frame` key = the `ring` frame); src/circle-exercise-template-1154.test.ts covers the others.
const RINGS = (CIRCLE_FILES as Rec[]).filter((f) => f.ask && !(f as { frame?: string }).frame);
// SHA-256 of the files BEFORE this step (music-theory 0.11.181, 78308f4): the two ring files with their old header (ex4 / ex5 template named), and every other gadget of the family.
const BEFORE_RING: Record<string, { sha: string; oldTemplate: string }> = {
  [DIR + 'circle_exercise_outer_ring.html']: { sha: '8f72ca3faee1cec326cb2fb1a020448964349d470813c12ef5864148711b87ec', oldTemplate: 'ex4.template.html' },
  [DIR + 'circle_exercise_inner_ring.html']: { sha: '7005bdf8b48be1ec3a2aed0cdc338729bf83f56c2fbfd96098cd9c5a904c0a71', oldTemplate: 'ex5.template.html' },
};
// 2026-12-13-1147 (B): the other 16 gadgets' pins (whole files, as after 1145) were a private table here; they are rows of the ONE table src/test-support/gadget-shas.json now (src/gadget-sha-table-1147.test.ts reads every file against it).
const FILL_LINES = [
  '  .wrap { max-width: none; }',
  '  .wrap > #notestrip, .wrap > #bank, .wrap > #feedback { max-width: 460px; margin-left: auto; margin-right: auto; }',
];

test('1146.1: the generator reproduces the committed outer and inner ring files, from the one template', () => {
  assert.equal(RINGS.length, 3, '2026-12-14-1149 (deliberate): the third exercise from the template is the augmented ring');
  for (const f of RINGS) {
    assert.equal(f.template, 'circle-exercise.template.html');
    assert.equal(buildCircleGadget(BUNDLE, f as never), read(DIR + f.file), `${f.file}: generated != committed`);
  }
  assert.deepEqual(RINGS.map((f) => f.ask).sort(), ['augmented-ring', 'inner-ring', 'outer-ring']);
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
    // 2026-12-14-1149 (deliberate): the "byte for byte the pre-1146 file" hash is dropped. It was a proof for 1146, and 1149 changes this file's words on purpose
    // ("the outer ring" is now the middle ring, then the new `outerRing` option); the ONE table (src/gadget-sha-table-1147.test.ts) pins every gadget's bytes now.
    void before;
  }
});

// 1146.4 (every other gadget unchanged by this step) was a proof for that drain; the ONE table (src/gadget-sha-table-1147.test.ts) now pins every gadget, whole file and minus-header, so a private copy is not kept here.

test('1146.5: the template owns the page frame: no long line of it is written again in an exercise\'s files; the sources are smaller than the two old templates (132 + 124 lines)', () => {
  const tplLines = fs.readFileSync(path.join(T, 'circle-exercise.template.html'), 'utf8').split('\n');
  const long = new Set(tplLines.filter((l) => l.trim().length >= 25 && !l.startsWith('@@')));
  const own: Record<string, string[]> = {};
  // 2026-12-14-1154 (deliberate): every exercise built from the template, not only the ring frame's (the long-line check and the size bound below cover all of them)
  for (const f of (CIRCLE_FILES as Rec[]).filter((r) => r.ask)) own[f.ask!] = Object.values(EXERCISE_SLOTS).flatMap((n) => fs.readFileSync(path.join(T, 'exercise', f.ask!, n), 'utf8').split('\n').filter(Boolean));
  for (const [ask, lines] of Object.entries(own)) for (const l of lines) assert.ok(!long.has(l), `${ask}: the template already has: ${l.slice(0, 80)}`);
  // 2026-12-14-1149 (deliberate): the augmented ring (1149) is new and not part of the size comparison.
  // 2026-12-14-1154 (deliberate): the bound is every exercise the template has REPLACED a template of: the old line counts of ex4 and ex5 (1146), ex6, ex2 and ex3 (1154, as each moved).
  // 2026-12-16-1168 (deliberate): and ex1, then ex7 (step 4).
  const OLD_LINES: Record<string, number> = { 'outer-ring': 132, 'inner-ring': 124, 'signature-counts': 162, 'signature-to-key': 109, 'neighbours': 108, 'key-to-signature': 149, 'hear-distance': 188 };
  const moved = Object.keys(own).filter((ask) => ask in OLD_LINES);
  const old = moved.reduce((n, ask) => n + OLD_LINES[ask], 0);
  const total = tplLines.filter(Boolean).length + moved.reduce((n, ask) => n + own[ask].length, 0);
  console.log(`1146 sizes: template ${tplLines.filter(Boolean).length} lines; ${moved.map((ask) => `${ask} files ${own[ask].length}`).join('; ')}; together ${total} (the old templates of those: ${old})`);
  assert.ok(total < old - 20, 'the shared frame is written once: at least 20 lines fewer than the old templates of the exercises it replaced');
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
