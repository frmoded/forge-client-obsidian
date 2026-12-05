// 2026-12-04-1106 (stage A of the Description/Recipe plan, projects/description-and-recipe-plan-2026-12-04.md sections 1, 2 and 4) - THE SEAM between the two layouts of a list note. Every reader and writer of a list reads both through it.
//
// `list_format: 2` in the front matter: `# Recipe` holds the canonical numbered list (what `# Description` holds in a format-1 note, `(you said: ...)` markers and all) and `# Description` holds the person's own words, one numbered line per
// group of `groups:` (line k is group k's words; the items keep who, model, card, ts and the line positions, without `p`). No key, or `list_format: 1`: format 1, today's layout. Any other value: a format this Forge does not know; every write of
// it is REFUSED (`unknownListFormatRefusal`) and the note is left exactly as it is. A bar keeps its list in `lines:` in both formats: for a bar the key changes nothing else.
//
// HOW: the plugin's readers and writers were written for format 1, and they stay so. A format-2 note is shown to them as its VIEW, the format-1 text it stands for (`asListView`), and what a writer makes of the view is turned back into
// format 2 (`fromListView`). The primitives call the seam themselves (extractDescription, readGroups, the three "edited by hand" checks, the facet-hash readers, renderSourceChainNote, writeGroups, replaceDescriptionSection), so none of
// their 54 call sites changed (47 of extractDescription and 7 of listOfNote in production; replaceDescriptionSection is called by tests only). A format-1 note never enters the view: every function here gives it back as it is (the P3 no-harm test of 1106 holds every write path to what it gave before).
//
// The stamps MOVE between the two (never recomputed on the way in, so a list edited by hand stays edited by hand): the view's description_hash, recipe_hash and recipe_derived_from_description_hash are the v2 recipe_hash (the hash of the
// list); its python_hash and python_derived_from_recipe_hash are the v2 ones; its source_facet `description` is the v2 `recipe`. On the way back the v2 recipe_hash is the view's description_hash, python_derived_from_recipe_hash follows it
// when the view's Python was derived from its Recipe, and description_hash and recipe_derived_from_description_hash are the hash of the words.
// Pure strings: no `obsidian`, no vault. It imports no other note module (v2-note-core and group-note-core import it).
import { facetHashSync } from './facet-sync-hash-core.ts';

export type ListFormat = 1 | 2 | { unknown: string };

const FRONT = /^---(\r?\n)([\s\S]*?)\r?\n---(?=[ \t]*(?:\r?\n|$))/;
const KEY = /^list_format[ \t]*:[ \t]*(.*?)[ \t]*$/;
/** The key the view carries instead of `list_format: 2` (so a reader inside a writer reads the view as format 1, and the line keeps its place). */
const VIEW_KEY = 'list_format_view: 2';

/** The format a note says in its front matter: absent = 1. */
export function listFormatOf(text: string): ListFormat {
  if (typeof text !== 'string' || !text.includes('list_format')) return 1;
  const m = FRONT.exec(text);
  if (m === null) return 1;
  for (const line of m[2].split(/\r?\n/)) {
    const k = KEY.exec(line);
    if (k !== null) return k[1] === '1' ? 1 : k[1] === '2' ? 2 : { unknown: k[1] };
  }
  return 1;
}
export const isListFormat2 = (text: string): boolean => listFormatOf(text) === 2;
/** The raw value of a format this Forge does not know, or null. */
export function unknownListFormat(text: string): string | null { const f = listFormatOf(text); return typeof f === 'object' ? f.unknown : null; }
/** The one sentence every list write answers a note of an unknown format with. */
export const unknownListFormatRefusal = (raw: string): string => `Not saved: this note says list_format: ${raw}, and this Forge reads only 1 and 2. Update Forge, then try again.`;
/** The refusal for `text`, or null when its format is one this Forge reads. */
export function listFormatRefusal(text: string): string | null { const raw = unknownListFormat(text); return raw === null ? null : unknownListFormatRefusal(raw); }

// ---- sections, as the plugin's own extractors read them (v2-note-core: `^# Name\s*$`, the body to the next heading, leading blank lines and trailing white space dropped) ----
const heading = (text: string, name: string): RegExpExecArray | null => new RegExp(`^# ${name}[ \\t]*\\r?$`, 'm').exec(text);
const trimBody = (raw: string): string => raw.replace(/^\s*\n/, '').replace(/\s+$/, '');
interface Sections { head: string; description: string; recipe: string; tail: string }
/** The note cut at its three headings (Description, Recipe, Python, in that order), or null when it is not laid out so. */
function sectionsOf(text: string): Sections | null {
  const d = heading(text, 'Description'), r = heading(text, 'Recipe'), p = heading(text, 'Python');
  if (d === null || r === null || p === null || !(d.index < r.index && r.index < p.index)) return null;
  return { head: text.slice(0, d.index), description: trimBody(text.slice(d.index + d[0].length, r.index)), recipe: trimBody(text.slice(r.index + r[0].length, p.index)), tail: text.slice(p.index) };
}
const assemble = (s: Sections, eol: string): string => `${s.head}# Description${eol}${eol}${s.description}${eol}${eol}# Recipe${eol}${eol}${s.recipe}${eol}${eol}${s.tail}`;

// ---- the front matter ----
interface Front { eol: string; lines: string[]; rest: string }
function frontOf(text: string): Front | null {
  const m = FRONT.exec(text);
  return m === null ? null : { eol: m[1], lines: m[2].split(/\r?\n/), rest: text.slice(m[0].length) };
}
const withFront = (f: Front): string => `---${f.eol}${f.lines.join(f.eol)}${f.eol}---${f.rest}`;
const STAMP = /^(source_facet|description_hash|recipe_hash|python_hash|recipe_derived_from_description_hash|python_derived_from_recipe_hash)[ \t]*:[ \t]*(.*?)[ \t]*$/;
function stampsOf(lines: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const l of lines) { const m = STAMP.exec(l); if (m !== null && !out.has(m[1])) out.set(m[1], m[2]); }
  return out;
}
/** The lines with each stamp that is already there set to its new value (a stamp that is not there stays away). */
const setStamps = (lines: readonly string[], next: ReadonlyMap<string, string>): string[] => lines.map((l) => { const m = STAMP.exec(l); return m !== null && next.has(m[1]) ? `${m[1]}: ${next.get(m[1])}` : l; });

// ---- the groups' items: `  - '<json>'`, single quoted YAML (group-note-core writes them so) ----
const ITEM = /^([ \t]*-[ \t]+)'(.*)'([ \t]*)$/;
const YAML_UNSAFE = /[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g;
const itemText = (o: Record<string, unknown>): string => JSON.stringify(o).replace(YAML_UNSAFE, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).replace(/'/g, '\'\'');
/** The indexes (in `lines`) of the items of `groups:`, or null when the note has no such key. */
function itemLines(lines: readonly string[]): number[] | null {
  const start = lines.findIndex((l) => /^groups[ \t]*:[ \t]*$/.test(l));
  if (start < 0) return null;
  const out: number[] = [];
  for (let i = start + 1; i < lines.length && (lines[i] === '' || /^[\s\-#]/.test(lines[i])); i++) if (ITEM.test(lines[i])) out.push(i);
  return out;
}
const parseItem = (line: string): Record<string, unknown> | null => {
  const m = ITEM.exec(line);
  if (m === null) return null;
  try { const v: unknown = JSON.parse(m[2].replace(/''/g, '\'')); return v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null; } catch { return null; }
};
const setItem = (line: string, o: Record<string, unknown>): string => { const m = ITEM.exec(line) as RegExpExecArray; return `${m[1]}'${itemText(o)}'${m[3]}`; };

/** The person's words, one numbered line each (`1. words`), as the Description of a format-2 note holds them. */
const wordsOf = (body: string): string[] => body === '' ? [] : body.split(/\r?\n/).map((l) => /^\d+\.[ \t]+(.*)$/.exec(l)?.[1] ?? l);
const renderWords = (words: readonly string[], eol: string): string => words.map((w, i) => `${i + 1}. ${w.replace(/\r?\n/g, ' ')}`).join(eol);

/**
 * The format-1 text a format-2 note stands for: the list in `# Description` (and in `# Recipe`), each group's words back in its item as `p`, the stamps moved (see the top), `list_format: 2` renamed so nothing reads the view as format 2.
 * Any other note (format 1, an unknown format) is given back as it is. When the words cannot be given back (the Description has another number of lines than there are groups: edited by hand), the items stay without `p`, so the stack reads
 * as one Forge does not own (`foreign`): it is shown, and no write changes it.
 */
export function asListView(text: string): string {
  if (!isListFormat2(text)) return text;
  const f = frontOf(text) as Front;
  const eol = f.eol;
  let lines = f.lines.map((l) => (KEY.test(l) ? VIEW_KEY : l));
  const v2 = stampsOf(lines);
  const view = new Map<string, string>();
  const recipeHash = v2.get('recipe_hash');
  if (v2.has('source_facet')) view.set('source_facet', v2.get('source_facet') === 'recipe' ? 'description' : (v2.get('source_facet') as string));
  for (const k of ['description_hash', 'recipe_hash', 'recipe_derived_from_description_hash'] as const) if (v2.has(k) && recipeHash !== undefined) view.set(k, recipeHash);
  lines = setStamps(lines, view);
  const body = withFront({ eol, lines, rest: f.rest });
  const s = sectionsOf(body);
  if (s === null) return body;
  const items = itemLines(lines), words = wordsOf(s.description);
  if (items !== null && items.length === words.length) items.forEach((i, k) => { const o = parseItem(lines[i]); if (o !== null && !('p' in o)) lines[i] = setItem(lines[i], { p: words[k], ...o }); });
  return assemble({ ...sectionsOf(withFront({ eol, lines, rest: f.rest })) as Sections, description: s.recipe, recipe: s.recipe }, eol);
}

/**
 * What a writer made of a view (`view`), as the format-2 note it stands for; `before` is the format-2 note the view was made from. A view nothing changed gives `before` back byte for byte. The list is the view's Description; the words are its
 * groups' `p` (when the stack is Forge's own; else the words stay as they were); the items lose `p`; the stamps move back (see the top). `before` of another format: `view` as it is.
 */
export function fromListView(view: string, before: string): string {
  if (!isListFormat2(before)) return view;
  if (view === asListView(before)) return before;
  const f = frontOf(view);
  if (f === null) return view;
  const eol = f.eol;
  let lines = f.lines.map((l) => (l === VIEW_KEY ? 'list_format: 2' : l));
  if (!lines.includes('list_format: 2')) { const at = lines.findIndex((l) => /^content_type[ \t]*:/.test(l)); lines.splice(at < 0 ? 0 : at + 1, 0, 'list_format: 2'); }          // a writer that made the front matter again
  const vs = stampsOf(lines);
  const s = sectionsOf(withFront({ eol, lines, rest: f.rest }));
  if (s === null) return withFront({ eol, lines, rest: f.rest });
  const items = itemLines(lines);
  const objects = items === null ? [] : items.map((i) => parseItem(lines[i]));
  const ours = items !== null && objects.every((o) => o !== null && typeof o.p === 'string');
  const beforeWords = sectionsOf(before)?.description ?? '';
  const words = items === null ? '' : ours ? renderWords(objects.map((o) => String((o as Record<string, unknown>).p)), eol) : beforeWords;
  if (items !== null && ours) items.forEach((i, k) => { const { p: _p, ...without } = objects[k] as Record<string, unknown>; lines[i] = setItem(lines[i], without); });
  const hw = facetHashSync(words);
  const next = new Map<string, string>();
  if (vs.has('source_facet')) next.set('source_facet', vs.get('source_facet') === 'description' ? 'recipe' : (vs.get('source_facet') as string));
  if (vs.has('description_hash')) next.set('recipe_hash', vs.get('description_hash') as string);
  if (vs.has('python_derived_from_recipe_hash')) next.set('python_derived_from_recipe_hash', vs.get('python_derived_from_recipe_hash') === vs.get('recipe_hash') && vs.has('description_hash') ? vs.get('description_hash') as string : vs.get('python_derived_from_recipe_hash') as string);
  next.set('description_hash', hw); next.set('recipe_derived_from_description_hash', hw);
  if (!vs.has('description_hash')) next.delete('description_hash');
  if (!vs.has('recipe_derived_from_description_hash')) next.delete('recipe_derived_from_description_hash');
  if (!vs.has('recipe_hash')) next.delete('recipe_hash');
  lines = setStamps(lines, next);
  return assemble({ ...sectionsOf(withFront({ eol, lines, rest: f.rest })) as Sections, description: words, recipe: s.description }, eol);
}

/** A writer of format 1 applied to any note: format 1 as it is, format 2 through its view, an unknown format never (the note is given back as it is). */
export function throughListView(text: string, write: (view: string) => string): string {
  if (unknownListFormat(text) !== null) return text;
  return isListFormat2(text) ? fromListView(write(asListView(text)), text) : write(text);
}
