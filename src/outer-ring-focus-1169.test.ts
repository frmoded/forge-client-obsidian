// 2026-12-16-1169 - the "build the outer ring" exercise, two findings of the CCQA run of 2026-12-16:
//  (A) keyboard only: Enter or Space on an empty outer seat started the next round and left the focus on the OUTER ring, so the arrows walked outer seats and Tab left the figure. A round started from the
//      keyboard now hands the focus to the middle ring's tab stop. A click or tap behaves as before;
//  (B) the two-line label F♯+/G♭+ was drawn at 8 units against 10 for the other eleven, its second baseline on the seat's outer edge. It is now the same size, both lines inside the seat.
// happy-dom has no Tab: Tab here is "the next seat in document order whose tabindex is 0". The same walk with real keys in real Chrome is in the drain's evidence.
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
let generated: string | null = null;
function page(): string {
  if (!generated) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1169-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
    fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    generated = fs.readFileSync(path.join(tmp, 'circle_of_fifths/resources/html/circle_exercise_augmented_ring.html'), 'utf8');
  }
  return generated;
}

function open(h = page()) {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(7);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const seg = (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  const at = (): string => { const a = doc.activeElement; return a?.getAttribute?.('data-ring') ? `${a.getAttribute('data-ring')} ${a.getAttribute('data-sector')}` : 'none'; };
  const stops = (): string[] => [...doc.querySelectorAll('.seg[tabindex="0"]')].map((g: any) => `${g.getAttribute('data-ring')} ${g.getAttribute('data-sector')}`);
  const key = (k: string): string => {
    if (k === 'Tab') {
      const all = [...doc.querySelectorAll('.seg')] as any[], from = all.indexOf(doc.activeElement);
      const next = all.slice(from + 1).find((g) => g.getAttribute('tabindex') === '0'); assert.ok(next, `Tab from ${at()} leaves the figure`); next.focus();
    }
    else doc.activeElement.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    return at();
  };
  const click = (ring: string, k: number): string => {
    const g = seg(ring, k);
    g.dispatchEvent(new win.Event('pointerdown', { bubbles: true })); g.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    return at();
  };
  const tris = (): number => doc.querySelectorAll('polygon.aug-tri').length;
  return { win, doc, errors, seg, at, stops, key, click, tris };
}

/** The keyboard walk through the second chord: [key, the seat focused afterwards]. */
const WALK: [string, string][] = [
  ['Tab', 'major 1'], ['ArrowRight', 'major 2'], ['ArrowRight', 'major 3'], ['ArrowRight', 'major 4'], ['Enter', 'major 4'],
  ['ArrowRight', 'major 5'], ['ArrowRight', 'major 6'], ['ArrowRight', 'major 7'], ['ArrowRight', 'major 8'], [' ', 'major 8'],
  ['Tab', 'aug 1'],
  ['Enter', 'major 2'],
  ['ArrowRight', 'major 3'], ['ArrowRight', 'major 4'], ['ArrowRight', 'major 5'], ['Enter', 'major 5'],
  ['ArrowRight', 'major 6'], ['ArrowRight', 'major 7'], ['ArrowRight', 'major 8'], ['ArrowRight', 'major 9'], ['Enter', 'major 9'],
  ['Tab', 'aug 2'],
  [' ', 'major 3'],
];
function walkFailures(h: string): string[] {
  const p = open(h), bad: string[] = [];
  for (const [i, [k, want]] of WALK.entries()) { const got = p.key(k); if (got !== want) { bad.push(`step ${i} (${k === ' ' ? 'Space' : k}): focus on ${got}, expected ${want}`); break; } }
  return bad;
}

test('1169 A1: keyboard only, through the second chord and into the third: the focused seat after every key, Enter and Space on the outer seat both handing over to the middle ring', () => {
  assert.deepEqual(walkFailures(page()), []);
});
test('1169 A2: after the hand-over the outer ring holds no tab stop, so Tab cannot go back to it while the chord is open (as at the start of the exercise)', () => {
  const p = open(); for (const [k] of WALK.slice(0, 12)) p.key(k);
  assert.deepEqual(p.stops(), ['major 2']);
});
test('1169 A3: the second chord is finished with arrows and Enter only', () => {
  const p = open(); for (const [k] of WALK.slice(0, 21)) p.key(k);
  assert.equal(p.tris(), 2); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
test('1169 A4: a click or tap on the outer seat that starts a round leaves the focus on that seat, as before, also straight after keyboard use', () => {
  const p = open(); for (const [k] of WALK.slice(0, 11)) p.key(k);
  assert.equal(p.click('aug', 1), 'aug 1');
  assert.match(p.doc.getElementById('prompt').textContent, /G is given/);
});
test('1169 A5: an Enter that does NOT start a round moves nothing: on an empty outer seat while a chord is open (the hint)', () => {
  const p = open(); p.seg('aug', 4).focus();
  assert.equal(p.key('Enter'), 'aug 4');
  assert.match(p.doc.getElementById('feedback').textContent, /^First close this triangle/);
});
test('1169 A6: CONTROL - the walk goes red when the focus stays on the outer seat: the same page without the hand-over fails at that Enter', () => {
  const without = page().replace('if (r.event === "round" && byKey) auToMiddle();', ''); assert.notEqual(without, page(), 'the control\'s premise: the page holds the hand-over');
  assert.deepEqual(walkFailures(without), ['step 11 (Enter): focus on aug 1, expected major 2']);
});

test('1169 B1: the two-line label is the same size as the eleven one-line outer labels', () => {
  const p = open();
  const size = (k: number): string => p.win.getComputedStyle(p.seg('aug', k).querySelector('text.name')).fontSize;
  for (let k = 0; k < 12; k++) assert.equal(size(k), '10px', `seat ${k}`);
});
test('1169 B2: both its lines are inside the seat (radii 148 to 168): the top of the first line above the inner edge, the second baseline clear of the outer edge', () => {
  const t = open().seg('aug', 6).querySelector('text.name'), spans = [...t.querySelectorAll('tspan')];
  assert.equal(spans.length, 2);
  const first = Number(t.getAttribute('y')) + Number(spans[0].getAttribute('dy')) - 150, second = first + Number(spans[1].getAttribute('dy'));
  assert.ok(first - 7.2 >= 148.5, `top of the first line at radius ${first - 7.2}`);
  assert.ok(second <= 167, `second baseline at radius ${second}`);
  assert.ok(second - first >= 8.5, `lines ${second - first} apart`);
});
