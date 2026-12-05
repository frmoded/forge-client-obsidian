// 2026-12-04-1099 - the bars selected on a composition's Score, the VIEW's own: a drag across bars is a range, a Shift-click extends from where the drag began (the phrase tab's model, bar-selection-core.ts), and the selected bars of `role`
// are tinted on the engraving (selection-tint-dom.ts). Until 1099 this went through the notebook below the Score, which was on the page only behind a code-only switch; the notebook is gone, the tint a person sees is kept.
// Plain DOM, no obsidian import.
import { extendSelection, limitTo, NO_SELECTION, selectRange, type BarSelection } from './bar-selection-core.ts';
import { paintSelectionTint } from './selection-tint-dom.ts';
import type { ProvenanceMap } from './provenance-core.ts';

export interface ScoreBarSelection {
  /** The Score's selection gestures (the inspector's `selectBars` port). */
  readonly gestures: { onRange(first: number, last: number): void; onRangeEnd(): void; onShiftClick(n: number): void };
  /** The engraving is on the page (shown, or drawn again): remember it and paint the selection on it. */
  decorate(host: HTMLElement, map: ProvenanceMap): void;
  /** The Score has `count` bars: a bar beyond it is not selected (and a gesture past it selects nothing new). */
  setCount(count: number): void;
  bars(): readonly number[];
  /** The note is unloaded: nothing selected, no engraving. */
  clear(): void;
}

export function scoreBarSelection(role: string): ScoreBarSelection {
  let selection: BarSelection = NO_SELECTION;
  let count = Number.POSITIVE_INFINITY;
  let host: HTMLElement | null = null;
  let map: ProvenanceMap | null = null;
  const ids = (m: ProvenanceMap): string[] => {
    const on = new Set(selection.bars);
    return Object.keys(m).filter((id) => m[id].role === role && typeof m[id].params.bar === 'number' && on.has(m[id].params.bar as number));
  };
  const paint = (): void => { if (host && host.isConnected !== false) paintSelectionTint(host, map ? ids(map) : []); };
  const set = (next: BarSelection): void => { selection = limitTo(next, count); paint(); };
  return {
    gestures: {
      onRange: (a, b) => { set(selectRange(a, b)); },
      onRangeEnd: () => {},
      onShiftClick: (n) => { if (n >= 1 && n <= count) set(extendSelection(selection, n)); },
    },
    decorate(h, m) { host = h; map = m; paint(); },
    setCount(n) { count = n; set(selection); },
    bars: () => selection.bars,
    clear() { selection = NO_SELECTION; paint(); host = null; map = null; count = Number.POSITIVE_INFINITY; },
  };
}
