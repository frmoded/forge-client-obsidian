// 2026-12-18-1185 - CCQA on d2a4bc43 (step 5, check 2e): on the free progression wheel with C Am F G the 1 to 2 arrow was a vertical 1.8 px line through the middle of the `C` and of the `0` count under it (it read as an O with a slash), and the 2 to 3 arrowhead landed on the top bar of
// the `F`. The marks never touch a count; the arrows did. Now an arrow is a curve (a cubic path) that starts and ends 5 px short of its marks, bows to the side facing away from the wheel's centre when that is clear, and keeps clear of every key name and count; its head never lands on a
// letter. The router is one function in the shared progression template (arrowRoute); the real measure is scripts/dev/measure-progression-arrows-1185.mjs (Chrome lays the letters out; a happy-dom page has no layout), this file pins the rule on the text boxes the page itself knows.
//   R1 every ordered pair of the 24 seats on the free page (576): the arrow's path and head touch no name or count box, it starts and ends 12 px from the centres of its marks (the mark's radius 7 plus the 5 px gap); R2 the same on every key page, every key x every preset, and after a step more up to 8 marks;
//   R3 C Am F G (the reported case) and the case of the F: no crossing, the head not on the F; R4 a move between neighbouring seats whose straight line is clear bows outward (away from the centre); R5 everything on a page outside the arrow region is byte for byte what it was (hash);
//   R6 CONTROL: the checks can fail: the page with 1185 taken back (straight lines) is red on R3 and on the stand-off.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

// @ts-expect-error the generator is a plain .mjs module
import { PROGRESSION_FILES, buildProgressionGadget } from '../scripts/dev/make-progression-gadget.mjs';
import { undo1218 } from './test-support/undo-1218.ts';   // 2026-12-19-1218: the spelling rule is one statement (the spelling block in the page): taken back FIRST, so the page as it was before the older change is rebuilt from today's
import { undo1185, withoutArrowRegion } from './test-support/wheel-names-1185.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const files = PROGRESSION_FILES as string[];
const FREE = files.find((f) => f.includes('free'))!;
const OLD = process.env.FORGE_TEST_OLD_1185 === '1';                  // run the new checks on the pages with 1185 taken back: the red evidence
const build = (f: string): string => { const h = buildProgressionGadget(BUNDLE, f, {}); return OLD ? undo1185(h) : h; };
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
function open(h: string) {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = () => 0.5;
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  return { win, doc: win.document as any, errors };
}
type Page = ReturnType<typeof open>;
const fire = (p: Page, e: any, type = 'change') => e.dispatchEvent(new p.win.Event(type, { bubbles: true }));
const MARK_R = 7, GAP = 5;
// the places of every name and count, read from the page's own texts (as the router does), padded by half the stroke
function boxes(doc: any): { x0: number; x1: number; y0: number; y1: number; text: string }[] {
  const out: any[] = [];
  for (const t of doc.querySelectorAll('#wheel .seg text.name, #wheel .seg text.count')) {
    const cls = t.getAttribute('class') || '', fs = /\bcount\b/.test(cls) ? 10 : /\bboth\b/.test(cls) ? 11 : /\bsmall\b/.test(cls) ? 12 : 16, ts = [...t.querySelectorAll('tspan')]; let y = Number(t.getAttribute('y'));
    for (const e of ts.length ? ts : [t]) { const s = e.textContent as string, x = Number(e.getAttribute('x') || t.getAttribute('x')), w = s.length * fs * 0.62 / 2; if (e !== t) y += Number(e.getAttribute('dy') || 0); if (s) out.push({ x0: x - w, x1: x + w, y0: y - fs * 0.72, y1: y + fs * 0.2, text: s }); }
  }
  return out;
}
/** What an arrow's `d` and head say: the start, the two controls, the end of the stroke, and the head's tip and corners. */
function geometry(g: any) {
  const el = g.querySelector('.arrow'), d = el.getAttribute('d') as string | null, n = d ? d.match(/-?\d+(\.\d+)?/g)!.map(Number) : ['x1', 'y1', 'x1', 'y1', 'x2', 'y2', 'x2', 'y2'].map((a) => Number(el.getAttribute(a)));   // a page with 1185 taken back draws a <line>: read it as a straight cubic
  const head = (g.querySelector('.arrowhead').getAttribute('points') as string).split(' ').map((q) => q.split(',').map(Number));
  return { p0: [n[0]!, n[1]!], c1: [n[2]!, n[3]!], c2: [n[4]!, n[5]!], e: [n[6]!, n[7]!], head: head as number[][] };
}
const bez = (q: ReturnType<typeof geometry>, u: number): number[] => [0, 1].map((i) => (1 - u) ** 3 * q.p0[i]! + 3 * (1 - u) ** 2 * u * q.c1[i]! + 3 * (1 - u) * u * u * q.c2[i]! + u ** 3 * q.e[i]!);
const marks = (doc: any): number[][] => [...doc.querySelectorAll('#marks .mark')].sort((a: any, b: any) => Number(a.getAttribute('data-step')) - Number(b.getAttribute('data-step'))).map((m: any) => { const c = m.querySelector('circle'); return [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]; });
const inBox = (b: any, x: number, y: number, pad: number): boolean => x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad;
/** What is wrong with the arrows on the page right now, as a list (empty = they hold). */
function failures(doc: any, where: string): string[] {
  const bad: string[] = [], bx = boxes(doc), ms = marks(doc);
  for (const g of doc.querySelectorAll('#arrows .move')) {
    const q = geometry(g), from = Number(g.getAttribute('data-from')) - 1, to = Number(g.getAttribute('data-to')) - 1, tag = `${where}, move ${from + 1} to ${to + 1}`;
    for (let i = 0; i <= 40; i++) { const [x, y] = bez(q, i / 40)!; for (const b of bx) if (inBox(b, x!, y!, 0.9)) { bad.push(`${tag}: the path crosses ${b.text} (${x!.toFixed(0)},${y!.toFixed(0)})`); break; } }
    for (const [x, y] of q.head) for (const b of bx) if (inBox(b, x!, y!, 0.3)) bad.push(`${tag}: the head is on ${b.text}`);
    const ds = Math.hypot(q.p0[0]! - ms[from]![0]!, q.p0[1]! - ms[from]![1]!), dt = Math.hypot(q.head[0]![0]! - ms[to]![0]!, q.head[0]![1]! - ms[to]![1]!);
    if (Math.abs(ds - (MARK_R + GAP)) > 0.3) bad.push(`${tag}: the arrow starts ${ds.toFixed(1)} from its mark, not ${MARK_R + GAP}`);
    if (Math.abs(dt - (MARK_R + GAP)) > 0.3) bad.push(`${tag}: the head ends ${dt.toFixed(1)} from its mark, not ${MARK_R + GAP}`);
  }
  return [...new Set(bad)];
}
const SEATS = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m', 'E♭m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm'];
const type = (p: Page, text: string): void => { const own = p.doc.getElementById('own'); own.value = text; fire(p, own, 'input'); };

test('1185 R1: on the free wheel, every ordered pair of the 24 seats (576, of which 552 draw an arrow): the arrow\'s path and head touch no name or count, and it starts and ends 12 px from its marks', () => {
  const p = open(build(FREE)); const bad: string[] = []; let drawn = 0;
  for (const a of SEATS) for (const b of SEATS) if (a !== b) { type(p, `${a} ${b}`); drawn += p.doc.querySelectorAll('#arrows .move').length; bad.push(...failures(p.doc, `${a} then ${b}`)); }
  assert.equal(drawn, 552, 'every pair draws one arrow, except the 24 pairs of one root (C then Cm: the same chord letter, no move)'); assert.deepEqual(bad.slice(0, 5), [], `${bad.length} failures`); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
test('1185 R2: on each key page, every key x every preset, then a step more up to 8 marks: no arrow touches a name or a count, 12 px from its marks', () => {
  for (const f of files.filter((x) => x !== FREE)) {
    const p = open(build(f)), key = p.doc.getElementById('key'), prog = p.doc.getElementById('prog'), bad: string[] = [];
    const keys: string[] = [...key.querySelectorAll('option')].map((o: any) => o.value), presets: string[] = [...prog.querySelectorAll('option')].map((o: any) => o.value).filter((v: string) => v !== 'own');
    for (const k of keys) for (const pv of presets) {
      key.value = k; fire(p, key); prog.value = pv; fire(p, prog); bad.push(...failures(p.doc, `${f} key ${k} ${pv}`));
      for (let i = 0; i < 6 && p.doc.querySelectorAll('#marks .mark').length < 8; i++) { p.doc.getElementById('more').click(); bad.push(...failures(p.doc, `${f} key ${k} ${pv} +${i + 1}`)); }
    }
    assert.deepEqual(bad.slice(0, 5), [], `${f}: ${bad.length} failures`); assert.equal(p.errors.length, 0, p.errors.join('\n'));
  }
});
test('1185 R3: the reported cases: C Am F G on the free wheel (the 1 to 2 arrow does not go through the C and its 0; the 2 to 3 head is not on the F)', () => {
  const p = open(build(FREE)); type(p, 'C Am F G'); assert.deepEqual(failures(p.doc, 'C Am F G'), []);
  const [m1, m2] = [...p.doc.querySelectorAll('#arrows .move')].map(geometry), bx = boxes(p.doc), c = bx.find((b) => b.text === '0')!, cc = bx.find((b) => b.text === 'C')!;
  for (let i = 0; i <= 80; i++) { const [x, y] = bez(m1!, i / 80)!; assert.ok(!inBox(c, x!, y!, 0.9) && !inBox(cc, x!, y!, 0.9), `the 1 to 2 path at ${i}/80`); }
  const f = bx.find((b) => b.text === 'F')!; for (const [x, y] of m2!.head) assert.ok(!inBox(f, x!, y!, 0.3), 'the 2 to 3 head is on the F');
});
test('1185 R4: where the straight way between two neighbouring seats is clear, the arrow still bows OUTWARD (its middle is farther from the wheel\'s centre than the straight line\'s middle)', () => {
  const p = open(build(FREE)); let seen = 0;
  for (const [a, b] of [['C', 'G'], ['G', 'D'], ['D', 'A'], ['A♭', 'E♭'], ['Am', 'Em'], ['Em', 'Bm']] as const) {
    type(p, `${a} ${b}`); const g = p.doc.querySelector('#arrows .move'), q = geometry(g), ms = marks(p.doc), mid = [(ms[0]![0]! + ms[1]![0]!) / 2, (ms[0]![1]! + ms[1]![1]!) / 2], m = bez(q, 0.5)!;
    assert.ok(Math.hypot(m[0]! - 150, m[1]! - 150) > Math.hypot(mid[0]! - 150, mid[1]! - 150) - 0.01, `${a} to ${b}: bows inward`); seen++;
  }
  assert.equal(seen, 6);
});
test('1185 R5: everything on a page OUTSIDE the arrow region is byte for byte what it was (the page with the region cut out hashes to the old value)', () => {
  for (const f of files) assert.equal(sha(withoutArrowRegion(undo1218(build(f)))), BEFORE_OUTSIDE[path.basename(f)], f);
});
test('1185 R6: CONTROL - the checks can fail: the page with 1185 taken back (straight lines) is red on the reported case and on the stand-off', () => {
  const p = open(undo1185(buildProgressionGadget(BUNDLE, FREE, {}))); type(p, 'C Am F G'); const bad = failures(p.doc, 'old');
  assert.ok(bad.some((b) => /crosses/.test(b)), 'a crossing is not seen'); assert.ok(bad.some((b) => /starts|ends/.test(b)), 'the stand-off is not checked');
  const q = open(buildProgressionGadget(BUNDLE, FREE, {})); type(q, 'C Am F G'); assert.deepEqual(failures(q.doc, 'new'), []);
});
// taken from the five pages as they were BEFORE this change (music-theory 0b88d63), with the arrow region cut out
const BEFORE_OUTSIDE: Record<string, string> = {
  'progression_on_the_wheel.html': 'fcce4b4490cba85057dd178ab01c12c3ec11fc9ba48c60a9e122bb7ae0e0a476',
  'progression_jobs_on_the_wheel.html': '2b79eacedd0e350f1c19ce4db11eda83ba802a0d921a2f097a251af707bf4ce3',
  'progression_play_and_reorder.html': 'd363aca68d369c363a34c92bc495337e3975f309c9216e7db008117ea929e386',
  'progression_cadences_on_the_wheel.html': 'f546b57f870801a7acf40fe69d622ad3594b016d26c615b8135d5b2c27c01f73',
  'progression_free_on_the_wheel.html': 'bd32f25e91f12b7d576ecd1db7aab7ecf71634573f0380585d70c186309a73f7',
};
