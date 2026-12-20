// 2026-12-16-1175 - the five progression wheel pages print the sharps / flats count in every middle-ring seat (driver: "always show the sharp/flat count once we know in theory how they are done"). The wheel's own placement would
// move each key name outward, under these pages' chord marks (measured in 1174), so the name stays at radius 122 and the count is drawn at the seat's inner edge, radius 107. Collisions with marks are measured in real Chrome.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

// @ts-expect-error the generator is a plain .mjs module
import { PROGRESSION_FILES, buildProgressionGadget } from '../scripts/dev/make-progression-gadget.mjs';
import { accessibleName } from './test-support/accessible-name.ts';
import { labelOf } from './test-support/wheel-names-1179.ts';
import { undoAll, undoThrough } from './test-support/page-undo-registry.ts';   // 2026-12-20-1219: the older pages come from the undo registry (one ordered list), not from a chain of undoNNNN helpers

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const DIR = 'chord_progressions/resources/html/';
const files = PROGRESSION_FILES as string[];
const build = (f: string, over: Record<string, unknown> = {}): string => buildProgressionGadget(BUNDLE, f, over);
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');

// Taken from the five files as they were BEFORE this change (music-theory d889722), never from HEAD: the whole file, and the transcript `outside` records over `walk`.
const BEFORE: Record<string, { whole: string; transcript: string }> = {
  'progression_on_the_wheel.html': { whole: '92b267d55a3d26ca1ecb39e014cd1ed7281344913bdf25b76677e4f67ef75855', transcript: '5abe45cfd112388c' },
  'progression_jobs_on_the_wheel.html': { whole: 'ac9669ce4d2b9048823ccb90587d38a6a6720a2afc2a78bc968dd0452824f16e', transcript: '90a1a1ab8fa821da' },
  'progression_play_and_reorder.html': { whole: '9442018f5ace28559c1bfa9958ae74733adf0a910168489ff360b84ceeea6af3', transcript: 'fa13c3396d32d3a8' },
  'progression_cadences_on_the_wheel.html': { whole: '76dad7dc0ba62b26b0cb60ff5e43ebb7edb7cb9b77567984e3e2df6d4ba2c561', transcript: '065cfb1d5ce00d81' },
  'progression_free_on_the_wheel.html': { whole: 'dbc5061c01c3629996a2703e8d4666d2080a7047718a742a40dec71c6a68e85e', transcript: '439050865ecba009' },
};
const before = (f: string) => BEFORE[f.slice(DIR.length)];
const FREE = DIR + 'progression_free_on_the_wheel.html';

function open(h: string) {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = () => 0.5;
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  return { win, doc: win.document as any, errors };
}
type Page = ReturnType<typeof open>;
const majors = (p: Page): any[] => [...p.doc.querySelectorAll('#wheel .seg.major')].sort((a: any, b: any) => Number(a.getAttribute('data-sector')) - Number(b.getAttribute('data-sector')));

/** A full interaction walk: every preset in every key (the free page has no key), a step more, a step less, a mark moved with the keyboard. `after` runs after every action. */
function walk(p: Page, after: (step: string) => void): void {
  const fire = (e: any, type = 'change') => e.dispatchEvent(new p.win.Event(type, { bubbles: true }));
  const key = p.doc.getElementById('key'), prog = p.doc.getElementById('prog');
  const keys: string[] = key ? [...key.querySelectorAll('option')].map((o: any) => o.value) : [''];
  const presets: string[] = [...prog.querySelectorAll('option')].map((o: any) => o.value).filter((v: string) => v !== 'own');
  after('first render');
  for (const k of keys) for (const pv of presets) {
    if (key) { key.value = k; fire(key); }
    prog.value = pv; fire(prog); after(`key ${k || '-'} ${pv}`);
  }
  p.doc.getElementById('more').click(); after('one step more');
  p.doc.getElementById('less').click(); after('one step less');
  const mark = p.doc.querySelector('#wheel .mark');
  mark.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); after('a mark moved');
}
const COUNT_WORDS = /, (no sharps or flats|6 sharps or 6 flats|\d (sharp|flat)s?)$/;
/** Everything the page shows or says EXCEPT the counts and the count words. */
/** A mark's attributes as the transcripts before 1179 saw them: the key pages' marks had an aria-label (its words cut off up to the "Drag it to ..." tail); now the mark points at a hidden span, and the tail stands where the label's tail stood. */
function markAttrs(p: Page, g: any): string {
  const a = [...g.attributes].map((x: any) => `${x.name}=${x.value}`).join(' ');
  return p.doc.getElementById('wheel-words') ? a : a.replace(/aria-labelledby=mark-words-\d+/, 'Drag it to another seat, or press the left or right arrow key.').replace(/aria-label=.*?\. Drag/, 'Drag');
}
function outside(p: Page): unknown {
  const text = (id: string): string => p.doc.getElementById(id)?.textContent ?? '';
  const attrs = (e: any): string => [...e.attributes].map((a: any) => `${a.name}=${a.value}`).join(' ');
  return {
    seats: [...p.doc.querySelectorAll('#wheel .seg')].map((g: any) => { const t = g.querySelector('text.name'); return [g.getAttribute('class'), labelOf(g).replace(COUNT_WORDS, ''), g.getAttribute('tabindex'), t.textContent, t.getAttribute('x'), t.getAttribute('y'), [...t.querySelectorAll('tspan')].map((s: any) => `${s.getAttribute('x')}/${s.getAttribute('dy')}`).join(',')].join('|'); }),
    marks: [...p.doc.querySelectorAll('#wheel .mark')].map((g: any) => markAttrs(p, g) + [...g.querySelectorAll('circle')].map(attrs).join(';')),
    arrows: [...p.doc.querySelectorAll('#wheel .move *')].map(attrs),
    said: [text('chords'), text('verdict'), text('moves'), text('sr')],
  };
}
function transcript(h: string): string {
  const p = open(h), t: unknown[] = []; walk(p, (step) => { t.push([step, outside(p)]); });
  assert.equal(p.errors.length, 0, p.errors.join('\n'));
  return sha(JSON.stringify(t)).slice(0, 16);
}

// the published facts (not read back from the page), clockwise from C
const COUNTS = ['0', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯ 6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];
const WORDS = ['no sharps or flats', '1 sharp', '2 sharps', '3 sharps', '4 sharps', '5 sharps', '6 sharps or 6 flats', '5 flats', '4 flats', '3 flats', '2 flats', '1 flat'];
const radius = (t: any, baseline: number): number => Math.hypot(Number(t.getAttribute('x')) - 150, Number(t.getAttribute('y')) - baseline - 150);
/** What is wrong with the counts as they stand now, as a list (empty = all hold). */
function countFailures(p: Page): string[] {
  const bad: string[] = [];
  majors(p).forEach((g, k) => {
    const c = [...g.querySelectorAll('text.count')];
    if (c.length !== 1) { bad.push(`seat ${k} has ${c.length} count texts`); return; }
    if (c[0].textContent !== COUNTS[k]) bad.push(`seat ${k} says ${JSON.stringify(c[0].textContent)}, not ${JSON.stringify(COUNTS[k])}`);
    const rc = radius(c[0], 4), rn = radius(g.querySelector('text.name'), 5);
    if (Math.abs(rc - 107) > 0.3) bad.push(`seat ${k}: the count is at radius ${rc.toFixed(0)}, not 107`);
    if (Math.abs(rn - 122) > 0.3) bad.push(`seat ${k}: the name is at radius ${rn.toFixed(0)}, not 122`);
    if (rn - rc < 12) bad.push(`seat ${k}: the count covers the name (${(rn - rc).toFixed(0)} apart)`);
  });
  if (p.doc.querySelectorAll('#wheel .seg.minor text.count').length) bad.push('a minor seat has a count');
  return bad;
}

test('1175 1: on each of the five pages, from the first render: twelve counts, each at radius 107 with its key name still at 122, none on the minor seats', () => {
  for (const f of files) { const p = open(build(f)); assert.deepEqual(countFailures(p), [], f); assert.equal(p.errors.length, 0, p.errors.join('\n')); }
});
test('1175 2: and they hold through a full interaction walk on each page: every preset in every key, a step more, a step less, a mark moved', () => {
  for (const f of files) { const p = open(build(f)); let steps = 0; walk(p, (step) => { steps++; assert.deepEqual(countFailures(p), [], `${f}, ${step}`); }); assert.ok(steps >= 7, f); }
});
test('1175 3: the seats of the four pages that label their seats end the label with the count words, after the job on the jobs page; the free page\'s seats carry the label by the hook, never an aria-label (1224)', () => {
  for (const f of files) {
    const p = open(build(f));
    const labels = majors(p).map((g) => accessibleName(g));
    // 2026-12-20-1224: the free page's seats have the naming hook now (an image that points at a hidden span with its words and its count; never an aria-label); the count words end its names like the others (the hook is pinned in seat-names-1224.test.ts)
    if (f === FREE) { assert.deepEqual(majors(p).map((g) => g.getAttribute('aria-label')), Array(12).fill(null), f); assert.ok(majors(p).every((g) => g.getAttribute('aria-labelledby')), f); }
    labels.forEach((l, k) => { assert.ok(l!.endsWith(`, ${WORDS[k]}`) && l!.split(WORDS[k]).length === 2, `${f}, seat ${k}: ${l}`); });
  }
  const jobs = majors(open(build(DIR + 'progression_jobs_on_the_wheel.html'))).map((g) => accessibleName(g));
  assert.match(jobs[11]!, /subdominant, 1 flat$/);
});
for (const f of files) {
  test(`1175 4: nothing else moved on ${f.slice(DIR.length)}: names and their places, classes, marks, arrows, readouts and announcements over the whole walk hash to the pre-change transcript`, () => {
    assert.equal(transcript(undoThrough(build(f), '1183')), before(f).transcript);   // 2026-12-17-1183: the F♯/G♭ name moved to one row; the transcript pins the page as it was before that (src/test-support/wheel-names-1183.ts), and progression-name-row-1183.test.ts pins the new row
  });
}
test('1175 5: with the flag off the generator writes the five files byte for byte as they were before this change', () => {
  for (const f of files) assert.equal(sha(undoAll(build(f, { counts: false }))), before(f).whole, f);   // 2026-12-20-1219: the page as it was before every later byte-changing step (src/test-support/page-undo-registry.ts: newest step taken back first)
});
test('1175 6: no tooltip on any of the five', () => {
  for (const f of files) { const p = open(build(f)); assert.equal(p.doc.querySelectorAll('[title]').length + p.doc.querySelectorAll('svg title').length, 0, f); }
});
test('1175 7: CONTROL - the checks can fail: a wrong count, a count at the wrong radius and a count that covers its name each go red', () => {
  const h = build(DIR + 'progression_on_the_wheel.html');
  const p = open(h); majors(p)[2].querySelector('text.count').textContent = '3♯'; assert.deepEqual(countFailures(p), ['seat 2 says "3♯", not "2♯"']);
  const off = h.replace('WHEEL.r1 + 7', 'WHEEL.r1 + 12'); assert.notEqual(off, h, 'the control\'s premise: the page places the count at r1 + 7');
  assert.ok(countFailures(open(off)).some((m) => m === 'seat 0: the count is at radius 112, not 107'));
  const over = h.replace('WHEEL.r1 + 7', 'WHEEL.r1 + 20');
  assert.ok(countFailures(open(over)).some((m) => m.startsWith('seat 0: the count covers the name')));
  assert.deepEqual(countFailures(open(h)), [], 'the undamaged page passes');
});
