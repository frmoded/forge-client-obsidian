// 2026-12-23-1251 (score widget step 5, DELIBERATE byte change in all 19 pages that carry the score block): the name of the staff, and of the 14 things on it you can press, is a hidden text (`nameIt(node, id, words)` in the block) and no longer an `aria-label`,
// which some browsers draw as a tooltip. Nothing to see, no height, no note changes; the words are the same words. Design: forge-moda-bootstrap projects/score-widget-step-5-design-2026-12-23.md. In real Chrome: projects/score-widget-step-5-probe.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { scoreViewTemplate } from '../scripts/dev/gadget-template-core.mjs';
import { nameOf, nameWalk, openPage } from './test-support/staff-names-1251.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { pagePath, retiredIn } from '../scripts/dev/retired-pages.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
/** The 19 pages before 1251 (client da7cd900, vault 59c8347 = 0.11.241): bytes, and the first 16 hex digits of the SHA-256 of the whole file. */
const BEFORE: Record<string, [number, string]> = {
  'chord_progressions/chords_of_a_key.html': [45387, '88d0b8c305c704cd'],
  'circle_of_fifths/circle_exercise_key_to_signature.html': [55083, 'cff0a11ed3280c49'],
  'circle_of_fifths/circle_exercise_signature_counts.html': [71849, '3a0f4efddb072474'],
  'circle_of_fifths/circle_exercise_signature_to_key.html': [60170, 'de7da8c987e7a99b'],
  'circle_of_fifths/circle_of_fifths.html': [72033, '12a6c221af1789aa'],
  'circle_of_fifths/circle_of_fifths_with_diminished.html': [79543, '1cff2645fb7fe4b3'],
  'circle_of_fifths/circle_to_score.html': [127156, 'c7c4e563293628b5'],
  'scales/scale_build_major.html': [63657, 'd2b123897ac91eb9'],
  'scales/scale_build_modes_and_minor.html': [66091, 'a528eb8968da4564'],
  'scales/scale_build_natural_minor.html': [63673, '799303522e4db9f2'],
  'scales/scale_build_other_scales.html': [66074, '3909364d67bad6f4'],
  'scales/scale_ear_build_the_scale.html': [66054, '22cdad188afb06ff'],
  'scales/scale_player.html': [46800, '47e02c839a0de0b1'],
  'scales/scale_write_the_scale.html': [60045, '682c796223ec3138'],
  'triads/triad_build_a_triad.html': [47186, 'a9e3b8cba8c23ed1'],
  'triads/triad_build_the_triads_of_a_key.html': [58912, 'bcd18026be5362d2'],
  'triads/triad_from_a_scale.html': [54316, '7faa3941b3d637fb'],
  'triads/triad_from_a_scale_by_degree.html': [54420, '71575b4370be0006'],
  'triads/triad_kinds.html': [45469, '1b5d57aacd85e4a5'],
};
const fileOf = (p: string): string => path.join(BUNDLE, p.replace('/', '/resources/html/'));
const raw = (p: string): string => fs.readFileSync(pagePath(fileOf(p)), 'utf8');
const page = (p: string): string => undoTo(raw(p), '1251');
const PRESSES = 60;

test('1251.1 the 19 pages are all the pages with the score block; on none of them does the staff, or anything on it, carry an aria-label or a title, after any of 60 presses; the block and the pages set none', () => {
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  assert.deepEqual([...walk(BUNDLE), ...retiredIn(BUNDLE)].filter((f) => f.endsWith('.html') && undoThrough(fs.readFileSync(pagePath(f), 'utf8'), '1276').includes('// ==== scale view BEGIN')).map((f) => path.relative(BUNDLE, f).replace('/resources/html/', '/')).filter((f) => f !== 'scales/score_show.html' && !/^(scales\/(score_edit|scale_build|scale_build_one|scale_build_chosen)|triads\/triad_page)\.html$/.test(f) && f !== 'chord/chord_explorer.html').sort(), Object.keys(BEFORE).sort());          // 2026-12-25-1300 (deliberate): and the score editor, a page born after this step (score-edit-1300.test.ts); 2026-12-28-1311 (deliberate): and the merged triad page (triad-page-1311.test.ts); 2026-12-28-1310 (deliberate): and the two merged scale-building pages. 2026-12-24-1278 (deliberate): and the chord explorer (its names: chord-explorer-1278.test.ts). 2026-12-24-1268 (deliberate): and the locked score, which has nothing to press (its names: score-show-1268.test.ts); 2026-12-24-1276 (deliberate): and the Tune Shifter (its names: tune-shifter-block-1276.test.ts)
  const left: string[] = [];
  for (const p of Object.keys(BEFORE)) {
    const h = page(p), w = nameWalk(h, PRESSES); assert.deepEqual(w.errors, [], p); assert.ok(w.steps.length > 1, `${p}: something was pressed`);
    if (/staff\.setAttribute\("aria-label"|<svg id="staff"[^>]*aria-label=/.test(h)) left.push(`${p}: in the text`);
    const n = Math.max(...w.steps.map((s) => s.labels)); if (n) left.push(`${p}: ${n} at once`);
  }
  assert.deepEqual(left, []);
});

test('1251.2 the names are the SAME names: a frozen walk of every page and of the same page before 1251 gives the same list after every press, word for word', () => {
  let read = 0, pressable = 0;
  for (const p of Object.keys(BEFORE)) {
    const now = nameWalk(page(p), PRESSES).steps, was = nameWalk(undoThrough(raw(p), '1251'), PRESSES).steps;
    assert.deepEqual(now.map((s) => s.names), was.map((s) => s.names), p);
    if (p.endsWith('circle_to_score.html')) continue;          // the row of bars has a name of its own; the block's staff has none there
    for (const s of now) { assert.ok(s.names[0], `${p}: the staff has a name in every state`); assert.ok(s.names.every((n) => n && !n.includes('(no #')), p); read += s.names.length; pressable += s.names.length - 1; }
  }
  assert.ok(read > 1000, `names read: ${read}`); assert.ok(pressable > 100, `of things on the staff: ${pressable}`);
});

test('1251.3 the 14 things you press on a staff: the seven letters of key_to_signature and the seven chords of triads_of_a_key, each with a text of its own', () => {
  const seen = (p: string, prefix: string): string[] => { const win = openPage(page(p)), d = win.document; let out: string[] = []; const steps = [...d.querySelectorAll('button')];
    const look = (): void => { const g = [...d.querySelectorAll('#staff [role="button"]')]; if (g.length > out.length) out = g.map((e: any) => `${e.getAttribute('aria-labelledby')}=${nameOf(e)}`); };
    look(); for (const b of steps) { if (!b.disabled && !/play|stop|hear/i.test(b.id + b.textContent)) b.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); look(); }
    assert.ok(out.every((s) => s.startsWith(prefix)), out.join()); win.happyDOM?.abort?.(); return out; };
  const letters = seen('circle_of_fifths/circle_exercise_key_to_signature.html', 'pick-name-'); assert.equal(new Set(letters).size, 7, letters.join()); assert.deepEqual(letters.map((s) => s.split('=')[1]).sort(), ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  const chords = seen('triads/triad_build_the_triads_of_a_key.html', 'chord-name-'); assert.equal(new Set(chords).size, 7, chords.join()); chords.forEach((s, i) => assert.match(s, new RegExp(`^chord-name-${i + 1}=Triad on degree ${i + 1}`)));
});

test('1251.4 nameIt: one hidden span beside the svg, reused at the next draw; a thing on the staff gets its span beside the svg too; no words: no name and no span', () => {
  const t = scoreViewTemplate(); assert.equal(t.split('function nameIt(').length, 2, 'defined once, in the block'); assert.doesNotMatch(t, /setAttribute\("aria-label"/);
  const src = /  function nameIt\(node, id, words\) \{[\s\S]*?\n  \}\n/.exec(t)![0], win = openPage('<div id="box"><svg id="staff"><g id="g"></g></svg><p id="after"></p></div><script>void 0;</script>'), d = win.document;
  const nameIt = win.eval(`(function () { var $ = function (id) { return document.getElementById(id); };\n${src} return nameIt; })()`), staff = d.getElementById('staff'), order = (): string => [...d.getElementById('box').children].map((e: any) => e.id).join();
  nameIt(staff, 'staff-name', ''); assert.equal(order(), 'staff,after'); assert.equal(staff.hasAttribute('aria-labelledby'), false);
  nameIt(staff, 'staff-name', 'Treble staff'); assert.equal(order(), 'staff,staff-name,after'); assert.equal(d.getElementById('staff-name').className, 'sr'); assert.equal(nameOf(staff), 'Treble staff');
  nameIt(staff, 'staff-name', 'Treble staff: C'); assert.equal(order(), 'staff,staff-name,after', 'the same span'); assert.equal(nameOf(staff), 'Treble staff: C');
  const g = d.getElementById('g'); nameIt(g, 'pick-name-0', 'C'); assert.equal(order(), 'staff,pick-name-0,staff-name,after', 'not inside the svg'); assert.equal(nameOf(g), 'C'); assert.equal(g.children.length, 0);
  for (const p of Object.keys(BEFORE)) assert.match(raw(p), /\.sr ?\{[^}]*position: ?absolute/, `${p}: has the class that hides a text from the eye`);
  const board = openPage(page('circle_of_fifths/circle_to_score.html')); assert.equal(board.document.querySelectorAll('[aria-labelledby="staff-name"]').length, 0); assert.equal(board.document.getElementById('staff-name'), null); board.happyDOM?.abort?.(); win.happyDOM?.abort?.();
});

test('1251.5 NOTHING ELSE moved: with 1251 taken back each of the 19 pages is the page before, byte for byte; a page grows by 520 to 624 bytes, 10,127 in all; any other page comes back as it is', () => {
  let grew = 0;
  for (const [p, [bytes, sha]] of Object.entries(BEFORE)) {
    const was = undoThrough(raw(p), '1251'), more = Buffer.byteLength(page(p)) - bytes; grew += more;
    assert.equal(Buffer.byteLength(was), bytes, p); assert.equal(crypto.createHash('sha256').update(was).digest('hex').slice(0, 16), sha, p); assert.ok(more >= 520 && more <= 624, `${p}: +${more}`);
  }
  assert.equal(grew, 10127); const other = fs.readFileSync(pagePath(path.join(BUNDLE, 'music_instruments/resources/html/tune_shifter.html')), 'utf8'); assert.equal(undoThrough(other, '1251'), undoTo(other, '1251'));
});
