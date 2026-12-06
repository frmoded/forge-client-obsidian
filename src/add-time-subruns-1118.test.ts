// 2026-12-06-1118 (CC's recommendation 5 after 1116; forge-core accepts, L47 default) - the ADD-time simplifier of a model's answer (`shortenChains`, 1096) finds a reversal or swap INSIDE a longer run of moves too: it is now the SAME search `Simplify.`
// uses (`shortenSubRuns`, 1116). Earlier decisions named: 1096 L47 "only a whole run is judged" (reversed for Simplify by 1116 on the driver's word, now for the model's answer too), 1116's FEEDBACK (it left add-time whole-run on purpose).
// Same guards: the grammar's re-reading of the short line must give the same bars or the long form stays with the reason, only the answer's lines are touched (never a line the person typed, never the note's own lines), a single move stays a Move,
// the card says "Shortened from N lines.".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { applyStructureOps } from './bar-structure-core.ts';
import { shortenChains, shortenSubRuns } from './move-chain-simplify-core.ts';
import { askLinesNote, type AskLinesIo } from './service-lines-core.ts';
import { emptyPhraseNote } from './empty-note-core.ts';
import { readGroups } from './group-note-core.ts';
import { parse } from './phrase-grammar-core.ts';
import { PHRASE_VAULT } from './test-support/phrase-list-fixtures.ts';
import { rig, type Svc } from './test-support/service-lines-rig.ts';
import type { StructureOp } from './phrase-core.ts';

const REVERSE_12 = ['Move bar 12 to the start.', ...Array.from({ length: 10 }, (_, i) => `Move bar 12 after bar ${i + 1}.`)];
const SWAP_3_9 = ['Move bar 3 after bar 9.', 'Move bar 8 after bar 2.'];
const TAIL = ['Move bar 2 after bar 5.', 'Move bar 9 to the start.'];
const REVERSE_6 = ['Move bar 6 to the start.', ...[1, 2, 3, 4].map((i) => `Move bar 6 after bar ${i}.`)];      // a reversal of bars 1 to 6: five moves
const TAIL_6 = ['Move bar 2 after bar 5.', 'Move bar 4 to the start.'];
const head = (n: number): string => `Extend [[bar_005]] to ${n} bars, repeating with fills.`;
const orderOf = (n: number, lines: readonly string[]): number[] => {
  const r = parse([head(n), ...lines].join('\n'), { bars: ['bar_005'], phrases: [] });
  const ops = (r as { params: { ops?: StructureOp[] } }).params.ops ?? [];
  return [...(applyStructureOps(Array.from({ length: n }, (_, i) => i + 1), ops as never) as { items: number[] }).items];
};

test('1118 the core: a reversal followed by two unrelated moves is the Reverse line plus the two moves; the music is the same', () => {
  const long = [...REVERSE_12, ...TAIL];
  const r = shortenChains(long, { barCount: 12, words: 'play the whole thing backwards, then move two bars' });
  assert.deepEqual(r.lines, ['Reverse bars 1 to 12.', ...TAIL]); assert.deepEqual(r.kept, []);
  assert.deepEqual(orderOf(12, r.lines), orderOf(12, long));
});

test('1118 the core: unrelated moves before, a swap in the middle, a reversal after: each is found; every other line stays as it is', () => {
  const long = ['Move bar 2 after bar 6.', ...SWAP_3_9, 'Move bar 1 to the end.'];
  const r = shortenChains(long, { barCount: 12, words: 'x' });
  assert.deepEqual(r.lines, ['Move bar 2 after bar 6.', 'Swap bars 3 and 9.', 'Move bar 1 to the end.']);
  assert.deepEqual(orderOf(12, r.lines), orderOf(12, long));
  const two = shortenChains([...SWAP_3_9, 'Move bar 5 after bar 11.', 'Move bar 10 after bar 4.'], { barCount: 12, words: 'x' });
  assert.deepEqual(two.lines, ['Swap bars 3 and 9.', 'Swap bars 5 and 11.']);
});

test('1118 the whole-run cases of 1096 come out exactly as they did (the same lines, the same reasons); a single move stays a Move', () => {
  assert.deepEqual(shortenChains(SWAP_3_9, { barCount: 12, words: 'swap bars 3 and 9' }), { lines: ['Swap bars 3 and 9.'], kept: [] });
  assert.deepEqual(shortenChains(REVERSE_12, { barCount: 12, words: '' }), { lines: ['Reverse bars 1 to 12.'], kept: [] });
  assert.deepEqual(shortenChains(['Move bar 3 one bar left.'], { barCount: 4, words: 'swap' }), { lines: ['Move bar 3 one bar left.'], kept: [] });
  const neither = shortenChains(['Move bar 1 after bar 3.', 'Move bar 5 to the start.'], { barCount: 6, words: 'shuffle them' });
  assert.deepEqual(neither.lines, ['Move bar 1 after bar 3.', 'Move bar 5 to the start.']); assert.match(neither.kept[0], /neither one range reversed nor two bars exchanged/);
  const missing = shortenChains(SWAP_3_9, { barCount: 8, words: 'swap bars 3 and 9' });
  assert.deepEqual(missing.lines, SWAP_3_9); assert.match(missing.kept[0], /bar 9 asked for, but there are 8 bars/);
  const unknown = shortenChains(['Move bar 1 to the end.', 'Move bar 3 to the start.'], { barCount: null, words: 'x' });
  assert.match(unknown.kept[0], /how many bars/);
  const long3 = shortenChains(['Move bar 2 after bar 6.', 'Move bar 9 to the start.', 'Move bar 4 after bar 11.'], { barCount: 12, words: 'x' });
  assert.deepEqual(long3.lines.length, 3); assert.match(long3.kept[0], /3 moves kept as they are: no part of them is one range reversed or two bars exchanged/, 'a longer run: no part of it either');
});

test('1118 SHARED, not copied: shortenChains is shortenSubRuns\' own lines and reasons over a spread of runs (what is left out is only the Simplify card\'s `added` / `replaced`)', () => {
  const runs = [[...REVERSE_12, ...TAIL], SWAP_3_9, ['Move bar 2 after bar 6.', ...SWAP_3_9], ['Delete bar 12.', ...SWAP_3_9], TAIL, REVERSE_12.slice(0, 4)];
  for (const l of runs) for (const barCount of [12, null]) {
    const a = shortenChains(l, { barCount, words: 'x' }), b = shortenSubRuns(l, { barCount, words: 'x' });
    assert.deepEqual(a, { lines: b.lines, kept: b.kept });
  }
});

// ---- through the real reading of an answer, and the real controller ------------------------------------------------------------------------------------------------------------------------------
const win: any = new Window({ url: 'http://localhost/' });
const noteWith = (lines: string[]) => emptyPhraseNote('x').replace(/# Description[\s\S]*?(?=\n# |\n```|$)/, `# Description\n${lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n`);
const paneWith = (n: number) => { const el = win.document.createElement('div'); el.innerHTML = `<div class="forge-rhythm-score-host"><svg>${'<g class="measure"></g>'.repeat(n)}</svg></div>`; return el as HTMLElement; };
async function asked(n: number, sentence: string, lines: string[], note: string[] = [head(n)]) {
  const io: AskLinesIo<string> = {
    payload: { sentence, bars: ['bar_005'], phrases: [] }, askPlan: async () => ({ status: 200, json: { ok: true, lines } }),
    fromBox: true, family: 'phrase', previous: undefined, readNote: async () => noteWith(note), pane: paneWith(n), vault: PHRASE_VAULT as never, ctx: { vault: PHRASE_VAULT as never }, draw: () => 7, legacy: async () => 'legacy',
  };
  return await askLinesNote(io) as { ok: true; lines: string[]; params: { ops?: StructureOp[] }; shortened?: { from: number } };
}

test('1118 a model\'s answer (a reversal of 6 bars + two unrelated moves) is read as 3 lines, "Shortened from 7 lines.", and gives the long answer\'s bars', async () => {
  const long = [...REVERSE_6, ...TAIL_6];
  const out = await asked(6, 'play the first six bars backwards, then move two bars', long);
  assert.equal(out.ok, true);
  assert.deepEqual(out.lines, ['Reverse bars 1 to 6.', ...TAIL_6]);
  assert.deepEqual(out.shortened, { from: 7 });
  const bars = Array.from({ length: 6 }, (_, i) => `b${i + 1}`);
  const done = applyStructureOps(bars, out.params.ops ?? []);
  assert.ok(done.ok); assert.deepEqual([...done.items], [...(applyStructureOps(bars, parseOps(6, long)) as { items: string[] }).items]);
});

test('1118 a limit that is NOT changed, pinned so a change is deliberate: the answer is cut at 12 lines (LINES_MAX) BEFORE it is shortened, so an 11-move reversal followed by two more lines loses the last one, said in the "Left out" notice', async () => {
  const out = await asked(12, 'play the whole thing backwards, then move two bars', [...REVERSE_12, ...TAIL]) as { lines: string[]; shortened?: { from: number }; droppedNotice?: string };
  assert.deepEqual(out.lines, ['Reverse bars 1 to 12.', TAIL[0]]);
  assert.deepEqual(out.shortened, { from: 12 });
  assert.match(out.droppedNotice ?? '', /Left out of the service's answer: "Move bar 9 to the start\." \(more than 12 lines\)\./);
});
function parseOps(n: number, lines: string[]): StructureOp[] { return ((parse([head(n), ...lines].join('\n'), { bars: ['bar_005'], phrases: [] }) as { params: { ops?: StructureOp[] } }).params.ops ?? []); }

test('1118 the note\'s own lines are never looked at: a chain in the note is not rewritten, only the answer\'s lines are', async () => {
  const own = [head(12), ...REVERSE_12.slice(0, 3), 'Move bar 2 after bar 6.'];
  const out = await asked(12, 'swap bars 3 and 9', SWAP_3_9, own);
  assert.deepEqual(out.lines, ['Swap bars 3 and 9.']);
});

const queue = (...a: string[][]): Svc => async () => ({ status: 200, json: { ok: true, lines: a.length > 1 ? a.shift()! : a[0] } });
test('1118 the real composer: the answer becomes ONE group of 3 lines (the Reverse line and the two moves); Pop takes the group off as one, Undo gives it back; the typed lines stay as typed', async () => {
  const r = rig({ service: queue([...REVERSE_6, ...TAIL_6]), drawn: 6 }); await r.ready();
  const shortenedNote = () => [...r.el.querySelectorAll('.forge-chat-suggestion-shortened')].pop()?.textContent ?? '';
  await r.say(head(6));
  await r.say('play the first six bars backwards, then move two bars');
  assert.equal(shortenedNote(), 'Shortened from 7 lines.');
  await r.enter();
  assert.deepEqual(r.list(), [head(6), 'Reverse bars 1 to 6.', ...TAIL_6]);
  const groups = readGroups(r.store.get('phrases/phrase_001.md')!).groups;
  assert.deepEqual(groups.map((g) => [g.n, g.who]), [[1, 'typed'], [3, 'service']]);
  await r.say('Pop to 1.'); await r.enter();
  assert.deepEqual(r.list(), [head(6)]);
  await r.press({ key: 'z', metaKey: true });
  assert.deepEqual(r.list(), [head(6), 'Reverse bars 1 to 6.', ...TAIL_6]);
});

test('1118 a person\'s own typed moves stay as typed, a reversal inside them included (the grammar reads each; no model is asked)', async () => {
  const r = rig({ service: queue(['Delete bar 1.']), drawn: 12 }); await r.ready();
  await r.say(head(12));
  const typed = ['Move bar 2 after bar 6.', ...SWAP_3_9];
  for (const l of typed) await r.say(l);
  assert.deepEqual(r.list(), [head(12), ...typed]);
  assert.equal(r.requests.length, 0);
});
