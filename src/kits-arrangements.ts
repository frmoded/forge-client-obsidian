// score_first M10 slice 1 (drain 2026-10-29-0820, design 4.10) - the Obsidian-coupled half of kits and arrangements: the arrangement tab (a Score drawn by the code that draws every phrase, nothing else on it), the two dialogs' Modal frames, and the commands **New kit**,
// **New arrangement** and **Open arrangement as Score**. The decisions are in kit-core.ts / arrangement-core.ts / kit-arrangement-flow-core.ts, the dialogs' DOM in kit-dom.ts / arrangement-dom.ts, all unit-tested without Obsidian. Registered ONLY in a score-first vault
// (score-first.ts calls this after its gate; the commands also ask the live answer when offered), so no other vault gets a command, a view or a byte of this (P3). 2026-10-29-0910: the tab's one write is the row of controls per kit (Mute, Solo, volume), which edits the note through the builders New arrangement uses. An arrangement is otherwise edited as its note.
import { addHeaderAction } from './sr-label-core.ts';
import { addForgeAction } from './forge-button-core.ts';
import { linkClickPort } from './bar-selection-bus.ts';
import { uiFlags } from './ui-flags-core.ts';
import { ICON_ARRANGEMENT } from './music-ribbon-core.ts';
import { restoreNoteToLastCommit } from './restore-note-to-git.ts';
import { handEditRefused, handEditStatusSettled } from './hand-edit-refusal-core.ts';
import { EditableFileView, MarkdownView, Modal, Notice, TFile, type App, type Plugin, type WorkspaceLeaf } from 'obsidian';
import { loggedNotice } from './logged-notice.ts';
import { musicEdition } from './music-edition-selected.ts';
import { scoreClickPlays } from './score-click-policy.ts';
import { computeArrangementScoreViaEngine, computeCompositionScoreViaEngine, computePhraseScoreViaEngine, runCustomPythonViaEngine } from './phrase-engine.ts';
import { phraseDepsWithSources } from './composition-core.ts';
import { isPhrasePath } from './phrase-core.ts';
import { attachScoreArea, type ScoreArea } from './live-score-dom.ts';
import { messageDelivery } from './score-first-messages-core.ts';
import { SCORE_ZOOM_LEVELS, createZoomMemory } from './zoom-memory-core.ts';
import { isFileExistsError, type ScorePanelPlan } from './score-first-core.ts';
import { ALL_MUTED, ARRANGEMENT_VIEW_TYPE, applySettingsPatches, arrangementDescription, isArrangementPath, nothingPlays, produceArrangement, readArrangementNote, tempoRangeOf } from './arrangement-core.ts';
import { ARRANGEMENT_INSPECTOR_HINT, ARRANGEMENT_ROW_ROLE, annotateArrangementPayload, arrangementLineageOf, chipsOfRow, pinStatusLine, readLineage, rowIdsPlayedBy, barsPlayedBy, type LineageBar } from './arrangement-nav-core.ts';
import { ensureArrangementRows } from './arrangement-rows-dom.ts';
import { litEvidence } from './structure-strip-core.ts';
import { phraseNoteId } from './phrase-lineage-core.ts';
import { pinnedNoteFor, type PinnedNote } from './linked-panes-core.ts';
import type { ProvenanceMap } from './provenance-core.ts';
import { barsOfPayload } from './phrase-core.ts';
import { isKitPath } from './kit-core.ts';
import { openNewNoteNameDialog } from './new-note-name-modal.ts';
import { NEW_ARRANGEMENT_COMMAND_ID, NEW_ARRANGEMENT_COMMAND_NAME, NEW_KIT_COMMAND_ID, NEW_KIT_COMMAND_NAME, OPEN_ARRANGEMENT_COMMAND_ID, OPEN_ARRANGEMENT_COMMAND_NAME, createEmptyArrangement, createKit, newArrangementAvailable, newKitAvailable, openArrangementAvailable, type CreatePorts } from './kit-arrangement-flow-core.ts';
import { mountKitDialog } from './kit-dom.ts';
import { mountArrangementStrip, type ArrangementStrip } from './arrangement-strip-dom.ts';
import { setControlsOff } from './custom-controls-off-dom.ts';
import { isCustomNote } from './phrase-notes-core.ts';
import { isEmptyNote } from './empty-note-core.ts';
import { cacheWords, hasNoCacheFence } from './cache-fence-core.ts';
import { mountArrangementControls, type ArrangementControls } from './arrangement-controls-dom.ts';
import type { PhraseStructureHooks } from './phrase-view.ts';

const stripLinks = (s: string): string => s.replace(/\[\[([^\]]+)\]\]/g, '$1');

export class ArrangementView extends EditableFileView {
  private area: ScoreArea | null = null;
  private strip: ArrangementStrip | null = null;
  private controls: ArrangementControls | null = null;
  private headerEl: HTMLElement | null = null;
  private pinEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private readonly zoom = createZoomMemory(SCORE_ZOOM_LEVELS, 1.0);
  private disposed = false;
  /** 2026-10-30-1000 (slice 3): what the Score on screen is made of - the engine's lineage (which kit and phrase played each row of each bar), the rows the inspector can pin, the rows the notes pane's note lit, and the way to stop hearing the pane. */
  private lineage: LineageBar[] | null = null;
  private rows: ProvenanceMap = {};
  /** The note the pair's notes pane shows (a chip clicked, a link followed), or null: the rows of what it played stay lit until the next navigation, across redraws. */
  private notesNote: string | null = null;
  private stopListening: (() => void) | null = null;
  /** 2026-10-31-1110: the note text the sentence above the strip was last written from, and the bpm range of the last Score drawn (the engine's, which the note cannot hold). */
  private shownText: string | { unreadable: string } | null = null;
  private tempo: { from: number; to: number } | null = null;

  /** 2026-10-29-0830: `structure` sends a chip click to the notes pane of this tab's pair (the hooks of a phrase tab), `openNote` opens the note when there is no pair. Absent = no strip. 2026-10-30-1000: `onPin` is told the note
   *  that made the row the person pinned (or null: let go), for the notes pane beside this Score, exactly as a phrase tab's. */
  constructor(leaf: WorkspaceLeaf, private readonly plan: ScorePanelPlan, private readonly structure?: PhraseStructureHooks, private readonly openNote?: (noteId: string) => void, private readonly onPin?: (leaf: WorkspaceLeaf, pin: PinnedNote | null) => void, private readonly onJson?: (leaf: WorkspaceLeaf, path: string) => void, private readonly prepare?: (file: TFile) => Promise<void>) {
    super(leaf);
    addHeaderAction(this, 'file-text', 'Open as Forge note', () => { void this.openAsJson(); });        // 2026-11-03-1155-92 (R5): the note's own text, said in the product's words (the id and the marks keep their names)
    addHeaderAction(this, 'history', 'Restore to last commit', () => { void restoreNoteToLastCommit(this.app, this.file); });        // 2026-11-03-1155-92 (R4): the same action, icon, title, confirm and hold as the text view and the Beat Box (added after the other: it renders to its left)
    addForgeAction(this);        // 2026-11-23-1023: the Forge button, always there (music edition)
  }

  getViewType(): string { return ARRANGEMENT_VIEW_TYPE; }
  getIcon(): string { return 'music'; }

  async onOpen(): Promise<void> {
    await super.onOpen();
    this.contentEl.addClass('forge-arrangement-view');
    // An arrangement is made of kits, phrases and (through the phrases) bars: any of them changing, or the arrangement's own note, redraws the Score.
    this.registerEvent(this.app.vault.on('modify', (f) => { this.noteChanged(f.path); }));
    this.registerEvent(this.app.vault.on('delete', (f) => { this.noteChanged(f.path); }));
    // 2026-11-19-0990: the note of THIS tab was renamed (by hand, in the file list): the Score area, the inspector and the title were made with the name the note had when the tab opened (the title of the engine's request, the id the rows' lineage names),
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
    if (repair && this.prepare) { try { await this.prepare(file); } catch (e) { console.error('ArrangementView.onLoadFile: the note could not be prepared for its Score', e); } }       // 2026-11-19-0990: a note with no json cache gets it computed before it is drawn
    const text = await this.readText(file);
    this.headerEl = this.contentEl.createDiv({ cls: 'forge-arrangement-header' });
    this.paintHeader(text);
    this.pinEl = this.contentEl.createDiv({ cls: 'forge-arrangement-pin' });          // 2026-10-31-1110: which kit's row is pinned and which note the notes pane shows (empty = nothing pinned)
    // 2026-10-31-1135 (CCQA smoke 10, C2): the line is always IN the layout with its one line of height reserved (styles.css), empty or not - it used to be display:none until a row was pinned, and everything below jumped ~10 px when it appeared
    if (this.structure && this.openNote) {
      const leaf = this.leaf, structure = this.structure, openNote = this.openNote;
      // 2026-10-30-1000: hovering a chip lights the rows of that kit or phrase in the Score; with nothing hovered, the rows of the note the notes pane shows stay lit (a chip clicked, a link followed)
      // 2026-11-15-2101: with the source chips off the strip is built and wired in a detached holder (hover and click still run), never put on the page
      this.strip = mountArrangementStrip(uiFlags().showSourceChips ? this.contentEl : this.contentEl.ownerDocument.createElement('div'), { goto: (noteId) => structure.goto(leaf, noteId), openNote, onHover: (chip) => { this.light(chip ? rowIdsPlayedBy(this.lineage ?? [], chip.noteId) : this.litByNotes()); } });
      this.strip.show(text);
      this.stopListening = structure.onNotesNavigated(leaf, (notesPath) => {
        const noteId = notesPath.replace(/\.md$/, '');
        this.notesNote = noteId;
        this.light(this.litByNotes());
        console.info(litEvidence(notesPath, barsPlayedBy(this.lineage ?? [], noteId)));
      });
    }
    // the row per kit sits under the strip (2026-11-03-1155-93: all of it under the Score, which is first); a change goes out as one batch after a quiet moment and is written to the note (writeSettings), which redraws everything below
    const flags = uiFlags();                           // 2026-11-15-1217: the two switches, read when the tab mounts
    // the row per kit INPUTS (kit, volume, mute, solo): with the legacy controllers off it is built and wired in a detached holder, never put on the page
    this.controls = mountArrangementControls(flags.showLegacyControllers ? this.contentEl : this.contentEl.ownerDocument.createElement('div'), { commit: (patches) => { void this.writeSettings(patches); }, trace: (line) => { console.info(line); }, setTimer: (fn, ms) => window.setTimeout(fn, ms), clearTimer: (h) => window.clearTimeout(h as number) });
    this.statusEl = this.contentEl.createDiv({ cls: 'forge-phrase-status' });             // 2026-10-31-1120: a write the note refused says why here, as a phrase tab's strip does
    this.statusEl.setAttribute('role', 'status');
    this.showControls(text);
    const readNote = async (p: string): Promise<string> => {
      const f = this.app.vault.getAbstractFileByPath(p);
      if (!(f instanceof TFile)) throw new Error('File not found');
      return this.app.vault.read(f);
    };
    const arrangementNote = phraseNoteId(file.path);
    this.area = attachScoreArea(this.contentEl, this.plan, {
      showInspector: flags.showInspector,
      title: file.basename,
      first: true,                                      // 2026-11-03-1155-93 (R6): the Score is the first thing in the tab; the sentence, the pin line, the strip and the controls go under it
      markPending: true,                                // 2026-10-31-1110: a render takes seconds; the Score on screen is dimmed from the moment the note changes until the new one replaces it
      // 2026-10-30-1000 (slice 3): a click on a row of a bar pins it (the inspector shared with the phrase tabs, with the opt-in flags a score-first surface sets: P3), and the notes pane follows. Only with the hooks a pair needs.
      inspector: this.openNote ? {
        noteId: arrangementNote,
        openNote: this.openNote,
        annotate: (_note, payload) => { const r = annotateArrangementPayload(arrangementNote, payload); this.rows = r.map; return r; },
        lineage: arrangementLineageOf,
        hint: ARRANGEMENT_INSPECTOR_HINT,
        order: (map) => Object.keys(map),
        enlargeTargets: null,                          // the rows are drawn into the staves already; a rectangle over a notehead would take its click
        pointRoles: [ARRANGEMENT_ROW_ROLE],            // a click on a notehead or the unpainted part of a staff is decided by the row's box
        trace: (line) => { console.info(line); },
        pinLabel: (id, prov) => (prov.role === ARRANGEMENT_ROW_ROLE ? `bar ${String(prov.params.bar)}, ${String(prov.params.channel)}` : id),
        previewOnHover: true,
        releaseOnEscapeFrom: this.contentEl,           // Esc from the row of controls or the strip lets go too (score-first surfaces only: P3)
        keepPinOnControls: true,                       // the player and zoom buttons do not release the pin
        copyClick: linkClickPort(() => this.file?.path),          // 2026-11-23-1023 (Part B): the composer holds text: a click on a bar writes the link of the note it comes from
        band: true,
        decorate: (host, map) => { ensureArrangementRows(host, map); },      // a redrawn SVG (the Kit / multi-staff toggle) gets its rows again
        kitNote: 'Kit view: not mapped for this arrangement (use the multi-staff view to inspect).',
        onPinned: (e) => {
          const pin = e ? pinnedNoteFor(e.prov) : null;
          this.onPin?.(this.leaf, pin);
          this.strip?.emphasise(e ? chipsOfRow(e.prov) : null);
          this.paintPin(e ? pinStatusLine(e.prov) : null);
        },
      } : undefined,
      onShown: (host) => { ensureArrangementRows(host, this.rows); this.light(this.litByNotes()); },       // the rows are drawn into the SVG the moment it is shown, before the first click; what the notes pane's note played stays lit
      renderInto: (host, payload) => musicEdition.renderTaggedMusicXML(host, payload, file.basename, { clickToPlay: scoreClickPlays, compact: true, zoom: this.zoom, trace: (line) => console.info(line) }),
      stopPlayers: (host) => musicEdition.stopPlayers(host, (m, e) => console.error(m, e)),
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (h) => window.clearTimeout(h as number),
      now: () => performance.now(),
      onTiming: (t) => console.debug(`Forge: arrangement score ${t.outcome} in ${Math.round(t.totalMs)} ms (engine ${Math.round(t.engineMs)} ms)`),
      messages: messageDelivery,
      // the arrangement note's text in, the combined Score out: every kit and phrase is read fresh by the producer, each phrase drawn by the phrase code
      produce: async (note, title) => {
        const out = await produceArrangement({
          phrases: phraseDepsWithSources({ readNote, compute: (data, params, t) => computePhraseScoreViaEngine(data, params, t), runCustom: (python, name, limitS) => runCustomPythonViaEngine(python, name, limitS) }, { computeArrangement: (data, t) => computeArrangementScoreViaEngine(data, t), computeComposition: (data, t) => computeCompositionScoreViaEngine(data, t) }),      // 2026-10-30-1050 (M15b): a phrase it plays may be a transform of an arrangement
          compute: (data, t) => computeArrangementScoreViaEngine(data, t),
        }, note as string | { unreadable: string }, title);
        if (out.kind === 'score' && !this.disposed) { this.paintTempo(note, out.payload); this.keepLineage(out.payload); }
        return out;
      },
    });
    this.area?.showNow(text);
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

  private headerText(file: TFile, text: string | { unreadable: string }, tempo?: { from: number; to: number }): string {
    if (typeof text !== 'string') return `${file.basename}: the note could not be read (${text.unreadable}).`;
    if (isEmptyNote(text)) return '';                       // 2026-11-19-0960: a new note has no sentence yet: the header says nothing
    const read = readArrangementNote(text);
    if (hasNoCacheFence(text)) return '';                   // 2026-11-19-0990: no json fence is a valid, empty note
    return read.ok === false ? `${file.basename}: ${cacheWords(read.message)}` : stripLinks(arrangementDescription(file.basename, read.value, tempo));
  }

  /** 2026-10-31-1110 (CCQA smoke 9): THE one place the sentence above the strip is written. It is the CURRENT note's (settings, muted, solo), painted in the same step as the controls, whatever the Score is doing; the bpm range is
   *  the engine's, known only once a Score is drawn, so the last one stays until the next arrives. */
  private paintHeader(text: string | { unreadable: string }): void {
    const file = this.file;
    this.shownText = text;
    if (!this.headerEl || !file) return;
    this.headerEl.setText(this.headerText(file, text, this.tempo ?? undefined));
  }

  /** 2026-11-03-1155-92 (R4): "Restore to last commit" has put the committed text on disk: redraw from it now. */
  reloadAfterRestore(): void { if (this.file) this.noteChanged(this.file.path); }

  private noteChanged(path: string): void {
    const mine = this.file?.path;
    if (!mine || this.disposed || !this.area) return;
    if (path === mine || isKitPath(path) || isPhrasePath(path) || path.startsWith('bars/')) {
      void this.readText(this.file!).then((text) => {
        if (this.disposed) return;
        if (typeof text === 'string' && this.statusEl && handEditStatusSettled(this.statusEl.textContent ?? '', text)) this.statusEl.setText('');         // 2026-11-03-1155-8 (B): the refusal on the tab is not true any more
        this.paintHeader(text); this.showControls(text); this.strip?.show(text);
        // every kit muted is answered from the note alone: the message now, past the debounce and past a render still in flight
        const read = typeof text === 'string' ? readArrangementNote(text) : null;
        if (read !== null && read.ok && nothingPlays(read.value)) this.area?.refuse(text, ALL_MUTED); else this.area?.update(text);
      });
    }
  }

  private showControls(text: string | { unreadable: string }): void {
    const read = typeof text === 'string' ? readArrangementNote(text) : null;
    this.controls?.show(read !== null && read.ok ? read.value : null);
    if (this.controls) setControlsOff(this.controls.el, typeof text === 'string' && isCustomNote(text));       // 2026-11-03-1160 (c): a CUSTOM note's controls are off (the writes were refused with the banner sentence; now they are not offered)
  }

  private paintPin(text: string | null): void {
    if (!this.pinEl) return;
    this.pinEl.setText(text ?? '');                       // (never display:none: see the creation above)
  }

  /** The engine's lineage of the Score on screen, checked; a Score without a usable one has no lighting (the inspector says why it cannot be pinned). */
  private keepLineage(payload: Record<string, unknown>): void {
    const bars = barsOfPayload(payload);
    const l = bars === null ? null : readLineage(payload.arrangement_lineage, bars.length);
    this.lineage = l === null || typeof l === 'string' ? null : l;
  }

  /** The rows the note in the notes pane played (the Score lights them; a row that is not drawn lights nothing). */
  private litByNotes(): string[] { return this.notesNote === null ? [] : rowIdsPlayedBy(this.lineage ?? [], this.notesNote); }

  /** Light these rows of the Score (none = clear). */
  private light(ids: readonly string[]): void { this.area?.lightAll([...ids]); }

  /** The tab header, once the engine has drawn the Score: the Description with the bpm the arrangement plays at (the first bar's to the last bar's), which only the engine's bars know. */
  private paintTempo(note: unknown, payload: Record<string, unknown>): void {
    const bars = barsOfPayload(payload);
    this.tempo = bars === null ? null : tempoRangeOf(bars);
    if (note !== this.shownText) return;                // a render of an older note: the sentence on screen is the newer note's, and its own render paints the bpm
    this.paintHeader(this.shownText);
  }

  /** The controls' write: the changes, applied to the CURRENT text of the note in one atomic read-modify-write (the vault's `modify` then redraws this tab). The file is captured before the await (L59). */
  async writeSettings(patches: Array<[number, { mute?: boolean; solo?: boolean; volume?: number }]>): Promise<void> {
    const file = this.file;
    if (!file || this.disposed || patches.length === 0) return;
    let refused: string | null = null;
    try {
      await this.app.vault.process(file, (current) => {
        const w = applySettingsPatches(current, file.basename, patches);
        if (w.ok === false) { refused = w.message; return current; }
        return w.changed ? w.text : current;
      });
    } catch (e) {
      console.error('ArrangementView.writeSettings failed', e);
      loggedNotice(`Arrangement: the change could not be written (${(e as Error)?.message ?? e}).`);
      return;
    }
    if (this.disposed) return;
    if (refused !== null) {
      // 2026-10-31-1120: nothing was written, so no modify event will bring the buttons back: they go back to what the note says, and the sentence is on the tab
      console.error('ArrangementView.writeSettings refused', refused);
      handEditRefused(file.path, refused);                                   // 2026-11-03-1155-8 (A): a refusal for a hand edit makes the bar (Update from X / Revert) appear now
      this.statusEl?.setText(refused);
      this.showControls(await this.readText(file));
      return;
    }
    this.statusEl?.setText('');
  }

  private release(): void {
    this.disposed = true;
    this.controls?.dispose();
    this.controls = null;
    this.headerEl = null; this.pinEl = null; this.statusEl = null;
    this.stopAudio();
    this.area?.dispose();
    this.area = null;
    this.strip?.dispose();
    this.strip = null;
    this.stopListening?.();
    this.stopListening = null;
    this.lineage = null; this.rows = {}; this.notesNote = null; this.shownText = null; this.tempo = null;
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

/** The arrangement tab IN this leaf (the Score replaces what the leaf showed, e.g. the note's text): the arrangement counterpart of openCompositionInLeaf. */
export async function openArrangementInLeaf(app: App, leaf: WorkspaceLeaf, file: TFile): Promise<void> {
  await leaf.setViewState({ type: ARRANGEMENT_VIEW_TYPE, active: true, state: { file: file.path } });
  app.workspace.revealLeaf(leaf);
}

/** Open an arrangement note as a Score: a tab already showing it is reused, else a new tab. */
export async function openArrangement(app: App, file: TFile): Promise<void> {
  for (const leaf of app.workspace.getLeavesOfType(ARRANGEMENT_VIEW_TYPE)) {
    if (leaf.view instanceof ArrangementView && leaf.view.file?.path === file.path) { app.workspace.revealLeaf(leaf); return; }
  }
  const leaf = app.workspace.getLeaf(true);
  await leaf.setViewState({ type: ARRANGEMENT_VIEW_TYPE, active: true, state: { file: file.path } });
  app.workspace.revealLeaf(leaf);
}

class DialogModal extends Modal {
  constructor(app: App, private readonly mount: (parent: HTMLElement, close: () => void) => { dispose(): void }) { super(app); }
  private handle: { dispose(): void } | null = null;
  onOpen(): void { this.handle = this.mount(this.contentEl, () => { this.close(); }); }
  onClose(): void { this.handle?.dispose(); this.contentEl.empty(); }
}

export interface KitsArrangementsOptions {
  plan: ScorePanelPlan;
  /** The live answer to "is this vault score-first": asked each time a command is offered, so a forge.toml that stops declaring the profile turns the commands off at once. */
  scoreFirst(): boolean;
  /** 2026-10-29-0830: the strip's hooks (the same as a phrase tab's) and the opener for a chip when the tab has no pair. */
  structure: PhraseStructureHooks;
  openNote(noteId: string): void;
  /** 2026-10-30-1000: the note that made the row pinned in an arrangement's Score (null = let go), for the notes pane of its pair: the same hook a phrase tab has. */
  onPin(leaf: WorkspaceLeaf, pin: PinnedNote | null): void;
  /** 2026-11-19-0990: "Open as Forge note" was pressed on an arrangement tab: the leaf stays on the note's text (a mark the default-view router honours). */
  onJson?: (leaf: WorkspaceLeaf, path: string) => void;
  /** 2026-11-19-0990: called with the note before the tab draws it (a note with no json cache gets its cache computed: note-open-repair-core.ts). */
  prepare?: (file: TFile) => Promise<void>;
}

export function registerKitsAndArrangements(plugin: Plugin, opts: KitsArrangementsOptions): void {
  const app = plugin.app;
  plugin.registerView(ARRANGEMENT_VIEW_TYPE, (leaf) => new ArrangementView(leaf, opts.plan, opts.structure, opts.openNote, opts.onPin, opts.onJson, opts.prepare));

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
    id: NEW_KIT_COMMAND_ID,
    name: NEW_KIT_COMMAND_NAME,
    checkCallback: (checking: boolean) => {
      if (!newKitAvailable({ scoreFirst: opts.scoreFirst() })) return false;
      if (!checking) {
        const kitPorts = ports(async (file) => { await app.workspace.getLeaf(true).openFile(file); });
        new DialogModal(app, (parent, close) => mountKitDialog(parent, { create: (choice) => createKit(kitPorts, choice), close })).open();
      }
      return true;
    },
  });

  plugin.addCommand({
    id: NEW_ARRANGEMENT_COMMAND_ID,
    name: NEW_ARRANGEMENT_COMMAND_NAME,
    icon: ICON_ARRANGEMENT,
    checkCallback: (checking: boolean) => {
      if (!newArrangementAvailable({ scoreFirst: opts.scoreFirst() })) return false;
      // 2026-11-19-0991: the NAME is asked first (a dialog: nothing is made until a valid name is confirmed; Esc and Cancel make nothing). Then 2026-11-19-0960's flow: an EMPTY arrangement, opened at once, its first sentence makes the tracks.
      if (!checking) openNewNoteNameDialog(app, 'arrangement', (name, beforeOpen) => createEmptyArrangement(ports((file) => { beforeOpen(); return openArrangement(app, file); }), { name }));
      return true;
    },
  });

  plugin.addCommand({
    id: OPEN_ARRANGEMENT_COMMAND_ID,
    name: OPEN_ARRANGEMENT_COMMAND_NAME,
    checkCallback: (checking: boolean) => {
      const active = app.workspace.getActiveViewOfType(MarkdownView)?.file ?? app.workspace.getActiveFile();
      if (!openArrangementAvailable({ scoreFirst: opts.scoreFirst(), activePath: active?.path ?? null }) || !(active instanceof TFile) || !isArrangementPath(active.path)) return false;
      if (!checking) {
        openArrangement(app, active).catch((e) => {
          console.error('Open arrangement as Score failed', e);
          loggedNotice(`${OPEN_ARRANGEMENT_COMMAND_NAME} failed: ${(e as Error)?.message ?? e}`);
        });
      }
      return true;
    },
  });
}
