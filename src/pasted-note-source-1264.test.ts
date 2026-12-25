// 2026-12-24-1264 (CCQA, real app, report 2026-12-24-0431): the Time board's copied note, PASTED into an open new note, had `source_facet: description` rewritten to `python` within some seconds; its headings then read "Description — ignored" and it has no Python at all.
// The cause: a paste into an empty note is the first body the edit tracker sees (no baseline), so it compares with the note's own stamps; a note without a Python section has no `python_hash`, and "no stamp" was read as '' while the hash of an empty section is e3b0c442…, so Python
// counted as the one facet that was edited. Here: the REAL plugin, an open empty tab, the text arriving as an edit (`modify`); `vault.create` of the same text delivers no `modify` and shows nothing.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { changedFacets } from './facet-edit-tracker-core.ts';
import { computeFacetHash } from './facet-hash-core.ts';
import { createDeletionTracker } from './frontmatter-write-guard-core.ts';
import { boardNotes } from './test-support/board-notes-1250.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { musicTabsWorld, realMusicPlugin, type MusicTabsWorld } from './test-support/music-tabs-world.ts';

const PAGE = fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory/circle_of_fifths/resources/html/circle_to_score.html'), 'utf8');
// 2026-12-25-1301: "Copy as note" left the board; what the plugin does with a pasted note stays, so its texts come from the page as it was before.
const NOTES = boardNotes(pureOf(/<script>([\s\S]*?)<\/script>/.exec(undoThrough(PAGE, '1301'))![1])).map((n) => n.text);
const sha = (t: string): string => createHash('sha256').update(t).digest('hex'), sourceOf = (t: string): string | undefined => /^source_facet: (.*)$/m.exec(t.slice(0, t.indexOf('\n---\n')))?.[1];

/** The world with Obsidian's front matter writer (a flat one: the stamps are plain lines), which saves and then delivers `modify`. */
async function world(): Promise<MusicTabsWorld> {
  const w = await musicTabsWorld(await realMusicPlugin());
  w.real.setPyodideHostSingleton({ getInstance: async () => ({ syncUserVaultFile: async () => {} }) } as any);
  const t = w.plugin.target; Object.assign(t, { _facetHashCache: new Map(), _programmaticWriteInFlight: new Set(), _sourceUpdateInFlight: new Set(), deletionTracker: createDeletionTracker() });          // the class's own fields: the harness runs onload without the constructor
  t.app.vault.adapter.exists = async (p: string) => p === 'forge.toml' || w.store.has(p);
  t.app.fileManager = { processFrontMatter: async (f: any, fn: (fm: any) => void) => {
    const [, front, rest] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(w.store.get(f.path)!)!, fm = Object.fromEntries(front.split('\n').map((l) => { const i = l.indexOf(': '); return [l.slice(0, i), l.slice(i + 2)]; }));
    fn(fm); w.store.set(f.path, `---\n${Object.entries(fm).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n${rest}`); w.writes.push(f.path); w.fire.vault('modify', w.tf(f.path));
  } };
  return w;
}
/** Cmd+N, then Cmd+V: the note exists and is open and empty; the editor saves the pasted text; 15 seconds pass. */
async function paste(w: MusicTabsWorld, file: string, text: string): Promise<string> {
  await w.plugin.target.app.vault.create(file, ''); await w.openFromList(file); await w.handEdit(file, () => text); await w.settle(15_000); return w.store.get(file)!;
}

test('[real plugin] 1264.1 the copied note, pasted into a new note and left alone for 15 seconds, is the text that was copied: its source stays the Description', async () => {
  const w = await world(); try { for (const [i, text] of [NOTES[0], NOTES[300], NOTES[649]].entries()) { assert.equal(sourceOf(text), 'description'); assert.equal(await paste(w, `pasted ${i}.md`, text), text); } assert.deepEqual(w.errors, []); } finally { w.done(); }
});

test('[real plugin] 1264.2 a real edit of the pasted note is still seen: a word of the Description, a line of the Recipe, a Python section typed by hand', async () => {
  const w = await world(); try {
    const after = async (file: string, fn: (t: string) => string): Promise<string | undefined> => { await w.handEdit(file, fn); await w.settle(3000); return sourceOf(w.store.get(file)!); };
    await paste(w, 'a.md', NOTES[0]); assert.equal(await after('a.md', (t) => t.replace('# Recipe\n', '# Recipe\n\nLet x = 1.\n')), 'recipe'); assert.equal(await after('a.md', (t) => t.replace('# Description\n', '# Description\n\nSlowly.\n')), 'description');
    assert.equal(await after('a.md', (t) => `${t.trimEnd()}\n\n# Python\n\n\`\`\`python\ndef compute(context):\n  return 1\n\`\`\`\n`), 'python'); assert.deepEqual(w.errors, []);
  } finally { w.done(); }
});

test('[real plugin] 1264.3 a pasted note that HAS a Python section and no stamp for it still reads as edited Python, as before', async () => {
  const w = await world(); try { assert.equal(sourceOf(await paste(w, 'p.md', `${NOTES[0].trimEnd()}\n\n# Python\n\n\`\`\`python\ndef compute(context):\n  return 1\n\`\`\`\n`)), 'python'); } finally { w.done(); }
});

test('1264.4 without a baseline: a facet with no text and no stamp has not changed (any of the three); text without a stamp, and a stamp without its text, have', async () => {
  const none = await computeFacetHash(''); assert.equal(none, sha('')); const text = sha('a'), H = (desc: string, recipe: string, python: string) => ({ desc, recipe, python }), S = (desc: string | null, recipe: string | null, python: string | null) => ({ desc, recipe, python });
  assert.deepEqual(changedFacets(H(none, none, none), null, S(null, null, null)), []); assert.deepEqual(changedFacets(H(text, text, text), null, S(null, null, null)), ['description', 'recipe', 'python']);
  assert.deepEqual(changedFacets(H(none, none, none), null, S(text, text, text)), ['description', 'recipe', 'python']); assert.deepEqual(changedFacets(H(none, none, none), null, S(none, none, none)), []);
  assert.deepEqual(changedFacets(H(text, sha('b'), none), null, S(text, text, null)), ['recipe'], 'a Recipe edited before there is a baseline: that one facet, not two');
  assert.deepEqual(changedFacets(H(text, text, none), H(text, text, text)), ['python'], 'with a baseline nothing is different: the section was taken out');
});

test('[real plugin] 1264.5 all 650 copied notes (13 keys, all 24 seats), each pasted into a new note: every one is still the text that was copied', async () => {
  assert.equal(NOTES.length, 650); const w = await world(), changed: string[] = [];
  try { for (const [i, text] of NOTES.entries()) if (await paste(w, `n${i}.md`, text) !== text) changed.push(`n${i}: ${sourceOf(w.store.get(`n${i}.md`)!)}`); assert.deepEqual([changed.length, changed[0]], [0, undefined]); assert.equal(w.writes.length, 0); assert.deepEqual(w.errors, []); } finally { w.done(); }
});
