// 2026-12-04-1104: the lineage rules of a Score's bars, left over from the structure strip (structure-strip-core.ts until 1104; the strip and its chips went in 1099 and 1102, the
// last of them here). Pure: how many bars a phrase's Score has, which note made bar n, the bars a note contributed to, their DOM ids, and the evidence line of the two-way highlight.
// The "which note made bar n" rule is the SAME rule a pin sends the notes pane by (linked-panes-core.ts pinnedNoteFor): bar-lineage-core.test.ts cross-checks them for every kind,
// so the two cannot drift apart. Runtime imports from phrase-core.ts are types only.
import type { PhraseParams } from './phrase-core.ts';
import { phraseBarId, PHRASE_BAR_SCOPE } from './phrase-lineage-core.ts';

const baseName = (noteId: string): string => noteId.split('/').pop() ?? noteId;

/** How many bars the Score of this phrase has: an extend's or a morph's Bars; a mix is one bar; a transform keeps the count of its source, which the params do not hold, so the caller passes what the Score on screen has
 *  (`known`); without it, the last bar any op names. */
export function barCount(p: PhraseParams, known?: number): number {
  if (p.kind !== 'transform' && p.ops !== undefined && p.ops.length > 0 && known !== undefined) return known;       // 2026-11-19-0980: a head followed by structure steps has the bars the Score on screen has (the steps change how many there are)
  if (p.kind === 'mix') return 1;
  if (p.kind === 'transform') return known ?? Math.max(0, ...p.ops.flatMap((o) => (o.op === 'morph_between' || o.op === 'mix_bars' ? [o.a, o.b] : o.op === 'extend_bar' ? [o.bar] : o.op === 'keep' || o.op === 'delete' || o.op === 'copy' || o.op === 'move' ? o.runs.map((r) => r[1]) : [o.last])));       // 2026-11-19-0980: a copy of its source (no change) has no op to count: 0 until the Score says
  return p.bars;
}

/** The bar note that made bar `bar` of this phrase (a name like `bar_007`): its fork note if forked; an extend: the source; a morph: a at or before the middle bar ((bars + 1) / 2), else b; a mix (one bar): a when the weight is at least half. */
export function barParent(p: PhraseParams, bar: number): string | null {
  if (p.kind === 'extend' || p.kind === 'morph' || p.kind === 'transform') {
    const fork = p.overrides?.[String(bar)];
    if (fork) return baseName(fork);
  }
  if (p.kind === 'transform') return baseName(p.source);
  if (p.kind === 'extend') return p.source;
  if (p.kind === 'morph') return bar <= (p.bars + 1) / 2 ? p.a : p.b;
  return p.weight >= 0.5 ? p.a : p.b;
}

/** The bars (1-based) a note contributed to: for the phrase's own name every bar; for a bar note the bars `barParent` gives it; a note that took no part: none. */
export function barsContributedBy(p: PhraseParams, noteName: string, phraseName?: string, known?: number): number[] {
  const n = barCount(p, known);
  const all = Array.from({ length: n }, (_, i) => i + 1);
  if (phraseName !== undefined && noteName === phraseName) return all;
  // 2026-10-29-0900 (g): a mix's one bar is made from BOTH parents, a by its weight and b by what is left; a bar the mix uses at all lights (weight 0 = only b, 1 = only a). barParent stays the single heavier parent (what "made from" names).
  if (p.kind === 'mix') return (noteName === p.a && p.weight > 0) || (noteName === p.b && p.weight < 1) ? all : [];
  return all.filter((bar) => barParent(p, bar) === noteName);
}

/** The element ids of those bars in the drawn Score (bar n of any phrase kind is `ph_bar_n`). */
export function litBarIds(bars: readonly number[]): string[] {
  return bars.map((n) => phraseBarId(PHRASE_BAR_SCOPE, n));
}

/** The evidence line when the notes pane went to `path` and the Score lit `bars`. */
export function litEvidence(path: string, bars: readonly number[]): string {
  return `[forge-strip] note pane -> ${path} lights bars ${bars.length === 0 ? 'none' : bars.join(', ')}`;
}
