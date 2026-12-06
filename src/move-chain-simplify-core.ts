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

/** A trailing `(you said: ...)` marker is the person's words kept beside the line (sentence-list-core `splitSaid`); it is no part of the step. 2026-12-05-1116: a marked Move is a Move (CCQA's chain began with one: it ended the run). */
const SAID_TAIL = /\s*\(you said:[\s\S]*\)\s*$/;
/** The ops of ONE line (null: not a line of steps the grammar reads alone). */
function opsOf(line: string): StructureOp[] | null {
  const r = parse(`${HEAD}\n${line.replace(SAID_TAIL, '')}`, VAULT);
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

/**
 * 2026-12-06-1118: the add-time simplifier is the SAME search as `Simplify.` (shortenSubRuns below): a run of Move lines is cut into the longest contiguous sub-runs that are each ONE reversal or ONE exchange, anywhere in the run,
 * and the lines around them stay as they are (1096 judged only a WHOLE run; 1116 changed `Simplify.`; this is the same word for the model's answer). A whole run that is one reversal or one exchange comes out exactly as before.
 * What this keeps of 1096: only the answer's lines are given here, the guard (the short line is read by the grammar and run by the engine on the same bars, same order, or the long form stays and the reason is said), the person's
 * words choosing Swap or Reverse when both fit, and a single move staying a Move. What it does not carry: `added` and `replaced` (the Simplify card's wording), which only `Simplify.` uses.
 */
export function shortenChains(lines: readonly string[], opts: { barCount: number | null; words: string }): Shortened {
  const r = shortenSubRuns(lines, opts);
  return { lines: r.lines, kept: r.kept };
}

// ---- 2026-12-05-1116: the sub-run simplifier (what `Simplify.` uses; the add-time `shortenChains` above still judges whole runs) ----
// In a run of consecutive Move lines the LONGEST contiguous sub-runs that are each ONE reversal or ONE exchange are found, anywhere in the run (several in one run too), and replaced; every other line stays as it is. A sub-run is judged on its
// own, on the bars as they stand where it starts (a Move names bar POSITIONS, so a sub-run does the same thing wherever it sits), with the same guard as a whole run: the short line is read by the grammar and run by the engine on the same bars
// and must give the same order. Among the ways to cut a run, the one that takes away the most lines wins (the longer sub-run first when two tie).
export interface SubRunShortened extends Shortened { added: string[]; replaced: string[] }
const MAX_SUB_RUN = 64;

export function shortenSubRuns(lines: readonly string[], opts: { barCount: number | null; words: string }): SubRunShortened {
  const read = lines.map(opsOf);
  const chain = (i: number): boolean => { const o = read[i]; return o !== null && o.length === 1 && isMove(o[0]); };
  const out: string[] = [], kept: string[] = [], added: string[] = [], replaced: string[] = [];
  const count: number | null = opts.barCount !== null && opts.barCount > 0 ? opts.barCount : null;
  let counted = count;
  for (let i = 0; i < lines.length;) {
    let j = i;
    while (j < lines.length && chain(j)) j++;
    if (j - i < 2) {
      const o = read[i];
      if (counted !== null) { const r = o !== null && runsOnly(o) ? order(counted, o) : null; counted = r !== null && r.ok ? r.items.length : null; }
      out.push(lines[i]); i++; continue;
    }
    const ops = lines.slice(i, j).flatMap((_, k) => { const o = read[i + k]; return o === null || o === undefined ? [] : [o[0]]; });          // (every line of the run is a single Move: the chain test above)
    const m = j - i;
    /** The ONE line the moves a..b (of this run) are, or why not (`neither`: the engine ran them and the result is no single reversal or exchange). */
    const judge = (a: number, b: number): { line: string } | { why: string; neither?: true } => {
      const part = ops.slice(a, b);
      const end = part.some((o) => isMove(o) && o.after === 'end');
      const named = Math.max(...part.flatMap((o) => (isMove(o) ? [...o.runs.map((r) => r[1]), ...(typeof o.after === 'number' ? [o.after] : [])] : [])));
      const n = counted ?? (end ? null : named + 1);
      if (n === null) return { why: 'how many bars there are is not known and a move goes to the end' };
      const long = order(n, part); if ('message' in long) return { why: long.message };
      const short = oneLine(long.items, opts.words); if (short === null) return { why: 'their result is neither one range reversed nor two bars exchanged', neither: true };
      const sops = opsOf(short), again = sops === null ? null : order(n, sops);
      return again === null || !again.ok || again.items.join(' ') !== long.items.join(' ') ? { why: `"${short}" does not give the same bars` } : { line: short };
    };
    const sub = (a: number, b: number): string | null => { const r = judge(a, b); return 'line' in r ? r.line : null; };
    // best[k] = the most lines taken away from moves k..m; take[k] = the sub-run cut at k (its end and its line) or null
    const best: number[] = new Array<number>(m + 1).fill(0), take: Array<{ end: number; line: string } | null> = new Array<{ end: number; line: string } | null>(m + 1).fill(null);
    for (let k = m - 1; k >= 0; k--) {
      best[k] = best[k + 1]; take[k] = null;
      for (let b = Math.min(m, k + MAX_SUB_RUN); b >= k + 2; b--) {
        const line = sub(k, b); if (line === null) continue;
        const saved = (b - k - 1) + best[b];
        if (saved > best[k]) { best[k] = saved; take[k] = { end: b, line }; }
      }
    }
    if (best[0] === 0) {
      // the reason of the WHOLE run (as 1096 said it); for a longer run whose whole is no reversal, that no PART of it is one either
      const w = judge(0, m), why = 'why' in w ? (w.neither === true && m > 2 ? 'no part of them is one range reversed or two bars exchanged' : w.why) : 'no part of them is one range reversed or two bars exchanged';
      kept.push(`${m} moves kept as they are: ${why}`); out.push(...lines.slice(i, j)); i = j; continue;
    }
    for (let k = 0; k < m;) {
      const t = take[k];
      if (t === null) { out.push(lines[i + k]); k++; continue; }
      out.push(t.line); added.push(t.line); replaced.push(...lines.slice(i + k, i + t.end)); k = t.end;
    }
    i = j;
  }
  return { lines: out, kept, added, replaced };
}
