// 2026-12-24-1286a (CCQA 1281 C1): a note made after the plugin started was unknown to the engine until a restart or an edit ("name 'lane_001' is not defined"), because only edits were passed on. The REAL plugin (its commands, its Forge press, its Run) over the REAL engine:
// a new, a renamed and a deleted note are known at once, however they came; a score whose lane is gone says so in the plain sentence.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import { laneHint, scoreNoteMissing } from './lane-sentence-core.ts';
import { LANES, rig, said, SENTENCE, type Rig } from './test-support/lane-sentence-rig-1281.ts';
import { bundleRealPlugin } from './test-support/bundle-real-plugin.ts';
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import { SKIP_REASON } from './test-support/real-rhythm-engine.ts';

const create = (r: Rig, p: string, text: string): Promise<unknown> => r.w.plugin.target.app.vault.create(p, text);
const score = (shown: any[][], what: string): string => { assert.equal(shown.length, 1, `${what}: ${JSON.stringify(shown).slice(0, 400)}`); assert.equal(shown[0][0], 'append', `${what}: ${JSON.stringify(shown[0]).slice(0, 400)}`); return String(shown[0][3].content); };
const measures = (xml: string): number => (/<part id="[^"]*">([\s\S]*?)<\/part>/.exec(xml)![1].match(/<measure /g) ?? []).length;
const withClipboard = async (text: string, fn: () => Promise<void>): Promise<void> => { const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { platform: 'MacIntel', userAgent: 'node', clipboard: { readText: async () => text } } }); try { await fn(); } finally { if (was) Object.defineProperty(globalThis, 'navigator', was); } };
const press = async (r: Rig, id: string): Promise<string[]> => { const c = r.w.plugin.commands.get(id)!, before = new Set(r.w.store.keys()); assert.ok(c, id); if (c.checkCallback) c.checkCallback(false); else void c.callback!(); await r.w.settle(600); return [...r.w.store.keys()].filter((k) => !before.has(k)); };

test('[real plugin, real engine] 1286a.1 CCQA\'s own steps: a lane by "New progression from clipboard", a bar by "New bar", the sentence, Forge, Run; no restart and no edit', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    let lane = '', bar = ''; const data = /```json\n([\s\S]*?)```/.exec(LANES.lane_002)![1];
    await withClipboard(data, async () => { const made = await press(r, 'new-progression-from-clipboard'); assert.equal(made.length, 1, String(made)); lane = made[0]; });
    { const made = await press(r, 'new-bar'); assert.equal(made.length, 1, String(made)); bar = made[0]; } const name = (p: string): string => p.split('/').pop()!.replace('.md', '');
    assert.ok(!(name(lane) in LANES), lane); await create(r, 'song.md', said(`Make a score of [[${name(lane)}]] with [[${name(bar)}]] as the drums, four times.`)); await r.forge('song.md');
    const xml = score(await r.run('song.md'), 'the score'); assert.equal(measures(xml), 20, 'the lane is 19 beats: five bars, four times');
    const result = r.shown[0][3], pitched = xml.match(/<step>G<\/step>\s*<alter>-1<\/alter>/g) ?? []; assert.ok(pitched.length >= 4, 'G flat chords on the piano'); assert.equal(result.has_percussion, true, 'and the drums'); assert.deepEqual([...xml.matchAll(/<part-name[^>]*>([^<]*)/g)].map((m) => m[1]), ['Piano', 'Kick', 'Snare']); for (const part of xml.split('<part id=').slice(2)) assert.equal((part.match(/<note/g) ?? []).length - (part.match(/<rest/g) ?? []).length >= 20 * 2 - 4, true, 'two hits in every bar');
  } finally { r.w.done(); }
});

test('[real plugin, real engine] 1286a.2 a lane made by hand, then renamed, then deleted: the first two play, the third is said in the plain sentence, and the old name plays nothing', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    await create(r, 'my_lane.md', LANES.lane_003.replaceAll('lane_003', 'my_lane')); await create(r, 'song.md', said('Make a score of [[my_lane]] with [[bar_001]] as the drums, two times.')); await r.forge('song.md');
    assert.equal(measures(score(await r.run('song.md'), 'by hand')), 2);
    await r.w.rename('my_lane.md', 'progressions/evening.md'); await r.run('song.md'); assert.equal(r.shown[0][0], 'appendForgeError'); assert.equal(r.shown[0][2].cause, 'There is no note named my_lane in this vault, so there is no score to make.');
    await r.w.handEdit('song.md', (t) => t.replaceAll('[[my_lane]]', '[[evening]]')); assert.equal(measures(score(await r.run('song.md'), 'renamed')), 2);          // Obsidian writes the new name into the links itself
    await r.w.plugin.target.app.vault.trash(r.w.tf('progressions/evening.md')); await r.w.settle(200); assert.ok(!r.w.store.has('progressions/evening.md')); const shown = await r.run('song.md');
    assert.equal(shown.length, 1); assert.equal(shown[0][0], 'appendForgeError', JSON.stringify(shown).slice(0, 300)); assert.equal(shown[0][2].cause, 'There is no note named evening in this vault, so there is no score to make.'); assert.ok(!/Every facet/.test(shown[0][2].suggested_fix), shown[0][2].suggested_fix);
    await create(r, 'progressions/evening.md', LANES.lane_001.replaceAll('lane_001', 'evening')); assert.equal(measures(score(await r.run('song.md'), 'made again')), 8, 'the new note, not the old one');
  } finally { r.w.done(); }
});

test('[real plugin, real engine] 1286a.3 a bar that is deleted is said too; of two notes of one name the one that is left plays; a note in the trash folder and one that is no .md are not passed on', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    await create(r, 'song.md', said(SENTENCE)); await r.forge('song.md'); score(await r.run('song.md'), 'before'); await create(r, 'old/lane_001.md', LANES.lane_003.replaceAll('lane_003', 'lane_001'));
    const twins = await r.run('song.md'); assert.equal(twins[0][0], 'appendForgeError'); assert.match(twins[0][2].cause, /lane_001/);
    await r.w.plugin.target.app.vault.trash(r.w.tf('progressions/lane_001.md')); await r.w.settle(200); assert.equal(measures(score(await r.run('song.md'), 'the twin')), 4, 'one bar, four times');
    await r.w.plugin.target.app.vault.trash(r.w.tf('bars/bar_001.md')); await r.w.settle(200); const shown = await r.run('song.md'); assert.equal(shown[0][2].cause, 'There is no note named bar_001 in this vault, so there are no drums to play.');
    await create(r, '.trash/bar_001.md', r.w.store.get('bars/bar_007.md')!); assert.equal((await r.run('song.md'))[0][0], 'appendForgeError');
  } finally { r.w.done(); }
});

test('1286a.4 which sentence: only for a score made from the sentence, and only when its note is not there', () => {
  const note = said(SENTENCE).trimEnd() + '\n\n# Recipe\n\nReturn Call [[chord_lane_to_stream]] with data=[[lane_001]], drums=[[bar_001]], n=4.\n', cause = "name 'lane_001' is not defined";
  assert.equal(scoreNoteMissing(cause, note, () => null), 'There is no note named lane_001 in this vault, so there is no score to make.'); assert.equal(scoreNoteMissing(cause, note, (l) => (l === 'lane_001' ? l : null)), 'There is no note named bar_001 in this vault, so there are no drums to play.');
  assert.equal(scoreNoteMissing(cause, note, (l) => l), null); assert.equal(scoreNoteMissing('chord 2 is wrong', note, () => null), null); assert.equal(scoreNoteMissing(cause, '# Recipe\n\nReturn Call [[other]] with data=[[lane_001]].\n', () => null), null);
  assert.equal(laneHint("chord_lane_to_stream: chord 2 is 'C7'; a lane plays triads, written like C, F#m, Bdim, Caug", note), 'Chord 2 stands in the note lane_001. Write a triad there, then run this note again.'); assert.equal(laneHint(cause, note), null);
});

test('[real plugin] 1286a.5 the prompt: other vaults and the lean edition stay as they are: there the engine is told of no new, renamed or deleted note', async () => {
  const lean = await bundleRealPlugin(path.resolve(import.meta.dirname, '..'), 'lean');
  for (const [what, real, toml, told] of [['the playground', await realMusicPlugin(), undefined, ['learns a.md', 'forgets a.md', 'learns b.md', 'forgets b.md']], ['another vault', await realMusicPlugin(), 'name = "plain"\nversion = "0.1.0"\n', []], ['the lean edition', lean, undefined, []]] as const) {
    const w = await musicTabsWorld(real, {}, toml ? { toml } : {}), heard: string[] = [];
    try {
      w.real.setPyodideHostSingleton({ getInstance: async () => ({ syncUserVaultFile: async (p: string) => { heard.push(`learns ${p}`); }, forgetUserVaultFile: async (p: string) => { heard.push(`forgets ${p}`); } }) } as any);
      await w.plugin.target.app.vault.create('a.md', 'one'); await w.settle(100); await w.rename('a.md', 'b.md'); await w.plugin.target.app.vault.trash(w.tf('b.md')); await w.settle(100); assert.deepEqual(heard, told, what);
    } finally { w.done(); }
  }
});
