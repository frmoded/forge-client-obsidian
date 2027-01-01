// 2026-12-11-1145 B and C (the driver R6, R7; CCQA on c5eb26e), the failing tests first. They read the BUNDLE (what the plugin ships), as the 1130 / 1142 tests do.
//  B.1 the timeline's bottom line is the PAGE's caption (captions.json), in the driver's words, and no visible text of the gadget carries it.
//  B.2 the timeline's left and right margins are a third of what they were (body padding 10 / 6 px and the shared 460 px cap on .wrap before).
//  C.1 the moves list of the two gadgets that have one reserves no height (min-height: 126px was the 72 to 126 px of empty beige under it): the frame follows the content.
//  C.2 with two marks on one seat no arrowhead is hidden under a mark that is not its target (`C F G F`: the 1 to 2 arrow's head was under mark 4).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';          // 1356: the five pages are kept copies; progression_wheel.html holds the same engine (progression-wheel-page-1356.test.ts)

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const read = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8');
const TIMELINE = 'circle_of_fifths/resources/html/circle_history_timeline.html';
const DIR = 'chord_progressions/resources/html/';
const MOVES_FILES = [DIR + 'progression_on_the_wheel.html', DIR + 'progression_jobs_on_the_wheel.html'];
const FREE = DIR + 'progression_free_on_the_wheel.html';

test('1145 B.1: the timeline caption is the driver\'s words ("History of the circle. Tap a date to read more. The spacing is not to scale") in captions.json, drawn by the page; the gadget shows no such line. (The vault\'s caption style has no final full stop: captions-inside-figure.test.ts pins it.)', () => {
  const cap = JSON.parse(read('captions.json'))[TIMELINE];
  assert.equal(`${cap.title}. ${cap.line}`, 'History of the circle. Tap a date to read more. The spacing is not to scale');
  const visible = read(TIMELINE).replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, '');
  assert.doesNotMatch(visible, /not to scale|Tap a date to read more|History of the circle/i, 'no visible text of the gadget carries the caption');
  assert.doesNotMatch(read(TIMELINE), /class="fig-cap"/);
});

test('1145 B.2: the timeline keeps off the frame\'s edge by a third of what it did, at every width: body padding (100vw - 460px) / 6 but at least 3 px (2 px up to 400 px, 0 up to 219 px), and the strip fills the frame (no 460 px cap)', () => {
  const css = /<style>([\s\S]*?)<\/style>/.exec(read(TIMELINE))![1];
  const last = (re: RegExp): string => { const all = [...css.matchAll(re)].map((m) => m[0]); assert.ok(all.length > 0, String(re)); return all[all.length - 1]; };
  assert.match(last(/\n  body \{ padding: [^}]*\}/g), /padding: 0 max\(3px, calc\(\(100vw - 460px\) \/ 6\)\)/, 'a third of (width - 460) / 2, the old margin');
  assert.match(last(/\.wrap \{[^}]*\}/g), /max-width: none/, 'the strip fills the frame (was capped at 460 px)');
  assert.match(css, /@media \(max-width: 400px\) \{ body \{ padding: 0 2px; \} \}/, 'a phone: 2 px (was 6)');
  assert.match(css, /@media \(max-width: 219px\) \{ body \{ padding: 0; \} \}/);
  const node = [...css.matchAll(/\.node \{[^}]*\}/g)][0][0]; assert.match(node, /width: 96px; min-height: 76px/, 'a date is still a 96 x 76 px button: no tap target shrinks');
});

test('1145 C.1: the moves list of "A progression on the wheel" and of the jobs gadget reserves no height (no min-height on #moves): the frame is its content', () => {
  for (const f of MOVES_FILES) {
    const css = /<style>([\s\S]*?)<\/style>/.exec(read(f))![1];
    const rule = /#moves \{[^}]*\}/.exec(css)![0];
    assert.doesNotMatch(rule, /min-height/, `${f}: ${rule}`);
  }
});

function freePage(): { win: any; doc: any; type: (t: string) => void } {
  const file = FREE;
  const win: any = new Window({ url: 'https://localhost/', settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  win.document.write(read(file).replace(/<script>[\s\S]*?<\/script>/, ''));
  win.document.getElementById('wheel').getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300 });
  win.AudioContext = audioStub().Ctx; win.__schedule = () => 1; win.__unschedule = () => {};
  new Function('window', 'document', 'module', /<script>([\s\S]*?)<\/script>/.exec(read(file))![1]).call(win, win, win.document, undefined);
  const own = win.document.getElementById('own');
  return { win, doc: win.document, type: (t: string) => { own.value = t; own.dispatchEvent(new win.Event('input', { bubbles: true })); own.dispatchEvent(new win.Event('change', { bubbles: true })); } };
}
/** The marks (centre and radius, in wheel units) and, for each move, the arrowhead's three corners and its middle. */
function geometry(doc: any): { marks: { step: number; x: number; y: number; r: number }[]; heads: { from: number; to: number; pts: { x: number; y: number }[] }[] } {
  const marks = [...doc.querySelectorAll('#marks .mark')].map((g: any) => { const c = g.querySelector('circle'); return { step: +g.getAttribute('data-step'), x: +c.getAttribute('cx'), y: +c.getAttribute('cy'), r: +c.getAttribute('r') }; });
  const heads = [...doc.querySelectorAll('#arrows .move')].map((m: any) => {
    const p = m.querySelector('polygon').getAttribute('points').trim().split(/\s+/).map((s: string) => { const [x, y] = s.split(',').map(Number); return { x, y }; });
    return { from: +m.getAttribute('data-from'), to: +m.getAttribute('data-to'), pts: [...p, { x: (p[0].x + p[1].x + p[2].x) / 3, y: (p[0].y + p[1].y + p[2].y) / 3 }] };
  });
  return { marks, heads };
}
const hiddenHeads = (doc: any): string[] => {
  const { marks, heads } = geometry(doc), out: string[] = [];
  for (const h of heads) for (const k of marks) { if (k.step === h.to) continue; const d = Math.min(...h.pts.map((p) => Math.hypot(p.x - k.x, p.y - k.y))); if (d < k.r + 1) out.push(`${h.from}>${h.to} under mark ${k.step} (${d.toFixed(1)})`); }
  return out;
};

test('1145 C.2: with two marks on one seat the arrowhead is not under another mark (`C F G F`, CCQA\'s case), and a head still ends on its target mark\'s circle', () => {
  const { doc, type } = freePage(); type('C F G F');
  assert.deepEqual(hiddenHeads(doc), []);
  const { marks, heads } = geometry(doc);   // 2026-12-18-1185: the head now stops 5 px short of its mark's circle (was 1.5), so the bound is r + 5.3 (was r + 3)
  for (const h of heads) { const t = marks.find((k) => k.step === h.to)!, tip = h.pts[0]; const d = Math.hypot(tip.x - t.x, tip.y - t.y); assert.ok(d >= t.r && d <= t.r + 5.3, `the tip of ${h.from}>${h.to} is ${d.toFixed(1)} from its mark's centre (r ${t.r})`); }
});

test('1145 C.2: no arrowhead of any four chords from C F G Am Dm with at most TWO marks on a seat is under a mark that is not its target (the property over 540 of the 625 progressions, not one case)', () => {
  const { doc, type } = freePage(), pool = ['C', 'F', 'G', 'Am', 'Dm'], bad: string[] = []; let ran = 0, three = 0;
  for (const a of pool) for (const b of pool) for (const c of pool) for (const d of pool) {
    const list = [a, b, c, d]; if (pool.some((x) => list.filter((y) => y === x).length >= 3)) { three++; continue; }      // THREE marks on one seat (a grid of three) leave no clear side for a head within a quarter turn: reported in the FEEDBACK, not claimed here
    type(list.join(' ')); ran++; for (const h of hiddenHeads(doc)) bad.push(`${list.join(' ')}: ${h}`);
  }
  assert.equal(ran + three, 625); assert.equal(ran, 540, 'the progressions with at most two marks on a seat'); assert.deepEqual(bad.slice(0, 8), [], `${bad.length} hidden heads`);
});
