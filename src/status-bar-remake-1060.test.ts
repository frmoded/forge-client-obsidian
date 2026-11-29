// 2026-11-29-1060 item 2 (CCQA 2026-11-29, B1): after a sentence remade a hand-edited score note, the status bar still read `Forge: Python source` while the front matter said `source_facet: description`. In a score-first vault the note is shown in its own tab
// (not a markdown view), so the bar must follow the active FILE, as the refresh itself already does (1005 F3). REAL plugin: real onload, real controller, the phrase tab; only the network and the engine are stand-ins.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import { getFrontmatterField } from './v2-note-core.ts';

const PATH = 'phrases/phrase_001.md';
const handPython = (t: string): string => { const out = t.replace(/(\n# Python\n[\s\S]*?)(\n```)/, '$1\n# my own line$2'); assert.notEqual(out, t, 'the note has a Python block to edit'); return out; };
const bar = () => ({ text: '', title: '', setText(x: string) { this.text = x; } });

test('1060 REAL plugin, music: after a sentence remakes a note whose Python was edited by hand, the status bar says what the note now says, not "Python source"', async () => {
  const x = await musicTabsWorld(await realMusicPlugin());
  try {
    const leaf = await x.restoreTab('forge-phrase', PATH);
    const item = bar(); x.plugin.target.sourceLayerStatusBarItem = item;
    await x.handEdit(PATH, handPython);
    await x.plugin.self.refreshSourceLayerStatusBar();
    assert.equal(item.text, 'Forge: Python source', 'the state CCQA started from');
    await x.say(x.viewOf(leaf), 'Delete bar 1.');
    await x.settle(1500);
    const after = x.store.get(PATH)!;
    assert.match(after, /Delete bar 1\./, 'the sentence was applied'); assert.ok(!after.includes('# my own line'), 'the facets were remade');
    assert.equal(getFrontmatterField(after, 'source_facet'), 'description');
    assert.equal(item.text, 'Forge: Description source', 'the bar names the front matter\'s source_facet');
  } finally { x.done(); }
});

// P3: a vault that is not score-first keeps both behaviours as they were: a note whose facets are up to date reads "synced", and a write while a panel is the active tab does not repaint the bar.
const PLAIN_TOML = 'name = "plain"\nversion = "0.1.0"\n';

test('1060 P3, REAL plugin, a vault that is not score-first: an up-to-date note still reads "Forge: synced", and a write under a non-note tab leaves the bar alone', async () => {
  const x = await musicTabsWorld(await realMusicPlugin(), {}, { toml: PLAIN_TOML });
  try {
    await x.openFromList(PATH);
    const item = bar(); x.plugin.target.sourceLayerStatusBarItem = item;
    await x.plugin.self.refreshSourceLayerStatusBar();
    assert.equal(item.text, 'Forge: synced');
    const note = x.tf(PATH); const panel = x.active(); panel.view = { getViewType: () => 'some-panel', file: note };
    item.text = 'untouched';
    await x.handEdit(PATH, handPython);
    assert.equal(item.text, 'untouched');
  } finally { x.done(); }
});
