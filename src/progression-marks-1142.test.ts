// 2026-12-10-1142 B and C: the progression wheel (ONE template, scripts/dev/templates/progressions/progression-on-the-wheel.template.html, five generated gadgets).
// C.1 (CCQA on df2f1a4): after Random the key gadget's Progression select read `Your own (dragged)` although nothing was dragged. In the four KEY gadgets (no text
// field) the last option now reads `Your own`, and `Your own (dragged)` only after a mark was moved on the wheel (a pointer drag, or its keyboard twin, an arrow key
// on a focused mark). The free gadget and "A progression on the wheel" have the text field: their option stays `Your own (written below)`.
// The pages run in happy-dom from the BUNDLE (what the plugin ships), as the 1130 and 1137 tests do.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { PROGRESSION_FILES, PROGRESSION_GADGETS } from '../scripts/dev/make-progression-gadget.mjs';
import { pagePath } from '../scripts/dev/retired-pages.mjs';          // 1356: the five pages are kept copies; progression_wheel.html holds the same engine (progression-wheel-page-1356.test.ts)

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const DIR = 'chord_progressions/resources/html/';
const [ON_WHEEL, REORDER, FREE] = [DIR + 'progression_on_the_wheel.html', DIR + 'progression_play_and_reorder.html', DIR + 'progression_free_on_the_wheel.html'];
const KEY_FILES: string[] = PROGRESSION_FILES.filter((f: string) => (PROGRESSION_GADGETS[f].cfg.scope ?? 'key') === 'key');
const read = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];

function page(file: string, random?: () => number): { win: any; doc: any } {
  const win: any = new Window({ url: 'https://localhost/', settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  win.document.write(read(file).replace(/<script>[\s\S]*?<\/script>/, ''));
  win.document.getElementById('wheel').getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300 });           // a client point is a wheel point
  win.AudioContext = audioStub().Ctx; win.__schedule = () => 1; win.__unschedule = () => {};
  if (random) win.__random = random;
  new Function('window', 'document', 'module', scriptOf(read(file))).call(win, win, win.document, undefined);
  return { win, doc: win.document };
}
const seq = (...values: number[]): (() => number) => { let i = 0; return () => values[i++ % values.length]; };
const click = (win: any, el: any): void => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
const change = (win: any, el: any, value: string): void => { el.value = value; el.dispatchEvent(new win.Event('change', { bubbles: true })); };
const markEls = (doc: any): any[] => [...doc.querySelectorAll('#marks .mark')];
const numeralsOf = (doc: any): string => markEls(doc).map((m: any) => m.getAttribute('data-numeral')).join(' ');
const at = (ring: 'major' | 'minor', sector: number): { x: number; y: number } => { const rr = ring === 'major' ? 122 : 80, t = (sector * 30 - 90) * Math.PI / 180; return { x: 150 + rr * Math.cos(t), y: 150 + rr * Math.sin(t) }; };
const centreOf = (m: any): { x: number; y: number } => { const c = m.querySelector('circle'); return { x: +c.getAttribute('cx'), y: +c.getAttribute('cy') }; };
const ptr = (win: any, el: any, type: string, p: { x: number; y: number }): void => { const e = new win.MouseEvent(type, { clientX: p.x, clientY: p.y, button: 0, bubbles: true, cancelable: true }); Object.defineProperty(e, 'pointerId', { value: 7 }); el.dispatchEvent(e); };
const selected = (doc: any): string => { const s = doc.getElementById('prog'); return s.options[s.selectedIndex].textContent; };
const lastOption = (doc: any): string => [...doc.getElementById('prog').options].at(-1).textContent;

test('1142 C.1: in every KEY gadget the last option reads "Your own" until a mark is moved; after Random it is selected and reads "Your own" (nothing was dragged)', () => {
  for (const f of KEY_FILES) {
    const { doc } = page(f);
    assert.equal(lastOption(doc), f === ON_WHEEL ? 'Your own (written below)' : 'Your own', f);
  }
  const { win, doc } = page(REORDER, seq(0.5)); click(win, doc.getElementById('random'));
  assert.equal(numeralsOf(doc), 'IV V IV V'); assert.equal(doc.getElementById('prog').value, 'own'); assert.equal(selected(doc), 'Your own');
  click(win, doc.getElementById('more')); assert.equal(selected(doc), 'Your own', 'a step added is no drag'); click(win, doc.getElementById('less')); assert.equal(selected(doc), 'Your own');
});

test('1142 C.1: a DRAG (and its keyboard twin, an arrow key on a mark) makes it "Your own (dragged)"; Random afterwards makes it "Your own" again; a preset picked leaves it as it was', () => {
  const { win, doc } = page(REORDER, seq(0.5)), m = (): any => markEls(doc)[1];
  assert.equal(numeralsOf(doc), 'I V vi IV');
  ptr(win, m(), 'pointerdown', centreOf(m())); ptr(win, m(), 'pointermove', at('major', 11)); ptr(win, m(), 'pointerup', at('major', 11));          // V dragged onto the IV seat (C major)
  assert.equal(numeralsOf(doc), 'I IV vi IV'); assert.equal(doc.getElementById('prog').value, 'own'); assert.equal(selected(doc), 'Your own (dragged)');
  click(win, doc.getElementById('random')); assert.equal(doc.getElementById('prog').value, 'own'); assert.equal(selected(doc), 'Your own', 'Random after a drag: nothing dragged since');
  const k = markEls(doc)[0]; k.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); assert.equal(selected(doc), 'Your own (dragged)', 'the arrow key moves the mark as a drag does');
  change(win, doc.getElementById('prog'), 'I-V-vi-IV'); assert.equal(numeralsOf(doc), 'I V vi IV'); assert.equal(lastOption(doc), 'Your own (dragged)', 'picking a preset does not rename the option');
});

test('1142 C.1: the free gadget keeps "Your own (written below)" after Random (its text field holds the new chords)', () => {
  const { win, doc } = page(FREE, seq(0.3)); click(win, doc.getElementById('random'));
  assert.equal(lastOption(doc), 'Your own (written below)');
});

// ---- B: two marks on ONE seat (CCQA on df2f1a4: Random made `E, C♯m, F♯m, C♯m` and marks 2 and 4 looked stacked). Since 1130 two visitors of a seat sat side by side
// 15 units apart, a mark is 7 units with a 1.5 stroke: the two OUTLINES touched and the later one was drawn over the earlier (real Chrome, 360 px:
// ~/.forge-mem-evidence/1142/prog-1/reorder-360-before.png). Now they fan out along the ring with a clear gap between the outlines, both inside their seat; one
// mark on a seat sits exactly where it always sat; each move line still runs from its mark to the next one.
const MARK_R = 7, STROKE = 1.5, GAP = 2, RINGS = { major: [100, 144], minor: [60, 100] } as const;
const dotOf = (m: any): { x: number; y: number } => centreOf(m);
const polar = (p: { x: number; y: number }): { r: number; ang: number } => ({ r: Math.hypot(p.x - 150, p.y - 150), ang: (Math.atan2(p.x - 150, -(p.y - 150)) * 180 / Math.PI + 360) % 360 });
/** The dot's centre lies in its ring, and the whole dot, outline included, between its sector's two sides (a minor-ring mark has always reached 2 units into the
 *  middle: its centre is at 65.5, the ring starts at 60; that is 1130's, unchanged). */
function insideSeat(m: any): boolean {
  const p = dotOf(m), { r, ang } = polar(p), [r0, r1] = RINGS[m.getAttribute('data-ring') as 'major' | 'minor'], edge = MARK_R + STROKE / 2;
  const off = ((ang - +m.getAttribute('data-sector') * 30 + 540) % 360) - 180, halfChord = r * Math.sin((15 - Math.abs(off)) * Math.PI / 180);
  return r >= r0 && r <= r1 && Math.abs(off) < 15 && halfChord >= edge;
}
function sameSeatPairs(doc: any): Array<[any, any]> {
  const ms = markEls(doc), out: Array<[any, any]> = [];
  ms.forEach((a, i) => ms.forEach((b, j) => { if (j > i && a.getAttribute('data-ring') === b.getAttribute('data-ring') && a.getAttribute('data-sector') === b.getAttribute('data-sector')) out.push([a, b]); }));
  return out;
}
const CASES: Array<[string, string, (p: { win: any; doc: any }) => void]> = [
  ['the key gadget after Random (IV V IV V)', REORDER, ({ win, doc }) => click(win, doc.getElementById('random'))],
  ['the free gadget, typed C G C G', FREE, ({ win, doc }) => { const o = doc.getElementById('own'); o.value = 'C G C G'; o.dispatchEvent(new win.Event('input', { bubbles: true })); }],
  ['A progression on the wheel, typed I V I V', ON_WHEEL, ({ win, doc }) => { const o = doc.getElementById('own'); o.value = 'I V I V'; o.dispatchEvent(new win.Event('input', { bubbles: true })); }],
];
for (const [what, file, act] of CASES) {
  test(`1142 B: ${what}: two marks on one seat stand apart (a clear gap between their outlines, so both numbers show whole), each inside its own seat`, () => {
    const p = page(file, seq(0.5)); act(p);
    const pairs = sameSeatPairs(p.doc); assert.equal(pairs.length, 2, `${numeralsOf(p.doc)}: two seats with two marks each`);
    for (const [a, b] of pairs) {
      const d = Math.hypot(dotOf(a).x - dotOf(b).x, dotOf(a).y - dotOf(b).y);
      assert.ok(d >= 2 * (MARK_R + STROKE / 2) + GAP, `marks ${a.getAttribute('data-step')} and ${b.getAttribute('data-step')} are ${d.toFixed(1)} apart: their outlines touch`);
      assert.ok(Math.abs(polar(dotOf(a)).r - polar(dotOf(b)).r) < 0.6, 'side by side ALONG the ring (the same distance from the middle)');
    }
    for (const m of markEls(p.doc)) assert.ok(insideSeat(m), `mark ${m.getAttribute('data-step')} (${m.getAttribute('data-ring')} ${m.getAttribute('data-sector')}) is inside its seat`);
    for (const m of markEls(p.doc)) { const t = m.querySelector('text'); assert.equal(+t.getAttribute('x'), dotOf(m).x); assert.equal(t.textContent, m.getAttribute('data-step')); }
  });
}

test('1142 B: one mark per seat is where it always was (on its seat\'s line, at the ring\'s mark radius); the move lines run from each mark to the next', () => {
  const { win, doc } = page(REORDER); assert.equal(numeralsOf(doc), 'I V vi IV');
  for (const m of markEls(doc)) {
    const ring = m.getAttribute('data-ring'), sector = +m.getAttribute('data-sector'), r = ring === 'major' ? 136 : 65.5, t = (sector * 30 - 90) * Math.PI / 180;
    assert.deepEqual([dotOf(m).x, dotOf(m).y], [+(150 + r * Math.cos(t)).toFixed(1), +(150 + r * Math.sin(t)).toFixed(1)], `mark ${m.getAttribute('data-step')}`);
  }
  const p2 = page(REORDER, seq(0.5)); click(p2.win, p2.doc.getElementById('random')); const ms = markEls(p2.doc);
  const lines = [...p2.doc.querySelectorAll('#arrows .move')];
  assert.equal(lines.length, 3, 'IV to V, V to IV, IV to V: three move lines');
  for (const g of lines) {
    const l = g.querySelector('.arrow'), start = (l.getAttribute('d') as string).match(/-?\d+(\.\d+)?/g)!.map(Number), from = dotOf(ms[+g.getAttribute('data-from') - 1]), to = dotOf(ms[+g.getAttribute('data-to') - 1]), tip = g.querySelector('polygon').getAttribute('points').split(' ')[0].split(',').map(Number);
    assert.ok(Math.abs(Math.hypot(start[0]! - from.x, start[1]! - from.y) - (MARK_R + 5)) <= 0.3, 'the arrow starts 5 px short of its mark');   // 2026-12-18-1185: a curve (path) that starts and ends 5 px short of its marks (it was a line, 1.5 px short)
    assert.ok(Math.abs(Math.hypot(tip[0] - to.x, tip[1] - to.y) - (MARK_R + 5)) <= 0.3, 'the arrowhead ends 5 px short of the next mark');
  }
  void win;
});

// ---- C.2: the key gadgets' frame was narrower than its block (CCQA: white bands). The cause (real Chrome, ~/.forge-mem-evidence/1142/prog-1/numbers.json): .wrap stopped at
// 460 px, so the plugin's frame measure (1132, frame-measure-core.ts) saw content narrower than the column and set the frame to 484 px at 500 and 700; the free gadget
// "filled" only because the children of its hidden #mark-words box (.sr: 1 px, clipped) were measured as content out to x = 1919..2033. Now the panel spans the
// frame and its rows stay centred at most 460 wide. Layout is Chrome's (scripts/dev/measure-progression-marks-1142.mjs: frame = column at 360 / 500 / 700 in all
// five, rows <= 460 and centred, heights as before); this pins the rule in every generated file, after the shared head's `.wrap { max-width: 460px }`.
test('1142 C.2 MECHANISM: every progression gadget lets its panel span the frame and keeps its rows at most 460 wide, centred (after the head\'s 460 rule)', () => {
  for (const f of PROGRESSION_FILES) {
    const h = read(f), head = h.indexOf('.wrap { max-width: 460px; margin: 0 auto; }'), span = h.indexOf('.wrap { max-width: none; }');
    assert.ok(head > 0 && span > head, `${f}: the panel's own rule comes after the head's`);
    assert.match(h, /\.wrap > \.fields, \.wrap > \.legend, \.wrap > #chords, \.wrap > #moves, \.wrap > #verdict \{ max-width: 460px; margin-left: auto; margin-right: auto; \}/, f);
  }
});
