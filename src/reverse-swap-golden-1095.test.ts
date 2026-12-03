// 2026-12-03-1095 (stage 1 of the 1086 plan): `Reverse bars a to b.` and `Swap bars a and b.` are SHORTHAND for moves. The grammar reads one of them as the Move ops it stands for (the json cache, the Python and the engine see only Moves); the
// note's line stays the short sentence (the canonical writer never re-expands it). forge-transpile's port (outcome.py, script_check.py) reads them the same way: both read tests/reverse_swap_golden_1095.json there, which holds every swap- or
// reverse-shaped entry of the outcome corpus (doc-swap-first-last, doc-reverse-1-4, the held* families, ...) with its Move sentences and its order. Where the file comes from: as src/outcome-corpus-1045.test.ts (beside, or committed at HEAD of
// the forge-transpile beside the main checkout when this runs in a worktree); with neither, the golden cases are skipped and say why (the plugin-only tests below still run).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { applyStructureOps, isRunsOp, structureSentence, type StructureOp } from './bar-structure-core.ts';
import { parse } from './phrase-grammar-core.ts';
import { linesOfParams, planAppend, replayGrammar } from './sentence-list-core.ts';

const NAME = 'reverse_swap_golden_1095.json';
const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (dir: string, args: string[]): string => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
function golden(): { text: string; skip?: undefined } | { text?: undefined; skip: string } {
  const beside = path.resolve(CLIENT, '..', 'forge-transpile', 'tests', NAME);
  if (fs.existsSync(beside)) return { text: fs.readFileSync(beside, 'utf8') };
  try {
    const main = path.dirname(git(CLIENT, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim());
    if (main !== CLIENT) return { text: git(path.resolve(main, '..', 'forge-transpile'), ['show', `HEAD:tests/${NAME}`]) };
  } catch { /* no forge-transpile there, or the file is not committed in it: skipped below */ }
  return { skip: `forge-transpile's ${NAME} is not at ${beside}, nor (in a git worktree) committed in the forge-transpile beside the main checkout. The two readers were NOT compared.` };
}
interface Case { id: string | null; bars: number; sentence: string; moves: string[]; expect: string[] }
const found = golden();
const doc = found.text === undefined ? { cases: [] as Case[], refusals: [] as { sentence: string; refusal: string }[] } : JSON.parse(found.text);

const VAULT = { bars: Array.from({ length: 12 }, (_, i) => `bar_${String(i + 1).padStart(3, '0')}`), phrases: ['phrase_001'] };
const HEAD = 'Take [[phrase_001]].';
const opsOf = (...lines: string[]): StructureOp[] => {
  const r = parse([HEAD, ...lines].join('\n'), VAULT);
  assert.ok(r.ok, r.ok ? '' : `${lines.join(' ')}: ${r.error.message}`);
  return (r.params as { ops: StructureOp[] }).ops;
};
const refusalOf = (text: string): string => { const r = parse(text, VAULT); assert.equal(r.ok, false, `${text} was read`); return r.ok ? '' : r.error.message; };
const bars = (n: number): string[] => Array.from({ length: n }, (_, i) => `b${i + 1}`);

test('1095 golden: every case of the shared file, the one sentence is read as exactly the moves the port reads, said in the canonical Move words, and gives the expected order', { skip: found.skip }, () => {
  assert.ok(doc.cases.filter((c: Case) => c.id !== null).length >= 40, 'the corpus cases');
  for (const id of ['doc-swap-first-last', 'doc-reverse-1-4', 'held-reverse-5-8', 'held-swap-4-10', 'heldb-backward-8-13', 'heldc-sequence-around-8']) assert.ok(doc.cases.some((c: Case) => c.id === id), id);
  for (const c of doc.cases as Case[]) {
    const ops = opsOf(c.sentence);
    assert.deepEqual(ops, opsOf(...c.moves), `${c.id}: ${c.sentence}`);
    assert.deepEqual(ops.map((o) => structureSentence(o)), c.moves, `${c.id}: the moves in the grammar's own words`);
    assert.ok(ops.every(isRunsOp));
    const done = applyStructureOps(bars(c.bars), ops);
    assert.ok(done.ok, `${c.id}: ${done.ok ? '' : done.message}`);
    assert.deepEqual([...done.items], c.expect, `${c.id}: ${c.sentence}`);
  }
});

test('1095 golden: what is not a Reverse or a Swap is refused in the port\'s words', { skip: found.skip }, () => {
  assert.ok(doc.refusals.length >= 5);
  for (const r of doc.refusals as { sentence: string; refusal: string }[]) assert.equal(refusalOf(`${HEAD}\n${r.sentence}`), r.refusal, r.sentence);
});

test('1095 the canonical writer keeps the short sentence (even a swap of neighbours, which is ONE move) and never re-expands it; the json cache holds the moves', () => {
  for (const [said, kept] of [['Swap bars 7 and 8.', 'Swap bars 7 and 8.'], ['Reverse bars 1 to 8.', 'Reverse bars 1 to 8.'], ['reverse  BARS 2 to 3', 'Reverse bars 2 to 3.'], ['swap bar 9 and bar 2.', 'Swap bars 2 and 9.'], ['Swap bars two and five.', 'Swap bars 2 and 5.']]) {
    const r = replayGrammar([HEAD, said], 'phrase', { vault: VAULT });
    assert.equal(r.stop, null, r.stop?.message);
    assert.deepEqual(r.list, [HEAD, kept], said);
  }
  const r = replayGrammar([HEAD, 'Reverse bars 1 to 4.', 'Delete bar 12.'], 'phrase', { vault: VAULT });
  assert.deepEqual(r.list, [HEAD, 'Reverse bars 1 to 4.', 'Delete bar 12.']);
  assert.deepEqual(JSON.parse(r.json).ops.map((o: { op: string }) => o.op), ['move', 'move', 'move', 'delete'], 'the json cache: moves');
  assert.doesNotMatch(r.json + r.python, /reverse|swap/i, 'nothing downstream knows the two words');
  assert.deepEqual(linesOfParams(r.params!, 'phrase').slice(1, 4), ['Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.'], 'the whole-description writer (the strip, when the list does not replay) says the moves');
});

test('1095 a typed Reverse or Swap is appended as the short line, and a hand edit of the line (bars 1 to 4 made 1 to 8) is read again as its new moves', async () => {
  const plan = await planAppend([HEAD], 'phrase', ['swap bars 3 and 4.'], { vault: VAULT });
  assert.ok(plan.ok, plan.ok ? '' : plan.message);
  assert.deepEqual(plan.list, [HEAD, 'Swap bars 3 and 4.']); assert.deepEqual(plan.added, ['Swap bars 3 and 4.']);
  const edited = replayGrammar([HEAD, 'Reverse bars 1 to 8.'], 'phrase', { vault: VAULT });
  assert.equal(JSON.parse(edited.json).ops.length, 7);
  assert.deepEqual(edited.list, [HEAD, 'Reverse bars 1 to 8.']);
});

test('1095 the moves are the steps: they count toward the 16 changes, come before a Thin out, work after an Extend, a Morph and a Mix head, and a bar that is not there is told', async () => {
  assert.equal(opsOf('Reverse bars 1 to 16.', 'Move bar 1 one bar right.').length, 16);
  assert.equal(refusalOf(`${HEAD}\nReverse bars 1 to 16.\nSwap bars 1 and 3.`), 'Expected at most 16 changes, but found 17.');
  assert.match(refusalOf(`${HEAD}\nThin out bars 1 to 2, by half, keeping the downbeat.\nReverse bars 1 to 4.`), /^Expected "Reverse" to come before any "Thin out" or "Double up"/);
  const plan = await planAppend([HEAD, 'Thin out bars 1 to 2, by half, keeping the downbeat.'], 'phrase', ['Swap bars 1 and 2.'], { vault: VAULT });
  assert.equal(plan.ok, false); assert.equal(plan.ok ? '' : plan.reason, 'order');
  for (const head of ['Extend [[bar_005]] to 8 bars, repeating with fills.', 'Morph [[bar_001]] into [[bar_002]] over 6 bars.', 'Mix [[bar_001]] and [[bar_002]].']) {
    const r = parse(`${head}\nReverse bars 1 to 3.`, VAULT); assert.ok(r.ok, `${head}: ${r.ok ? '' : r.error.message}`);
    assert.equal((r.params as { ops: StructureOp[] }).ops.length, 2, head);
  }
  const done = applyStructureOps(bars(8), opsOf('Reverse bars 3 to 9.'));
  assert.equal(done.ok, false); assert.match(done.ok ? '' : done.message, /^ops\[0\]: bar 9 asked for, but there are 8 bars\.$/, 'the first move asks for bar 9 (the port says the same words without the step number)');
});
