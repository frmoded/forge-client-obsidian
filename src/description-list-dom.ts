// 2026-11-30-1067zzzz - the Description block of the composer panel: the score above (or beside), and here the lines the person is building, read only, between the dialog and the Prompts block. One row per line of
// the file: its number, its words, the prompt that wrote it, and `new` on the lines the latest change added (compared with what this panel showed before; a tab that has just opened marks nothing). Absent while the
// Description is empty, so a new note looks as it always did. Editing stays in the note's text (`Open as Forge note`). Plain DOM, no obsidian import.
import { labelBy } from './sr-label-core.ts';
import { addedLines } from './group-core.ts';
import { PROMPTS_CLASS } from './group-prompts-dom.ts';
import type { DescriptionRow } from './description-list-core.ts';

/** 2026-11-19-0997: this core is the LIST MODEL's (reached only through src/list-model-selected.ts); list-model.full.ts lists this string in `cores`, scripts/build-main.test.mjs greps the lean bundle for it. */
export const LIST_MODEL_SENTINEL_DESCRIPTION_LIST_DOM = 'forge-list-model-core:description-list-dom';

export const DESCRIPTION_LIST_CLASS = 'forge-description-list';
/** On the tab's host while the block is there: the stacked layout then keeps a part of the height for the Score (styles.css); without a Description the layout is as before. */
export const HAS_DESCRIPTION_CLASS = 'forge-has-description';

const shownBefore = new WeakMap<HTMLElement, string[]>();          // panel -> the words it showed at its last draw

/** Draw the block (or take it away) in `panel`: before the Prompts block when there is one, else before `card`. */
export function drawDescription(panel: HTMLElement, card: HTMLElement, rows: readonly DescriptionRow[]): void {
  const doc = panel.ownerDocument;
  let el = Array.from(panel.children).find((c) => c.classList.contains(DESCRIPTION_LIST_CLASS)) as HTMLElement | undefined;
  const prev = shownBefore.get(panel), words = rows.map((r) => r.words);
  shownBefore.set(panel, words);
  panel.parentElement?.classList.toggle(HAS_DESCRIPTION_CLASS, rows.length > 0);
  if (rows.length === 0) { el?.remove(); return; }
  const key = JSON.stringify(rows.map((r) => [r.n, r.words, r.prompt]));
  if (el?.getAttribute('data-rows') === key) return;          // drawn already: the rows, their `new` marks, the scroll position and a selection stay
  if (el === undefined) {
    el = doc.createElement('div'); el.className = DESCRIPTION_LIST_CLASS; el.setAttribute('role', 'group'); el.tabIndex = 0;          // focusable: its scroll box is reachable from the keyboard
    panel.insertBefore(el, Array.from(panel.children).find((c) => c.classList.contains(PROMPTS_CLASS)) ?? card);
  }
  el.textContent = ''; el.setAttribute('data-rows', key);
  const span = (name: string, text: string): HTMLElement => { const s = doc.createElement('span'); s.className = `${DESCRIPTION_LIST_CLASS}-${name}`; s.textContent = text; return s; };
  const title = doc.createElement('div'); title.className = `${DESCRIPTION_LIST_CLASS}-title`; title.textContent = 'Description'; el.appendChild(title);
  labelBy(el, title);
  const added = new Set(prev === undefined ? [] : addedLines(prev, words));
  let newest: HTMLElement | undefined;
  rows.forEach((r, i) => {
    const row = doc.createElement('div'); row.className = `${DESCRIPTION_LIST_CLASS}-row${added.has(i) ? ' is-new' : ''}`;
    row.append(span('n', r.n), span('words', r.words), span('prompt', r.prompt === 0 ? '' : `prompt ${r.prompt}`), span('new', added.has(i) ? 'new' : ''));
    el!.appendChild(row);
    if (added.has(i)) newest = row;
  });
  // the newest line is brought into the block's own view (the block scrolls, the page and the Score do not move)
  const target = newest ?? (el.lastElementChild as HTMLElement);
  el.scrollTop = Math.max(0, target.offsetTop + target.offsetHeight - el.offsetTop - el.clientHeight);
}
