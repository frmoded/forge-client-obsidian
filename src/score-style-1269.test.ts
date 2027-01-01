// 2026-12-24-1269 (goal d, step 1): the look of the staff is one object, STYLE, in the score block. Its default draws what the block drew before, to the letter; every field of it moves the drawing; nothing outside it says how thick, how big or what colour.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { openPage } from './test-support/staff-names-1251.ts';
import { svgWalk } from './test-support/svg-walk-1269.ts';
import { pagePath, retiredIn } from '../scripts/dev/retired-pages.mjs';
const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const PAGES = [...walk(BUNDLE), ...retiredIn(BUNDLE)].filter((f) => f.endsWith('.html') && undoTo(fs.readFileSync(pagePath(f), 'utf8'), '1269').includes('// ==== scale view BEGIN')).map((f) => path.relative(BUNDLE, f)).filter((f) => f !== 'chord/resources/html/chord_explorer.html' && !/\/(score_edit|scale_build|scale_build_one|scale_build_chosen|triad_page)\.html$/.test(f)).sort();   // 2026-12-25-1300 (deliberate): and the score editor, a page born after this step (score-edit-1300.test.ts); 2026-12-28-1311 (deliberate): and the merged triad page (triad-page-1311.test.ts); 2026-12-28-1310 (deliberate): and the two merged scale-building pages (scale-build-merged-1310.test.ts).   // 2026-12-24-1278 (deliberate): and the chord explorer, built with the block after this step.   // 2026-12-24-1276 (deliberate): asked of the page as this step left it; the Tune Shifter got the block later
const now = (f: string): string => undoTo(fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8'), '1269'), was = (f: string): string => undoThrough(fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8'), '1269');
const SHOW = 'scales/resources/html/score_show.html', PLAYER = 'scales/resources/html/scale_player.html', BOARD = 'circle_of_fifths/resources/html/circle_to_score.html', KEY = 'triads/resources/html/triad_build_the_triads_of_a_key.html';
/** The 20 pages as music-theory 0.11.248 shipped them. */
const BEFORE: Record<string, string> = {
  'chord_progressions/resources/html/chords_of_a_key.html': '787054dd35ae927f',
  'circle_of_fifths/resources/html/circle_exercise_key_to_signature.html': 'ed5462f57ee6d108',
  'circle_of_fifths/resources/html/circle_exercise_signature_counts.html': 'f46521bda90f19f6',
  'circle_of_fifths/resources/html/circle_exercise_signature_to_key.html': '17c550b519f41f9d',
  'circle_of_fifths/resources/html/circle_of_fifths.html': 'd2202b18f0fd3e25',
  'circle_of_fifths/resources/html/circle_of_fifths_with_diminished.html': 'ab3888a6767e640a',
  'circle_of_fifths/resources/html/circle_to_score.html': '2cdd5281efd45b45',
  'scales/resources/html/scale_build_major.html': 'f0c3d294d5547fa0',
  'scales/resources/html/scale_build_modes_and_minor.html': '0b7e30724875268e',
  'scales/resources/html/scale_build_natural_minor.html': 'a7ddc0dbe744b377',
  'scales/resources/html/scale_build_other_scales.html': '607b3f00d5a2ad69',
  'scales/resources/html/scale_ear_build_the_scale.html': '3b53c448aa7231e3',
  'scales/resources/html/scale_player.html': 'aa0f18aac3e1bb90',
  'scales/resources/html/scale_write_the_scale.html': '31b6aba59436ec90',
  'scales/resources/html/score_show.html': '1ec822ead5c0ae0a',
  'triads/resources/html/triad_build_a_triad.html': 'bb65141255ee37f5',
  'triads/resources/html/triad_build_the_triads_of_a_key.html': '7b929487da2297ca',
  'triads/resources/html/triad_from_a_scale.html': 'd6a71991ddaf64ae',
  'triads/resources/html/triad_from_a_scale_by_degree.html': 'db58647dd7d56705',
  'triads/resources/html/triad_kinds.html': 'ef9e7180b9e5823f',
};
const withStyle = (h: string, field: string, value: string): string => { const re = new RegExp(`(var STYLE = \\{[^}]*\\b${field}: )[^,}]+`); assert.match(h, re, field); return h.replace(re, (_m, a) => a + value); };

test('1269.1 the 20 pages with the block: the seeded walk of 40 presses draws the same svgs, letter for letter, as with 1269 taken back; no page error', () => {
  assert.equal(PAGES.length, 20); let steps = 0;
  for (const f of PAGES) {
    const a = svgWalk(now(f), 40), b = svgWalk(was(f), 40); assert.deepEqual(a.errors, [], f); assert.equal(a.steps.length, b.steps.length, f); if (f !== SHOW) assert.ok(a.steps.length > 1, f);
    a.steps.forEach((s, i) => assert.ok(s === b.steps[i], `${f}: the drawing after press ${i} moved`)); steps += a.steps.length;
  }
  assert.ok(steps > 600, `${steps} drawings compared`);
});

test('1269.2 control: a head 0.1 wider is seen on the player, the Time board and the triads of a key', () => {
  for (const f of [PLAYER, KEY, BOARD]) assert.notDeepEqual(svgWalk(withStyle(now(f), 'headRx', '5.7'), 40).steps, svgWalk(now(f), 40).steps, f);
});

test('1269.3 every field of STYLE moves a drawing the way it says; the object holds exactly these fields', () => {
  const FIELDS: [string, string, string, RegExp][] = [
    ['half', '5', PLAYER, /<svg id="staff"[^>]*viewBox="0 0 460 100"/], ['line', '0.6', PLAYER, /class="staffline"[^>]*style="stroke-width:0\.6;"/], ['lineInk', '"#123456"', PLAYER, /class="staffline"[^>]*style="stroke:#123456;"/], ['ledger', '1.1', PLAYER, /class="ledger"[^>]*style="stroke-width:1\.1;"/],
    ['head', '1.7', PLAYER, /<ellipse[^>]*style="stroke-width:1\.7;"/], ['headRx', '7.1', PLAYER, /rx="7\.1"/], ['headRy', '4.7', PLAYER, /ry="4\.7"/], ['headTilt', '0', PLAYER, /transform="rotate\(0 /], ['ledgerHalf', '10', PLAYER, /class="ledger"/],
    ['stem', '0.9', BOARD, /class="stem"[^>]*style="stroke-width:0\.9;"/], ['bar', '1.3', BOARD, /class="barline"[^>]*style="stroke-width:1\.3;"/], ['clefX', '4.4', PLAYER, /transform="translate\(4\.4 /], ['clefInk', '"#010203"', PLAYER, /fill="#010203"/],
    ['signDx', '8', PLAYER, /class="acc/], ['signDy', '3', KEY, /class="acc/], ['signSize', '16', KEY, /class="acc[^>]*style="font-size:16px"/], ['keyDx', '8.8', KEY, /class="acc sig"/]];
  const object = /var STYLE = \{([^}]*)\}/.exec(now(PLAYER))![1]!; assert.deepEqual(object.split(',').map((s) => s.split(':')[0]!.trim()), FIELDS.map((f) => f[0]).sort((a, b) => object.indexOf(` ${a}: `) - object.indexOf(` ${b}: `))); assert.equal(object.split(',').length, FIELDS.length);
  for (const [field, value, f, sees] of FIELDS) {
    const a = svgWalk(withStyle(now(f), field, value), 40), b = svgWalk(now(f), 40); assert.deepEqual(a.errors, [], field); assert.ok(a.steps.join() !== b.steps.join(), `${field} moves nothing`); assert.match(a.steps.join('\n'), sees, field); if (new RegExp(`\\b${field}: null`).test(object)) assert.doesNotMatch(b.steps.join('\n'), sees, `${field} is the page's own today`);
  }
});

test('1269.4 the block says a size, a tilt or a colour of a drawn thing nowhere but in STYLE, and draws every line, head and sign with line(), head() and sign()', () => {
  const h = now(PLAYER), block = h.slice(h.indexOf('  // ==== scale view BEGIN'), h.indexOf('  // ==== scale view END')), code = block.replace(/^\s*\/\/.*$/gm, '').replace(/var STYLE = [^\n]*/, '').replace(/var CLEF_D = [^\n]*/, '');
  assert.equal(code.split('el("line"').length, 2); assert.equal(code.split('el("ellipse"').length, 2); assert.equal(code.split('el("text"').length, 2); assert.doesNotMatch(code, /#[0-9A-Fa-f]{6}|rotate\(-?\d|\+ 4\.5|headRx - 9|5\.6|3\.9/);
  const board = now(BOARD), own = board.slice(board.indexOf('// ==== scale view END')); assert.doesNotMatch(own, /el\("line", \{ "class": "(staffline|barline|stem|ledger)"/); assert.ok(own.split(' line("').length > 6);
});

test('1269.5 the pages: with 1269 taken back each is the page of music-theory 0.11.248; in every page but the Time board only the block moved', () => {
  const shas = Object.fromEntries(PAGES.map((f) => [f, crypto.createHash('sha256').update(was(f)).digest('hex').slice(0, 16)])); assert.deepEqual(shas, BEFORE);
  const block = (h: string): string => h.slice(h.indexOf('  // ==== scale view BEGIN'), h.indexOf('  // ==== scale view END'));
  for (const f of PAGES) if (f !== BOARD) assert.equal(now(f).replace(block(now(f)), ''), was(f).replace(block(was(f)), ''), f);
});
