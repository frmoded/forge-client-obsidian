// 2026-12-04-1106 (stage A of the Description/Recipe plan, projects/description-and-recipe-plan-2026-12-04.md section 4): every reader and writer understands both layouts. `list_format: 2` in the front matter means `# Recipe` holds the canonical
// numbered list (what `# Description` holds in a v1 note) and `# Description` holds the person's words, one line per group (line k is group k's words; `groups:` keep everything else). A note without the key is format 1. An unknown format is
// REFUSED on every write path. Nothing here migrates a note: v2 exists only as these fixtures (test/fixtures/list-format/v2, the hand conversion of the golden v1 notes copied from music-playground, music-sandbox and bwv1007-mock).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { FIXTURES, FIXTURE_DIR, VAULT, read, recordOf, toV2ByHand, writePaths } from './test-support/list-format-paths.ts';
import { facetHashSync } from './facet-sync-hash-core.ts';
import { listOfNote } from './sentence-list-note-core.ts';
import { readGroups } from './group-note-core.ts';
import { extractDescription, extractPythonSection } from './v2-note-core.ts';
import { extractPhraseJsonBlock } from './phrase-notes-core.ts';
import { readBarLines } from './bar-list-note-core.ts';

const LISTS = FIXTURES.filter((f) => f.kind !== 'bar');
const seam = () => import('./list-format-core.ts');
const field = (text: string, k: string): string | null => new RegExp(`^${k}: (.*?)\\r?$`, 'm').exec(text)?.[1] ?? null;
const cacheOf = (text: string): string | null => { const b = extractPhraseJsonBlock(text); return b.ok ? text.slice(b.contentStart, b.contentEnd) : null; };
const toV2 = (t: string): string => toV2ByHand(t, facetHashSync);

/** A write path's result with every note text converted by hand (what the same path must give a v2 note). */
const converted = (v: unknown): unknown => {
  if (typeof v === 'string') return toV2(v);
  if (v === null || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>;
  return 'text' in o && typeof o.text === 'string' ? { ...o, text: toV2(o.text) } : o;
};

test('1106 the fixtures: each v2 note is the hand conversion of its v1 note, and each v1 note is the vault\'s note as copied (CONTROL: the conversion changes every list note)', () => {
  for (const fx of FIXTURES) {
    const v1 = read('v1', fx.file), v2 = read('v2', fx.file);
    assert.equal(toV2(v1), v2, fx.file);
    assert.match(v2, /^list_format: 2$/m, fx.file);
    if (fx.kind !== 'bar') assert.notEqual(extractDescription(v1), v2.slice(v2.indexOf('# Description'), v2.indexOf('# Recipe')), fx.file);
  }
});

test('1106 a v2 note reads to the same list, the same groups (the words come back from its Description), the same Python, Python hash and cache as its v1 note', () => {
  for (const fx of LISTS) {
    const v1 = read('v1', fx.file), v2 = read('v2', fx.file), kind = fx.kind as Exclude<typeof fx.kind, 'bar'>;
    assert.deepEqual(listOfNote(v2, kind, VAULT), listOfNote(v1, kind, VAULT), `${fx.file}: the list`);
    assert.deepEqual(readGroups(v2), readGroups(v1), `${fx.file}: the groups`);
    assert.equal(extractPythonSection(v2), extractPythonSection(v1), `${fx.file}: the Python`);
    assert.equal(field(v2, 'python_hash'), field(v1, 'python_hash'), `${fx.file}: the Python hash`);
    assert.equal(cacheOf(v2), cacheOf(v1), `${fx.file}: the cache`);
  }
  const g = readGroups(read('v2', 'phrase_016.md')).groups;          // CONTROL: the words are really read back (the v2 items carry no "p")
  assert.deepEqual(g.map((x) => x.p), ['Extend bar_001 to 12 bars, repeating with fills.', 'swap bars 3 and 9', 'play the whole thing backwards']);
  assert.doesNotMatch(read('v2', 'phrase_016.md'), /"p":/);
  for (const fx of FIXTURES.filter((f) => f.kind === 'bar')) assert.deepEqual(readBarLines(read('v2', fx.file)), readBarLines(read('v1', fx.file)), fx.file);
});

test('1106 every write path writes a v2 note as v2: what it gives is what it gives the v1 note, converted by hand, byte for byte; every reader answers as for the v1 note', () => {
  let wrote = 0;
  for (const fx of FIXTURES) {
    const a = writePaths(read('v1', fx.file), fx), b = writePaths(read('v2', fx.file), fx);
    assert.deepEqual(Object.keys(b), Object.keys(a), fx.file);
    for (const k of Object.keys(a)) {
      if (k === 'read.extractRecipeSection') continue;          // the raw section reader: a v2 Recipe IS the list, by design
      const want = k.startsWith('write.') ? converted(a[k]) : a[k];
      assert.deepEqual(b[k], want, `${fx.file} ${k}`);
      if (k.startsWith('write.') && b[k] !== null && typeof b[k] === 'object' && (b[k] as { ok?: boolean }).ok === true && /^list_format: 2$/m.test(String((b[k] as { text?: string }).text))) wrote++;
    }
  }
  assert.ok(wrote >= 20, `the v2 paths that wrote a v2 note: ${wrote}`);          // CONTROL: the paths really write (not only refusals)
});

test('1106 an unknown list_format (3) is REFUSED on every write path: nothing is written, and the writers say why in one sentence (a copy wraps it in its own words)', async () => {
  const { unknownListFormatRefusal } = await seam();
  const message = unknownListFormatRefusal('3');
  assert.match(message, /list_format: 3/);
  let said = 0;
  for (const fx of FIXTURES) {
    const v3 = read('v2', fx.file).replace(/^list_format: 2$/m, 'list_format: 3');
    const out = writePaths(v3, fx);
    for (const [k, v] of Object.entries(out)) {
      if (!k.startsWith('write.')) continue;
      if (typeof v === 'string') { assert.equal(v, v3, `${fx.file} ${k}: unchanged`); continue; }
      if (v === null) continue;
      const r = v as { ok?: boolean; text?: string; message?: string };
      if (r.ok === false) { if ((r.message ?? '').toLowerCase().includes(message.toLowerCase())) said++; continue; }          // refused (a copy says it in its own words around the same sentence; a melody bar's copy is refused for its older reason)
      assert.equal(r.text, v3, `${fx.file} ${k}: unchanged`);
    }
  }
  assert.ok(said >= 15, `the paths that said why: ${said}`);
  const v2 = writePaths(read('v2', 'comp_101.md'), FIXTURES.find((f) => f.file === 'comp_101.md')!);          // CONTROL: the same path on the v2 note writes
  assert.equal((v2['write.writeListNote.push'] as { ok: boolean }).ok, true);
});

test('1106 P3 no-harm: every path gives every golden v1 note exactly what it gave before the seam existed (recorded at b2c8b6a: test/fixtures/list-format/v1-paths.json)', () => {
  const recorded = JSON.parse(readFileSync(new URL('v1-paths.json', FIXTURE_DIR), 'utf8')) as Record<string, unknown>;
  assert.deepEqual(Object.keys(recorded), FIXTURES.map((f) => f.file));
  for (const fx of FIXTURES) assert.deepEqual(recordOf(read('v1', fx.file), fx), recorded[fx.file], fx.file);
});

test('1106 the seam: a note says its format (absent = 1); a v1 note passes through the view untouched; a v2 note comes back from its view byte for byte', async () => {
  const { listFormatOf, asListView, fromListView } = await seam();
  for (const fx of FIXTURES) {
    const v1 = read('v1', fx.file), v2 = read('v2', fx.file);
    assert.equal(listFormatOf(v1), 1, fx.file);
    assert.equal(listFormatOf(v2), 2, fx.file);
    assert.equal(asListView(v1), v1, fx.file);
    assert.equal(fromListView(asListView(v2), v2), v2, fx.file);
    assert.doesNotMatch(asListView(v2), /^list_format: /m, fx.file);          // the view is a v1 text: nothing in it says 2 (a reader inside a writer reads it as v1)
  }
  assert.deepEqual(listFormatOf('---\nlist_format: 3\n---\n'), { unknown: '3' });
  assert.deepEqual(listFormatOf('---\nlist_format: "two"\n---\n'), { unknown: '"two"' });
  assert.equal(listFormatOf('---\nlist_format: 1\n---\n'), 1);
  assert.equal(listFormatOf('no front matter\nlist_format: 2\n'), 1);          // only the front matter says it
});
