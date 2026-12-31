// 2026-12-30-1332 (CCQA card 9b, finding 3) - the numbered dots of the path on the Time board's wheel (circle_to_score.html) stand beside every name and count, never on one: four visits to each of the 24 seats. The wheel is one drawing at every width, so this holds in every frame; real Chrome: scripts/dev/measure-path-dots-1332.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

const HTML = fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory/circle_of_fifths/resources/html/circle_to_score.html'), 'utf8'), MOUNT = 'mount($("app"), { ask: true })';
/** The drawn ink of each name, "ring:sector:name", in the system font at its size on the wheel: [advance, left edge, width, bottom over the base line, height]. */
const INK: Record<string, number[]> = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'test-support/wheel-ink-1332.json'), 'utf8'));
const board = (): any => { const w: any = new Window({ url: 'http://localhost/' }); w.document.write(HTML.replace(/<script>[\s\S]*?<\/script>/, '')); const js = /<script>([\s\S]*?)<\/script>/.exec(HTML)![1]!; assert.equal(js.split(MOUNT).length, 2); w.eval(js.replace(MOUNT, `window.__cs = ${MOUNT}`)); return w; };
/** Every line of every name and count of the two rings: its ink as a box in the wheel's units. */
function inks(d: any): { word: string; l: number; r: number; t: number; b: number }[] {
  return [...d.querySelectorAll('#cs-wheel .seg.major text, #cs-wheel .seg.minor text')].flatMap((t: any) => { const g = t.parentNode, k = g.getAttribute('data-sector'), kind = t.getAttribute('class').includes('count') ? 'count' : g.getAttribute('data-ring'); let base = +t.getAttribute('y'); const x = +t.getAttribute('x'), lines = [...t.querySelectorAll('tspan')];
    return (lines.length ? lines : [t]).map((p: any) => { if (lines.length) base += +p.getAttribute('dy'); const word = p.textContent, m = INK[`${kind}:${k}:${word}`]; assert.ok(m, `${kind}:${k}:${word}`); const l = x - m[0]! / 2 + m[1]!; return { word, l, r: l + m[2]!, t: base - m[3]! - m[4]!, b: base - m[3]! }; }); });
}
const marks = (w: any, seat: any, n = 4): { x: number; y: number }[] => { w.__cs.setBars(Array.from({ length: n }, () => ({ seat, beats: 1 }))); return [...w.document.querySelectorAll('#cs-wheel .mark .dot')].map((c: any) => { assert.equal(c.getAttribute('r'), '7'); return { x: +c.getAttribute('cx'), y: +c.getAttribute('cy') }; }); };
const SEATS = ['major', 'minor'].flatMap((ring) => Array.from({ length: 12 }, (_, sector) => ({ ring, sector })));

test('1332: no dot of the path covers a sign of a name or a count, on any seat, at any of its four visits', () => {
  const w = board(), all = inks(w.document), covered: string[] = []; assert.equal(all.length, 38);
  for (const seat of SEATS) marks(w, seat).forEach((p, i) => { for (const n of all) { const gap = Math.hypot(Math.max(n.l - p.x, 0, p.x - n.r), Math.max(n.t - p.y, 0, p.y - n.b)) - 7.75; if (gap < 0.4) covered.push(`${seat.ring} ${seat.sector} visit ${i + 1}: ${n.word} ${gap.toFixed(2)}`); } }); assert.deepEqual(covered, []);
});
test('1332: every dot stands in its own seat, the four of a seat side by side; the fifth visit shares the first place', () => {
  const w = board(); for (const seat of SEATS) { const five = marks(w, seat, 5), four = five.slice(0, 4), [lo, hi] = seat.ring === 'major' ? [100, 144] : [60, 100]; assert.deepEqual(five[4], five[0]);
    for (const [i, p] of four.entries()) { const r = Math.hypot(p.x - 150, p.y - 150), a = (Math.atan2(p.x - 150, 150 - p.y) * 180) / Math.PI, off = Math.abs(((a - seat.sector * 30 + 900) % 360) - 180); assert.ok(r > lo! && r < hi! && off < 15, `${seat.ring} ${seat.sector} ${i}: ${r} ${off}`); for (const q of four.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 13.7, `${seat.ring} ${seat.sector}: two dots on one place`); } }
});
const path8 = (w: any, seats: string): { x: number; y: number }[] => { w.__cs.setBars(seats.split(' ').map((s) => ({ seat: { ring: s[0] === 'm' ? 'minor' : 'major', sector: +s.slice(1) }, beats: 1 }))); return [...w.document.querySelectorAll('#cs-wheel .mark .dot')].map((c: any) => ({ x: +c.getAttribute('cx'), y: +c.getAttribute('cy') })); };
test('1339: the dots of two neighbouring chords do not hide each other\'s number (CCQA card 11, O2: Am, Em, Dm, E♭m, B♭m, Fm, Am, Em); only the dot that would stand on another one moves', () => {
  const w = board(), far = (p: any, q: any): number => Math.hypot(p.x - q.x, p.y - q.y), home = new Map(SEATS.map((s) => [`${s.ring === 'minor' ? 'm' : 'M'}${s.sector}`, marks(w, s)])); let moved = 0;
  const check = (seats: string): void => { const got = path8(w, seats), seen: Record<string, number> = {}, own = seats.split(' ').map((s) => { const v = seen[s] ?? 0; seen[s] = v + 1; return home.get(s)![v]!; });
    got.forEach((p, i) => { const by = got.slice(0, i); assert.ok(by.every((q) => far(p, q) >= 12), `${seats}: dot ${i + 1} on another one`); if (far(p, own[i]) > 0) { moved++; assert.ok(by.some((q) => far(own[i], q) < 12), `${seats}: dot ${i + 1} moved for nothing`); assert.ok(home.get(seats.split(' ')[i]!)!.some((q) => far(p, q) === 0), 'to a place of its own seat'); } }); };
  check('m0 m1 m11 m6 m5 m4 m0 m1'); assert.equal(moved, 2);
  for (const ring of ['m', 'M']) for (let k = 0; k < 12; k++) { const a = `${ring}${k}`, b = `${ring}${(k + 1) % 12}`, c = `${ring}${(k + 11) % 12}`; for (const s of [`${a} ${b} ${a} ${b}`, `${b} ${b} ${a} ${a}`, `${a} ${a} ${b} ${b}`, `${a} ${b} ${c} ${a} ${b} ${c}`, `${c} ${c} ${a} ${a} ${b} ${b}`, `${b} ${a} ${c} ${c} ${a} ${b}`]) check(s); }
});
