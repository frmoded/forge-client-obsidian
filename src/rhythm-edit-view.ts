// Beat-as-data Phase 5 + 5b + 5c (drains 2026-10-05-2100, 2026-10-06-1200, 2026-10-07-0100) — a rhythm data note, viewed as a Beat Box.
//
// The note's OWN tab switches view: markdown ⇄ Beat Box ("Open as Beat Box" in a matching note's header; "Open as JSON" in the Beat
// Box's header). Edits in the widget AUTOSAVE into the note's json block; there is no Save button. The Obsidian-coupled half —
// every decision lives in the pure cores: rhythm-edit-core.ts (protocol, validation, the note session), rhythm-autosave-core.ts
// (debounce / one-in-flight / flush / error persistence), rhythm-default-view-core.ts (when to open the Beat Box by default) and
// restore-hold-core.ts (cooperating with "Restore to last commit"). This file wires them to the vault, the leaf and the timers; like
// html-embed-view.ts it is not unit-run (the wiring pins in rhythm-edit-view.test.ts read its source). The live behaviour needs a
// real Obsidian — see the drains' FEEDBACK for the manual checklists.
//
// Phase 5c: the Beat Box is the DEFAULT view of a valid rhythm data note; the view is an Obsidian EditableFileView, so the tab title,
// rename-from-title, the "…" file menu, breadcrumbs and getActiveFile() come from Obsidian instead of being rebuilt by hand; and its
// header carries the same safety-net actions as a note tab (header-actions-core.ts is the audit).
//
// Hosting: the widget is rendered through createSandboxedWidgetIframe (html-embed-view.ts) — the SAME blob-URL iframe, with the
// same sandbox flags (allow-scripts ONLY — no allow-same-origin, nothing wider), as every html-embed widget. No second iframe code path.
//
// Trust: only messages whose `event.source` is OUR iframe's window are considered. A malformed message is dropped with a console
// warning and never written. A write is validated BEFORE it happens, made with one atomic `vault.process`, replaces ONLY the
// note's json block, and is refused if the note changed on disk since the baseline or if it is marked `read_only: true` (D7).

import { addHeaderAction } from './sr-label-core.ts';
import { EditableFileView, MarkdownView, Notice, TFile, type App, type Menu, type Plugin, type ViewState, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { loggedNotice } from './logged-notice.ts';
import { createSandboxedWidgetIframe, releaseWidgetBlob } from './html-embed-view.ts';
import { attachAutoHeight } from './widget-auto-height.ts';
import { parseWidgetResize, type AutoHeightController } from './widget-auto-height-core.ts';
import { resolveWidgetFile } from './bundled-widget-lookup.ts';
import { registerRhythmEmbed } from './rhythm-embed-view.ts';
import { createAutosavePipeline, type AutosavePipeline, type SaveOutcome } from './rhythm-autosave-core.ts';
import { createDefaultViewController, type LeafInfo, type LeafLocation, type SwapTarget } from './rhythm-default-view-core.ts';
import { registerRestoreParticipants } from './restore-hold-core.ts';
import { musicEdition } from './music-edition-selected.ts';
import { scoreClickPlays } from './score-click-policy.ts';
import { RhythmScoreView } from './rhythm-score-view.ts';
import { switchLeafToMode, type ModeSwitchHooks } from './rhythm-mode-switch.ts';
import { rhythmRefusalWords } from './note-score-core.ts';
import { MODE_ACTIONS, RHYTHM_SCORE_VIEW_TYPE, VIEW_TYPE_BY_MODE, headerActionsFor, type ModeMark, type RhythmMode } from './rhythm-mode-core.ts';
import { headerActionShown } from './header-actions-core.ts';
import { restoreNoteToLastCommit } from './restore-note-to-git.ts';
import { isScoreFirstVault } from './vault-profile-core.ts';
import { withBoxTheme } from './bench-frame-core.ts';
import { boxThemeNow, followBoxTheme } from './bench-frame-host.ts';
import { isKitPath } from './kit-core.ts';
import { keepBarProvenance } from './bar-provenance-core.ts';
import { barListHost } from './bar-list-bus.ts';
import type { BarBoxHost } from './bar-box-host-core.ts';
import { listModel } from './list-model-selected.ts';       // 2026-11-19-0997: the bar's Beat Box host comes through the list-model seam (lean: none, the tab writes as it always did)
import { isBarPath } from './phrase-core.ts';
import { kitChoices, type KitChoice } from './kit-picker-core.ts';
import { messageDelivery } from './score-first-messages-core.ts';
import { rhythmHeaderApplies, wantsPhraseHeader } from './phrase-header-core.ts';
import { headerResync } from './header-resync.ts';
import { scorePanelPlan, widgetFillsPane, type ScorePanelPlan } from './score-first-core.ts';
import { attachScoreArea, type ScoreArea } from './live-score-dom.ts';
import { computeRhythmScoreViaEngine } from './rhythm-score-engine.ts';
import { computeScore } from './rhythm-score-core.ts';
import {
  RHYTHM_BOX_WIDGET_PATH,
  RHYTHM_EDIT_VIEW_TYPE,
  RhythmNoteSession,
  modifyRecovery,
  buildLoadMessage,
  buildHighlightMessage,
  buildStatusMessage,
  isRhythmEditCandidate,
  parseWidgetMessage,
  readRhythmNote,
  rhythmDataEqual,
  type RhythmData,
} from './rhythm-edit-core.ts';

export { RHYTHM_EDIT_VIEW_TYPE };
export const RHYTHM_EDIT_COMMAND_NAME = 'Edit rhythm in Rhythm Box';
const EXTERNAL_CHANGE_MESSAGE = 'The note changed on disk — your latest edit was not saved. Reload from the note to continue.';

/** What the plugin lends the view: the settings flag and the two vault-level actions that live in main.ts, plus the default-view marks. */
export interface RhythmEditHooks extends ModeSwitchHooks {
  isDefaultViewEnabled(): boolean;
  createNewNote(): void;
  toggleEdgesPanel(): void;
}

/** Thrown inside the vault.process callback to ABORT the write (nothing is written when the callback throws). */
class RhythmSaveRefused extends Error {
  constructor(readonly kind: 'invalid' | 'stale' | 'refused', message: string) {
    super(message);
  }
}

export class RhythmEditView extends EditableFileView {
  private iframe: HTMLIFrameElement | null = null;
  private blobUrl: string | null = null;
  private session: RhythmNoteSession | null = null;
  private pipeline: AutosavePipeline | null = null;
  /** Drain 2026-10-18-1800 — sizes the iframe to the widget's content (never below the pane: the iframe has min-height 100%). */
  private autoHeight: AutoHeightController | null = null;
  /** score_first_experiment M1 (drain 2026-10-21-1100) — the live Score above the widget (2026-11-03-1155-93). Present ONLY in a score-first vault (vault-profile-core.ts); everywhere else all three stay null
   *  and the tab is exactly what it was. */
  private scoreArea: ScoreArea | null = null;
  /** score_first M3: this tab's widget is asked to report hovered steps and to light the step the Score names (the load message says `hoverLink: true`). False everywhere else. */
  private hoverLink = false;
  /** score_first M10c (drain 2026-11-05-1181): this tab is a score-first vault's Beat Box, so its widget is given the vault's kits (kit-picker-core.ts) on every load and draws the kit dropdown. False everywhere else: no `kits` key, the widget is what it always was. */
  private offerKits = false;
  /** 2026-11-19-0993 (THE LIST MODEL, stage 3): present ONLY for a bar (`bars/bar_NNN.md`) in a score-first vault whose plugin registered the list host: every data edit of the widget goes through `controller.appendLine` (one write per gesture, undoable), not through the autosave below.
   *  Null everywhere else: the tab writes exactly as it always did (P3). */
  private barBox: BarBoxHost | null = null;
  /** The bar the widget was last given (a load): what a list host created later (the plugin's profile answer can come after the tab opened) starts from. */
  private shownBar: RhythmData | null = null;
  private kits: KitChoice[] = [];

  private readonly onMessage = (ev: MessageEvent): void => {
    // Only OUR iframe may talk to us. (The widget makes the mirror check: it accepts only its embedding window.)
    if (!this.iframe || ev.source !== this.iframe.contentWindow) return;
    const px = parseWidgetResize(ev.data);
    if (px !== null) { this.autoHeight?.request(px); return; }
    const msg = parseWidgetMessage(ev.data);
    if (msg.kind === 'ignored') return;
    if (msg.kind === 'malformed') {
      console.warn('[forge] rhythm-edit: dropped a malformed message from the widget:', msg.reason);
      return;
    }
    if (msg.kind === 'ready') {
      void this.sendLoad();
      return;
    }
    if (msg.kind === 'reload') {
      void this.reloadFromNote();
      return;
    }
    if (msg.kind === 'hover') {                 // hover-link: only a widget that was asked for it sends this
      this.scoreArea?.gridHover(msg.channel === null || msg.step === null ? null : { channel: msg.channel, step: msg.step });
      return;
    }
    if (msg.kind === 'undo' || msg.kind === 'redo') { void this.stepList(msg.kind); return; }   // 2026-11-19-0993: a bar's undo from the grid (the widget does not send these yet; a tab that keeps no list ignores them)
    if (this.file && this.shownBar) this.barBox ??= this.makeBarBox(this.file, this.shownBar);      // 2026-11-19-0993: the list host may have been registered after this tab opened (the vault's profile answer is asynchronous): the first edit looks again
    if (this.barBox) { this.barBox.save(msg.data); return; }                                      // a bar's gesture: said in sentences, appended through the controller (one write), never the autosave
    this.pipeline?.submit(msg.data);
    this.scoreArea?.update(msg.data);           // the score follows the widget's data (debounced), not the saved note
  };

  constructor(leaf: WorkspaceLeaf, private readonly hooks: RhythmEditHooks) {
    super(leaf);
    // Obsidian's addAction PREPENDS, so these are added right-to-left; the rendered order is the one in header-actions-core.ts.
    // The mode buttons (Phase 6) come from the pure table: Open as Score (music edition only), then Open as JSON, rightmost.
    for (const a of [...headerActionsFor('beatbox', musicEdition.id)].reverse()) {
      addHeaderAction(this, a.icon, a.title, () => { void this.switchMode(a.mode); });
    }
    addHeaderAction(this, 'history', 'Restore to last commit', () => { void restoreNoteToLastCommit(this.app, this.file); });
    // 1155-91: no edges button in a score-first vault. The profile answer can arrive after this view was built, so the button is also taken away the moment it does.
    if (headerActionShown('edges-toggle', messageDelivery.hasBeenScoreFirst())) {
      const edges = addHeaderAction(this, 'network', 'Show or hide the edges panel', () => { this.hooks.toggleEdgesPanel(); });
      this.register(messageDelivery.onScoreFirst((on) => { if (on && !headerActionShown('edges-toggle', true)) edges.remove(); }));
    }
    addHeaderAction(this, 'file-plus', 'Make a new Forge note', () => { this.hooks.createNewNote(); });
  }

  getViewType(): string { return RHYTHM_EDIT_VIEW_TYPE; }
  getIcon(): string { return 'music'; }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    // Phase 5/5b persisted `{filePath}`; a FileView persists `{file}`. Accept both so a saved layout from 5b still opens.
    const legacy = (state as { filePath?: unknown; file?: unknown } | null);
    const migrated = legacy && typeof legacy.filePath === 'string' && typeof legacy.file !== 'string'
      ? { ...(state as object), file: legacy.filePath }
      : state;
    await super.setState(migrated, result);
  }

  async onOpen(): Promise<void> {
    await super.onOpen();                       // EditableFileView wires the editable title (rename from the tab header)
    this.contentEl.addClass('forge-rhythm-edit-view');
    window.addEventListener('message', this.onMessage);
    this.contentEl.addEventListener('keydown', this.onKey);
    // The vault `modify` event for the open note: our own writes are recognised and ignored; an external change reloads the widget
    // (nothing pending) or halts autosave with a "Reload from note" prompt (a save pending). Never written over.
    this.registerEvent(this.app.vault.on('modify', (f) => {
      if (this.file && f.path === this.file.path) void this.onNoteModified();
    }));
  }

  async onClose(): Promise<void> {
    window.removeEventListener('message', this.onMessage);
    this.contentEl.removeEventListener('keydown', this.onKey);
    await this.flush();
    await super.onClose();                      // FileView.onClose unloads the file → onUnloadFile below
  }

  /** FileView loads a note into the view: build the widget for it. */
  async onLoadFile(file: TFile): Promise<void> {
    await super.onLoadFile(file);
    await this.mount(file);
  }

  /** FileView is moving off this note (another note, or the view closing): write what is pending, then let go. */
  async onUnloadFile(file: TFile): Promise<void> {
    await this.flush();
    this.pipeline?.dispose();
    this.pipeline = null;
    this.barBox = null;
    this.shownBar = null;
    this.session = null;
    this.releaseIframe();
    await super.onUnloadFile(file);
  }

  /** Write any pending edit now (close, switch back to JSON, navigation, restore, plugin unload). */
  async flush(): Promise<void> {
    await this.barBox?.flush();
    await this.pipeline?.flush();
  }

  /** Restore to last commit, step 1: write what is pending, then silence autosave so no queued save can land after the checkout. */
  async holdForRestore(): Promise<void> {
    await this.flush();
    this.pipeline?.pause();
  }

  /** Restore to last commit, last step (success OR failure): show what is on disk now and resume autosave. */
  async releaseAfterRestore(): Promise<void> {
    await this.reloadFromNote();
  }

  private releaseScore(): void {
    this.scoreArea?.dispose();
    this.scoreArea = null;
  }

  private stopTheme: () => void = () => {};
  private releaseIframe(): void {
    this.releaseScore();
    this.autoHeight?.dispose();
    this.autoHeight = null;
    if (this.blobUrl) releaseWidgetBlob(this.blobUrl, 'rhythm edit released', { iframe: this.iframe });
    this.blobUrl = null;
    this.iframe = null;
    this.stopTheme(); this.stopTheme = () => {};
  }

  /** The note exists but cannot be shown as a Beat Box (now, or any more): say why, and offer the way out — "Open as JSON". */
  private showRefusal(message: string): void {
    this.releaseIframe();
    this.contentEl.empty();
    const box = this.contentEl.createDiv({ cls: 'forge-rhythm-edit-refusal' });
    box.createEl('p', { text: message });
    const btn = box.createEl('button', { text: MODE_ACTIONS.json.title });
    btn.addEventListener('click', () => { void this.switchMode('json'); });
  }

  private async mount(file: TFile): Promise<void> {
    const text = await this.app.vault.read(file);
    const melody = listModel.melody.read(text);
    if (melody !== null) return this.mountMelody(file, melody);          // 2026-11-23-1030: a MELODY bar is this tab too: its list (the composer) and its Score, no Beat Box
    const note = readRhythmNote(text);
    if (note.ok === false) return this.showRefusal(`Edit rhythm: ${note.message}`);
    // Drain 2026-10-10-2100 (a): root-relative vault file → the same path under each bundled-vault folder → the plugin's own inlined
    // copy. In a normal user vault the library is the `music-theory/` SUBFOLDER, so the old root-absolute lookup could never succeed.
    const widget = await resolveWidgetFile(this.app, RHYTHM_BOX_WIDGET_PATH);
    if (widget.ok === false) return this.showRefusal(`Edit rhythm: the Rhythm Box widget was ${widget.message}`);
    // score_first_experiment M1: ONE question decides whether this tab differs from what it always was — is this a score-first vault? ('none' = no.)
    const plan: ScorePanelPlan = scorePanelPlan({ scoreFirst: await isScoreFirstVault(this.app.vault), edition: musicEdition.id });
    if (plan !== 'none') widget.html = withBoxTheme(widget.html, boxThemeNow(document));          // 2026-12-24-1275: the app's dark colours
    const html = widget.html;

    this.session = RhythmNoteSession.fromText(text);
    this.pipeline = createAutosavePipeline({
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (h) => window.clearTimeout(h as number),
      write: (payload) => this.writeNote(file, payload),
      onStatus: (s) => { this.iframe?.contentWindow?.postMessage(buildStatusMessage(s), '*'); },
    });
    this.releaseIframe();
    this.contentEl.empty();
    const { iframe, blobUrl } = createSandboxedWidgetIframe(this.contentEl, html, '100%', { label: 'rhythm box (edit view)' });
    if (plan !== 'none') this.stopTheme = followBoxTheme(document, () => this.iframe);
    if (widgetFillsPane(plan)) iframe.style.minHeight = '100%';   // a short rhythm still fills the pane; a tall one grows the iframe and the PANE scrolls (styles.css)
    this.iframe = iframe;
    this.blobUrl = blobUrl;
    this.autoHeight = attachAutoHeight(iframe, { initial: 0, paneHeight: () => this.contentEl.clientHeight || window.innerHeight });
    this.hoverLink = plan === 'score';
    this.offerKits = plan !== 'none';                 // both editions: the lean edition's score-first vault has the same Beat Box
    this.shownBar = note.value.data;
    this.barBox = this.makeBarBox(file, note.value.data);
    this.mountScore(plan, file, note.value.data);
  }

  /** 2026-11-23-1030 (pitch in bars, Stage 1a): a melody bar's tab is the Score alone (one staff) with the composer under it: no widget, no session, no autosave. A tab that already shows its Score only draws it again (the composer in the tab stays). */
  private mountMelody(file: TFile, data: unknown): void {
    if (this.iframe !== null || this.scoreArea === null) { this.releaseIframe(); this.contentEl.empty(); this.mountScore('score', file, data, true); return; }
    this.scoreArea.showNow(data);
  }

  /** Score-first vaults only: the Score above the grid / circle (music edition; 2026-11-03-1155-93: it was under it), or the lean edition's one line. Plan 'none' attaches nothing (live-score-dom.ts#attachScoreArea). */
  private mountScore(plan: ScorePanelPlan, file: TFile, data: unknown, melody = false): void {
    this.scoreArea = attachScoreArea(this.contentEl, plan, {
      first: true,                                 // 2026-11-03-1155-93 (R6): the Score is the first thing in the tab; the Beat Box (already mounted by now) goes under it
      renderInto: (host, payload) => musicEdition.renderTaggedMusicXML(host, payload, file.basename, { clickToPlay: scoreClickPlays, compact: true }),      // 2026-11-05-1189: this panel exists only in a score-first vault
      stopPlayers: (host) => musicEdition.stopPlayers(host, (m, e) => console.error(m, e)),
      compute: computeRhythmScoreViaEngine,
      title: file.basename,
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (h) => window.clearTimeout(h as number),
      now: () => performance.now(),
      onTiming: (t) => console.debug(`Forge: live score ${t.outcome} in ${Math.round(t.totalMs)} ms (engine ${Math.round(t.engineMs)} ms)`),
      // score_first M3: the Score is a map of the note (provenance, hover-link, inspector). `plan` is 'score' only in a score-first vault, music edition.
      inspector: plan === 'score' ? {
        headless: true,                              // 2026-11-05-1189: a bar's tab has no Inspector section; the interaction (hover, pin, hover-link) stays, its two quiet sentences go under the Score's status line
        noteId: file.path.replace(/\.md$/, ''),
        openNote: (noteId) => {
          // This tab IS the note a single bar's lineage names: "Open note" shows its source (the JSON view — the same as the header's "Open as JSON"). Another note (extend and mix,
          // later) opens through the plugin's own opener.
          if (noteId === file.path.replace(/\.md$/, '')) { void this.switchMode('json'); return; }
          const f = this.app.vault.getAbstractFileByPath(`${noteId}.md`);
          if (f instanceof TFile) void openRhythmEditor(this.app, f, this.hooks, null);
        },
        postHighlight: (target) => { this.iframe?.contentWindow?.postMessage(buildHighlightMessage(target), '*'); },
      } : undefined,
      onProvenanceMs: (ms) => console.debug(`Forge: provenance map built in ${(Math.round(ms * 10) / 10).toFixed(1)} ms`),
      messages: messageDelivery,                   // M4: the message line (this is the score panel, so only a score-first vault gets here)
      ...(melody ? { inspector: undefined, produce: (d: unknown, t: string) => computeScore(computeRhythmScoreViaEngine, d as RhythmData, t) } : {}),          // 2026-11-23-1030: a melody bar has no Inspector (it maps channels), and its data is not rhythm data: no validation as one, straight to the engine (which dispatches on `notes`)
    });
    this.scoreArea?.showNow(data);
  }

  /** 2026-11-19-0993: the state machine that turns the widget's messages into the bar's list (bar-box-host-core.ts), or null: not a bar, or no list host (a lean edition, another vault): the tab then writes as it always did. */
  private makeBarBox(file: TFile, initial: RhythmData): BarBoxHost | null {
    const host = isBarPath(file.path) ? barListHost() : null;
    if (host === null) return null;
    return listModel.createBarBoxHost(initial, {
      appendLine: (sentence) => host.appendLine(file.path, sentence),
      load: (d) => { this.iframe?.contentWindow?.postMessage(buildLoadMessage(d, file.basename, 'edit', null, true, false, this.hoverLink, this.kits), '*'); this.scoreArea?.showNow(d); },
      reload: () => this.sendLoad(),
      legacySave: (payload) => { this.pipeline?.submit(payload); },
      shown: (d) => { this.shownBar = d; this.scoreArea?.update(d); },
      status: (s) => { this.iframe?.contentWindow?.postMessage(buildStatusMessage(s), '*'); },                 // the widget's own indicator (Saved / the error): a list write is a save too
      setTimer: (fn, ms) => window.setTimeout(fn, ms), clearTimer: (h) => window.clearTimeout(h as number),
      warn: (m) => { console.warn(m); },
    });
  }

  /** Cmd/Ctrl+Z (and Shift) on the tab, outside a text field (the composer takes its own): the last gesture of the bar's list comes off, or goes back. The widget's own grid is an iframe: a key pressed INSIDE it never reaches this listener (the widget would have to post forge-rhythm-undo). */
  private readonly onKey = (e: KeyboardEvent): void => {
    if (!this.barBox || !this.file) return;
    if (!(e.metaKey || e.ctrlKey) || e.altKey || String(e.key).toLowerCase() !== 'z') return;
    const t = e.target as HTMLElement | null;
    if (t && typeof t.closest === 'function' && t.closest('textarea, input, select, [contenteditable="true"]')) return;
    e.preventDefault();
    void this.stepList(e.shiftKey ? 'redo' : 'undo');
  };

  private async stepList(which: 'undo' | 'redo'): Promise<void> {
    const host = barListHost(); const file = this.file;
    if (!host || !file || !this.barBox) return;
    await this.barBox.flush();
    if (which === 'undo') await host.undoLast(file.path); else await host.redoLast(file.path);
  }

  /** Answer the widget's `ready` (and a reload): re-read the note fresh, take its text as the new baseline, and send the pattern. */
  private async sendLoad(): Promise<void> {
    if (!this.file) return;
    // Drain 2026-10-18-1800 — no widget (a refusal dropped it) or no session (the note was invalid when the tab opened): there is nothing to load
    // INTO, so rebuild the tab for the note as it is now. A note that is rhythm data again gets its Beat Box back; one that is not is refused again.
    if (!this.iframe) {
      await this.mount(this.file);
      return;
    }
    if (!this.session) return;
    const text = await this.app.vault.read(this.file);
    const note = readRhythmNote(text);
    if (note.ok === false) {
      this.showRefusal(`Edit rhythm: ${note.message}`);     // the note stopped being rhythm data (e.g. hand-edited in the JSON view)
      return;
    }
    const kits = this.offerKits ? await this.readKits() : [];
    if (!this.iframe) return;
    this.session.rebaseline(text);
    this.kits = kits;
    this.iframe.contentWindow?.postMessage(buildLoadMessage(note.value.data, this.file.basename, 'edit', null, true, false, this.hoverLink, kits), '*');
    this.scoreArea?.showNow(note.value.data);   // a (re)load from the note: the score shows the same data the widget was just given
    this.shownBar = note.value.data;
    this.barBox?.loaded(note.value.data);       // 2026-11-19-0993: and what the widget shows now is the note's bar (a bar's list host forgets what it held for the old one)
  }

  /** M10c: the vault's kit notes as the widget's dropdown lists them. Read at every load, so a kit made since the tab opened is offered on the next one. A kit that cannot be read leaves the dropdown out (never the Beat Box). */
  private async readKits(): Promise<KitChoice[]> {
    try {
      const files = this.app.vault.getFiles().filter((f) => isKitPath(f.path));
      return kitChoices(await Promise.all(files.map(async (f) => ({ path: f.path, text: await this.app.vault.read(f) }))));
    } catch (e) {
      console.error('Forge: RhythmEditView.readKits could not read the kit notes; the Beat Box is shown without a kit dropdown', e);
      return [];
    }
  }

  /** "Reload from note": drop the halt and any error, then load what is on disk now. */
  private async reloadFromNote(): Promise<void> {
    this.pipeline?.resume();
    await this.sendLoad();
  }

  private async onNoteModified(): Promise<void> {
    const file = this.file;
    const session = this.session;
    const pipeline = this.pipeline;
    if (!file) return;
    if (modifyRecovery({ hasSession: session !== null, hasIframe: this.iframe !== null }) === 'remount') {
      await this.mount(file);
      return;
    }
    if (!session || !pipeline) return;
    if (this.barBox) {                                                                                  // 2026-11-19-0993: a bar written through its list: the note says what the widget shows (its own write, a hand edit that changed nothing): nothing to do; anything else is shown
      const box = this.barBox;
      const now = readRhythmNote(await this.app.vault.read(file));
      if (now.ok === true && rhythmDataEqual(now.value.data, box.current())) return;
      if (box.busy()) return;                                                                           // a gesture is being written: its own result redraws the widget if it must
      await this.sendLoad();
      return;
    }
    const verdict = session.classifyModify(await this.app.vault.read(file), pipeline.busy());
    if (verdict === 'reload') await this.sendLoad();
    else if (verdict === 'conflict') pipeline.halt(EXTERNAL_CHANGE_MESSAGE);
  }

  /** The autosave pipeline's one write: validation, the staleness check and the read_only check all run inside one atomic
   *  read-modify-write; a refusal throws and so writes nothing. On success the written text becomes the new baseline. */
  private async writeNote(file: TFile, payload: unknown): Promise<SaveOutcome> {
    const session = this.session;
    if (!session) return { ok: false, kind: 'error', message: 'Not saved: no note is open' };
    try {
      await this.app.vault.process(file, (current) => {
        const result = session.apply(current, payload, keepBarProvenance);   // M17a: a bar that carries its provenance sections gets them kept current in this same write
        if (result.ok === false) throw new RhythmSaveRefused(result.kind, result.message);
        return result.text;
      });
      session.commit();
      return { ok: true };
    } catch (e) {
      session.rollback();
      if (e instanceof RhythmSaveRefused) {
        console.warn('[forge] rhythm-edit: save refused:', e.message);
        return { ok: false, kind: e.kind, message: e.message };
      }
      const message = `Not saved: ${(e as Error)?.message ?? e}`;
      console.warn('[forge] rhythm-edit: save failed:', message);
      return { ok: false, kind: 'error', message };
    }
  }

  /** Switch THIS tab to another mode of the note (JSON / Score). Pending edits are written first; the per-leaf+file mark is set by the
   *  shared mode switch BEFORE the swap, so "Open as JSON" / "Open as Score" stick. */
  private async switchMode(to: RhythmMode): Promise<void> {
    const file = this.file;
    if (!file) return;
    await this.flush();
    await switchLeafToMode(this.app, this.leaf, file, 'beatbox', to, this.hooks);
  }
}

/** Which mode is this leaf in right now (by its view type)? */
function modeOfLeaf(leaf: WorkspaceLeaf): RhythmMode {
  const t = leaf.view?.getViewType?.();
  if (t === RHYTHM_EDIT_VIEW_TYPE) return 'beatbox';
  if (t === RHYTHM_SCORE_VIEW_TYPE) return 'score';
  return 'json';
}

/** The command / file-menu entry: "switch this note's tab to Beat Box". A tab already showing the note is reused; only when there
 *  is none (the note is not open) does a new tab open. */
export async function openRhythmEditor(app: App, file: TFile, hooks: ModeSwitchHooks, from?: WorkspaceLeaf | null): Promise<void> {
  const own = from ?? app.workspace.getLeavesOfType('markdown').find((l) => l.view instanceof MarkdownView && l.view.file?.path === file.path);
  const leaf = own ?? app.workspace.getLeaf('tab');
  await switchLeafToMode(app, leaf, file, modeOfLeaf(leaf), 'beatbox', hooks);
}

function isCandidateFile(app: App, file: TFile | null | undefined): file is TFile {
  if (!file || file.extension !== 'md') return false;
  return isRhythmEditCandidate(app.metadataCache.getFileCache(file)?.frontmatter as Record<string, unknown> | undefined);
}

/** Where does this leaf live? Only the main area and the sidebars are normal workspace leaves; hover previews, pop-out windows and
 *  canvas cards are 'other' (the default-view allow-list never touches them). */
function locationOf(app: App, leaf: WorkspaceLeaf): LeafLocation {
  const root = leaf.getRoot();
  if (root === app.workspace.rootSplit) return 'main';
  if (root === app.workspace.leftSplit || root === app.workspace.rightSplit) return 'sidebar';
  return 'other';
}

function describeLeaf(app: App, leaf: WorkspaceLeaf): LeafInfo | null {
  const view = leaf.view;
  if (!view) return null;
  const isPlainMarkdownView = view instanceof MarkdownView;
  const file = isPlainMarkdownView ? view.file : null;
  return {
    location: locationOf(app, leaf),
    viewType: view.getViewType(),
    isPlainMarkdownView,
    filePath: file ? file.path : null,
    extension: file ? file.extension : null,
    frontmatterIsCandidate: file ? isCandidateFile(app, file) : false,
  };
}

/** Register the views (Beat Box; Score on the music edition), the commands (visible only on a `type: data`, `content_type: json` note),
 *  the file / editor context-menu items, the mode buttons on matching notes' markdown views, and the default-view swap. */
/** What the rest of the plugin may ask of the Beat Box once it is registered. Drain 2026-10-20-1700: the "New Forge note" dialog opens a rhythm note it just created in the Beat Box
 *  through this — the same opener as the command and the embed's Open note (a tab already showing the note is reused). */
export interface RhythmEditHandle {
  openRhythmNote(file: TFile, from?: WorkspaceLeaf | null): Promise<void>;
  /** 2026-10-26-1250 (M12): keep this leaf showing this note as TEXT (a person's "Open as JSON"): the Beat Box default view leaves it alone. The notes pane beside a Score shows bar notes this way. */
  markAsText(leaf: WorkspaceLeaf, path: string): void;
  /** 2026-10-26-1800: hold (or release) a leaf as reading text for the Beat Box default view whatever it navigates to: the pair's notes pane. */
  holdAsText(leaf: WorkspaceLeaf, on: boolean): void;
}

export function registerRhythmEdit(plugin: Plugin, base: Pick<RhythmEditHooks, 'isDefaultViewEnabled' | 'createNewNote' | 'toggleEdgesPanel'>): RhythmEditHandle {
  const app = plugin.app;
  const edition = musicEdition.id;

  // ---- default view: a valid rhythm note opens as a Beat Box (or the Score, if that is what this leaf last chose) ---------------
  const defaultView = createDefaultViewController<WorkspaceLeaf>({
    settingOn: () => base.isDefaultViewEnabled(),
    edition,
    describe: (leaf) => describeLeaf(app, leaf),
    readBodyIsRhythm: async (_leaf, path) => {
      const f = app.vault.getAbstractFileByPath(path);
      if (!(f instanceof TFile)) return false;
      const text = await app.vault.read(f);
      return readRhythmNote(text).ok === true || listModel.melody.read(text) !== null;          // 2026-11-23-1030: a melody bar opens in its tab by default
    },
    swapTo: async (leaf, path, target: SwapTarget) => {
      // keep focus where it is: only the already-active leaf is re-activated by the swap
      const active = app.workspace.getActiveViewOfType(MarkdownView)?.leaf === leaf;
      // `popstate: true` is an INTERNAL flag of WorkspaceLeaf.setViewState (absent from the typings; read from Obsidian 1.14.4's own source):
      // it keeps this swap OUT of the leaf's navigation history. Without it a type change records the markdown state as a back-entry, so
      // Back from the Beat Box would land on the markdown view, be swapped again, and the user could never go back past the note.
      await leaf.setViewState({ type: VIEW_TYPE_BY_MODE[target], active, state: { file: path }, popstate: true } as ViewState);
    },
    isSwapped: (leaf, target: SwapTarget) => leaf.view.getViewType() === VIEW_TYPE_BY_MODE[target],
    sleep: (ms) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); }),
    trace: (line) => { console.info(line); },
  });
  const evaluateAllLeaves = () => {
    for (const leaf of app.workspace.getLeavesOfType('markdown')) {
      defaultView.evaluate(leaf).catch((e) => console.warn('[forge] rhythm-edit: default-view pass failed:', e));
    }
  };
  plugin.registerEvent(app.workspace.on('file-open', evaluateAllLeaves));
  plugin.registerEvent(app.workspace.on('active-leaf-change', evaluateAllLeaves));
  plugin.registerEvent(app.workspace.on('layout-change', evaluateAllLeaves));
  plugin.registerEvent(app.metadataCache.on('changed', evaluateAllLeaves));   // frontmatter can arrive just after the file opens
  app.workspace.onLayoutReady(evaluateAllLeaves);

  const hooks: RhythmEditHooks = {
    ...base,
    setMark: (leaf: WorkspaceLeaf, path: string, mark: ModeMark | null) => defaultView.setMark(leaf, path, mark),
  };

  // Phase 8: the `forge-rhythm` code block — a rhythm data note embedded in any note as a playground Beat Box (it never writes). "Open
  // note" uses this same opener: a tab already showing the note is reused, otherwise a new tab, in the Beat Box.
  registerRhythmEmbed(plugin, { openNote: (file) => { void openRhythmEditor(app, file, hooks, null); } });

  plugin.registerView(RHYTHM_EDIT_VIEW_TYPE, (leaf) => new RhythmEditView(leaf, hooks));
  if (edition === 'music') plugin.registerView(RHYTHM_SCORE_VIEW_TYPE, (leaf) => new RhythmScoreView(leaf, hooks));

  plugin.addCommand({
    id: 'edit-rhythm-in-rhythm-box',
    name: RHYTHM_EDIT_COMMAND_NAME,
    checkCallback: (checking: boolean) => {
      const file = app.workspace.getActiveFile();
      if (!isCandidateFile(app, file)) return false;
      if (!checking) void openRhythmEditor(app, file, hooks, app.workspace.getActiveViewOfType(MarkdownView)?.leaf);
      return true;
    },
  });
  if (edition === 'music') {
    plugin.addCommand({
      id: 'open-rhythm-note-as-score',
      name: 'Open rhythm note as Score',
      checkCallback: (checking: boolean) => {
        const file = app.workspace.getActiveFile();
        if (!isCandidateFile(app, file)) return false;
        const leaf = app.workspace.getActiveViewOfType(MarkdownView)?.leaf ?? app.workspace.getMostRecentLeaf();
        if (!leaf) return false;
        if (!checking) void switchLeafToMode(app, leaf, file, modeOfLeaf(leaf), 'score', hooks);
        return true;
      },
    });
  }
  const addItem = (menu: Menu, file: TFile, from?: WorkspaceLeaf | null) => {
    menu.addItem((item) => item.setTitle(RHYTHM_EDIT_COMMAND_NAME).setIcon('music').onClick(() => { void openRhythmEditor(app, file, hooks, from); }));
  };
  plugin.registerEvent(app.workspace.on('file-menu', (menu, file, _source, leaf) => {
    const t = leaf?.view?.getViewType?.();
    if (t === RHYTHM_EDIT_VIEW_TYPE || t === RHYTHM_SCORE_VIEW_TYPE) return;   // already in a rhythm view: its own "…" menu needs no "Edit rhythm"
    if (file instanceof TFile && isCandidateFile(app, file)) addItem(menu, file);
  }));
  plugin.registerEvent(app.workspace.on('editor-menu', (menu, _editor, view) => {
    const file = view.file;
    if (file && isCandidateFile(app, file)) addItem(menu, file, view instanceof MarkdownView ? view.leaf : null);
  }));

  // Mode buttons on a markdown view, present exactly while its note is a candidate. A markdown view is reused when its tab navigates to
  // another note, so the set is re-synced on every event that can change the answer. From the JSON mode they are Beat Box and (music
  // edition) Score, from the pure header table.
  const headerActions = new WeakMap<MarkdownView, HTMLElement[]>();
  const syncHeaderActions = () => {
    for (const leaf of app.workspace.getLeavesOfType('markdown')) {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) continue;
      // 2100: not on a phrase in a score-first vault (its own "Open as Score" is there, see score-first.ts); everywhere else the candidate answer, unchanged.
      const want = rhythmHeaderApplies(isCandidateFile(app, view.file), messageDelivery.hasBeenScoreFirst(), view.file?.path);
      const have = headerActions.get(view);
      if (want && !have) {
        // addAction PREPENDS: add right-to-left so the rendered order is the table's order
        const els = [...headerActionsFor('json', edition)].reverse().map((a) => addHeaderAction(view, a.icon, a.title, () => {
          const file = view.file;
          // 2200: a button that outlived the profile answer (it was added while the answer was still unknown) must not send a phrase down the rhythm path and fail with "missing time signature":
          // in a score-first vault a phrase is not a bar, and it says so by name.
          if (file && wantsPhraseHeader(messageDelivery.hasBeenScoreFirst(), file.path)) { loggedNotice(rhythmRefusalWords(file.path, 'Beat Box', '')); return; }       // 2026-11-19-0990: said for the family the note is (a phrase, an arrangement, a composition)
          if (isCandidateFile(app, file)) void switchLeafToMode(app, view.leaf, file, 'json', a.mode, hooks);
        }));
        headerActions.set(view, els);
      } else if (!want && have) {
        have.forEach((el) => el.remove());
        headerActions.delete(view);
      }
    }
  };
  plugin.registerEvent(app.workspace.on('file-open', syncHeaderActions));
  plugin.registerEvent(app.workspace.on('active-leaf-change', syncHeaderActions));
  plugin.registerEvent(app.workspace.on('layout-change', syncHeaderActions));
  plugin.registerEvent(app.metadataCache.on('changed', syncHeaderActions));
  app.workspace.onLayoutReady(syncHeaderActions);
  // 2200: the profile answer arrives AFTER load (asynchronously). A markdown tab whose sync ran before it keeps whatever that sync decided until some workspace event happens; re-decide the moment the
  // answer changes, so a phrase's text tab never keeps the rhythm buttons.
  plugin.register(messageDelivery.onScoreFirst(() => syncHeaderActions()));
  plugin.register(headerResync.subscribe(() => syncHeaderActions()));          // 2200 (second round): "Open as JSON" and friends ask for a re-decide directly, not through an event that may not come

  // "Restore to last commit" cooperates with open Beat Boxes (restore-hold-core.ts): hold autosave, checkout, reload from disk.
  plugin.register(registerRestoreParticipants(() => {
    const out = [];
    for (const leaf of app.workspace.getLeavesOfType(RHYTHM_EDIT_VIEW_TYPE)) {
      const v = leaf.view;
      if (v instanceof RhythmEditView && v.file) {
        out.push({ path: v.file.path, flush: () => v.flush(), hold: () => v.holdForRestore(), release: () => v.releaseAfterRestore() });
      }
    }
    for (const leaf of app.workspace.getLeavesOfType(RHYTHM_SCORE_VIEW_TYPE)) {          // 2026-11-03-1155-92 (R4): the bar's Score tab redraws from the restored file (nothing of its own to hold)
      const v = leaf.view;
      if (v instanceof RhythmScoreView && v.file) out.push({ path: v.file.path, flush: async () => {}, hold: async () => {}, release: async () => { v.reloadAfterRestore(); } });
    }
    return out;
  }));

  // Plugin unload: write whatever is pending (the debounce timer would otherwise die with the plugin), and silence any score playback.
  plugin.register(() => {
    for (const leaf of app.workspace.getLeavesOfType(RHYTHM_EDIT_VIEW_TYPE)) {
      if (leaf.view instanceof RhythmEditView) void leaf.view.flush();
    }
    for (const leaf of app.workspace.getLeavesOfType(RHYTHM_SCORE_VIEW_TYPE)) {
      if (leaf.view instanceof RhythmScoreView) leaf.view.stopAudio();
    }
  });
  return { openRhythmNote: (file: TFile, from?: WorkspaceLeaf | null) => openRhythmEditor(app, file, hooks, from), markAsText: (leaf: WorkspaceLeaf, path: string) => defaultView.setMark(leaf, path, 'markdown', 'plugin'), holdAsText: (leaf: WorkspaceLeaf, on: boolean) => defaultView.hold(leaf, on) };
}
