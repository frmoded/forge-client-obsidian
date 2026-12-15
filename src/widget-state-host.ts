// 2026-12-15-1157 - the PAGE's half of the widget state bridge (widget-state-core.ts is the rules and the store). One message listener per window; a frame is found by the window the message CAME FROM
// (`event.source` against the frame the host built), never by anything the message says, so only a widget's own frame can read or write its state. A get is answered to that frame only. The host never
// reads the widget's document and never writes anything onto the frame. No `obsidian` import: tested in src/widget-state-host-1157.test.ts and in real Chrome (scripts/dev/measure-instruments-1157.mjs).
import { WIDGET_STATE_SET, createWidgetStateStore, parseWidgetStateMessage, type WidgetStateStore } from './widget-state-core.ts';

/** Evidence lines (permanent, Info level, the state itself is never in them: the key, the size, the verdict). */
export type StateTrace = (line: string) => void;
const defaultTrace: StateTrace = (line) => { console.info(line); };

let installed: WidgetStateStore | null = null;
let fallback: WidgetStateStore | null = null;
let fallbackSaid = false;

/** The plugin installs its persistent store (saved through saveData) once settings are loaded; null puts the in-memory fallback back (a host where saveData is not usable keeps working, in memory). */
export function installWidgetStateStore(store: WidgetStateStore | null): void { installed = store; }
/** The store in force: the installed one, else an in-memory one (state survives switching notes, not a restart). */
export function widgetStateStore(): WidgetStateStore { return installed ?? (fallback ??= createWidgetStateStore(undefined, () => {})); }

interface Followed { iframe: HTMLIFrameElement; store?: WidgetStateStore; trace: StateTrace }
type WeakRefLike<T extends object> = { deref(): T | undefined };
const WeakRefOf = (globalThis as { WeakRef?: new <T extends object>(t: T) => WeakRefLike<T> }).WeakRef;
const ref = <T extends object>(t: T): WeakRefLike<T> => (typeof WeakRefOf === 'function' ? new WeakRefOf(t) : { deref: () => t });
const listeners = new WeakMap<object, Set<WeakRefLike<Followed>>>();

function handle(f: Followed, data: unknown, source: { postMessage(m: unknown, target: string): void }): void {
  const store = f.store ?? widgetStateStore();
  if (!f.store && !installed && !fallbackSaid) { fallbackSaid = true; f.trace('[forge-widget-state] no persistent store is installed: widget state is kept in memory only (it survives switching notes, not a restart)'); }
  const m = parseWidgetStateMessage(data);
  if (!m) {
    // another gadget's message (the frame-size box, a rhythm widget's) is none of this bridge's business and is not logged; a message that LOOKS like ours but is malformed is
    const t = (data as { type?: unknown } | null)?.type;
    if (typeof t === 'string' && (t === 'widget-state' || t === 'widget-state-get')) f.trace('[forge-widget-state] dropped a malformed or over-sized message from a widget frame');
    return;
  }
  if (m.kind === 'get') {
    const state = store.get(m.key);
    f.trace(`[forge-widget-state] get ${m.key}: ${state === undefined ? 'nothing stored' : 'answered with the stored state'}`);
    try { source.postMessage({ type: WIDGET_STATE_SET, key: m.key, state: state === undefined ? null : state }, '*'); } catch (err) { console.error('[forge-widget-state] could not answer a get', err); }
    return;
  }
  const ok = store.set(m.key, m.state);
  f.trace(ok ? `[forge-widget-state] set ${m.key}: kept (${JSON.stringify(m.state).length} bytes)` : `[forge-widget-state] set ${m.key}: dropped (not a state this key may hold)`);
}

/**
 * Serve `iframe`'s state requests. `store` defaults to the installed persistent store (else the in-memory one). Returns a function that stops following this frame. A frame that never posts a state message
 * is untouched: nothing is written on it, nothing is stored, nothing is logged.
 */
export function followWidgetState(iframe: HTMLIFrameElement, opts: { store?: WidgetStateStore; trace?: StateTrace } = {}): () => void {
  const win = (iframe.ownerDocument?.defaultView ?? undefined) as (Window & typeof globalThis) | undefined;
  if (!win) return () => {};
  let set = listeners.get(win);
  if (!set) {
    const fresh = new Set<WeakRefLike<Followed>>(); set = fresh; listeners.set(win, fresh);
    win.addEventListener('message', (e: MessageEvent) => {
      const src = e.source as ({ postMessage(m: unknown, target: string): void } | null);
      if (!src) return;
      for (const r of [...fresh]) {
        const f = r.deref(); if (!f) { fresh.delete(r); continue; }
        if (f.iframe.contentWindow !== null && (f.iframe.contentWindow as unknown) === src) { handle(f, e.data, src); return; }
      }
    });
  }
  const f: Followed = { iframe, store: opts.store, trace: opts.trace ?? defaultTrace };
  const r = ref(f); set.add(r);
  const owned = set;
  // the record is held by the caller's closure and, weakly, by the listener: a frame the app has thrown away is collected with it
  (iframe as unknown as { __forgeStateFollowed?: Followed }).__forgeStateFollowed = f;
  return () => { owned.delete(r); };
}
