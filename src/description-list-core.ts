// 2026-11-30-1067zzzz (driver 2026-11-30: see the score and the note's description together while composing) - the PURE half of the Description block of the composer panel: the rows are the lines of the note's
// Description section EXACTLY as the file holds them (never a re-derived or re-numbered one), each with the number of the prompt that wrote it where the prompt stack vouches for it. No obsidian, no DOM.
import { lineGroups, type Group } from './group-core.ts';

/** 2026-11-19-0997: this core is the LIST MODEL's (reached only through src/list-model-selected.ts); list-model.full.ts lists this string in `cores`, scripts/build-main.test.mjs greps the lean bundle for it. */
export const LIST_MODEL_SENTINEL_DESCRIPTION_LIST_CORE = 'forge-list-model-core:description-list-core';

/** One line of the Description: `n` its own number as written (`''` for a line without one), `words` the rest, `prompt` the 1-based prompt that wrote it (0 = none). */
export interface DescriptionRow { n: string; words: string; prompt: number }

const ITEM = /^(\d+[.)])\s+(.*)$/;

/** `section` is the Description section's text; `list` the note's list as the controller reads it, `groups` its stored stack. A line gets a prompt only when it IS the list's line at that place. */
export function descriptionRows(section: string, list: readonly string[], groups: readonly Group[]): DescriptionRow[] {
  const owners = groups.length === 0 ? [] : lineGroups(groups, list);
  let item = -1;
  return section.split('\n').map((l) => l.trim()).filter((l) => l !== '').map((line) => {
    const m = ITEM.exec(line);
    if (m === null) return { n: '', words: line, prompt: 0 };
    item++;
    return { n: m[1], words: m[2], prompt: list[item] === m[2] ? owners[item] ?? 0 : 0 };
  });
}
