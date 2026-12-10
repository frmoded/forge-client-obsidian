// 2026-12-10-1135 (the driver, "[2] (b)": the second widget of `triads/building a triad` has four dropdowns, so the two Play buttons of the list form (`controls: ..., play`, 1134) get SHORT visible labels to keep them in the top row):
// "▶ Arpeggio" and "▶ Together". Their accessible name stays "Play arpeggio" / "Play together", carried the project's way: a hidden `forge-sr-only` span and `aria-labelledby` (src/sr-label-core.ts), NEVER `aria-label` (Obsidian draws a
// tooltip from it: the driver's rule 2026-11-18, "zero tooltips, including Obsidian's own", pinned by src/no-tooltip-labels.test.ts); while a button plays it says "Stop" like the chip form's (its name "Stop arpeggio" / "Stop together" then contains that word).
// There is NO title attribute either (the 1134 buttons never had one, so nothing "stays"). The chip form (`controls: yes`) keeps "Play together", "Play arpeggio", "Play scale" byte for byte (P3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

import { mountScaleBlock } from './scale-explorer-dom.ts';
import { accessibleName, visibleText } from './test-support/accessible-name.ts';

const SRC = (controls: string) => `mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano\ncontrols: ${controls}`;
function mount(source: string) {
  const win: any = new Window({ url: 'http://localhost/' });
  const el = win.document.createElement('div'); win.document.body.appendChild(el);
  const plays: { hooks: any }[] = [];
  const sound = { play: (_events: any[], hooks: any) => { plays.push({ hooks }); }, stop: () => {} };
  mountScaleBlock(el, source, { sound, renderStaff: async () => {} });
  const qa = (sel: string) => [...el.querySelectorAll(sel)] as any[];
  const click = (node: any) => node.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const btn = (mode: string) => qa('.forge-scale-play').find((b) => b.getAttribute('data-mode') === mode)!;
  return { el, qa, click, btn, plays };
}

test('1135 list form: the visible labels are "▶ Arpeggio" and "▶ Together" (arpeggio first), the accessible names are "Play arpeggio" and "Play together", no title', () => {
  const m = mount(SRC('tonic, scale, instrument, degree, play'));
  const buttons = m.qa('.forge-triad-pickers .forge-scale-play');
  assert.deepEqual(buttons.map((b) => accessibleName(b)), ['Play arpeggio', 'Play together'], 'the accessible name is the long words');
  assert.deepEqual(buttons.map((b) => visibleText(b)), ['▶ Arpeggio', '▶ Together'], 'the hidden name is not on the screen');
  assert.ok(buttons.every((b) => b.getAttribute('aria-label') === null && !!b.getAttribute('aria-labelledby')), 'named by aria-labelledby, never by aria-label (Obsidian would draw a tooltip from it)');
  assert.deepEqual(buttons.map((b) => b.getAttribute('data-mode')), ['arpeggio', 'together']);
  assert.ok(buttons.every((b) => b.getAttribute('title') === null && b.getAttribute('aria-pressed') === 'false'), 'no title (no tooltips in Forge), not pressed');
  assert.equal(m.qa('.forge-scale-play').length, 2, 'two buttons, not three');
});
test('1135 list form: while it plays the button says "Stop" (the chip form\'s word), its name says "Stop arpeggio" / "Stop together", and the label and the name come back at the end, on a second press and on a new pick', () => {
  const m = mount(SRC('tonic, scale, degree, play'));
  const t = m.btn('together'), a = m.btn('arpeggio');
  m.click(t);
  assert.equal(visibleText(t), 'Stop'); assert.equal(accessibleName(t), 'Stop together'); assert.equal(t.getAttribute('aria-pressed'), 'true');
  assert.equal(visibleText(a), '▶ Arpeggio', 'the other button is untouched'); assert.equal(accessibleName(a), 'Play arpeggio');
  m.click(t);
  assert.equal(visibleText(t), '▶ Together'); assert.equal(accessibleName(t), 'Play together'); assert.equal(t.getAttribute('aria-pressed'), 'false');
  m.click(a); m.plays.at(-1)!.hooks.onEnd();
  assert.equal(visibleText(a), '▶ Arpeggio', 'the end of the plan puts the label back'); assert.equal(accessibleName(a), 'Play arpeggio');
  m.click(a); m.click(t);
  assert.equal(visibleText(a), '▶ Arpeggio', 'pressing the other button replaces the first sound'); assert.equal(visibleText(t), 'Stop');
  const deg = m.qa('select.forge-triad-degree')[0]; deg.value = '4'; deg.dispatchEvent(new (m.el.ownerDocument.defaultView as any).Event('change'));
  assert.equal(visibleText(t), '▶ Together', 'a new pick stops the sound and restores the label'); assert.equal(accessibleName(t), 'Play together');
  assert.ok(m.qa('.forge-triad-pickers .forge-scale-play').every((b) => b.getAttribute('aria-label') === null), 'no aria-label at any moment');
  assert.equal(m.qa('.forge-triad-pickers .forge-sr-only').filter((x) => /^(Play|Stop) (arpeggio|together)$/.test(x.textContent)).length, 2, 'one hidden name per button, none left behind by the label changes');
});
test('1135 P3: the chip form (`controls: yes`) draws "Play together", "Play arpeggio", "Play scale" exactly as before, with no aria-label and no title, and says "Stop" while playing; a list without `play` has no button', () => {
  const m = mount(SRC('yes'));
  const chips = m.qa('.forge-scale-controls .forge-scale-play');
  assert.deepEqual(chips.map((b) => b.textContent), ['Play together', 'Play arpeggio', 'Play scale']);
  assert.ok(chips.every((b) => b.getAttribute('aria-label') === null && b.getAttribute('title') === null), 'the chip form is byte for byte what it was: no new attribute');
  m.click(chips[0]); assert.equal(chips[0].textContent, 'Stop'); assert.equal(chips[0].getAttribute('aria-label'), null);
  m.click(chips[0]); assert.equal(chips[0].textContent, 'Play together');
  assert.equal(mount(SRC('tonic, scale, instrument, degree')).qa('button').length, 0);
});
