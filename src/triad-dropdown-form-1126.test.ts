// 2026-12-07-1126 (driver: "remove 'C major: degrees 1, 3 and 5 of C major' and 'C Major (Ionian): C D E F G A B C' from widget", "put the score in the same line as the dropdowns"): in the DROPDOWN form of mode: triad (`controls:` a list)
//   PART 1  the key line (the readout) and the scale-name line (the live caption) are not DRAWN: both stay in the page as visually hidden text (`forge-sr-only`), so a screen reader still reads them and the live regions still announce a change;
//           the numeral legend (1103) and the author's title / caption are untouched; a figcap with nothing visible left takes no margin (`is-bare`).
//   PART 2  the dropdowns and the scale staff sit in ONE row (`.forge-triad-toprow` inside `.forge-triad-top`): a column of dropdowns on the left and the staff on the right when the frame is wide enough (a CONTAINER query on the frame's own width, so a
//           narrow Obsidian column inside a wide window stays stacked), exactly the old stacked layout below the breakpoint.
// SCOPE (P3): the chips form, `controls: yes|no`, mode: chord, mode: free and a plain mode: triad draw the two lines and the stacked layout as before (their innerHTML is compared in real Chrome, scripts/dev/measure-triad-layout-1126.ts).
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
  mountScaleExplorer(el, options, deps);
  const q = <T extends Element = Element>(sel: string): T[] => [...el.querySelectorAll(sel)] as T[];
  return { el, q, doc };
}
const W1 = 'mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano, staff, guitar, mandolin, lute\ncontrols: tonic, scale, instrument\nnumerals: no';
const W2 = 'mode: triad\ntonic: C\nscale: major\ndegree: 2\nshow: piano, staff, guitar, mandolin, lute\ncontrols: tonic, scale, instrument, degree\ntitle: Same key, a different start\ncaption: Pick a note and a scale, then choose which note of the scale to start counting from.';
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

test('1126 part 1: in the dropdown form the key line and the scale-name line are visually hidden, not removed (a screen reader still reads them)', () => {
  const w = world(W1);
  const readout = w.q('.forge-triad-readout')[0], live = w.q('.forge-scale-caption')[0];
  assert.ok(readout.classList.contains('forge-sr-only'), 'the key line is visually hidden');
  assert.match(readout.textContent ?? '', /^C major: degrees 1, 3 and 5 of C major/, 'its words are still there');
  assert.equal(readout.getAttribute('aria-live'), 'polite', 'and still announced when the pick changes');
  assert.ok(live.classList.contains('forge-sr-only'), 'the scale-name line is visually hidden');
  assert.match(live.textContent ?? '', /^C Major \(Ionian\): C D E F G A B C$/);
  assert.equal(live.getAttribute('aria-live'), 'polite');
});
test('1126 part 1: with a title and a caption the author\'s words stay drawn; the key line is hidden; the numeral legend (1103) stays drawn', () => {
  const w = world(W2);
  assert.ok(w.q('.forge-triad-readout')[0].classList.contains('forge-sr-only'));
  assert.equal(w.q('.forge-scale-figcap-title')[0].textContent, 'Same key, a different start');
  assert.equal(w.q('.forge-scale-figcap-line').map((e) => e.textContent).filter((t) => /^Pick a note/.test(t ?? '')).length, 1);
  const legend = w.q('.forge-triad-legend')[0];
  assert.ok(legend && !legend.classList.contains('forge-sr-only'), 'numerals are on: the legend is drawn');
  assert.match(legend.textContent ?? '', /I major, i minor/);
  assert.match(w.q('.forge-triad-readout')[0].textContent ?? '', /the II? ?chord|ii chord|chord/, 'the key line keeps the numeral words when numerals are on');
});
test('1126 part 1: a figcap with nothing visible left takes no margin (W1: numerals no, no title, no caption)', () => {
  const w = world(W1);
  assert.ok(w.q('.forge-scale-figcap')[0].classList.contains('is-bare'));
  const w2 = world(W2);
  assert.ok(!w2.q('.forge-scale-figcap')[0].classList.contains('is-bare'), 'a figcap with a title is not bare');
});
test('1126 part 1: the sr-only rule is the shared clip pattern (not display:none)', () => {
  assert.match(css, /\.forge-sr-only \{[^}]*clip: rect\(0 0 0 0\)/);
});
test('1126 scope: the chips form, controls yes/no, chord, free and a plain triad keep BOTH lines drawn and no row', () => {
  for (const src of ['mode: triad\ncontrols: yes', 'mode: triad\ncontrols: no', 'mode: triad', 'mode: chord', 'mode: free', 'mode: triad\nshow: piano, staff']) {
    const w = world(src);
    assert.equal(w.q('.forge-triad-readout.forge-sr-only, .forge-scale-caption.forge-sr-only').length, 0, `${src.replace(/\n/g, ' / ')}: neither line is visually hidden`);
    assert.equal(w.q('.forge-triad-toprow, .forge-triad-top').length, 0, `${src.replace(/\n/g, ' / ')}: no row`);
    assert.ok(!w.q('.forge-scale-figcap')[0]?.classList.contains('is-bare'));
  }
  const chips = world('mode: triad\ncontrols: yes');
  assert.ok(chips.q('.forge-triad-readout').length === 1 && !chips.q('.forge-triad-readout')[0].classList.contains('forge-sr-only'));
});
test('1126 part 2: the dropdowns and the scale staff are siblings in ONE row, the instrument pane is below it', () => {
  for (const src of [W1, W2]) {
    const w = world(src);
    const row = w.q('.forge-triad-toprow')[0];
    assert.ok(row, 'a row');
    assert.equal(row.parentElement?.className, 'forge-triad-top');
    assert.deepEqual([...row.children].map((c) => c.className), ['forge-scale-controls forge-triad-pickers', 'forge-scale-staff forge-triad-scale-staff']);
    const kids = [...w.q('.forge-scale')[0].children].map((c) => c.className);
    assert.equal(kids[0], 'forge-triad-top', 'the row is the first thing in the frame');
    assert.ok(kids.indexOf('forge-scale-piano') > 0 && kids.indexOf('forge-triad-top') < kids.indexOf('forge-scale-piano'), 'the piano is below the row');
  }
});
test('1126 part 2: a dropdown block whose show has no staff has the dropdowns and no row to share', () => {
  const w = world('mode: triad\nshow: piano\ncontrols: tonic, scale');
  assert.equal(w.q('.forge-triad-scale-staff').length, 0);
  assert.equal(w.q('.forge-scale-controls.forge-triad-pickers').length, 1);
});
test('1126 part 2: the row is a flex row ONLY inside a container query on the frame width; below it the stacked layout is the old one', () => {
  assert.match(css, /\.forge-triad-top \{[^}]*container-type: inline-size/);
  const m = css.match(/@container \(min-width: (\d+)px\) \{\s*\.forge-triad-toprow \{[^}]*display: flex/);
  assert.ok(m, 'a min-width container query turns the row into a flex row');
  const bp = Number(m![1]);
  assert.ok(bp >= 400 && bp <= 640, `the breakpoint ${bp} px is a measured one`);
  const outside = css.replace(/@container \(min-width: \d+px\) \{[\s\S]*?\n\}\n/, '');
  assert.doesNotMatch(outside, /\.forge-triad-toprow \{[^}]*display: flex/, 'outside the query the row is a plain block');
  assert.match(css, /@container \(min-width: \d+px\) \{[\s\S]*?\.forge-triad-pickers \{[^}]*flex-direction: column/, 'the dropdowns are a column on the left');
});
