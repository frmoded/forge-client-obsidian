// 2026-12-10-1134 (the driver: "in building a triad, please squeeze in a (working) play button in the top row of both widgets (arpeggio and together)"): the LIST form of `controls:` of mode: triad takes ONE more
// 2026-12-10-1135 (deliberate): the list form's visible labels are now "▶ Arpeggio" and "▶ Together" (the accessible names stay Play arpeggio / Play together: src/triad-play-labels-1135.test.ts); every pin below that read "Play arpeggio" / "Play together" as TEXT moved with them, the chip form's labels are untouched.
// token, `play`: `controls: tonic, scale, instrument, degree, play` draws two buttons, "Play arpeggio" and "Play together", in the SAME row as the dropdowns, where the token is written (after them when it is last).
// 1109z (2026-12-05) had made the list form silent on purpose ("no Play buttons, no chips": the stacking-thirds widget wanted dropdowns only; not a refusal by the driver); a block that does NOT write `play` draws exactly what it drew (P3).
// The buttons are the chip form's own (class forge-scale-play, the same onPlayPressed / playEvents / deps.sound path): a second press stops, a new pick stops, nothing sounds on mount or on a pick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

import { CONTROL_PICKERS, parseScaleExplorerSource } from './scale-explorer-core.ts';
import { mountScaleBlock } from './scale-explorer-dom.ts';

const SRC = (controls: string, show = 'piano') => `mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: ${show}\ncontrols: ${controls}`;
/** the visible children of the dropdown row: a field per dropdown, a button per Play button (the hidden screen-reader labels are skipped). */
const kinds = (row: any) => [...row.children].filter((c: any) => c.tagName === 'BUTTON' || String(c.className).includes('forge-scale-field')).map((c: any) => (c.tagName === 'BUTTON' ? `button:${c.textContent}` : 'field'));
const pickersOf = (src: string) => { const r = parseScaleExplorerSource(src); assert.ok(r.ok, r.ok ? '' : r.message); return (r as { ok: true; options: { pickers?: readonly string[]; controls: boolean } }).options; };
const messageOf = (src: string) => { const r = parseScaleExplorerSource(src); assert.equal(r.ok, false, 'refused'); return (r as { ok: false; message: string }).message; };

test('1134 parser: `play` is a token of the list form, allowed in any position, and `controls` stays false (no chips, as the list form always was)', () => {
  assert.ok((CONTROL_PICKERS as readonly string[]).includes('play'));
  assert.deepEqual(pickersOf(SRC('tonic, scale, instrument, degree, play', 'piano, guitar')).pickers, ['tonic', 'scale', 'instrument', 'degree', 'play']);
  assert.deepEqual(pickersOf(SRC('play, tonic, scale')).pickers, ['play', 'tonic', 'scale']);
  assert.deepEqual(pickersOf(SRC('tonic, play, degree')).pickers, ['tonic', 'play', 'degree']);
  assert.equal(pickersOf(SRC('tonic, scale, play')).controls, false);
});
test('1134 parser: `play` written twice is refused; an unknown token is still refused in the same style; a list without `play` parses exactly as before (P3)', () => {
  const twice = messageOf(SRC('tonic, play, scale, play')); assert.match(twice, /play/); assert.match(twice, /once/i);
  const unknown = messageOf(SRC('tonic, volume')); assert.match(unknown, /^controls must be yes, no, or a list of /); assert.match(unknown, /volume/);
  assert.deepEqual(pickersOf(SRC('tonic, scale, instrument, degree', 'piano, guitar')).pickers, ['tonic', 'scale', 'instrument', 'degree']);
  assert.deepEqual(pickersOf(SRC('tonic, scale')).pickers, ['tonic', 'scale']);
});
test('1134 parser: `controls: yes` and `controls: no` are what they were (the chip form and the fixed picture), `play` is not a word of theirs', () => {
  assert.equal(pickersOf(SRC('yes')).pickers, undefined); assert.equal(pickersOf(SRC('yes')).controls, true);
  assert.equal(pickersOf(SRC('no')).pickers, undefined); assert.equal(pickersOf(SRC('no')).controls, false);
});

function mount(source: string) {
  const win: any = new Window({ url: 'http://localhost/' });
  const el = win.document.createElement('div'); win.document.body.appendChild(el);
  const plays: { midis: number[]; starts: number[]; hooks: any }[] = [];
  let stops = 0;
  const sound = { play: (events: any[], hooks: any) => { plays.push({ midis: events.map((e) => e.midi), starts: events.map((e) => e.startMs), hooks }); }, stop: () => { stops++; } };
  const handle = mountScaleBlock(el, source, { sound, renderStaff: async (host: any) => { host.setAttribute('data-staff', 'drawn'); } });
  const q = (sel: string) => el.querySelector(sel) as any;
  const qa = (sel: string) => [...el.querySelectorAll(sel)] as any[];
  const click = (node: any) => node.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const pick = (selector: string, value: string) => { const s = q(selector); s.value = value; s.dispatchEvent(new win.Event('change')); };
  const buttons = () => qa('.forge-triad-toprow .forge-scale-play');
  const button = (label: string) => buttons().find((b) => (b.getAttribute('data-mode') === 'arpeggio' ? 'arpeggio' : 'together') === label)!;
  return { win, el, handle, plays, q, qa, click, pick, buttons, button, stops: () => stops };
}

test('1134 dom: with `play` the top row holds the dropdowns and then two buttons, "▶ Arpeggio" and "▶ Together", in that order; without `play` there is no button at all', () => {
  const m = mount(SRC('tonic, scale, degree, play'));
  const row = m.q('.forge-triad-toprow .forge-triad-pickers');
  assert.ok(row, 'the dropdown row');
  assert.deepEqual(kinds(row), ['field', 'field', 'field', 'button:▶ Arpeggio', 'button:▶ Together']);
  assert.deepEqual(m.buttons().map((b) => b.getAttribute('data-mode')), ['arpeggio', 'together']);
  assert.ok(m.buttons().every((b) => b.getAttribute('type') === 'button' && b.getAttribute('aria-pressed') === 'false' && b.getAttribute('title') === null), 'plain buttons, not pressed, no title (no tooltips in Forge)');
  assert.equal(m.qa('.forge-scale-play').length, 2, 'and no third button anywhere (not the scale)');
  const none = mount(SRC('tonic, scale, degree')); assert.equal(none.qa('button').length, 0, 'P3: a list-form block without `play` draws no button'); assert.equal(none.qa('.forge-scale-play').length, 0);
});
test('1134 dom: the order written is the order drawn (`play` first, or between the dropdowns)', () => {
  const first = mount(SRC('play, tonic, scale'));
  assert.deepEqual(kinds(first.q('.forge-triad-pickers')), ['button:▶ Arpeggio', 'button:▶ Together', 'field', 'field']);
  const mid = mount(SRC('tonic, play, degree'));
  assert.deepEqual(kinds(mid.q('.forge-triad-pickers')), ['field', 'button:▶ Arpeggio', 'button:▶ Together', 'field']);
});
test('1134 dom: nothing sounds on mount or on a pick; "Play together" asks for the triad\'s three notes at start 0, "Play arpeggio" for the same three one after the other upward', () => {
  const m = mount(SRC('tonic, scale, degree, play'));
  m.pick('.forge-scale-tonic', 'D'); m.pick('.forge-triad-degree', '3'); m.pick('.forge-triad-degree', '1'); m.pick('.forge-scale-tonic', 'C');
  assert.equal(m.plays.length, 0, 'no sound from mounting, picking or changing the key');
  m.click(m.button('together'));
  assert.deepEqual(m.plays[0].midis, [60, 64, 67]); assert.deepEqual(m.plays[0].starts, [0, 0, 0]);
  m.click(m.button('arpeggio'));
  assert.deepEqual(m.plays[1].midis, [60, 64, 67]);
  assert.ok(m.plays[1].starts[0] < m.plays[1].starts[1] && m.plays[1].starts[1] < m.plays[1].starts[2], 'one after the other: ' + m.plays[1].starts.join(','));
});
test('1134 dom: the degree dropdown changes what is played (degree 2 of C major is D, F, A), and so do the note and the scale', () => {
  const m = mount(SRC('tonic, scale, degree, play'));
  m.pick('.forge-triad-degree', '2'); m.click(m.button('together'));
  assert.deepEqual(m.plays[0].midis, [62, 65, 69], 'D F A');
  m.click(m.button('together'));                       // stops (second press of the same button)
  m.pick('.forge-scale-tonic', 'G'); m.pick('.forge-triad-degree', '1'); m.click(m.button('together'));
  assert.deepEqual(m.plays.at(-1)!.midis, [67, 71, 74], 'G B D');
});
test('1134 dom: the button turns into "Stop" while it sounds and a second press stops it (no new play); the end of the plan puts the label back; a new pick stops the sound', () => {
  const m = mount(SRC('tonic, scale, degree, play'));
  const together = m.button('together');
  m.click(together); assert.equal(together.textContent, 'Stop'); assert.equal(together.getAttribute('aria-pressed'), 'true');
  m.click(together); assert.equal(m.plays.length, 1, 'the second press stops, it does not play again'); assert.equal(together.textContent, '▶ Together'); assert.equal(together.getAttribute('aria-pressed'), 'false');
  m.click(together); const stopsBefore = m.stops(); m.pick('.forge-triad-degree', '4');
  assert.ok(m.stops() > stopsBefore, 'a new pick silences the sound'); assert.equal(together.textContent, '▶ Together');
  m.click(m.button('arpeggio')); m.plays.at(-1)!.hooks.onEnd(); assert.equal(m.button('arpeggio').textContent, '▶ Arpeggio', 'the end of the plan puts the label back');
  m.click(m.button('arpeggio')); m.click(m.button('together')); assert.equal(m.button('arpeggio').textContent, '▶ Arpeggio', 'pressing the other button replaces the first sound'); assert.equal(m.button('together').textContent, 'Stop');
});
test('1134 dom: the list form keeps its own buttons apart from the chip form: `controls: yes` still draws the three chip-form buttons (together, arpeggio, scale) and no `play` token is read there', () => {
  const m = mount(SRC('yes')); assert.deepEqual(m.qa('.forge-scale-controls .forge-scale-play').map((b) => b.getAttribute('data-mode')), ['together', 'arpeggio', 'scale']);
});
