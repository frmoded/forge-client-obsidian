// 2026-11-15-1217 - the switches of the music tabs (phrase, arrangement, composition), read by a tab WHEN IT MOUNTS. Pure: no obsidian import, so a test fixes the source.
//   previewBeforeApplying    the setting `Preview before applying` (2026-11-20-1002): the only one a person can change
//   showLegacyControllers    the strips that INPUT a value (Bars / Style / Tempo, the mix, morph and transform strips; the arrangement's row per kit; the notebook of a phrase and of a composition)
//   showInspector            the "Where did this bar come from?" box under the Score (its code, its pin / hover / highlight run either way; only its box is not put on the page)
//   showSourceChips          the chips row under the Score that says where the note came from (the code, the hover and the click run either way; only the row is not put on the page)
//   forgeDescriptionAtOnce   a hand edit of a Description is applied by itself after typing stops (2026-11-23-1018: the default waits for the Forge button)
// 2026-12-03-1098 (the driver: "Keep as code-only test switches"): the last four are NO LONGER SETTINGS. Their rows and stored keys are gone, a stored value is ignored (readUiFlags reads only previewBeforeApplying), so a person
// always gets them off. They stay here, off, as switches only a TEST can turn on (overrideUiFlagsForTests): the 95 whole-view tests that mount the strips, the chips, the inspector box and the at-once replay keep running until a
// follow-up prompt deletes that code together with its tests.
export const SHOW_LEGACY_CONTROLLERS = false;
export const SHOW_INSPECTOR = false;
export const SHOW_SOURCE_CHIPS = false;
export const COMPOSER_AUTO_APPLY = true;                 // 2026-11-20-1002 (deliberate): MUSIC_COMPOSER_AUTO_APPLY is ON (was OFF since 2026-11-17-2001): ONE Enter applies a sentence the grammar reads completely
export const PREVIEW_BEFORE_APPLYING = !COMPOSER_AUTO_APPLY;   // 2026-11-20-1002: the setting `Preview before applying` (default off) is the switch's inverse: ON restores the two Enters
// 2026-12-03-1093: SHOW_BAR_NUMBERS and its setting are gone: a Score always numbers its bars (the driver asked for the numbers, not for a switch); a stored `showBarNumbers` is ignored.
export const FORGE_DESCRIPTION_AT_ONCE = false;           // 2026-11-23-1018 (deliberate): a hand edit of a phrase, arrangement or composition Description WAITS for the Forge button
export interface UiFlags { showLegacyControllers: boolean; showInspector: boolean; showSourceChips: boolean; previewBeforeApplying: boolean; forgeDescriptionAtOnce: boolean }
export const DEFAULT_UI_FLAGS: UiFlags = { showLegacyControllers: SHOW_LEGACY_CONTROLLERS, showInspector: SHOW_INSPECTOR, showSourceChips: SHOW_SOURCE_CHIPS, previewBeforeApplying: PREVIEW_BEFORE_APPLYING, forgeDescriptionAtOnce: FORGE_DESCRIPTION_AT_ONCE };

/** The flags a settings object holds: only `previewBeforeApplying`, and only a real boolean counts; every other flag is its default (2026-12-03-1098: a stored value of a removed setting is never read). */
export function readUiFlags(settings: { previewBeforeApplying?: unknown } | null | undefined): UiFlags {
  return { ...DEFAULT_UI_FLAGS, previewBeforeApplying: typeof settings?.previewBeforeApplying === 'boolean' ? settings.previewBeforeApplying : DEFAULT_UI_FLAGS.previewBeforeApplying };
}
/** 2026-11-20-1002: what the composer asks at every Enter: does a sentence the grammar reads apply at once? (The setting `Preview before applying` ON says no.) */
export const composerAutoApplyOf = (flags: UiFlags): boolean => !flags.previewBeforeApplying;

let source: () => UiFlags = () => DEFAULT_UI_FLAGS;
let testOverride: Partial<UiFlags> | null = null;
/** The plugin registers where the flags come from (its settings); a view asks `uiFlags()` when it mounts. Without a source the defaults are what a view gets. */
export function registerUiFlagsSource(fn: (() => UiFlags) | null): void { source = fn ?? (() => DEFAULT_UI_FLAGS); testOverride = null; }          // 2026-12-03-1098: a plugin's load (a new test's) takes a test's override away
/** 2026-12-03-1098: TESTS ONLY. Turns code-only switches on for the tabs mounted after it (null takes the override away). Nothing in the plugin calls it. */
export function overrideUiFlagsForTests(flags: Partial<UiFlags> | null): void { testOverride = flags; }
export function uiFlags(): UiFlags { let base: UiFlags; try { base = source(); } catch { base = DEFAULT_UI_FLAGS; } return testOverride ? { ...base, ...testOverride } : base; }
