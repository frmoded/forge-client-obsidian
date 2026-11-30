// 2026-10-31-1100 (score_first M17b, design 4.14) - the Obsidian-coupled half of COMPOSITIONS: the composition tab (a Score drawn by the code that draws every phrase, a header "<N> sections, <B> bars, <t> min", the structure strip as a TREE
// of the sections, a click on a bar following its lineage to the section and then to the note the section plays), and the four commands: **New composition**, **Open composition as Score**, **Open the piece** (the root composition's
// Score with its notes pane) and **Make this composition the root of the piece**. The decisions are in composition-core.ts / composition-nav-core.ts / composition-strip-core.ts / composition-flow-core.ts / composition-root-core.ts, the DOM in
// composition-dialog-dom.ts / composition-strip-dom.ts, all unit-tested without Obsidian (score-first.ts calls this after its gate; the commands also ask the live answer when offered), so no other vault gets a command, a view or a byte of this (P3).
import { addHeaderAction } from './sr-label-core.ts';
import { addForgeAction } from './forge-button-core.ts';
import { linkClickPort } from './bar-selection-bus.ts';
import { uiFlags } from './ui-flags-core.ts';
import { ICON_COMPOSITION } from './music-ribbon-core.ts';
import { restoreNoteToLastCommit } from './restore-note-to-git.ts';
import { EditableFileView, MarkdownView, Notice, TFile, type App, type Plugin, type WorkspaceLeaf } from 'obsidian';
import { loggedNotice } from './logged-notice.ts';
import { musicEdition } from './music-edition-selected.ts';
import { scoreClickPlays } from './score-click-policy.ts';
import { computeArrangementScoreViaEngine, computeCompositionScoreViaEngine, computePhraseScoreViaEngine, runCustomPythonViaEngine } from './phrase-engine.ts';
import { attachScoreArea, type ScoreArea } from './live-score-dom.ts';
import { messageDelivery } from './score-first-messages-core.ts';
import { SCORE_ZOOM_LEVELS, createZoomMemory } from './zoom-memory-core.ts';
import { isFileExistsError, type ScorePanelPlan } from './score-first-core.ts';
import { barsOfPayload, isPhrasePath } from './phrase-core.ts';
import { isArrangementPath } from './arrangement-core.ts';
import { COMPOSITION_VIEW_TYPE, compositionHeader, isCompositionPath, phraseDepsWithSources, produceComposition, readCompositionNote, FORGE_COMPOSITION_KEY, type CompositionParams, type CompositionShape } from './composition-core.ts';
import { COMPOSITION_INSPECTOR_HINT, COMPOSITION_BAR_ROLE, annotateCompositionPayload, barIdsPlayedFrom, barsPlayedFrom, compositionLineageOf, readCompositionLineage, type CompositionLineageBar } from './composition-nav-core.ts';
import { treeRows, treeText } from './composition-strip-core.ts';
import { mountNotebook, type NotebookDomPorts, type NotebookHandle } from './notebook-dom.ts';
import type { Selection } from './notebook-core.ts';
import { compositionSelectionChip } from './composition-notebook-core.ts';
import { paintSelectionTint } from './selection-tint-dom.ts';
import type { ProvenanceMap } from './provenance-core.ts';
import { mountCompositionStrip, type CompositionStrip } from './composition-strip-dom.ts';
import { NEW_COMPOSITION_COMMAND_ID, NEW_COMPOSITION_COMMAND_NAME, OPEN_COMPOSITION_COMMAND_ID, OPEN_COMPOSITION_COMMAND_NAME, createEmptyComposition, moveRoot, newCompositionAvailable, openCompositionAvailable } from './composition-flow-core.ts';
import { openNewNoteNameDialog } from './new-note-name-modal.ts';
import { MAKE_ROOT_COMMAND_ID, MAKE_ROOT_COMMAND_NAME, OPEN_PIECE_COMMAND_ID, OPEN_PIECE_COMMAND_NAME, makeRootAvailable, manyRootsMessage, noRootMessage, openPieceAvailable, rootOf, withRoot } from './composition-root-core.ts';
import type { CreatePorts } from './kit-arrangement-flow-core.ts';
import { litEvidence } from './structure-strip-core.ts';
import { isEmptyNote } from './empty-note-core.ts';
import { cacheWords, hasNoCacheFence } from './cache-fence-core.ts';
import { phraseNoteId } from './phrase-lineage-core.ts';
import { pinnedNoteFor, type PinnedNote } from './linked-panes-core.ts';
import type { PhraseStructureHooks } from './phrase-view.ts';

export class CompositionView extends EditableFileView {
  private area: ScoreArea | null = null;
  private strip: CompositionStrip | null = null;
  private headerEl: HTMLElement | null = null;
  private readonly zoom = createZoomMemory(SCORE_ZOOM_LEVELS, 1.0);
  private disposed = false;
  /** What the Score on screen is made of: the engine's lineage (which section and which bar of its note made each bar) and the sections. */
  private lineage: CompositionLineageBar[] | null = null;
  private params: CompositionParams | null = null;
  private shape: CompositionShape | null = null;
  /** The note the pair's notes pane shows (a chip clicked, a link followed), or null: the bars it played stay lit until the next navigation, across redraws. */
  private notesNote: string | null = null;
  private stopListening: (() => void) | null = null;
  /** 2026-11-05-1183 (M17c): the notebook below the Score (the phrase tabs' own component, with the composition's selection source), and the bars it has selected, tinted on the Score. Present only when the plugin hands the view `notebookFor`. */
  private notebook: NotebookHandle | null = null;
  private selectedBars: ReadonlySet<number> = new Set();
  private tintHost: HTMLElement | null = null;
  private tintMap: ProvenanceMap | null = null;

  /** `structure` sends a chip click to the notes pane of this tab's pair (the hooks of a phrase tab), `openNote` opens the note when there is no pair; `onPin` is told the note that made the bar the person pinned (or null: let go). */
  constructor(leaf: WorkspaceLeaf, private readonly plan: ScorePanelPlan, private readonly structure?: PhraseStructureHooks, private readonly openNote?: (noteId: string) => void, private readonly onPin?: (leaf: WorkspaceLeaf, pin: PinnedNote | null) => void, private readonly notebookFor?: (file: TFile, chip: (selection: Selection) => string | null) => NotebookDomPorts, private readonly onJson?: (leaf: WorkspaceLeaf, path: string) => void, private readonly prepare?: (file: TFile) => Promise<void>) {
    super(leaf);
    addHeaderAction(this, 'file-text', 'Open as Forge note', () => { void this.openAsJson(); });        // 2026-11-03-1155-92 (R5): the note's own text, said in the product's words (the id and the marks keep their names)
    addHeaderAction(this, 'history', 'Restore to last commit', () => { void restoreNoteToLastCommit(this.app, this.file); });        // 2026-11-03-1155-92 (R4): the same action, icon, title, confirm and hold as the text view and the Beat Box (added after the other: it renders to its left)
    addForgeAction(this);        // 2026-11-23-1023: the Forge button, always there (music edition)
  }

  getViewType(): string { return COMPOSITION_VIEW_TYPE; }
  getIcon(): string { return 'music'; }

  async onOpen(): Promise<void> {
    await super.onOpen();
    this.contentEl.addClass('forge-composition-view');
    // A composition is made of phrases, arrangements, other compositions and (through them) bars and kits: any of them changing, or the composition's own note, redraws the Score.
    this.registerEvent(this.app.vault.on('modify', (f) => { this.noteChanged(f.path); }));
    this.registerEvent(this.app.vault.on('delete', (f) => { this.noteChanged(f.path); }));
    // cells are made and unmade in notebook/ (and the transform phrases they own in phrases/): the notebook lists them again, as a phrase tab's does
    const cellsChanged = (f: { path: string }) => { if (f.path.startsWith('notebook/') || f.path.startsWith('phrases/')) void this.notebook?.refresh(); };
    this.registerEvent(this.app.vault.on('create', cellsChanged));
    this.registerEvent(this.app.vault.on('delete', cellsChanged));
    this.registerEvent(this.app.vault.on('rename', cellsChanged));
    // 2026-11-19-0990: the note of THIS tab was renamed (by hand, in the file list): the Score area, the inspector and the title were made with the name the note had when the tab opened (the title of the engine's request, the id the bars' lineage names),
    // so the tab is mounted again for the new name, as a phrase tab's `renamed` does. It writes nothing.
    this.registerEvent(this.app.vault.on('rename', (f) => { if (this.file && f.path === this.file.path && this.mounted !== null && this.mounted !== f.path) void this.mount(this.file, false); }));
  }

  /** The path this tab last mounted for (a rename moves the note under the tab without the tab being told by the host). */
  private mounted: string | null = null;

  async onLoadFile(file: TFile): Promise<void> {
    await super.onLoadFile(file);
    await this.mount(file, true);
  }

  private async mount(file: TFile, repair: boolean): Promise<void> {
    this.release();
    this.disposed = false;
    this.mounted = file.path;
    if (repair && this.prepare) { try { await this.prepare(file); } catch (e) { console.error('CompositionView.onLoadFile: the note could not be prepared for its Score', e); } }       // 2026-11-19-0990: a note with no json cache gets it computed before it is drawn
    const text = await this.readText(file);
    this.headerEl = this.contentEl.createDiv({ cls: 'forge-composition-header', text: this.headerText(file, text, null) });
    if (this.structure && this.openNote) {
      const leaf = this.leaf, structure = this.structure, openNote = this.openNote;
      // hovering a chip lights the bars that note plays in the Score; with nothing hovered, the bars of the note the notes pane shows stay lit (a chip clicked, a link followed)
      // 2026-11-15-2101: with the source chips off the strip is built and wired in a detached holder (hover and click still run), never put on the page
      this.strip = mountCompositionStrip(uiFlags().showSourceChips ? this.contentEl : this.contentEl.ownerDocument.createElement('div'), {
        onClick: (row) => { void structure.goto(leaf, row.noteId).catch(() => false).then((handled) => { if (!handled) openNote(row.noteId); }); },
        onHover: (row) => { this.light(row ? barIdsPlayedFrom(this.lineage ?? [], row.noteId) : this.litByNotes()); },
      });
      this.stopListening = structure.onNotesNavigated(leaf, (notesPath) => {
        const noteId = notesPath.replace(/\.md$/, '');
        this.notesNote = noteId;
        this.light(this.litByNotes());
        this.strip?.emphasise([noteId]);
        console.info(litEvidence(notesPath, barsPlayedFrom(this.lineage ?? [], noteId)));
      });
      void this.showTree(text);
    }
    const readNote = async (p: string): Promise<string> => {
      const f = this.app.vault.getAbstractFileByPath(p);
      if (!(f instanceof TFile)) throw new Error('File not found');
      return this.app.vault.read(f);
    };
    const compositionNote = phraseNoteId(file.path);
    const computeArrangement = (data: Parameters<typeof computeArrangementScoreViaEngine>[0], t: string) => computeArrangementScoreViaEngine(data, t);
    const computeComposition = (data: Parameters<typeof computeCompositionScoreViaEngine>[0], t: string) => computeCompositionScoreViaEngine(data, t);
    const flags = uiFlags();                           // 2026-11-15-1217: the two switches, read when the tab mounts
    this.area = attachScoreArea(this.contentEl, this.plan, {
      showInspector: flags.showInspector,
      title: file.basename,
      first: true,                                      // 2026-11-03-1155-93 (R6): the Score is the first thing in the tab; the header and the tree go under it
      // a click on a bar pins it (the inspector shared with the phrase tabs, with the opt-in flags a score-first surface sets: P3), and the notes pane follows. Only with the hooks a pair needs.
      inspector: this.openNote ? {
        noteId: compositionNote,
        openNote: this.openNote,
        annotate: (_note, payload) => annotateCompositionPayload(compositionNote, payload),
        lineage: compositionLineageOf,
        hint: COMPOSITION_INSPECTOR_HINT,
        order: (map) => Object.keys(map).filter((id) => map[id].role === COMPOSITION_BAR_ROLE).sort((x, y) => Number(map[x].params.bar) - Number(map[y].params.bar)),
        enlargeTargets: null,                          // no hit rectangle: it would sit over the noteheads and take the Score's click; a click on any drawn part of a bar selects the BAR
        pointRoles: [COMPOSITION_BAR_ROLE],            // ... and so does a click on the unpainted part of a bar: the bar's box decides
        trace: (line) => { console.info(line); },
        pinLabel: (id, prov) => (typeof prov.params.bar === 'number' ? `bar ${prov.params.bar}` : id),
        previewOnHover: true,
        releaseOnEscapeFrom: this.contentEl,
        keepPinOnControls: true,
        copyClick: linkClickPort(() => this.file?.path),          // 2026-11-23-1023 (Part B): the composer holds text: a click on a bar writes the link of the note it comes from
        band: true,
        kitNote: 'Kit view: not mapped for this composition (use the multi-staff view to inspect).',
        // M17c: the bars the notebook has selected are tinted on the Score (from the moment it is shown), a drag across bars selects them in the notebook and a Shift-click extends: only a tab that has a notebook (P3)
        ...(this.notebookFor ? {
          decorate: (host: HTMLElement, map: ProvenanceMap) => { this.tintHost = host; this.tintMap = map; paintSelectionTint(host, this.tintedIds(map)); },
          attached: (host: HTMLElement, map: ProvenanceMap) => { this.tintHost = host; this.tintMap = map; paintSelectionTint(host, this.tintedIds(map)); },
          selectBars: { onRange: (a: number, b: number) => { this.notebook?.selectRange(a, b); }, onRangeEnd: () => { this.notebook?.reveal(); }, onShiftClick: (n: number) => { this.notebook?.extendTo(n); } },
        } : {}),
        onPinned: (e) => {
          const pin = e ? pinnedNoteFor(e.prov) : null;
          this.onPin?.(this.leaf, pin);
          this.strip?.emphasise(pin ? [pin.noteId] : null);
        },
      } : undefined,
      onShown: () => { this.light(this.litByNotes()); },
      renderInto: (host, payload) => musicEdition.renderTaggedMusicXML(host, payload, file.basename, { clickToPlay: scoreClickPlays, compact: true, zoom: this.zoom, trace: (line) => console.info(line) }),
      stopPlayers: (host) => musicEdition.stopPlayers(host, (m, e) => console.error(m, e)),
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (h) => window.clearTimeout(h as number),
      now: () => performance.now(),
      onTiming: (t) => console.debug(`Forge: composition score ${t.outcome} in ${Math.round(t.totalMs)} ms (engine ${Math.round(t.engineMs)} ms)`),
      messages: messageDelivery,
      // the composition note's text in, the Score of the whole piece out: every section's note is read fresh by the producer and drawn by the code that draws it
      produce: async (note, title) => {
        const out = await produceComposition({
          phrases: phraseDepsWithSources({ readNote, compute: (data, params, t) => computePhraseScoreViaEngine(data, params, t), runCustom: (python, name, limitS) => runCustomPythonViaEngine(python, name, limitS) }, { computeArrangement, computeComposition }),
          compute: computeComposition,
          computeArrangement,
        }, note as string | { unreadable: string }, title);
        if (out.kind === 'score' && !this.disposed) this.scoreShown(file, note, out.payload);
        return out;
      },
    });
    // 2026-11-05-1183 (M17c): the notebook below the Score and the tree - the same component as a phrase tab's. Its bars are the composition's own, 1..N across the piece, and its chip names the section a bar belongs to.
    if (this.notebookFor) {
      const told = this.notebookFor(file, (s) => compositionSelectionChip(s, this.shape?.sections ?? []));
      this.notebook = mountNotebook(flags.showLegacyControllers ? this.contentEl : this.contentEl.ownerDocument.createElement('div'), {      // the notebook INPUTS (a typed request, the cells): detached with the legacy controllers off
        ...told,
        chip: (s) => compositionSelectionChip(s, this.shape?.sections ?? []),
        onSelection: (sel) => { this.selectedBars = new Set(sel.bars); if (this.tintHost && this.tintHost.isConnected !== false) paintSelectionTint(this.tintHost, this.tintMap ? this.tintedIds(this.tintMap) : []); told.onSelection?.(sel); },
      });
      void this.notebook.refresh();
    }
    this.area?.showNow(text);
  }

  /** The ids of the Score's bars the notebook has selected (the inspector's own repaint draws the tint, so a redrawn engraving has it again). */
  private tintedIds(map: ProvenanceMap): string[] {
    return Object.keys(map).filter((id) => map[id].role === COMPOSITION_BAR_ROLE && typeof map[id].params.bar === 'number' && this.selectedBars.has(map[id].params.bar as number));
  }

  async onUnloadFile(file: TFile): Promise<void> {
    this.release();
    await super.onUnloadFile(file);
  }

  async onClose(): Promise<void> {
    this.release();
    await super.onClose();
  }

  /** Silence any score playback in this view (close, plugin unload). */
  stopAudio(): void { musicEdition.stopPlayers(this.contentEl, (m, e) => console.error(m, e)); }

  private async readText(file: TFile): Promise<string | { unreadable: string }> {
    try { return await this.app.vault.read(file); } catch (e) { return { unreadable: (e as Error)?.message ?? String(e) }; }
  }

  private headerText(file: TFile, text: string | { unreadable: string }, bars: ReturnType<typeof barsOfPayload>): string {
    if (typeof text !== 'string') return `${file.basename}: the note could not be read (${text.unreadable}).`;
    if (isEmptyNote(text)) return '';                       // 2026-11-19-0960: a new note has no sentence yet: the header says nothing
    const read = readCompositionNote(text);
    if (hasNoCacheFence(text)) return '';                   // 2026-11-19-0990: no json fence is a valid, empty note
    return read.ok === false ? `${file.basename}: ${cacheWords(read.message)}` : `${file.basename} — ${compositionHeader(read.value, bars)}`;
  }

  /** 2026-11-03-1155-92 (R4): "Restore to last commit" has put the committed text on disk: redraw from it now. */
  reloadAfterRestore(): void { if (this.file) this.noteChanged(this.file.path); }

  private noteChanged(path: string): void {
    const mine = this.file?.path;
    if (!mine || this.disposed || !this.area) return;
    if (path === mine || isCompositionPath(path) || isArrangementPath(path) || isPhrasePath(path) || path.startsWith('bars/') || path.startsWith('kits/')) {
      void this.readText(this.file!).then((text) => { if (!this.disposed) { void this.showTree(text); this.area?.update(text); } });
    }
  }

  /** The tree of the strip: the sections, and the sections of a composition a section plays (read now: one level). */
  private async showTree(text: string | { unreadable: string }): Promise<void> {
    const read = typeof text === 'string' ? readCompositionNote(text) : null;
    this.params = read !== null && read.ok ? read.value : null;
    if (this.params === null) { this.strip?.show([]); return; }
    const inner: Record<string, CompositionParams | undefined> = {};
    for (const s of this.params.sections) {
      if (!s.source.startsWith('compositions/') || s.source in inner) continue;
      const f = this.app.vault.getAbstractFileByPath(`${s.source}.md`);
      const r = f instanceof TFile ? readCompositionNote(await this.app.vault.read(f).catch(() => '')) : null;
      inner[s.source] = r !== null && r.ok ? r.value : undefined;
    }
    if (this.disposed) return;
    const rows = treeRows(this.params, this.shape, inner);
    this.strip?.show(rows);
    this.strip?.emphasise(this.notesNote === null ? null : [this.notesNote]);
    console.info(`[forge-composition] tree of ${this.file?.path ?? '?'}\n${treeText(rows)}`);
  }

  /** The Score is on screen: keep its lineage and shape (the lighting and the tree need them), say "<N> sections, <B> bars, <t> min" in the header, and draw the tree again with the bars each section covers. */
  private scoreShown(file: TFile, note: unknown, payload: Record<string, unknown>): void {
    const bars = barsOfPayload(payload);
    if (bars !== null) this.notebook?.setScore({ count: bars.length, rows: Array.from(new Set(bars.flatMap((b) => Object.keys(b.channels ?? {})))) });     // 2026-11-24-1031: a melody bar has no channel rows. M17c: how many bars the Score has and the rows they have
    const l = bars === null ? null : readCompositionLineage(payload.composition_lineage, bars.length);
    this.lineage = l === null || typeof l === 'string' ? null : l;
    const s = payload[FORGE_COMPOSITION_KEY];
    this.shape = typeof s === 'object' && s !== null ? (s as CompositionShape) : null;
    this.headerEl?.setText(this.headerText(file, note as string | { unreadable: string }, bars));
    if (typeof note === 'string') void this.showTree(note);
  }

  /** The bars the note in the notes pane plays (the Score lights them). */
  private litByNotes(): string[] { return this.notesNote === null ? [] : barIdsPlayedFrom(this.lineage ?? [], this.notesNote); }

  /** Light these bars of the Score (none = clear). */
  private light(ids: readonly string[]): void { this.area?.lightAll([...ids]); }

  private release(): void {
    this.disposed = true;
    this.headerEl = null;
    this.stopAudio();
    this.area?.dispose();
    this.area = null;
    this.strip?.dispose();
    this.strip = null;
    this.stopListening?.();
    this.stopListening = null;
    this.notebook?.dispose();
    this.notebook = null;
    this.selectedBars = new Set(); this.tintHost = null; this.tintMap = null;       // the notebook mounts again empty
    this.lineage = null; this.params = null; this.shape = null; this.notesNote = null;
    this.contentEl.empty();
  }

  /** The same leaf, the note's own text. */
  private async openAsJson(): Promise<void> {
    const file = this.file;
    if (!file) return;
    this.onJson?.(this.leaf, file.path);                      // 2026-11-19-0990: the person's choice is a mark on this leaf, or the router would bring the Score straight back
    await this.leaf.setViewState({ type: 'markdown', active: true, state: { file: file.path } });
  }
}

/** Open a composition note as a Score: a tab already showing it is reused, else a new tab. Returns the leaf. */
export async function openComposition(app: App, file: TFile): Promise<WorkspaceLeaf> {
  for (const leaf of app.workspace.getLeavesOfType(COMPOSITION_VIEW_TYPE)) {
    if (leaf.view instanceof CompositionView && leaf.view.file?.path === file.path) { app.workspace.revealLeaf(leaf); return leaf; }
  }
  const leaf = app.workspace.getLeaf(true);
  await leaf.setViewState({ type: COMPOSITION_VIEW_TYPE, active: true, state: { file: file.path } });
  app.workspace.revealLeaf(leaf);
  return leaf;
}

export interface CompositionsOptions {
  plan: ScorePanelPlan;
  /** The live answer to "is this vault score-first": asked each time a command is offered, so a forge.toml that stops declaring the profile turns the commands off at once. */
  scoreFirst(): boolean;
  /** The strip's hooks (the same as a phrase tab's) and the opener for a chip when the tab has no pair. */
  structure: PhraseStructureHooks;
  openNote(noteId: string): void;
  /** The note that made the bar pinned in a composition's Score (null = let go), for the notes pane of its pair: the same hook a phrase tab has. */
  onPin(leaf: WorkspaceLeaf, pin: PinnedNote | null): void;
  /** Open the notes pane beside this composition's Score ("Open the piece" opens the Score with its notes, like any phrase). Absent = the Score alone. */
  pair?(leaf: WorkspaceLeaf, file: TFile): Promise<void>;
  /** 2026-10-31-1135 (CCQA smoke 10, B1/B4): the seam "New composition" uses, as the sentence dialog's does (1110). `origin` is the SCORE leaf of the pair the person started from (null = no pair); it is read when the dialog opens,
   *  before any await (L59). `openIn` opens the new composition as the Score in that very leaf and moves the pair's notes pane to its note; false = the pair is gone since, and the caller opens the pair the ordinary way. */
  newCompositionPair?: { origin(): WorkspaceLeaf | null; openIn(origin: WorkspaceLeaf, file: TFile): Promise<boolean> };
  /** 2026-11-05-1183 (M17c): the vault side of the notebook below a composition's Score (the ports of the phrase tabs' notebook, with the composition as the source and the composition's own chip text). Absent = the tab is exactly what it was. */
  notebookFor?: (file: TFile, chip: (selection: Selection) => string | null) => NotebookDomPorts;
  /** 2026-11-19-0990: "Open as Forge note" was pressed on this tab: the leaf stays on the note's text (a mark the default-view router honours). */
  onJson?: (leaf: WorkspaceLeaf, path: string) => void;
  /** 2026-11-19-0990: called with the note before the tab draws it (a note with no json cache gets its cache computed: note-open-repair-core.ts). */
  prepare?: (file: TFile) => Promise<void>;
}

/** The composition tab IN this leaf (the Score of a pair already open is replaced by the new piece's, never a third pane): the composition counterpart of openPhraseInLeaf. */
export async function openCompositionInLeaf(app: App, leaf: WorkspaceLeaf, file: TFile): Promise<void> {
  await leaf.setViewState({ type: COMPOSITION_VIEW_TYPE, active: true, state: { file: file.path } });
  app.workspace.revealLeaf(leaf);
}

export function registerCompositions(plugin: Plugin, opts: CompositionsOptions): void {
  const app = plugin.app;
  plugin.registerView(COMPOSITION_VIEW_TYPE, (leaf) => new CompositionView(leaf, opts.plan, opts.structure, opts.openNote, opts.onPin, opts.notebookFor, opts.onJson, opts.prepare));

  const compositionFiles = (): TFile[] => app.vault.getFiles().filter((f) => isCompositionPath(f.path));
  const readAll = async (): Promise<Array<{ path: string; text: string }>> => Promise.all(compositionFiles().map(async (f) => ({ path: f.path, text: await app.vault.read(f) })));

  /** The root mark moves to `target` (every other composition loses it); only the notes that change are written. */
  const makeRoot = async (target: string): Promise<void> => {
    for (const { path } of moveRoot(await readAll(), target)) {
      const f = app.vault.getAbstractFileByPath(path);
      if (f instanceof TFile) await app.vault.process(f, (current) => withRoot(current, path === target));
    }
  };

  const ports = (open: (file: TFile) => Promise<void>): CreatePorts<TFile> => ({
    folderExists: (folder) => app.vault.getAbstractFileByPath(folder) !== null,
    createFolder: async (folder) => { await app.vault.createFolder(folder); },
    exists: (p) => app.vault.getAbstractFileByPath(p) !== null,
    create: (p, content) => app.vault.create(p, content),
    open,
    notify: (message) => { loggedNotice(message); },
    trace: (line) => { console.info(line); },
    isAlreadyExists: isFileExistsError,
  });

  plugin.addCommand({
    id: NEW_COMPOSITION_COMMAND_ID,
    name: NEW_COMPOSITION_COMMAND_NAME,
    icon: ICON_COMPOSITION,
    checkCallback: (checking: boolean) => {
      if (!newCompositionAvailable({ scoreFirst: opts.scoreFirst() })) return false;
      if (!checking) {
        // 2026-10-31-1135 (smoke 10, B1/B4): the composition is the root of the piece, so it is always opened WITH its notes: the pair the person started from follows to the new note (the Score takes its leaf), and with no pair
        // the notes pane opens beside the new Score ('Open Score with notes'). `origin` is read now, before any await.
        const origin = opts.newCompositionPair?.origin() ?? null;          // read now, before the name dialog opens (L59: the pair the person started from)
        // 2026-11-19-0991: the NAME is asked first (a dialog: nothing is made until a valid name is confirmed; Esc and Cancel make nothing). Then 2026-11-19-0960's flow: an EMPTY composition, opened at once, its first sentence makes the sections.
        // The first composition of a vault is the root of its piece (`root: true`, whatever it is called: the mark is a frontmatter line, not a name), decided when the name is confirmed.
        openNewNoteNameDialog(app, 'composition', async (name, beforeOpen) => {
          const compPorts = ports(async (file) => {
            beforeOpen();                                                  // the dialog closes first, so it cannot take the focus back from the composer the new note opens with
            let followed = false;
            if (origin !== null && opts.newCompositionPair) {
              try { followed = await opts.newCompositionPair.openIn(origin, file); } catch (e) { console.error('New composition: the pair could not follow the new composition', e); }
            }
            if (followed) return;
            const leaf = await openComposition(app, file);
            try { await opts.pair?.(leaf, file); } catch (e) { console.error('New composition: the notes pane could not be opened', e); }          // the composition is made and open: a pane that will not open is not a failure of Create
          });
          try {
            return await createEmptyComposition(compPorts, { root: rootOf(await readAll()).kind === 'none', name });
          } catch (e) {
            console.error('New composition failed', e);
            const message = `New composition failed: ${(e as Error)?.message ?? e}`;
            loggedNotice(message);
            return { ok: false, message };
          }
        });
      }
      return true;
    },
  });

  plugin.addCommand({
    id: OPEN_COMPOSITION_COMMAND_ID,
    name: OPEN_COMPOSITION_COMMAND_NAME,
    checkCallback: (checking: boolean) => {
      const active = app.workspace.getActiveViewOfType(MarkdownView)?.file ?? app.workspace.getActiveFile();
      if (!openCompositionAvailable({ scoreFirst: opts.scoreFirst(), activePath: active?.path ?? null }) || !(active instanceof TFile) || !isCompositionPath(active.path)) return false;
      if (!checking) {
        openComposition(app, active).then(async (leaf) => { await opts.pair?.(leaf, active); }).catch((e) => {
          console.error('Open composition as Score failed', e);
          loggedNotice(`${OPEN_COMPOSITION_COMMAND_NAME} failed: ${(e as Error)?.message ?? e}`);
        });
      }
      return true;
    },
  });

  plugin.addCommand({
    id: OPEN_PIECE_COMMAND_ID,
    name: OPEN_PIECE_COMMAND_NAME,
    checkCallback: (checking: boolean) => {
      if (!openPieceAvailable({ scoreFirst: opts.scoreFirst(), compositionCount: compositionFiles().length })) return false;
      if (!checking) {
        void (async () => {
          const answer = rootOf(await readAll());
          if (answer.kind === 'none') { loggedNotice(noRootMessage); return; }
          if (answer.kind === 'many') { loggedNotice(manyRootsMessage(answer.paths)); return; }
          const file = app.vault.getAbstractFileByPath(answer.path);
          if (!(file instanceof TFile)) { loggedNotice(noRootMessage); return; }
          const leaf = await openComposition(app, file);
          await opts.pair?.(leaf, file);
        })().catch((e) => {
          console.error('Open the piece failed', e);
          loggedNotice(`${OPEN_PIECE_COMMAND_NAME} failed: ${(e as Error)?.message ?? e}`);
        });
      }
      return true;
    },
  });

  plugin.addCommand({
    id: MAKE_ROOT_COMMAND_ID,
    name: MAKE_ROOT_COMMAND_NAME,
    checkCallback: (checking: boolean) => {
      const active = app.workspace.getActiveViewOfType(CompositionView)?.file ?? app.workspace.getActiveViewOfType(MarkdownView)?.file ?? app.workspace.getActiveFile();
      if (!makeRootAvailable({ scoreFirst: opts.scoreFirst(), activePath: active?.path ?? null }) || !(active instanceof TFile)) return false;
      if (!checking) {
        makeRoot(active.path).then(() => { loggedNotice(`${active.basename} is now the root of the piece.`); console.info(`[forge-composition] root ${active.path}`); }).catch((e) => {
          console.error('Make this composition the root failed', e);
          loggedNotice(`${MAKE_ROOT_COMMAND_NAME} failed: ${(e as Error)?.message ?? e}`);
        });
      }
      return true;
    },
  });
}
