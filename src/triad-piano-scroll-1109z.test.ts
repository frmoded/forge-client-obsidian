// 2026-12-05-1109z (R2: "the piano does not show the triad"): in real Chrome the piano DOES mark the triad (accent keys, the root in orange) in every stacking-thirds block, but its scroll position is set once at mount (and once on the next frame). A block that is mounted
// while hidden or detached (a live-preview widget in a background pane) has no width then, the browser ignores the scroll, and the keyboard stays at A0 - at 328 px the triad (C4..A4) is off-screen, so the piano "shows nothing". The keyboard must be scrolled to the scale (the
// triad's octave) when it first gets a width, and again when its width changes, unless the person has moved it themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

import { initialScrollLeft, buildKeyboard, keyboardWidth, centerXOf } from './input-widget-piano.ts';
import { DEFAULT_SCALE_OPTIONS, scaleNotes, type ScaleExplorerOptions } from './scale-explorer-core.ts';
import { mountScaleExplorer, type ScaleExplorerDeps } from './scale-explorer-dom.ts';

function world(extra: Partial<ScaleExplorerOptions> = {}) {
  const win: any = new Window({ url: 'http://localhost/' });
  const observers: { cb: () => void; target: Element | null; disconnected: boolean }[] = [];
  win.ResizeObserver = class { rec = { cb: () => {}, target: null as Element | null, disconnected: false }; constructor(cb: () => void) { this.rec.cb = cb; observers.push(this.rec); } observe(t: Element) { this.rec.target = t; } unobserve() {} disconnect() { this.rec.disconnected = true; } };
  const doc = win.document as Document;
  const el = doc.createElement('div'); doc.body.appendChild(el);
  const deps: ScaleExplorerDeps = { sound: { play: () => {}, stop: () => {} } };
  const options: ScaleExplorerOptions = { ...DEFAULT_SCALE_OPTIONS, show: { ...DEFAULT_SCALE_OPTIONS.show }, mode: 'triad', controls: 'no', ...extra } as ScaleExplorerOptions;
  const handle = mountScaleExplorer(el, options, deps);
  const scroller = el.querySelector('.forge-piano-scroller') as HTMLElement;
  const width = (w: number) => Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: w });
  const fire = () => { for (const o of observers) if (!o.disconnected) o.cb(); };
  return { win, el, handle, scroller, width, fire, observers, options };
}
const scaleMid = (o: ScaleExplorerOptions) => { const keys = buildKeyboard(); const sc = scaleNotes(o.tonic, o.scale, o.octave); return { mid: (centerXOf(keys, sc[0].midi) + centerXOf(keys, sc[7].midi)) / 2, total: keyboardWidth(keys) }; };

test('1109z the piano is watched: the scroller is observed for its width', () => {
  const w = world();
  assert.ok(w.scroller, 'the piano is drawn');
  assert.equal(w.observers.length, 1, 'one observer');
  assert.equal(w.observers[0].target, w.scroller, 'on the keyboard scroller');
});

test('1109z mounted with no width (hidden, detached), then shown at 286 px: the keyboard scrolls to the scale, so the triad is in view', () => {
  const w = world();
  w.scroller.scrollLeft = 0;                      // the browser ignored the scroll at mount: A0 is at the left edge
  w.width(286); w.fire();
  const { mid, total } = scaleMid(w.options);
  assert.equal(w.scroller.scrollLeft, initialScrollLeft(mid, 286, total));
  assert.ok(w.scroller.scrollLeft > 0, 'not parked at A0');
});

test('1109z the width changes again (the pane is resized): the keyboard follows, still centred on the scale', () => {
  const w = world();
  w.width(286); w.fire();
  w.width(600); w.fire();
  const { mid, total } = scaleMid(w.options);
  assert.equal(w.scroller.scrollLeft, initialScrollLeft(mid, 600, total));
});

test('1109z a person who has scrolled the keyboard is not moved back: a later width change leaves their scroll alone', () => {
  const w = world();
  w.width(286); w.fire();
  w.scroller.dispatchEvent(new w.win.Event('pointerdown', { bubbles: true }));
  w.scroller.scrollLeft = 111;
  w.width(320); w.fire();
  assert.equal(w.scroller.scrollLeft, 111);
});

test('1109z a callback with the SAME width does nothing (no jitter on every layout pass)', () => {
  const w = world();
  w.width(286); w.fire();
  w.scroller.scrollLeft = 123;                    // set programmatically (not a gesture)
  w.fire();
  assert.equal(w.scroller.scrollLeft, 123);
});

test('1109z destroy disconnects the observer', () => {
  const w = world();
  w.handle.destroy();
  assert.equal(w.observers[0].disconnected, true);
});

test('1109z a window with no ResizeObserver still mounts (the old behaviour: one scroll at mount and one on the next frame)', () => {
  const win: any = new Window({ url: 'http://localhost/' });
  delete win.ResizeObserver;
  const el = (win.document as Document).createElement('div'); (win.document as Document).body.appendChild(el);
  const h = mountScaleExplorer(el, { ...DEFAULT_SCALE_OPTIONS, show: { ...DEFAULT_SCALE_OPTIONS.show }, mode: 'triad' } as ScaleExplorerOptions, { sound: { play: () => {}, stop: () => {} } });
  assert.ok(el.querySelector('.forge-piano-scroller'));
  h.destroy();
});
