// 2026-12-24-1258 (goal a, stage a2): the two commands of a music vault that carry a bar to the Time board and back: "Copy bar for the board" (the open bar's json to the clipboard) and "New bar from clipboard" (bars/bar_NNN.md, the usual way, with the clipboard's json). Written red first.
// The pure half here; then the REAL plugin in an in-memory vault: the commands work in a score-first vault and do not exist in another one (principle P3). The board's half is src/shared-drum-bar-1258.test.ts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { barNoteFrom, clipboardBar, copyBarForBoard, newBarFromClipboard } from './bar-clipboard-core.ts';
import { formatRhythmJson, RHYTHM_EDIT_VIEW_TYPE, readRhythmNote } from './rhythm-edit-core.ts';
import { rhythmNoteTemplate } from './new-note-core.ts';
import { PHRASE_VIEW_TYPE } from './phrase-core.ts';
import { badBars, goodBars } from './test-support/bars-1258.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';

const board: any = pureOf(/<script>([\s\S]*?)<\/script>/.exec(buildCircleToScore(path.resolve(import.meta.dirname, '../assets/vaults/music-theory')))![1]);
const jsonOf = (note: string): string => /```json\n([\s\S]*?)\n```/.exec(note)![1];

test('1258.20 a bar, the board, a bar: 100 generated notes copied, put on the board, copied as a bar and made a note again hold the same json byte for byte', async () => {
  let n = 0;
  for (const data of goodBars(100, 99)) {
    const note = barNoteFrom('bar_001', data); let clip = '', made = ''; assert.equal((readRhythmNote(note) as any).ok, true);
    await copyBarForBoard({ name: 'bar_001', read: async () => note, write: async (t) => { clip = t; }, notify: () => {} }); assert.equal(clip, formatRhythmJson(data));
    const read = board.csReadBar(clip); assert.equal(read.ok, true, read.message); clip = board.csBarJson(read.bar);
    await newBarFromClipboard({ read: async () => clip, create: async (template) => { made = template('bar_002'); }, notify: (m) => assert.fail(m) }); assert.equal(jsonOf(made), jsonOf(note)); n++;
  }
  assert.equal(n, 100);
});

test('1258.21 the note: a bar the Beat Box opens, its description says what is in it (never the starter\'s beat); the starter\'s own note is what it was', () => {
  const data = { time_signature: '3/4', steps: 12, group_size: 4, swing_pct: 20, tempo_bpm: 90, channels: { hihat: Array(12).fill(true) } }, note = barNoteFrom('bar_009', data);
  assert.match(note, /^---\ntype: data\ncontent_type: json\n/); assert.match(note, /description: "bar_009 — a one-bar rhythm for the Beat Box: 12 hits in 12 steps, tempo 90\."/); assert.match(note, /Bar made in the Beat Box; 12 hits in 12 steps, tempo 90\./); assert.doesNotMatch(note, /beats 1 and 3/);
  assert.match(rhythmNoteTemplate('x'), /kick on beats 1 and 3, snare on 2 and 4\./);
});

test('1258.22 what is on the clipboard: the json, a fenced block or a whole note; anything else makes no note and says why', async () => {
  const data = goodBars(1)[0], text = formatRhythmJson(data); for (const t of [text, `\n${text}\n`, `\`\`\`json\n${text}\n\`\`\``, barNoteFrom('bar_003', data)]) assert.deepEqual(clipboardBar(t), { ok: true, value: data });
  const refused = async (read: () => Promise<string>): Promise<string> => { const said: string[] = []; await newBarFromClipboard({ read, create: async () => assert.fail('no note'), notify: (m) => said.push(m) }); assert.equal(said.length, 1); return said[0]; };
  assert.match(await refused(async () => ''), /clipboard is empty/i); assert.match(await refused(async () => 'hello'), /not a bar/); assert.match(await refused(async () => { throw new Error('denied'); }), /could not be read: denied/);
  for (const { bar } of badBars(40)) assert.match(await refused(async () => JSON.stringify(bar)), /^No new bar: .+/);
  const said: string[] = []; await copyBarForBoard({ name: 'bar_001', read: async () => '# a page', write: async () => assert.fail('nothing to copy'), notify: (m) => said.push(m) }); assert.match(said[0], /bar_001/);
  await copyBarForBoard({ name: 'bar_001', read: async () => rhythmNoteTemplate('bar_001'), write: async () => { throw new Error('denied'); }, notify: (m) => said.push(m) }); assert.match(said[1], /not copied: denied/);
});

const IDS = ['copy-bar-for-the-board', 'new-bar-from-clipboard'];
test('[real plugin] 1258.23 in a music vault: the open bar goes to the clipboard, and the clipboard becomes the next bar, open in the Beat Box; on another note the first command is not offered', async () => {
  const w = await musicTabsWorld(await realMusicPlugin()), was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); let clip = '';
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { ...(globalThis.navigator ?? {}), platform: 'MacIntel', userAgent: 'node', clipboard: { writeText: async (t: string) => { clip = t; }, readText: async () => clip } } });
    const [copy, make] = IDS.map((id) => w.plugin.commands.get(id)!); assert.deepEqual([copy.name, make.name], ['Copy bar for the board', 'New bar from clipboard']);
    const tab = w.viewOf(await w.restoreTab(RHYTHM_EDIT_VIEW_TYPE, 'bars/bar_007.md')), flush = tab.flush.bind(tab); let flushed = 0; tab.flush = async () => { assert.equal(clip, '', 'the last click is written before the copy'); flushed++; await flush(); };
    assert.equal(copy.checkCallback!(true), true); copy.checkCallback!(false); await w.settle(300); assert.equal(flushed, 1);
    assert.equal(clip, jsonOf(w.store.get('bars/bar_007.md')!)); const before = new Set(w.store.keys()), bar = goodBars(1, 3)[0]; clip = formatRhythmJson(bar);
    assert.equal(make.checkCallback!(true), true); make.checkCallback!(false); await w.settle(800); const made = [...w.store.keys()].filter((k) => !before.has(k)); assert.deepEqual(made, ['bars/bar_009.md']);
    assert.equal(jsonOf(w.store.get(made[0])!), formatRhythmJson(bar)); assert.ok(w.leaves.some((l: any) => l.view?.file?.path === made[0] && l.view.getViewType() === RHYTHM_EDIT_VIEW_TYPE), 'it opened in the Beat Box');
    await w.restoreTab(PHRASE_VIEW_TYPE, 'phrases/phrase_001.md'); assert.equal(copy.checkCallback!(true), false, 'a phrase is not a bar');
  } finally { if (was) Object.defineProperty(globalThis, 'navigator', was); w.done(); }
});

test('[real plugin] 1258.24 P3: in a vault that is not a music vault neither command exists, and the only code that names them stands after the profile\'s gate', async () => {
  const w = await musicTabsWorld(await realMusicPlugin(), {}, { toml: 'name = "plain"\nversion = "0.1.0"\n' });
  try { await w.settle(300); for (const id of [...IDS, 'new-bar']) assert.equal(w.plugin.commands.get(id), undefined, id); } finally { w.done(); }
  const src = path.resolve(import.meta.dirname), users = fs.readdirSync(src).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && fs.readFileSync(path.join(src, f), 'utf8').includes('bar-clipboard-core')); assert.deepEqual(users, ['score-first.ts']);
  const body = fs.readFileSync(path.join(src, 'score-first.ts'), 'utf8'), gate = body.indexOf('if (!newBarAvailable(scoreFirst)) return;'); assert.ok(gate > 0); for (const id of ['COPY_BAR_COMMAND_ID', 'BAR_FROM_CLIPBOARD_COMMAND_ID']) assert.ok(body.indexOf(`id: ${id}`) > gate, id);
});
