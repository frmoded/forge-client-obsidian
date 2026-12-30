// 2026-12-30-1327 (driver, R1: "enable moving the selected chord in the wheel widget"): the Time board (circle_to_score.html). A selected bar moves by the buttons `Move earlier` and `Move later`, any bar by dragging it along the strip, and by Alt and an arrow as before; the strip, the score, the lane's text and Play
// follow, the bar stays selected, Undo takes one move back. What Chrome paints and a real mouse does is scripts/dev/measure-move-chord-1327.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), HTML = fs.readFileSync(path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html'), 'utf8');
const pure = ((): any => { const m: any = { exports: {} }; new Function('module', 'document', /<script>([\s\S]*?)<\/script>/.exec(HTML)![1]!)(m, undefined); return m.exports; })();
const KEYS = ['0', '1', '2', '3', '4', '5', '6', '6g', '7', '8', '9', '10', '11'], major = (...s: number[]): any[] => s.map((sector) => ({ seat: { ring: 'major', sector }, beats: 1 })), CFGC = major(0, 11, 1, 0), sectors = (list: any[]): number[] => list.map((b) => b.seat.sector);
/** The page with `bars` on it; a cell is 40 wide and 60 high, `per` to a row, a row 200 under the one before (happy-dom has no layout). */
function board(bars: any[], html = HTML, per = 8): any {
  const win: any = new Window({ url: 'http://localhost/' }), stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 1; win.__unschedule = () => {};
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; win.document.write(html.replace(m[0], '')); win.eval(m[1]!.replace('  mount($("app"), { ask: true });', '  window.__api = mount($("app"), { ask: true });'));
  const d = win.document, strip = d.getElementById('cs-strip'), rect = (left: number, top: number, width: number, height: number): any => ({ left, top, width, height, right: left + width, bottom: top + height });
  win.Element.prototype.getBoundingClientRect = function (): any { const all = [...strip.querySelectorAll('.cell')], i = all.indexOf(this); return i >= 0 ? rect((i % per) * 40, 500 + Math.floor(i / per) * 200, 38, 60) : this === strip ? rect(0, 500, 320, 400) : rect(0, 0, 0, 0); };
  win.__api.setBars(bars);
  return { win, d, api: win.__api, stub, strip, $: (id: string) => d.getElementById(id), bar: (i: number) => d.querySelectorAll('button.bar')[i], names: () => [...d.querySelectorAll('.symbol')].map((e: any) => e.textContent), sel: () => [...d.querySelectorAll('button.bar')].findIndex((b: any) => b.getAttribute('aria-pressed') === 'true'),
    fire: (el: any, type: string, x: number, y: number) => el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y })), key: (el: any, key: string, more = {}) => el.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more })) };
}
const drag = (b: any, from: number, x: number, y = 530, end = 'pointerup'): void => { const at = from * 40 + 19, top = 530; b.fire(b.bar(from), 'pointerdown', at, top); b.fire(b.strip, 'pointermove', (at + x) / 2, (top + y) / 2); b.fire(b.strip, 'pointermove', x, y); if (end) b.fire(b.strip, end, x, y); };
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 5));
const lane = (b: any): string[] => { b.$('cs-lane').click(); return [...b.$('cs-note').value.matchAll(/"chord": "([^"]+)"/g)].map((m: any) => m[1]); };

test('1327.1 the pure moves: a bar taken out and put back anywhere, and the place under the pointer', () => {
  const five = major(0, 1, 2, 3, 4), before = JSON.stringify(five);
  for (let i = 0; i < 5; i++) for (let to = 0; to < 5; to++) { const want = [0, 1, 2, 3, 4].filter((n) => n !== i); want.splice(to, 0, i); const got = pure.csMoveTo(five, i, to); assert.deepEqual(sectors(got.bars), want, `${i} to ${to}`); assert.equal(got.index, to); if (Math.abs(i - to) === 1) assert.deepEqual(got.bars, pure.csMove(five, i, to - i).bars); }
  for (const [i, to] of [[-1, 0], [5, 0], [0, 5], [0, -1]]) { const got = pure.csMoveTo(five, i, to); assert.deepEqual(sectors(got.bars), [0, 1, 2, 3, 4]); assert.equal(got.index, i); } assert.equal(JSON.stringify(five), before, 'never in place');
  const boxes = Array.from({ length: 11 }, (_, i) => ({ left: (i % 8) * 40, right: (i % 8) * 40 + 38, top: Math.floor(i / 8) * 200, bottom: Math.floor(i / 8) * 200 + 60 })), at = (i: number, x: number, y: number): number[] => { const d = pure.csDropAt(boxes, i, x, y); return [d.to, d.x, d.side, d.top]; };
  assert.deepEqual(at(2, 98, 30), [2, 80, -1, 0]); assert.deepEqual(at(2, 99, 30), [2, 120, -1, 0]); assert.deepEqual(at(2, 101, 30), [2, 120, -1, 0]); assert.deepEqual(at(2, 50, 30), [1, 40, -1, 0]); assert.deepEqual(at(2, -50, -90), [0, 0, -1, 0]);
  assert.deepEqual(at(2, 999, 30), [7, 318, 1, 0]); assert.deepEqual(at(2, 10, 190), [7, 0, -1, 200]); assert.deepEqual(at(2, 999, 999), [10, 118, 1, 200]); assert.deepEqual(at(9, 298, 100), [7, 280, -1, 0]); assert.deepEqual(at(9, 999, 100), [8, 318, 1, 0]);
});

test('1327.2 the two buttons: grey without a selected bar and at the ends; a move keeps the bar selected, and the names, the score, the lane and the sound follow; Undo is one step', () => {
  const b = board(CFGC), early = b.$('cs-earlier'), late = b.$('cs-later'), dis = (): boolean[] => [early.disabled, late.disabled]; assert.deepEqual([early.textContent, late.textContent], ['Move earlier', 'Move later']); assert.equal(b.$('cs-del').nextElementSibling, early); assert.equal(early.nextElementSibling, late);
  assert.deepEqual(dis(), [true, true]); b.bar(0).click(); assert.deepEqual(dis(), [true, false]); b.bar(3).click(); assert.deepEqual(dis(), [false, true]); b.bar(2).click(); assert.deepEqual(dis(), [false, false]);
  const said = b.$('cs-score-name').textContent; early.click(); assert.deepEqual(b.names(), ['C', 'G', 'F', 'C']); assert.equal(b.sel(), 1); assert.deepEqual(lane(b), ['C', 'G', 'F', 'C']); assert.match(b.$('readout').textContent, /C – G – F – C/); assert.notEqual(b.$('cs-score-name').textContent, said); assert.match(b.$('cs-sr').textContent, /./);
  assert.deepEqual([...b.d.querySelectorAll('.mark')].map((m: any) => m.getAttribute('class')), ['mark', 'mark sel', 'mark', 'mark']);
  early.click(); assert.deepEqual(b.names(), ['G', 'C', 'F', 'C']); assert.deepEqual(dis(), [true, false]); assert.equal(b.d.activeElement, b.bar(0), 'the button went grey: the keys go on from the bar'); b.$('cs-undo').click(); assert.deepEqual(b.names(), ['C', 'G', 'F', 'C']); assert.equal(b.sel(), 1); b.$('cs-undo').click(); assert.deepEqual(b.names(), ['C', 'F', 'G', 'C']); assert.equal(b.sel(), 2);
  late.click(); assert.deepEqual(b.names(), ['C', 'F', 'C', 'G']); b.$('cs-del').click(); assert.deepEqual(dis(), [true, true]); assert.deepEqual(b.names(), ['C', 'F', 'C']);
});

test('1327.3 dragging: the line shows the place, the bar lands there and is selected, in another row too; Esc and a scroll take it back; a short press still selects', async () => {
  const b = board(CFGC); drag(b, 2, 45, 530, ''); const line = b.strip.querySelector('.drop'); assert.ok(line); assert.equal(line.style.left, '35.5px'); assert.equal(line.style.height, '60px'); assert.ok(b.bar(2).parentNode.classList.contains('held')); assert.match(b.bar(2).parentNode.style.transform, /translate\(-54px, ?0px\)/); assert.deepEqual(b.names(), ['C', 'F', 'G', 'C'], 'nothing moves before it is let go');
  b.fire(b.strip, 'pointerup', 45, 530); assert.deepEqual(b.names(), ['C', 'G', 'F', 'C']); assert.equal(b.sel(), 1); assert.equal(b.strip.querySelector('.drop'), null); assert.deepEqual(lane(b), ['C', 'G', 'F', 'C']); await settle(); b.$('cs-undo').click(); assert.deepEqual(b.names(), ['C', 'F', 'G', 'C']); assert.equal(b.sel(), -1);
  const undo = b.$('cs-undo').disabled; drag(b, 2, 45, 530, ''); b.key(b.d, 'Escape'); assert.equal(b.strip.querySelector('.drop'), null); assert.equal(b.strip.querySelector('.held'), null); b.fire(b.strip, 'pointerup', 45, 530); b.bar(2).click(); assert.equal(b.sel(), -1, 'the click that ends it selects nothing'); await settle(); b.bar(2).click(); assert.equal(b.sel(), 2); assert.deepEqual(b.names(), ['C', 'F', 'G', 'C']); assert.equal(b.$('cs-undo').disabled, undo);
  drag(b, 2, 45, 530, 'pointercancel'); assert.deepEqual(b.names(), ['C', 'F', 'G', 'C']); await settle();
  b.fire(b.bar(1), 'pointerdown', 59, 530); b.fire(b.strip, 'pointermove', 62, 531); b.fire(b.strip, 'pointerup', 62, 531); b.bar(1).click(); assert.equal(b.sel(), 1); assert.deepEqual(b.names(), ['C', 'F', 'G', 'C']);
  drag(b, 1, 59); assert.deepEqual(b.names(), ['C', 'F', 'G', 'C'], 'back on its own place: no step');
  const long = board(major(0, 1, 2, 3, 4, 5, 6, 7).map((b) => ({ ...b, beats: 2 })), HTML, 4); drag(long, 1, 85, 730); assert.deepEqual(sectors(long.api.bars()), [0, 2, 3, 4, 5, 1, 6, 7]); assert.equal(long.sel(), 5);
  const one = board(major(0)); drag(one, 0, 300); assert.deepEqual(one.names(), ['C']); assert.equal(one.strip.querySelector('.drop'), null);
});

test('1327.4 every key: the three ways give the same board and the same lane', async () => {
  for (const key of KEYS) {
    const seen = await Promise.all((['button', 'drag', 'keys'] as const).map(async (way) => { const b = board(CFGC), s = b.$('cs-key'); s.value = key; s.dispatchEvent(new b.win.Event('change', { bubbles: true })); const was = b.names(); b.bar(2).click(); if (way === 'button') b.$('cs-earlier').click(); else if (way === 'keys') b.key(b.bar(2), 'ArrowLeft', { altKey: true }); else drag(b, 2, 45); await settle(); assert.equal(b.sel(), 1); assert.deepEqual(b.names(), [was[0], was[2], was[1], was[3]]); assert.deepEqual(lane(b), b.names().map((n: string) => n.replaceAll('♯', '#').replaceAll('♭', 'b'))); return JSON.stringify([b.api.bars(), b.names(), b.$('readout').textContent]); }));
    assert.equal(new Set(seen).size, 1, key);
  }
});

test('1327.5 while the answer of an ask is shown nothing moves; the hint says how to move a bar and to change its seat; the page before comes back', () => {
  const b = board(CFGC); b.$('cs-ask').click(); b.$('cs-show').click(); const was = b.names(); assert.equal(was.length, 6); drag(b, 2, 5); assert.deepEqual(b.names(), was); assert.ok(b.$('cs-earlier').disabled && b.$('cs-later').disabled);
  const hint = b.d.querySelector('.hint').textContent; for (const w of ['Select a bar to move it', 'or touch another seat to put the chord there', 'drag a bar (Esc cancels)', 'Alt and an arrow key moves the bar']) assert.ok(hint.includes(w), w); assert.equal(b.d.querySelectorAll('[title]').length, 0, 'no tooltip');
  const old = undoThrough(HTML, '1327'); assert.ok(!/1327|csMoveTo|cs-earlier/.test(old)); const w = board(CFGC, old); assert.equal(w.$('cs-earlier'), null); w.bar(2).click(); w.key(w.bar(2), 'ArrowLeft', { altKey: true }); assert.deepEqual(w.names(), ['C', 'G', 'F', 'C']);
});
