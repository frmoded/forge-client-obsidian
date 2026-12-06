// 2026-12-05-1116 (the driver, "[3] accept recommendation"; CCQA report step 6) - `Simplify.` finds a reversal or a swap INSIDE a longer run of moves. 1096 judged only a WHOLE run of consecutive moves; with two unrelated moves after the "play the
// whole thing backwards" chain, `Simplify.` said "There is nothing to simplify". Now the LONGEST contiguous sub-run of Move lines that is one `Reverse bars a to b.` or one `Swap bars a and b.` is replaced, anywhere in a run, several per run too;
// every other line stays as it is. ROOT CAUSE of CCQA's `Reverse bars 2 to 12.` plus a leftover first Move: the first move of the chain carried the marker `(you said: play the whole thing backwards)`; a line with a marker was not read as a Move
// when the run was judged, so it ended the run and was kept, and the ten moves after it (a reversal of bars 2 to 12 on the bars as they stood) became `Reverse bars 2 to 12.`. The guards are the same: the engine check or a refusal in plain words,
// the side-effect guard, ONE push (one group) and Undo byte for byte.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { EXTEND, PH, rig, type Rig } from './test-support/service-lines-rig.ts';
import { readGroups } from './group-note-core.ts';
import { extractDescription } from './v2-note-core.ts';
import { installNoteRender, type NoteRender } from './note-preflight-seam.ts';
import { parse } from './phrase-grammar-core.ts';
import { applyStructureOps } from './bar-structure-core.ts';
import { planSimplify } from './simplify-line-core.ts';
import { shortenChains } from './move-chain-simplify-core.ts';

const HEAD12 = 'Extend [[bar_001]] to 12 bars, repeating with fills.';
const BACKWARDS = (marker = false): string[] => [`Move bar 12 to the start.${marker ? ' (you said: play the whole thing backwards)' : ''}`, ...Array.from({ length: 10 }, (_, i) => `Move bar 12 after bar ${i + 1}.`)];
const SWAP_3_9 = ['Move bar 3 after bar 9.', 'Move bar 8 after bar 2.'];
const lines = (t: string): string[] => extractDescription(t).split('\n').filter((l) => l.trim() !== '').map((l) => l.replace(/^\s*\d+[.)]\s+/, ''));
/** The engine's one property the check relies on: the Score is a function of the bars the steps give. `spoil` adds to the MusicXML only. */
const engine = (spoil?: (t: string) => string): NoteRender => async (_path, content) => {
  const r = parse(lines(content).join('\n'), { bars: ['bar_005'], phrases: [] });
  if (!r.ok) return { ok: false, message: 'not drawn' };
  const p = r.params as { bars: number; ops?: unknown[] };
  const o = applyStructureOps(Array.from({ length: p.bars }, (_, i) => i + 1), (p.ops ?? []) as never) as { items: number[] };
  return { ok: true, xml: `<score-partwise><part>${o.items.map((b) => `<measure from="${b}"/>`).join('')}</part></score-partwise>${spoil?.(content) ?? ''}`, bars: JSON.stringify(o.items.map((b) => ({ from: b }))) };
};
afterEach(() => installNoteRender(null));
const never = async () => ({ status: 500, json: { ok: false, error: 'the service was asked' } });
const orderOf = (list: readonly string[]): number[] => { const r = parse(list.map((l) => l.replace(/\s*\(you said:.*\)\s*$/, '')).join('\n'), { bars: ['bar_001'], phrases: [] }); const p = (r as { params: { bars: number; ops?: unknown[] } }).params; return (applyStructureOps(Array.from({ length: p.bars }, (_, i) => i + 1), (p.ops ?? []) as never) as { items: number[] }).items; };

type R = Rig & { text(): string; undo(): Promise<void>; last(): string; writes: string[]; groupCount(): number };
function dress(r: Rig, path: string): R {
  const writes: string[] = []; const set = r.store.set.bind(r.store);
  r.store.set = (k, v) => { if (k === path && r.store.get(k) !== v) writes.push(v); return set(k, v); };
  return Object.assign(r, { writes, text: () => r.store.get(path)!, groupCount: () => readGroups(r.store.get(path)!).groups.length, undo: () => r.press({ key: 'z', metaKey: true }), last: () => r.texts().at(-1) ?? '' });
}
async function phrase(said: string[], path = PH): Promise<R> {
  const r = dress(rig({ service: never, drawn: 12, path }), path); await r.ready();
  await r.say(EXTEND.replace('to 4 bars', 'to 12 bars'));
  for (const l of said) await r.say(l);
  return r;
}
const EXTEND12 = EXTEND.replace('to 4 bars', 'to 12 bars');

test('1116 the cause: a move that carries a (you said: ...) marker is a Move for the simplifier (it was the line that ended CCQA\'s run); the 11-move chain with the marker is ONE `Reverse bars 1 to 12.`', () => {
  const p = planSimplify([HEAD12, ...BACKWARDS(true)], 'phrase');
  assert.equal(p.kind, 'ok');
  assert.deepEqual((p as { list: string[] }).list, [HEAD12, 'Reverse bars 1 to 12.']);
  const plain = planSimplify([HEAD12, ...BACKWARDS(false)], 'phrase');
  assert.deepEqual((plain as { list: string[] }).list, [HEAD12, 'Reverse bars 1 to 12.'], 'without the marker it was already one line');
});

test('1116 the same chain followed by two unrelated moves: the reversal line plus the two moves, the music identical', () => {
  const tail = ['Move bar 2 after bar 5.', 'Move bar 9 to the start.'];
  const long = [HEAD12, ...BACKWARDS(true), ...tail];
  const p = planSimplify(long, 'phrase');
  assert.equal(p.kind, 'ok');
  const short = (p as { list: string[] }).list;
  assert.deepEqual(short, [HEAD12, 'Reverse bars 1 to 12.', ...tail]);
  assert.deepEqual(orderOf(short), orderOf(long), 'the same bars in the same order');
});

test('1116 a swap then a reversal in ONE run (CCQA\'s phrase_016 content): a Swap line and a Reverse line, the other lines as they are; the music identical', () => {
  const full = [HEAD12, ...SWAP_3_9, ...BACKWARDS(true)];          // the swap's two moves, then the 11-move chain whose first move carries the marker
  const p = planSimplify(full, 'phrase');
  assert.equal(p.kind, 'ok');
  const short = (p as { list: string[] }).list;
  assert.deepEqual(short, [HEAD12, 'Swap bars 3 and 9.', 'Reverse bars 1 to 12.']);
  assert.deepEqual(orderOf(short), orderOf(full));
});

test('1116 two disjoint swaps in one run: two Swap lines; a single move between is left alone', () => {
  const two = [HEAD12, ...SWAP_3_9, 'Move bar 5 after bar 11.', 'Move bar 10 after bar 4.'];
  const p = planSimplify(two, 'phrase');
  assert.deepEqual((p as { list: string[] }).list, [HEAD12, 'Swap bars 3 and 9.', 'Swap bars 5 and 11.']);
  assert.deepEqual(orderOf((p as { list: string[] }).list), orderOf(two));
  const lone = [HEAD12, 'Move bar 2 after bar 6.', ...SWAP_3_9, 'Move bar 1 to the end.'];
  const q = planSimplify(lone, 'phrase');
  assert.deepEqual((q as { list: string[] }).list, [HEAD12, 'Move bar 2 after bar 6.', 'Swap bars 3 and 9.', 'Move bar 1 to the end.']);
  assert.deepEqual(orderOf((q as { list: string[] }).list), orderOf(lone));
});

test('1116 the LONGEST sub-run wins: a reversal that begins inside a pair of moves that would also be a swap is found whole', () => {
  // [Move 1 after 2] alone is no sub-run; Move bar 4 to the start + Move bar 4 after bar 1 + Move bar 4 after bar 2 is the reversal of 1 to 4
  const long = [HEAD12, 'Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.', 'Move bar 7 after bar 8.'];
  const p = planSimplify(long, 'phrase');
  assert.deepEqual((p as { list: string[] }).list, [HEAD12, 'Reverse bars 1 to 4.', 'Move bar 7 after bar 8.']);
});

test('1116 a run that is not a reversal or a swap, anywhere in it, is untouched ("nothing to simplify"), and so is a single move', () => {
  const p = planSimplify([HEAD12, 'Move bar 2 after bar 6.', 'Move bar 9 to the start.', 'Move bar 4 after bar 11.'], 'phrase');
  assert.equal(p.kind, 'none');
  assert.equal(planSimplify([HEAD12, 'Move bar 3 after bar 9.'], 'phrase').kind, 'none');
});

// 2026-12-06-1118 (a pin updated ON PURPOSE, the decision named: 1116 left the add-time `shortenChains` judging whole runs; 1118 shares the sub-run search with it): the add-time simplifier is `shortenSubRuns`' own search, so the same chain
// with two unrelated moves after it is shortened there too. necks: add-time-subruns-1118.test.ts pins it.
test('1116/1118 the add-time shortenChains is now the same search: the chain with two unrelated moves after it comes out as the reversal plus the two moves, as Simplify gives it', () => {
  const lines = [...BACKWARDS(false), 'Move bar 2 after bar 5.', 'Move bar 9 to the start.'];
  const add = shortenChains(lines, { barCount: 12, words: '' }), simplify = planSimplify([HEAD12, ...lines], 'phrase');
  assert.deepEqual(add.lines, ['Reverse bars 1 to 12.', 'Move bar 2 after bar 5.', 'Move bar 9 to the start.']);
  assert.deepEqual([HEAD12, ...add.lines], (simplify as { list: string[] }).list);
});

test('1116 through the controller: the chain with two unrelated moves after it simplifies in ONE push; the music is the same (checked); Undo puts every line back byte for byte; Redo again', async () => {
  installNoteRender(engine());
  const tail = ['Move bar 2 after bar 5.', 'Move bar 9 to the start.'];
  const r = await phrase([...BACKWARDS(false), ...tail]);
  const before = r.text(), groups = r.groupCount(), n = r.writes.length;
  await r.say('Simplify.');
  assert.deepEqual(r.list(), [EXTEND12, 'Reverse bars 1 to 12.', ...tail]);
  assert.equal(r.writes.length, n + 1, 'one write'); assert.equal(r.groupCount(), groups + 1, 'one group');
  assert.match(r.last(), /^Simplified: 11 lines are now one line: Reverse bars 1 to 12\. The music is the same \(checked\)\./);
  assert.equal(r.requests.length, 0, 'no model call');
  const simple = r.text();
  await r.undo(); assert.equal(r.text(), before, 'Undo: byte for byte');
  await r.press({ key: 'z', metaKey: true, shiftKey: true }); assert.equal(r.text(), simple);
});

test('1116 through the controller: a swap then a reversal (the phrase_016 shape, the marker on the first move of the chain) becomes a Swap line and a Reverse line, in one push', async () => {
  installNoteRender(engine());
  const r = await phrase([...SWAP_3_9, ...BACKWARDS(false)]);
  await r.say('Simplify.');
  assert.deepEqual(r.list(), [EXTEND12, 'Swap bars 3 and 9.', 'Reverse bars 1 to 12.']);
  assert.match(r.last(), /^Simplified: 13 lines are now 2 lines: Swap bars 3 and 9\. Reverse bars 1 to 12\. The music is the same \(checked\)\./);
});

test('1116 the guard still refuses: if the engine would draw it differently, nothing is written and the card says so in plain words', async () => {
  installNoteRender(engine((t) => (/Reverse bars/.test(t) ? '<!-- drawn differently -->' : '')));
  const r = await phrase([...BACKWARDS(false), 'Move bar 2 after bar 5.']);
  const before = r.text(), n = r.writes.length;
  await r.say('Simplify.');
  assert.equal(r.text(), before); assert.equal(r.writes.length, n);
  assert.equal(r.last(), 'Refused: Simplify would draw the score differently, so I did not do it. Nothing was changed.');
  assert.equal(r.kinds().at(-1), 'refused');
});
