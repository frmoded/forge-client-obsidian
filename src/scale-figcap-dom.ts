// 2026-12-03-1097: the CAPTION of a `forge-scale` block, the same in every mode (scale, chord, free, triad): ONE caption at the bottom of the widget, inside its frame, drawn as the circle gadgets draw theirs (style guide principles 20
// and 22: a title, then one line; the gadgets' `.fig-cap .t` 15 px / 19 px 600 and `.fig-cap .l` 12 px / 17 px muted - styles.css `.forge-scale-figcap-*`, in the theme's own colours, so dark mode follows the theme).
//   the title   the note's `title:`, or with none the widget's own live words ("C Major (Ionian): C D E F G A B C", "C E G", "Key: C major: ...")
//   the line    the note's `caption:`; with a title and no caption, the live words
// The live words are always one element (`.forge-scale-caption`, aria-live): the mode keeps it up to date; when the note sets both a title and a caption it is not shown (`hidden`). No `title` attribute anywhere (zero tooltips).
import type { ScaleExplorerOptions } from './scale-explorer-core.ts';

export interface ScaleFigcap {
  /** The caption: append it LAST to the widget. */
  box: HTMLElement;
  /** The live words: the mode sets its textContent. */
  live: HTMLElement;
  /** 2026-12-09-1129z: the note's `caption:` drawn UNDER the widget, outside the grey frame; null when the note has none. The mode appends it to the block's own element, right after the frame (`placeCaptionOut`). */
  out: HTMLElement | null;
}

/** 2026-12-09-1129z: put the caption under the frame, in the block's own element, and tell the frame (it hands its bottom margin to the caption). Returns what to remove on destroy. */
export function placeCaptionOut(el: HTMLElement, frame: HTMLElement, out: HTMLElement | null): () => void {
  if (!out) return () => {};
  frame.classList.add('has-caption-out');
  frame.after(out);
  return () => { out.remove(); };
}

export function scaleFigcap(doc: Document, options: Pick<ScaleExplorerOptions, 'title' | 'caption'>): ScaleFigcap {
  const div = (cls: string, text?: string): HTMLElement => { const e = doc.createElement('div'); e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const box = div('forge-scale-figcap');
  const live = div('forge-scale-caption');
  live.setAttribute('aria-live', 'polite');
  const out = options.caption === null ? null : div('forge-scale-caption-out', options.caption);   // 1129z: the caption leaves the frame (it was the figcap's `.forge-scale-figcap-line`)
  if (options.title === null) {
    live.classList.add('forge-scale-figcap-title');
    box.append(live);
  } else {
    box.append(div('forge-scale-figcap-title', options.title));
    if (out) { live.hidden = true; box.append(live); }
    else { live.classList.add('forge-scale-figcap-line'); box.append(live); }
  }
  return { box, live, out };
}
