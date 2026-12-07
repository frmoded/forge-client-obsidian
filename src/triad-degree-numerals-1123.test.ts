// 2026-12-07-1123 (the driver, R1: "in where do we start counting (roman numerals) / widget, use a roman numeral when counting at note dropdown"): in `mode: triad` with the `degree` control (1109z) the options of "Start counting at" read "I · 1st note" ... "vii° · 7th note"
// (the numeral of the triad that starting there gives, in the chosen scale: capital major, small minor, ° diminished, + augmented, from the same `diatonicChords` the readout and the chips use), and the options UPDATE when Note or Scale change.
// With `numerals: no` they stay "1st note" ... "7th note" exactly as 1109z had them. The select keeps its values (1..7), its hidden name "Start counting at" and has no `title` (no tooltips in Forge).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

import { parseScaleExplorerSource, type ScaleExplorerOptions } from './scale-explorer-core.ts';
import { mountScaleExplorer, type ScaleExplorerDeps } from './scale-explorer-dom.ts';
import { degreeOptionLabels, triadOfDegree } from './triad-mode-core.ts';

const PLAIN = ['1st note', '2nd note', '3rd note', '4th note', '5th note', '6th note', '7th note'];
const C_MAJOR = ['I · 1st note', 'ii · 2nd note', 'iii · 3rd note', 'IV · 4th note', 'V · 5th note', 'vi · 6th note', 'vii° · 7th note'];
const A_HARMONIC = ['i · 1st note', 'ii° · 2nd note', 'III+ · 3rd note', 'iv · 4th note', 'V · 5th note', 'VI · 6th note', 'vii° · 7th note'];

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
  const labels = () => [...select('Start counting at')!.options].map((o) => o.textContent);
  return { el, q, select, change, labels, nameOf };
}

test('1123 dom: with the degree control and numerals on (the default) the options carry the numeral; values 1..7 and the picked degree are unchanged', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\ndegree: 3');
  assert.deepEqual(w.labels(), C_MAJOR);
  const s = w.select('Start counting at')!; assert.deepEqual([...s.options].map((o) => o.value), ['1', '2', '3', '4', '5', '6', '7']); assert.equal(s.value, '3');
});
test('1123 dom: the options follow the Note and the Scale (A harmonic minor: i, ii°, III+, iv, V, VI, vii°), and back; the picked degree stays picked', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\ndegree: 3');
  w.change(w.select('Note')!, 'A'); w.change(w.select('Scale')!, 'harmonic minor');
  assert.deepEqual(w.labels(), A_HARMONIC); assert.equal(w.select('Start counting at')!.value, '3', 'the pick is not reset by a new key');
  w.change(w.select('Scale')!, 'major'); w.change(w.select('Note')!, 'C'); assert.deepEqual(w.labels(), C_MAJOR);
  w.change(w.select('Start counting at')!, '5'); assert.deepEqual(w.labels(), C_MAJOR, 'picking a degree does not rewrite the labels');
});
test('1123 dom: numerals: no keeps the plain words, also after the key changes (1117)', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\nnumerals: no');
  assert.deepEqual(w.labels(), PLAIN); w.change(w.select('Note')!, 'A'); w.change(w.select('Scale')!, 'harmonic minor'); assert.deepEqual(w.labels(), PLAIN);
});
test('1123 dom: the select keeps its hidden name, has no title attribute (nor its options), and a block without the degree control draws no such select and no "·" option', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree');
  const s = w.select('Start counting at')!; assert.equal(w.nameOf(s), 'Start counting at');
  assert.equal(s.getAttribute('title'), null); assert.ok([...s.options].every((o) => o.getAttribute('title') === null)); assert.equal(s.getAttribute('aria-label'), null);
  const none = world('mode: triad\ncontrols: tonic, scale'); assert.equal(none.select('Start counting at'), null); assert.ok(none.q('option').every((o) => !/·/.test(o.textContent ?? '')));
  const chips = world('mode: triad\ncontrols: yes'); assert.equal(chips.select('Start counting at'), null); assert.ok(chips.q('option').every((o) => !/·/.test(o.textContent ?? '')));
});
