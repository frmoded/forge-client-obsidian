// 2026-12-09-1132 - the PAGE's half of "the frame follows its content" (frame-measure-core.ts is the frame's half and the rules). One message listener per window; a frame is found by the window the message came from (`event.source`), never by what the
// message says, so only a gadget's own frame can size its own frame. The height goes on the frame, the width (when the content is narrower than the column) on the wrapper, which the stylesheet centres and which the caption is as wide as.
// No `obsidian` import: tested in happy-dom (src/frame-measure-host-1132.test.ts) and in real Chrome (scripts/dev/measure-figures-1132.mjs).
import { frameSize, parseFrameMessage, type FrameBox } from './frame-measure-core.ts';

interface Followed { iframe: HTMLIFrameElement; wrapper: HTMLElement; column: HTMLElement; box: FrameBox | null; stop(): void }
type WeakRefLike<T extends object> = { deref(): T | undefined };
const WeakRefOf = (globalThis as { WeakRef?: new <T extends object>(t: T) => WeakRefLike<T> }).WeakRef;
const ref = <T extends object>(t: T): WeakRefLike<T> => (typeof WeakRefOf === 'function' ? new WeakRefOf(t) : { deref: () => t });

const listeners = new WeakMap<object, Set<WeakRefLike<Followed>>>();

function apply(f: Followed): void {
  if (!f.box) return;
  const column = f.column.clientWidth;
  const size = frameSize(f.box, column > 0 ? column : Number.MAX_SAFE_INTEGER);
  f.iframe.style.height = `${size.heightPx}px`;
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
  const f: Followed = { iframe, wrapper, column, box: null, stop: () => {} };
  const r = ref(f); set.add(r);
  const Resize = (win as unknown as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
  // only a change of the column's WIDTH matters (the height of the column follows the frame: observing it would make the page answer its own change, and the browser says `ResizeObserver loop completed with undelivered notifications`)
  let lastW = -1;
  const later = (cb: () => void): void => { if (typeof win.requestAnimationFrame === 'function') win.requestAnimationFrame(cb); else win.setTimeout(cb, 16); };          // out of the observer's own delivery: changing the layout inside it is the loop the browser complains about
  const observer = Resize ? new Resize(() => { const w = column.clientWidth; if (w === lastW) return; lastW = w; later(() => apply(f)); }) : null; observer?.observe(column);
  const owned = set;
  f.stop = () => { owned.delete(r); observer?.disconnect(); };
  // the followed record is held by the caller's closure (the returned stop) and, weakly, by the listener: a frame the app has thrown away is collected with it
  (iframe as unknown as { __forgeFollowed?: Followed }).__forgeFollowed = f;
  return f.stop;
}
