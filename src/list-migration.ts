// 2026-12-05-1111 (stage B, the migration) - the RUNNER of "Migrate notes to Description and Recipe" and "Restore the notes from the migration": the dry run (each note's verdict, the engine check, nothing written), the run (every note
// copied to the backup and manifest.json written BEFORE any note; then each note written only while it is still what the dry run read) and the restore (only notes still exactly what the migration wrote). No `obsidian`: score-first.ts
// gives it the vault (`MigrationIo`), the tests give it an in-memory one. It never runs on load: only the two commands call it.
import { backupFolder, dryRunText, LIST_FOLDERS, manifestOf, migrateNote, restorePlan, sha256, type DryRun, type Manifest, type NotePlan, type StackPort } from './list-migration-core.ts';
import type { GrammarVault } from './phrase-grammar-core.ts';

interface Rendered { xml: string; bars: string }
export interface MigrationIo {
  /** The paths of the notes in the four list folders. */
  paths(): string[];
  read(path: string): Promise<string>;
  /** Write a note through the vault (`fn` gets what is on disk now). */
  process(path: string, fn: (current: string) => string): Promise<void>;
  /** The adapter: any path, `.forge/` too. */
  exists(path: string): Promise<boolean>;
  write(path: string, data: string): Promise<void>;
  readRaw(path: string): Promise<string | null>;
  /** The folders directly in `path`, each as a full path. */
  folders(path: string): Promise<string[]>;
  vault(): GrammarVault;
  now(): number;
  stack: StackPort;
  /** The music edition's engine check (null: the lean edition, which has none). */
  engine: { render: (path: string, content: string) => Promise<({ ok: true } & Rendered) | { ok: false; message: string }>; differ: (before: Rendered, after: Rendered) => string | null } | null;
}

const inFolders = (p: string): boolean => LIST_FOLDERS.some((d) => p.startsWith(`${d}/`)) && p.endsWith('.md');

/** The engine check of one planned note: a phrase is drawn before and after (music edition); a difference, or a phrase the engine cannot draw, refuses it. Other notes are checked by their Python and cache (the core). */
async function engineCheck(io: MigrationIo, p: NotePlan): Promise<NotePlan> {
  if (io.engine === null || p.verdict !== 'migrate' || !p.path.startsWith('phrases/')) return p;
  const a = await io.engine.render(p.path, p.before), b = await io.engine.render(p.path, p.after ?? p.before);
  if (a.ok === false || b.ok === false) return { path: p.path, verdict: 'refused', before: p.before, why: `the engine could not draw it, so the Score could not be checked (${a.ok === false ? a.message : (b as { message: string }).message})` };
  const diff = io.engine.differ(a, b);
  return diff === null ? { ...p, why: `${p.why}; the engine drew it the same before and after` } : { path: p.path, verdict: 'refused', before: p.before, why: `the engine drew it differently after: ${diff}` };
}

/** The dry run: every note's plan (engine-checked), the backup folder it would use, and the dialog's words. Writes nothing. */
export async function planMigration(io: MigrationIo): Promise<{ plans: NotePlan[]; backup: string; dry: DryRun }> {
  const ts = io.now(), vault = io.vault();
  const plans: NotePlan[] = [];
  for (const path of io.paths().filter(inFolders).sort()) plans.push(await engineCheck(io, migrateNote(path, await io.read(path), vault, ts, io.stack)));
  const taken = new Set<string>();
  for (const f of await io.folders('.forge')) taken.add(f);
  const backup = backupFolder(ts, (f) => taken.has(f));
  return { plans, backup, dry: dryRunText(plans, backup, io.engine !== null) };
}

/** The run: the backup of every note to migrate and manifest.json first, then each note (only while it is still what the dry run read: one changed since is named and left). */
export async function runMigration(io: MigrationIo, plans: readonly NotePlan[], backup: string): Promise<{ written: string[]; changed: string[]; manifest: string }> {
  const go = plans.filter((p) => p.verdict === 'migrate');
  for (const p of go) await io.write(`${backup}/${p.path}`, p.before);
  const manifest = `${backup}/manifest.json`;
  await io.write(manifest, `${JSON.stringify(manifestOf(plans, io.now(), backup), null, 1)}\n`);
  const written: string[] = [], changed: string[] = [];
  for (const p of go) {
    let ok = false;
    await io.process(p.path, (cur) => { ok = cur === p.before && p.after !== undefined; return ok ? p.after ?? cur : cur; });
    (ok ? written : changed).push(p.path);
  }
  return { written, changed, manifest };
}

/** Restore: the latest migration's manifest; every migrated note still exactly what the migration wrote gets its backup back (the backup itself checked against the manifest). */
export async function restoreMigration(io: MigrationIo): Promise<{ folder: string | null; put: string[]; left: { path: string; why: string }[] }> {
  let best: Manifest | null = null;
  for (const f of await io.folders('.forge')) {
    if (!/\/migration-[^/]*$/.test(f)) continue;
    const raw = await io.readRaw(`${f}/manifest.json`);
    if (raw === null) continue;
    try { const m = JSON.parse(raw) as Manifest; if (m.version === 1 && Array.isArray(m.notes) && (best === null || m.ts > best.ts || (m.ts === best.ts && f > best.backup))) best = { ...m, backup: f }; } catch { /* not a manifest: skipped */ }
  }
  if (best === null) return { folder: null, put: [], left: [] };
  const m = best, now = new Map<string, string | null>();
  for (const n of m.notes) now.set(n.path, await io.readRaw(n.path));
  const put: string[] = [], left: { path: string; why: string }[] = [];
  for (const r of restorePlan(m, (p) => now.get(p) ?? null)) {
    if (!r.put) { left.push({ path: r.path, why: r.why }); continue; }
    const entry = m.notes.find((n) => n.path === r.path);
    if (entry === undefined) continue;
    const copy = await io.readRaw(`${m.backup}/${r.path}`);
    if (copy === null || sha256(copy) !== entry.before) { left.push({ path: r.path, why: 'its backup is missing or not the note as it was' }); continue; }
    let ok = false;
    await io.process(r.path, (cur) => { ok = sha256(cur) === entry.after; return ok ? copy : cur; });
    if (ok) put.push(r.path); else left.push({ path: r.path, why: 'it was changed after the migration (left as it is)' });
  }
  return { folder: m.backup, put, left };
}

/** The Notice after a run and after a restore. */
export const runNotice = (r: { written: string[]; changed: string[]; manifest: string }): string => `Migrated ${r.written.length} note${r.written.length === 1 ? '' : 's'} to Description and Recipe.${r.changed.length > 0 ? ` Not written, changed since the dry run: ${r.changed.join(', ')}.` : ''} Backup: ${r.manifest.replace(/\/manifest\.json$/, '')}.`;
export const restoreNotice = (r: { folder: string | null; put: string[]; left: { path: string; why: string }[] }): string => r.folder === null ? 'There is no migration to restore from (no .forge/migration-*/manifest.json).'
  : `Restored ${r.put.length} note${r.put.length === 1 ? '' : 's'} from ${r.folder}.${r.left.length > 0 ? ` Left as they are: ${r.left.map((l) => `${l.path} (${l.why})`).join('; ')}.` : ''}`;
