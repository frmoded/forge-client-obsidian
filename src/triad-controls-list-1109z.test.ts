// 2026-12-10-1133 (deliberate, the wizard's TASK bg + the driver's R1: the thing is a SCALE DEGREE): the fourth dropdown says "Scale degree" (was "Start counting at") and its options "1st degree" ... (were "1st note" ...); the pins below moved with it, nothing else in this file changed.
// 2026-12-05-1109z (R1, R3, Observation 1, Q1/R4): `controls:` takes a LIST in mode: triad - `controls: tonic, scale, instrument, degree` (any subset, any order) - and each token draws ONE labelled native <select>: "Note" (the 12 pitch names the Tonic select
// always offered, spelled for the scale), "Scale", "Instrument" (one entry per instrument in `show`; only the picked one is drawn, default the piano) and "Scale degree" (1st degree .. 7th degree). In the list form NO chips and NO Play buttons are drawn.
// `controls: yes` and `controls: no` stay exactly as they were (the pinned tests of every mode stay green).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

import { DEFAULT_SCALE_OPTIONS, parseScaleExplorerSource, tonicNamesFor, SCALE_TYPES, SCALE_TYPE_LABELS, type ScaleExplorerOptions } from './scale-explorer-core.ts';
import { mountScaleExplorer, type ScaleExplorerDeps } from './scale-explorer-dom.ts';
import { triadOfDegree } from './triad-mode-core.ts';

const parse = (src: string) => parseScaleExplorerSource(src);
const ok = (src: string): ScaleExplorerOptions => { const r = parse(src); assert.ok(r.ok, r.ok ? '' : r.message); return (r as { ok: true; options: ScaleExplorerOptions }).options; };
const msg = (src: string): string => { const r = parse(src); assert.equal(r.ok, false, `expected a refusal for: ${src}`); return (r as { ok: false; message: string }).message; };

// ---- the parser -----------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1109z parse: a token list in controls (mode: triad), in the order written, each token once', () => {
  assert.deepEqual(ok('mode: triad\ncontrols: tonic, scale, instrument\nshow: piano, staff, guitar').pickers, ['tonic', 'scale', 'instrument']);
  assert.deepEqual(ok('mode: triad\ncontrols: degree, tonic').pickers, ['degree', 'tonic']);
  assert.deepEqual(ok('mode: triad\ncontrols:  Scale ,TONIC ').pickers, ['scale', 'tonic'], 'case and spaces do not matter');
  assert.deepEqual(ok('mode: triad\ncontrols: tonic, tonic').pickers, ['tonic'], 'a repeated token is one select');
  assert.deepEqual(ok('controls: tonic\nmode: triad').pickers, ['tonic'], 'the line order does not matter (mode may come after)');
});
test('1109z parse: yes and no are exactly as before, and carry no list', () => {
  const yes = ok('mode: triad\ncontrols: yes'), no = ok('mode: triad\ncontrols: no');
  assert.equal(yes.controls, true); assert.equal(no.controls, false);
  assert.ok(!yes.pickers && !no.pickers);
  assert.equal(ok('mode: triad').pickers ?? null, null);
  assert.equal(ok('').pickers ?? null, null);
});
test('1109z parse: a list form has no Play buttons and no chips (controls reads false), and is silent', () => {
  const o = ok('mode: triad\ncontrols: tonic');
  assert.equal(o.controls, false);
});
// 2026-12-10-1134 (deliberate): the options named in these two sentences now end "... degree and play" (the list is built from CONTROL_PICKERS, which gained `play`); the sentences' style is unchanged.
test('1109z parse: an unknown token is refused with the options named', () => {
  assert.equal(msg('mode: triad\ncontrols: tonic, volume'), 'controls must be yes, no, or a list of tonic, scale, instrument, degree and play (got "tonic, volume": "volume" is not one of them).');
  assert.match(msg('mode: triad\ncontrols: yes, tonic'), /"yes" is not one of them/);
  assert.match(msg('mode: triad\ncontrols: ,'), /^controls must be yes, no, or a list of tonic, scale, instrument, degree and play/);
});
test('1109z parse: a list needs mode: triad, said in one sentence', () => {
  assert.equal(msg('controls: tonic'), '"controls" with a list of tonic, scale, instrument, degree and play is for mode: triad; the other modes take controls: yes or no.');
  assert.match(msg('mode: chord\ncontrols: scale'), /is for mode: triad/);
});
test('1109z parse: instrument needs an instrument in show (piano, guitar, mandolin or lute)', () => {
  assert.match(msg('mode: triad\nshow: staff\ncontrols: instrument'), /"controls: instrument" picks what is drawn, so "show" must list piano, guitar, mandolin or lute/);
  assert.deepEqual(ok('mode: triad\ncontrols: instrument').pickers, ['instrument'], 'the default show has the piano');
});

// ---- the DOM ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
function world(src: string) {
  const options = ok(src);
  const win: any = new Window({ url: 'http://localhost/' });
  const doc = win.document as Document;
  const el = doc.createElement('div'); doc.body.appendChild(el);
  const deps: ScaleExplorerDeps = { sound: { play: () => { throw new Error('a list form is silent'); }, stop: () => {} }, renderStaff: async (host) => { host.setAttribute('data-staff', 'drawn'); } };
  const handle = mountScaleExplorer(el, options, deps);
  const q = <T extends Element = Element>(sel: string): T[] => [...el.querySelectorAll(sel)] as T[];
  // the plugin never sets aria-label (Obsidian draws a tooltip from it: sr-label-core.ts): a select's name is the hidden span its aria-labelledby points at
  const nameOf = (s: Element): string | null => { const id = s.getAttribute('aria-labelledby'); return id ? (doc.getElementById(id)?.textContent ?? null) : null; };
  const select = (label: string) => q<HTMLSelectElement>('select').find((s) => nameOf(s) === label) ?? null;
  const change = (s: HTMLSelectElement, value: string) => { s.value = value; s.dispatchEvent(new win.Event('change', { bubbles: true })); };
  const marked = () => q('.forge-piano-svg rect.is-triad').map((r) => Number(r.getAttribute('data-midi')));
  return { options, win, doc, el, handle, q, select, change, marked, nameOf };
}
const SHOW5 = 'show: piano, staff, guitar, mandolin, lute';

test('1109z dom: one labelled select per token, in the order written; plain words as labels; no title attribute anywhere', () => {
  const w = world(`mode: triad\ncontrols: instrument, tonic, scale, degree\n${SHOW5}`);
  const selects = w.q<HTMLSelectElement>('select');
  assert.deepEqual(selects.map((s) => w.nameOf(s)), ['Instrument', 'Note', 'Scale', 'Scale degree']);
  assert.deepEqual(w.q('label.forge-scale-field').map((l) => (l.firstChild as Text).textContent?.trim()), ['Instrument', 'Note', 'Scale', 'Scale degree']);
  assert.equal(w.q('[title]').length, 0, 'zero tooltips: no title attribute');
  assert.equal(w.q('[aria-label]').length, 0, 'and no aria-label (Obsidian draws a tooltip from it): the names are aria-labelledby');
});
test('1109z dom: Note offers ALL 12 pitch names (the spelling the old Tonic select used, for the scale), selected = the block\'s tonic; Scale lists the supported scales', () => {
  const w = world('mode: triad\ntonic: D\nscale: dorian\ncontrols: tonic, scale');
  const note = w.select('Note')!, scale = w.select('Scale')!;
  assert.deepEqual([...note.options].map((o) => o.value), tonicNamesFor('dorian'));
  assert.equal(note.options.length, 12);
  assert.equal(note.value, 'D');
  assert.deepEqual([...scale.options].map((o) => o.value), [...SCALE_TYPES]);
  assert.deepEqual([...scale.options].map((o) => o.textContent), SCALE_TYPES.map((t) => SCALE_TYPE_LABELS[t]));
  assert.equal(scale.value, 'dorian');
});
test('1109z dom: Scale degree: 1st degree .. 7th degree, selected = the block\'s degree (default 1st)', () => {
  const a = world('mode: triad\ncontrols: degree\ndegree: 3'), b = world('mode: triad\ncontrols: degree');
  assert.deepEqual([...a.select('Scale degree')!.options].map((o) => o.textContent), ['I · 1st degree', 'ii · 2nd degree', 'iii · 3rd degree', 'IV · 4th degree', 'V · 5th degree', 'vi · 6th degree', 'vii° · 7th degree']);          // 2026-12-07-1123 (deliberate): with numerals on (the default) each option carries its Roman numeral; `numerals: no` keeps the plain words (triad-degree-numerals-1123.test.ts)
  assert.equal(a.select('Scale degree')!.value, '3');
  assert.equal(b.select('Scale degree')!.value, '1');
});
test('1109z dom: no chips and no Play buttons in the list form; yes and no still draw what they drew', () => {
  const list = world('mode: triad\ncontrols: tonic, degree');
  assert.equal(list.q('.forge-triad-chip').length, 0);
  assert.equal(list.q('button.forge-scale-play').length, 0);
  const yes = world('mode: triad\ncontrols: yes');
  assert.equal(yes.q('.forge-triad-chip').length, 7); assert.equal(yes.q('button.forge-scale-play').length, 3); assert.equal(yes.q('select').length, 2);
  const no = world('mode: triad\ncontrols: no');
  assert.equal(no.q('.forge-triad-chip').length, 7); assert.equal(no.q('button.forge-scale-play').length, 0); assert.equal(no.q('select').length, 0);
});
test('1109z dom: Instrument has one entry per instrument in show; ONLY the picked one is drawn, the others are not mounted; the default is the piano', () => {
  const w = world(`mode: triad\ncontrols: instrument\n${SHOW5}`);
  const sel = w.select('Instrument')!;
  assert.deepEqual([...sel.options].map((o) => o.value), ['piano', 'guitar', 'mandolin', 'lute']);
  assert.equal(sel.value, 'piano');
  assert.equal(w.q('.forge-piano-svg').length, 1);
  assert.equal(w.q('.forge-scale-guitar').length, 0, 'no neck is mounted');
  w.change(sel, 'mandolin');
  assert.equal(w.q('.forge-piano-svg').length, 0, 'the piano is gone, not hidden');
  assert.equal(w.q('.forge-scale-guitar').length, 1, 'one neck');
  assert.equal(w.q('.forge-scale-neck-name').map((e) => e.textContent).join(), 'Mandolin');
  w.change(sel, 'piano');
  assert.equal(w.q('.forge-piano-svg').length, 1); assert.equal(w.q('.forge-scale-guitar').length, 0);
});
test('1109z dom: the default is the first listed when the piano is not listed; a block that lists ONE instrument draws no Instrument select', () => {
  const noPiano = world('mode: triad\ncontrols: instrument\nshow: staff, guitar, lute');
  assert.deepEqual([...noPiano.select('Instrument')!.options].map((o) => o.value), ['guitar', 'lute']);
  assert.equal(noPiano.select('Instrument')!.value, 'guitar');
  assert.equal(noPiano.q('.forge-scale-guitar').length, 1);
  const one = world('mode: triad\ncontrols: instrument, tonic\nshow: piano, staff');
  assert.equal(one.select('Instrument'), null);
  assert.equal(one.q('select').length, 1, 'only Note');
  assert.equal(one.q('.forge-piano-svg').length, 1);
});
test('1109z dom: the staff stays when show lists it, whatever instrument is picked; and the picked instrument shows the triad', () => {
  const w = world(`mode: triad\ntonic: C\nscale: major\ndegree: 2\ncontrols: instrument\n${SHOW5}`);
  assert.ok(w.q('.forge-triad-scale-staff').length === 1 && w.q('.forge-triad-chord-staff').length === 1);
  assert.deepEqual(w.marked(), triadOfDegree('C', 'major', 2, 4).midis);
  w.change(w.select('Instrument')!, 'guitar');
  assert.ok(w.q('.forge-triad-scale-staff').length === 1 && w.q('.forge-triad-chord-staff').length === 1);
  assert.ok(w.q('.forge-scale-guitar .forge-gdot').length > 0, 'the neck has dots for the triad');
  w.change(w.select('Instrument')!, 'piano');
  assert.deepEqual(w.marked(), triadOfDegree('C', 'major', 2, 4).midis, 'back on the piano the triad is marked again');
});
test('1109z dom: everything updates live - Note, Scale and Scale degree change the readout, the caption, the data attributes and the piano', () => {
  const w = world('mode: triad\ntonic: C\nscale: major\ncontrols: tonic, scale, degree');
  const root = w.q('.forge-scale')[0];
  w.change(w.select('Scale degree')!, '2');
  assert.equal(root.getAttribute('data-degree'), '2');
  assert.deepEqual(w.marked(), triadOfDegree('C', 'major', 2, 4).midis);
  assert.match(w.q('.forge-triad-readout')[0].textContent ?? '', /D minor/);
  w.change(w.select('Note')!, 'G');
  assert.equal(root.getAttribute('data-tonic'), 'G');
  assert.deepEqual(w.marked(), triadOfDegree('G', 'major', 2, 4).midis);
  w.change(w.select('Scale')!, 'natural minor');
  assert.equal(root.getAttribute('data-scale'), 'natural minor');
  assert.equal(w.select('Note')!.options.length, 12);
  assert.equal(w.select('Note')!.value, root.getAttribute('data-tonic'));
});
test('1109z dom: a notehead click on the staff moves the Scale degree select too', async () => {
  const w = world('mode: triad\ncontrols: degree');
  const staff = w.q('.forge-triad-scale-staff')[0];
  const notes = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(() => { const g = w.doc.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'note'); staff.appendChild(g); return g; });
  notes[4].dispatchEvent(new w.win.Event('click', { bubbles: true }));
  assert.equal(w.select('Scale degree')!.value, '5');
});
test('1109z dom: nothing sounds (a list form is silent), and destroy leaves nothing behind', () => {
  const w = world(`mode: triad\ncontrols: tonic, instrument\n${SHOW5}`);
  w.change(w.select('Note')!, 'E');
  w.change(w.select('Instrument')!, 'lute');
  w.handle.destroy();
  assert.equal(w.q('.forge-scale').length, 0);
});
