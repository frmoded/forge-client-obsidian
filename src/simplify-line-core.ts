// 2026-12-04-1108 (plan section 3 "The guarded simplify"; design doc section 0, functions 6 and 7) - SIMPLIFY as a line the person adds, and the SIDE-EFFECT GUARD of a structural line. Pure: no model, no vault, no DOM.
//
//   planSimplify(list, family)          the WHOLE Recipe with every run of moves the 1096 simplifier can shorten written short (`Reverse bars a to b.` / `Swap bars a and b.`), or why there is nothing to do
//   renderDifference(before, after)     the engine check: null when the two renders are byte for byte the same (MusicXML and bars_data), else the difference in words (which bar, or "the score would be drawn differently"); scoreDifferenceDetail: the MusicXML excerpt, for the console
//   structuralGuard(before, after)      a new STRUCTURAL line (a Move, Reverse or Swap) must leave every earlier line, so every earlier group, byte-identical and keep the same bars: null, or the refusal with the difference
//
// The simplify line is ONE push: its group writes the short lines and keeps the long ones as the lines it replaced (group-core `rep`), so Undo puts them back exactly and the person's earlier groups are never rewritten.
import { applyStructureOps } from './bar-structure-core.ts';
import { shortenSubRuns } from './move-chain-simplify-core.ts';
import { parse } from './phrase-grammar-core.ts';
import type { StructureOp } from './phrase-core.ts';

/** 2026-11-19-0997: a LIST MODEL core (reached only through src/list-model-selected.ts); list-model.full.ts lists this string in `cores`, scripts/build-main.test.mjs greps the lean bundle for it. */
export const LIST_MODEL_SENTINEL_SIMPLIFY_LINE_CORE = 'forge-list-model-core:simplify-line-core';

export const SIMPLIFY_WORDS = 'Simplify.';
export const SIMPLIFY_PHRASE_ONLY = 'Simplify is for a phrase: only a phrase\'s moves can be written shorter.';
export const NOTHING_TO_SIMPLIFY = 'There is nothing to simplify: no run of moves in this phrase can be written as one Reverse or Swap line.';
export const SIMPLIFY_NEEDS_ENGINE = 'Simplify was not applied: it needs the music edition\'s engine to check that the music stays the same, and this build has none. Nothing was changed.';

export type SimplifyPlan = { kind: 'ok'; list: string[]; short: string[]; long: string[] } | { kind: 'none'; message: string } | { kind: 'refused'; message: string };

const VAULT = { bars: ['b'], phrases: [] as string[] };
const HEAD = 'Extend [[b]] to 4 bars, repeating with fills.';
/** The ops of ONE line read alone (null: not a line of steps). */
function opsOf(line: string): StructureOp[] | null {
  const r = parse(`${HEAD}\n${line}`, VAULT);
  if (!r.ok) return null;
  const ops = (r.params as { ops?: StructureOp[] }).ops;
  return ops !== undefined && ops.length > 0 ? ops : null;
}
/** A line that only moves bars (a Move, and the Reverse and Swap shorthands, 1095). */
export const isStructuralLine = (line: string): boolean => { const ops = opsOf(line); return ops !== null && ops.every((o) => o.op === 'move'); };

/** The bars the head of a phrase's list makes (`Extend ... to N bars`); null when it says none. */
function headBars(head: string | undefined): number | null {
  if (head === undefined) return null;
  const r = parse(head.replace(/\s*\(you said:.*\)\s*$/, ''), { bars: [...head.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1]), phrases: [] });
  const bars = r.ok ? (r.params as { bars?: unknown }).bars : undefined;
  return typeof bars === 'number' && Number.isInteger(bars) && bars > 0 ? bars : null;
}

/** The whole list simplified: the head stays, every run of moves after it the simplifier can shorten is written short (its own guard ran each one on the same bars). */
export function planSimplify(list: readonly string[], family: string): SimplifyPlan {
  if (family !== 'phrase') return { kind: 'refused', message: SIMPLIFY_PHRASE_ONLY };
  if (list.length < 2) return { kind: 'none', message: NOTHING_TO_SIMPLIFY };
  const rest = list.slice(1), sh = shortenSubRuns(rest, { barCount: headBars(list[0]), words: '' });          // 2026-12-05-1116: the longest reversal / swap sub-runs of a run of moves, not only a whole run
  if (JSON.stringify(sh.lines) === JSON.stringify(rest)) return { kind: 'none', message: NOTHING_TO_SIMPLIFY };
  const next = [list[0], ...sh.lines];
  return { kind: 'ok', list: next, short: sh.added, long: sh.replaced };
}

/** What the engine drew for one text of the note: the MusicXML and the bars it was drawn from (JSON). */
export interface Rendered { xml: string; bars: string }
const around = (s: string, i: number): string => JSON.stringify(s.slice(Math.max(0, i - 30), i + 30));
/** music21 gives every Part and Instrument a RANDOM id on every render (`"P"` or `"I"` and 32 hex digits): the same note drawn twice differs only there (measured, 1108). Each id is renamed by the order it first appears in
 *  (P1, P2, I1, ...), so the structure stays compared (two parts exchanged still differ) and every other byte is compared as it is. */
export function steadyIds(xml: string): string {
  const seen = new Map<string, string>(), n = { P: 0, I: 0 };
  return xml.replace(/"([PI])[0-9a-f]{32}"/g, (all, k: 'P' | 'I') => { let v = seen.get(all); if (v === undefined) { v = `"${k}${++n[k]}"`; seen.set(all, v); } return v; });
}
/** The bars' difference in words (which bar, or how many bars), or null when the bars are the same or are not told apart by a list of bars. */
function barsSentence(before: Rendered, after: Rendered): string | null {
  if (before.bars === after.bars) return null;
  let a: unknown[] = [], b: unknown[] = [];
  try { a = JSON.parse(before.bars) as unknown[]; b = JSON.parse(after.bars) as unknown[]; } catch { /* (the score is compared as text instead) */ }
  if (!Array.isArray(a) || !Array.isArray(b) || (a.length === 0 && b.length === 0)) return null;
  if (a.length !== b.length) return `The music would change: ${a.length} bars before, ${b.length} after.`;
  const k = a.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(b[i]));
  return k >= 0 ? `The music would change: bar ${k + 1} is not the same bar after simplifying.` : null;
}
/** The engine check: null = the same music, byte for byte (music21's random ids aside, `steadyIds`); else ONE sentence a person can read. A difference in the BARS says which bar (or how many bars); a difference only in the MusicXML says that the score would be
 *  drawn differently (2026-12-05-1112: the 60 characters of MusicXML are no sentence for a card; `scoreDifferenceDetail` has them for the console). */
export function renderDifference(before: Rendered, after: Rendered): string | null {
  if (before.bars === after.bars && steadyIds(before.xml) === steadyIds(after.xml)) return null;
  return barsSentence(before, after) ?? 'The music would change: the score would be drawn differently.';
}
/** 2026-12-05-1112: the technical sentence of an XML-only difference (the first differing character and 60 characters of MusicXML around it), for the console only; null when the two are the same or when the bars differ (the card then says which bar). */
export function scoreDifferenceDetail(before: Rendered, after: Rendered): string | null {
  if (renderDifference(before, after) === null || barsSentence(before, after) !== null) return null;
  const x = steadyIds(before.xml), y = steadyIds(after.xml);
  let i = 0; while (i < x.length && x[i] === y[i]) i++;
  return `the score differs at character ${i + 1} (before ${around(x, i)}, after ${around(y, i)})`;
}

/** The bars after `lines`, from `items` (a line with no steps, a tempo or a waiting line, moves nothing); null when the structure engine refuses one. */
function orderAfter(items: number[], lines: readonly string[]): number[] | null {
  for (const l of lines) {
    const ops = opsOf(l); if (ops === null) continue;
    const r = applyStructureOps(items, ops as never);
    if ('message' in r) return null;
    items = [...r.items] as number[];
  }
  return items;
}

/** The side-effect guard of a push with a new structural line among its lines: every earlier line stays byte-identical (so every earlier group does), and the bars are the same set. null = it holds (or the push is not structural). */
export function structuralGuard(before: readonly string[], after: readonly string[]): string | null {
  const keeps = after.length >= before.length && before.every((l, i) => after[i] === l);
  const added = keeps ? after.slice(before.length) : after.filter((l) => !before.includes(l));
  const moves = added.filter(isStructuralLine);
  if (moves.length === 0) return null;          // (no structural line: not this guard's)
  if (!keeps) {
    const k = before.findIndex((l, i) => after[i] !== l);
    return `Refused: this line would also change line ${k + 1}, which an earlier prompt wrote (${JSON.stringify(before[k])} would become ${JSON.stringify(after[k] ?? '(nothing)')}). Nothing was changed.`;
  }
  const n = headBars(before[0]); if (n === null) return null;
  const was = orderAfter(Array.from({ length: n }, (_, i) => i + 1), before.slice(1)); if (was === null) return null;
  const now = orderAfter([...was], moves); if (now === null) return null;          // (a line the structure engine refuses is refused by the grammar's own words)
  const sorted = (x: readonly number[]): string => JSON.stringify([...x].sort((a, b) => a - b));
  if (sorted(now) !== sorted(was)) return `Refused: this line would change which bars the phrase has (before: ${was.join(' ')}; after: ${now.join(' ')}). Nothing was changed.`;
  return null;
}
