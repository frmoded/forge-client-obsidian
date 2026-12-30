// 2026-12-30-1325 (CCQA card 8, C15): Forge refuses two notes with one basename anywhere in a vault, so a new note's number is free in the WHOLE vault, not only in the folder it is written to. One rule for every place that picks a name:
// one past the highest in its own folder (as always), then on until no note in any folder has that name, in any case. Notes that exist are never renamed or moved. And the two messages: the clash names the real vault, and the sentence that makes a score
// says where it belongs when it is written in a phrase, a bar, an arrangement or a composition.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { formatRhythmJson } from './rhythm-edit-core.ts';
import { goodBars } from './test-support/bars-1258.ts';
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import { classifyForgeError } from './forge-error-core.ts';
import { nameTakenAnywhere } from './note-name-rules-core.ts';
import { descriptionPortsFor } from './description-wiring.ts';
import { duplicateNote } from './duplicate-note-core.ts';
import { editThisBar } from './phrase-fork-core.ts';
import { createKit } from './kit-arrangement-flow-core.ts';
import { planBarAppend } from './bar-list-core.ts';
import { planAppend, replayGrammar } from './sentence-list-core.ts';

const SCORE = '{"kind":"score","key":"C major","tempo_bpm":100,"time":{"n":4,"d":4},"notes":[{"pitch":"C4","length":"1/1"}]}';
const LANE = '{"kind":"chord_lane","key":"C major","tempo_bpm":100,"chords":[{"chord":"C","beats":4}]}';

async function withClipboard<T>(extra: Record<string, string>, body: (w: Awaited<ReturnType<typeof musicTabsWorld>>, clip: (t: string) => void) => Promise<T>): Promise<T> {
  const w = await musicTabsWorld(await realMusicPlugin(), extra), was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); let text = '';
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { ...(globalThis.navigator ?? {}), platform: 'MacIntel', userAgent: 'node', clipboard: { readText: async () => text } } });
  try { await w.settle(300); return await body(w, (t) => { text = t; }); } finally { if (was) Object.defineProperty(globalThis, 'navigator', was); w.done(); }
}
const run = async (w: any, id: string): Promise<string[]> => { const had = new Set(w.store.keys()); w.plugin.commands.get(id)!.checkCallback!(false); await w.settle(800); return [...w.store.keys()].filter((p: any) => !had.has(p)) as string[]; };

test('[real plugin] 1325.1 "New score from clipboard" with compositions/score_001.md in the vault makes scores/score_002.md, and the old note is as it was', async () => {
  await withClipboard({ 'compositions/score_001.md': 'mine' }, async (w, clip) => {
    clip(SCORE);
    assert.deepEqual(await run(w, 'new-score-from-clipboard'), ['scores/score_002.md'], w.notices.join(' | '));
    assert.equal(w.store.get('compositions/score_001.md'), 'mine');
    assert.match(w.store.get('scores/score_002.md')!, /score_002 — /, 'the note is written for the name it has');
    assert.deepEqual(await run(w, 'new-score-from-clipboard'), ['scores/score_003.md'], 'the next one goes on from there');
  });
});

test('[real plugin] 1325.2 a progression, a bar (New bar, from the clipboard, a melody bar) and a phrase skip a name that any note has, in any folder and any case', async () => {
  await withClipboard({ 'old/LANE_001.md': 'x', 'lane_002.md': 'x', 'archive/bar_009.md': 'x', 'archive/deep/Bar_011.md': 'x', 'archive/phrase_003.md': 'x' }, async (w, clip) => {
    clip(LANE); assert.deepEqual(await run(w, 'new-progression-from-clipboard'), ['progressions/lane_003.md'], w.notices.join(' | '));
    clip(formatRhythmJson(goodBars(1, 3)[0])); assert.deepEqual(await run(w, 'new-bar-from-clipboard'), ['bars/bar_010.md'], w.notices.join(' | '));
    assert.deepEqual(await run(w, 'new-bar'), ['bars/bar_012.md']);
    assert.deepEqual(await run(w, 'new-melody-bar'), ['bars/bar_013.md']);
    await w.openFromList('bars/bar_007.md');
    assert.deepEqual(await run(w, 'new-phrase-from-bar'), ['phrases/phrase_004.md'], w.notices.join(' | '));
  });
});

test('1325.3 no harm: with no clash every name is the one it always was, and a high number in ANOTHER folder does not push the numbers up', async () => {
  await withClipboard({ 'archive/bar_900.md': 'x', 'archive/score_900.md': 'x' }, async (w, clip) => {
    clip(SCORE); assert.deepEqual(await run(w, 'new-score-from-clipboard'), ['scores/score_001.md']);
    assert.deepEqual(await run(w, 'new-bar'), ['bars/bar_009.md']);
  });
});

test('1325.4 many names taken elsewhere in a row are passed: the loop does not give up after three', async () => {
  const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`archive/${['bar', 'phrase'][i % 2]}_${String(3 + (i >> 1) + (i % 2 ? 0 : 6)).padStart(3, '0')}.md`, 'x']));
  await withClipboard(many, async (w) => {
    assert.deepEqual(await run(w, 'new-bar'), ['bars/bar_024.md']); await w.openFromList('bars/bar_007.md');
    assert.deepEqual(await run(w, 'new-phrase-from-bar'), ['phrases/phrase_018.md']);
  });
});

const vaultOf = (paths: string[]) => { const files = paths.map((p) => ({ path: p, basename: path.basename(p, path.extname(p)), extension: path.extname(p).slice(1) })); return { vault: { getFiles: () => files, getAbstractFileByPath: (p: string) => files.find((f) => f.path === p) ?? null } }; };
test('1325.5 the one rule: taken = that very path, or a NOTE of that name in any folder and any case; a picture or a sound of the name is no clash', () => {
  const taken = nameTakenAnywhere(vaultOf(['compositions/Score_001.md', 'pictures/score_002.png', 'scores/score_003.md', 'scores/score_004.txt']) as never);
  assert.deepEqual(['scores/score_001.md', 'scores/score_002.md', 'scores/score_003.md', 'scores/score_005.md'].map(taken), [true, false, true, false]);
});

test('1325.6 "Edit this bar", "Duplicate" and "New kit" go by the same rule', async () => {
  const made: string[] = [], app = vaultOf(['bars/bar_001.md', 'x/bar_002.md', 'x/bar_003.md', 'x/bar_004.md', 'x/bar_005.md', 'x/rock.md']) as never, taken = nameTakenAnywhere(app);
  const create = async (p: string) => { made.push(p); return p; }, base = { exists: taken, create, isAlreadyExists: () => false };
  const data = goodBars(1)[0];
  await editThisBar({ ...base, listBarBasenames: () => ['bar_001'], writePhrase: async () => ({ ok: true }), open: () => {}, notify: () => {} }, { params: { kind: 'extend', source: 'bar_001', bars: 4, style: 'repeat_with_fills', tempo_delta_pct: 0 } as never, barNumber: 2, phraseNoteId: 'phrases/phrase_001', barData: data });
  await createKit({ ...base, folderExists: () => true, createFolder: async () => {}, open: async () => {}, notify: () => {}, trace: () => {} } as never, { name: 'rock', channels: ['kick', 'snare'] });
  assert.deepEqual(made, ['bars/bar_006.md', 'kits/rock_2.md']);
  // Duplicate, through the plugin's own port mapping: `exists` still means the path (undo asks it whether the copy is there), `nameTaken` picks the name
  const note = `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${formatRhythmJson(data)}\n\`\`\`\n`, copies: string[] = [];
  const ports = descriptionPortsFor({ read: async () => note, process: async () => {}, basenamesIn: (f: string) => (f === 'bars' ? ['bar_001'] : []), setTimer: () => 0, clearTimer: () => {}, trace: () => {}, warn: () => {}, panes: () => [], create: async (p: string) => { copies.push(p); }, exists: () => false, nameTaken: taken, isAlreadyExists: () => false } as never, {} as never);
  const r = await ports.duplicate!({ family: 'bar', name: 'bar_001', id: 'bars/bar_001', path: 'bars/bar_001.md' } as never);
  assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(copies, ['bars/bar_006.md']); assert.ok(duplicateNote);
});

test('1325.7 every place of the plugin that picks a name asks the whole vault: no `exists:` of a creating flow looks at one path only', () => {
  const src = import.meta.dirname, own = /exists: \((?:p|path)\) => (?:this\.)?app\.vault\.getAbstractFileByPath\(p\) !== null/g;
  const left = ['score-first.ts', 'phrase-view.ts', 'compositions.ts', 'kits-arrangements.ts'].flatMap((f) => [...fs.readFileSync(path.join(src, f), 'utf8').matchAll(own)].map(() => f));
  assert.deepEqual(left, ['score-first.ts'], 'the one left is the undo of a copy: it asks whether that very file is there');
});

test('1325.8 the clash message names the vault the person knows, in the cause only; other messages and an unknown vault are as they were', () => {
  const raw = "forge.core.exceptions.AmbiguousSnippetResolutionError: Two or more notes in vault 'authoring' share the basename 'score_001': compositions/score_001.md, scores/score_001.md. Forge cannot tell which one you mean. Rename one to disambiguate.";
  const e = classifyForgeError({ errorMsg: raw, vaultName: 'music-playground' })!;
  assert.match(e.cause, /^Two or more notes in vault 'music-playground' share the basename 'score_001': compositions\/score_001\.md, scores\/score_001\.md\./); assert.ok(e.details!.includes("'authoring'"), 'the details are the engine\'s own text');
  assert.match(classifyForgeError({ errorMsg: raw })!.cause, /in vault 'authoring'/);
  assert.match(classifyForgeError({ errorMsg: raw.replace("'authoring'", "'music-theory'"), vaultName: 'mine' })!.cause, /in vault 'music-theory'/);
  assert.match(classifyForgeError({ errorMsg: raw, vaultName: 'a $& b' })!.cause, /in vault 'a \$& b' share/);
  const main = fs.readFileSync(path.join(import.meta.dirname, 'main.ts'), 'utf8'); assert.equal([...main.matchAll(/classifyForgeError\(\{[^}]*vaultName: this\.app\.vault\.getName\(\)/g)].length, [...main.matchAll(/classifyForgeError\(\{/g)].length, 'both callers say the name');
});

const HERE = 'A sentence like this belongs in a note of type action at the top of the vault.';
const V = { bars: ['bar_001'], phrases: ['phrase_001'], arrangements: ['arr_001'], compositions: ['comp_001'], kits: ['rock'], melody: [], melodyPhrases: [] };
test('1325.9 the sentence that makes a score, written in a phrase, an arrangement, a composition or a bar: one sentence says where it belongs, and the service is not asked (the reason is not "unreadable")', async () => {
  for (const s of ['Make a score of [[lane_001]].', 'make a score of [[lane_002]] with [[bar_001]] as the drums, four times.', 'Make a score of [[score_001]] with [[bar_001]] as the drums']) {
    for (const [kind, list] of [['phrase', []], ['phrase', ['Extend [[bar_001]] to 4 bars, repeating with fills.']], ['arrangement', []], ['arrangement', ['Play [[phrase_001]] on the [[rock]] kit.']], ['composition', []], ['composition', ['Play [[phrase_001]] for 4 bars.']]] as const) {
      assert.equal(replayGrammar([...list], kind, { vault: V } as never).stop, null, `${kind}: ${list[0]}`);
      const p = await planAppend([...list], kind, [s], { vault: V } as never) as { ok: boolean; reason: string; message: string };
      assert.deepEqual([p.ok, p.reason, p.message], [false, 'refused', HERE], `${kind} ${list.length}: ${s}`);
      const stop = replayGrammar([...list, s], kind, { vault: V } as never).stop; assert.equal(stop?.message, HERE, `${kind} by hand`); assert.equal(stop?.index, list.length);
    }
    const b = planBarAppend([], [s]) as { ok: boolean; reason: string; message: string }; assert.deepEqual([b.ok, b.reason, b.message], [false, 'refused', HERE]);
  }
});
test('1325.10 other sentences keep their own words', async () => {
  const p = await planAppend([], 'phrase', ['Dance with [[bar_001]].'], { vault: V } as never) as { message: string }; assert.equal(p.message, 'Expected a description that starts with Extend, Mix, Morph, Take or Play, but found "Dance".');
  assert.match((planBarAppend([], ['Make it swing.']) as { message: string }).message, /^I do not know how to read "Make it swing"/);
  assert.equal((await planAppend(['Extend [[bar_001]] to 4 bars, repeating with fills.'], 'phrase', ['Make it 8 bars long.'], { vault: V } as never)).ok, true);
});
