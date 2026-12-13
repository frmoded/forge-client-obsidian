// 2026-12-10-1141 C: step 1 of the circle-family design (forge-moda-bootstrap projects/circle-family-design-2026-12-10.md, section 4). ONE generator core, scripts/dev/gadget-template-core.mjs: the optional
// `<!-- name BEGIN/END -->` blocks, the "generated; edit the template" header line, the Scales player's block reader and the dark-theme assembly. The three generators (circle, progression, triad) import it and keep no copy.
// Every generated circle and triad file now carries the header the progression files got in 1139; ex7 (`hear the distance`) gets the BEGIN its `hear the distance core` block lacked. The proof the prompt asks for:
// every file's SHA-256 minus the header line is today's (music-theory 2482269), ex7 also minus its one marker line, and the progression files are unchanged entirely. The two tests that read generator source as
// text pin a MECHANISM (where the helpers live), not a behaviour: they say so in their names.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { DARK_MARKS, darkTheme, generatedHeader, optional, playerBlocks, withDarkTheme, withGeneratedHeader, withoutGeneratedHeader } from '../scripts/dev/gadget-template-core.mjs';
import { CIRCLE_FILES, CIRCLE_SCRIPT, buildCircleGadget } from '../scripts/dev/make-circle-gadgets.mjs';
import { GENERATED_HEADER, PROGRESSION_FILES, buildProgressionGadget } from '../scripts/dev/make-progression-gadget.mjs';
import { TRIAD_FILES, TRIAD_SCRIPT, buildTriadGadget } from '../scripts/dev/make-triad-gadgets.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const read = (root: string, f: string): string => fs.readFileSync(path.join(root, f), 'utf8');
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
const CIRCLE_DIR = 'circle_of_fifths/resources/html/';
const EX7 = `${CIRCLE_DIR}circle_exercise_hear_distance.html`;
// ex7's block opener before 1141 (no BEGIN) and after: the same line length, so only the words move.
const EX7_OLD_OPENER = '  // ==== hear the distance core (2026-11-25-1041) ======';
const EX7_NEW_OPENER = '  // ==== hear the distance core BEGIN (2026-11-25-1041) ';

// Today's bytes: the SHA-256 of every generated file in music-theory at 2482269 (vault, working tree and bundle identical; ~/.forge-mem-evidence/1141c/sha-before.json).
const BEFORE: Record<string, string> = {
  'chord_progressions/resources/html/progression_cadences_on_the_wheel.html': '900af58875e6',
  'chord_progressions/resources/html/progression_free_on_the_wheel.html': '7798915042a1',
  'chord_progressions/resources/html/progression_jobs_on_the_wheel.html': '088458a9b05c',
  'chord_progressions/resources/html/progression_on_the_wheel.html': 'f2a2112122ed',
  'chord_progressions/resources/html/progression_play_and_reorder.html': '57d78e47f4c7',
  [`${CIRCLE_DIR}circle_exercise_hear_distance.html`]: 'c4c2a9b5a1d3',
  [`${CIRCLE_DIR}circle_exercise_inner_ring.html`]: '2d1dc9bf72dd',
  [`${CIRCLE_DIR}circle_exercise_key_to_signature.html`]: '198be6aa4dfa',
  [`${CIRCLE_DIR}circle_exercise_neighbours.html`]: '8f43c268eaec',
  [`${CIRCLE_DIR}circle_exercise_outer_ring.html`]: '2540757906e2',
  [`${CIRCLE_DIR}circle_exercise_signature_counts.html`]: '1c08193ce931',
  [`${CIRCLE_DIR}circle_exercise_signature_to_key.html`]: '7ec78dcd527d',
  [`${CIRCLE_DIR}circle_history_timeline.html`]: 'aeac064c415c',
  [`${CIRCLE_DIR}circle_of_fifths.html`]: '828233fe210d',
  [`${CIRCLE_DIR}circle_of_fifths_with_diminished.html`]: 'e03c4e5a5424',
  'triads/resources/html/triad_build_a_triad.html': '356715ee1ce5',
  'triads/resources/html/triad_build_the_triads_of_a_key.html': '8071f5c733d6',
  'triads/resources/html/triad_ear_name_the_triad.html': '59eaed4ff3eb',
};
// 2026-12-10-1142 (deliberate): the five progression files changed on purpose in 1142 (B, C.1, C.2 in the one template); FULL_BEFORE keeps the bytes 1141 proved, this table the
// bytes after 1142 (whole files, header included). The circle and triad files are untouched by 1142.
const AFTER_1142: Record<string, string> = {
  'chord_progressions/resources/html/progression_on_the_wheel.html': '4b196ee6b66bc761b53c9419ca4deb5ba95ae37b2ea850d230f46c76e5e2f720',
  'chord_progressions/resources/html/progression_jobs_on_the_wheel.html': '4d98d13ab926c78cb32f05d77b2e60b6ace8495a0a95add5fdd6a9c26190d4a2',
  'chord_progressions/resources/html/progression_play_and_reorder.html': 'b81d0f40beeb3d50ad42d7639c88a433bb9495c81164a142fb0ffa1ed932cded',
  'chord_progressions/resources/html/progression_cadences_on_the_wheel.html': '21a7ded2e18fa13d55546eed6223102abc891f99f22639f16287c6151034aa19',
  'chord_progressions/resources/html/progression_free_on_the_wheel.html': 'd76a5855c21a822e40adb71bd9f8f8a03b2fa25ada6a0e005eec8be389aca2f1',
};
// 2026-12-11-1145 (deliberate): the five progression files changed again (the moves list reserves no height; an arrowhead keeps clear of other marks: the one template) and the history timeline's margins are a third of what they were. Whole files for the progression files (as AFTER_1142), the body (apart from the header) for the timeline.
const AFTER_1145: Record<string, string> = {
  'chord_progressions/resources/html/progression_on_the_wheel.html': 'e8c2d2c22009bb119d05c911ead8e230209ae52c54dfc5f4e5d576f0ece5f316',
  'chord_progressions/resources/html/progression_jobs_on_the_wheel.html': '1f23a32d383c0c30e72e9732fa9e9763cb9a513ed67386944d005ce4200ba495',
  'chord_progressions/resources/html/progression_play_and_reorder.html': '8483714144f212d575f95b88bd294c7d128b1e97b3e6e0ccd83e2e649ae1b8f2',
  'chord_progressions/resources/html/progression_cadences_on_the_wheel.html': '0e780001d1f11a2e2efdf55c4d5b033320eae7fe06a9afa41a891d63e3f4e209',
  'chord_progressions/resources/html/progression_free_on_the_wheel.html': 'b1a8ca9706f8d176ef72dd2eaed5e34e750b14b1f602e908f166249b98a6aab3',
  'circle_of_fifths/resources/html/circle_history_timeline.html': '23b4941b99109c91651a5da3e8be1095565f374b8ee7be162de96cf7c0fad81d',
};
// 2026-12-11-1146 (deliberate): the outer and inner ring exercises are built from the one circle-exercise template and their panel fills its block in a wide column (the header names the new template: the pin is of the file minus its header line, so the move is the three added lines).
AFTER_1145['circle_of_fifths/resources/html/circle_exercise_outer_ring.html'] = 'ffc5562cdc1378b096d268a779b275e468af6beac3df6645afb12e9b83a84b7c';
AFTER_1145['circle_of_fifths/resources/html/circle_exercise_inner_ring.html'] = '679131acc9f29b2b564251893983558e90ca6de79944271c0fafc93ede423fab';
const FULL_BEFORE: Record<string, string> = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'test-support/gadget-sha-before-1141.json'), 'utf8'));

const circlePath = (f: { file: string }): string => `${CIRCLE_DIR}${f.file}`;
/** Every generated gadget: its vault path, the script and the template its header must name. */
const ALL = [
  ...CIRCLE_FILES.map((f: any) => ({ file: circlePath(f), script: CIRCLE_SCRIPT, template: `scripts/dev/templates/circle/${f.template}` })),
  ...TRIAD_FILES.map((f: any) => ({ file: f.file, script: TRIAD_SCRIPT, template: `scripts/dev/templates/triads/${f.template}` })),
  ...PROGRESSION_FILES.map((file: string) => ({ file, script: 'scripts/dev/make-progression-gadget.mjs', template: 'scripts/dev/templates/progressions/progression-on-the-wheel.template.html' })),
];

test('1141 C: the generator core: an optional block is kept without its marker lines or dropped whole, every block of a name goes the same way, and a missing name is refused', () => {
  const t = 'a\n<!-- x BEGIN -->\nkept\n<!-- x END -->\nb\n<!-- x BEGIN -->\nagain\n<!-- x END -->\nc\n';
  assert.equal(optional(t, 'x', true), 'a\nkept\nb\nagain\nc\n');
  assert.equal(optional(t, 'x', false), 'a\nb\nc\n');
  assert.throws(() => optional(t, 'y', true), /no "y" block/);
  assert.throws(() => optional('<!-- x BEGIN -->\nno end\n', 'x', true), /no "x" block/);
});

test('1141 C: the generator core: the header line names the script and the template, goes right after the doctype, comes off again, and is never added twice', () => {
  const h = generatedHeader('scripts/dev/a.mjs', 'scripts/dev/templates/b.html');
  assert.equal(h, '<!-- generated by scripts/dev/a.mjs from scripts/dev/templates/b.html: edit the template, not this file -->');
  const page = '<!DOCTYPE html>\n<html lang="en">\n</html>\n';
  const withH = withGeneratedHeader(page, 'scripts/dev/a.mjs', 'scripts/dev/templates/b.html');
  assert.equal(withH, `<!DOCTYPE html>\n${h}\n<html lang="en">\n</html>\n`);
  assert.equal(withoutGeneratedHeader(withH), page, 'off again: the page as it was');
  assert.equal(withoutGeneratedHeader(page), page, 'a page with no header: no-op');
  assert.throws(() => withGeneratedHeader(withH, 'scripts/dev/a.mjs', 'scripts/dev/templates/b.html'), /already/);
  assert.throws(() => withGeneratedHeader('<html>\n', 'scripts/dev/a.mjs', 'x'), /doctype/);
  assert.equal(GENERATED_HEADER, generatedHeader('scripts/dev/make-progression-gadget.mjs', 'scripts/dev/templates/progressions/progression-on-the-wheel.template.html'), 'the progression header of 1139 is the core\'s, word for word');
});

test('1141 C: the generator core: the Scales player block reader takes a block from its BEGIN line to the end of its END line, and refuses a missing one', () => {
  const player = 'x\n  // ==== piano voice BEGIN (date) ==\n  var a = 1;\n  // ==== piano voice END ==\ny\n  var BASE = 60, LOW = 1;\n  var z;\n  function isBlack(n) {}\nmore\n';
  const p = playerBlocks(player);
  assert.equal(p.block('piano voice'), '  // ==== piano voice BEGIN (date) ==\n  var a = 1;\n  // ==== piano voice END ==');
  assert.equal(p.prelude(), '  var BASE = 60, LOW = 1;\n  var z;\n  function isBlack(n) {}');
  assert.throws(() => p.block('scale core'), /no "scale core" block/);
});

test('1141 C: the generator core: the dark theme drops the lines marked for pieces the page lacks, puts the page\'s own lines before the closing brace, and goes last before </body>', () => {
  const dark = '@media (prefers-color-scheme: dark) {\n  a { x: 1; }\n  .ring { x: 2; } /*ring*/\n  .dim { x: 3; } /*dim*/\n}';
  assert.deepEqual(DARK_MARKS, ['/*ring*/', '/*strip*/', '/*neck*/', '/*dim*/']);
  assert.equal(darkTheme(dark, (m: string) => m === '/*dim*/'), '@media (prefers-color-scheme: dark) {\n  a { x: 1; }\n  .dim { x: 3; } /*dim*/\n}');
  assert.equal(darkTheme(dark, () => false, '  b { y: 1; }'), '@media (prefers-color-scheme: dark) {\n  a { x: 1; }\n  b { y: 1; }\n}');
  assert.equal(withDarkTheme('<body>\n</body>\n', 'c'), '<body>\n<style>\nc\n</style>\n</body>\n');
  assert.throws(() => withDarkTheme('<body>\n</body>\n</body>\n', 'c'), /one <\/body>/);
});

test('1141 C (mechanism pin: where the helpers live): the three generators import the core and keep no copy of its helpers', () => {
  for (const g of ['make-circle-gadgets.mjs', 'make-progression-gadget.mjs', 'make-triad-gadgets.mjs']) {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/dev', g), 'utf8');
    assert.match(src, /from '\.\/gadget-template-core\.mjs'/, `${g} imports the core`);
    assert.doesNotMatch(src, /function optional\(|<!-- generated by|\/\/ ==== \$\{name\} BEGIN|dark\.css'\)\.split/, `${g} keeps no copy of a core helper`);
  }
});

test('1141 C: every generated circle, triad and progression file, in the bundle and as the generator writes it, has the header line right after the doctype, naming its own script and template', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'gadget-core-1141-')); process.on('exit', () => { try { fs.rmSync(scratch, { recursive: true, force: true }); } catch { /* the system cleans its temp dir */ } });
  assert.equal(ALL.length, 18, 'ten circle, three triad, five progression files');
  for (const g of ALL) {
    const want = generatedHeader(g.script, g.template);
    assert.ok(fs.existsSync(path.join(ROOT, g.template)), `${g.template} exists`);
    assert.equal(read(BUNDLE, g.file).split('\n')[1], want, `${g.file} in the bundle`);
  }
  for (const f of CIRCLE_FILES) assert.equal(buildCircleGadget(BUNDLE, f), read(BUNDLE, circlePath(f)), `${f.file}: generated == committed (regenerate: node scripts/dev/make-circle-gadgets.mjs --also assets/vaults/music-theory)`);
  for (const f of TRIAD_FILES) assert.equal(buildTriadGadget(BUNDLE, f), read(BUNDLE, f.file), `${f.file}: generated == committed`);
  for (const f of PROGRESSION_FILES) assert.equal(buildProgressionGadget(BUNDLE, f), read(BUNDLE, f), `${f}: generated == committed`);
});

test('1141 C: the proof: every file minus its header line is byte for byte today\'s (ex7 also minus its one marker line), and the progression files are unchanged entirely', () => {
  assert.deepEqual(Object.keys(FULL_BEFORE).sort(), Object.keys(BEFORE).sort(), 'the full table and the short one list the same files');
  for (const [f, short] of Object.entries(BEFORE)) assert.ok(FULL_BEFORE[f].startsWith(short), `${f}: the two tables agree`);
  for (const g of ALL) {
    const now = read(BUNDLE, g.file);
    if (g.file.startsWith('chord_progressions/')) { assert.equal(sha(now), AFTER_1145[g.file], `${g.file}: header and all (since 1145: 1145's bytes; 1142's are AFTER_1142)`); continue; }
    let body = withoutGeneratedHeader(now);
    if (g.file === EX7) { assert.equal(body.split(EX7_NEW_OPENER).length, 2, 'ex7 opens its block with BEGIN once'); body = body.replace(EX7_NEW_OPENER, EX7_OLD_OPENER); }
    assert.equal(sha(body), AFTER_1145[g.file] ?? FULL_BEFORE[g.file], `${g.file}: today's bytes apart from the header`);
  }
});

test('1141 C: every `// ==== name BEGIN` block of every generated gadget has its END and every END its BEGIN (the ex7 slip: an END with no BEGIN)', () => {
  for (const g of ALL) {
    const t = read(BUNDLE, g.file);
    const begins = [...t.matchAll(/\/\/ ==== (.+?) BEGIN/g)].map((m) => m[1]).sort(), ends = [...t.matchAll(/\/\/ ==== (.+?) END/g)].map((m) => m[1]).sort();
    assert.deepEqual(ends, begins, `${g.file}: the block markers pair up`);
  }
});
