// 2026-12-09-1132 - the PAGE's half of "the frame follows its content" (frame-measure-core.ts is the frame's half and the rules). One message listener per window; a frame is found by the window the message came from (`event.source`), never by what the
// message says, so only a gadget's own frame can size its own frame. The height goes on the frame, the width (when the content is narrower than the column) on the wrapper, which the stylesheet centres and which the caption is as wide as.
// No `obsidian` import: tested in happy-dom (src/frame-measure-host-1132.test.ts) and in real Chrome (scripts/dev/measure-figures-1132.mjs).
import { boxIsCurrent, frameSize, parseFrameMessage, pinIsStale, type FrameBox } from './frame-measure-core.ts';

interface Followed { iframe: HTMLIFrameElement; wrapper: HTMLElement; column: HTMLElement; box: FrameBox | null; pinned: number | null; pinnedIn: number; stop(): void }
type WeakRefLike<T extends object> = { deref(): T | undefined };
const WeakRefOf = (globalThis as { WeakRef?: new <T extends object>(t: T) => WeakRefLike<T> }).WeakRef;
const ref = <T extends object>(t: T): WeakRefLike<T> => (typeof WeakRefOf === 'function' ? new WeakRefOf(t) : { deref: () => t });

const listeners = new WeakMap<object, Set<WeakRefLike<Followed>>>();

function apply(f: Followed): void {
  if (!f.box) return;
  const column = f.column.clientWidth;
  const size = frameSize(f.box, column > 0 ? column : Number.MAX_SAFE_INTEGER);
  f.iframe.style.height = `${size.heightPx}px`;
  // 2026-12-14-1150 A: the WIDTH is decided only by a box measured at the width the frame has NOW; a box that arrives after the frame was resized (a late message after the column widened) sets the height only, because a narrow pin made from it
  // is confirmed by the narrow frame's own next box for ever (the page never sees a wider viewport and never measures again: 3 of 5 `--heights-only` runs, once a frame 16 px wide)
  if (!boxIsCurrent(f.box, f.iframe.clientWidth)) return;
  f.pinned = size.widthPx; f.pinnedIn = column;
  f.wrapper.style.width = size.widthPx === null ? '' : `${size.widthPx}px`;
}

/** Follow `iframe`'s content: its height, and the width of `wrapper`, are set from the box the gadget reports. `column` is the element whose width the content is compared with (the note's column). Returns a function that stops following. */
export function followFrameContent(iframe: HTMLIFrameElement, wrapper: HTMLElement, column: HTMLElement): () => void {
  const win = (iframe.ownerDocument.defaultView ?? undefined) as (Window & typeof globalThis) | undefined;
  if (!win) return () => {};
  let set = listeners.get(win);
  if (!set) {
    const fresh = new Set<WeakRefLike<Followed>>(); set = fresh; listeners.set(win, fresh);
    win.addEventListener('message', (e: MessageEvent) => {
      const box = parseFrameMessage(e.data); if (!box) return;
      for (const r of [...fresh]) {
        const f = r.deref(); if (!f) { fresh.delete(r); continue; }
        if (f.iframe.contentWindow !== null && f.iframe.contentWindow === e.source) { f.box = box; apply(f); return; }
      }
    });
  }
  const f: Followed = { iframe, wrapper, column, box: null, pinned: null, pinnedIn: 0, stop: () => {} };
  const r = ref(f); set.add(r);
  const Resize = (win as unknown as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
  // only a change of the column's WIDTH matters (the height of the column follows the frame: observing it would make the page answer its own change, and the browser says `ResizeObserver loop completed with undelivered notifications`)
  let lastW = -1;
  const later = (cb: () => void): void => { if (typeof win.requestAnimationFrame === 'function') win.requestAnimationFrame(cb); else win.setTimeout(cb, 16); };          // out of the observer's own delivery: changing the layout inside it is the loop the browser complains about
  // 2026-12-14-1150 A: a column that grew past the pin makes the pin stale: the old box (measured while the column was narrow) must not be applied again, it would pin the same narrow width; drop the pin and the box and wait for the box the page measures at the new width
  const observer = Resize ? new Resize(() => {
    const w = column.clientWidth; if (w === lastW) return; lastW = w;
    // 2026-12-29-1322a: grown since the PIN was made, not since the last reading: the observer's first reading comes with nothing before it, and when the page's box was quicker (1 load in 7) it threw a good pin away;
    // the frame had not been laid out in between, so the page saw no new width and never answered again: the widget stayed as wide as its column
    if (w > f.pinnedIn && pinIsStale(f.pinned, w)) { f.pinned = null; f.box = null; wrapper.style.width = ''; return; }
    later(() => apply(f));
  }) : null; observer?.observe(column);
  const owned = set;
  f.stop = () => { owned.delete(r); observer?.disconnect(); };
  // the followed record is held by the caller's closure (the returned stop) and, weakly, by the listener: a frame the app has thrown away is collected with it
  (iframe as unknown as { __forgeFollowed?: Followed }).__forgeFollowed = f;
  return f.stop;
}
