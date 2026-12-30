import { App, Modal, Notice, Setting, type TFile, type WorkspaceLeaf } from 'obsidian';
import { forgeNotice } from './forge-notice.ts';
import { type InputEnums } from './input-enums-core.ts';
import { type DerivedEnums } from './derived-enums-core.ts';
import {
  coerceRunInputValues,
  collectWidgetInput,
  renderWidget,
  type InputWidgets,
} from './input-widget-core.ts';
// Drain 2026-08-22-2300 (Forge panel F1) — the per-input decision loop
// moved to a shared core so the panel's Inputs strip renders exactly
// what this dialog renders. Precedence and initial values are that
// loop's, unchanged; only the location moved.
import { buildInputFieldModels } from './forge-panel-strip-core.ts';
// v0.2.207 — Build-step hardening drain caught a missing import:
// `actionTemplate` was referenced at line 369 without being imported.
// This is exactly the bug class v0.2.197 hit with extractRecipeSection.
// Pre-tsc, this would have manifested at runtime as a ReferenceError
// when cohort created a non-data snippet via the modal. The branch
// may have been unreachable in practice (only the data path is
// exercised by current cohort flows), but the dead code path was
// still a landmine waiting for refactor.
import { actionTemplate } from './modal-templates-core.ts';
import {
  initialInputValue,
  resolveSubmittedInputs,
  type InputDefaults,
} from './run-input-defaults-core.ts';
import { shouldSubmitOnKey } from './submit-on-key-core.ts';
import { takenNoteMessage } from './note-name-rules-core.ts';
import {
  FALLBACK_CONTENT_TYPES,
  binaryNotePaths,
  binaryTemplate,
  contentChoices,
  contentTypeDescription,
  describeNewNoteLocation,
  isBinaryContentType,
  isRhythmChoice,
  newNoteFolder,
  planNewNote,
  validateNoteName,
} from './new-note-core.ts';
import { BUNDLED_VAULT_NAME_SET } from './bundled-vault-extraction-core.ts';

// Blocking modal shown during generation. Clicking outside, the X button, and
// pressing Escape all funnel through close(); we no-op those until the caller
// invokes finish() so the user can't interact with the workspace mid-LLM call.
export class ForgeGenerationModal extends Modal {
  private allowClose = false;

  constructor(app: App, private label: string) {
    super(app);
  }

  onOpen() {
    const { contentEl, modalEl } = this;
    modalEl.addClass('forge-generation-modal');
    // Hide the default close button — there's no escape until generation completes.
    modalEl.querySelector('.modal-close-button')?.remove();

    const wrap = contentEl.createDiv({ cls: 'forge-generation-wrap' });
    const spinner = wrap.createDiv({ cls: 'forge-spinner' });
    spinner.createDiv({ cls: 'forge-spinner-ring' });
    wrap.createEl('p', { text: this.label, cls: 'forge-generation-label' });
  }

  close() {
    if (this.allowClose) super.close();
  }

  finish() {
    this.allowClose = true;
    super.close();
  }
}

export class ForgeFreezeModal extends Modal {
  private caller = '';
  private callee = '';

  constructor(
    app: App,
    private action: 'frozen' | 'live',
    private cached: { caller?: string; callee?: string },
    private onSubmit: (caller: string, callee: string) => void,
  ) {
    super(app);
    this.caller = cached.caller ?? '';
    this.callee = cached.callee ?? '';
  }

  onOpen() {
    const { contentEl } = this;
    const title = this.action === 'frozen' ? 'Freeze edge' : 'Unfreeze edge';
    contentEl.createEl('h2', { text: title });
    contentEl.createEl('p', {
      text: 'Identify the edge by qualified caller and callee snippet IDs (e.g. "authoring/foo", "forge-core/hello_registry").',
    });

    new Setting(contentEl)
      .setName('Caller')
      .addText(t => t.setValue(this.caller).setPlaceholder('authoring/caller_id').onChange(v => { this.caller = v.trim(); }));

    new Setting(contentEl)
      .setName('Callee')
      .addText(t => t.setValue(this.callee).setPlaceholder('authoring/callee_id').onChange(v => { this.callee = v.trim(); }));

    new Setting(contentEl).addButton(btn =>
      btn.setButtonText(this.action === 'frozen' ? 'Freeze' : 'Unfreeze').setCta().onClick(() => this.submit())
    );
  }

  onClose() {
    this.contentEl.empty();
  }

  private submit() {
    if (!this.caller || !this.callee) {
      void forgeNotice(this.app, 'Forge: caller and callee are required.');
      return;
    }
    this.close();
    this.onSubmit(this.caller, this.callee);
  }
}

// Drain 2026-08-25-2100 (plan F4) — `ForgeRunModal` lived here and is
// RETIRED. The Forge panel's Inputs strip is the input surface now, and
// the toolbar's Forge button derives rather than runs, so nothing is
// left to ask the user mid-gesture.
//
// The dialog's input-RENDERING core is not gone — it was extracted to
// forge-panel-strip-core.ts (buildInputFieldModels) and
// input-widget-core.ts by drain F1, and IS what the strip renders from.
// Only the modal shell went. If you are looking for how an input field
// gets built, it is there, not here.
//
// A grep-guard in forge-landing-core.test.ts fails the suite if the
// class name reappears anywhere under src/.

type SnippetType = 'action' | 'data';

// FALLBACK_CONTENT_TYPES, FENCE_LANG, SEED, dataTemplate and isBinaryContentType now live in
// new-note-core.ts (pure-core, tested). They were moved verbatim; only the text-type list gained yaml +
// musicxml (see that file).

// v0.2.77 — action templates extracted to a pure-core module so they
// can be tested directly. modal.ts re-exports them for any external
// importers that already point at this file.
//
// v0.2.133 — re-exports retired per v0.2.129 §2.2 audit + v0.2.133 §2
// re-audit. Zero internal consumers; tests import directly from
// modal-templates-core. External consumers (if any) should switch to
// the same import path.

// Map a binary MIME content_type to a canonical file extension. Falls back to
// the dropped file's own extension when we don't have a preferred one.
function extensionFor(contentType: string, originalName: string): string {
  const map: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'video/mp4': '.mp4',
    'jpeg': '.jpg',
  };
  if (map[contentType]) return map[contentType];
  const i = originalName.lastIndexOf('.');
  return i > 0 ? originalName.slice(i) : '';
}

// v0.2.108 — ActionShape selector removed. The free-english vs.
// canonical choice was a v0.2.77 authoring affordance but cohort
// signal (Tamar) reported it as noise on the New Snippet dialog.
// Default to free-english (English + LLM-generated Python). Users
// who want canonical compose can add `facet_form: canonical` in
// frontmatter post-create (or hand-author the snippet).
export class ForgeSnippetModal extends Modal {
  private snippetName = '';
  private snippetType: SnippetType = 'action';
  private contentType: string;
  private contentTypes: readonly string[];
  private contentTypeSetting?: Setting;
  private dropSetting?: Setting;
  private dropZoneEl?: HTMLElement;
  // v0.2.236 drain 2026-07-02-2130 — inline validation error el.
  // Shown when Create hits a duplicate path or other pre-flight
  // failure; dialog stays open so cohort can change the name.
  private validationEl?: HTMLElement;
  // For binary content_types: the file the user dropped (or picked). Held in
  // memory until submit; on submit we write it to <vault>/_assets/<name><ext>
  // and emit a wrapper .md with content_ref pointing there.
  private droppedFile: File | null = null;

  // contentTypes comes from /connect's response; the caller fetches it before
  // opening the modal. Falls back to a hardcoded list if absent (older backend
  // or /connect failed) so the modal still works without a live server.
  // `hooks.openRhythmNote` (drain 2026-10-20-1700): how a created rhythm note is opened in the Beat Box (the plugin's own opener).
  constructor(app: App, contentTypes?: string[], private readonly hooks: { openRhythmNote?(file: TFile, leaf: WorkspaceLeaf): Promise<void> } = {}) {
    super(app);
    this.contentTypes = (contentTypes && contentTypes.length > 0)
      ? contentTypes
      : FALLBACK_CONTENT_TYPES;
    this.contentType = this.contentTypes[0];
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: 'New Forge note' });

    // beat_as_data Phase 0.5: where the note will land depends on the active file (see new-note-core.ts).
    // Computed once at open — the dialog is modal, so the active file cannot change while it is up.
    const folder = newNoteFolder(this.app.workspace.getActiveFile()?.path, BUNDLED_VAULT_NAME_SET);

    new Setting(contentEl)
      .setName('Note name')
      .setDesc(describeNewNoteLocation(folder))
      .addText(text => {
        text.setPlaceholder('my-action-note').onChange(v => {
          this.snippetName = v.trim();
          this.onFieldEdited();
        });
        // Drain 2026-08-03-1245 — Enter submits, so naming a note never
        // requires reaching for the mouse. `isComposing` guards IME
        // input (a Japanese/Chinese composition commits with Enter and
        // must not also fire create); Shift-Enter is left alone so the
        // field can become a textarea later without a surprise.
        text.inputEl.addEventListener('keydown', evt => {
          if (!shouldSubmitOnKey(evt)) return;
          evt.preventDefault();
          void this.submit();
        });
      });

    new Setting(contentEl)
      .setName('Note type')
      .addDropdown(drop =>
        drop
          .addOption('action', 'Action')
          .addOption('data', 'Data')
          .setValue(this.snippetType)
          .onChange(v => {
            this.snippetType = v as SnippetType;
            this.onFieldEdited();
            this.updateContentTypeVisibility();
          })
      );

    // v0.2.108 — action shape selector removed.
    this.contentTypeSetting = new Setting(contentEl)
      .setName('Content type')
      .setDesc(contentTypeDescription(this.contentType))
      .addDropdown(drop => {
        // Drain 2026-10-20-1700 — the backend's list plus "Rhythm (Beat Box)" right after json (new-note-core.ts contentChoices).
        for (const c of contentChoices(this.contentTypes)) drop.addOption(c.value, c.label);
        drop.setValue(this.contentType).onChange(v => {
          this.contentType = v;
          this.onFieldEdited();
          this.contentTypeSetting?.setDesc(contentTypeDescription(v));   // drain 2026-10-20-1700: the sentence under the menu follows the choice
          this.updateContentTypeVisibility();
        });
      });

    this.dropSetting = new Setting(contentEl)
      .setName('Asset file')
      .setDesc('Drop a file here (or click to browse). The bytes live in <vault>/_assets/, the .md just points at them.');
    this.dropZoneEl = this.dropSetting.controlEl.createDiv({ cls: 'forge-modal-drop' });
    this.dropZoneEl.setText('Drop file here, or click to choose');
    this.attachDropHandlers(this.dropZoneEl);

    this.updateContentTypeVisibility();

    // v0.2.236 drain 2026-07-02-2130 — inline validation area.
    // Rendered ABOVE the Create button so the error is visible right
    // where cohort will click next. Hidden by default; populated on
    // duplicate-name or other pre-flight failure.
    this.validationEl = contentEl.createEl('div', {
      cls: 'forge-modal-validation',
    });

    new Setting(contentEl)
      .addButton(btn =>
        btn
          .setButtonText('Create')
          .setCta()
          .onClick(() => this.submit())
      );
  }

  onClose() {
    this.contentEl.empty();
  }

  /** v0.2.236 drain 2026-07-02-2130 — show an inline validation error.
   *  Keeps the dialog open so cohort can change the name and retry. */
  private showValidationError(message: string): void {
    if (!this.validationEl) return;
    this.validationEl.setText(message);
    this.validationEl.addClass('is-visible');
  }

  private clearValidationError(): void {
    if (!this.validationEl) return;
    this.validationEl.setText('');
    this.validationEl.removeClass('is-visible');
  }

  // Any edit to a field the last error was about makes that message stale — clear it now rather than leaving it
  // on screen until the next submit (drain 2026-10-04-2200 F3).
  private onFieldEdited() {
    this.clearValidationError();
  }

  private attachDropHandlers(el: HTMLElement) {
    el.addEventListener('click', () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.onchange = () => {
        const f = inp.files?.[0];
        if (f) this.setDroppedFile(f);
      };
      inp.click();
    });
    el.addEventListener('dragover', e => {
      e.preventDefault();
      el.addClass('is-active');
    });
    el.addEventListener('dragleave', () => { el.removeClass('is-active'); });
    el.addEventListener('drop', e => {
      e.preventDefault();
      el.removeClass('is-active');
      const f = e.dataTransfer?.files?.[0];
      if (f) this.setDroppedFile(f);
    });
  }

  private setDroppedFile(f: File) {
    this.droppedFile = f;
    this.onFieldEdited();
    if (this.dropZoneEl) {
      this.dropZoneEl.empty();
      const kb = (f.size / 1024).toFixed(1);
      this.dropZoneEl.setText(`${f.name} — ${kb} KB`);
    }
  }

  private updateContentTypeVisibility() {
    if (!this.contentTypeSetting || !this.dropSetting) return;
    const isData = this.snippetType === 'data';
    const isBinary = isData && isBinaryContentType(this.contentType);
    this.contentTypeSetting.settingEl.style.display = isData ? '' : 'none';
    this.dropSetting.settingEl.style.display = isBinary ? '' : 'none';
  }

  private async submit() {
    this.clearValidationError();
    if (!this.snippetName) {
      this.showValidationError('Snippet name is required.');
      void forgeNotice(this.app, 'Note creation failed: name is required.', 'error');
      return;
    }

    // Before ANY vault lookup or write: a "/" would otherwise surface as a raw ENOENT carrying an absolute path.
    const nameCheck = validateNoteName(this.snippetName);
    if (nameCheck.ok === false) {
      this.showValidationError(nameCheck.message);
      void forgeNotice(this.app, `Note creation failed: ${nameCheck.message}`, 'error');
      return;
    }

    if (this.snippetType === 'data' && isBinaryContentType(this.contentType)) {
      await this.submitBinary();
      return;
    }

    // beat_as_data Phase 0.5 + drain 2026-10-20-1700: ONE decision (planNewNote in new-note-core.ts) — the name check, the active file's folder (vault root when none, or when the
    // active file is inside a plugin-managed bundled library folder), the duplicate check on that exact path (v0.2.236: path-scoped, nothing is overwritten or auto-suffixed) and,
    // for a data note, its content (the Rhythm (Beat Box) choice makes the starter rhythm note).
    const plan = planNewNote({
      activeFilePath: this.app.workspace.getActiveFile()?.path,
      name: this.snippetName,
      type: this.snippetType,
      choice: this.contentType,
      managedTopLevelDirs: BUNDLED_VAULT_NAME_SET,
      taken: (name) => takenNoteMessage(this.app, name),
    });
    if (plan.ok === false) {
      this.showValidationError(plan.message);
      void forgeNotice(this.app, `Note creation failed: ${plan.message}`, 'error');
      return;
    }
    const path = plan.path;

    // Drain 2026-08-03-1610 — actionTemplate is async now: it stamps
    // the full hexa-state at creation, and the hashes come from
    // SubtleCrypto. submit() is already async, so this is an await.
    const content = plan.content ?? await actionTemplate(this.snippetName);
    const isRhythm = this.snippetType === 'data' && isRhythmChoice(this.contentType);

    let file;
    try {
      file = await this.app.vault.create(path, content);
    } catch (e) {
      const cause = e instanceof Error ? e.message : String(e);
      this.showValidationError(
        `Could not create "${path}" — ${cause}. Check the name and retry.`,
      );
      void forgeNotice(
        this.app,
        `Note creation failed: vault.create raised — ${cause}`,
        'error',
      );
      return;
    }

    void forgeNotice(
      this.app,
      `Created ${isRhythm ? 'rhythm' : this.snippetType} note: ${path}`,
      'success',
    );
    this.close();

    // Open the new file so the user can immediately start authoring — the
    // whole point of the data snippet is the body content they're about to
    // paste, so saving them a second click matters.
    try {
      const leaf = this.app.workspace.getLeaf(false);
      await leaf.openFile(file);
      // Drain 2026-10-20-1700 — a rhythm note opens in the BEAT BOX, in this tab and focused, through the plugin's own opener (the Phase 5c default-view swap would do the same
      // once the metadata cache has the frontmatter; this does not wait for it, and it is idempotent with it).
      if (isRhythm) await this.hooks.openRhythmNote?.(file, leaf);
    } catch (e) {
      console.error('ForgeSnippetModal.submit: could not open newly created snippet', e);
    }
  }

  // Binary submit: copy the dropped bytes into <vault>/_assets/<name><ext>,
  // then write the wrapper .md with content_ref pointing at the asset.
  private async submitBinary() {
    this.clearValidationError();
    if (!this.droppedFile) {
      this.showValidationError(
        'Drop a file first — binary data snippets need an asset.',
      );
      void forgeNotice(
        this.app,
        'Note creation failed: binary data snippet needs an asset (no file dropped).',
        'error',
      );
      return;
    }

    const ext = extensionFor(this.contentType, this.droppedFile.name);
    const { assetRel, mdRel } = binaryNotePaths(
      this.app.workspace.getActiveFile()?.path, this.snippetName, ext, BUNDLED_VAULT_NAME_SET,
    );

    // v0.2.236 drain 2026-07-02-2130 — pre-flight duplicate check
    // on both the wrapper .md AND the asset file. Either conflict
    // aborts + keeps dialog open.
    const taken = takenNoteMessage(this.app, this.snippetName);
    if (taken !== null) {
      this.showValidationError(taken);
      void forgeNotice(this.app, `Note creation failed: ${taken}`, 'error');
      return;
    }
    const existingAsset = this.app.vault.getAbstractFileByPath(assetRel);
    if (existingAsset) {
      this.showValidationError(
        `An asset already exists at ${assetRel}. Choose a different name.`,
      );
      void forgeNotice(
        this.app,
        `Note creation failed: asset "${assetRel}" already exists.`,
        'error',
      );
      return;
    }

    // Ensure the assets dir exists. createFolder throws if it already does;
    // we swallow that and continue.
    try {
      await this.app.vault.createFolder('_assets');
    } catch {
      /* dir already exists — fine */
    }

    let buf: ArrayBuffer;
    try {
      buf = await this.droppedFile.arrayBuffer();
    } catch (e) {
      console.error('Forge: failed to read dropped file bytes', e);
      const cause = e instanceof Error ? e.message : String(e);
      this.showValidationError(`Could not read dropped file — ${cause}.`);
      void forgeNotice(
        this.app,
        `Note creation failed: could not read dropped file — ${cause}`,
        'error',
      );
      return;
    }

    try {
      await this.app.vault.createBinary(assetRel, buf);
    } catch (e) {
      console.error('Forge: createBinary failed', e);
      const cause = e instanceof Error ? e.message : String(e);
      this.showValidationError(
        `Could not write asset ${assetRel} — ${cause}.`,
      );
      void forgeNotice(
        this.app,
        `Note creation failed: createBinary raised — ${cause}`,
        'error',
      );
      return;
    }

    let mdFile;
    try {
      const md = binaryTemplate(this.snippetName, this.contentType, assetRel);
      mdFile = await this.app.vault.create(mdRel, md);
    } catch (e) {
      console.error('Forge: create wrapper .md failed', e);
      const cause = e instanceof Error ? e.message : String(e);
      this.showValidationError(
        `Wrote ${assetRel} but could not create wrapper .md — ${cause}.`,
      );
      void forgeNotice(
        this.app,
        `Note creation failed: wrote ${assetRel} but wrapper .md — ${cause}`,
        'error',
      );
      return;
    }

    void forgeNotice(
      this.app,
      `Created data note: ${mdRel} + ${assetRel}`,
      'success',
    );
    this.close();
    try {
      await this.app.workspace.getLeaf(false).openFile(mdFile);
    } catch (e) {
      console.error('ForgeSnippetModal.submitBinary: could not open newly created snippet', e);
    }
  }
}

// Lightweight modal for the "Save as data snippet" output-panel button.
// Single name field; content_type is auto-detected upstream and shown as
// read-only context. Content is captured at click time and passed in via
// the onCreate callback, which writes the file and returns success.
export class ForgeSaveDataModal extends Modal {
  private name: string;

  constructor(
    app: App,
    suggestedName: string,
    private contentType: string,
    private onCreate: (name: string) => Promise<boolean>,
  ) {
    super(app);
    this.name = suggestedName;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: 'Save as data snippet' });
    contentEl.createEl('p', {
      text: `content_type: ${this.contentType}  (auto-detected from result)`,
      cls: 'forge-modal-meta',
    });

    new Setting(contentEl)
      .setName('Snippet name')
      .addText(text => {
        text.setValue(this.name).onChange(v => { this.name = v.trim(); said.setText(''); said.removeClass('is-visible'); });
        // Pre-select so the suggested name is easy to overwrite.
        setTimeout(() => { text.inputEl.focus(); text.inputEl.select(); }, 0);
      });

    // 2026-12-30-1329a: a name that a note in any folder has is refused here, in the dialog, as "New Forge note" does
    const said = contentEl.createEl('div', { cls: 'forge-modal-validation' });
    new Setting(contentEl).addButton(btn =>
      btn.setButtonText('Save').setCta().onClick(async () => {
        if (!this.name) {
          void forgeNotice(this.app, 'Forge: name is required.');
          return;
        }
        const taken = takenNoteMessage(this.app, this.name);
        if (taken !== null) { said.setText(taken); said.addClass('is-visible'); return; }
        const ok = await this.onCreate(this.name);
        if (ok) this.close();
      }),
    );
  }

  onClose() {
    this.contentEl.empty();
  }
}
