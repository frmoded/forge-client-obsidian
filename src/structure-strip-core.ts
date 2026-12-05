// score_first M13 / design 4.12 phase C (drain 2026-10-26-1270, DEMO profile) — the structure strip (under the Score since 2026-11-03-1155-93). Pure: chips naming the notes behind what is drawn (lineage order), the bars each note contributed to, the
// chips of a bar's tab (the phrases that use it). The "which note made bar n" rule is the SAME rule a pin sends the notes pane by (linked-panes-core.ts pinnedNoteFor): structure-strip-core.test.ts cross-checks them for every
// kind, so the two cannot drift apart. Runtime imports from phrase-core.ts are types only.
import { isPhrasePath, type PhraseParams } from './phrase-core.ts';
import { phraseBarId, PHRASE_BAR_SCOPE } from './phrase-lineage-core.ts';

export interface Chip {
  /** What the chip says (without the brackets of `stripText`). */
  text: string;
  /** The note it opens (a lineage id: `bars/bar_007`, `phrases/phrase_004`). */
  noteId: string;
  /** `source` (2026-10-27-1030): the PHRASE a transform changes (a bar chip names a bar note; this names a phrase note). */
  kind: 'bar' | 'phrase' | 'fork' | 'source' | 'kit' | 'custom';
  /** 2026-10-30-1000: an arrangement's strip with more than one kit is drawn as one ROW per kit (its phrase, then the kit); the chips of one row share this number. Absent = a flat strip (every other strip, and an arrangement of one kit). */
  row?: number;
}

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

/** The chips of a phrase tab, left to right in lineage order. */

export type StripToken = Chip | '->' | 'used by:';

/**
 * The strip as tokens, left to right: the sources, an arrow, the phrase chip, an arrow and the bar it ends on (a morph's b), then the fork chips; a bar tab's chips (all phrases) follow `used by:`. The DOM draws these tokens
 * and `stripText` prints them, so what is on screen is what the tests pin.
 */
export function stripTokens(chips: readonly Chip[]): StripToken[] {
  if (chips.length === 0) return [];
  if (chips.some((c) => c.kind === 'kit' || c.kind === 'custom')) return [...chips];                    // an arrangement's strip, and a custom note's (2026-11-02-1155): a flat row
  if (chips.every((c) => c.kind === 'phrase')) return ['used by:', ...chips];
  const at = chips.findIndex((c) => c.kind === 'phrase');
  const rest = chips.slice(at + 1);
  const ends = rest.filter((c) => c.kind === 'bar'), forkChips = rest.filter((c) => c.kind === 'fork');
  return [...chips.slice(0, at), '->', chips[at], ...(ends.length ? ['->' as const, ...ends] : []), ...forkChips];
}

/** The text of a strip: `[bar_007] -> [phrase_004 morph, 17 bars] -> [bar_008] [bar_009 fork of bar 9]`; a bar tab's: `used by: [phrase_001] [phrase_003]`. */
export function stripText(chips: readonly Chip[]): string {
  return stripTokens(chips).map((t) => (typeof t === 'string' ? t : `[${t.text}]`)).join(' ');
}

/** The chips of a bar's tab: the phrases of the vault that read this bar, from the vault's resolved links (`metadataCache.resolvedLinks`: source path -> target path -> count), in name order. */
export function usedByChips(barName: string, resolved: Record<string, Record<string, number>>): Chip[] {
  const target = `bars/${barName}.md`;
  return Object.keys(resolved)
    .filter((src) => isPhrasePath(src) && (resolved[src][target] ?? 0) > 0)
    .sort()
    .map((src): Chip => { const name = baseName(src).replace(/\.md$/, ''); return { text: name, noteId: `phrases/${name}`, kind: 'phrase' }; });
}

/** The evidence line when the notes pane went to `path` and the Score lit `bars`. */
export function litEvidence(path: string, bars: readonly number[]): string {
  return `[forge-strip] note pane -> ${path} lights bars ${bars.length === 0 ? 'none' : bars.join(', ')}`;
}
