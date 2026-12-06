// 2026-12-05-1113 item 2 (CCQA: "the last Prompts row hides under the composer"): the Prompts block is a scroll box (max-height 7.5em) and the newest prompt is its LAST row; after a push, a pop or a redo that row was below the fold and
// only a manual scroll showed it. The block scrolls to its end whenever its rows change (a redraw with the same rows leaves the person's own scroll alone), and its title stays on top.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { drawPrompts, PROMPTS_CLASS } from './group-prompts-dom.ts';
import type { Group } from './group-core.ts';

const win: any = new Window({ url: 'http://localhost/' });
const g = (p: string, n = 1): Group => ({ p, n, at: 0, rep: [], who: 'typed', ts: 0, len: n, h: 'h' });
function panel() {
  const doc = win.document as Document;
  const el = doc.createElement('div'); doc.body.appendChild(el);
  const card = doc.createElement('div'); el.appendChild(card);
  const block = () => el.querySelector(`.${PROMPTS_CLASS}`) as HTMLElement;
  return { el, card, block };
}
// happy-dom lays nothing out: give every element a scroll height and a box height, as a browser would for a 4-row block in a 7.5em box
Object.defineProperty(win.HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return 400; } });
Object.defineProperty(win.HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100; } });

test('1113 the Prompts block is scrolled to its last row after rows are drawn (a push)', () => {
  const p = panel();
  drawPrompts(p.el, p.card, [g('a'), g('b'), g('c')], () => {});
  assert.equal(p.block().scrollTop, 400, 'at its end');
});

test('1113 a pop and a redo (the rows change) scroll to the end again', () => {
  const p = panel();
  drawPrompts(p.el, p.card, [g('a'), g('b'), g('c'), g('d')], () => {});
  p.block().scrollTop = 0;                                          // the person scrolled up
  drawPrompts(p.el, p.card, [g('a'), g('b'), g('c')], () => {});    // a pop: the rows changed
  assert.equal(p.block().scrollTop, 400);
  p.block().scrollTop = 0;
  drawPrompts(p.el, p.card, [g('a'), g('b'), g('c'), g('d')], () => {});   // a redo
  assert.equal(p.block().scrollTop, 400);
});

test('1113 a redraw with the SAME rows leaves the person\'s own scroll alone (the dialog redraws often)', () => {
  const p = panel();
  drawPrompts(p.el, p.card, [g('a'), g('b'), g('c')], () => {});
  p.block().scrollTop = 25;
  drawPrompts(p.el, p.card, [g('a'), g('b'), g('c')], () => {});
  assert.equal(p.block().scrollTop, 25);
});

test('1113 the stylesheet keeps the title on top of the scrolling rows (sticky) and the block keeps its cap', async () => {
  const css = (await import('node:fs')).readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.forge-prompts-title\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0/);
  assert.match(css, /\.forge-prompts\s*\{[^}]*max-height:\s*7\.5em/);
});
