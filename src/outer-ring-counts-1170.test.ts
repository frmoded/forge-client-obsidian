// 2026-12-16-1170 - the "build the outer ring" exercise (circle_exercise_augmented_ring.html) prints the number of sharps and flats in every MIDDLE-ring seat from the first render (driver, 2026-12-16: "always show the
// sharp/flat count once we know in theory how they are done"), as the inner-ring exercise does since 1162, and each major seat's label ends with the count words, as there since 1166. Nothing else moves: the
// transcript hash was taken from the generated page BEFORE the change.
import { undoThrough } from './test-support/page-undo-registry.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { seeded } from './test-support/interval-ear-core-checks.ts';
import { accessibleName } from './test-support/accessible-name.ts';
import { labelOf } from './test-support/wheel-names-1179.ts';   // 2026-12-17-1179: a seat's name is the hidden span it points at; the transcript hash reads it where it read the aria-label (the golden hash stays)

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
let generated: string | null = null;
function page(): string {
  if (!generated) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1170-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
    fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    // 2026-12-20-1224: the seat names of every wheel became words with both spellings at six; these tests pin the page as it was BEFORE that step (the registry takes it back), and 1224 pins the new names (src/seat-names-1224.test.ts)
    generated = undoThrough(fs.readFileSync(path.join(tmp, 'circle_of_fifths/resources/html/circle_exercise_augmented_ring.html'), 'utf8'), '1224');
  }
  return generated;
}
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);

function open(h = page()) {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(7);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const seg = (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  const click = (ring: string, k: number) => seg(ring, k).dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const text = (id: string): string => doc.getElementById(id).textContent.trim();
  const counts = (ring: string): string[][] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => [...g.querySelectorAll('text.count')].map((t: any) => (t.textContent ?? '').trim()));
  const labels = (): string[] => [...doc.querySelectorAll('.seg.major')].map((g: any) => accessibleName(g));   // 2026-12-17-1179: the NAME (the hidden span the seat points at), no longer an aria-label
  /** Everything the exercise shows or says EXCEPT the counts. */
  const outside = (): unknown => ({ prompt: text('prompt'), feedback: text('feedback'), sr: text('sr'), strip: doc.getElementById('notestrip').getAttribute('aria-label'),
    tiles: [...doc.querySelectorAll('#notestrip span')].map((t: any) => `${t.textContent}:${t.getAttribute('class') ?? ''}`),
    seats: [...doc.querySelectorAll('.seg')].map((g: any) => `${g.getAttribute('class')}|${labelOf(g)}|${g.getAttribute('tabindex') ?? ''}|${(g.querySelector('text.name')?.textContent ?? '').trim()}`),
    words: [...Array(12)].map((_, k) => text(`aug-words-${k}`)), tris: doc.querySelectorAll('polygon.aug-tri').length });
  return { doc, errors, seg, click, text, counts, labels, outside };
}
type Page = ReturnType<typeof open>;

/** All four chords, with a wrong key, an early outer tap and a middle tap between chords on the way. */
const STEPS: [string, number][] = [['major', 3], ['aug', 4], ['major', 4], ['major', 8], ['major', 2], ['aug', 1], ['major', 5], ['major', 9], ['aug', 2], ['major', 6], ['major', 10], ['aug', 3], ['major', 7], ['major', 11]];
function walk(p: Page, after: (step: string) => void): void {
  after('first render');
  for (const [ring, k] of STEPS) { p.click(ring, k); after(`${ring} ${k}`); }
}

// the published facts (not read back from the page), clockwise from C
const COUNTS = ['0', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯ 6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];
const WORDS = ['no sharps or flats', '1 sharp', '2 sharps', '3 sharps', '4 sharps', '5 sharps', '6 sharps or 6 flats', '5 flats', '4 flats', '3 flats', '2 flats', '1 flat'];
function countFailures(p: Page): string[] {
  const bad: string[] = [];
  p.counts('major').forEach((c, k) => { if (c.length !== 1) bad.push(`major seat ${k} has ${c.length} count texts`); else if (c[0] !== COUNTS[k]) bad.push(`major seat ${k} says ${JSON.stringify(c[0])}, not ${JSON.stringify(COUNTS[k])}`); });
  for (const ring of ['minor', 'aug']) p.counts(ring).forEach((c, k) => { if (c.length !== 0) bad.push(`${ring} seat ${k} has a count`); });
  return bad;
}
function labelFailures(p: Page): string[] {
  return p.labels().flatMap((l, k) => (l.endsWith(`, ${WORDS[k]}`) && l.split(WORDS[k]).length === 2 ? [] : [`major seat ${k} is labelled ${JSON.stringify(l)}, which does not end with ${JSON.stringify(WORDS[k])}`]));
}

test('1170 1: from the first render, before any tap, the twelve middle-ring seats print their counts (0, 1♯ .. 5♯, 6♯ 6♭, 5♭ .. 1♭); no count on a minor or an outer seat', () => {
  const p = open(); same(countFailures(p), []); assert.equal(p.doc.querySelectorAll('text.count').length, 12); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
test('1170 2: the counts are never blanked: the same twelve after every step of a whole four-chord walk, with a wrong key and both hints on the way', () => {
  const p = open(); let steps = 0;
  walk(p, (step) => { steps++; same(countFailures(p), [], step); });
  assert.equal(steps, 15); assert.match(p.text('feedback'), /^Exercise done/); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
test('1170 3: every major seat\'s label ends with its count words, in every state (given, in the chord, waiting for the next chord)', () => {
  const p = open(); walk(p, (step) => same(labelFailures(p), [], step));
  const q = open();
  assert.equal(q.labels()[2], 'D major, 2 sharps');
  q.click('major', 4); q.click('major', 8);
  assert.equal(q.labels()[4], 'E major, in the chord, 4 sharps'); assert.equal(q.labels()[2], 'D major, waiting for the next chord, 2 sharps');
});
// The golden hash was taken from the generated page BEFORE the change, over `outside` at every step of `walk`.
const GOLDEN_OUTSIDE = '5b94f779274b2b02';
const COUNT_WORDS_JS = ' + (segs.major[k].querySelector("text.count") ? ", " + (k === 6 ? "6 sharps or 6 flats" : ciCountWords(k, false)) : "")';
test('1170 4: nothing else moved: the words, the announcements, the strip, every seat\'s name, class, label and tab stop over the whole walk hash to the pre-1170 transcript (the count words taken out)', () => {
  const p = open(page().replace(COUNT_WORDS_JS, '')); const t: unknown[] = []; walk(p, (step) => { t.push([step, p.outside()]); });
  assert.equal(t.length, 15); assert.equal(crypto.createHash('sha256').update(JSON.stringify(t)).digest('hex').slice(0, 16), GOLDEN_OUTSIDE, 'the transcript hash');
});
test('1170 5 (changed by 1179): no tooltip, and no new element carries an aria-label (2 elements do: the wheel and the strip; 26 before 1179, when the 24 seats did)', () => {
  const p = open(); assert.equal(p.doc.querySelectorAll('[title]').length, 0); assert.equal(p.doc.querySelectorAll('svg title').length, 0);
  assert.equal(p.doc.querySelectorAll('[aria-label]').length, 2); assert.equal(p.doc.querySelectorAll('.seg.major[aria-labelledby], .seg.minor[aria-labelledby]').length, 24);
});
test('1170 6: CONTROL - the checks can fail: a wrong count, a count on an outer seat, the option off and a label without its words each go red', () => {
  const p = open(); (p.seg('major', 2).querySelector('text.count') as any).textContent = '3♯'; same(countFailures(p), ['major seat 2 says "3♯", not "2♯"']);
  const q = open(); const t = q.doc.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('class', 'count'); q.seg('aug', 0).appendChild(t); same(countFailures(q), ['aug seat 0 has a count']);
  const off = page().replace('counts: true', 'counts: false'); assert.notEqual(off, page(), 'the control\'s premise: the page says counts: true'); assert.equal(countFailures(open(off)).length, 12);
  const r = open(); r.doc.getElementById(r.seg('major', 2).getAttribute('aria-labelledby')).textContent = 'D major'; assert.equal(labelFailures(r).length, 1);
});
