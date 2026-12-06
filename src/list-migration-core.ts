// 2026-12-05-1111 (stage B of the Description/Recipe plan, projects/description-and-recipe-plan-2026-12-04.md section 2) - the ONE-TIME migration of a list note to `list_format: 2`: the Recipe gets the canonical list (without the
// `(you said: ...)` markers), the Description the person's words (one line per group), `groups:` loses `p` and keeps who, model, card, ts and the line positions, the six stamps are recomputed. Pure: text in, verdict out (no `obsidian`, no
// vault, no clock: the caller says what "now" is). Both editions run it: the lean edition has no prompt stack (group-core.ts is the music edition's), so it gives a note WITHOUT `groups:` one group per line and refuses a note with them.
//
// HOW (no second converter): the note is written by the writer every list write uses (writeListNote: Description, Recipe, Python, json cache, links and stamps made again from the replay of the clean list), its stack is made complete (every
// line has its group: `stack` below), and the result is turned into format 2 by the seam that every format-2 write already goes through (list-format-core.ts fromListView: the stamps MOVE). Then the check: the Python and the json cache are
// byte-identical to the note before, the list reads back as the clean list, every Description line has its group, and no facet reads as edited by hand. Anything else REFUSES the note: it is never half written.
//
// IDEMPOTENT: a note already `list_format: 2` is skipped, so migrating a migrated vault changes nothing (`migrate(migrate(x)) === migrate(x)`).
import { familyOfPath, type Family } from './note-family-core.ts';
import { isBarPath } from './phrase-core.ts';
import { extractPhraseJsonBlock, isCustomNote, descriptionEditedByHand, recipeEditedByHand, pythonEditedByHand } from './phrase-notes-core.ts';
import { extractDescription, extractPythonSection } from './v2-note-core.ts';
import { fromListView, isListFormat2, listFormatRefusal } from './list-format-core.ts';
import { listOfNote, writeListNote } from './sentence-list-note-core.ts';
import { replayGrammar, splitSaid } from './sentence-list-core.ts';
import type { GrammarVault } from './phrase-grammar-core.ts';
import { oneLineGroup } from './group-stamp-core.ts';
import type { Group } from './group-core.ts';
import { sha256HexOfBytes } from './facet-sync-hash-core.ts';

export type Verdict = 'migrate' | 'skip-custom' | 'skip-no-list' | 'skip-done' | 'refused';
export interface NotePlan { path: string; verdict: Verdict; before: string; after?: string; why: string }
/** What the edition gives the migration for a note's stack: the stack where every line of `list` has its group, or a refusal. */
export type StackPort = (original: string, list: readonly string[], cleanOf: (raw: string) => string, wordsOf: (raw: string) => string, ts: number) => { ok: true; groups: Group[] } | { ok: false; message: string };

export const MIGRATE_COMMAND_NAME = 'Migrate notes to Description and Recipe';
export const RESTORE_COMMAND_NAME = 'Restore the notes from the migration';
export const LIST_FOLDERS = ['bars', 'phrases', 'arrangements', 'compositions'] as const;

const FRONT = /^---(\r?\n)([\s\S]*?)\r?\n---(?=[ \t]*(?:\r?\n|$))/;
const GROUPS_KEY = /^["']?groups["']?[ \t]*:/;
/** Does the front matter carry a `groups:` key (of any shape)? */
export const hasGroupsKey = (text: string): boolean => (FRONT.exec(text)?.[2] ?? '').split(/\r?\n/).some((l) => GROUPS_KEY.test(l));
/** A bar keeps its list in `lines:` (one item at least). */
const barHasLines = (text: string): boolean => { const ls = (FRONT.exec(text)?.[2] ?? '').split(/\r?\n/); const i = ls.findIndex((l) => /^lines[ \t]*:[ \t]*$/.test(l)); return i >= 0 && i + 1 < ls.length && /^[ \t]+-[ \t]/.test(ls[i + 1]); };

/** The note with `list_format: 2` in its front matter, after `content_type:` (where the seam puts it), else first. */
function withKey(text: string): string {
  const m = FRONT.exec(text);
  if (m === null) return text;
  const eol = m[1], lines = m[2].split(/\r?\n/);
  const at = lines.findIndex((l) => /^content_type[ \t]*:/.test(l));
  lines.splice(at < 0 ? 0 : at + 1, 0, 'list_format: 2');
  return `---${eol}${lines.join(eol)}${eol}---${text.slice(m[0].length)}`;
}

/** The YAML line of one group, as group-note-core.ts writes it (`{"p":...}` first; the characters YAML does not allow in a line escaped; single quotes doubled). */
const YAML_UNSAFE = /[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g;
const itemLine = (g: Group): string => `  - '${JSON.stringify({ p: g.p, ...g }).replace(YAML_UNSAFE, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).replace(/'/g, '\'\'')}'`;
/** The note with `groups:` set to `groups` (replacing the key and its items, or added at the end of the front matter). */
export function withGroupsBlock(text: string, groups: readonly Group[]): string {
  const m = FRONT.exec(text);
  if (m === null) return text;
  const eol = m[1], lines = m[2].split(/\r?\n/);
  let start = lines.findIndex((l) => GROUPS_KEY.test(l)), end = start + 1;
  if (start < 0) { start = lines.length; end = lines.length; } else while (end < lines.length && (lines[end] === '' || /^[\s\-#]/.test(lines[end]))) end++;
  const next = [...lines.slice(0, start), 'groups:', ...groups.map(itemLine), ...lines.slice(end)];
  return `---${eol}${next.join(eol)}${eol}---${text.slice(m[0].length)}`;
}

/** The lean edition's stack (no prompt stack in it): one typed group per line for a note without `groups:`; a note with them is refused. */
export const linesOnlyStack: StackPort = (original, list, cleanOf, wordsOf, ts) => {
  if (hasGroupsKey(original)) return { ok: false, message: 'it has prompts in `groups:`, and this edition has no prompt stack to carry them: run the migration from the music edition' };
  return { ok: true, groups: list.map((raw, i) => oneLineGroup(wordsOf(raw), list.slice(0, i + 1).map(cleanOf), ts)) };
};

const cacheOf = (text: string): string | null => { const b = extractPhraseJsonBlock(text); return b.ok ? text.slice(b.contentStart, b.contentEnd) : null; };
/**
 * 2026-12-05-1114: the json cache check. Byte for byte (1111's rule), with ONE exception: a `mode` key whose value is the default `vote` (today's writer leaves it out) is taken out of the old cache and the new one before they are compared.
 * Without such a key a difference of any kind (a value, a key, even whitespace) is still a difference. The note the migration writes carries the cache as today's writer writes it.
 */
const DEFAULT_MODE = 'vote';
function sameCache(before: string, after: string): boolean {
  const a = cacheOf(before), b = cacheOf(after);
  if (a === b) return true;
  if (a === null || b === null) return false;
  let x: unknown, y: unknown;
  try { x = JSON.parse(a); y = JSON.parse(b); } catch { return false; }
  const plain = (o: unknown): o is Record<string, unknown> => typeof o === 'object' && o !== null && !Array.isArray(o);
  if (!plain(x) || !plain(y) || (x.mode !== DEFAULT_MODE && y.mode !== DEFAULT_MODE)) return false;
  const strip = (o: Record<string, unknown>): string => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k, v]) => !(k === 'mode' && v === DEFAULT_MODE))));
  return strip(x) === strip(y);
}
const nameOf = (path: string): string => (path.split('/').pop() ?? path).replace(/\.md$/, '');
const cleanOf = (raw: string): string => splitSaid(raw).line;
const wordsOf = (raw: string): string => { const s = splitSaid(raw); return s.said !== null && s.said !== '' ? s.said : s.line; };

/** The plan for ONE note: its verdict, the text after (only `migrate`) and why, in words. `ts` is the time the groups the migration makes carry. */
export function migrateNote(path: string, text: string, vault: GrammarVault, ts: number, stack: StackPort): NotePlan {
  const plan = (verdict: Verdict, why: string, after?: string): NotePlan => (after === undefined ? { path, verdict, before: text, why } : { path, verdict, before: text, after, why });
  const refusal = listFormatRefusal(text);
  if (refusal !== null) return plan('refused', refusal);
  if (isListFormat2(text)) return plan('skip-done', 'already list_format: 2');
  if (isCustomNote(text)) return plan('skip-custom', 'a custom note (its Python is its own)');
  if (FRONT.exec(text) === null) return plan('skip-no-list', 'no front matter');
  if (isBarPath(path)) return barHasLines(text) ? plan('migrate', 'a bar: its list stays in `lines:`; only the key is added', withKey(text)) : plan('skip-no-list', 'a bar with no `lines:`');
  const kind: Family | null = familyOfPath(path);
  if (kind === null) return plan('skip-no-list', 'not a phrase, arrangement, composition or bar');
  const raw = listOfNote(text, kind, vault).list;
  if (raw.length === 0) return plan('skip-no-list', 'no list in its Description');
  const clean = raw.map(cleanOf);
  const replay = replayGrammar(clean, kind, { vault });
  const reworded = replay.list.findIndex((l, i) => l !== clean[i]);
  if (replay.list.length !== clean.length || reworded >= 0) return plan('refused', `line ${reworded + 1} would be written as "${replay.list[reworded] ?? ''}" instead of "${clean[reworded] ?? ''}"`);
  const w = writeListNote(text, nameOf(path), kind, { params: replay.params, list: replay.list });
  if (w.ok === false) return plan('refused', w.message);
  const s = stack(text, raw, cleanOf, wordsOf, ts);
  if (s.ok === false) return plan('refused', s.message);
  const v1 = withGroupsBlock(w.text, s.groups);
  const after = fromListView(v1, withKey(v1));
  // ---- the check: the music is the same, and the note reads as Forge wrote it ----
  if (extractPythonSection(after) !== extractPythonSection(text)) return plan('refused', 'its Python would change');
  if (!sameCache(text, after)) return plan('refused', 'its json cache would change');
  if (!isListFormat2(after)) return plan('refused', 'it would not read as list_format: 2');
  const back = listOfNote(after, kind, vault).list;
  if (back.length !== clean.length || back.some((l, i) => l !== clean[i])) return plan('refused', 'its list would not read back as it is');
  const words = extractDescription(after.slice(after.search(/^# Description[ \t]*\r?$/m))).split(/\r?\n/).filter((l) => l.trim() !== '').length;
  if (words !== s.groups.length) return plan('refused', `its Description would have ${words} lines for ${s.groups.length} groups`);
  if (descriptionEditedByHand(after) || recipeEditedByHand(after) || pythonEditedByHand(after)) return plan('refused', 'it would read as edited by hand');
  const said = raw.filter((l) => splitSaid(l).said !== null).length;
  return plan('migrate', `${clean.length} line${clean.length === 1 ? '' : 's'} in the Recipe, ${s.groups.length} in the Description${said > 0 ? `; ${said} "(you said: ...)" marker${said === 1 ? '' : 's'} moved to the Description` : ''}`, after);
}

// ---- the backup and its manifest ----
export const sha256 = (text: string): string => sha256HexOfBytes(new TextEncoder().encode(text));
export interface ManifestEntry { path: string; before: string; after: string | null; verdict: Verdict; why: string }
export interface Manifest { version: 1; ts: number; backup: string; notes: ManifestEntry[] }
const pad = (n: number): string => String(n).padStart(2, '0');
/** `.forge/migration-<YYYY-MM-DD>` of the local date of `ts`; `taken` says which folders exist (a second run the same day gets `-2`, `-3`, ...). */
export function backupFolder(ts: number, taken: (folder: string) => boolean): string {
  const d = new Date(ts), base = `.forge/migration-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (!taken(base)) return base;
  for (let k = 2; ; k++) if (!taken(`${base}-${k}`)) return `${base}-${k}`;
}
export const manifestOf = (plans: readonly NotePlan[], ts: number, backup: string): Manifest => ({ version: 1, ts, backup, notes: plans.map((p) => ({ path: p.path, before: sha256(p.before), after: p.after === undefined ? null : sha256(p.after), verdict: p.verdict, why: p.why })) });

/** What Restore does with each migrated note: put it back only while it is still exactly what the migration wrote. */
export function restorePlan(m: Manifest, current: (path: string) => string | null): { path: string; put: boolean; why: string }[] {
  return m.notes.filter((n) => n.verdict === 'migrate' && n.after !== null).map((n) => {
    const now = current(n.path);
    if (now === null) return { path: n.path, put: false, why: 'it is gone' };
    if (sha256(now) === n.before) return { path: n.path, put: false, why: 'it is already as it was before the migration' };
    return sha256(now) === n.after ? { path: n.path, put: true, why: 'put back' } : { path: n.path, put: false, why: 'it was changed after the migration (left as it is)' };
  });
}

// ---- the dry run's words ----
const COUNT_WORDS: Record<Verdict, string> = { migrate: 'to migrate', 'skip-done': 'already migrated', 'skip-custom': 'custom (skipped)', 'skip-no-list': 'without a list (skipped)', refused: 'refused (left as they are)' };
const countWords = (v: Verdict, n: number): string => (v === 'refused' && n === 1 ? 'refused (left as it is)' : COUNT_WORDS[v]);          // 2026-12-05-1114: "1 refused (left as it is)", "2 refused (left as they are)"
const NOTE_WORDS: Record<Verdict, string> = { migrate: 'migrate', 'skip-done': 'already migrated', 'skip-custom': 'custom (skipped)', 'skip-no-list': 'without a list (skipped)', refused: 'refused (left as it is)' };
export interface DryRun { title: string; lines: string[]; button: string | null }
/** The dry run: the counts, each note's verdict, the skips by name, the backup path, and what was checked (`engine`: the music edition drew each phrase before and after). */
export function dryRunText(plans: readonly NotePlan[], backup: string, engine: boolean): DryRun {
  const n = (v: Verdict) => plans.filter((p) => p.verdict === v).length;
  const go = n('migrate');
  const lines = [
    `${plans.length} list notes: ${(['migrate', 'skip-done', 'skip-custom', 'skip-no-list', 'refused'] as Verdict[]).map((v) => `${n(v)} ${countWords(v, n(v))}`).join(', ')}.`,
    engine ? 'Checked for each note: its Python and its json cache stay byte for byte the same (apart from a default "mode": "vote", which is no longer written), and the engine drew each phrase before and after: the same Score (music21\'s random part ids aside) and the same bars.'
      : 'Checked for each note: its Python and its json cache stay byte for byte the same (apart from a default "mode": "vote", which is no longer written). This edition has no engine, so no Score was drawn (the Score is made from the Python and the cache). The music edition also draws each phrase before and after.',
    `Before any note is written, each one is copied to ${backup}/<its path>, with manifest.json. "${RESTORE_COMMAND_NAME}" puts back every note that is still exactly what the migration wrote.`,
    ...plans.map((p) => `${p.path}: ${NOTE_WORDS[p.verdict]}: ${p.why}.`),
  ];
  return { title: MIGRATE_COMMAND_NAME, lines, button: go > 0 ? `Migrate ${go} note${go === 1 ? '' : 's'}` : null };
}
