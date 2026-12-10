// 2026-12-10-1133 (the driver, R1 of the wizard's TASK bg: the thing the second widget of `triads/building a triad` lets you choose is a SCALE DEGREE, a defined term, ^def-scale-degree):
// the fourth dropdown of `mode: triad` is labelled "Scale degree" (it said "Start counting at") and its options read "I · 1st degree" ... "vii° · 7th degree" (they said "1st note"), with `numerals: no`
// "1st degree" ... "7th degree". Only these visible texts change: the values 1..7, the layout, the 1129z row rule and the breakpoints are the ones of 1109z / 1123 / 1129z; the select keeps its hidden accessible name (now the new label), no title.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

import { parseScaleExplorerSource, type ScaleExplorerOptions } from './scale-explorer-core.ts';
import { mountScaleExplorer, type ScaleExplorerDeps } from './scale-explorer-dom.ts';
import { DEGREE_WORDS, degreeOptionLabels } from './triad-mode-core.ts';

const PLAIN = ['1st degree', '2nd degree', '3rd degree', '4th degree', '5th degree', '6th degree', '7th degree'];
const C_MAJOR = ['I · 1st degree', 'ii · 2nd degree', 'iii · 3rd degree', 'IV · 4th degree', 'V · 5th degree', 'vi · 6th degree', 'vii° · 7th degree'];
const A_HARMONIC = ['i · 1st degree', 'ii° · 2nd degree', 'III+ · 3rd degree', 'iv · 4th degree', 'V · 5th degree', 'VI · 6th degree', 'vii° · 7th degree'];

test('1133 core: the count words are "1st degree" ... "7th degree"; with numerals the label is numeral, " · ", the word; without, the plain words, whatever the key', () => {
  assert.deepEqual([...DEGREE_WORDS], PLAIN);
  assert.deepEqual(degreeOptionLabels('C', 'major', true), C_MAJOR);
  assert.deepEqual(degreeOptionLabels('A', 'harmonic minor', true), A_HARMONIC);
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
  return { el, q, select, change, nameOf, win };
}

test('1133 dom: the fourth dropdown is "Scale degree" (its visible label and its accessible name); there is no "Start counting at" select any more; values 1..7 and the picked degree are unchanged', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\ndegree: 3');
  const s = w.select('Scale degree')!; assert.ok(s, 'the select is named Scale degree');
  assert.equal(w.select('Start counting at'), null);
  assert.deepEqual([...s.options].map((o) => o.value), ['1', '2', '3', '4', '5', '6', '7']); assert.equal(s.value, '3');
  assert.deepEqual(w.q('label.forge-scale-field').map((l) => (l.firstChild as Text).textContent?.trim()), ['Note', 'Scale', 'Scale degree']);
  assert.ok(!/Start counting at/.test(w.el.textContent ?? ''), 'the old words are nowhere in the widget');
});
test('1133 dom: the options carry the numeral and "degree" (C major), follow Note and Scale (A harmonic minor), and the pick stays', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\ndegree: 3');
  const labels = () => [...w.select('Scale degree')!.options].map((o) => o.textContent);
  assert.deepEqual(labels(), C_MAJOR);
  w.change(w.select('Note')!, 'A'); w.change(w.select('Scale')!, 'harmonic minor'); assert.deepEqual(labels(), A_HARMONIC); assert.equal(w.select('Scale degree')!.value, '3');
  w.change(w.select('Scale')!, 'major'); w.change(w.select('Note')!, 'C'); assert.deepEqual(labels(), C_MAJOR);
});
test('1133 dom: numerals: no gives "1st degree" ... "7th degree", also after the key changes', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree\nnumerals: no');
  const labels = () => [...w.select('Scale degree')!.options].map((o) => o.textContent);
  assert.deepEqual(labels(), PLAIN); w.change(w.select('Note')!, 'A'); w.change(w.select('Scale')!, 'harmonic minor'); assert.deepEqual(labels(), PLAIN);
});
test('1133 dom: no title attribute on the select or its options; a block without the degree control has no such select and no "degree" option', () => {
  const w = world('mode: triad\ncontrols: tonic, scale, degree');
  const s = w.select('Scale degree')!; assert.equal(s.getAttribute('title'), null); assert.ok([...s.options].every((o) => o.getAttribute('title') === null)); assert.equal(s.getAttribute('aria-label'), null);
  for (const src of ['mode: triad\ncontrols: tonic, scale', 'mode: triad\ncontrols: yes']) { const n = world(src); assert.equal(n.select('Scale degree'), null); assert.ok(n.q('option').every((o) => !/degree/.test(o.textContent ?? ''))); }
});
