// 2026-12-30-1336-1 - opening a phrase note in a score-first vault showed a red "Invalid JSON" in the Forge panel and cleared what it held: the file-open hook takes every note with `content_type: json` for written-down JSON, and a phrase holds a Description, a Recipe and Python.
// Through the REAL plugin and its file-open hook (music-tabs-world.ts); the panel is a recorder. In a vault without the score-first profile nothing changes, for any kind of note.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';

import { extractDataBody, isPlainDataBody } from './data-snippet.ts';
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import type { RealPlugin } from './test-support/bundle-real-plugin.ts';

let real: RealPlugin;
before(async () => { real = await realMusicPlugin(); });

const note = (body: string) => `---\ntype: data\ncontent_type: json\ndescription: "x"\n---\n\n${body}\n`;
const WITH_RECIPE: Record<string, string> = {
  'phrases/p.md': note('# Description\n\nA phrase.\n\n# Recipe\n\n1. Let a be [[play]].\n\n# Python\n\n```python\ndef compute(context):\n    return {}\n```'),
  'notebook/cell.md': note('# Description\n\nA cell.\n\n# Recipe\n\n```json\n{"a": 1}\n```'),
  'kits/k.md': note('# Description\n\nA kit.\n\n# Python\n\n```python\ndef compute(context):\n    return {}\n```'),
};
const PLAIN: Record<string, string> = {
  'data/fenced.md': note('```json\n{"a": 1}\n```'), 'data/headed.md': note('# Body\n\n```json\n{"b": 2}\n```'), 'data/broken.md': note('```json\n{"a": \n```'),
};
const PLAYGROUND_IMPORTS = 'name = "plain"\nversion = "0.0.1"\n';

async function opened(notes: Record<string, string>, toml?: string) {
  const w: any = await musicTabsWorld(real, notes, toml === undefined ? {} : { toml }); const seen: Record<string, string[]> = {}; let at = '';
  w.plugin.target.getOutputView = async () => { seen[at].push('panel'); return { previewDataSnippet: async (_i: string, type: string, body: string) => { seen[at].push(`${type}: ${body}`); } }; };
  try { for (const p of Object.keys(notes)) { at = p; seen[p] = []; await w.openFromList(p); await w.settle(800); } } finally { w.done(); }
  return seen;
}

test('1336-1: a note with a Recipe or a Python section is not previewed, and the panel is not even asked for: what it holds stays', async () => {
  assert.deepEqual(await opened(WITH_RECIPE), { 'phrases/p.md': [], 'notebook/cell.md': [], 'kits/k.md': [] });
});

test('1336-1: a plain JSON note keeps its preview, and one with broken JSON is still handed over, so its red line stays', async () => {
  const seen = await opened(PLAIN); for (const [p, text] of Object.entries(PLAIN)) assert.deepEqual(seen[p], ['panel', `json: ${extractDataBody(text)}`], p);
  assert.throws(() => JSON.parse(extractDataBody(PLAIN['data/broken.md'])));
});

test('1336-1: in a vault without the score-first profile nothing changes, for any of them', async () => {
  const all = { ...WITH_RECIPE, ...PLAIN }, seen = await opened(all, PLAYGROUND_IMPORTS);
  for (const [p, text] of Object.entries(all)) assert.deepEqual(seen[p], ['panel', `json: ${extractDataBody(text)}`], p);
});

test('1336-1: only a heading makes a section: the words inside the data do not', () => {
  assert.equal(isPlainDataBody(note('```json\n{"text": "# Recipe"}\n```')), true); assert.equal(isPlainDataBody('{"a": 1}'), true); assert.equal(isPlainDataBody(WITH_RECIPE['phrases/p.md']), false);
});
