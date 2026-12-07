// 2026-11-17-1000: the widget iframe builder, moved out of html-embed-view.ts UNCHANGED (pure-core convention: no `obsidian` import, so a test can call the production
// function). html-embed-view.ts re-exports it, so every caller's import is the same as before.

/** Where the evidence lines go: Info level (a strict console stays clean), permanent. A test (or a caller) can pass its own. */
export type WidgetTrace = (line: string) => void;
/** 2026-12-06-1119: the time of day goes on every line the default trace prints, and the last TRACE_KEEP lines are kept in `globalThis.__forgeWidgetTrace` (DevTools: `__forgeWidgetTrace.join("\n")`), so a run with the console closed can be read afterwards. */
const TRACE_KEEP = 400;
const two = (n: number): string => String(n).padStart(2, '0');
const clock = (d: Date = new Date()): string => `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`;
const traceRing: string[] = [];
/** The lines the default trace has printed (the last TRACE_KEEP); the plugin's follower also puts this same array on its window as `__forgeWidgetTrace`. */
export const widgetTraceLines = (): string[] => traceRing;
const defaultTrace: WidgetTrace = (line) => {
  const stamped = line.startsWith('[forge-widget] ') ? `[forge-widget] ${clock()} ${line.slice('[forge-widget] '.length)}` : line;
  traceRing.push(stamped); if (traceRing.length > TRACE_KEEP) traceRing.splice(0, traceRing.length - TRACE_KEEP);
  console.info(stamped);
};
/** 2026-12-06-1119: every widget frame has a number (frame#N; also the attribute `data-forge-frame`, which a clone of the element carries along), and every revoked blob is remembered (its id and when), so a load or an insertion that names a revoked blob can be said. */
let frameSeq = 0;
const frameNumbers = new WeakMap<object, number>();
const frameNumberOf = (frame: object): number => { let n = frameNumbers.get(frame); if (n === undefined) { n = ++frameSeq; frameNumbers.set(frame, n); } return n; };
const revokedAt = new Map<string, number>();
const blobState = (blob: string): string => { const at = revokedAt.get(blob); return at === undefined ? 'which is alive' : `WARNING: that blob was revoked ${Date.now() - at} ms ago`; };
/**
 * 2026-12-02-1081: a widget's theme rules are written as `@media (prefers-color-scheme: dark)`, and inside Obsidian that follows the OS, not the app (Obsidian never sets Electron's themeSource; the app's theme is the `theme-dark` class on `body`,
 * which a sandboxed blob frame cannot see). The renderer says the APP's theme in the text it hands the frame: in a dark app the dark feature is always true (and the light one false), in a light app the other way round; the replacement keeps the query valid
 * wherever the feature sits (`and` lists too). Only the media feature inside an `@media` prelude is touched: comments, prose and the widget's own scripts are not. The website never goes through here, so it keeps the real feature.
 */
const ALWAYS = '(min-width: 0px)', NEVER = '(min-width: 1000000px)';
export function themedWidgetHtml(html: string, appDark: boolean): string {
  return html.replace(/@media([^{};<>]*)(?=\{)/g, (whole, prelude: string) => `@media${prelude.replace(/\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/g, (_m, want: string) => ((want === 'dark') === appDark ? ALWAYS : NEVER))}`);
}

/** The first 8 characters of a blob URL's uuid: what the console's "Not allowed to load local resource: blob:..." names. Never the whole URL, never the widget's content. */
export function blobId(blobUrl: string): string { const m = /^blob:.*\/([0-9A-Za-z]{8})[0-9A-Za-z-]*$/.exec(blobUrl); return m ? m[1] : 'unknown'; }

/**
 * The ONE place a vault-authored .html widget gets its iframe: a `blob:` URL of the file's content, sandboxed with `allow-scripts`
 * ONLY — never `allow-same-origin` (see the SANDBOXING note at the top of this file) — no wider flags. Extracted
 * (Beat-as-data Phase 5, drain 2026-10-05-2100) so the "Edit rhythm in Rhythm Box" view hosts the widget through the SAME code
 * instead of building a second iframe with its own, possibly looser, settings. Behaviour of the html-embed processor is unchanged.
 * The caller owns revoking `blobUrl` when its host goes away.
 */
export function createSandboxedWidgetIframe(
  parent: HTMLElement,
  html: string,
  heightCss: string,
  opts: { label?: string; trace?: WidgetTrace; appDark?: boolean } = {},
): { iframe: HTMLIFrameElement; blobUrl: string } {
  const trace = opts.trace ?? defaultTrace;
  const text = opts.appDark === undefined ? html : themedWidgetHtml(html, opts.appDark);          // 2026-12-02-1081: the app's theme, said in the widget's own text
  const blob = new Blob([text], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const id = blobId(blobUrl);
  const n = ++frameSeq;          // the frame's number (assigned to the element below)
  trace(`[forge-widget] blob ${id} created for ${opts.label ?? 'widget'} (${text.length} chars) as frame#${n}`);

  // 2026-11-17-1000 — ORDER MATTERS (measured in real Chrome 157): a sandbox attribute governs the NEXT navigation, so an iframe that is attached and given its
  // `src` first loads the widget UNSANDBOXED (origin = the app's, parent.document reachable, localStorage usable) even though `sandbox="allow-scripts"` is on the
  // element a moment later. Obsidian's `parent.createEl` attaches at once, so it cannot be used here. Build the iframe detached, give it its sandbox and every
  // other attribute, then its src, and attach LAST: the first (and only) navigation is already sandboxed.
  const iframe = parent.ownerDocument.createElement('iframe');
  iframe.className = 'forge-html-embed-iframe';
  iframe.sandbox.add('allow-scripts');
  // Drain 2026-10-14-0900 §6 — NOT 'allow-same-origin': with it the widget is same-origin with the app (see the note at the top of html-embed-view.ts).
  iframe.style.height = heightCss;
  iframe.setAttribute('loading', 'lazy');
  iframe.setAttribute('referrerpolicy', 'no-referrer');
  frameNumbers.set(iframe, n); iframe.setAttribute('data-forge-frame', String(n));
  iframe.src = blobUrl;
  trace(`[forge-widget] frame#${n} set-src ${id} (first load; in the document: ${iframe.isConnected})`);
  // every load of this frame, for its whole life (a re-attach reloads it; a theme swap gives it a new src): WHICH blob its src names at that moment, and whether that blob was already revoked
  if (typeof iframe.addEventListener === 'function') iframe.addEventListener('load', () => { const named = blobId(String(iframe.getAttribute?.('src') ?? iframe.src ?? '')); const now = named === 'unknown' ? id : named; trace(`[forge-widget] iframe ${now} loaded (frame#${n}; its src names blob ${now}, ${blobState(now)})`); });
  parent.appendChild(iframe);
  trace(`[forge-widget] iframe ${id} attached (in the document: ${iframe.isConnected}) as frame#${n}`);
  return { iframe, blobUrl };
}

/**
 * Revoke a widget's blob URL and say so (2026-11-17-2100). Every revoke of a widget blob goes through here, so a console line `Not allowed to load local resource: blob:app://obsidian.md/<uuid>` can be matched by its first 8 characters to
 * the `[forge-widget] blob <id> created / attached / loaded / revoked` lines, including whether the iframe was still in the document when its blob was revoked. Behaviour is exactly `URL.revokeObjectURL`.
 */
export function releaseWidgetBlob(blobUrl: string, why: string, opts: { trace?: WidgetTrace; iframe?: { isConnected: boolean } | null } = {}): void {
  const trace = opts.trace ?? defaultTrace;
  trace(`[forge-widget] blob ${blobId(blobUrl)} revoked (${why}${opts.iframe ? `; its iframe is still in the document: ${opts.iframe.isConnected}` : ''})`);
  revokedAt.set(blobId(blobUrl), Date.now());
  URL.revokeObjectURL(blobUrl);
}


/**
 * 2026-12-02-1081: the live widget frames, so a change of the app's theme (Obsidian's `css-change`) rebuilds each of them from the widget's own text in the new theme. Only `src` is swapped: the host never reads the widget's document.
 * 1083z: a frame out of the document is kept (Obsidian re-attaches it) and its blob stays alive; only a frame the runtime has collected is dropped. `dispose` revokes what is left (plugin unload). `refresh()` says how many frames it rebuilt.
 */
export interface WidgetThemeFollower {
  add(iframe: { isConnected: boolean; src: string }, html: string, blobUrl: string, label?: string): void;
  refresh(): number;
  dispose(why: string): void;
  size(): number;
}
type FrameLike = { isConnected: boolean; src: string };
/** How the follower holds a frame: weakly where the runtime can (a frame Obsidian has thrown away is collected, and only then is its blob revoked), strongly otherwise. Tests pass their own to stand for the collector. */
export type FrameRef = (frame: FrameLike) => { deref(): FrameLike | undefined };
type WeakRefCtor = new (target: FrameLike) => { deref(): FrameLike | undefined };
const WeakRefOf = (globalThis as { WeakRef?: WeakRefCtor }).WeakRef;          // ES2021; this project's TypeScript library is older, the runtimes (Electron, Node) have it
const defaultRef: FrameRef = (frame) => (typeof WeakRefOf === 'function' ? new WeakRefOf(frame) : { deref: () => frame });
export function createWidgetThemeFollower(o: { isDark(): boolean; trace?: WidgetTrace; ref?: FrameRef }): WidgetThemeFollower {
  const trace = o.trace ?? defaultTrace; const ref = o.ref ?? defaultRef;
  // 2026-12-02-1083z: a frame OUT of the document is NOT gone: Obsidian detaches the sections it is not showing and re-attaches the same elements, and a re-attached frame reloads its `src`. So a blob is revoked only when no frame
  // will load it again: the old one right after a frame's `src` is swapped, a collected frame's own, and every current one at unload (1081 revoked a detached frame's blob on any body-class change: CCQA's blank widgets).
  const frames: Array<{ ref: { deref(): FrameLike | undefined }; html: string; blobUrl: string; label: string; dark: boolean }> = [];
  return {
    add: (iframe, html, blobUrl, label = 'widget') => { frames.push({ ref: ref(iframe), html, blobUrl, label, dark: o.isDark() }); },
    refresh: () => {
      const dark = o.isDark(); let rebuilt = 0;
      for (let i = frames.length - 1; i >= 0; i--) {
        const f = frames[i]; const iframe = f.ref.deref();
        if (iframe === undefined) { releaseWidgetBlob(f.blobUrl, 'its frame is gone for good', { trace }); frames.splice(i, 1); continue; }
        if (f.dark === dark) continue;          // in the document or not: a detached frame keeps a live blob and comes back as it was
        const next = URL.createObjectURL(new Blob([themedWidgetHtml(f.html, dark)], { type: 'text/html;charset=utf-8' }));
        const old = f.blobUrl; iframe.src = next; f.blobUrl = next; f.dark = dark;
        trace(`[forge-widget] frame#${frameNumberOf(iframe)} set-src ${blobId(next)} replaces ${blobId(old)} (the app theme is now ${dark ? 'dark' : 'light'}; in the document: ${iframe.isConnected})`);
        releaseWidgetBlob(old, `the app theme changed${iframe.isConnected ? '' : ' (its frame is out of the document: it comes back in the new theme)'}`, { trace }); rebuilt++;
      }
      if (rebuilt > 0) trace(`[forge-widget] theme ${dark ? 'dark' : 'light'}: ${rebuilt} frame(s) rebuilt`);
      return rebuilt;
    },
    dispose: (why) => { for (const f of frames.splice(0)) releaseWidgetBlob(f.blobUrl, why, { trace }); },
    size: () => frames.length,
  };
}

/**
 * 2026-12-06-1119: a watch on the document for what Chrome refuses: a load that STARTS after its blob was revoked. Every iframe with a `blob:` src that enters the document (or gets a new `src`) is said, with WHO it is (a tracked frame: frame#N; an element
 * that carries a tracked frame's number but is not that element: "clone of frame#N"; anything else: untracked) and whether its blob is alive or was revoked (how long ago). Nothing is changed: it only reads. `Observer` is the document's MutationObserver.
 */
export function startWidgetBlobWatch(doc: Document | undefined, Observer: typeof MutationObserver | undefined, trace: WidgetTrace): () => void {
  if (!doc?.documentElement || !Observer) return () => {};
  const who = (el: Element): string => {
    const n = frameNumbers.get(el); if (n !== undefined) return `frame#${n}`;
    const copied = el.getAttribute('data-forge-frame'); return copied !== null ? `clone of frame#${copied}` : 'untracked';
  };
  const say = (what: string, el: Element): void => {
    const src = el.getAttribute('src') ?? ''; if (!src.startsWith('blob:')) return;
    const named = blobId(src); trace(`[forge-widget] ${what}: ${who(el)}, src names blob ${named}, ${blobState(named)}`);
  };
  const observer = new Observer((records) => {
    for (const r of records) {
      if (r.type === 'attributes') { if ((r.target as Element).tagName === 'IFRAME') say(`an iframe's src changed`, r.target as Element); continue; }
      for (const node of Array.from(r.addedNodes)) {
        if (node.nodeType !== 1) continue; const el = node as Element;
        if (el.tagName === 'IFRAME') say('an iframe entered the document', el); else for (const inner of Array.from(el.querySelectorAll?.('iframe') ?? [])) say('an iframe entered the document', inner);
      }
    }
  });
  observer.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  return () => observer.disconnect();
}

/**
 * 2026-12-07-1120: WHO touches a widget frame's `src`. CCQA's trace of one theme toggle shows six `Not allowed to load local resource: blob:app://obsidian.md/<id>` for blobs the trace calls alive (3, 2 and 1 for the three rebuilt frames, none with DevTools open), and in real
 * Chrome (scripts/dev/measure-blob-second-requester-1120.ts) every rebuilt blob is asked for exactly once. The one thing JavaScript can still show is a second TOUCH of an iframe whose src is a blob: a `src` assignment, `setAttribute('src', ...)`, `cloneNode` of a frame,
 * `appendChild` / `insertBefore` of one. Each is said once, with the first frames of the caller's stack, so a touch by anything but this plugin's own set-src / attach lines names its author; no extra touch means the second request is made inside Chromium/Electron. Nothing
 * is changed: every original runs with its own arguments and result, and `stop` puts each one back (and leaves alone any that someone else has wrapped since). Only the main window's prototypes are patched.
 */
type SpyProto = Record<string, unknown>;
type SpyWindow = { HTMLIFrameElement?: { prototype: object }; Element?: { prototype: object }; Node?: { prototype: object } };
export function startWidgetSrcSpy(win: SpyWindow | undefined, trace: WidgetTrace): () => void {
  const undo: Array<() => void> = []; const stop = (): void => { for (const u of undo.splice(0)) { try { u(); } catch { /* nothing to put back */ } } };
  if (!win) return stop;
  const callerOf = (stack: string | undefined): string => String(stack ?? '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('at ')).slice(2, 6)
    .map((l) => l.slice(3).replace(/(\()?(?:[a-z-]+:\/\/)?[^()\s]*?([^/()\s]+\/[^/()\s]+:\d+:\d+)\)?$/, (_m, open: string | undefined, tail: string) => (open ? `(${tail})` : tail))).join(' < ') || 'an unknown caller';
  const blobSrc = (el: unknown): string | null => { const e = el as { tagName?: unknown; getAttribute?: (k: string) => string | null } | null; if (!e || e.tagName !== 'IFRAME' || typeof e.getAttribute !== 'function') return null; const src = e.getAttribute('src') ?? ''; return src.startsWith('blob:') ? src : null; };
  const whoIs = (el: object): string => { const n = frameNumbers.get(el); if (n !== undefined) return `frame#${n}`; const copied = (el as { getAttribute?: (k: string) => string | null }).getAttribute?.('data-forge-frame'); return copied ? `a copy of frame#${copied}` : 'an untracked iframe'; };
  const say = (what: string, el: object, src: string, stack: string | undefined): void => { try { const named = blobId(src); const gone = revokedAt.get(named); trace(`[forge-widget] spy: ${what} ${whoIs(el)}: blob ${named}, ${gone === undefined ? 'which is alive' : `which was REVOKED ${Date.now() - gone} ms ago`}; by ${callerOf(stack)}`); } catch { /* the spy never breaks the page */ } };
  const stackNow = (): string | undefined => new Error().stack;
  const wrap = (proto: SpyProto | undefined, name: string, make: (orig: (...a: unknown[]) => unknown) => (this: object, ...a: unknown[]) => unknown): void => {
    const orig = proto?.[name]; if (!proto || typeof orig !== 'function') return;
    const wrapper = make(orig as (...a: unknown[]) => unknown); proto[name] = wrapper; undo.push(() => { if (proto[name] === wrapper) proto[name] = orig; });
  };
  try {
    const iframeProto = win.HTMLIFrameElement?.prototype as SpyProto | undefined; const d = iframeProto ? Object.getOwnPropertyDescriptor(iframeProto, 'src') : undefined;
    if (iframeProto && d?.set && d.configurable) {
      const set = function (this: object, v: unknown): void { if (typeof v === 'string' && v.startsWith('blob:')) say('src property set on', this, v, stackNow()); d.set?.call(this, v); };
      Object.defineProperty(iframeProto, 'src', { ...d, set }); undo.push(() => { if (Object.getOwnPropertyDescriptor(iframeProto, 'src')?.set === set) Object.defineProperty(iframeProto, 'src', d); });
    }
    wrap(win.Element?.prototype as SpyProto | undefined, 'setAttribute', (orig) => function (this: object, ...a: unknown[]) {
      const [k, v] = a; if ((this as { tagName?: unknown }).tagName === 'IFRAME' && typeof k === 'string' && k.toLowerCase() === 'src' && typeof v === 'string' && v.startsWith('blob:')) say('setAttribute("src") on', this, v, stackNow());
      return orig.apply(this, a) as unknown;
    });
    wrap(win.Node?.prototype as SpyProto | undefined, 'cloneNode', (orig) => function (this: object, ...a: unknown[]) { const src = blobSrc(this); if (src !== null) say('cloneNode of', this, src, stackNow()); return orig.apply(this, a) as unknown; });
    for (const name of ['appendChild', 'insertBefore']) wrap(win.Node?.prototype as SpyProto | undefined, name, (orig) => function (this: object, ...a: unknown[]) { const src = blobSrc(a[0]); if (src !== null) say(`${name} of`, a[0] as object, src, stackNow()); return orig.apply(this, a) as unknown; });
  } catch (e) { stop(); console.error('[forge-widget] the src spy could not be set up', e); }
  return stop;
}

/** Obsidian's own theme is the `theme-dark` class on `body` (it never sets Electron's themeSource, so the frame's `prefers-color-scheme` follows the OS: see widget-theme-1081.test.ts). */
export const appIsDark = (doc: { body?: { classList: { contains(c: string): boolean } } | null } | undefined = typeof document === 'undefined' ? undefined : document): boolean => doc?.body?.classList.contains('theme-dark') === true;

/**
 * The follower of one plugin: rebuilds the live frames when the app's theme changes, seen as a change of the `body` class (works whatever fires) and as Obsidian's `css-change`; both are cleaned up with the plugin.
 * Every step is guarded: a host without a workspace or without a DOM still gets a working (idle) follower.
 */
export function startWidgetThemeFollow(
  plugin: { register(cb: () => void): void; registerEvent?(ref: unknown): void; app?: { workspace?: { on(name: string, cb: () => void): unknown } } },
  env: { doc?: Document; Observer?: typeof MutationObserver; trace?: WidgetTrace } = {},
): WidgetThemeFollower {
  const doc = env.doc ?? (typeof document === 'undefined' ? undefined : document); const Observer = env.Observer ?? (typeof MutationObserver === 'undefined' ? undefined : MutationObserver);
  const follower = createWidgetThemeFollower({ isDark: () => appIsDark(doc), trace: env.trace });
  const refresh = (): void => { try { follower.refresh(); } catch (e) { console.error('[forge-widget] theme refresh failed', e); } };
  try {
    if (Observer && doc?.body) { const observer = new Observer(refresh); observer.observe(doc.body, { attributes: true, attributeFilter: ['class'] }); plugin.register(() => observer.disconnect()); }
    if (doc?.defaultView) (doc.defaultView as unknown as { __forgeWidgetTrace?: string[] }).__forgeWidgetTrace = traceRing;          // 2026-12-06-1119: readable after the fact, DevTools closed or not
    const stopWatch = startWidgetBlobWatch(doc, Observer, env.trace ?? defaultTrace); plugin.register(stopWatch);
    plugin.register(startWidgetSrcSpy(doc?.defaultView ?? undefined, env.trace ?? defaultTrace));          // 2026-12-07-1120: who else touches a blob frame's src
    const hook = plugin.app?.workspace?.on('css-change', refresh); if (hook !== undefined) plugin.registerEvent?.(hook);
    plugin.register(() => follower.dispose('plugin unload'));
  } catch (e) { console.error('[forge-widget] theme follow could not be set up', e); }
  return follower;
}
