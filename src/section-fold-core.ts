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

export interface FoldTarget { text: string; headings: readonly HeadingLike[] | null | undefined; mode: { applyFoldInfo?: unknown } | null | undefined }
export type SectionsOutcome = 'folded' | 'ignored' | 'no-target' | 'no-section' | 'no-api';
export interface SectionFolder { onMessage(ev: { data: unknown; source: unknown }): SectionsOutcome }

export function createSectionFolder<F extends { contentWindow: unknown }>(o: { frames(): Iterable<F>; targetOf(frame: F): FoldTarget | null; trace?: SectionsTrace }): SectionFolder {
  const trace = o.trace ?? defaultTrace;
  return {
    onMessage: (ev) => {
      const open = sectionsRequest(ev.data); if (open === null || ev.source === null || ev.source === undefined) return 'ignored';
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

interface LeafLike { view?: { getViewType?(): string; containerEl?: { contains(el: unknown): boolean }; data?: unknown; file?: unknown; currentMode?: { applyFoldInfo?: unknown } | null } }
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
