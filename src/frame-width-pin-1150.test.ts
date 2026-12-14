// 2026-12-14-1150 A (1147's item 2, a real plugin defect): a box measured while the column was narrow pinned the wrapper narrow after the column widened, so the page never saw a wider viewport and never measured again (3 of 5 `measure-figures-1132.mjs --heights-only` runs: once a frame 16 px wide).
// Two roads into the same trap, both tested here through the production follower (frame-measure-host.ts) with a tiny layout model (the frame is as wide as the wrapper's width, else the column):
//  (1) the column WIDENS while the wrapper is pinned at (about) its old width: the follower re-applied the OLD box and pinned the same narrow width again;
//  (2) a box measured at a frame width the frame no longer has (a message that arrives after the column widened) pinned the wrapper at that old width; the narrow frame then reported the same box again and confirmed it.
// Written first (failing against 8a2739a2), then the fix. The pure parts (pinIsStale, boxIsCurrent) have their own truth table below.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { followFrameContent } from './frame-measure-host.ts';
import { boxIsCurrent, pinIsStale } from './frame-measure-core.ts';

function rig(columnW: number) {
  const win: any = new Window({ url: 'http://localhost/', width: 900, height: 900 }); const doc = win.document as Document;
  let observe: (() => void) | null = null;
  win.ResizeObserver = class { constructor(cb: () => void) { observe = cb; } observe() {} disconnect() {} };
  const col = doc.createElement('div'), fig = doc.createElement('div'), frame = doc.createElement('iframe');
  fig.appendChild(frame); col.appendChild(fig); doc.body.appendChild(col);
  const state = { column: columnW };
  Object.defineProperty(col, 'clientWidth', { get: () => state.column });
  // the layout model: the frame is as wide as the wrapper's pinned width, else as the column
  Object.defineProperty(frame, 'clientWidth', { get: () => (fig.style.width ? parseInt(fig.style.width, 10) : state.column) });
  const stop = followFrameContent(frame as HTMLIFrameElement, fig as HTMLElement, col as HTMLElement);
  const send = (box: { l: number; r: number; b: number; vw: number }) => win.dispatchEvent(Object.assign(new win.MessageEvent('message', { data: { forgeFrameBox: 1, ...box } }), { source: (frame as any).contentWindow }));
  const widen = async (to: number) => { state.column = to; observe?.(); await new Promise((r) => setTimeout(r, 40)); };
  return { win, fig, frame, state, stop, send, widen, frameW: () => (frame as any).clientWidth as number, width: () => fig.style.width, height: () => (frame as HTMLElement).style.height };
}

test('1150 A.1 the column widens after a box that filled the narrow column: the wrapper is NOT left pinned at the old width, and the box the page sends at the new width is followed', async () => {
  const r = rig(360); r.send({ l: 6, r: 354, b: 300, vw: r.frameW() });
  assert.equal(r.width(), '', 'a content that fills the 360 column leaves the wrapper at the column width');
  await r.widen(700);
  assert.equal(r.width(), '', 'before the fix the OLD box was applied again in the wider column: 348 + 12 <= 700 pinned the wrapper at 360 and the page never saw a wider viewport');
  assert.equal(r.frameW(), 700, 'the frame is as wide as the column again, so the page measures at 700');
  r.send({ l: 6, r: 694, b: 280, vw: r.frameW() });
  assert.equal(r.width(), ''); assert.equal(r.height(), '284px', 'the box measured at 700 sets the height');
  r.stop();
});

test('1150 A.2 a box measured at a frame width the frame no longer has sets the height but never the width (the late message after a widening)', async () => {
  const r = rig(700);
  r.send({ l: 6, r: 354, b: 300, vw: 360 });
  assert.equal(r.width(), '', 'before the fix this box pinned the wrapper at 360 and the narrow frame then confirmed it for ever');
  assert.equal(r.height(), '304px');
  r.send({ l: 6, r: 694, b: 280, vw: 700 }); assert.equal(r.width(), ''); assert.equal(r.height(), '284px');
  r.stop();
});

test('1150 A.3 the column is still being laid out (a 40 px column) when the first box is measured: the page ends at the width of the column it finally gets, never at 20 px', async () => {
  const r = rig(40); r.send({ l: 0, r: 20, b: 50, vw: r.frameW() });
  assert.equal(r.width(), '20px', 'the premise: a content narrower than its column is pinned (that is the feature)');
  await r.widen(700);
  assert.equal(r.width(), '', 'the column grew far past the pin: the pin is dropped and the page measures again');
  r.send({ l: 6, r: 694, b: 280, vw: r.frameW() }); assert.equal(r.width(), '');
  r.stop();
});

test('1150 A.4 a content that really is narrow stays pinned and centred (the feature is unchanged): its own confirming box leaves the pin, a wider column re-measures and pins it again', async () => {
  const r = rig(700); r.send({ l: 0, r: 300, b: 200, vw: r.frameW() });
  assert.equal(r.width(), '300px'); assert.equal(r.frameW(), 300);
  r.send({ l: 0, r: 300, b: 200, vw: r.frameW() }); assert.equal(r.width(), '300px', 'the frame at 300 reports the same content: the pin stays (this box is current for a 300 frame)');
  await r.widen(720); assert.equal(r.width(), '', 'a wider column: unpinned for one measure');
  r.send({ l: 0, r: 300, b: 200, vw: r.frameW() }); assert.equal(r.width(), '300px', 'the page measured the same 300 content at 720: pinned again');
  await r.widen(500); assert.equal(r.width(), '300px', 'a narrower column that still holds the pin changes nothing');
  r.stop();
});

test('1150 A.5 the pure parts: a pin is stale when the column grew past it by more than the fill slack; a box is current when it was measured at the frame width the frame has now (an unmeasured frame, width 0, is not judged)', () => {
  assert.equal(pinIsStale(null, 700), false, 'no pin, nothing stale');
  assert.equal(pinIsStale(360, 360), false); assert.equal(pinIsStale(360, 368), false, 'within the slack');
  assert.equal(pinIsStale(360, 369), true); assert.equal(pinIsStale(20, 700), true); assert.equal(pinIsStale(300, 200), false, 'a column that shrank under the pin: the browser clamps the frame, the page reports again');
  const b = { l: 0, r: 300, b: 10, vw: 360 };
  assert.equal(boxIsCurrent(b, 360), true); assert.equal(boxIsCurrent(b, 361), true, '1 px of rounding'); assert.equal(boxIsCurrent(b, 700), false); assert.equal(boxIsCurrent(b, 0), true, 'a frame with no width yet (detached, not laid out) is not judged');
});
