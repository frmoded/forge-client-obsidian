// 2026-12-25-1297: Forge pressed in reading view reads the file, not the editor behind it, which can hold the text from before the file was changed. The REAL plugin (its Forge press, its Run) over the REAL engine: a note in reading view changed by a
// command or by hand; a note in an editing view, where what is typed still wins; and a note that was typed in and turned to reading view at once (the press saves the view first, so nothing typed is lost).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rig, said, type Rig } from './test-support/lane-sentence-rig-1281.ts';
import { SKIP_REASON } from './test-support/real-rhythm-engine.ts';

const OLD = said('Make a score of [[lane_003]] with [[bar_001]] as the drums, two times.'), NEW = said('Make a score of [[lane_001]] with [[bar_001]] as the drums, four times.'), NOTE = 'song.md';          // lane_003 is one bar (2 bars in all), lane_001 four (16)
const bars = (xml: string): number => (/<part id="[^"]*">([\s\S]*?)<\/part>/.exec(xml)![1].match(/<measure /g) ?? []).length;
/** The open note as Obsidian shows it: `mode` is 'preview' in reading view, 'source' in both editing views; `editor` is the text the editor holds; `unsaved` is what the view still has to write (its save does it). */
const show = async (r: Rig, mode: 'preview' | 'source', editor: string, unsaved?: string): Promise<void> => {
  await r.w.openFromList(NOTE); const v: any = r.w.active().view; v.getMode = () => mode; v.editor = { getValue: () => editor }; v.save = async () => { if (unsaved !== undefined) r.w.store.set(NOTE, unsaved); };
};
/** Forge on the open note: the text of the note that the engine was given first. */
const press = async (r: Rig): Promise<string> => {
  const given: string[] = [], proto = r.w.real.PyodideHostInstanceImpl.prototype, real = proto.syncUserVaultFile;
  proto.syncUserVaultFile = function (p: string, text: string) { if (p === NOTE) given.push(text); return real.call(this, p, text); };
  try { const pressed = r.w.plugin.self.forgeSnippet(); await r.w.settle(400); await pressed; await r.w.settle(1500); } finally { proto.syncUserVaultFile = real; }
  assert.ok(given.length > 0, 'the engine was given the note'); return given[0];
};
/** Obsidian after the press wrote the Recipe into the file: the editor holds the file's text and nothing is left to save. */
const follow = (r: Rig): void => { const v: any = r.w.active().view, text = r.w.store.get(NOTE)!; assert.match(text, /# Recipe[\s\S]*\[\[lane_001\]\]/); v.editor = { getValue: () => text }; v.save = async () => {}; };
const score = async (r: Rig): Promise<number> => { const shown = await r.run(NOTE); assert.equal(shown.length, 1); assert.equal(shown[0][0], 'append', JSON.stringify(shown[0]).slice(0, 300)); return bars(String(shown[0][3].content)); };

for (const [how, change] of [
  ['by a command', (r: Rig) => r.w.plugin.target.app.vault.process(r.w.tf(NOTE), () => NEW)],
  ['by hand, outside', (r: Rig) => r.w.handEdit(NOTE, () => NEW)],
] as const) test(`[real plugin, real engine] 1297: a note in reading view, changed ${how}: Forge reads the new text, and the score is the new one`, { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    await r.w.plugin.target.app.vault.create(NOTE, OLD); await show(r, 'preview', OLD); await change(r); await r.w.settle(200);
    assert.equal(await press(r), NEW); assert.match(r.w.store.get(NOTE)!, /# Recipe[\s\S]*\[\[lane_001\]\]/); assert.doesNotMatch(r.w.store.get(NOTE)!, /lane_003/); assert.equal(await score(r), 16);
  } finally { r.w.done(); }
});

test('[real plugin, real engine] 1297: in an editing view nothing changes: what is typed wins over the file, also when it is not saved yet', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    await r.w.plugin.target.app.vault.create(NOTE, OLD); await show(r, 'source', NEW); assert.equal(await press(r), NEW, 'the save did not come through: the editor is read');
    r.w.store.set(NOTE, OLD); await show(r, 'source', NEW, NEW); assert.equal(await press(r), NEW); follow(r); assert.equal(await score(r), 16);
  } finally { r.w.done(); }
});

test('[real plugin, real engine] 1297: typed, then reading view and Forge at once: the press saves the view first, so the typed text is read', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    await r.w.plugin.target.app.vault.create(NOTE, OLD); await show(r, 'preview', NEW, NEW); assert.equal(await press(r), NEW); follow(r); assert.equal(await score(r), 16);
  } finally { r.w.done(); }
});
