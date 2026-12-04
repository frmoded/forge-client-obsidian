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
}

export function scaleFigcap(doc: Document, options: Pick<ScaleExplorerOptions, 'title' | 'caption'>): ScaleFigcap {
  const div = (cls: string, text?: string): HTMLElement => { const e = doc.createElement('div'); e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const box = div('forge-scale-figcap');
  const live = div('forge-scale-caption');
  live.setAttribute('aria-live', 'polite');
  const line = options.caption === null ? null : div('forge-scale-figcap-line', options.caption);
  if (options.title === null) {
    live.classList.add('forge-scale-figcap-title');
    box.append(live);
    if (line) box.append(line);
  } else {
    box.append(div('forge-scale-figcap-title', options.title));
    if (line) { box.append(line); live.hidden = true; box.append(live); }
    else { live.classList.add('forge-scale-figcap-line'); box.append(live); }
  }
  return { box, live };
}
