// 2026-12-03-1096 (stage 2 of the 1086 plan): a deterministic SIMPLIFIER. On a model's answer (the sentence service's, or the person's own agent's: both come through askLinesNote), a run of two or more Move lines whose result is ONE range
// reversed or TWO bars exchanged is written as ONE `Reverse bars a to b.` / `Swap bars a and b.` line (1095: shorthand for moves). Guarded: the engine's result of the short line must equal the long run's on the bars drawn; otherwise the long
// form is kept and the reason is logged. Only the model's lines are touched: a line the person typed, and the note's own lines, never. The preview card says "Shortened from N lines.". The corpus answers come from forge-transpile beside this
// checkout (or committed at HEAD there, in a worktree), as src/outcome-corpus-1045.test.ts reads them; with neither, those cases are skipped and say why.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';

import { applyStructureOps } from './bar-structure-core.ts';
import type { StructureOp } from './phrase-core.ts';
import { shortenChains } from './move-chain-simplify-core.ts';
import { askLinesNote, type AskLinesIo } from './service-lines-core.ts';
import { emptyPhraseNote } from './empty-note-core.ts';
import { fromOutcome } from './dialog-core.ts';
import { readGroups } from './group-note-core.ts';
import { PHRASE_VAULT } from './test-support/phrase-list-fixtures.ts';
import { rig, type Svc } from './test-support/service-lines-rig.ts';

const bars = (n: number): string[] => Array.from({ length: n }, (_, i) => `b${i + 1}`);
const REVERSE_12 = ['Move bar 12 to the start.', ...Array.from({ length: 10 }, (_, i) => `Move bar 12 after bar ${i + 1}.`)];          // phrase_016's answer to "play the whole thing backwards"
const SWAP_3_9 = ['Move bar 3 after bar 9.', 'Move bar 8 after bar 2.'];                                                        // phrase_016's answer to "swap bars 3 and 9"

test('1096 the core: a chain that reverses a range or exchanges two bars is one line; the person\'s words choose when both fit; a chain that is neither, a single move, a bar that is not there, an unknown count with `the end`: kept, with why', () => {
  assert.deepEqual(shortenChains(SWAP_3_9, { barCount: 12, words: 'swap bars 3 and 9' }), { lines: ['Swap bars 3 and 9.'], kept: [] });
  assert.deepEqual(shortenChains(REVERSE_12, { barCount: 12, words: 'play the whole thing backwards' }), { lines: ['Reverse bars 1 to 12.'], kept: [] });
  const three = ['Move bar 3 to the start.', 'Move bar 3 after bar 1.'];
  assert.deepEqual(shortenChains(three, { barCount: 3, words: 'reverse the bars' }).lines, ['Reverse bars 1 to 3.']);
  assert.deepEqual(shortenChains(three, { barCount: 3, words: 'swap the first and third bars' }).lines, ['Swap bars 1 and 3.'], 'both fit: the words say swap');
  assert.deepEqual(shortenChains(['Delete bar 12.', ...three], { barCount: 12, words: 'drop the last bar and turn the first three around' }).lines, ['Delete bar 12.', 'Reverse bars 1 to 3.'], 'the count after the lines before the run');
  const neither = shortenChains(['Move bar 1 after bar 3.', 'Move bar 5 to the start.'], { barCount: 6, words: 'shuffle them' });
  assert.deepEqual(neither.lines, ['Move bar 1 after bar 3.', 'Move bar 5 to the start.']); assert.match(neither.kept[0], /neither one range reversed nor two bars exchanged/);
  assert.deepEqual(shortenChains(['Move bar 3 one bar left.'], { barCount: 4, words: 'swap the second and third bars' }), { lines: ['Move bar 3 one bar left.'], kept: [] }, 'one move is not a chain');
  const missing = shortenChains(SWAP_3_9, { barCount: 8, words: 'swap bars 3 and 9' });
  assert.deepEqual(missing.lines, SWAP_3_9); assert.match(missing.kept[0], /bar 9 asked for, but there are 8 bars/);
  const unknown = shortenChains(['Move bar 1 to the end.', 'Move bar 3 to the start.'], { barCount: null, words: 'x' });
  assert.deepEqual(unknown.lines, ['Move bar 1 to the end.', 'Move bar 3 to the start.']); assert.match(unknown.kept[0], /how many bars/);
  assert.deepEqual(shortenChains(['Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.'], { barCount: null, words: 'x' }).lines, ['Reverse bars 1 to 4.'], 'no `the end`: the bars past the last one named do not move');
  assert.deepEqual(shortenChains(['Copy bar 2.', 'Move bar 2 one bar right.', 'Move bar 2 one bar right.'], { barCount: 4, words: 'x' }).lines.length, 3, 'a copy is not a move: only the run of moves is looked at');
});

// ---- the corpus answers through the real reading of an answer (askLinesNote) -----------------------------------------------------------------------------------------------------------------------------
const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (dir: string, args: string[]): string => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const NAMES = ['outcome_corpus.json', 'outcome_answers.json', 'reverse_swap_golden_1095.json'] as const;
function shared(): { texts: string[]; skip?: undefined } | { texts?: undefined; skip: string } {
  const beside = path.resolve(CLIENT, '..', 'forge-transpile', 'tests');
  if (NAMES.every((n) => fs.existsSync(path.join(beside, n)))) return { texts: NAMES.map((n) => fs.readFileSync(path.join(beside, n), 'utf8')) };
  try {
    const main = path.dirname(git(CLIENT, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim());
    if (main !== CLIENT) return { texts: NAMES.map((n) => git(path.resolve(main, '..', 'forge-transpile'), ['show', `HEAD:tests/${n}`])) };
  } catch { /* skipped below */ }
  return { skip: `forge-transpile's ${NAMES.join(', ')} are not beside this checkout nor committed there: the corpus answers were NOT run.` };
}
const found = shared();
const [corpus, answers, golden] = found.texts === undefined ? [[], { answers: {} }, { cases: [] }] : found.texts.map((t) => JSON.parse(t));
const win: any = new Window({ url: 'http://localhost/' });
const head = (n: number): string => `Extend [[bar_005]] to ${n} bars, repeating with fills.`;
const noteWith = (lines: string[]) => emptyPhraseNote('x').replace(/# Description[\s\S]*?(?=\n# |\n```|$)/, `# Description\n${lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n`);
const paneWith = (n: number) => { const el = win.document.createElement('div'); el.innerHTML = `<div class="forge-rhythm-score-host"><svg>${'<g class="measure"></g>'.repeat(n)}</svg></div>`; return el as HTMLElement; };
async function asked(n: number, sentence: string, lines: string[], note: string[] = [head(n)]) {
  const io: AskLinesIo<string> = {
    payload: { sentence, bars: ['bar_005'], phrases: [] }, askPlan: async () => ({ status: 200, json: { ok: true, lines } }),
    fromBox: true, family: 'phrase', previous: undefined, readNote: async () => noteWith(note), pane: paneWith(n), vault: PHRASE_VAULT as never, ctx: { vault: PHRASE_VAULT as never }, draw: () => 7, legacy: async () => 'legacy',
  };
  return await askLinesNote(io) as { ok: true; lines: string[]; params: { ops?: StructureOp[] }; shortened?: { from: number } };
}

test('1096 the 35 swap- and reverse-shaped corpus entries: their recorded model answers, read as a model\'s answer is read, become ONE line when they are a chain, and give the expected order', { skip: found.skip }, async () => {
  const ids = [...new Set((golden.cases as Array<{ id: string | null }>).map((c) => c.id).filter((x): x is string => x !== null))];
  assert.equal(ids.length, 35);
  let shortened = 0;
  for (const id of ids) {
    const e = (corpus as Array<{ id: string; prompt: string; bars: number; expect: string[] }>).find((x) => x.id === id)!;
    const recorded = (answers.answers as Record<string, { lines: string[] }>)[id].lines;
    const out = await asked(e.bars, e.prompt, recorded);
    assert.equal(out.ok, true, id);
    if (recorded.length >= 2) {
      assert.equal(out.lines.length, 1, `${id}: ${out.lines.join(' ')}`); assert.match(out.lines[0], /^(Reverse bars \d+ to \d+|Swap bars \d+ and \d+)\.$/, id);
      assert.deepEqual(out.shortened, { from: recorded.length }, id); shortened++;
    } else { assert.deepEqual(out.lines, recorded, id); assert.equal(out.shortened, undefined, id); }
    const done = applyStructureOps(bars(e.bars), out.params.ops ?? []);
    assert.ok(done.ok, id); assert.deepEqual([...done.items], e.expect, `${id}: ${out.lines.join(' ')}`);
  }
  assert.equal(shortened, 29, 'the 29 answers of two or more moves');
});

test('1096 only the model\'s lines: the note\'s own moves, even a chain that is a reversal, are not rewritten (only the answer\'s lines are given to the simplifier)', async () => {
  const own = [head(12), 'Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.'];
  const out = await asked(12, 'swap bars 3 and 9', SWAP_3_9, own);
  assert.deepEqual(out.lines, ['Swap bars 3 and 9.']);
});

// ---- the real controller: phrase_016's three prompts, the card, Pop and Undo ---------------------------------------------------------------------------------------------------------------------------
const queue = (...a: string[][]): Svc => async () => ({ status: 200, json: { ok: true, lines: a.length > 1 ? a.shift()! : a[0] } });

test('1096 phrase_016 through the real composer: three prompts are 1 + 1 + 1 lines; the card shows the short line and "Shortened from N lines."; the lines carry no `(you said: ...)`; Pop and Undo take a short line off as one', async () => {
  const r = rig({ service: queue(SWAP_3_9, REVERSE_12), drawn: 12 }); await r.ready();
  const shortenedNote = () => [...r.el.querySelectorAll('.forge-chat-suggestion-shortened')].pop()?.textContent ?? '';
  await r.say(head(12));
  await r.say('exchange bars 3 and 9');          // ("swap bars 3 and 9" is the grammar's own sentence since 1095: it never reaches a model)
  assert.equal(r.suggestion(), 'Swap bars 3 and 9.'); assert.equal(shortenedNote(), 'Shortened from 2 lines.');
  await r.enter();
  await r.say('play the whole thing backwards');
  assert.equal(r.suggestion(), 'Reverse bars 1 to 12.'); assert.equal(shortenedNote(), 'Shortened from 11 lines.');
  await r.enter();
  assert.deepEqual(r.list(), [head(12), 'Swap bars 3 and 9.', 'Reverse bars 1 to 12.']);
  const groups = readGroups(r.store.get('phrases/phrase_001.md')!).groups;
  assert.deepEqual(groups.map((g) => [g.p, g.n, g.who]), [[head(12).replace(/\[\[|\]\]/g, ''), 1, 'typed'], ['exchange bars 3 and 9', 1, 'service'], ['play the whole thing backwards', 1, 'service']]);
  await r.say('Pop to 2.'); await r.enter();
  assert.deepEqual(r.list(), [head(12), 'Swap bars 3 and 9.']);
  await r.press({ key: 'z', metaKey: true });
  assert.deepEqual(r.list(), [head(12), 'Swap bars 3 and 9.', 'Reverse bars 1 to 12.'], 'Undo gives the popped prompt back');
});

test('1096 a person\'s own typed moves stay as typed, even when they reverse a range', async () => {
  const r = rig({ service: queue(['Delete bar 1.']), drawn: 4 }); await r.ready();
  await r.say(head(4));
  for (const l of ['Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.']) await r.say(l);
  assert.deepEqual(r.list(), [head(4), 'Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.']);
  assert.equal(r.requests.length, 0, 'the grammar read every one: no model was asked');
});

test('1096 the dialog keeps the count for the card', () => {
  const e = fromOutcome({ type: 'suggestion', description: 'Reverse bars 1 to 12.', recipe: '', via: 'service', shortened: 11 });
  assert.equal(e.suggestion?.shortened, 11);
  assert.equal(fromOutcome({ type: 'suggestion', description: 'Move bar 3 one bar left.', recipe: '', via: 'service' }).suggestion?.shortened, undefined);
});
