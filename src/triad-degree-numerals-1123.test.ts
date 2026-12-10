// 2026-12-10-1133 (deliberate, the wizard's TASK bg + the driver's R1: the thing is a SCALE DEGREE): the fourth dropdown says "Scale degree" (was "Start counting at") and its options "1st degree" ... (were "1st note" ...); the pins below moved with it, nothing else in this file changed.
// 2026-12-07-1123 (the driver, R1: "in where do we start counting (roman numerals) / widget, use a roman numeral when counting at note dropdown"): in `mode: triad` with the `degree` control (1109z) the options of "Scale degree" read "I · 1st degree" ... "vii° · 7th degree"
// (the numeral of the triad that starting there gives, in the chosen scale: capital major, small minor, ° diminished, + augmented, from the same `diatonicChords` the readout and the chips use), and the options UPDATE when Note or Scale change.
// With `numerals: no` they stay "1st degree" ... "7th degree" exactly as 1109z had them. The select keeps its values (1..7), its hidden name "Scale degree" and has no `title` (no tooltips in Forge).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

import { parseScaleExplorerSource, type ScaleExplorerOptions } from './scale-explorer-core.ts';
import { mountScaleExplorer, type ScaleExplorerDeps } from './scale-explorer-dom.ts';
import { degreeOptionLabels, triadOfDegree } from './triad-mode-core.ts';

const PLAIN = ['1st degree', '2nd degree', '3rd degree', '4th degree', '5th degree', '6th degree', '7th degree'];
const C_MAJOR = ['I · 1st degree', 'ii · 2nd degree', 'iii · 3rd degree', 'IV · 4th degree', 'V · 5th degree', 'vi · 6th degree', 'vii° · 7th degree'];
const A_HARMONIC = ['i · 1st degree', 'ii° · 2nd degree', 'III+ · 3rd degree', 'iv · 4th degree', 'V · 5th degree', 'VI · 6th degree', 'vii° · 7th degree'];

test('1123 core: the labels are the triad numeral, " · ", the count word; the numerals are the ones triadOfDegree gives (C major, A harmonic minor with its augmented III+)', () => {
  assert.deepEqual(degreeOptionLabels('C', 'major', true), C_MAJOR);
  assert.deepEqual(degreeOptionLabels('A', 'harmonic minor', true), A_HARMONIC);
  assert.deepEqual(degreeOptionLabels('C', 'major', true).map((l) => l.split(' · ')[0]), [1, 2, 3, 4, 5, 6, 7].map((d) => triadOfDegree('C', 'major', d).numeral));
  assert.deepEqual(degreeOptionLabels('A', 'harmonic minor', true).map((l) => l.split(' · ')[0]), [1, 2, 3, 4, 5, 6, 7].map((d) => triadOfDegree('A', 'harmonic minor', d).numeral));
});
test('1123 core: numerals off is the plain words of 1109z, whatever the key', () => {
  assert.deepEqual(degreeOptionLabels('C', 'major', false), PLAIN); assert.deepEqual(degreeOptionLabels('A', 'harmonic minor', false), PLAIN);
});

function world(src: string) {
  const r = parseScaleExplorerSource(src); assert.ok(r.ok, r.ok ? '' : r.message); const options = (r as { ok: true; options: ScaleExplorerOptions }).options;
  const win: any = new Window({ url: 'http://localhost/' }); const doc = win.document as Document;
  const el = doc.createElement('div'); doc.body.appendChild(el);
  const deps: ScaleExplorerDeps = { sound: { play: () => { throw new Error('silent'); }, stop: () => {} }, renderStaff: async (host) => { host.setAttribute('data-staff', 'drawn'); } };
  mountScaleExplorer(el, options, deps);
  const q = <T extends Element = Element>(sel: string): T[] => [...el.querySelectorAll(sel)] as T[];
  const nameOf = (s: Element): string | null => { const id = s.getAttribute('aria-labelledby'); return id ? (doc.getElementById(id)?.textContent ?? null) : null; };
  const select = (label: string) => q<HTMLSelectElement>('select').find((s) => nameOf(s) === label) ?? null;
  const change = (s: HTMLSelectElement, value: string) => { s.value = value; s.dispatchEvent(new win.Event('change', { bubbles: true })); };
  const labels = () => [...select('Scale degree')!.options].map((o) => o.textContent);
  return { el, q, select, change, labels, nameOf };
}

test('1123 dom: with the degree control and numerals on (the default) the options carry the numeral; values 1..7 and the picked degree are unchanged', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\ndegree: 3');
  assert.deepEqual(w.labels(), C_MAJOR);
  const s = w.select('Scale degree')!; assert.deepEqual([...s.options].map((o) => o.value), ['1', '2', '3', '4', '5', '6', '7']); assert.equal(s.value, '3');
});
test('1123 dom: the options follow the Note and the Scale (A harmonic minor: i, ii°, III+, iv, V, VI, vii°), and back; the picked degree stays picked', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\ndegree: 3');
  w.change(w.select('Note')!, 'A'); w.change(w.select('Scale')!, 'harmonic minor');
  assert.deepEqual(w.labels(), A_HARMONIC); assert.equal(w.select('Scale degree')!.value, '3', 'the pick is not reset by a new key');
  w.change(w.select('Scale')!, 'major'); w.change(w.select('Note')!, 'C'); assert.deepEqual(w.labels(), C_MAJOR);
  w.change(w.select('Scale degree')!, '5'); assert.deepEqual(w.labels(), C_MAJOR, 'picking a degree does not rewrite the labels');
});
test('1123 dom: numerals: no keeps the plain words, also after the key changes (1117)', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\nnumerals: no');
  assert.deepEqual(w.labels(), PLAIN); w.change(w.select('Note')!, 'A'); w.change(w.select('Scale')!, 'harmonic minor'); assert.deepEqual(w.labels(), PLAIN);
});
test('1123 dom: the select keeps its hidden name, has no title attribute (nor its options), and a block without the degree control draws no such select and no "·" option', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree');
  const s = w.select('Scale degree')!; assert.equal(w.nameOf(s), 'Scale degree');
  assert.equal(s.getAttribute('title'), null); assert.ok([...s.options].every((o) => o.getAttribute('title') === null)); assert.equal(s.getAttribute('aria-label'), null);
  const none = world('mode: triad\ncontrols: tonic, scale'); assert.equal(none.select('Scale degree'), null); assert.ok(none.q('option').every((o) => !/·/.test(o.textContent ?? '')));
  const chips = world('mode: triad\ncontrols: yes'); assert.equal(chips.select('Scale degree'), null); assert.ok(chips.q('option').every((o) => !/·/.test(o.textContent ?? '')));
});
