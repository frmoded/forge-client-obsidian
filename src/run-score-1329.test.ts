// 2026-12-30-1329 (driver, R3): an action note whose Run made a score shows it in its own tab, under its text; it is there again after a reopen and a restart; a note without one, and every vault that is not score-first, has nothing new. The real thing is scripts/dev/measure-run-score-1329.mjs, in the real Obsidian.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createNoteScoreStore, scoreFileOf, scoreOf, sourceLine } from './run-score-core.ts';
import { noteScoreExtension } from './run-score-dom.ts';
import { createIntegrationHarness } from './test-helpers/cm6-harness.ts';
import { rig, said, SENTENCE } from './test-support/lane-sentence-rig-1281.ts';
import { SKIP_REASON } from './test-support/real-rhythm-engine.ts';

const score = (content: string): Record<string, unknown> => ({ type: 'musicxml', content }), NOTE = 'my_score.md', KEPT = '.forge/scores/my_score.json';
const TEXT = '---\ntype: action\n---\n\n# Description\n\nMake a score.\n\n# Recipe\n\nReturn 1.\n\n# Python\n\n```python\n# Recipe\n```\n';
const disk = () => { const files = new Map<string, string>(); return { files, io: { read: async (p: string) => files.get(p) ?? null, write: async (p: string, t: string) => { files.set(p, t); }, remove: async (p: string) => { files.delete(p); } } }; };

test('1329.1 what a Run made: a score is kept and is there after a restart; a later score replaces it; another result takes it away; a note that never made one gets no file', async () => {
  const d = disk(), s = createNoteScoreStore(d.io), told: string[] = []; s.onChange((n) => told.push(n)); assert.equal(s.peek(NOTE), undefined); await s.load(NOTE); assert.equal(s.peek(NOTE), null); assert.deepEqual(told, []);
  for (const other of [null, undefined, 3, 'text', { message: 'hi' }, { type: 'svg', content: 'x' }, { type: 'musicxml' }]) { assert.equal(scoreOf(other), null); await s.ran(NOTE, other); } assert.equal(d.files.size, 0); assert.deepEqual(told, []);
  await s.ran(NOTE, score('one')); assert.deepEqual([...d.files.keys()], [KEPT]); await s.fold(NOTE, true); await s.ran(NOTE, score('two')); assert.deepEqual(s.peek(NOTE), { payload: score('two'), folded: true });
  const again = createNoteScoreStore(d.io); await again.load(NOTE); assert.deepEqual(again.peek(NOTE), { payload: score('two'), folded: true }, 'a restart');
  await again.ran(NOTE, 'words'); assert.equal(again.peek(NOTE), null); assert.equal(d.files.size, 0);
  d.files.set(KEPT, '{ broken'); const third = createNoteScoreStore(d.io); await third.load(NOTE); assert.equal(third.peek(NOTE), null);
});

test('1329.2 a renamed note keeps its score, a deleted note leaves no file, and a Run that ends while the old file is read wins', async () => {
  const d = disk(), s = createNoteScoreStore(d.io); await s.ran('a/b.md', score('x')); assert.deepEqual([...d.files.keys()], ['.forge/scores/a/b.json']); await s.renamed('a/b.md', 'c.md'); assert.deepEqual([...d.files.keys()], [scoreFileOf('c.md')]); assert.equal(s.peek('a/b.md'), null);
  await s.removed('c.md'); assert.equal(d.files.size, 0); await s.renamed('none.md', 'other.md'); assert.equal(d.files.size, 0);
  let answer: (t: string) => void = () => {}; const slow = createNoteScoreStore({ ...d.io, read: () => new Promise((r) => { answer = r; }) }); const read = slow.load(NOTE), ran = slow.ran(NOTE, score('new')); answer(JSON.stringify({ payload: score('old'), folded: false })); await read; await ran;
  assert.deepEqual(slow.peek(NOTE)?.payload, score('new'));
});

test('1329.3 it stands before the first source section, never inside a code block', () => {
  assert.equal(TEXT.split('\n')[sourceLine(TEXT)!], '# Recipe'); assert.equal(sourceLine('# Description\n\n```python\n# Recipe\n```\n'), null); assert.equal(sourceLine('# Description\n\n# Python\n'), 2);
});

test('1329.4 the tab: nothing before a Run, the score under the text after it, the next Run in the same place, folded and opened by its heading, gone with another result; a closed tab stops its player', async () => {
  const h = createIntegrationHarness(), d = disk(), s = createNoteScoreStore(d.io), drawn: string[] = [], stopped: unknown[] = [];
  const hooks = { render: (host: HTMLElement, p: Record<string, unknown>) => { drawn.push(String(p.content)); host.appendChild(host.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg')); return true; }, stopPlayers: (host: HTMLElement) => { stopped.push(host); } };
  try {
    const bare = h.mount(TEXT, []), before = bare.contentDOM.innerHTML; bare.destroy();
    const view = h.mount(TEXT, [noteScoreExtension(s, hooks, () => NOTE)]), box = (): HTMLElement | null => view.contentDOM.querySelector('.forge-note-score'), wait = async (): Promise<void> => { for (let i = 0; i < 4; i++) await h.flush(); }; await wait();
    assert.equal(view.contentDOM.innerHTML, before, 'no score, no box'); await s.ran(NOTE, 'words'); await wait(); assert.equal(view.contentDOM.innerHTML, before);
    await s.ran(NOTE, score('one')); await wait(); const first = box()!; assert.ok(first && !first.hidden); assert.equal(first.nextElementSibling?.textContent, '# Recipe'); assert.deepEqual(drawn, ['one']); assert.equal(view.state.doc.toString(), TEXT, 'the note is not written');
    await s.ran(NOTE, score('two')); await wait(); assert.equal(box(), first); assert.deepEqual(drawn, ['one', 'two']); assert.equal(first.querySelectorAll('svg').length, 1);
    view.dispatch({ changes: { from: 0, insert: '\n' } }); await wait(); assert.equal(box(), first, 'typing keeps the score'); assert.deepEqual(drawn, ['one', 'two']);
    const head = first.querySelector('button')!, body = first.querySelector('.forge-note-score-body') as HTMLElement; head.click(); await wait(); assert.ok(body.hidden && head.getAttribute('aria-expanded') === 'false'); head.click(); await wait(); assert.ok(!body.hidden); assert.equal(first.querySelectorAll('[title], [aria-label]').length, 0);
    stopped.length = 0; await s.ran(NOTE, 'words'); await wait(); assert.equal(box(), null); assert.ok(stopped.length > 0);
    await s.ran(NOTE, score('three')); await wait(); stopped.length = 0; view.destroy(); assert.ok(stopped.length > 0, 'the tab closed');
  } finally { h.destroy(); }
});

test('1329.5 reopened and after a restart: the kept score is drawn without a Run; in a vault that is not score-first (no note is named) the tab is as it was', async () => {
  const h = createIntegrationHarness(), d = disk(), drawn: string[] = [], hooks = { render: (_h: HTMLElement, p: Record<string, unknown>) => { drawn.push(String(p.content)); return true; }, stopPlayers: () => {} };
  try {
    await createNoteScoreStore(d.io).ran(NOTE, score('kept')); const s = createNoteScoreStore(d.io);
    const off = h.mount(TEXT, [noteScoreExtension(s, hooks, () => null)]); await h.flush(); await h.flush(); assert.equal(off.contentDOM.querySelector('.forge-note-score'), null); assert.deepEqual(drawn, []); off.destroy();
    for (let i = 1; i <= 2; i++) { const view = h.mount(TEXT, [noteScoreExtension(s, hooks, () => NOTE)]); for (let k = 0; k < 4; k++) await h.flush(); assert.ok(view.contentDOM.querySelector('.forge-note-score')); assert.equal(drawn.length, i); view.destroy(); }
  } finally { h.destroy(); }
});

test('[real plugin, real engine] 1329.6 the sentence, Forge, Run: the very score of the panel is kept for the note; the bar note edited and Run again: another score; a note that gives a number keeps none', { skip: SKIP_REASON }, async () => {
  const r = await rig(); try {
    const kept = r.w.kept, app = r.w.plugin.target.app; await app.vault.create('song.md', said(SENTENCE)); await r.forge('song.md'); const shown = await r.run('song.md');
    assert.deepEqual([...kept.keys()], ['.forge/scores/song.json']); const one = JSON.parse(kept.get('.forge/scores/song.json')!); assert.deepEqual(one.payload, JSON.parse(JSON.stringify(shown[0][3])));
    const bar = r.w.store.get('bars/bar_001.md')!, edited = bar.replace('"kick":[true', '"kick":[false'); assert.notEqual(edited, bar); r.w.store.set('bars/bar_001.md', edited); await r.host.syncUserVaultFile('bars/bar_001.md', edited); await r.run('song.md');
    assert.notEqual(JSON.parse(kept.get('.forge/scores/song.json')!).payload.content, one.payload.content);
    await app.vault.create('three.md', '---\ntype: action\n---\n\n# Recipe\n\nReturn 3.\n'); await r.run('three.md'); assert.deepEqual([...kept.keys()], ['.forge/scores/song.json']);
  } finally { r.w.done(); }
});
test('[real plugin, real engine] 1329.7 (P3) a vault that is not score-first: the same Run keeps nothing', { skip: SKIP_REASON }, async () => {
  const r = await rig('name = "plain"\nversion = "0.0.1"\ndomains = ["music"]\n'); try {
    const kept = r.w.kept; await r.w.plugin.target.app.vault.create('song.md', `${said(SENTENCE)}\n# Recipe\n\nReturn Call [[chord_lane_to_stream]] with data=[[lane_001]], drums=[[bar_001]], n=4.\n`.replace('type: action', 'type: action\nsource_facet: recipe')); const shown = await r.run('song.md'); assert.match(JSON.stringify(shown), /score-partwise/); assert.equal(kept.size, 0);
  } finally { r.w.done(); }
});
