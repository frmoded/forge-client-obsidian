// Beat-as-data Phase 8 (drain 2026-10-10-2200) — the `forge-rhythm` embed block: show a rhythm DATA note inline, in any note, as a
// PLAYGROUND Beat Box. The Obsidian-coupled half; every decision is in rhythm-embed-core.ts (parser, freshness, coordinator, the
// per-embed session) and rhythm-edit-core.ts (the protocol, with its `playground` mode).
//
//     ```forge-rhythm
//     [[rhythm_pattern_tresillo]]
//     ```
//
// What it is NOT: an editor. An embed has no write path of any kind — this file contains no vault or adapter write API (pinned in
// rhythm-embed-wiring.test.ts), the session's dependency bag has no write function, and a `forge-rhythm-save` from the iframe is
// dropped at the message parser. The data note stays the single source of truth; the chapter is a view of it, and a student's edits
// live only in the iframe until they press Reset or the page is rendered again.
//
// Hosting: the widget is rendered through createSandboxedWidgetIframe (html-embed-view.ts) — the same blob-URL iframe and flags as
// every html-embed widget and the Beat Box tab. The widget is found by the bundled-aware lookup (resolveWidgetFile); not copied.

import { setSrLabel } from './sr-label-core.ts';
import { MarkdownRenderChild, TFile, type App, type MarkdownPostProcessorContext, type Plugin } from 'obsidian';
import { createSandboxedWidgetIframe, releaseWidgetBlob } from './html-embed-view.ts';
import { attachAutoHeight } from './widget-auto-height.ts';
import { createUpdatedLabel, isLabelAttentive, type UpdatedLabel } from './updated-label-core.ts';
import { parseWidgetResize, type AutoHeightController } from './widget-auto-height-core.ts';
import { resolveWidgetFile } from './bundled-widget-lookup.ts';
import { RHYTHM_BOX_WIDGET_PATH, readRhythmNote } from './rhythm-edit-core.ts';
import {
  RHYTHM_EMBED_LANGUAGE,
  embedToolbarItems,
  embedToolbarState,
  UPDATED_FROM_NOTE_LABEL,
  UPDATED_FROM_NOTE_MS,
  createRhythmEmbedSession,
  noteNotFoundMessage,
  notRhythmMessage,
  embedHeightFor,
  parseRhythmEmbedSource,
  shouldRerenderAfterModify,
  widgetMissingMessage,
  type RhythmEmbedSession,
} from './rhythm-embed-core.ts';
import { musicEdition } from './music-edition-selected.ts';
import { scoreClickPlays } from './score-click-policy.ts';
import { computeRhythmScoreViaEngine } from './rhythm-score-engine.ts';
import { withBoxTheme } from './bench-frame-core.ts';
import { boxThemeNow, followBoxTheme, playback as coordinator } from './bench-frame-host.ts';
import { isScoreFirstVault } from './vault-profile-core.ts';

export interface RhythmEmbedHooks {
  /** Open the data note in its own tab (the plugin's Beat Box opener: a tab already showing it is reused). */
  openNote(file: TFile): void;
}

let embedCounter = 0;

export function registerRhythmEmbed(plugin: Plugin, hooks: RhythmEmbedHooks): void {
  try {
    plugin.registerMarkdownCodeBlockProcessor(RHYTHM_EMBED_LANGUAGE, (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
      ctx.addChild(new RhythmEmbed(plugin.app, hooks, source, el, ctx.sourcePath));
    });
  } catch (e) {
    console.warn('[forge] the forge-rhythm code-block processor did not register:', e);
  }
}

class RhythmEmbed extends MarkdownRenderChild {
  private readonly id = `rhythm-embed-${++embedCounter}`;
  private file!: TFile;
  private session: RhythmEmbedSession | null = null;
  private iframe: HTMLIFrameElement | null = null;
  private blobUrl: string | null = null;
  private bodyEl!: HTMLElement;
  private updatedEl: HTMLElement | null = null;
  /** Drain 2026-10-19-1500 — times the "Updated from note" label by ATTENTION (window focused, page visible, embed on screen), not by the wall clock. */
  private updatedLabel: UpdatedLabel | null = null;
  private onScreen = true;
  private screenObserver: IntersectionObserver | null = null;
  private readonly onAttention = (): void => { this.updatedLabel?.attentionChanged(); };
  private scoreBtn: HTMLButtonElement | null = null;
  /** Drain 2026-10-20-2100 — Reset and the "not saved" hint are a STATE (pristine / dirty), applied from the session's comparison (applyDirty). */
  private resetBtn: HTMLButtonElement | null = null;
  private hintEl: HTMLElement | null = null;
  private scoreHost: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private unloaded = false;
  /** 2026-12-24-1275: a score-first vault: the whole title, and the app's dark colours in the Beat Box. Every other vault: as it was. */
  private bench = false;
  private stopTheme: () => void = () => {};
  /** True while an inline error is shown in place of the widget (the session is gone): a later modify of the note re-renders. */
  private inErrorState = false;
  /** Drain 2026-10-18-1800 — sizes the iframe to the widget's content; null when the block gave an explicit `height:` (used as written). */
  private autoHeight: AutoHeightController | null = null;

  private readonly onMessage = (ev: MessageEvent): void => {
    // Only OUR iframe may talk to this embed (the widget makes the mirror check on its side).
    if (!this.iframe || ev.source !== this.iframe.contentWindow) return;
    const px = parseWidgetResize(ev.data);
    if (px !== null) { this.autoHeight?.request(px); return; }
    void this.session?.onWidgetMessage(ev.data);
  };

  constructor(
    private readonly app: App,
    private readonly hooks: RhythmEmbedHooks,
    private readonly source: string,
    el: HTMLElement,
    private readonly sourcePath: string,
  ) {
    super(el);
  }

  onload(): void {
    window.addEventListener('message', this.onMessage);
    window.addEventListener('focus', this.onAttention);
    window.addEventListener('blur', this.onAttention);
    document.addEventListener('visibilitychange', this.onAttention);
    coordinator.register(this.id, () => this.session?.stop());
    this.stopTheme = followBoxTheme(document, () => (this.bench ? this.iframe : null));
    // The data note changed on disk (the Beat Box tab autosaving, a hand edit, a sync): reload only if the playground has no local edits.
    this.registerEvent(this.app.vault.on('modify', (f) => {
      if (!this.file || f.path !== this.file.path) return;
      // Drain 2026-10-18-1800 — an embed in its error state has no session to hand this to; the note may be valid again (restored, fixed).
      if (shouldRerenderAfterModify({ hasSession: this.session !== null, inErrorState: this.inErrorState, unloaded: this.unloaded })) void this.render();
      else void this.session?.onNoteModified();
    }));
    void this.render();
  }

  onunload(): void {
    this.unloaded = true;
    this.releaseUpdatedLabel();
    window.removeEventListener('message', this.onMessage);
    window.removeEventListener('focus', this.onAttention);
    window.removeEventListener('blur', this.onAttention);
    document.removeEventListener('visibilitychange', this.onAttention);
    coordinator.unregister(this.id);
    this.stopTheme();
    this.session?.dispose();
    this.session = null;
    this.releaseIframe();
    musicEdition.stopPlayers(this.containerEl, (m, e) => console.error(m, e));
  }

  private releaseIframe(): void {
    this.autoHeight?.dispose();
    this.autoHeight = null;
    if (this.blobUrl) releaseWidgetBlob(this.blobUrl, 'rhythm embed released', { iframe: this.iframe });
    this.blobUrl = null;
    this.iframe = null;
  }

  /** An inline error in place of the widget — never thrown, never breaks the rest of the page. `openNote` offers the way out for a
   *  note that exists but is not (valid) rhythm data, so it can be fixed in its own tab. */
  private showError(message: string, openNote = false): void {
    this.inErrorState = true;
    this.releaseUpdatedLabel();
    this.session?.dispose();
    this.session = null;
    this.releaseIframe();
    coordinator.setPlaying(this.id, false);
    this.containerEl.empty();
    this.containerEl.addClass('forge-rhythm-embed');
    const box = this.containerEl.createDiv({ cls: 'forge-rhythm-embed-error' });
    box.createEl('p', { text: message });
    if (openNote && this.file) {
      const btn = box.createEl('button', { text: 'Open note' });
      btn.addEventListener('click', () => { this.hooks.openNote(this.file); });
    }
  }

  private async render(): Promise<void> {
    this.inErrorState = false;
    try {
      const parsed = parseRhythmEmbedSource(this.source);
      if (parsed.ok === false) {
        this.showError(`Rhythm embed: ${parsed.message}`);
        return;
      }
      const options = parsed.value;
      const target = this.app.metadataCache.getFirstLinkpathDest(options.target, this.sourcePath);
      if (!(target instanceof TFile)) {
        this.showError(noteNotFoundMessage(options.target));
        return;
      }
      this.file = target;
      const text = await this.app.vault.read(this.file);
      const note = readRhythmNote(text);                 // the Beat Box's own validation and wording
      if (note.ok === false) {
        this.showError(notRhythmMessage(note.message), true);
        return;
      }
      const widget = await resolveWidgetFile(this.app, RHYTHM_BOX_WIDGET_PATH);
      if (widget.ok === false) {
        this.showError(widgetMissingMessage(widget.message), true);
        return;
      }
      this.bench = await isScoreFirstVault(this.app.vault);
      if (this.bench) widget.html = withBoxTheme(widget.html, boxThemeNow(document));
      if (this.unloaded) return;

      const title = options.title ?? this.file.basename;
      this.containerEl.empty();
      this.containerEl.addClass('forge-rhythm-embed');
      const bar = this.containerEl.createDiv({ cls: 'forge-rhythm-embed-toolbar' });
      if (this.bench) bar.addClass('forge-rhythm-embed-bench');
      // Drain 2026-10-20-0900 — the title and the pill share ONE `lead` item (zero flex basis), so only the buttons decide whether the row wraps.
      const lead = bar.createDiv({ cls: 'forge-rhythm-embed-lead' });
      lead.createSpan({ cls: 'forge-rhythm-embed-title', text: title, attr: { title } });
      // Drain 2026-10-19-1500 — the label lives IN the toolbar row (no layout shift), is a polite live region, and is timed by attention.
      this.releaseUpdatedLabel();
      this.updatedEl = lead.createSpan({ cls: 'forge-rhythm-embed-updated forge-rhythm-embed-hidden', text: UPDATED_FROM_NOTE_LABEL, attr: { role: 'status', 'aria-live': 'polite' } });
      this.startUpdatedLabel(this.updatedEl);
      // Drain 2026-10-20-0900 §1 — ONE row: Open note, Score (music edition), Reset and the small "not saved" reminder, all from the model in
      // rhythm-embed-core.ts (the words and tooltips are pinned there). Reset and the reminder used to be drawn inside the iframe, as a second row.
      this.scoreBtn = null;
      this.resetBtn = null;
      this.hintEl = null;
      for (const item of embedToolbarItems({ music: musicEdition.id === 'music' })) {
        if (item.kind === 'hint') {
          this.hintEl = bar.createSpan({ cls: 'forge-rhythm-embed-hint', text: item.text, attr: { role: 'note', 'aria-description': item.title } });
          setSrLabel(this.hintEl, item.name ?? item.title);         // 2026-11-19-0925: a hidden name, no aria-label (Obsidian would draw a tooltip from it)
          continue;
        }
        const btn = bar.createEl('button', { text: item.text, attr: { 'aria-description': item.title } });
        if (item.name) setSrLabel(btn, item.name);
        if (item.id === 'open-note') btn.addEventListener('click', () => { this.hooks.openNote(this.file); });
        else if (item.id === 'score') { this.scoreBtn = btn; btn.addEventListener('click', () => { void this.toggleScore(); }); }
        else if (item.id === 'reset') { this.resetBtn = btn; btn.addEventListener('click', () => { void this.resetPlayground(); }); }
      }
      this.applyDirty(false);                              // pristine until the first edit: no hint, Reset quiet, from the first paint
      this.statusEl = this.containerEl.createDiv({ cls: 'forge-rhythm-embed-status' });
      this.bodyEl = this.containerEl.createDiv({ cls: 'forge-rhythm-embed-body' });

      this.session = createRhythmEmbedSession({
        noteName: this.file.basename,
        title,
        view: options.view,
        autoHeight: !options.heightExplicit,
        resetInHost: true,                               // the toolbar above draws Reset and "not saved"; the widget omits its own (an older widget ignores this)
        readNote: () => this.app.vault.read(this.file),
        post: (message) => { this.iframe?.contentWindow?.postMessage(message, '*'); },
        openNote: () => { if (this.file) this.hooks.openNote(this.file); },
        onPlaying: (playing) => coordinator.setPlaying(this.id, playing),
        showUpdated: () => { this.flashUpdated(); },
        onDirtyChange: (dirty) => { this.applyDirty(dirty); },
        showError: (message) => { this.showError(message, true); },
        computeScore: computeRhythmScoreViaEngine,
        setTimer: (fn, ms) => window.setTimeout(fn, ms),
        clearTimer: (h) => window.clearTimeout(h as number),
      });
      // Drain 2026-10-15-2230 — an explicit `height:` is used as written; otherwise the default follows what is IN the note (the compact
      // layout's height depends on its instrument / ring count — rhythm-embed-core.ts embedHeightFor, measured in real Chromium).
      const heightPx = options.heightExplicit ? options.heightPx : embedHeightFor(options.view, Object.keys(note.value.data.channels).length);
      const { iframe, blobUrl } = createSandboxedWidgetIframe(this.bodyEl, widget.html, `${heightPx}px`, { label: RHYTHM_BOX_WIDGET_PATH });
      this.iframe = iframe;
      this.blobUrl = blobUrl;
      // Drain 2026-10-18-1800 — without an explicit `height:` the widget measures itself and the iframe follows (the height above is the first paint).
      this.autoHeight = options.heightExplicit ? null : attachAutoHeight(iframe, { initial: heightPx, paneHeight: () => this.paneHeight() });
    } catch (e) {
      this.showError(`Rhythm embed: ${(e as Error)?.message ?? e}`);
    }
  }

  /** Drain 2026-10-18-1800 — the embed was reloaded because the note changed on disk: say so. Drain 2026-10-19-1500 — and make sure it is SEEN:
   *  the 4 s run only while the window is focused, the page visible and the embed on screen (updated-label-core.ts). */
  private flashUpdated(): void {
    this.updatedLabel?.flash();
  }

  private startUpdatedLabel(el: HTMLElement): void {
    this.onScreen = true;
    if (typeof IntersectionObserver === 'function') {
      this.screenObserver = new IntersectionObserver((entries) => {
        const last = entries[entries.length - 1];
        if (last) { this.onScreen = last.isIntersecting; this.updatedLabel?.attentionChanged(); }
      });
      this.screenObserver.observe(this.containerEl);
    }
    this.updatedLabel = createUpdatedLabel({
      ms: UPDATED_FROM_NOTE_MS,
      isAttentive: () => isLabelAttentive({ windowFocused: document.hasFocus(), pageVisible: document.visibilityState === 'visible', onScreen: this.onScreen }),
      now: () => Date.now(),
      show: () => { el.toggleClass('forge-rhythm-embed-hidden', false); },
      hide: () => { el.toggleClass('forge-rhythm-embed-hidden', true); },
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (id) => window.clearTimeout(id),
    });
  }

  private releaseUpdatedLabel(): void {
    this.updatedLabel?.dispose();
    this.updatedLabel = null;
    this.screenObserver?.disconnect();
    this.screenObserver = null;
  }

  /** The visible height of the pane this embed sits in (Reading view or Live Preview scroller); the window's when it cannot be found. */
  private paneHeight(): number {
    const pane = this.containerEl.closest('.markdown-preview-view, .cm-scroller, .view-content') as HTMLElement | null;
    return pane?.clientHeight || window.innerHeight;
  }

  /** Drain 2026-10-20-2100 — show or hide "not saved" and enable or disable Reset. The hint is made quiet with `visibility` (it keeps its room: the row does not shift), a disabled Reset is dimmed. */
  private applyDirty(dirty: boolean): void {
    const state = embedToolbarState(dirty);
    if (this.hintEl) {
      this.hintEl.toggleClass('forge-rhythm-embed-quiet', state.hintHidden);
      this.hintEl.setAttribute('aria-description', state.hintTitle);
      setSrLabel(this.hintEl, state.hintName);
      this.hintEl.setAttribute('aria-hidden', state.hintHidden ? 'true' : 'false');
    }
    if (this.resetBtn) {
      this.resetBtn.disabled = state.resetDisabled;
      this.resetBtn.setAttribute('aria-description', state.resetTitle);
      setSrLabel(this.resetBtn, state.resetName);
    }
  }

  /** Drain 2026-10-20-0900 §1 — the Reset button. If the Score is showing it is put away first (it engraved the very state being discarded), then the note is
   *  re-read and sent as a fresh load: the same path as the widget's own Reset used to take. Nothing is written. */
  private async resetPlayground(): Promise<void> {
    const session = this.session;
    if (!session) return;
    if (this.scoreHost) this.showBeatBox();
    this.statusEl?.setText('');
    await session.reset();
  }

  /** The Score is showing: put it away and show the Beat Box (the iframe was only hidden, so the student's edits are still there). */
  private showBeatBox(): void {
    if (!this.scoreHost) return;
    musicEdition.stopPlayers(this.scoreHost, (m, e) => console.error(m, e));
    this.scoreHost.remove();
    this.scoreHost = null;
    this.iframe?.toggleClass('forge-rhythm-embed-hidden', false);
    this.scoreBtn?.setText('Score');
  }

  /** Beat Box <-> engraved score of the CURRENT playground state (music edition). The iframe is kept (hidden), never rebuilt, so the
   *  student's edits survive a look at the score. Nothing is written. */
  private async toggleScore(): Promise<void> {
    const session = this.session;
    const iframe = this.iframe;
    const btn = this.scoreBtn;
    if (!session || !iframe || !btn) return;
    this.statusEl?.setText('');
    if (this.scoreHost) {                                // score showing -> back to the grid
      this.showBeatBox();
      return;
    }
    session.stop();                                      // the grid's audio must not run under the score
    const outcome = await session.currentScore();
    if (this.unloaded || this.session !== session) return;
    if (outcome.kind !== 'score') {
      this.statusEl?.setText(outcome.message);
      return;
    }
    const host = this.bodyEl.createDiv({ cls: 'forge-rhythm-score-host' });
    if (!musicEdition.renderTaggedMusicXML(host, outcome.payload, this.file.basename, { clickToPlay: scoreClickPlays })) {
      host.remove();
      this.statusEl?.setText('The score needs the music edition of the plugin.');
      return;
    }
    this.scoreHost = host;
    iframe.toggleClass('forge-rhythm-embed-hidden', true);
    btn.setText('Beat Box');
  }
}
