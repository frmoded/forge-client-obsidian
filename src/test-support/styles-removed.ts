// The rule blocks of styles.css that a later drain REMOVED ON PURPOSE. The "styles.css only adds lines over <commit>" pins (wheel-centred-1030z.test.ts, fifths-flat-arrows-1043.test.ts) take these out of the old stylesheet
// before their walk, so a deliberate removal is named here, block by block, and any other removed or changed line still fails them.
export const STYLES_REMOVED_ON_PURPOSE: readonly { drain: string; block: string }[] = [
  // 2026-12-03-1097: the forge-scale caption and the triad legend are drawn by `.forge-scale-figcap-title` / `-line` (the circle gadgets' caption style); their old small-text rules went.
  { drain: '1097', block: '.forge-scale-caption {\n  margin: 2px 0 6px;\n  color: var(--text-muted);\n  font-size: var(--font-ui-small);\n}\n' },
  { drain: '1097', block: '.forge-triad-legend {\n  margin: 0 0 4px;\n  color: var(--text-muted);\n  font-size: var(--font-ui-small);\n}\n' },
];

/** An old stylesheet with the blocks removed on purpose taken out (each must be found in it exactly once when it is there at all). */
export function withoutRemovedOnPurpose(base: string): string {
  let out = base;
  for (const { block } of STYLES_REMOVED_ON_PURPOSE) { const n = out.split(block).length - 1; if (n > 1) throw new Error(`a removed block is in the old stylesheet ${n} times`); out = out.replace(block, ''); }
  return out;
}
