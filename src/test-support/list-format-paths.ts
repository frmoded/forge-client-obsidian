// 2026-12-04-1106 (stage A of the Description/Recipe plan): every write path, and the readers a write path leans on, applied to one list note. The P3 no-harm test of 1106 records what these give for the golden v1 notes BEFORE the seam
// existed (test/fixtures/list-format/v1-paths.json, made by `node --experimental-strip-types src/test-support/list-format-paths.ts --record` at b2c8b6a) and holds today's code to it, byte for byte (a sha256 of each text).
// The v2 tests run the same paths on the hand-converted v2 notes. Pure: no `obsidian`, no vault.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { listOfNote, writeListNote, writePhraseStrip } from '../sentence-list-note-core.ts';
import { replayGrammar, render, type ListKind } from '../sentence-list-core.ts';
import type { GrammarVault } from '../phrase-grammar-core.ts';
import { applyPhraseWrite, refreshPhraseNoteText, type PhraseParams } from '../phrase-core.ts';
import { applyArrangementWrite, type ArrangementParams } from '../arrangement-core.ts';
import { applyCompositionWrite, type CompositionParams } from '../composition-core.ts';
import { replaceDescriptionSection } from '../prompt-box-core.ts';
import { carryGroups, dropGroups, readGroups, writeGroups, writeNoteGroups } from '../group-note-core.ts';
import { customNoteText } from '../description-apply-core.ts';
import { repairForOpen } from '../note-open-repair-core.ts';
import { copyNoteText } from '../duplicate-note-core.ts';
import { readBarLines, writeBarNote } from '../bar-list-note-core.ts';
import { isMelodyNote } from '../melody-bar-core.ts';
import { writeMelodyNote } from '../melody-list-core.ts';
import { descriptionEditedByHand, handEditRefusalOf, pythonEditedByHand, recipeEditedByHand } from '../phrase-notes-core.ts';
import { extractDescription, extractPythonSection, extractRecipeSection } from '../v2-note-core.ts';

export interface Fixture { file: string; name: string; kind: ListKind | 'bar'; push: string }
export const FIXTURES: readonly Fixture[] = [
  { file: 'bar_101.md', name: 'bar_101', kind: 'bar', push: 'Note G3 on steps 4 and 12 for 1 step.' },             // a melody bar (bwv1007-mock)
  { file: 'bar_003.md', name: 'bar_003', kind: 'bar', push: 'Hit kick on step 3.' },                                  // a rhythm bar with no lines yet (music-playground)
  { file: 'phrase_016.md', name: 'phrase_016', kind: 'phrase', push: 'Move bar 2 after bar 5.' },
  { file: 'phrase_002.md', name: 'phrase_002', kind: 'phrase', push: 'Set the tempo to 90.' },
  { file: 'arr_001.md', name: 'arr_001', kind: 'arrangement', push: 'Play the [[rock]] kit at 50 percent volume.' },
  { file: 'comp_101.md', name: 'comp_101', kind: 'composition', push: 'Play [[phrase_101]].' },
];
export const VAULT: GrammarVault = { bars: ['bar_001', 'bar_007', 'bar_101'], phrases: ['phrase_001', 'phrase_002', 'phrase_016', 'phrase_101'], arrangements: ['arr_001'], compositions: ['comp_101'], kits: ['rock', 'latin'] };
export const FIXTURE_DIR = new URL('../../test/fixtures/list-format/', import.meta.url);
export const read = (dir: 'v1' | 'v2', file: string): string => readFileSync(new URL(`${dir}/${file}`, FIXTURE_DIR), 'utf8');

const sha = (s: string): string => createHash('sha256').update(s).digest('hex');
/** A result as the record keeps it: a text by its sha256 and length, everything else as it is. */
const keep = (v: unknown): unknown => {
  if (typeof v === 'string') return { sha256: sha(v), length: v.length };
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(keep);
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, keep(x)]));
};
const tryIt = (f: () => unknown): unknown => { try { return f(); } catch (e) { return { threw: String((e as Error).message) }; } };

/** Every path, by name, and what it gives for `text` (texts as they are: the record keeps their sha256). */
export function writePaths(text: string, fx: Fixture): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  out['read.extractDescription'] = extractDescription(text);
  out['read.extractRecipeSection'] = extractRecipeSection(text);
  out['read.extractPythonSection'] = extractPythonSection(text);
  out['read.readGroups'] = readGroups(text);
  out['read.descriptionEditedByHand'] = descriptionEditedByHand(text);
  out['read.recipeEditedByHand'] = recipeEditedByHand(text);
  out['read.pythonEditedByHand'] = pythonEditedByHand(text);
  out['read.handEditRefusalOf'] = handEditRefusalOf(text, true);
  out['write.replaceDescriptionSection'] = replaceDescriptionSection(text, '1. Play [[phrase_101]].');
  out['write.writeGroups.same'] = writeGroups(text, readGroups(text).groups);
  out['write.dropGroups'] = dropGroups(text);
  out['write.customNoteText'] = tryIt(() => customNoteText(text, fx.name));
  if (fx.kind === 'bar') {
    const lines = readBarLines(text)?.lines ?? [];
    out['read.readBarLines'] = readBarLines(text);
    const w = isMelodyNote(text) ? writeMelodyNote : writeBarNote;
    out['write.bar.same'] = tryIt(() => w(text, lines));
    out['write.bar.push'] = tryIt(() => w(text, [...lines, fx.push]));
    out['write.bar.pop'] = tryIt(() => w(text, lines.slice(0, -1)));
    out['write.copyNoteText'] = tryIt(() => copyNoteText(text, { family: 'bar', name: fx.name }, `${fx.name}_copy`, VAULT));
    return out;
  }
  const kind = fx.kind;
  const listed = listOfNote(text, kind, VAULT);
  out['read.listOfNote'] = listed;
  const replayOf = (list: readonly string[]) => { const r = replayGrammar(list, kind, { vault: VAULT }); return { params: r.params, list: r.list }; };
  const same = replayOf(listed.list), pushed = replayOf([...listed.list, fx.push]), popped = replayOf(listed.list.slice(0, -1));
  out['write.writeListNote.same'] = writeListNote(text, fx.name, kind, same);
  const push = writeListNote(text, fx.name, kind, pushed);
  out['write.writeListNote.push'] = push;
  out['write.writeListNote.pop'] = writeListNote(text, fx.name, kind, popped);
  if (push.ok) {
    out['write.writeNoteGroups.push'] = writeNoteGroups(text, push.text, listed.list, kind, { push: { words: 'one more line, please', who: 'typed', ts: 1796000000000 } });
    out['write.writeNoteGroups.carry'] = writeNoteGroups(text, push.text, listed.list, kind);
    out['write.carryGroups'] = carryGroups(push.text, kind);
  }
  const sentence = render(same.list, text.includes('\r\n') ? '\r\n' : '\n');
  if (same.params !== null) {
    if (kind === 'phrase') {
      out['write.applyPhraseWrite'] = applyPhraseWrite(text, same.params as PhraseParams, fx.name, true, sentence);
      out['write.writePhraseStrip'] = writePhraseStrip(text, fx.name, same.params as PhraseParams, VAULT);
    }
    if (kind === 'arrangement') out['write.applyArrangementWrite'] = applyArrangementWrite(text, fx.name, same.params as ArrangementParams, true, sentence);
    if (kind === 'composition') out['write.applyCompositionWrite'] = applyCompositionWrite(text, fx.name, same.params as CompositionParams, true, sentence);
  }
  if (kind === 'phrase') out['write.refreshPhraseNoteText'] = refreshPhraseNoteText(text, fx.name);
  out['write.repairForOpen'] = tryIt(() => repairForOpen(text, fx.name, kind, VAULT));
  out['write.copyNoteText'] = tryIt(() => copyNoteText(text, { family: kind, name: fx.name }, `${fx.name}_copy`, VAULT));
  return out;
}

/** What the record keeps of `writePaths`. */
export const recordOf = (text: string, fx: Fixture): unknown => keep(writePaths(text, fx));

if (process.argv.includes('--record')) {
  const all = Object.fromEntries(FIXTURES.map((fx) => [fx.file, recordOf(read('v1', fx.file), fx)]));
  writeFileSync(new URL('v1-paths.json', FIXTURE_DIR), `${JSON.stringify(all, null, 1)}\n`);
  console.log('recorded', Object.keys(all).length, 'fixtures');
}

/**
 * The hand conversion of a v1 note text to list_format 2, by text operations only (the oracle of 1106's tests; it never calls the seam). It made test/fixtures/list-format/v2 from v1, and it says what a v2 write must give: the v1 write's text,
 * converted. The stored stamps are MOVED, not recomputed (a v1 Description edited by hand stays a v2 Recipe edited by hand): recipe_hash takes the v1 description_hash; python_derived_from_recipe_hash takes it too when the v1 Python was derived
 * from the v1 Recipe as it stands in the stamps (else its own value); description_hash and recipe_derived_from_description_hash are the hash of the words; source_facet `description` becomes `recipe` (another value is kept). A bar only gets the key.
 */
export function toV2ByHand(v1: string, hash: (s: string) => string): string {
  const eol = v1.includes('\r\n') ? '\r\n' : '\n';
  let t = v1.replace(/^content_type: json(?=\r?$)/m, `content_type: json${eol}list_format: 2`);
  if (!/^# Description[ \t]*\r?$/m.test(v1) || !/^# Python[ \t]*\r?$/m.test(v1)) return t;          // a list note has the three sections; a bar (its provenance has no Python) only gets the key
  const words: string[] = [];
  t = t.replace(/^( {2}- ')(\{"p":)(.*)(')(\r?)$/gm, (_all, a: string, _b: string, rest: string, z: string, cr: string) => {
    const json = JSON.parse(`{"p":${rest}`.replace(/''/g, '\'')) as Record<string, unknown>;
    words.push(String(json.p));
    const { p: _p, ...without } = json;
    return `${a}${JSON.stringify(without).replace(/'/g, '\'\'')}${z}${cr}`;
  });
  const field = (k: string): string | null => new RegExp(`^${k}: (.*?)\\r?$`, 'm').exec(v1)?.[1] ?? null;
  const listBody = extractDescription(v1);
  const wordsBody = words.map((w, i) => `${i + 1}. ${w}`).join(eol);
  const head = t.slice(0, t.search(/^# Description[ \t]*\r?$/m)), tail = t.slice(t.search(/^# Python[ \t]*\r?$/m));
  t = `${head}# Description${eol}${eol}${wordsBody}${eol}${eol}# Recipe${eol}${eol}${listBody}${eol}${eol}${tail}`;
  const hw = hash(extractDescription(t.slice(t.search(/^# Description[ \t]*\r?$/m))));          // the words section alone (no front matter: read as it is written)
  const set = (k: string, v: string | null): void => { if (v !== null && field(k) !== null) t = t.replace(new RegExp(`^${k}: .*?(?=\\r?$)`, 'm'), `${k}: ${v}`); };
  const desc = field('description_hash'), recipe = field('recipe_hash'), derived = field('python_derived_from_recipe_hash');
  set('source_facet', field('source_facet') === 'description' ? 'recipe' : field('source_facet'));
  set('description_hash', hw); set('recipe_derived_from_description_hash', hw);
  set('recipe_hash', desc);
  set('python_derived_from_recipe_hash', derived !== null && derived === recipe ? desc : derived);
  return t;
}
