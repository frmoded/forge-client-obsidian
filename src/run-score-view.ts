// 2026-12-30-1329: the score of an action note in its own tab, wired to Obsidian: the text view, the reading view, the kept files (run-score-core.ts), a renamed and a deleted note. Music edition only; it does nothing outside a score-first vault.
import { MarkdownRenderChild, TFile, editorInfoField, type Plugin } from 'obsidian';
import { createNoteScoreStore, sourceLine, type NoteScoreStore } from './run-score-core.ts';
import { mountNoteScore, noteScoreExtension, type NoteScoreHooks } from './run-score-dom.ts';
import { messageDelivery } from './score-first-messages-core.ts';

/** The wiring. The answer is told each Run's result. */
export function registerNoteScores(plugin: Plugin, hooks: NoteScoreHooks): NoteScoreStore {
  const { vault } = plugin.app, { adapter } = vault, on = (): boolean => messageDelivery.isScoreFirst();
  const store = createNoteScoreStore({
    read: async (p) => ((await adapter.exists(p)) ? adapter.read(p) : null),
    write: async (p, text) => { const dir = p.slice(0, p.lastIndexOf('/')); if (!(await adapter.exists(dir))) await adapter.mkdir(dir); await adapter.write(p, text); },
    remove: async (p) => { if (await adapter.exists(p)) await adapter.remove(p); },
  });
  plugin.registerEvent(vault.on('rename', (f, from) => { if (on() && f instanceof TFile) void store.renamed(from, f.path); }));
  plugin.registerEvent(vault.on('delete', (f) => { if (on() && f instanceof TFile) void store.removed(f.path); }));
  plugin.registerEditorExtension(noteScoreExtension(store, hooks, (state) => (on() ? state.field(editorInfoField, false)?.file?.path ?? null : null), (fn) => messageDelivery.onScoreFirst(fn)));
  plugin.registerMarkdownPostProcessor((el, ctx) => {
    const info = on() ? ctx.getSectionInfo(el) : null, line = info ? sourceLine(info.text) : null;
    if (!info || line === null || line < info.lineStart || line > info.lineEnd) return;
    const m = mountNoteScore(el.ownerDocument, ctx.sourcePath, store, hooks), child = new MarkdownRenderChild(m.el); child.onunload = () => { m.dispose(); };
    el.prepend(m.el); ctx.addChild(child); void store.load(ctx.sourcePath);
  });
  return { ...store, ran: async (note, result) => { if (on()) await store.ran(note, result); } };
}
