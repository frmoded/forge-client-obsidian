// 2026-12-19-1209: the score block (`scale view`: the staff, the clef, the notes, the piano strip) gets ONE source, scripts/dev/templates/score-view.js. Until now the block's source of truth was a hand-edited region of the vault page
// scales/resources/html/scale_player.html (lines 290 to 331) and three generators copied it into 12 other pages. Now the template is the source, the three generators include it, and scale_player.html's region is GENERATED too (the region is the
// text between the page's own `// ==== scale view BEGIN` and `// ==== scale view END` lines: make-scale-exercises.mjs rewrites it from the template). NO page changes a byte (the 14 staff pages are proved byte for byte by `cmp`, FEEDBACK 1209).
// Every one of the 14 staff pages now has a SHA row; the orphan scale_player_basic.html (not embedded, not on the site, a stale fork) is gone with its test and its measure lines.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { playerBlocks, scoreViewTemplate, withScoreView } from '../scripts/dev/gadget-template-core.mjs';
import { GENERATED_GADGETS } from '../scripts/dev/update-gadget-shas.mjs';
import { GADGET_SHAS } from './test-support/gadget-shas.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const TEMPLATE = path.join(ROOT, 'scripts/dev/templates/score-view.js');
const PLAYER = 'scales/resources/html/scale_player.html';
const sha1 = (s: string | Buffer): string => crypto.createHash('sha1').update(s).digest('hex');
/** The 13 pages that carry the block (the player is the 13th; the scale exercises 5, the triads 2, the circle explorer pages 2 and exercises 3). */
export const BLOCK_PAGES = [
  PLAYER, 'scales/resources/html/scale_build_major.html', 'scales/resources/html/scale_build_natural_minor.html', 'scales/resources/html/scale_build_modes_and_minor.html', 'scales/resources/html/scale_build_other_scales.html',
  'scales/resources/html/scale_ear_build_the_scale.html', 'triads/resources/html/triad_build_a_triad.html', 'triads/resources/html/triad_build_the_triads_of_a_key.html', 'circle_of_fifths/resources/html/circle_of_fifths.html',
  'circle_of_fifths/resources/html/circle_of_fifths_with_diminished.html', 'circle_of_fifths/resources/html/circle_exercise_signature_counts.html', 'circle_of_fifths/resources/html/circle_exercise_key_to_signature.html',
  'circle_of_fifths/resources/html/circle_exercise_signature_to_key.html',
];
export const STAFF_PAGES = [...BLOCK_PAGES, 'music_instruments/resources/html/tune_shifter.html'];
const read = (rel: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, rel)), 'utf8');
const regionOf = (h: string): string => { const a = h.indexOf('  // ==== scale view BEGIN'), e = h.indexOf('  // ==== scale view END'); assert.ok(a >= 0 && e > a); return h.slice(a, h.indexOf('\n', e)); };

test('1209.1 the template is the block, byte for byte (19,961 B, sha1 2276234a; 19,717 B and 33b523ad until 1321 let lane() draw in a box the page gives it, 18,746 B and 6370a965 until 1302 sized the staff again with its frame, 17,452 B and 0e705730 until 1286 gave the pages the playground look and size, 11,226 B and c42a5296 until 1270 added the playground look, 9,607 B and daee7926 until 1269 put the look in STYLE, 9,310 B and d4eb4ad7 until 1268 added LOCKED, 8,142 B and b1bb89ff until 1263 added lane(), 7,585 B and 2d6a7b90 until 1251 added nameIt(), 6,696 B and ef01ffff until 1228 added signature() and sigWords(), 5,603 B and e44ad431 until 1217 added heads(), 5,373 B and cbe364e1 until 1216 added base()), BEGIN line to END line, no trailing newline', () => {
  assert.ok(fs.existsSync(TEMPLATE), 'scripts/dev/templates/score-view.js exists');
  const t = fs.readFileSync(TEMPLATE, 'utf8');
  assert.equal(Buffer.byteLength(t), 19961); assert.equal(sha1(t).slice(0, 8), '2276234a');   // 1321: was 19717 / 33b523ad; 1302: was 18746 / 6370a965; 1286: was 17452 / 0e705730; 1270: was 11226 / c42a5296; 1269: was 9607 / daee7926; 1268: was 9310 / d4eb4ad7; 1263: was 8142 / b1bb89ff; 1251: was 7585 / 2d6a7b90; 1228: was 6696 / ef01ffff; 1217: was 5603 / e44ad431; 1216: was 5373 / cbe364e1
  assert.ok(t.startsWith('  // ==== scale view BEGIN')); assert.ok(/  \/\/ ==== scale view END[^\n]*$/.test(t), 'ends on the END line'); assert.equal(t.split('scale view BEGIN').length, 2); assert.equal(t.split('scale view END').length, 2);
  assert.equal(scoreViewTemplate(), t);
});

test('1209.2 every one of the 13 block pages carries the template as its block, exactly once (the player included); the 14th staff page, tune_shifter, carries it too since 1276', () => {
  const t = scoreViewTemplate();
  assert.equal(BLOCK_PAGES.length, 13);
  for (const p of BLOCK_PAGES) { const h = read(p); assert.equal(regionOf(h), t, p); assert.equal(h.split(t).length, 2, `${p}: once`); }
  assert.equal(regionOf(read('music_instruments/resources/html/tune_shifter.html')), t);   // 2026-12-24-1276 (deliberate): it had its own drawer (the driver's answer (e) of 1201b); goal c, accepted 2026-12-24, wants one drawer
});

test('1209.3 playerBlocks takes the "scale view" from the template, whatever the player page says; its other blocks still come from the player', () => {
  const player = read(PLAYER), t = scoreViewTemplate();
  const tampered = player.replace(regionOf(player), regionOf(player).replace('drawStaff', 'drawStaffX'));
  assert.notEqual(tampered, player);
  const { block } = playerBlocks(tampered);
  assert.equal(block('scale view'), t, 'the template, not the tampered region');
  assert.equal(block('piano voice'), playerBlocks(player).block('piano voice'));
  assert.ok(block('scale core').length > 1000);
});

test('1209.4 withScoreView rewrites ONLY the region of the page: identity on a page that is right, restores a hand-edited region, refuses a page with no region or two', () => {
  const player = read(PLAYER), t = scoreViewTemplate();
  assert.equal(withScoreView(player), player, 'the player as it is: nothing moves');
  const edited = player.replace(regionOf(player), regionOf(player).replace('CLEF_D', 'CLEF_E'));
  assert.notEqual(edited, player); assert.equal(withScoreView(edited), player, 'a hand edit inside the region is undone');
  assert.throws(() => withScoreView(player.replace('// ==== scale view BEGIN', '// ==== scale viewX BEGIN')), /no "scale view" block/);
  assert.throws(() => withScoreView(player + '\n  // ==== scale view BEGIN\n  // ==== scale view END\n'), /more than one/);
  // the edges (mutants): END before BEGIN, ONE extra BEGIN, ONE extra END, and the END line as the last line of the file with no newline
  assert.throws(() => withScoreView('  // ==== scale view END\nx\n  // ==== scale view BEGIN\n'), /no "scale view" block/);
  assert.throws(() => withScoreView(player + '\n  // ==== scale view BEGIN\n'), /more than one/);
  assert.throws(() => withScoreView(player + '\n  // ==== scale view END\n'), /more than one/);
  assert.equal(withScoreView('head\n  // ==== scale view BEGIN\nOLD\n  // ==== scale view END'), 'head\n' + t, 'END on the last line, no newline: the region is the template and nothing is added or lost');
  assert.equal(withScoreView('head\n  // ==== scale view BEGIN\nOLD\n  // ==== scale view END\ntail\n'), 'head\n' + t + '\ntail\n');
  const outside = edited.slice(0, edited.indexOf('  // ==== scale view BEGIN')) + 'X' + edited.slice(edited.indexOf('  // ==== scale view BEGIN'));
  assert.equal(withScoreView(outside).startsWith(player.slice(0, player.indexOf('  // ==== scale view BEGIN')) + 'X'), true, 'text outside the region is left alone');
});

test('1209.5 make-scale-exercises.mjs on a vault whose player has a hand-edited region puts the template back and writes the five pages the bundle has (run as the script, in a temp vault)', () => {
  const tmp = fs.mkdtempSync(path.join(process.env.FORGE_EVIDENCE_TMP ?? path.join(os.homedir(), '.forge-mem-evidence'), 'score-view-1209-'));
  try {
    const dir = path.join(tmp, 'scales/resources/html'); fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(path.join(BUNDLE, 'captions.json'), path.join(tmp, 'captions.json'));
    fs.copyFileSync(path.join(BUNDLE, 'scales/resources/html/scale_ear_name_the_scale.html'), path.join(dir, 'scale_ear_name_the_scale.html'));   // 2026-12-19-1218: the script also re-writes this hand-owned page (scale core and spelling)
    const player = read(PLAYER); fs.writeFileSync(path.join(dir, 'scale_player.html'), player.replace(regionOf(player), regionOf(player).replace('CLEF_D', 'CLEF_E')));
    execFileSync('node', [path.join(ROOT, 'scripts/dev/make-scale-exercises.mjs'), '--vault', tmp], { stdio: 'pipe' });
    assert.equal(fs.readFileSync(pagePath(path.join(dir, 'scale_player.html')), 'utf8'), player, 'the player page is back to the template');
    assert.equal(fs.readFileSync(pagePath(path.join(dir, 'scale_ear_name_the_scale.html')), 'utf8'), read('scales/resources/html/scale_ear_name_the_scale.html'), 'the ear page is what the bundle has (1218)');
    for (const f of ['scale_build_major', 'scale_build_natural_minor', 'scale_build_modes_and_minor', 'scale_build_other_scales', 'scale_ear_build_the_scale']) assert.equal(fs.readFileSync(pagePath(path.join(dir, f + '.html')), 'utf8'), read(`scales/resources/html/${f}.html`), f);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('1209.6 the three generators and the core read the block from the template (no generator reads the block out of the player page)', () => {
  const core = fs.readFileSync(path.join(ROOT, 'scripts/dev/gadget-template-core.mjs'), 'utf8');
  assert.match(core, /templates\/score-view\.js/);
  const scale = fs.readFileSync(path.join(ROOT, 'scripts/dev/make-scale-exercises.mjs'), 'utf8');
  assert.match(scale, /withScoreView\(/); assert.doesNotMatch(scale, /block\('scale view'\)/, 'the scale generator no longer reads the block from the player');
  for (const g of ['make-circle-gadgets.mjs', 'make-triad-gadgets.mjs']) assert.match(fs.readFileSync(path.join(ROOT, 'scripts/dev', g), 'utf8'), /playerBlocks\(/, g);
});

test('1209.7 the orphan scale_player_basic.html is gone: not in the bundle, no test, no measure line', () => {
  assert.ok(!fs.existsSync(path.join(BUNDLE, 'scales/resources/html/scale_player_basic.html')));
  assert.ok(!fs.existsSync(path.join(ROOT, 'src/scale-player-basic.test.ts')));
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'scripts/dev/measure-step-gadgets.mjs'), 'utf8'), /scale[_-]player[_-]basic/);
});

test('1209.8 every one of the 14 staff pages has a SHA row (7 before this prompt, 14 now), and the table pins the bundle copy', () => {
  assert.equal(STAFF_PAGES.length, 14);
  for (const p of STAFF_PAGES) {
    const row = GADGET_SHAS[p]; assert.ok(row, `${p} has a row`);
    assert.equal(row.whole, crypto.createHash('sha256').update(read(p)).digest('hex'), p);
    assert.ok(GENERATED_GADGETS.includes(p), `${p} is in the updater's list`);
  }
});
