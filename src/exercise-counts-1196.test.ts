// 2026-12-18-1196 (driver rule 2026-12-16: "always show the sharp/flat count once we know in theory how they are done", except where the count IS the question) - the NEIGHBOURS and the HEAR THE DISTANCE exercises
// print the sharps / flats count in every middle-ring seat from the first render, as the explorer, the inner and outer ring exercises and the progression wheels do, and each major seat's name ends with the count words (as 1166 and 1170).
// Neither question is answered by the count: neighbours asks which keys sit next to this one (the position on the wheel already says it), hear the distance asks which of two pairs sounds closer. Nothing else moves: the
// transcript of a scripted walk (prompt, feedback, words, every seat's class, tab stop and name WITHOUT the count words) hashes to what the pages said BEFORE the change.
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

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const FILES = { neighbours: 'circle_exercise_neighbours.html', hear: 'circle_exercise_hear_distance.html' } as const;
type Which = keyof typeof FILES;
const generated: Partial<Record<Which, string>> = {};
function page(w: Which): string {
  if (!generated[w]) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1196-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
    fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    for (const [k, f] of Object.entries(FILES)) generated[k as Which] = undoThrough(fs.readFileSync(path.join(tmp, 'circle_of_fifths/resources/html', f), 'utf8'), '1224');   // 2026-12-20-1224: the seat names of every wheel became words with both spellings at six; these tests pin the page as it was BEFORE that step (the registry takes it back), and 1224 pins the new names (src/seat-names-1224.test.ts)
  }
  return generated[w]!;
}
const COUNTS = ['0', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯ 6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];
const WORDS = ['no sharps or flats', '1 sharp', '2 sharps', '3 sharps', '4 sharps', '5 sharps', '6 sharps or 6 flats', '5 flats', '4 flats', '3 flats', '2 flats', '1 flat'];
const strip = (name: string, k: number): string => name.endsWith(`, ${WORDS[k]}`) ? name.slice(0, -(`, ${WORDS[k]}`).length) : name;

function open(w: Which, h = page(w)) {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(7);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const seg = (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  const click = (ring: string, k: number) => seg(ring, k).dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const text = (id: string): string => (doc.getElementById(id)?.textContent ?? '').trim();
  const counts = (ring: string): string[][] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => [...g.querySelectorAll('text.count')].map((t: any) => (t.textContent ?? '').trim()));
  const labels = (): string[] => [...doc.querySelectorAll('.seg.major')].map((g: any) => accessibleName(g));
  /** Everything the exercise shows or says EXCEPT the counts and the count words. */
  const outside = (): unknown => ({ prompt: text('prompt'), feedback: text('feedback'), sr: text('sr'), facts: text('facts'), result: text('result'),
    seats: [...doc.querySelectorAll('.seg')].map((g: any) => `${g.getAttribute('class')}|${strip(accessibleName(g), Number(g.getAttribute('data-sector')))}|${g.getAttribute('tabindex') ?? ''}|${(g.querySelector('text.name')?.textContent ?? '').trim()}`) });
  return { doc, errors, seg, click, text, counts, labels, outside, win };
}
type Page = ReturnType<typeof open>;

/** Neighbours: a wrong key, both neighbours, a wrong key again. Hear the distance: three picks (the third replaces the first). */
function walk(w: Which, p: Page, after: (step: string) => void): void {
  after('first render');
  if (w === 'neighbours') {
    const t = Number([...p.doc.querySelectorAll('.seg.major')].findIndex((g: any) => /\btonic\b/.test(g.getAttribute('class'))));
    for (const [label, k] of [['wrong', (t + 3) % 12], ['right', (t + 1) % 12], ['wrong2', (t + 5) % 12], ['right2', (t + 11) % 12]] as [string, number][]) { p.click('major', k); after(`${label} ${k}`); }
  } else {
    for (const k of [0, 3, 7, 2]) { p.click('major', k); after(`pick ${k}`); }
  }
}
function countFailures(p: Page): string[] {
  const bad: string[] = [];
  p.counts('major').forEach((c, k) => { if (c.length !== 1) bad.push(`major seat ${k} has ${c.length} count texts`); else if (c[0] !== COUNTS[k]) bad.push(`major seat ${k} says ${JSON.stringify(c[0])}, not ${JSON.stringify(COUNTS[k])}`); });
  p.counts('minor').forEach((c, k) => { if (c.length !== 0) bad.push(`minor seat ${k} has a count`); });
  return bad;
}
function labelFailures(p: Page): string[] {
  return p.labels().flatMap((l, k) => (l.endsWith(`, ${WORDS[k]}`) && l.split(WORDS[k]).length === 2 ? [] : [`major seat ${k} is labelled ${JSON.stringify(l)}, which does not end with ${JSON.stringify(WORDS[k])}`]));
}

for (const w of ['neighbours', 'hear'] as Which[]) {
  test(`1196 ${w} 1: from the first render, before any tap, the twelve middle-ring seats print their counts (0, 1♯ .. 5♯, 6♯ 6♭, 5♭ .. 1♭); no count on a minor seat`, () => {
    const p = open(w); assert.deepEqual(countFailures(p), []); assert.equal(p.doc.querySelectorAll('text.count').length, 12); assert.equal(p.errors.length, 0, p.errors.join('\n'));
  });
  test(`1196 ${w} 2: the counts are never blanked: the same twelve after every step of a walk`, () => {
    const p = open(w); let steps = 0; walk(w, p, (step) => { steps++; assert.deepEqual(countFailures(p), [], step); }); assert.ok(steps >= 5); assert.equal(p.errors.length, 0, p.errors.join('\n'));
  });
  test(`1196 ${w} 3: every major seat's name ends with its count words, in every state`, () => {
    const p = open(w); walk(w, p, (step) => assert.deepEqual(labelFailures(p), [], step));
  });
  test(`1196 ${w} 4: no tooltip, and no new element carries an aria-label`, () => {
    const p = open(w); const before = open(w, page(w).replace('counts: true', 'counts: false')); assert.equal(p.doc.querySelectorAll('[title]').length, 0); assert.equal(p.doc.querySelectorAll('svg title').length, 0);
    assert.equal(p.doc.querySelectorAll('[aria-label]').length, before.doc.querySelectorAll('[aria-label]').length);
  });
  test(`1196 ${w} 5: CONTROL - a wrong count, a count on a minor seat, the option off and a name without its words each go red`, () => {
    const p = open(w); (p.seg('major', 2).querySelector('text.count') as any).textContent = '3♯'; assert.deepEqual(countFailures(p), ['major seat 2 says "3♯", not "2♯"']);
    const q = open(w); const t = q.doc.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('class', 'count'); q.seg('minor', 0).appendChild(t); assert.deepEqual(countFailures(q), ['minor seat 0 has a count']);
    const off = page(w).replace('counts: true', 'counts: false'); assert.notEqual(off, page(w), 'the control\'s premise: the page says counts: true'); assert.equal(countFailures(open(w, off)).length, 12);
    const r = open(w); r.doc.getElementById(r.seg('major', 2).getAttribute('aria-labelledby')).textContent = 'D major'; assert.equal(labelFailures(r).length, 1);
  });
}
// The golden hashes were taken from the pages as shipped BEFORE the change (music-theory cc29d21 + 1195), over `outside` at every step of `walk`.
const GOLDEN: Record<Which, string> = { neighbours: '09b6dd552a923157', hear: 'ebc2189d18ae1adc' };
for (const w of ['neighbours', 'hear'] as Which[]) {
  test(`1196 ${w} 6: nothing else moved: the words, the announcements, every seat's class, tab stop and name (count words taken out) over the whole walk hash to the pre-1196 transcript`, () => {
    const p = open(w); const t: unknown[] = []; walk(w, p, (step) => { t.push([step, p.outside()]); });
    const hash = crypto.createHash('sha256').update(JSON.stringify(t)).digest('hex').slice(0, 16);
    assert.equal(hash, GOLDEN[w], 'the transcript hash');
  });
}
