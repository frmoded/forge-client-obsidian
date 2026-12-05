// 2026-11-15-1217 - the switches of the music tabs (phrase, arrangement, composition), read by a tab WHEN IT MOUNTS. Pure: no obsidian import, so a test fixes the source.
//   previewBeforeApplying    the setting `Preview before applying` (2026-11-20-1002): the only one a person can change
// 2026-12-03-1098 (the driver: "Keep as code-only test switches"): four more (showLegacyControllers, showInspector, showSourceChips, forgeDescriptionAtOnce) stopped being settings and stayed here as switches only a test could turn on.
// 2026-12-04-1099 (CC's own recommendation after 1098, which supersedes that choice): the four switches are gone, with the code only they put on the page (the editing strips, the row per kit, the notebook, the chips rows,
// the inspector's box on the music tabs, the status line under the prompt box, the at-once apply of a hand edit in music) and the tests of that code. A stored value of a removed key is still ignored.
export const COMPOSER_AUTO_APPLY = true;                 // 2026-11-20-1002 (deliberate): MUSIC_COMPOSER_AUTO_APPLY is ON (was OFF since 2026-11-17-2001): ONE Enter applies a sentence the grammar reads completely
export const PREVIEW_BEFORE_APPLYING = !COMPOSER_AUTO_APPLY;   // 2026-11-20-1002: the setting `Preview before applying` (default off) is the switch's inverse: ON restores the two Enters
// 2026-12-03-1093: SHOW_BAR_NUMBERS and its setting are gone: a Score always numbers its bars (the driver asked for the numbers, not for a switch); a stored `showBarNumbers` is ignored.
export interface UiFlags { previewBeforeApplying: boolean }
export const DEFAULT_UI_FLAGS: UiFlags = { previewBeforeApplying: PREVIEW_BEFORE_APPLYING };

/** The flags a settings object holds: only `previewBeforeApplying`, and only a real boolean counts (2026-12-03-1098: a stored value of a removed setting is never read). */
export function readUiFlags(settings: { previewBeforeApplying?: unknown } | null | undefined): UiFlags {
  return { previewBeforeApplying: typeof settings?.previewBeforeApplying === 'boolean' ? settings.previewBeforeApplying : DEFAULT_UI_FLAGS.previewBeforeApplying };
}
/** 2026-11-20-1002: what the composer asks at every Enter: does a sentence the grammar reads apply at once? (The setting `Preview before applying` ON says no.) */
export const composerAutoApplyOf = (flags: UiFlags): boolean => !flags.previewBeforeApplying;

let source: () => UiFlags = () => DEFAULT_UI_FLAGS;
/** The plugin registers where the flags come from (its settings); a view asks `uiFlags()` when it mounts. Without a source the defaults are what a view gets. */
export function registerUiFlagsSource(fn: (() => UiFlags) | null): void { source = fn ?? (() => DEFAULT_UI_FLAGS); }
export function uiFlags(): UiFlags { try { return source(); } catch { return DEFAULT_UI_FLAGS; } }
