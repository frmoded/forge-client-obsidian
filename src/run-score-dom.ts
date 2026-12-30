// 2026-12-30-1329 (driver, R3): THE SCORE OF AN ACTION NOTE IN THE NOTE'S OWN TAB, as a phrase shows its Score: the same panel (live-score-dom.ts) and the same drawer, under the note's text and above its source sections, folded away by one click. Music
// edition, score-first vaults only; a note whose last Run made no score has nothing in its tab, not even an empty box. The text view shows it as a CodeMirror block widget, the reading view as a block before the first source section (run-score-view.ts wires both; no `obsidian` import here).
// The panel's element belongs to the TAB (one per editor), not to the widget: CodeMirror throws a widget's element away when it scrolls out of sight, and with it a score that is playing.
import { StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet } from '@codemirror/view';
import { attachScoreArea, type ScoreArea, type ScorePanelDeps } from './live-score-dom.ts';
import { createNoteScoreStore, sourceLine, type NoteScoreStore } from './run-score-core.ts';
import { SCORE_ZOOM_LEVELS, createZoomMemory, type ZoomMemory } from './zoom-memory-core.ts';

export interface NoteScoreHooks { render(host: HTMLElement, payload: Record<string, unknown>, name: string, zoom: ZoomMemory): boolean; stopPlayers: ScorePanelDeps['stopPlayers'] }
export interface NoteScoreMount { readonly el: HTMLElement; dispose(): void }

/** One tab's score of one note: hidden while there is none, drawn when a Run ends, folded and opened by its heading. */
export function mountNoteScore(doc: Document, note: string, store: NoteScoreStore, hooks: NoteScoreHooks): NoteScoreMount {
  const name = note.replace(/^.*\//, '').replace(/\.md$/, ''), zoom = createZoomMemory(SCORE_ZOOM_LEVELS, 1.0);
  const el = doc.createElement('div'), head = doc.createElement('button'), body = doc.createElement('div'); let area: ScoreArea | null = null;
  el.className = 'forge-note-score'; el.contentEditable = 'false'; head.type = 'button'; head.className = 'forge-note-score-head'; head.textContent = 'Score'; body.className = 'forge-note-score-body'; el.append(head, body);
  const show = (): void => {
    const s = store.peek(note) ?? null; el.hidden = s === null; body.hidden = s?.folded === true; head.setAttribute('aria-expanded', String(s?.folded !== true));
    if (s === null) { area?.dispose(); area = null; return; }
    if (s.folded) { hooks.stopPlayers(body); return; }
    area ??= attachScoreArea(body, 'score', {
      title: name, first: true, produce: async (data) => ({ kind: 'score', payload: data as Record<string, unknown> }),
      renderInto: (host, payload) => hooks.render(host, payload, name, zoom), stopPlayers: hooks.stopPlayers,
      setTimer: (fn, ms) => window.setTimeout(fn, ms), clearTimer: (h) => { window.clearTimeout(h as number); },
    });
    area?.showNow(s.payload);
  };
  head.addEventListener('click', () => { const s = store.peek(note); if (s) void store.fold(note, !s.folded); });
  const off = store.onChange((changed) => { if (changed === note) show(); }); show();
  return { el, dispose() { off(); area?.dispose(); area = null; el.remove(); } };
}

const changed = StateEffect.define<null>();
class ScoreWidget extends WidgetType {
  readonly note: string; private readonly mountOf: (view: EditorView, note: string) => HTMLElement;
  constructor(note: string, mountOf: (view: EditorView, note: string) => HTMLElement) { super(); this.note = note; this.mountOf = mountOf; }
  eq(other: WidgetType): boolean { return other instanceof ScoreWidget && other.note === this.note; }
  toDOM(view: EditorView): HTMLElement { return this.mountOf(view, this.note); }
  ignoreEvent(): boolean { return true; }
}

/** The text view's half. `noteOf` says which note an editor shows (null = none, or not here). */
export function noteScoreExtension(store: NoteScoreStore, hooks: NoteScoreHooks, noteOf: (state: EditorState) => string | null, onProfile: (fn: () => void) => () => void = () => () => {}): Extension {
  const mounts = new WeakMap<EditorView, Map<string, NoteScoreMount>>();
  const mountOf = (view: EditorView, note: string): HTMLElement => {
    let own = mounts.get(view); if (!own) mounts.set(view, own = new Map());
    let m = own.get(note); if (!m) { for (const old of own.values()) old.dispose(); own.clear(); own.set(note, m = mountNoteScore(view.dom.ownerDocument, note, store, hooks)); }
    return m.el;
  };
  const build = (state: EditorState): DecorationSet => {
    const note = noteOf(state); if (note === null || !store.peek(note)) return Decoration.none;
    const line = sourceLine(state.doc.toString()), at = line === null ? state.doc.length : state.doc.line(line + 1).from;
    return Decoration.set([Decoration.widget({ widget: new ScoreWidget(note, mountOf), block: true, side: line === null ? 1 : -1 }).range(at)]);
  };
  const field = StateField.define<DecorationSet>({
    create: build, update: (deco, tr) => (tr.docChanged || tr.reconfigured || tr.effects.some((e) => e.is(changed)) ? build(tr.state) : deco), provide: (f) => EditorView.decorations.from(f),
  });
  const follow = ViewPlugin.define((view) => {
    let alive = true, note: string | null = null; const again = (): void => { if (alive) view.dispatch({ effects: changed.of(null) }); };
    const read = (): void => { const now = noteOf(view.state); if (now === note) return; note = now; if (now !== null) void store.load(now); };
    const off = store.onChange((n) => { if (n === noteOf(view.state)) again(); }), offProfile = onProfile(() => { read(); again(); }); read();
    if (note !== null && store.peek(note)) queueMicrotask(again);
    return { update: read, destroy() { alive = false; off(); offProfile(); for (const m of mounts.get(view)?.values() ?? []) m.dispose(); mounts.delete(view); } };
  });
  return [field, follow];
}
