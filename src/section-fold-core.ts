// 2026-12-02-1084 - a widget opens ONE section of its note (the horizontal history timeline). The widget, in its sandboxed blob frame (opaque origin), posts `{ openSection: i }` to its parent (a neutral key: a gadget never names the plugin, gadget-plugin-words.test.ts and the site's lint); the renderer accepts only that
// exact shape and only from a frame it built (`event.source` against that frame's window: the host never reads the widget's document), finds the note the frame sits in, and folds every level-2 heading but the i-th through Obsidian's
// `applyFoldInfo` on the view's current mode (Reading view and Source / Live Preview each have one). It is a PRIVATE call (Obsidian 1.15.1 has no public fold API): it is feature-tested, and without it nothing folds while the strip
// still works. Dates map to headings by ORDER (the i-th `##`), because the widget's short dates are not the headings' words; a vault test pins the ten. No `obsidian` import: everything is duck-typed and tested.

export type SectionsTrace = (line: string) => void;
const defaultTrace: SectionsTrace = (line) => { console.info(line); };

/** The section a message asks for, or null: exactly `{ openSection: i }` with i a whole number from 0 to 99, nothing else. */
export function sectionsRequest(data: unknown): number | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const keys = Object.keys(data); const i = (data as { openSection?: unknown }).openSection;
  if (keys.length !== 1 || typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i > 99) return null;
  return i;
}

/** 2026-12-05-1113: the strip's question at its start, exactly `{ sectionAsk: true }` (a neutral key, like `openSection`). */
export function sectionAsk(data: unknown): boolean {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;
  return Object.keys(data).length === 1 && (data as { sectionAsk?: unknown }).sectionAsk === true;
}

export interface HeadingLike { level: number; position: { start: { line: number } } }
/** The start lines of the level-2 headings, in order. */
export function sectionStarts(headings: readonly HeadingLike[] | null | undefined, level = 2): number[] {
  return (headings ?? []).filter((h) => h.level === level).map((h) => h.position.start.line).sort((a, b) => a - b);
}

export interface FoldInfo { folds: Array<{ from: number; to: number }>; lines: number }
/** Every section but the open one folded, each from its heading to the line before the next level-2 heading (the last to the end of the note); `lines` is the note's line count (Obsidian ignores a fold info whose count differs). Null past the last section. */
export function foldInfoFor(starts: readonly number[], open: number, lineCount: number): FoldInfo | null {
  if (open < 0 || open >= starts.length) return null;
  const folds = starts.flatMap((from, k) => (k === open ? [] : [{ from, to: (k + 1 < starts.length ? starts[k + 1] : lineCount) - 1 }]));
  return { folds, lines: lineCount };
}

/** The ONE section a fold info leaves open (the section whose heading line is not the start of a fold), or null: nothing folded, everything folded, or more than one open means there is no single answer. */
export function openSectionOf(starts: readonly number[], info: FoldInfo | null | undefined): number | null {
  if (typeof info !== 'object' || info === null || !Array.isArray(info.folds) || starts.length === 0) return null;
  const folded = new Set(info.folds.map((f) => f?.from));
  const open = starts.flatMap((from, k) => (folded.has(from) ? [] : [k]));
  return open.length === 1 && folded.size > 0 ? open[0] : null;
}

export interface FoldTarget { text: string; headings: readonly HeadingLike[] | null | undefined; mode: { applyFoldInfo?: unknown; getFoldInfo?: unknown } | null | undefined }
export type SectionsOutcome = 'folded' | 'ignored' | 'no-target' | 'no-section' | 'no-api' | 'answered' | 'nothing-open';
export interface SectionFolder { onMessage(ev: { data: unknown; source: unknown }): SectionsOutcome }

/** The strip's reply goes to the frame that asked and to no other; an opaque-origin frame can only be reached with `*`. */
const tell = (win: unknown, msg: unknown): void => { try { (win as { postMessage?(m: unknown, to: string): void }).postMessage?.(msg, '*'); } catch { /* the frame is gone */ } };
/** After the note draws, Obsidian restores the folds a moment later: the answer is sent again at these delays, each time from the state then. */
const ANSWER_AGAIN_MS = [400, 1200];

export function createSectionFolder<F extends { contentWindow: unknown }>(o: { frames(): Iterable<F>; targetOf(frame: F): FoldTarget | null; trace?: SectionsTrace; later?: (fn: () => void, ms: number) => void }): SectionFolder {
  const trace = o.trace ?? defaultTrace;
  const later = o.later ?? ((fn: () => void, ms: number) => { if (typeof window !== 'undefined') window.setTimeout(fn, ms); });
  /** The open section of the note this frame sits in, from the view's fold state; null when it cannot be told. */
  const openNow = (frame: F): number | 'no-target' | 'no-api' | null => {
    const target = o.targetOf(frame); if (target === null) return 'no-target';
    const get = target.mode?.getFoldInfo; if (typeof get !== 'function') return 'no-api';
    try { return openSectionOf(sectionStarts(target.headings), get.call(target.mode) as FoldInfo); } catch { return null; }
  };
  return {
    onMessage: (ev) => {
      if (ev.source === null || ev.source === undefined) return 'ignored';
      if (sectionAsk(ev.data)) {
        let asker: F | undefined; for (const f of o.frames()) if (f.contentWindow === ev.source) { asker = f; break; }
        if (asker === undefined) return 'ignored';
        const frame = asker, first = openNow(frame);
        if (first === 'no-target' || first === 'no-api') return first;
        const send = (): void => { const i = openNow(frame); if (typeof i === 'number') tell(frame.contentWindow, { sectionOpen: i }); };
        for (const ms of ANSWER_AGAIN_MS) later(send, ms);
        if (first === null) { trace('[forge-sections] ask: no single section is open; nothing said'); return 'nothing-open'; }
        tell(frame.contentWindow, { sectionOpen: first }); trace(`[forge-sections] ask: section ${first} is open`); return 'answered';
      }
      const open = sectionsRequest(ev.data); if (open === null) return 'ignored';
      let frame: F | undefined; for (const f of o.frames()) if (f.contentWindow === ev.source) { frame = f; break; }
      if (frame === undefined) return 'ignored';
      const target = o.targetOf(frame); if (target === null) return 'no-target';
      const starts = sectionStarts(target.headings); const info = foldInfoFor(starts, open, target.text.split('\n').length);
      if (info === null) { trace(`[forge-sections] open ${open}: the note has ${starts.length} section(s); nothing folded`); return 'no-section'; }
      const apply = target.mode?.applyFoldInfo;
      if (typeof apply !== 'function') { trace(`[forge-sections] open ${open}: this Obsidian has no fold API; nothing folded`); return 'no-api'; }
      apply.call(target.mode, info); trace(`[forge-sections] open ${open} of ${starts.length}: ${info.folds.length} section(s) folded`);
      return 'folded';
    },
  };
}

interface LeafLike { view?: { getViewType?(): string; containerEl?: { contains(el: unknown): boolean }; data?: unknown; file?: unknown; currentMode?: { applyFoldInfo?: unknown; getFoldInfo?: unknown } | null } }
/**
 * The plugin's folder: one `message` listener on the window (removed on unload); the frames are the embeds the renderer built (`iframe.forge-html-embed-iframe`); a frame's note is the markdown leaf whose view contains it, its headings from
 * the metadata cache, its text from the view. Every step is guarded: a host without a workspace still gets an idle listener.
 */
export function startSectionFolder(
  plugin: { register(cb: () => void): void; app?: { workspace?: { iterateAllLeaves?(cb: (leaf: LeafLike) => unknown): void }; metadataCache?: { getFileCache?(file: unknown): { headings?: HeadingLike[] } | null } } },
  env: { win?: { addEventListener(t: string, f: (e: { data: unknown; source: unknown }) => void): void; removeEventListener(t: string, f: (e: { data: unknown; source: unknown }) => void): void }; doc?: { querySelectorAll(sel: string): Iterable<{ contentWindow: unknown }> | ArrayLike<{ contentWindow: unknown }> }; trace?: SectionsTrace } = {},
): SectionFolder {
  const win = env.win ?? (typeof window === 'undefined' ? undefined : (window as unknown as NonNullable<typeof env.win>));
  const doc = env.doc ?? (typeof document === 'undefined' ? undefined : (document as unknown as NonNullable<typeof env.doc>));
  const folder = createSectionFolder<{ contentWindow: unknown }>({
    frames: () => (doc ? Array.from(doc.querySelectorAll('iframe.forge-html-embed-iframe') as ArrayLike<{ contentWindow: unknown }>) : []),
    targetOf: (frame) => {
      let found: LeafLike['view'] | undefined;
      plugin.app?.workspace?.iterateAllLeaves?.((leaf) => { const v = leaf.view; if (v?.getViewType?.() === 'markdown' && v.containerEl?.contains(frame) === true) { found = v; return true; } return false; });
      if (!found || typeof found.data !== 'string') return null;
      return { text: found.data, headings: plugin.app?.metadataCache?.getFileCache?.(found.file)?.headings, mode: found.currentMode };
    },
    trace: env.trace,
  });
  const onMessage = (e: { data: unknown; source: unknown }): void => { try { folder.onMessage(e); } catch (err) { console.error('[forge-sections] onMessage failed', err); } };
  try { if (win) { win.addEventListener('message', onMessage); plugin.register(() => win.removeEventListener('message', onMessage)); } } catch (err) { console.error('[forge-sections] startSectionFolder could not listen', err); }
  return folder;
}
