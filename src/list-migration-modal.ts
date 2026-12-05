// 2026-12-05-1111 (stage B, the migration) - the two commands' Obsidian side: the vault as the runner's `MigrationIo` (notes through app.vault, the backup under `.forge/` through the adapter: a dot folder is not in the vault's index), the
// dry run's dialog ("Migrate N notes" or Cancel; nothing is written before the button), and Restore behind a confirmation. Called ONLY from the commands score-first.ts registers in a score-first vault; never at load.
import { Modal, TFile, type App } from 'obsidian';
import { loggedNotice } from './logged-notice.ts';
import { ConfirmModal } from './confirm-modal.ts';
import { vaultListsOf } from './description-wiring.ts';
import { listModel } from './list-model-selected.ts';
import { installedNoteRender } from './note-preflight-seam.ts';
import { linesOnlyStack, RESTORE_COMMAND_NAME, type DryRun } from './list-migration-core.ts';
import { planMigration, restoreMigration, restoreNotice, runMigration, runNotice, type MigrationIo } from './list-migration.ts';

/** The vault as the runner sees it. The engine check is the music edition's (the installed render and the list model's differ); lean has none. */
export function migrationIo(app: App): MigrationIo {
  const file = (p: string): TFile => { const f = app.vault.getAbstractFileByPath(p); if (!(f instanceof TFile)) throw new Error(`${p} is not in this vault`); return f; };
  const adapter = app.vault.adapter;
  const render = installedNoteRender();
  return {
    paths: () => app.vault.getFiles().filter((f) => f.extension === 'md').map((f) => f.path),
    read: (p) => app.vault.read(file(p)),
    process: async (p, fn) => { await app.vault.process(file(p), fn); },
    exists: (p) => adapter.exists(p),
    write: async (p, data) => {
      const parts = p.split('/'); let dir = '';
      for (const part of parts.slice(0, -1)) { dir = dir === '' ? part : `${dir}/${part}`; if (!(await adapter.exists(dir))) await adapter.mkdir(dir); }
      await adapter.write(p, data);
    },
    readRaw: async (p) => ((await adapter.exists(p)) ? adapter.read(p) : null),
    folders: async (p) => ((await adapter.exists(p)) ? (await adapter.list(p)).folders : []),
    vault: () => vaultListsOf(app),
    now: () => Date.now(),
    stack: (...a) => listModel.migration.stack(...a) ?? linesOnlyStack(...a),
    engine: listModel.present && render !== null ? { render, differ: listModel.simplify.differ } : null,
  };
}

class MigrationModal extends Modal {
  constructor(app: App, private readonly dry: DryRun, private readonly go: () => Promise<void>) { super(app); }
  onOpen(): void {
    const { contentEl, titleEl } = this;
    titleEl.setText(this.dry.title);
    contentEl.empty();
    const [counts, checked, backup, ...notes] = this.dry.lines;
    for (const line of [counts, checked, backup]) contentEl.createEl('p', { text: line });
    const list = contentEl.createEl('ul', { cls: 'forge-migration-notes' });
    for (const n of notes) list.createEl('li', { text: n });
    const row = contentEl.createDiv({ cls: 'forge-confirm-modal-buttons' });
    const cancel = row.createEl('button', { text: 'Cancel' });
    cancel.addEventListener('click', () => this.close());
    if (this.dry.button !== null) {
      const button = row.createEl('button', { text: this.dry.button, cls: 'mod-cta' });
      button.addEventListener('click', () => { button.disabled = true; this.close(); void this.go(); });
    }
    cancel.focus();          // what cannot be undone by a click: Enter cancels
  }
  onClose(): void { this.contentEl.empty(); }
}

/** "Migrate notes to Description and Recipe": the dry run in a dialog; the button runs it. */
export async function openMigration(app: App): Promise<void> {
  const io = migrationIo(app);
  try {
    const r = await planMigration(io);
    new MigrationModal(app, r.dry, async () => {
      try { loggedNotice(runNotice(await runMigration(io, r.plans, r.backup))); } catch (e) { console.error('Migrate failed', e); loggedNotice(`Migrate failed: ${(e as Error)?.message ?? e}. Notes written so far are listed in ${r.backup}/manifest.json.`); }
    }).open();
  } catch (e) { console.error('Migrate (dry run) failed', e); loggedNotice(`Migrate failed before writing anything: ${(e as Error)?.message ?? e}`); }
}

/** "Restore the notes from the migration": confirmed first, then only notes still exactly what the migration wrote. */
export async function restoreFromMigration(app: App): Promise<void> {
  const ok = await new ConfirmModal(app, { title: RESTORE_COMMAND_NAME, message: 'Put back the notes of the latest migration, from its backup in .forge/? Only a note that is still exactly what the migration wrote is put back; a note changed since is left as it is.', confirmText: 'Restore', focusCancel: true }).openAndWait();
  if (!ok) return;
  try { loggedNotice(restoreNotice(await restoreMigration(migrationIo(app)))); } catch (e) { console.error('Restore failed', e); loggedNotice(`Restore failed: ${(e as Error)?.message ?? e}`); }
}
