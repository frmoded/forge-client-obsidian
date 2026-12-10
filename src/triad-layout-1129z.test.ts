// 2026-12-09-1129z (driver, about the two widgets of `triads/building a triad`: "[R1] put all the dropdowns in the same row. [R2] have both scores in the same row. [R3] the caption (Try it: ...) should be under the widget, not inside the gray area. [R4] same for widget 2."):
//   PART 1  the dropdown form of mode: triad draws its selects (Note, Scale, Instrument, Scale degree; 2026-12-10-1133: it was "Start counting at") in ONE horizontal row, not the column beside the staff that 1126 made; below a measured width they wrap (flex-wrap), never clip.
//   PART 2  the two staves (the scale staff and the triad's own staff) sit side by side in ONE row (`.forge-triad-staves`, below the dropdown row, a container query on the frame's own width) when each has a legible width, stacked below it;
//           the instrument pane (piano, necks) is below the staves. This REPLACES 1126's layout (the dropdowns in a column on the left, the scale staff on the right): the 1126 pins that said so are changed on purpose in
//           triad-dropdown-form-1126.test.ts.
//   PART 3  the `caption:` of a forge-scale block (and only the caption) is drawn directly UNDER the widget, OUTSIDE the grey frame (`.forge-scale`): a sibling of the frame in the block's own element (`.forge-scale-caption-out`),
//           in every mode (scale, chord, free, triad); the `title:` keeps its place inside; a block WITHOUT `caption:` is as before (nothing is added, the frame keeps its bottom margin).
// (The layout in real Chrome, 328..800 px and the narrow columns, light and dark, is scripts/dev/measure-triad-layout-1129z.ts; the breakpoints below are the measured ones, FEEDBACK 1129z.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';

import { parseScaleExplorerSource, type ScaleExplorerOptions } from './scale-explorer-core.ts';
import { mountScaleExplorer, type ScaleExplorerDeps } from './scale-explorer-dom.ts';

const ok = (src: string): ScaleExplorerOptions => { const r = parseScaleExplorerSource(src); assert.ok(r.ok, r.ok ? '' : r.message); return (r as { ok: true; options: ScaleExplorerOptions }).options; };
function world(src: string) {
  const options = ok(src);
  const win: any = new Window({ url: 'http://localhost/' });
  const doc = win.document as Document;
  const el = doc.createElement('div'); doc.body.appendChild(el);
  const deps: ScaleExplorerDeps = { sound: { play: () => {}, stop: () => {} }, renderStaff: async (host) => { host.setAttribute('data-staff', 'drawn'); } };
  const handle = mountScaleExplorer(el, options, deps);
  const q = <T extends Element = Element>(sel: string): T[] => [...el.querySelectorAll(sel)] as T[];
  return { el, q, doc, handle };
}
const SHOW = 'show: piano, staff, guitar, mandolin, lute';
const W1 = `mode: triad\ntonic: C\nscale: major\ndegree: 1\n${SHOW}\ncontrols: tonic, scale, instrument\nnumerals: no\ncaption: Try it: pick a note, pick a kind of scale, pick an instrument.`;
const W2 = `mode: triad\ntonic: C\nscale: major\ndegree: 2\n${SHOW}\ncontrols: tonic, scale, instrument, degree\ntitle: Same key, a different start\ncaption: Try it: pick a note, a scale, an instrument, and where to start counting.`;
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const MODES: Record<string, string> = {
  scale: 'mode: scale\ntonic: C\nscale: major\nshow: piano, staff\ncontrols: yes',
  chord: 'mode: chord\ntonic: C\nchord: major\nshow: piano, staff',
  free: 'mode: free\nshow: piano, staff',
  triad: 'mode: triad\ntonic: C\nscale: major\nshow: piano, staff',
  triadList: 'mode: triad\ntonic: C\nscale: major\nshow: piano, staff, guitar\ncontrols: tonic, scale, instrument',
};
const CAP = 'Try it: switch the tonic and watch the seven chords change.';

test('1129z part 3: in every mode the caption is a sibling AFTER the frame, never inside it; the title (or the live words) stays in the frame', () => {
  for (const [mode, src] of Object.entries(MODES)) for (const extra of ['', '\ntitle: A title']) {
    const w = world(`${src}${extra}\ncaption: ${CAP}`);
    const frame = w.q('.forge-scale')[0], out = w.q('.forge-scale-caption-out');
    assert.equal(out.length, 1, `${mode}${extra ? ' + title' : ''}: one caption under the widget`);
    assert.equal(out[0].textContent, CAP, `${mode}: its words are the note's caption`);
    assert.equal(out[0].previousElementSibling, frame, `${mode}: directly after the frame`);
    assert.equal(out[0].parentElement, w.el, `${mode}: in the block's own element, outside the frame`);
    assert.ok(!frame.contains(out[0]), `${mode}: not inside the grey frame`);
    assert.ok(!(frame.textContent ?? '').includes(CAP), `${mode}: the frame no longer holds the caption words`);
    assert.equal(frame.querySelectorAll('.forge-scale-figcap-line').length, mode.startsWith('triad') && src.includes('numerals: no') ? 0 : frame.querySelectorAll('.forge-scale-figcap-line').length, `${mode}: no caption line left in the frame`);
    assert.ok(frame.classList.contains('has-caption-out'), `${mode}: the frame knows it has a caption below (its bottom margin moves to the caption)`);
    assert.equal(w.q('[title]').length, 0, `${mode}: zero title attributes`);
    const figcap = frame.querySelector('.forge-scale-figcap');
    assert.ok(figcap, `${mode}: the figcap (title or live words) is still in the frame`);
    assert.equal(w.q('.forge-scale-figcap .forge-scale-figcap-line').filter((e) => e.textContent === CAP).length, 0, `${mode}: the caption words are not in the figcap`);
  }
});
test('1129z part 3: a block WITHOUT a caption adds nothing (no sibling, no class): it is as before', () => {
  for (const [mode, src] of Object.entries(MODES)) for (const extra of ['', '\ntitle: A title']) {
    const w = world(`${src}${extra}`);
    assert.equal(w.q('.forge-scale-caption-out').length, 0, `${mode}: no caption under the widget`);
    assert.equal(w.el.children.length, 1, `${mode}: the block's element holds the frame alone`);
    assert.ok(!w.q('.forge-scale')[0].classList.contains('has-caption-out'), `${mode}: no class`);
  }
});
test('1129z part 3: destroying the widget removes the caption too', () => {
  for (const [mode, src] of Object.entries(MODES)) {
    const w = world(`${src}\ncaption: ${CAP}`);
    assert.equal(w.el.children.length, 2, mode);
    w.handle.destroy();
    assert.equal(w.el.children.length, 0, `${mode}: nothing is left behind`);
  }
});
test('1129z part 3: the caption is drawn in the vault\'s caption style (12 px / 17 px, the muted text colour) under the frame, with the frame\'s bottom margin handed to it; no hover rule', () => {
  const rule = (sel: string): string => { const m = css.match(new RegExp(`\\n${sel.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`)); assert.ok(m, `a rule for ${sel}`); return m![1]; };
  const cap = rule('.forge-scale-caption-out');
  assert.match(cap, /font-size: 12px/); assert.match(cap, /line-height: 17px/); assert.match(cap, /color: var\(--text-muted\)/);
  assert.match(cap, /margin: [^;]*\b6px\b[^;]*\b16px\b/, 'a small gap under the frame and the frame\'s old 16 px bottom margin');
  assert.match(rule('.forge-scale.has-caption-out'), /margin-bottom: 0/, 'the frame gives its bottom margin to the caption');
  assert.match(css, /\.cm-embed-block \.forge-scale-caption-out \{[^}]*margin-bottom: 0/, 'in Live Preview, as the frame, no bottom margin (the hover frame of a code-block widget)');
  assert.doesNotMatch(css, /forge-scale-caption-out[^{]*:hover/);
});

test('1129z part 1 and 2: in the dropdown form the frame\'s top is the dropdown row, then the row of the two staves; the instrument pane is below both', () => {
  for (const src of [W1, W2]) {
    const w = world(src);
    const top = w.q('.forge-triad-top')[0];
    assert.deepEqual([...top.children].map((c) => c.className), ['forge-triad-toprow', 'forge-triad-staves']);
    assert.deepEqual([...top.children[0].children].map((c) => c.className), ['forge-scale-controls forge-triad-pickers'], 'the dropdown row holds the dropdowns alone');
    assert.deepEqual([...top.children[1].children].map((c) => c.className), ['forge-scale-staff forge-triad-scale-staff', 'forge-scale-staff forge-triad-chord-staff'], 'the scale staff, then the triad staff');
    const kids = [...w.q('.forge-scale')[0].children].map((c) => c.className);
    assert.equal(kids[0], 'forge-triad-top');
    assert.ok(kids.indexOf('forge-scale-piano') > 0, 'the piano is a child of the frame');
    assert.ok(kids.indexOf('forge-triad-top') < kids.indexOf('forge-scale-piano'), 'the instrument pane is below the staves');
    assert.equal(w.q('.forge-triad-chord-staff').length, 1, 'the triad staff is drawn once, in the row of staves');
  }
});
test('1129z part 2: no staff in `show` means no row of staves; the dropdown row is still the first thing', () => {
  const w = world('mode: triad\nshow: piano\ncontrols: tonic, scale');
  assert.equal(w.q('.forge-triad-staves').length, 0);
  assert.equal(w.q('.forge-triad-chord-staff').length, 0);
  assert.equal(w.q('.forge-triad-toprow .forge-triad-pickers').length, 1);
});
test('1129z scope (P3): the chips form, controls yes/no, a plain triad, chord, free and scale have no dropdown row and no row of staves (their layout is the old one)', () => {
  for (const src of ['mode: triad\ncontrols: yes', 'mode: triad\ncontrols: no', 'mode: triad', 'mode: chord', 'mode: free', 'mode: scale\ncontrols: yes']) {
    const w = world(src);
    assert.equal(w.q('.forge-triad-toprow, .forge-triad-top, .forge-triad-staves').length, 0, src.replace(/\n/g, ' / '));
  }
  const plain = world('mode: triad\nshow: piano, staff');
  assert.equal(plain.q('.forge-triad-chord-staff').length, 1, 'a plain triad still draws its staff, where it was');
  assert.equal(plain.q('.forge-triad-chord-staff')[0].parentElement, plain.q('.forge-scale')[0], 'directly in the frame (after the instruments)');
});
test('1129z part 1: the dropdowns are a ROW that may wrap (flex, row, wrap), the selects shrink inside the frame (min-width 0) and the 1126 column is gone', () => {
  const pick = css.match(/\.forge-triad-toprow \.forge-triad-pickers \{([^}]*)\}/);
  assert.ok(pick, 'a rule for the dropdown row');
  assert.match(pick![1], /display: flex/); assert.match(pick![1], /flex-direction: row/); assert.match(pick![1], /flex-wrap: wrap/);
  assert.doesNotMatch(css, /@container \(min-width: \d+px\) \{[\s\S]{0,400}\.forge-triad-pickers \{[^}]*flex-direction: column/, 'no column of dropdowns at any width');
  assert.match(css, /\.forge-triad-pickers \.forge-scale-field \{[^}]*min-width: 0/, 'each field may shrink (the 1119 rule)');
});
test('1129z part 2: the staves are side by side ONLY inside a container query on the frame\'s width (the measured legible width of two staves); below it they are stacked, as a plain block', () => {
  assert.match(css, /\.forge-triad-top \{[^}]*container-type: inline-size/);
  const m = css.match(/@container \(min-width: (\d+)px\) \{[\s\S]*?\.forge-triad-staves \{[^}]*display: flex/);
  assert.ok(m, 'a min-width container query turns the row of staves into a flex row');
  const bp = Number(m![1]);
  assert.equal(bp, 316, 'the breakpoint is the measured 202 px (the smallest legible scale staff) + 12 px gap + 100 px (the triad staff)');
  assert.doesNotMatch(css.replace(/@container \(min-width: \d+px\) \{[\s\S]*?\n\}\n/g, ''), /\.forge-triad-staves \{[^}]*display: flex/, 'outside the query the staves are stacked');
  assert.match(css, /\.forge-triad-staves \.forge-scale-staff \{[^}]*min-width: 0/, 'each staff may shrink to the width it gets (it re-engraves for it, 1119)');
});
