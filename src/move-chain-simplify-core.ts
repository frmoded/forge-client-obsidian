// 2026-12-03-1096 (stage 2 of the 1086 plan) - the deterministic SIMPLIFIER of a model's answer: a run of two or more Move lines whose result is ONE range reversed or TWO bars exchanged is written as ONE `Reverse bars a to b.` /
// `Swap bars a and b.` line (1095: the grammar reads those as shorthand for moves). Pure: no model, no card, no vault.
//
//   shortenChains(lines, { barCount, words })   the lines with every such run shortened, and why a run of moves was kept long
//
// HOW A RUN IS JUDGED. The run's moves are run by the structure engine (`applyStructureOps`) on the bars as they are when the run starts: the drawn count, taken through the lines before the run when those are Keep, Delete, Copy or Move
// lines (any other line before it, and the count is not known). With no count, a run that never says "the end" is run on the bars up to one past the last one it names (the bars after that do not move). The order it gives is compared
// with every reversal and every exchange; when both fit (three bars, the ends exchanged, IS the three reversed), the person's words choose: "swap", "exchange", "switch", "trade", "places" say Swap, anything else says Reverse.
// THE GUARD. The short line is read by the grammar and run by the same engine on the same bars: only when it gives the same order is it written; otherwise the long run is kept and the reason is said.
// WHAT IS NEVER LOOKED AT. Only the answer's lines are given here (askLinesNote, service-lines-core.ts): the note's own lines and a line the person typed never reach this function.
import { applyStructureOps } from './bar-structure-core.ts';
import type { StructureOp } from './phrase-core.ts';
import { parse } from './phrase-grammar-core.ts';

/** 2026-11-19-0997: a LIST MODEL core (reached only through service-lines-core.ts); list-model.full.ts lists this string in `cores`, scripts/build-main.test.mjs greps the lean bundle for it. */
export const LIST_MODEL_SENTINEL_MOVE_CHAIN_SIMPLIFY_CORE = 'forge-list-model-core:move-chain-simplify-core';

const VAULT = { bars: ['b'], phrases: [] as string[] };
const HEAD = 'Extend [[b]] to 4 bars, repeating with fills.';
const SWAP_WORDS = /\b(?:swap|swapp|swop|exchang|switch|trade|places|spots|homes)/i;

/** The ops of ONE line (null: not a line of steps the grammar reads alone). */
function opsOf(line: string): StructureOp[] | null {
  const r = parse(`${HEAD}\n${line}`, VAULT);
  if (!r.ok) return null;
  const ops = (r.params as { ops?: StructureOp[] }).ops;
  return ops !== undefined && ops.length > 0 ? ops : null;
}
const isMove = (o: StructureOp): o is Extract<StructureOp, { op: 'move' }> => o.op === 'move';
const runsOnly = (ops: readonly StructureOp[]): boolean => ops.every((o) => o.op === 'keep' || o.op === 'delete' || o.op === 'copy' || o.op === 'move');
const order = (n: number, ops: readonly StructureOp[]): { ok: true; items: number[] } | { ok: false; message: string } => {
  const r = applyStructureOps(Array.from({ length: n }, (_, i) => i + 1), ops as never);
  return 'message' in r ? { ok: false, message: r.message } : { ok: true, items: [...r.items] as number[] };
};

/** The one line a permutation of 1..n is, or null: one range reversed, two bars exchanged; the words choose when both fit. */
function oneLine(p: readonly number[], words: string): string | null {
  const diff = p.map((x, i) => (x !== i + 1 ? i + 1 : 0)).filter((i) => i > 0);
  if (diff.length < 2) return null;
  const a = diff[0], b = diff[diff.length - 1];
  const swap = diff.length === 2 && p[a - 1] === b && p[b - 1] === a;
  const reverse = p.slice(a - 1, b).every((x, k) => x === b - k);
  if (swap && (!reverse || SWAP_WORDS.test(words))) return `Swap bars ${a} and ${b}.`;
  return reverse ? `Reverse bars ${a} to ${b}.` : null;
}

export interface Shortened { lines: string[]; kept: string[] }

export function shortenChains(lines: readonly string[], opts: { barCount: number | null; words: string }): Shortened {
  const read = lines.map(opsOf);
  const chain = (i: number): boolean => { const o = read[i]; return o !== null && o.length === 1 && isMove(o[0]); };
  const out: string[] = [], kept: string[] = [];
  let count: number | null = opts.barCount !== null && opts.barCount > 0 ? opts.barCount : null;
  for (let i = 0; i < lines.length;) {
    let j = i;
    while (j < lines.length && chain(j)) j++;
    if (j - i < 2) {                                                                                       // not a chain: the line as it is; the count follows it when it can
      const o = read[i];
      if (count !== null) { const r = o !== null && runsOnly(o) ? order(count, o) : null; count = r !== null && r.ok ? r.items.length : null; }
      out.push(lines[i]); i++; continue;
    }
    const run = lines.slice(i, j), ops = run.map((_, k) => (read[i + k] as StructureOp[])[0]);
    const end = ops.some((o) => isMove(o) && o.after === 'end');
    const named = Math.max(...ops.flatMap((o) => (isMove(o) ? [...o.runs.map((r) => r[1]), ...(typeof o.after === 'number' ? [o.after] : [])] : [])));
    const n = count ?? (end ? null : named + 1);
    const keep = (why: string) => { kept.push(`${run.length} moves kept as they are: ${why}`); out.push(...run); };
    i = j;
    if (n === null) { keep('how many bars there are is not known and a move goes to the end'); continue; }
    const long = order(n, ops);
    if ('message' in long) { keep(long.message); continue; }
    const short = oneLine(long.items, opts.words);
    if (short === null) { keep('their result is neither one range reversed nor two bars exchanged'); continue; }
    const sops = opsOf(short), again = sops === null ? null : order(n, sops);
    if (again === null || !again.ok || again.items.join(' ') !== long.items.join(' ')) { keep(`"${short}" does not give the same bars`); continue; }
    out.push(short);
  }
  return { lines: out, kept };
}
