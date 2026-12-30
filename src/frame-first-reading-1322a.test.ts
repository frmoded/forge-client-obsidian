// 2026-12-29-1322a - a widget narrower than its column was drawn as wide as the column in about 1 load of 7: the page's box came BEFORE the first delivery of the column's ResizeObserver, and that first reading counted as "the column grew" and threw the pin away.
// The production follower (frame-measure-host.ts) with the layout model of 1150. How often it happens in a real page: scripts/dev/measure-narrow-widgets-1322a.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { followFrameContent } from './frame-measure-host.ts';

function rig(columnW: number) {
  const win: any = new Window({ url: 'http://localhost/', width: 900, height: 900 }), doc = win.document as Document; let deliver: (() => void) | null = null; win.ResizeObserver = class { constructor(cb: () => void) { deliver = cb; } observe() {} disconnect() {} };
  const col = doc.createElement('div'), fig = doc.createElement('div'), frame = doc.createElement('iframe'); fig.appendChild(frame); col.appendChild(fig); doc.body.appendChild(col); const state = { column: columnW };
  Object.defineProperty(col, 'clientWidth', { get: () => state.column }); Object.defineProperty(frame, 'clientWidth', { get: () => (fig.style.width ? parseInt(fig.style.width, 10) : state.column) });
  followFrameContent(frame as HTMLIFrameElement, fig, col);
  return { state, width: () => fig.style.width, box: (r: number, vw: number) => win.dispatchEvent(Object.assign(new win.MessageEvent('message', { data: { forgeFrameBox: 1, l: 0, r, b: 200, vw } }), { source: (frame as any).contentWindow })), reading: async () => { deliver!(); await new Promise((r) => setTimeout(r, 40)); } };
}

for (const w of [360, 484, 700]) test(`1322a: in a column of ${w} px a 300 px widget keeps its width, whether its box comes before or after the first reading of the column`, async () => {
  const first = rig(w); first.box(300, w); assert.equal(first.width(), '300px'); await first.reading(); assert.equal(first.width(), '300px', 'the box was quicker: the first reading takes nothing away'); await first.reading(); assert.equal(first.width(), '300px');
  const later = rig(w); await later.reading(); later.box(300, w); assert.equal(later.width(), '300px');
});
test('1322a: a column that did grow since the pin still drops it (1150), before the first reading and after it', async () => {
  const a = rig(360); a.box(300, 360); a.state.column = 700; await a.reading(); assert.equal(a.width(), ''); a.box(300, 700); assert.equal(a.width(), '300px'); await a.reading(); assert.equal(a.width(), '300px');
  const b = rig(360); await b.reading(); b.box(300, 360); a.state.column = 700; b.state.column = 700; await b.reading(); assert.equal(b.width(), '');
});
test('1322a: a column that got narrower keeps a pin that still fits', async () => { const r = rig(700); r.box(300, 700); r.state.column = 360; await r.reading(); assert.equal(r.width(), '300px'); });
