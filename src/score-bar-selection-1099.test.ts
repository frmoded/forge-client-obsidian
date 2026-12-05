// 2026-12-04-1099 - a drag across bars on a COMPOSITION's Score tints those bars, a Shift-click extends from where the drag began: the selection is the VIEW's own (score-bar-selection.ts, the phrase tab's model: bar-selection-core.ts).
// Until 1099 it ran THROUGH the notebook below the Score (selectBars.onRange -> notebook.selectRange -> onSelection -> the tint), and that notebook was only on the page behind a code-only switch: a person saw the tint of a hidden
// notebook. 1099 deletes the notebook, so the selection moves here first (this file is red before the move: the module did not exist and compositions.ts routed the gesture through the notebook).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { scoreBarSelection } from './score-bar-selection.ts';
import { COMPOSITION_BAR_ROLE } from './composition-nav-core.ts';
import { SELECTED_BAR_CLASS } from './selection-tint-dom.ts';

/** An engraving of `n` composition bars (`comp_bar_1`..), each measurable, plus one bar of another role (never tinted). */
function engraving(n: number) {
  const win: any = new Window({ url: 'http://localhost/' });
  const host = win.document.createElement('div');
  host.innerHTML = `<svg>${Array.from({ length: n }, (_, i) => `<g class="measure" id="comp_bar_${i + 1}"><path/></g>`).join('')}<g id="other_1"><path/></g></svg>`;
  win.document.body.appendChild(host);
  host.querySelectorAll('g').forEach((g: any, i: number) => { g.getBBox = () => ({ x: 100 * i, y: 0, width: 90, height: 50 }); });
  const map: Record<string, any> = Object.fromEntries(Array.from({ length: n }, (_, i) => [`comp_bar_${i + 1}`, { noteId: 'compositions/comp_001', role: COMPOSITION_BAR_ROLE, params: { bar: i + 1, section: 1 } }]));
  map.other_1 = { noteId: 'phrases/phrase_001', role: 'phrase-bar', params: { bar: 2 } };
  return { host, map };
}
const tinted = (host: Element): string[] => Array.from(host.querySelectorAll(`.${SELECTED_BAR_CLASS}`)).map((r) => (r.parentNode as Element).id).sort();

test('a drag across bars 2 to 3 tints exactly those bars on the Score (no notebook anywhere); a bar of another role is never tinted', () => {
  const { host, map } = engraving(4);
  const sel = scoreBarSelection(COMPOSITION_BAR_ROLE);
  sel.decorate(host, map as never); sel.setCount(4);
  assert.deepEqual(tinted(host), [], 'nothing is selected when the Score is shown');
  sel.gestures.onRange(2, 3);
  assert.deepEqual(tinted(host), ['comp_bar_2', 'comp_bar_3']);
  assert.deepEqual([...sel.bars()], [2, 3]);
  sel.gestures.onRange(3, 1);
  assert.deepEqual(tinted(host), ['comp_bar_1', 'comp_bar_2', 'comp_bar_3'], 'a drag backwards is the same range');
  sel.gestures.onRangeEnd();
  assert.deepEqual(tinted(host), ['comp_bar_1', 'comp_bar_2', 'comp_bar_3'], 'the end of the drag keeps it');
});

test('Shift-click extends from where the drag began (the phrase tab\'s rule); with nothing selected it selects just that bar', () => {
  const { host, map } = engraving(5);
  const sel = scoreBarSelection(COMPOSITION_BAR_ROLE);
  sel.decorate(host, map as never); sel.setCount(5);
  sel.gestures.onShiftClick(4);
  assert.deepEqual(tinted(host), ['comp_bar_4'], 'nothing selected: just bar 4');
  sel.gestures.onRange(2, 3); sel.gestures.onShiftClick(5);
  assert.deepEqual(tinted(host), ['comp_bar_2', 'comp_bar_3', 'comp_bar_4', 'comp_bar_5'], 'from bar 2 (the drag began there) to 5');
  sel.gestures.onShiftClick(9);
  assert.deepEqual([...sel.bars()], [2, 3, 4, 5], 'a bar the Score does not have is not selected');
});

test('a redrawn engraving has the tint again; a Score with fewer bars drops the bars it no longer has; clear() takes everything away', () => {
  const first = engraving(4);
  const sel = scoreBarSelection(COMPOSITION_BAR_ROLE);
  sel.decorate(first.host, first.map as never); sel.setCount(4);
  sel.gestures.onRange(2, 4);
  const again = engraving(4);
  sel.decorate(again.host, again.map as never);
  assert.deepEqual(tinted(again.host), ['comp_bar_2', 'comp_bar_3', 'comp_bar_4'], 'the new engraving is tinted');
  const shorter = engraving(3);
  sel.decorate(shorter.host, shorter.map as never); sel.setCount(3);
  assert.deepEqual(tinted(shorter.host), ['comp_bar_2', 'comp_bar_3']);
  assert.deepEqual([...sel.bars()], [2, 3]);
  sel.clear();
  assert.deepEqual([...sel.bars()], []);
  assert.deepEqual(tinted(shorter.host), [], 'cleared: no tint');
});

test('a gesture before the Score is shown is kept and painted when it is (no host yet: nothing throws)', () => {
  const sel = scoreBarSelection(COMPOSITION_BAR_ROLE);
  sel.setCount(3);
  sel.gestures.onRange(1, 2);
  const { host, map } = engraving(3);
  sel.decorate(host, map as never);
  assert.deepEqual(tinted(host), ['comp_bar_1', 'comp_bar_2']);
});

test('MECHANISM PIN (if the design moves this SHOULD go red - reassess, do not just rewrite): the composition tab hands the Score its OWN selection, in every tab (not only one with a notebook), and has no notebook', () => {
  const code = fs.readFileSync(path.join(import.meta.dirname, 'compositions.ts'), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.match(code, /scoreBarSelection\(COMPOSITION_BAR_ROLE\)/);
  assert.match(code, /selectBars: this\.barSelection\.gestures,/);
  assert.doesNotMatch(code, /notebook/i, 'no notebook in the composition tab');
  assert.doesNotMatch(code, /\.\.\.\(this\.notebookFor \?/, 'the gesture is not behind the notebook port');
});
