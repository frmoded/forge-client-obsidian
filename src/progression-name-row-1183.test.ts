// 2026-12-17-1183 - CCQA on d2a4bc43 (step 5, check 2c): a numbered chord mark covered 56 % of the `G♭` line of the key name F♯/G♭ whenever a chord was rooted on F♯ (every other name: 16 % or less). The seat's name had two lines, the second ended at the mark's top;
// the seat has no room for two lines between its count (inner edge, radius 107) and the mark (outer edge, radius 136), so on the five progression pages the two names go side by side on ONE line, the line every other key name is on. The names stay the same two texts
// (F♯ and G♭), the accessible names do not change, the counts stay where they are, the marks do not move. The overlap itself is measured in real Chrome by scripts/dev/measure-progression-names-1183.mjs (a happy-dom page has no layout).
//   N1 the F♯/G♭ name on the middle ring is one row: two tspans with the same baseline, symmetric about the seat's name position, apart enough to read as two names; N2 the F♯/G♭ name on the inner ring and every other name keep what they had; N3 everything of
//   each page OUTSIDE the counts block is byte for byte what it was before (hashes taken from the pages of 45e816e's bundle); N4 CONTROL: the checks can fail (the old two-line layout is red on N1, a moved other name is red on N2).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { undo1218 } from './test-support/undo-1218.ts';   // 2026-12-19-1218: the spelling rule is one statement (the spelling block in the page): taken back FIRST, so the page as it was before the older change is rebuilt from today's
import { undo1185 } from './test-support/wheel-names-1185.ts';   // 2026-12-18-1185: the page's arrows changed after this test was written; its hash pin is of the page with 1185 taken back

// @ts-expect-error the generator is a plain .mjs module
import { PROGRESSION_FILES, buildProgressionGadget } from '../scripts/dev/make-progression-gadget.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const files = PROGRESSION_FILES as string[];
const build = (f: string): string => buildProgressionGadget(BUNDLE, f, {});
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
function open(h: string) {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = () => 0.5;
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  return { doc: win.document as any, errors };
}
const seat = (doc: any, ring: string, k: number): any => doc.querySelector(`#wheel .seg.${ring}[data-sector="${k}"]`);
const WHEEL = { cx: 150, cy: 150 }, xy = (r: number, deg: number) => ({ x: WHEEL.cx + r * Math.cos((deg - 90) * Math.PI / 180), y: WHEEL.cy + r * Math.sin((deg - 90) * Math.PI / 180) });
const BLOCK = /  \/\/ 2026-12-16-1175: the sharps \/ flats counts\.[\s\S]*?\n  \}\);\n/;
// taken from the five pages as they were BEFORE this change (bundle of music-theory 45e816e / 0.11.204), the page with the counts block cut out
const OUTSIDE: Record<string, string> = {
  'progression_on_the_wheel.html': '68675c7d084204765fbf554d0a611b79750133a6a37eed92b1ad6510fd15cd1f',
  'progression_jobs_on_the_wheel.html': '50391a45133a55eaae15ce69a1c4e5c95b5e4da242e6655932abf70a9e31bb0a',
  'progression_play_and_reorder.html': '29e9f296f43df5ee6f9ba03eda431894453146e340e8df8f83e79cc90cdb3def',
  'progression_cadences_on_the_wheel.html': '40bec7f67a96b1011f0527a00674ea2486433ca86524190862e570c7ae2dae1f',
  'progression_free_on_the_wheel.html': 'e1ac1fc0858b0cff7d9da4d032c3402ec3749f87e066b253a8a1e80a270bd5a9',
};
/** What is wrong with the middle ring's F♯/G♭ name, as a list (empty = it is one row). */
function rowFailures(doc: any): string[] {
  const bad: string[] = [], g = seat(doc, 'major', 6), t = g.querySelector('text.name'), s = [...t.querySelectorAll('tspan')], n = xy(122, 180);
  if (s.length !== 2) return [`${s.length} tspans, not 2`];
  if (s[0].textContent !== 'F♯' || s[1].textContent !== 'G♭') bad.push(`the texts are ${JSON.stringify(s.map((e: any) => e.textContent))}`);
  const dy = s.map((e: any) => Number(e.getAttribute('dy') ?? 0)); if (dy[0] !== 0 || dy[1] !== 0) bad.push(`not one row: dy ${dy}`);
  const x = s.map((e: any) => Number(e.getAttribute('x')));
  if (Math.abs((x[0] + x[1]) / 2 - n.x) > 0.3) bad.push(`not centred on the seat's name place: ${x}`);
  if (x[1] - x[0] < 18) bad.push(`the two names are ${(x[1] - x[0]).toFixed(1)} apart, under 18`);
  if (Math.abs(Number(t.getAttribute('y')) - (n.y + 5)) > 0.3) bad.push(`the baseline is ${t.getAttribute('y')}, not ${(n.y + 5).toFixed(1)}`);
  return bad;
}
/** What is wrong with every OTHER name on the wheel (empty = they are as they were): the major names at radius 122, one text, no tspan; the minor ring's names where the wheel puts them, the two-line one with dy -3 and 11. */
function othersFailures(doc: any): string[] {
  const bad: string[] = [];
  for (let k = 0; k < 12; k++) {
    const t = seat(doc, 'major', k).querySelector('text.name'), n = xy(122, k * 30), ts = t.querySelectorAll('tspan');
    if (k !== 6) {   // sector 6's middle-ring name is the one this change moved (N1)
      if (ts.length) bad.push(`major ${k} has tspans`);
      if (Math.abs(Number(t.getAttribute('x')) - n.x) > 0.3 || Math.abs(Number(t.getAttribute('y')) - (n.y + 5)) > 0.3) bad.push(`major ${k} moved: ${t.getAttribute('x')},${t.getAttribute('y')}`);
    }
    const m = seat(doc, 'minor', k).querySelector('text.name'), mn = xy(80, k * 30), mt = [...m.querySelectorAll('tspan')];
    if (k !== 6 && (mt.length || Math.abs(Number(m.getAttribute('x')) - mn.x) > 0.3 || Math.abs(Number(m.getAttribute('y')) - (mn.y + 5)) > 0.3)) bad.push(`minor ${k} moved`);
    if (k === 6 && (mt.length !== 2 || mt.map((e: any) => e.getAttribute('dy')).join() !== '-3,11')) bad.push(`minor 6 changed: ${mt.map((e: any) => e.getAttribute('dy'))}`);
  }
  return bad;
}
test('1183 N1: on each of the five pages the middle ring\'s F♯/G♭ name is ONE row: F♯ and G♭ on one baseline, centred on the seat, at least 18 apart', () => {
  for (const f of files) { const p = open(build(f)); assert.deepEqual(rowFailures(p.doc), [], f); assert.equal(p.errors.length, 0, p.errors.join('\n')); }
});
test('1183 N2: every other name is where it was: the eleven other middle-ring names one text at radius 122, the inner ring\'s names unchanged, its F♯/G♭ one still two lines (dy -3 and 11)', () => {
  for (const f of files) assert.deepEqual(othersFailures(open(build(f)).doc), [], f);
});
test('1183 N3: everything on a page outside the counts block is byte for byte what it was before 1183 (the page with that block cut out hashes to the old value)', () => {
  for (const f of files) { const h = build(f), m = BLOCK.exec(h); assert.ok(m, f); assert.equal(sha(undo1185(undo1218(h)).replace(BLOCK, '')), OUTSIDE[path.basename(f)], f); }
});
test('1183 N4: CONTROL - the checks can fail: the old two-line layout is red on N1, a moved major name and a changed inner two-line name are red on N2', () => {
  const p = open(build(files[0]!)), g = seat(p.doc, 'major', 6), s = [...g.querySelectorAll('text.name tspan')];
  assert.deepEqual(rowFailures(p.doc), []);
  const [a, b, xa, xb] = [s[0], s[1], s[0].getAttribute('x'), s[1].getAttribute('x')]; a.setAttribute('dy', '-3'); b.setAttribute('dy', '11'); a.setAttribute('x', '150'); b.setAttribute('x', '150');
  assert.ok(rowFailures(p.doc).length >= 2, 'the old layout is not red'); a.setAttribute('dy', '0'); b.setAttribute('dy', '0'); a.setAttribute('x', xa); b.setAttribute('x', xb); assert.deepEqual(rowFailures(p.doc), []);
  seat(p.doc, 'major', 3).querySelector('text.name').setAttribute('y', '999'); assert.ok(othersFailures(p.doc).length >= 1, 'a moved name is not red');
  const q = open(build(files[0]!)); [...seat(q.doc, 'minor', 6).querySelectorAll('text.name tspan')][0].setAttribute('dy', '0'); assert.ok(othersFailures(q.doc).length >= 1, 'a changed inner two-line name is not red');
});
