// The rule blocks of styles.css that a later drain REMOVED ON PURPOSE. The "styles.css only adds lines over <commit>" pins (wheel-centred-1030z.test.ts, fifths-flat-arrows-1043.test.ts) take these out of the old stylesheet
// before their walk, so a deliberate removal is named here, block by block, and any other removed or changed line still fails them.
export const STYLES_REMOVED_ON_PURPOSE: readonly { drain: string; block: string }[] = [
  // 2026-12-03-1097: the forge-scale caption and the triad legend are drawn by `.forge-scale-figcap-title` / `-line` (the circle gadgets' caption style); their old small-text rules went.
  { drain: '1097', block: '.forge-scale-caption {\n  margin: 2px 0 6px;\n  color: var(--text-muted);\n  font-size: var(--font-ui-small);\n}\n' },
  { drain: '1097', block: '.forge-triad-legend {\n  margin: 0 0 4px;\n  color: var(--text-muted);\n  font-size: var(--font-ui-small);\n}\n' },
  // 2026-12-04-1102 (the driver's standing word "remove unused ..., prune as much as possible"): the rules of the DOM 1099 deleted (the notebook, the phrase, mix and morph
  // strips, the arrangement's row of controls, the transform strip) went, each with the comment above it; then the same classes' lines in shared selector lists (the 1155-9 selectable-text rule).
  // Whole blocks first: a selector line is taken out of what is left.
  { drain: '1102', block: "/* score_first M5 — the phrase tab: a control strip (bars, style, tempo change) under the live Score (2026-11-03-1155-93). Only a score-first vault ever opens it. */\n.forge-phrase-controls {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px 18px;\n  padding: 8px 4px 10px;\n  border-bottom: 1px solid var(--background-modifier-border);\n}\n" },
  { drain: '1102', block: "/* score_first M7 Phase A — the mix strip: two bar dropdowns, Weight and Threshold sliders that show their number, Ghost notes, and the plain-words sentence on its own line. Only a score-first vault ever opens it. */\n.forge-mix-controls .forge-mix-weight,\n.forge-mix-controls .forge-mix-threshold {\n  width: 9em;\n}\n" },
  { drain: '1102', block: ".forge-mix-weight-value,\n.forge-mix-threshold-value {\n  min-width: 2.6em;\n  text-align: right;\n  font-variant-numeric: tabular-nums;\n}\n" },
  { drain: '1102', block: ".forge-mix-sentence {\n  order: 9;\n  flex: 1 0 100%;\n  color: var(--text-muted);\n  font-size: var(--font-ui-smaller);\n}\n" },
  { drain: '1102', block: "/* 2026-10-26-0900 — path mode: the stop the Weight shows (`k of d changes`), Order and Seed, and the one-line note under the greyed Threshold and Ghost notes */\n.forge-mix-weight-changes {\n  min-width: 6.5em;\n  font-variant-numeric: tabular-nums;\n  color: var(--text-muted);\n}\n" },
  { drain: '1102', block: ".forge-mix-controls .forge-mix-seed {\n  width: 5em;\n}\n" },
  { drain: '1102', block: ".forge-mix-path-note {\n  order: 8;\n  flex: 1 0 100%;\n  color: var(--text-faint);\n  font-size: var(--font-ui-smaller);\n}\n" },
  { drain: '1102', block: "/* score_first M7c Phase A — the morph strip: two bar dropdowns, Bars with its Atomic button, Order, Seed (only for the seeded order), a Position slider (only while Bars is 1) and the sentence on its own line. */\n.forge-morph-controls .forge-morph-bars,\n.forge-morph-controls .forge-morph-seed {\n  width: 5em;\n}\n" },
  { drain: '1102', block: ".forge-morph-controls .forge-morph-position {\n  width: 9em;\n}\n" },
  { drain: '1102', block: ".forge-morph-position-value {\n  min-width: 6.5em;\n  font-variant-numeric: tabular-nums;\n}\n" },
  { drain: '1102', block: ".forge-morph-sentence {\n  order: 9;\n  flex: 1 0 100%;\n  color: var(--text-muted);\n  font-size: var(--font-ui-smaller);\n}\n" },
  { drain: '1102', block: "/* 2026-10-30-1020 — the notebook's numbered bar buttons and row buttons look like buttons (a border, a hover and a pressed state), and the selected range is FILLED with the accent: the driver could not tell the bare\n   numbers from text, and could not see which bars were selected. The rules name the aria-pressed state the notebook already sets, so nothing in the DOM changed. */\n.forge-notebook-bars,\n.forge-notebook-rows {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 4px;\n  margin: 6px 0;\n}\n" },
  { drain: '1102', block: ".forge-notebook-bar,\n.forge-notebook-row {\n  min-width: 2.2em;\n  padding: 2px 8px;\n  border: 1px solid var(--background-modifier-border);\n  border-radius: 4px;\n  background: var(--background-secondary);\n  color: var(--text-normal);\n  font-size: var(--font-ui-small);\n  font-variant-numeric: tabular-nums;\n  cursor: pointer;\n  user-select: none;\n}\n" },
  { drain: '1102', block: ".forge-notebook-bar:active,\n.forge-notebook-row:active {\n  transform: translateY(1px);\n  background: var(--background-modifier-active-hover, var(--background-modifier-hover));\n}\n" },
  { drain: '1102', block: ".forge-notebook-bar[aria-pressed=\"true\"],\n.forge-notebook-row[aria-pressed=\"true\"] {\n  background: var(--interactive-accent);\n  border-color: var(--interactive-accent);\n  color: var(--text-on-accent);\n  font-weight: 600;\n}\n" },
  { drain: '1102', block: ".forge-notebook-bar:focus-visible,\n.forge-notebook-row:focus-visible {\n  outline: 2px solid var(--interactive-accent);\n  outline-offset: 1px;\n}\n" },
  { drain: '1102', block: ".forge-notebook-chips .forge-notebook-chip {\n  padding: 1px 8px;\n  border-radius: 10px;\n  background: var(--interactive-accent);\n  color: var(--text-on-accent);\n  font-size: var(--font-ui-small);\n}\n" },
  { drain: '1102', block: "/* 2026-10-30-1040 — the row of controls above an arrangement's Score: Mute, Solo and a volume slider per kit. Until now NOTHING here was styled: Obsidian does not style aria-pressed, so a pressed Mute and a pressed\n   Solo looked exactly like unpressed buttons and exactly like each other, and the person could not see which kit was muted or solo (driver walk, step 10: \"when I mute both, both appear as solo\"). A muted kit is RED\n   and a solo kit is the accent colour, so the two can never be taken for each other; the unpressed buttons are plain. The note and the Score were always right (arrangement-controls-walk.test.ts). */\n.forge-arr-controls {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  margin: 8px 0;\n}\n" },
  { drain: '1102', block: ".forge-arr-control {\n  display: flex;\n  flex-wrap: wrap;                       /* 2026-11-03-1155-93 (R6): at 300 px the volume slider and its number wrapped nowhere and ran 62 px past the pane; they go to the next line instead */\n  align-items: center;\n  gap: 4px 8px;\n}\n" },
  { drain: '1102', block: ".forge-arr-control-kit {\n  min-width: 5em;\n  font-weight: 600;\n}\n" },
  { drain: '1102', block: ".forge-arr-mute,\n.forge-arr-solo {\n  min-width: 3.6em;\n  padding: 2px 10px;\n  border: 1px solid var(--background-modifier-border);\n  border-radius: 4px;\n  background: var(--background-secondary);\n  color: var(--text-normal);\n  font-size: var(--font-ui-small);\n  cursor: pointer;\n}\n" },
  { drain: '1102', block: ".forge-arr-mute[aria-pressed=\"true\"] {\n  background: var(--background-modifier-error, #d04255);\n  border-color: var(--background-modifier-error, #d04255);\n  color: var(--text-on-accent, #ffffff);\n  font-weight: 600;\n}\n" },
  { drain: '1102', block: ".forge-arr-solo[aria-pressed=\"true\"] {\n  background: var(--interactive-accent);\n  border-color: var(--interactive-accent);\n  color: var(--text-on-accent, #ffffff);\n  font-weight: 600;\n}\n" },
  { drain: '1102', block: ".forge-arr-volume-value {\n  min-width: 3em;\n  font-variant-numeric: tabular-nums;\n}\n" },
  { drain: '1102', block: ".forge-mix-path-note,\n" },
  { drain: '1102', block: ".forge-mix-sentence,\n" },
  { drain: '1102', block: ".forge-morph-sentence,\n" },
  { drain: '1102', block: ".forge-transform-label,\n" },
  { drain: '1102', block: ".forge-notebook-message,\n" },
  { drain: '1102', block: ".forge-notebook-hint,\n" },
  { drain: '1102', block: ".forge-notebook-problem,\n" },
  { drain: '1102', block: ".forge-notebook-said,\n" },
  { drain: '1102', block: ".forge-notebook-result,\n" },
  { drain: '1102', block: ".forge-notebook-summary,\n" },
  { drain: '1102', block: ".forge-notebook-recipe,\n" },
  // 2026-12-06-1117: the forge-scale necks' position dots take the vault widgets' look (the text colour at 0.16, behind the strings, never a click target); the border-colour fill went (it was the background in some themes). The new rule has the same selector.
  { drain: '1117', block: '.forge-guitar-inlay {\n  fill: var(--background-modifier-border);\n}\n' },
];

/** An old stylesheet with the blocks removed on purpose taken out (each must be found in it exactly once when it is there at all). */
export function withoutRemovedOnPurpose(base: string): string {
  let out = base;
  for (const { block } of STYLES_REMOVED_ON_PURPOSE) { const n = out.split(block).length - 1; if (n > 1) throw new Error(`a removed block is in the old stylesheet ${n} times`); out = out.replace(block, ''); }
  return out;
}
