// 2026-12-16-1176 - in the finished "build the outer ring" exercise the chord triangles' points and lines sat on some of the sharps and flats counts (and one line on E♭m). No triangle may cover a count or a key name,
// after any of the four chords. happy-dom has no glyph metrics, so the ink box of every label comes from a table measured in real headless Chrome (test-support/augmented-ring-ink-1176.json: font size, then left, right,
// top and bottom per px of font size, from the label's x and baseline); the positions and the triangles come from the generated page. The CONTROL puts the 1170 layout back and must find exactly what Chrome found on it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { seeded } from './test-support/interval-ear-core-checks.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const INK: Record<string, number[]> = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/test-support/augmented-ring-ink-1176.json'), 'utf8'));
let generated: string | null = null;
function page(): string {
  if (!generated) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1176-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
    fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    generated = fs.readFileSync(path.join(tmp, 'circle_of_fifths/resources/html/circle_exercise_augmented_ring.html'), 'utf8');
  }
  return generated;
}

function open() {
  const win: any = new Window({ url: 'http://localhost/' }); win.__earRandom = seeded(7);
  const h = page(), m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (ring: string, k: number) => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`).dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  return { doc, click };
}
type Page = ReturnType<typeof open>;
const CHORDS: [string, number][][] = [[['major', 4], ['major', 8]], [['aug', 1], ['major', 5], ['major', 9]], [['aug', 3], ['major', 7], ['major', 11]], [['aug', 2], ['major', 6], ['major', 10]]];

type Box = { key: string; kind: string; l: number; r: number; t: number; b: number };
function boxes(p: Page): Box[] {
  const out: Box[] = [];
  for (const t of p.doc.querySelectorAll('.seg text') as any) {
    const g = t.closest('.seg'), ring = ['major', 'minor', 'aug'].find((z) => g.classList.contains(z))!, kind = t.classList.contains('count') ? 'count' : 'name';
    const spans = [...t.querySelectorAll('tspan')] as any[]; let y = Number(t.getAttribute('y'));
    for (const part of spans.length ? spans : [t]) {
      if (part !== t) y += Number(part.getAttribute('dy') || 0);
      const s: string = part.textContent; if (!s.trim()) continue;
      const ink = INK[`${ring} ${kind} ${s}`]; assert.ok(ink, `no measured size for the ${ring} ${kind} ${JSON.stringify(s)}`);
      const fs_ = t.style.fontSize ? parseFloat(t.style.fontSize) : ink[0], x = Number(part.getAttribute('x') || t.getAttribute('x'));
      out.push({ key: `${ring} ${kind} ${s}`, kind, l: x + ink[1] * fs_, r: x + ink[2] * fs_, t: y + ink[3] * fs_, b: y + ink[4] * fs_ });
    }
  }
  return out;
}
function touched(p: Page): string[] {   // overlap of the stroke (half its width, the newest triangle's is heavier) with a label's ink box, as the Chrome measurement counts it
  const seen = new Set<string>(), all = boxes(p);
  for (const tri of p.doc.querySelectorAll('polygon.aug-tri') as any) {
    const half = (tri.classList.contains('old') ? 1 : 1.5) / 2, q = tri.getAttribute('points').trim().split(/\s+/).map((s: string) => s.split(',').map(Number));
    for (const B of all) for (let i = 0; i < 3 && !seen.has(B.key); i++) {
      const a = q[i], c = q[(i + 1) % 3];
      for (let n = 0; n <= 800; n++) {
        const x = a[0] + (c[0] - a[0]) * n / 800, y = a[1] + (c[1] - a[1]) * n / 800;
        if (Math.hypot(Math.max(B.l - x, 0, x - B.r), Math.max(B.t - y, 0, y - B.b)) <= half) { seen.add(B.key); break; }
      }
    }
  }
  return [...seen].sort();
}
function walk(p: Page, after: (chord: number) => void): void {
  CHORDS.forEach((taps, i) => { for (const [ring, k] of taps) p.click(ring, k); assert.equal(p.doc.querySelectorAll('polygon.aug-tri').length, i + 1, `chord ${i + 1} is drawn`); after(i + 1); });
}

/** The 1170 layout: the counts at radius 112, the two-line inner label at the stock size and lines. */
function as1170(p: Page): void {
  for (const g of p.doc.querySelectorAll('.seg.major') as any) {
    const a = Number(g.getAttribute('data-sector')) * Math.PI / 6, t = g.querySelector('text.count');
    t.setAttribute('x', (150 + 112 * Math.sin(a)).toFixed(1)); t.setAttribute('y', (150 - 112 * Math.cos(a) + 4).toFixed(1));
  }
  const l = p.doc.querySelector('.seg.minor[data-sector="6"] text'), s = l.querySelectorAll('tspan');
  l.removeAttribute('style'); s[0].setAttribute('dy', '-3'); s[1].setAttribute('dy', '11');
}

for (let n = 1; n <= 4; n++) {
  test(`1176 ${n}: after chord ${n}${n === 4 ? ' (the finish)' : ''} no triangle line or point covers a count or a key name`, () => {
    const p = open(); walk(p, (i) => { if (i === n) assert.deepEqual(touched(p), []); });
  });
}
test('1176 5: CONTROL - on the 1170 layout the same check finds what Chrome measured there: 4♯ and 4♭ from the first chord on, and at the finish 2♯, 2♭ and E♭m as well', () => {
  const p = open(); as1170(p); const first = ['major count 4♭', 'major count 4♯'];
  walk(p, (i) => assert.deepEqual(touched(p), i < 4 ? first : [...first, 'major count 2♭', 'major count 2♯', 'minor name E♭m'].sort(), `chord ${i}`));
});
test('1176 6: the triangles are where they were: every point 106 from the centre', () => {
  const p = open(); walk(p, () => {});
  const radii = [...p.doc.querySelectorAll('polygon.aug-tri') as any].flatMap((t: any) => t.getAttribute('points').trim().split(/\s+/).map((s: string) => { const [x, y] = s.split(',').map(Number); return Math.round(Math.hypot(x - 150, y - 150)); }));
  assert.deepEqual(radii, Array(12).fill(106));
});
test('1176 7: no count sits on a key name after the move', () => {
  const p = open(); walk(p, () => {});
  const all = boxes(p), over: string[] = [];
  for (const c of all.filter((b) => b.kind === 'count')) for (const n of all.filter((b) => b.kind === 'name')) if (c.l < n.r && c.r > n.l && c.t < n.b && c.b > n.t) over.push(`${c.key} on ${n.key}`);
  assert.equal(all.filter((b) => b.kind === 'count').length, 12); assert.deepEqual(over, []);
});
