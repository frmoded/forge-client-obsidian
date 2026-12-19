// 2026-12-17-1179 (circle-family step 5): the wheel block takes an optional NAMING HOOK. `opts.labelOf(ring, k)` returns the id of a hidden span and the seat points at it with aria-labelledby; the pages (the explorer, the five exercises
// that have a wheel, the progression pages) supply their spans, and no wheel gadget carries an `aria-label` on a seat, a chord mark or a move arrow, nor a `title` anywhere (zero tooltips). The rule of the step: what a screen reader SAYS does
// not change, only how the name is attached. So: (1) with the hook off the wheel is byte for byte today's; (2) with it on the only difference is the attribute and the spans; (3) the names of all fourteen pages, walked as a learner walks them,
// are the names they had before (src/test-support/wheel-names-1179.json, frozen from music-theory 804656b; the real-Chrome transcript is the stronger proof); (4) no `aria-label` on a seat, mark or arrow and no `title`, after every step.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

// @ts-expect-error the generator is a plain .mjs module
import { PROGRESSION_FILES, buildProgressionGadget } from '../scripts/dev/make-progression-gadget.mjs';
import { accessibleName } from './test-support/accessible-name.ts';
import crypto from 'node:crypto';
import { open, undo1179, walk, type Walk } from './test-support/wheel-names-1179.ts';
import { undo1183 } from './test-support/wheel-names-1183.ts';
import { undo1201c } from './test-support/hear-together-1201c.ts';   // 2026-12-18-1201c: the pre-1179 page is the page without the Together buttons too
import { undo1196 } from './test-support/wheel-names-1196.ts';   // 2026-12-18-1196: the neighbours and hear-the-distance wheels print counts now; those two pages are pinned as they were, so 1196 is taken back first
import { undo1185 } from './test-support/wheel-names-1185.ts';   // 2026-12-18-1185: and the progression pages' arrows are curves now; taken back too   // 2026-12-17-1183: the progression pages' F♯/G♭ name is one row now; this byte pin is of the pre-1179 page, so 1183 is taken back too
import { undo1218 } from './test-support/undo-1218.ts';   // 2026-12-19-1218: the spelling rule is one statement (the spelling block in 25 pages): taken back FIRST (before undo1217), so the older page is rebuilt from today's
import { undo1217 } from './test-support/undo-1217.ts';   // 2026-12-19-1217: the head loop is one statement (heads() in the score block): taken back FIRST (before undo1216), so the pre-1216 page is rebuilt from today's
import { undo1216 } from './test-support/undo-1216.ts';   // 2026-12-19-1216: the staff base is one statement (base() in the score block): taken back FIRST, so the pre-1154/1168/1179 pins still hold

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const FROZEN: Record<string, Walk> = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/test-support/wheel-names-1179.json'), 'utf8'));
const BEFORE_SHAS: Record<string, string> = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/test-support/wheel-before-1179-shas.json'), 'utf8'));
const PLAIN: Record<string, string> = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/test-support/wheel-plain-1179.json'), 'utf8'));

let dir: string | null = null;
function circleDir(): string {
  if (dir) return dir;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1179-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans its temp dir */ } });
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
  fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  dir = path.join(tmp, 'circle_of_fifths/resources/html'); return dir;
}
const CIRCLE = ['circle_of_fifths.html', 'circle_of_fifths_with_diminished.html', 'circle_exercise_outer_ring.html', 'circle_exercise_inner_ring.html', 'circle_exercise_augmented_ring.html', 'circle_exercise_signature_counts.html', 'circle_exercise_signature_to_key.html', 'circle_exercise_neighbours.html', 'circle_exercise_hear_distance.html'];
const PROGRESSION = (PROGRESSION_FILES as string[]).map((f) => f.split('/').pop()!);
const pageOf = (f: string): string => (CIRCLE.includes(f) ? fs.readFileSync(path.join(circleDir(), f), 'utf8') : buildProgressionGadget(VAULT, 'chord_progressions/resources/html/' + f));
const ALL = [...CIRCLE, ...PROGRESSION];

function build(html: string, opts: Record<string, unknown>): { svg: any; p: ReturnType<typeof open> } {
  const p = open(html, true), svg = p.doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); p.doc.body.appendChild(svg); p.win.__wheel.buildWheel(svg, { onPick() {}, ...opts }); return { svg, p };
}

test('1179 1: with the hook off the wheel is byte for byte what it was (plain, with counts, with the grey outer ring, with the named outer ring)', () => {
  const h = pageOf('circle_of_fifths.html');
  for (const [k, opts] of Object.entries({ plain: { counts: false }, counts: { counts: true }, grey: { counts: false, outerRing: 'grey' }, on: { counts: true, outerRing: 'on' } })) {
    const { svg } = build(h, opts as Record<string, unknown>); assert.equal(svg.outerHTML, PLAIN[k], `the ${k} wheel with no hook`);
  }
});

test('1179 2: with the hook on, every seat of the two rings points at the hidden span the hook named, and that is the ONLY difference from the wheel without it', () => {
  const h = pageOf('circle_of_fifths.html');
  const { svg, p } = build(h, { counts: true, labelOf: (ring: string, k: number) => `w-${ring}-${k}` });
  const seats = [...svg.querySelectorAll('g.seg.major, g.seg.minor')];
  assert.equal(seats.length, 24);
  for (const g of seats) assert.equal(g.getAttribute('aria-labelledby'), `w-${g.getAttribute('data-ring')}-${g.getAttribute('data-sector')}`);
  assert.equal(svg.querySelectorAll('[aria-label]').length, 0, 'the wheel itself sets no aria-label');
  assert.equal(svg.outerHTML.replace(/ aria-labelledby="[^"]*"/g, ''), PLAIN.counts, 'without the attribute it is the wheel without the hook');
  // a hook that answers nothing for a seat leaves that seat alone
  const { svg: s2 } = build(h, { counts: true, labelOf: (ring: string, k: number) => (ring === 'major' && k === 3 ? 'only-this' : null) });
  assert.deepEqual([...s2.querySelectorAll('[aria-labelledby]')].map((g: any) => g.getAttribute('data-ring') + g.getAttribute('data-sector')), ['major3']);
  assert.ok(p.win.__wheel.wheelSeatNames, 'the usual supplier of the hook is in the wheel block');
});

test('1179 3: the usual supplier: one hidden span per seat in a screen-reader-only box next to the wheel, `say` sets what the seat reads, `words` gives it back; no title, no aria-label', () => {
  const h = pageOf('circle_of_fifths.html');
  const p = open(h, true), svg = p.doc.createElementNS('http://www.w3.org/2000/svg', 'svg'), box = p.doc.createElement('div'); box.appendChild(svg); p.doc.body.appendChild(box);
  const names = p.win.__wheel.wheelSeatNames(svg), segs = p.win.__wheel.buildWheel(svg, { onPick() {}, labelOf: names.labelOf });
  const g = segs.major[3]; names.say(g, 'A major, 3 sharps');
  assert.equal(accessibleName(g), 'A major, 3 sharps'); assert.equal(names.words(g), 'A major, 3 sharps'); assert.equal(g.getAttribute('aria-label'), null);
  const own = box.nextElementSibling; assert.equal(own.className, 'sr', 'the box is hidden by its class, as the other naming spans are'); assert.equal(own.querySelectorAll('span').length, 24, 'one span per seat');
  assert.equal(p.doc.querySelectorAll('[title]').length, 0);
});

for (const f of ALL) {
  test(`1179 4 ${f}: what a screen reader says on this wheel is what it said before, in every step of the walk (first render, ${PROGRESSION.includes(f) ? 'every preset in two keys, a step more, less, a mark moved' : 'a press on every seat'})`, () => {
    const before = FROZEN[f], now = walk(undo1196(pageOf(f)));   // 2026-12-18-1196: what the pages said before the counts (the counts' own words are pinned in exercise-counts-1196.test.ts)
    assert.deepEqual(now.steps, before.steps, 'the same steps');
    assert.deepEqual(now.first, before.first, 'the names at the first render, one by one');
    now.hashes.forEach((h, i) => assert.equal(h, before.hashes[i], `step ${i} (${now.steps[i]})`));
  });
  test(`1179 5 ${f}: no seat, mark or move arrow carries an aria-label, and nothing on the page carries a title, in any step`, () => {
    const html = pageOf(f);
    assert.doesNotMatch(html, /\stitle\s*=\s*"|setAttribute\("title"|createElementNS\([^)]*"title"/, 'no title attribute (and no svg <title>, which a browser draws as a tooltip) written by the page');
    walk(html, (doc, step) => {
      const bad = [...doc.querySelectorAll('#wheel g.seg[aria-label], #wheel g.mark[aria-label], #wheel g.move[aria-label], #wheel g.seg *[aria-label], #wheel g.mark *[aria-label], #wheel g.move *[aria-label]')];
      assert.equal(bad.length, 0, `${step}: ${bad.length} seat/mark/arrow with an aria-label (${bad.slice(0, 2).map((b: any) => b.getAttribute('aria-label')).join(' | ')})`);
      assert.equal(doc.querySelectorAll('[title], svg title').length, 0, `${step}: a title`);
    });
  });
}

test('1179 6: the undo the older tests use is exact: every wheel page with 1179 taken back is the page as music-theory 804656b shipped it, byte for byte (SHA-256 of the whole file)', () => {
  assert.deepEqual(Object.keys(BEFORE_SHAS).sort(), [...ALL].sort());
  for (const f of ALL) assert.equal(crypto.createHash('sha256').update(undo1185(undo1183(undo1179(undo1196(undo1201c(undo1216(undo1217(undo1218(pageOf(f)))))))))).digest('hex'), BEFORE_SHAS[f], `${f}: the pre-1179 page`);
});
test('1179 7: CONTROL - the transcript check goes red when one label is dropped or reworded: the page with the inner ring\'s "empty" reworded, and the page with the middle ring\'s names left out, each differ from the frozen names', () => {
  const html = pageOf('circle_exercise_outer_ring.html'), want = FROZEN['circle_exercise_outer_ring.html'];
  const reworded = html.replace('"Inner ring, empty"', '"Inner ring, blank"'); assert.notEqual(reworded, html);
  assert.notDeepEqual(walk(reworded).first, want.first, 'a reworded label is seen');
  const dropped = html.replace(/seatNames\.say\(segs\.major\[k\], [^;]*;/, ''); assert.notEqual(dropped, html);
  assert.notDeepEqual(walk(dropped).first, want.first, 'a dropped label is seen');
  assert.deepEqual(walk(html).first, want.first, 'the undamaged page passes');
});
