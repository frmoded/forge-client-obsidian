import { addHeaderAction, addQuietRibbonIcon } from './sr-label-core.ts';
import { Plugin, Notice, DataAdapter, FileSystemAdapter, MarkdownView, TFile, TFolder, WorkspaceLeaf, parseYaml } from 'obsidian';
import { loggedNotice } from './logged-notice.ts';
import type { EditorView } from '@codemirror/view';
import {
  isV2Shape,
  isV2RoutableShape,
  extractDescription,
  extractInputs,
  replaceRecipeSection,
  setFrontmatterField as setFmFieldV2,
  getFrontmatterField as getFmFieldV2,
  removeFrontmatterField as removeFmFieldV2,
} from './v2-note-core.ts';
import { BUNDLED_ASSETS } from './bundled-assets.generated.ts';
import { clampStripFraction } from './forge-panel-split-core.ts';
import { restoreActiveNoteToLastCommit, restoreVaultToLastCommit } from './restore-note-to-git.ts';
import { GENERIC_ATTRIBUTION } from './output-entry-meta-core.ts';
import {
  formatChipInventoryFull,
  formatChipInventorySummary,
  parseChipInventory,
} from './chip-inventory-core.ts';
import { locateSnippetFile, type LocateAttempt } from './locate-snippet-file-core.ts';
import { engineRoutingLayer, routingFacetFor } from './engine-routing-layer-core.ts';
import { shouldRebindStrip, isOpportunisticRefresh, isActionNoteForStrip } from './strip-rebind-core.ts';
import {
  collectOneHopCycles,
  matchesTarget,
  oneHopCycleRejectionMessage,
} from './one-hop-cycle-core.ts';
import { decideForgeLanding, type ForgeOutcome } from './forge-landing-core.ts';
import { shouldBlindRetry, attemptPrefix } from './blind-retry-core.ts';
import type { GenerateVerdict } from './blind-retry-core.ts';
import { resolveHintFacet } from './hint-facet-core.ts';
import {
  mayMachineWriteFacet,
  sourceFacetWriteRefusal,
} from './source-facet-write-guard-core.ts';
import {
  resolveForgeGesture,
  NOTHING_TO_DERIVE_NOTICE,
} from './source-aware-forge-click-core.ts';
import { computeDescriptionHash } from './description-hash-core.ts';
import { computeFacetHash, whichLayerIsSource, getSourceFacet } from './facet-hash-core.ts';
import { sourceLayerStatusOf } from './source-layer-status-of-body-core.ts';
import { computeSourceFacetAfterEdit } from './facet-edit-source-flip-core.ts';
import { resolveRunTarget } from './run-snippet-target-core.ts';
import { changedFacets, decideSourceWriteFromChange, type FacetHashes } from './facet-edit-tracker-core.ts';
import { backfillV113Shape } from './v11-3-backfill-core.ts';
import { friendlyRecipeParseError } from './recipe-parse-error-friendly.ts';
import { classifyForgeError, forgeErrorFromGenerateRefusal } from './forge-error-core.ts';
import type { CallableEntry } from './callable-inventory-core.ts';
import {
  buildCallableInventory,
  callableNamesFrom,
  labelSelfInInventory,
} from './callable-inventory-core.ts';
import {
  checkRecursionShape,
  selfReferenceLabel,
  recursionShapeRejectionMessage,
} from './recursion-shape-core.ts';
import type { VaultNoteInput } from './callable-inventory-core.ts';
import {
  extractPythonSection,
  replacePythonSection,
  extractRecipeSection,
} from './v2-note-core.ts';
// v0.2.194 Path A — libraryNotesForDomains import retired. The
// forge-transpile service introspects forge.<domain>.lib at /generate
// time via AST-walking vendored `engine_libs/*_lib.py` source files.
// Plugin sends ONLY vault notes; the service merges in library notes.
// See forge-transpile/engine_chip_introspector.py.
import {
  ForgeOutputView,
  OUTPUT_VIEW_TYPE,
  type ForgeStripHost,
  type StripNoteWithDefaults,
} from './output-view.ts';
// Drain 2026-08-22-2300 (Forge panel F1) — the Inputs strip follows the
// active note. The field models come from the same loop the Run dialog
// renders from, so the strip cannot drift away from the dialog.
import { formatRegistryInventory } from './registry-inventory-core.ts';
import {
  buildInputFieldModels,
  recallValidPanelValues,
  rememberPanelValuesWithSignature,
  forgetPanelNote,
  renamePanelNote,
  stripInputSignature,
  type InputFieldSources,
} from './forge-panel-strip-core.ts';
import { ForgeThreeView, THREE_VIEW_TYPE } from './three-view.ts';
import { ForgeEdgesView, EDGES_VIEW_TYPE } from './edges-view.ts';
import { ForgeModaView, MODA_VIEW_TYPE } from './moda-view.ts';
import { decideRightLeafPlacement } from './right-leaf-eviction-core.ts';
import { detachLegacyViewLeaves } from './legacy-view-cleanup-core.ts';
// v0.2.121 — getFacetForm import removed; facet_form gate is gone.
// import { getFacetForm } from './facet-form-core.ts';
import {
  shouldWarnRecipeCanonicalFallback,
  recipeCanonicalFallbackNotice,
  routeActionCodeRegen, type RoutingDeps } from './route-action-code-regen-core.ts';
import { decideModaDispatchOutcome } from './moda-dispatch-outcome-core.ts';
import { decideStaleMainJsCheck } from './stale-main-js-check-core.ts';
import { registerHtmlEmbedProcessor } from './html-embed-view.ts';
import { createWidgetStateStore } from './widget-state-core.ts';
import { installWidgetStateStore } from './widget-state-host.ts';
import { registerFigureCaptions } from './figure-captions-view.ts';
import { registerRhythmEdit, type RhythmEditHandle } from './rhythm-edit-view.ts';
import { registerScoreFirst } from './score-first.ts';
import { settingsStore } from './dialog-core.ts';
import { withoutDialogDock } from './chat-layout-core.ts';
import { readUiFlags, registerUiFlagsSource } from './ui-flags-core.ts';
import { classifyMessageSource, messageDelivery, mirrorPanelErrors, routeMessage } from './score-first-messages-core.ts';
import { musicEdition } from './music-edition-selected.ts';
import { EDITION } from './edition-selected.ts';
import {
  readExpandedState,
  writeExpandedState,
  toggleExpanded as togglePersistedBoth,
  toggleFrontmatter as togglePersistedFrontmatter,
  toggleDependencies as togglePersistedDependencies,
  type ExpandedState,
  type ExpandedStateStorage,
} from './expanded-state-core.ts';
import { PLUGIN_VERSION_AT_BUILD } from './version-constant.generated';
import { BUILD_STAMP } from './build-stamp.generated.ts';
import { createVanishedReporter, isVanishedFileError } from './vanished-file-core.ts';
import { familyOfPath } from './note-family-core.ts';
import { listModel } from './list-model-selected.ts';
import { formatBuildStamp, formatLoadBanner, setStatusBarLabel, statusBarLabelText, vaultNameOf } from './build-stamp-core.ts';
import { EVENT_WRITE_SETTLE_MS, createDeletionTracker, guardedFrontMatterWrite } from './frontmatter-write-guard-core.ts';
import {
  decideForgeRouting,
  hasRoutingKeys,
  parseRoutingFrontmatter,
} from './forge-snippet-routing-core.ts';
import { isPythonBuiltin, bareWikilinkTarget } from './python-builtins-core.ts';
import { invalidateLibraryVaultCache } from './edges.ts';
// Hover-to-freeze was removed at v0.2.44 (the popover read snapshot
// state from host disk while captures write to Pyodide's MEMFS, so it
// always showed "no snapshot"); its module was deleted at drain
// 2026-08-25-0150 after sitting unwired. Freeze lives on the
// right-click wikilink menu and the Edges panel. There is nothing to
// restore — reviving a hover affordance is a fresh design.
import { ForgeSettings, DEFAULT_SETTINGS, ForgeSettingTab } from './settings.ts';
import { sectionPlugin, readOnlyFacetFilter } from './facet.ts';
import { ForgeSnippetModal, ForgeFreezeModal, ForgeGenerationModal } from './modal.ts';
import { computeSnippet, connectVault, generateSnippetAlpha, freezeEdge, syncDependencies, setPyodideHost, resolveSlotsAlpha, hasInProcessEngine, planPhraseAlpha, fetchServiceVersion, ENGINE_URL } from './server.ts';
import { connectWithRetry } from './auto-connect-retry-core.ts';
import {
  computeAutoConnectBanner,
  computeAutoConnectFailureBanner,
} from './auto-connect-banner-core.ts';
import type { AlphaGenerateRequest, AlphaDependencyInfo, SlotRequestPayload } from './server.ts';
import { writePythonAndEnglishHash } from './python-cache-writer-core.ts';
import { planPythonWriteBack } from './python-write-back-core.ts';
import { planOpenSeed } from './open-seed-core.ts';
import { writeSlotsSection } from './slots-section-writer-core.ts';
import { parseSlotCacheMissFromPythonError } from './slot-cache-miss-python-error-core.ts';
import { computeAutoForgeStamps } from './write-generated-code-stamps-core.ts';
import {
  checkRecipeClosure,
  computeDescriptionDerivedRecipeStamps,
  extractWikilinkTargets,
} from './write-generated-recipe-core.ts';
import { sanitizeLlmRecipe } from './sanitize-llm-recipe-core.ts';
import {
  collectFreeIdentifiers,
  freeIdentifierRejectionMessage,
} from './free-identifiers-core.ts';
import { checkEmptyRecipeForTranspile } from './write-source-python-back-empty-recipe-core.ts';
import { parseInputEnums } from './input-enums-core.ts';
import { makeFacetCopyExtension } from './facet-copy-view-extension.ts';
import {
  parseInputWidgets,
  stripWidgetSeededInputs,
} from './input-widget-core.ts';
import { shouldRefreshPythonAfterRun } from './refresh-python-after-run-core.ts';
import { decideModaDispatch } from './moda-dispatch-decision-core.ts';
import { englishHashForStamp } from './english-hash-core.ts';
// [2026-08-06-0000] inline action-note execution (Tier 1).
import {
  classifyInlineOutput,
  hasInputsInRawFrontmatter,
  inlineTargetFromHref,
  renderInlinePlayCard,
  runInlinePlay,
} from './inline-play-core.ts';
import { renderMcqCard } from './mcq-widget-core.ts';
import type { McqDocument, McqElement } from './mcq-widget-core.ts';
import { syncFileToMemfsAfterWrite } from './post-write-memfs-sync-core.ts';
import { laneHint, planLaneScore, scoreNoteMissing } from './lane-sentence-core.ts';
import { PyodideHost, setPyodideHostSingleton, getPyodideHost } from './pyodide-host.ts';
import type { PyodideHostInstance } from './pyodide-host.ts';
import { readLibraryManifest, recordLibraryManifestFromBundle, runFirstRunCheck } from './welcome.ts';
import {
  ReExtractBundledVaultModal,
  loadBundledVaultOptions,
  BUNDLED_VAULT_NAMES,
} from './re-extract-bundled-vault-modal.ts';
import { decideReExtractActions } from './re-extract-bundled-vault-core.ts';
import { bundledVaultsRoot } from './bundled-vault-extraction-core.ts';
import { stripPlaceholderLines } from './description-placeholder-core.ts';
import { planRollingBackup } from './rolling-backup-core.ts';
import { resolveStripRunFile } from './strip-run-file-core.ts';
import { isReservedDirName } from './vault-mount-exclusions-core.ts';
import { copyDirRecursive } from './copy-dir-core.ts';
import { discardThenDetach } from './leaf-discard-before-detach-core.ts';
import { restoreInlinedAssets } from './restore-inlined-assets.ts';
import { hydrateRuntime } from './brat-hydration.ts';
import { extractDataBody, isPlainDataBody } from './data-snippet.ts';
import { openForgeAction, ForgeHost } from './forge-action.ts';
import { isNetRefusalError, welcomeMessage } from './closed-beta-ux.ts';
import { shouldSkipForMemfsSync } from './memfs-sync-paths.ts';
import { reconcileInputs } from './frontmatter-inputs-reconcile.ts';
import { snippetIdFromPath } from './snippet-id-from-path.ts';
import { hasTypedLetsInRecipe, isInBundledLibraryDir } from './typed-lets-inputs-stamp-core.ts';
import {
  decideWikilinkFreezeMenu,
  decideWikilinkFreezeMenuMulti,
  findWikilinkAtCursor,
  type SnippetRegistryLike,
  type SnippetRegistryLikeMulti,
} from './wikilink-freeze-menu-core.ts';
// v0.2.132: replaceOrInsertPythonHeading direct import retired —
// writeGeneratedCode now uses writePythonAndEnglishHash for unified
// english_hash stamping. replaceOrInsertPythonHeading still lives
// in python-cache-writer-core as an internal helper consumed by
// writePythonAndEnglishHash.
import { forgeButtonShouldShow, edgesToggleShouldShow } from './forge-button-gate-core.ts';
import { headerSignature, installHeaderSync, needsHeaderSync } from './header-sync-core.ts';
import { headerActionShown } from './header-actions-core.ts';
import { isBakPath, bakDedupKey, baseLibraryName } from './bak-path-core.ts';
import { makeFacetMutexViewPlugin, type FacetMutexHost } from './facet-mutex-view-plugin.ts';
import { makeFrontmatterFoldViewPlugin, type FrontmatterFoldHost } from './frontmatter-fold-view-plugin.ts';
import { slotHighlightViewPlugin } from './slot-highlight-view-plugin.ts';
import { staleFacetViewPlugin } from './stale-facet-view-plugin.ts';
import { ConfirmModal } from './confirm-modal.ts';
import { RewriteSuggestionModal } from './rewrite-suggestion-modal.ts';
import { ENGINE_LIB_DOMAINS,
  parseEngineLib,
  buildLibraryNoteIndex,
  type LibraryNote,
} from './library-note-catalog-core.ts';
import { LibraryNoteView, LIBRARY_NOTE_VIEW_TYPE } from './library-note-view.ts';
import { decideLibraryNoteClick } from './library-note-click-decide-core.ts';
import { classifyVaultShadow } from './vault-shadow-classifier-core.ts';
import { resolveLibraryNoteClickTarget } from './library-note-click-target-core.ts';
import { readActiveNoteFresh } from './read-active-note-fresh-core.ts';
import { ForgeSpinner } from './forge-spinner-core.ts';
import {
  namedSourceLayer,
  sourceLayerStatusLabel,
  sourceLayerStatusTooltip,
} from './source-layer-status-bar-core.ts';
import { makeDependenciesFoldExtension } from './dependencies-fold-view-plugin.ts';
import { findDependenciesRange } from './dependencies-section-core.ts';
import { NOTICE_PREFIX, prefixed, swallowRenderFailure } from './notice-core.ts';
import { resolveUserAnthropicKey } from './byok-key-resolution-core.ts';

// v0.2.42: replacePythonSection extracted to pure-core
// src/replace-python-section-core.ts so the trailing-content
// preservation can be tested under `node --test` without an
// obsidian shim. The inline version here (pre-v0.2.42) discarded
// everything after the `# Python` fence — silently wiping the
// `# Dependencies` block on every Forge-click. See the core file
// + freeze-menu drain for the user-visible regression history.

// Plain-text content under a markdown heading (any level, case-insensitive),
// stopping at the next heading or `---` separator. Mirrors
// forge.core.executor.extract_section so the plugin can compute its own
// drift hash without a server round-trip.
function extractSection(content: string, heading: string): string {
  const re = new RegExp(`^#{1,6}\\s+${heading}\\s*$`, 'i');
  const lines = content.split('\n');
  const out: string[] = [];
  let collecting = false;
  for (const line of lines) {
    if (re.test(line.trim())) { collecting = true; continue; }
    if (!collecting) continue;
    if (line.startsWith('#') || line.trim() === '---') break;
    out.push(line);
  }
  return out.join('\n').trim();
}

// v0.2.102 — sha256Hex retired with locked_english_hash.
// english_hash (the v0.2.72 slot cache key) uses computeEnglishHash
// from english-hash-core, not this helper.

// Replace the body of the # English section. Keeps the heading line itself
// in place, swaps out everything between it and the next heading or `---`
// separator. Used by "Sync English ← Python" so we don't disturb the rest
// of the file (Python facet, Dependencies block, etc.).
function replaceEnglishSection(content: string, english: string): string {
  const lines = content.split('\n');
  const startIdx = lines.findIndex(l => /^#{1,6}\s+english\s*$/i.test(l.trim()));
  if (startIdx === -1) return content;
  let endIdx = lines.length;
  for (let i = startIdx + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t.startsWith('#') || t === '---') {
      endIdx = i;
      break;
    }
  }
  const before = lines.slice(0, startIdx + 1).join('\n');
  const after = lines.slice(endIdx).join('\n');
  return `${before}\n\n${english.trim()}\n\n${after}`;
}

// Set a single scalar field in the YAML frontmatter block. Used by Sync
// English ← Python so we can update locked_english_hash inside the same
// vault.process call that rewrites the # English body — earlier this was a
// separate processFrontMatter() right after vault.modify(), and the two
// back-to-back writes raced against the open editor's pending refresh,
// leaving the editor view stuck on the old English even though disk had
// the new content. One atomic write avoids that race.
//
// Only handles plain `key: value` lines. The frontmatter we own here is
// flat scalars only (type, edit_mode, locked_english_hash, …) so a YAML
// parser would be overkill.
function setFrontmatterField(content: string, key: string, value: string): string {
  const lines = content.split('\n');
  if (lines[0] !== '---') return content;
  let endIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i] === '---') { endIdx = i; break; }
  }
  if (endIdx === -1) return content;
  const re = new RegExp(`^${key}:\\s*`);
  const newLine = `${key}: ${value}`;
  for (let i = 1; i < endIdx; i++) {
    if (re.test(lines[i])) {
      lines[i] = newLine;
      return lines.join('\n');
    }
  }
  lines.splice(endIdx, 0, newLine);
  return lines.join('\n');
}

// Phase 6.5: edit_mode replaces the binary locked flag. `locked: true` is
// still accepted as a one-cycle alias for `edit_mode: python` so existing
// vaults work without migration.
type EditMode = 'english' | 'python';
function getEditMode(fm: any): EditMode {
  if (fm?.edit_mode === 'python') return 'python';
  if (fm?.locked === true) return 'python';
  return 'english';
}

// Replace literal tab characters in the LEADING whitespace of every line
// inside the snippet's ```python code fence with 4 spaces. Obsidian's
// editor inserts a real `\t` on Tab when "Use tabs" is on (the default),
// so a user who Tab-indents inside the Python facet ends up with a body
// the Python parser rejects ("inconsistent use of tabs and spaces in
// indentation") the next time /compute runs. Returns the input unchanged
// if no leading-whitespace tab is present, so the caller can no-op skip
// the rewrite.
function sanitizePythonFacet(content: string): string {
  const lines = content.split('\n');
  const headingIdx = lines.findIndex(l => l.trim() === '# Python');
  if (headingIdx === -1) return content;
  let codeStart = -1;
  let codeEnd = -1;
  for (let i = headingIdx + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (codeStart === -1) {
      if (t.startsWith('```python')) codeStart = i + 1;
      else if (t.startsWith('#') || t === '---') return content;
    } else {
      if (t === '```') { codeEnd = i; break; }
    }
  }
  if (codeStart === -1) return content;
  if (codeEnd === -1) codeEnd = lines.length;

  let changed = false;
  for (let i = codeStart; i < codeEnd; i++) {
    const line = lines[i];
    const m = line.match(/^[\t ]+/);
    if (!m || !m[0].includes('\t')) continue;
    lines[i] = m[0].replace(/\t/g, '    ') + line.slice(m[0].length);
    changed = true;
  }
  return changed ? lines.join('\n') : content;
}

const SNIPPET_BTN_CLASS = 'forge-snippet-btn';
// RUN_BTN_CLASS and HAMMER_BTN_CLASS are kept only so syncButtons() can sweep
// stale buttons left over by older plugin loads after the Run+Generate -> Forge
// consolidation. They are no longer attached to any new button.
const RUN_BTN_CLASS = 'forge-run-btn';
/** 2026-11-20-1005 (F7): a note deleted from outside Obsidian while it is open is said ONCE, as an info line (the handlers that read it no longer log a red ENOENT each). */
const vanishedNotes = createVanishedReporter((line) => { console.info(line); });
const HAMMER_BTN_CLASS = 'forge-hammer-btn';
const EDGES_BTN_CLASS = 'forge-edges-btn';
const FORGE_BTN_CLASS = 'forge-forge-btn';
const LOCK_BTN_CLASS = 'forge-lock-btn';

// Drain 2026-08-28-0900 — "Restore to last commit" toolbar button.
const RESTORE_BTN_CLASS = 'forge-restore-btn';

// v0.2.83 → v0.2.84 — gestural-mutex controller migrated to a CM6
// ViewPlugin. v0.2.83 used 200ms setInterval polling on a per-leaf
// FacetMutexController instance; v0.2.84 hooks into ViewUpdate via
// registerEditorExtension so gestures flip on the next CM frame
// (~16ms). The pure-core decision logic in facet-mutex-core.ts is
// unchanged; the integration lives in facet-mutex-view-plugin.ts.


export default class ForgePlugin extends Plugin {
  settings: ForgeSettings;
  // Drain 2026-08-25-2100 (F4) — `inputCache` removed. It was the Run
  // dialog's last-used-values store; the dialog is retired and the
  // strip persists its own values via `settings.panelStripValues`.
  // Snapshot of the registry inventory from /connect. Shape per vault:
  //   [{id, type, inputs}, ...]
  // Used as a fallback for snippet metadata when the local .md doesn't carry
  // it (e.g., an empty stub overlaying a builtin).
  private noteScores: ReturnType<typeof musicEdition.registerNoteScores> = null;
  private snippetInventory: Record<string, Array<{ id: string; type: string; inputs: string[] }>> = {};
  /** Drain 2026-10-20-1700 — set by registerRhythmEdit; lets the "New Forge note" dialog open a rhythm note it just made in the Beat Box. */
  private rhythmEdit: RhythmEditHandle | null = null;
  private freezeCache: { caller?: string; callee?: string } = {};
  // v0.2.7: closed-beta polish. With no uvicorn running,
  // writeGeneratedCode's syncDependencies call hits ECONNREFUSED on
  // every Forge-click. The error is non-fatal (Python facet is already
  // written; only the B7 # Dependencies section refresh is missed),
  // but a yellow stack on every click worries students. Log an
  // info-level explainer exactly once per session via this flag; reset
  // by class re-instantiation on plugin reload.
  private b7SyncSkippedLogged = false;
  // v0.2.9: tracks whether the Python-mode discoverability Notice has
  // been shown this session. Once per session is enough — students
  // learn the toolbar / palette / right-click affordances fast.
  private pythonModeNoticeShown = false;
  // Debounce handle for the file-modify hook that keeps the drift indicator
  // current. Editing the body fires modify on every keystroke; we coalesce
  // bursts so the lock button only re-renders once the user pauses.
  private modifyDebounceTimer: number | null = null;
  // Separate, longer debounce for the Python-facet tab sanitizer. Longer
  // because rewriting the file mid-typing forces a setViewData refresh on
  // the open editor — fine when the user has actually paused, jarring
  // otherwise. Files we've just sanitized show up in the modify event
  // again from our own write; the sanitizer is idempotent so the second
  // pass is a no-op early-exit, but we still want to avoid re-debouncing
  // pointlessly.
  private sanitizeDebounceTimer: number | null = null;
  // Domain scoping (constitution B9). null = the vault declared no
  // `domains` in forge.toml (or it's unreadable) → back-compat: treat
  // as "all domains", register every command. A Set means the vault
  // declared `domains = [...]`; a command/ribbon for domain D registers
  // only if the set has D. Empty set = core-only (no domain commands).
  private activeDomains: Set<string> | null = null;
  /** v0.2.205 — Implicit locking Phase 2.5 §2.3 canonical-layer
   *  status bar item. Refreshed on active-leaf-change + file-open +
   *  vault.modify (active file only). Shows empty string when there's
   *  nothing meaningful to surface (non-V2 / synced). */
  private sourceLayerStatusBarItem: HTMLElement | null = null;
  /** v0.2.206 — Engine-chip catalog. Built at plugin load from the
   *  bundled `assets/engine/forge/<domain>/lib.py` source files via
   *  parseEngineLib (regex-based). Used by the wikilink click
   *  interceptor to route [[engine_chip]] Cmd-clicks to
   *  LibraryNoteView instead of letting Obsidian create an empty
   *  note. Empty when bundled engine source is unreadable. */
  private libraryNoteIndex: Map<string, LibraryNote> = new Map();
  /** Drain 2026-08-24-1000 — the callable inventory sent with the most
   *  recent /generate, held so the closure check validates against THE
   *  LIST THE MODEL WAS SHOWN rather than a parallel computation. The
   *  two used to be computed independently (a registry-walking
   *  helper vs. the payload's deps), which is why a closure failure could
   *  mean "you were never told" — the failure mode this drain ends.
   *  Null until the first generate; the closure check treats null the
   *  way it already treats an unloaded catalog (skip, warn, accept). */
  private lastGenerateCallables: CallableEntry[] | null = null;
  /** v0.2.281 — explicit catalog-readiness signal. Flips true exactly
   *  once per session after `loadLibraryNoteCatalog()` returns. CW-2100
   *  guardrail (Description-canonical closure check) reads this rather
   *  than probing `libraryNoteIndex.size` — that heuristic would false-
   *  trigger for a hypothetical zero-note library domain. */
  private _libraryCatalogLoaded: boolean = false;
  /** v0.2.218 — Status-bar spinner for Forge-click + /generate +
   *  /resolve-slot operations. 200ms grace period so fast snippets
   *  don't flash; LLM-bound operations (multi-second) get a visible
   *  "Forge is doing something" cue. */
  private spinner: ForgeSpinner | null = null;
  // Two-vault refactor (constitution A5.1): library-subdir discovery
  // resolves synchronously from Obsidian's in-memory file index on
  // every call — no cache. The earlier cached-set + vault.on('create')
  // shape missed library subdirs that landed via the engine's install
  // path (Python file writes don't reliably trigger Obsidian's vault
  // events before the user right-clicks). The synchronous index walk
  // is cheap and always fresh.

  /** BRAT Phase 1b — false when the binary runtime is absent or
   *  failed verification. Pyodide must not boot on a partial
   *  runtime; the plan re-runs idempotently next launch. */
  private _hydrationReady = false;

  async onload() {
    await this.loadSettings();
    // 2026-12-15-1157: the widget state bridge's store: seeded from the saved settings (a restart keeps it), written back through saveSettings at most once a second after a change (never printed, never logged)
    installWidgetStateStore(createWidgetStateStore(this.settings.widgetState, (snapshot) => { this.settings.widgetState = snapshot; this.saveWidgetStateSoon(); }));
    registerUiFlagsSource(() => readUiFlags(this.settings));          // 2026-11-15-1217: the music tabs read these switches when they mount (2026-12-03-1098: only `Preview before applying` comes from the settings)

    // Drains 2026-08-05-1500/-1530/-1600 — the run-input widgets (piano / guitar fretboard /
    // chord builder) are a music-edition feature: registered through the seam. In the lean
    // edition this is a no-op, so a widget type in frontmatter falls back to the plain text box
    // plus a Notice naming it.
    musicEdition.registerInputWidgets();
    // 2026-11-04-1170 — the Scale Explorer (the forge-scale block, a side view, the command "Open Scale Explorer"): music edition only, a no-op in lean.
    musicEdition.registerScaleExplorer(this);
    musicEdition.markMusicEdition(this);          // 2026-12-07-1124: the body class the music-only stylesheet rule hangs on
    // 2026-11-20-1004 — the failed-prompt review queue (the plugin tab, the commands `Review unprocessed sentences` and `Copy the failure list`, the local file in the plugin's own folder): music edition only (null in lean), and nothing is kept unless the setting `Keep unprocessed sentences for review` is on.
    this.noteScores = musicEdition.registerNoteScores(this);
    const reviewQueue = musicEdition.registerReviewQueue(this, { enabled: () => this.settings.keepUnprocessedSentences === true, build: () => `${this.manifest.version} ${EDITION} ${formatBuildStamp(BUILD_STAMP)}` });

    // v0.2.131 — stale-main.js self-check. BRAT sometimes updates
    // manifest.json but fails to replace main.js, leaving cohort
    // users running old code that silently mismatches the version
    // they think they installed. Driver hit this exact mode on
    // v0.2.127 (manifest.json said 0.2.127 but main.js was pre-
    // v0.2.108 per the lingering "Action Shape" string). Compare
    // PLUGIN_VERSION_AT_BUILD (baked into main.js by
    // scripts/inline-plugin-version.mjs at build time) vs. the
    // on-disk manifest.json read here. Mismatch → Notice +
    // console.error with reinstall instructions. Plugin still
    // proceeds with onload — partial functionality is better
    // than nothing.
    try {
      const manifestJsonRaw = await this.app.vault.adapter.read(
        `${this.manifest.dir}/manifest.json`,
      );
      const manifestJson = JSON.parse(manifestJsonRaw);
      const check = decideStaleMainJsCheck(
        manifestJson?.version,
        PLUGIN_VERSION_AT_BUILD,
      );
      if (check.stale) {
        // Log immediately — this must not depend on the render succeeding.
        console.error(
          `Forge onload: stale main.js. manifestVersion=${check.manifestVersion}, mainJsVersion=${check.buildVersion}`,
        );
        // Drain 2026-08-14-0300 — DEFER the render to onLayoutReady.
        //
        // This used to call this.notice(...) directly here, which crashed
        // and produced a misleading downstream symptom (a flat "failed
        // after 3 attempts" connect-notice) instead of the stale-build
        // warning. CCQA 2026-08-13-2150 caught it. Root cause, by call
        // chain:
        //
        //   main.ts (here)  -> this.notice(...)                main.ts:5203
        //   notice()        -> `void this.forgeOutput(...)`    main.ts:5207
        //   forgeOutput     -> getOutputView()                 main.ts:5210
        //   getOutputView   -> workspace.getRightLeaf(false)   main.ts:~5264
        //   Obsidian's getRightLeaf -> getSideLeaf reads `.children` of a
        //   right split that does not exist yet at onload time -> throws.
        //
        // Two things made this worse than a normal error. First, onload
        // runs before the workspace layout exists, so the leaf simply is
        // not there yet — a timing problem, not a bad argument. Second,
        // `notice()` returns void and discards the promise with `void`,
        // so the rejection escapes the enclosing try/catch entirely: that
        // catch is structurally incapable of catching this, which is why
        // the failure surfaced somewhere else entirely.
        //
        // onLayoutReady fires once the workspace is laid out (already used
        // at main.ts:997 for the same class of early-onload problem), so
        // by the time the Notice renders there is a right split to attach
        // to. If the plugin is loaded after layout is already ready,
        // Obsidian invokes the callback immediately.
        this.app.workspace.onLayoutReady(() => {
          try {
            // 30-second Notice so the user can read the reinstall path.
            this.notice(check.noticeMessage, 30000);
          } catch (e) {
            // Belt-and-braces: a failure to RENDER the warning must never
            // take down onload. The console.error above already carries
            // the diagnostic.
            console.error('onload: stale-main-js notice render failed', e);
          }
        });
      }
    } catch (e) {
      // Per cc-prompt-queue.md HARD RULE #1 (v0.2.120).
      console.error('onload: stale-main-js self-check failed', e);
    }

    // v0.2.91 — restore inlined plugin assets to disk on first run.
    // BRAT downloads only main.js + manifest + styles + data; the
    // release.sh `assets/` directory never lands. We inline ~1 MB of
    // vault + engine + iframe + welcome content into main.js (via
    // scripts/inline-bundled-assets.mjs) and write any missing files
    // here so the existing ensureBundledVault / Pyodide MEMFS /
    // iframe loader paths work unchanged. Idempotent: dev install
    // sees all files already present and skips.
    try {
      const written = await restoreInlinedAssets(this.app, this.manifest.id, this.manifest.dir);
      if (written > 0) {
        console.log(`${NOTICE_PREFIX}restored ${written} inlined assets to plugin directory (BRAT-install support)`);
      }
    } catch (e) {
      console.error(prefixed('restoreInlinedAssets failed'), e);
    }

    // BRAT Phase 1b (drain 2026-08-20-1200) — hydrate the BINARY
    // runtime. restoreInlinedAssets above puts the ~1 MB inlined TEXT
    // layer on disk; the 37 MB of wheels + Pyodide cannot be inlined
    // and are fetched from THIS version's own release assets,
    // sha256-verified against the manifest baked into main.js.
    //
    // Ordered after the restore and before PyodideHost deliberately:
    // the restore creates `assets/`, and the host must not be handed a
    // half-present runtime. On a zip install every artifact is already
    // there, `planHydration` reports complete, and this is silent — the
    // established path is provably untouched.
    //
    // Awaited rather than fired-and-forgotten: `_hydrationReady` gates
    // Pyodide boot, and a lazy host that started while artifacts were
    // still downloading is exactly the partial-runtime load §8 forbids.
    try {
      const outcome = await hydrateRuntime(
        this.app, this.manifest.id, this.manifest.version,
        (msg) => console.log(`${NOTICE_PREFIX}${msg}`),
      );
      this._hydrationReady = outcome.ready;
    } catch (e) {
      // hydrateRuntime does not throw; this is belt-and-braces so a
      // surprise here cannot take onload down with it.
      console.error(prefixed('hydrateRuntime failed'), e);
      this._hydrationReady = false;
    }

    // V1 Phase 1: wire the Pyodide host. Lazy init — actual Pyodide
    // load only happens on the first computeSnippet call for a
    // bundled-library snippet. Per V1 architecture, plugin (not
    // iframe) is the Pyodide host. Phase 2 also routes the iframe's
    // /moda/* and /compute requests through here via engine-request
    // postMessages (see moda-view.ts).
    const pyodideHost = new PyodideHost(this.app, this.manifest.id, this.manifest.version);
    pyodideHost.setRuntimeHydrated(this._hydrationReady);
    setPyodideHost(pyodideHost);
    setPyodideHostSingleton(pyodideHost);

    // v0.2.181 — Loud onload banner. Lets driver confirm at a glance
    // that BRAT's update actually took effect; cleanly separable from
    // any pyodide bootstrap state. Use console.warn so it shows up
    // yellow/highlighted in DevTools instead of mixing in with the
    // ~1000 routine console.log lines an Obsidian session generates.
    console.warn(
      `%c ${formatLoadBanner({ version: this.manifest.version, edition: EDITION, stamp: BUILD_STAMP, vaultName: vaultNameOf(this.app) })} `,
      'background: #4caf50; color: white; padding: 6px 10px; font-weight: bold; font-size: 13px;',
    );

    // CW-chip-drift-diagnostic (2026-07-16): emit a one-line chip-
    // inventory summary from the bundled executor. Motivated by
    // CW-f-shuffle-runtime-namerror — a stale forge-music vault
    // install silently lacked walking_bass_line; the failure only
    // surfaced as a runtime NameError once a Recipe referenced it.
    // This log makes the installed chip set eyeball-verifiable at
    // startup, before any Recipe runs.
    try {
      const executorSource = BUNDLED_ASSETS['engine/forge/core/executor.py'] ?? '';
      const inventory = parseChipInventory(executorSource);
      console.log(
        `${NOTICE_PREFIX}engine bundle — ${formatChipInventorySummary(inventory)}`,
      );
      // Cmd-P: full listing for when the driver actually wants to
      // see which specific chips ship in this build. Kept out of the
      // startup log to prevent console noise on every reload.
      this.addCommand({
        id: 'forge-log-chip-inventory',
        name: 'Log library note inventory',
        callback: () => {
          console.log(
            `Forge chip inventory (from bundled executor.py):\n${formatChipInventoryFull(inventory)}`,
          );
          loggedNotice(
            `Library note inventory logged to console (${formatChipInventorySummary(inventory)})`,
          );
        },
      });
    } catch (e) {
      console.warn(prefixed('chip inventory parse failed'), e);
    }

    // v0.2.178 — surface the running plugin version in Obsidian's
    // bottom status bar. Cohort + driver shouldn't have to dig through
    // Settings → Community plugins to confirm which build is loaded
    // (especially after BRAT updates that don't show the version
    // anywhere else).
    // v0.2.179 — removed the click→Notice handler per driver: no
    // toast popups for version info. The status bar text + hover
    // tooltip already convey what cohort needs (id + minAppVersion
    // are settings-tab territory, not status-bar territory).
    const statusBarItem = this.addStatusBarItem();
    statusBarItem.setText(`Forge v${this.manifest.version}`);
    // 2026-11-19-0925: no tooltip, Obsidian's own included (driver 2026-11-18). The build text is the item's accessible name for a screen reader (a hidden span
    // + aria-labelledby); a sighted user reads the build in Settings. Set once, after setText.
    setStatusBarLabel(statusBarItem, statusBarLabelText({
      version: this.manifest.version,
      build: formatBuildStamp(BUILD_STAMP),
      pluginId: this.manifest.id,
      minAppVersion: this.manifest.minAppVersion,
    }));

    // v0.2.205 — Implicit locking Phase 2.5 §2.3: canonical-layer
    // status bar entry. Shows the active V2 note's canonical layer
    // ("Recipe canonical" / "Python canonical" / ...). Empty when:
    //   - no active markdown view
    //   - active file is V1 (not V2-shape)
    //   - active V2 file is `synced` (no hand-edits anywhere)
    // Click handler invokes showSourceLayer() directly for the
    // verbose forgeOutput report (Cmd-P command retired in v0.2.244).
    // v0.2.218 — Forge-click + LLM operation spinner. 200ms grace
    // period so fast snippets don't flash; multi-second LLM calls
    // (/generate, /resolve-slot) and long computes (moda 300-tick
    // sims, percussion-lab transpiles) get a visible "Forge working"
    // cue. Status bar item is separate from the canonical-layer item.
    const spinnerStatusBarItem = this.addStatusBarItem();
    spinnerStatusBarItem.addClass('forge-spinner-status');
    this.spinner = new ForgeSpinner({
      setText: (s) => spinnerStatusBarItem.setText(s),
    });

    this.sourceLayerStatusBarItem = this.addStatusBarItem();
    this.sourceLayerStatusBarItem.setText('');
    this.sourceLayerStatusBarItem.addClass('forge-source-layer-status');
    this.sourceLayerStatusBarItem.addEventListener('click', () => {
      void this.showSourceLayer();
    });
    // Update on file-open + file-modify so the badge tracks the
    // active note's live state.
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
      void this.refreshSourceLayerStatusBar();
    }));
    this.registerEvent(this.app.workspace.on('file-open', () => {
      void this.refreshSourceLayerStatusBar();
    }));
    // Drain 2026-08-22-2300 (plan F1) — the Inputs strip follows the
    // active note on the same two events. It never OPENS the panel:
    // when no Forge panel leaf exists this is a no-op, so the strip
    // costs nothing until the user has the panel on screen.
    this.registerEvent(this.app.workspace.on('active-leaf-change', (leaf) => {
      void this.refreshForgePanelStrip(leaf);
    }));
    this.registerEvent(this.app.workspace.on('file-open', (file) => {
      void this.refreshForgePanelStrip(undefined, file);
    }));
    // Drain 2026-10-11-0900 §4 — feed the deletion tracker the frontmatter-write guard consults (a note deleted while a write ran).
    this.registerEvent(this.app.vault.on('delete', (f) => {
      this.deletionTracker.noteDeleted(f.path, Date.now());
      // Drain 2026-10-15-2100 §2 — the strip's remembered values belong to the note; a deleted note takes them with it, so a note
      // re-created at the same path starts clean instead of inheriting the old note's choices.
      if (f instanceof TFile && f.extension === 'md') {
        this.dropDialogHistory(f);          // 2026-11-21-1011: the note's chat history goes with it
        const id = snippetIdFromPath(f.path, this.libraryDirNames());
        const next = forgetPanelNote(this.settings.panelStripValues ?? {}, this.settings.panelStripSignatures ?? {}, id);
        this.settings.panelStripValues = next.memory;
        this.settings.panelStripSignatures = next.signatures;
        void this.saveSettings();
      }
    }));
    this.registerEvent(this.app.vault.on('rename', (f, oldPath) => {
      // ...and a renamed note keeps its values under the new id.
      if (f instanceof TFile && f.extension === 'md') {
        void this.followRenamedDescription(f, oldPath);          // 2026-11-20-1005 (F9): the generated description follows the new name
        this.moveDialogHistory(f, oldPath);          // 2026-11-21-1011: and so does the note's chat history
        const next = renamePanelNote(
          this.settings.panelStripValues ?? {}, this.settings.panelStripSignatures ?? {},
          snippetIdFromPath(oldPath, this.libraryDirNames()), snippetIdFromPath(f.path, this.libraryDirNames()));
        this.settings.panelStripValues = next.memory;
        this.settings.panelStripSignatures = next.signatures;
        void this.saveSettings();
      }
    }));
    this.registerEvent(this.app.vault.on('modify', (file) => {
      // Debounce against active-file modifications only — saves on
      // unrelated files (autosave on another tab) shouldn't churn
      // the status bar.
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      // 2026-11-29-1060: in a score-first vault a note is shown in its own tab, which is not a markdown view; the bar speaks of the active file there too.
      const shown = view?.file ?? (messageDelivery.isScoreFirst() ? this.app.workspace.getActiveFile() : null);
      if (shown?.path === file.path) {
        void this.refreshSourceLayerStatusBar();
      }
    }));
    // Initial paint (file may already be open at plugin load).
    void this.refreshSourceLayerStatusBar();

    // Drain 2026-09-29-1030 — replaces the retired
    // maybeNotifyHtmlEmbedPluginState/html-embed-plugin-check-core.ts
    // mechanism (which nagged the user to install the third-party
    // "Local HTML Embed" plugin). We now render `html-embed` code
    // blocks natively, so there is no external plugin dependency left
    // to check for — see html-embed-view.ts for the processor itself,
    // and this drain's FEEDBACK §4 for why the old check was retired
    // outright rather than repurposed.
    registerHtmlEmbedProcessor(this);
    registerFigureCaptions(this);          // 2026-12-09-1132: the caption under an embedded image or .svg, drawn by the page (music edition)
    // Beat-as-data Phase 5 (drain 2026-10-05-2100): "Edit rhythm in Rhythm Box" — edit a rhythm data note through the widget.
    this.rhythmEdit = registerRhythmEdit(this, {
      isDefaultViewEnabled: () => true,          // 2026-12-03-1093: a rhythm data note always opens in the Beat Box (the setting is gone)
      createNewNote: () => { void this.createNewSnippet(); },
      toggleEdgesPanel: () => { void this.toggleEdgesView(); },
    });
    // score_first_experiment M1 (drain 2026-10-21-1100): "New bar" — registered for every vault, offered only where forge.toml declares profile = "score_first".
    // 1155-91: the profile answer arrives after load; the markdown header is re-decided when it does (the edges button is not drawn in a score-first vault).
    this.register(messageDelivery.onScoreFirst(() => { this.syncAllHeaderActions(); }));
    registerScoreFirst(this, { ...(reviewQueue !== null ? { failedPrompts: reviewQueue.port } : {}), ownAgent: () => this.settings.ownAgentSuggestsLines === true, openRhythmNote: (file) => this.rhythmEdit?.openRhythmNote(file) ?? Promise.resolve(), markRhythmText: (leaf, path) => { this.rhythmEdit?.markAsText(leaf, path); }, holdRhythmText: (leaf, on) => { this.rhythmEdit?.holdAsText(leaf, on); }, askPlan: (payload) => planPhraseAlpha(this.settings.transpileServiceUrl, this.settings.transpileServiceToken, payload), ownKey: () => resolveUserAnthropicKey(this.settings), serviceVersion: () => fetchServiceVersion(this.settings.transpileServiceUrl), planConfigured: () => !!this.settings.transpileServiceUrl?.trim() && !!this.settings.transpileServiceToken?.trim(), askInScriptMode: () => this.settings.askServiceInScriptMode !== false, dialogStore: settingsStore(this.settings, () => { this.saveDialogSoon(); }), noteCtime: (p) => this.noteCtime(p) });
    // v0.2.84 (replaces v0.2.83 polling) — register the facet-mutex
    // ViewPlugin once at onload. CM6 instantiates the plugin per
    // EditorView; per-view state lives on the plugin instance, the
    // ForgePlugin singleton only serves callbacks via FacetMutexHost.
    this.registerEditorExtension([
      makeFacetMutexViewPlugin(() => this.facetMutexHost()),
    ]);

    // Drain 2026-07-23-1100 (attempt 2) — native Cmd-C in Live
    // Preview writes the SOURCE slice of the selection (plus adjacency
    // facet headings) instead of Obsidian's rendered copy, which
    // strips `# Description` / `# Recipe` / `# Python` heading lines.
    // Gated to V2a notes in Live Preview; every other context falls
    // through to Obsidian's default copy untouched.
    this.registerEditorExtension([makeFacetCopyExtension()]);

    // v0.2.102 Item A — auto-fold YAML frontmatter on snippet
    // file-open so students see # English content first instead of
    // type/inputs/edit_mode noise. Gated on `type: action | data`
    // (plain notes unchanged).
    this.registerEditorExtension([
      makeFrontmatterFoldViewPlugin(() => this.frontmatterFoldHost()),
    ]);

    // v0.2.122 — source-mode hide of the `# Dependencies` section in
    // snippet files. CM6 line-decoration extension tags every line
    // inside the Dependencies section with `forge-deps-line`; CSS
    // in styles.css hides those lines when the editor's containerEl
    // has `.forge-snippet` (per v0.2.118 DOM-level tagging). The
    // existing v0.2.119 `forge-toggle-frontmatter` Cmd-P command
    // toggles `forge-expanded` which now reveals BOTH frontmatter
    // AND dependencies (single mental model per v0.2.122 §2.2 (a)).
    this.registerEditorExtension([
      makeDependenciesFoldExtension(),
    ]);

    // v0.2.202 — V2.1 Slot Phase 3: yellow-highlight unresolved
    // `{{...}}` slots inside the # Recipe section. Visual feedback
    // for LLM blanks — cohort sees what will resolve on the next
    // Forge-click. CSS lives in styles.css under
    // .forge-slot-unresolved. Per the prompt's CM6 HARD RULE, an
    // integration test against createIntegrationHarness covers the
    // class-application invariant.
    this.registerEditorExtension([
      slotHighlightViewPlugin,
    ]);

    // v0.2.205 — Implicit locking Phase 2.5 §2.1: CM6 stale-facet
    // visual indicator. Marks `# Description / # Recipe / # Python`
    // facet content with .forge-stale-facet (opacity 0.5 + italic)
    // when the facet's content doesn't match its stored hash. Cohort
    // sees at-a-glance which facets are out of sync.
    this.registerEditorExtension([
      staleFacetViewPlugin,
    ]);

    // v0.2.122 — Live Preview / Reading mode hide. Markdown post-
    // processor scans the rendered HTML for an `# Dependencies`
    // heading and wraps the heading + subsequent siblings (until
    // the next heading or container end) in a `<span class="forge-
    // deps-section">` so CSS can hide them.
    this.registerMarkdownPostProcessor((el) => {
      // Find the FIRST # Dependencies heading at any heading level.
      const headings = el.querySelectorAll('h1, h2, h3, h4, h5, h6');
      let depsHeading: Element | null = null;
      for (const h of Array.from(headings)) {
        if (h.textContent?.trim().toLowerCase() === 'dependencies') {
          depsHeading = h;
          break;
        }
      }
      if (!depsHeading) return;
      // Tag the heading itself.
      depsHeading.classList.add('forge-deps-section');
      // Walk forward through siblings, tagging each until the next
      // heading element (or end of container).
      let sibling: Element | null = depsHeading.nextElementSibling;
      while (sibling) {
        if (/^H[1-6]$/.test(sibling.tagName)) break;
        sibling.classList.add('forge-deps-section');
        sibling = sibling.nextElementSibling;
      }
    });
    // Touch findDependenciesRange so unused-import lint doesn't fire
    // when we depend on the pure-core export for tests but not
    // directly inside main.ts after this hookup.
    void findDependenciesRange;

    // [2026-08-06-0000] Inline action-note execution, Tier 1. A
    // rendered wikilink whose text carries the ` inline` modifier
    // ([[quiz inline]]) becomes a play card: title + play button +
    // in-place output. Bare [[quiz]] links are untouched. Reading
    // mode + Live Preview's rendered blocks (MarkdownPostProcessor
    // surface); editor-source CM6 decoration is Tier 2.
    this.registerMarkdownPostProcessor((el) => {
      const links = Array.from(el.querySelectorAll('a.internal-link'));
      for (const a of links) {
        const noteId = inlineTargetFromHref(
          a.getAttribute('data-href') ?? a.textContent);
        if (!noteId) continue;
        const holder = document.createElement('span');
        a.replaceWith(holder);
        const refs = renderInlinePlayCard(
          noteId,
          holder as unknown as McqElement,
          document as unknown as McqDocument,
        );
        (refs.playBtn as unknown as HTMLElement).addEventListener(
          'click', () => {
            void this.handleInlinePlay(
              noteId, refs.outputEl as unknown as HTMLElement);
          });
      }
    });

    this.registerView(OUTPUT_VIEW_TYPE, leaf => new ForgeOutputView(leaf));
    this.registerView(THREE_VIEW_TYPE, leaf => new ForgeThreeView(leaf));
    this.registerView(EDGES_VIEW_TYPE, leaf => new ForgeEdgesView(leaf, () => ENGINE_URL));
    this.registerView(MODA_VIEW_TYPE, leaf => new ForgeModaView(leaf, {
      pluginId: this.manifest.id,
    }));
    // The library-note palette side panel was retired (drain 2026-10-07-0200): sweep any saved `forge-chips` pane once the layout is up,
    // instead of letting Obsidian restore it as an empty ghost pane.
    this.app.workspace.onLayoutReady(() => {
      detachLegacyViewLeaves(this.app.workspace);
    });

    // v0.2.206 — Engine-chip-as-note: register the LibraryNoteView
    // type so Cmd-click on [[chip]] can open it. The view looks up
    // its chip via a static `lookup` callable so deserialization
    // (Obsidian restores the view from workspace.json on relaunch)
    // can resolve the chip from saved state. Wire that lookup before
    // the registerView call so a layout-restore during onload
    // doesn't see a null lookup.
    LibraryNoteView.lookup = (name: string) =>
      this.libraryNoteIndex.get(name) ?? null;
    this.registerView(LIBRARY_NOTE_VIEW_TYPE, leaf => new LibraryNoteView(leaf));
    void this.loadLibraryNoteCatalog();
    // v0.2.215 — capture-phase registration. v0.2.213 +v0.2.214 used
    // bubble-phase (default) so Obsidian's own wikilink click handler
    // (attached to closer elements) fired FIRST and created the empty
    // shadow note before our interceptor saw the event. Catalog +
    // selector chain were correct; Obsidian just beat us to it. The
    // sibling python-builtins handler at main.ts:740 already uses
    // capture: true for exactly this reason. Driver smoke surfaced
    // this on v0.2.214: catalog had play_at_offsets, CM6 wikilink
    // matched .cm-hmd-internal-link, but Cmd-click still created
    // a shadow. capture: true fixes it.
    this.registerDomEvent(document, 'click', (evt: MouseEvent) => {
      this.maybeInterceptLibraryNoteClick(evt);
    }, { capture: true });

    this.registerEditorExtension([sectionPlugin, readOnlyFacetFilter]);

    // Header actions: every event that can follow a (restored, possibly deferred) view becoming usable — NOT just layout-change (drain
    // 2026-10-09-2200; header-sync-core.ts has the root cause). Coalesced, idempotent, walks every open markdown view.
    const headerSync = installHeaderSync({
      onWorkspace: (ev, fn) => {
        this.registerEvent(this.app.workspace.on(ev as 'layout-change', fn));
      },
      onMetadata: (ev, fn) => {
        this.registerEvent(this.app.metadataCache.on(ev as 'changed', fn));
      },
      onLayoutReady: (fn) => { this.app.workspace.onLayoutReady(fn); },
    }, {
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (h) => window.clearTimeout(h as number),
      sync: () => this.syncAllHeaderActions(),
    });
    this.register(() => headerSync.dispose());

    // Body edits don't fire layout-change, so the drift indicator on the
    // lock button would never refresh as the user types. Hook vault.modify
    // and re-run syncButtons after a short pause — long enough that we're
    // not thrashing on every keystroke, short enough that the yellow dot
    // appears almost as soon as the user stops typing.
    //
    // Same hook also kicks the Python-facet tab sanitizer on its own
    // longer debounce — Obsidian inserts literal \t for Tab and that
    // breaks Python's indentation parser; rewriting leading tabs to 4
    // spaces here means /compute doesn't 422 on "inconsistent use of
    // tabs and spaces". See sanitizePythonFacet for the rewrite rules.
    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file || view.file.path !== file.path) return;
        if (this.modifyDebounceTimer !== null) {
          window.clearTimeout(this.modifyDebounceTimer);
        }
        this.modifyDebounceTimer = window.setTimeout(() => {
          this.modifyDebounceTimer = null;
          this.syncButtons();
        }, 300);

        if (file instanceof TFile && file.extension === 'md') {
          const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
          if (fm?.type === 'action') {
            if (this.sanitizeDebounceTimer !== null) {
              window.clearTimeout(this.sanitizeDebounceTimer);
            }
            this.sanitizeDebounceTimer = window.setTimeout(() => {
              this.sanitizeDebounceTimer = null;
              this.sanitizePythonTabs(file);
            }, 800);
          }
        }
      }),
    );

    this.syncAllHeaderActions();

    // Phase 2 — Render data-snippet bodies in the output panel when the user
    // navigates to one. Local parse (no /compute round-trip) and "replace"
    // semantics: the panel reflects the file currently being viewed.
    this.registerEvent(
      this.app.workspace.on('file-open', (file) => { this.maybePreviewDataSnippet(file); })
    );

    // v0.2.82 Item B — `.bak.<version>/` directory cohort cue. v0.2.78
    // excluded these from snippet discovery, but Obsidian's file tree
    // still surfaces them; users clicking files there get confused. Fire
    // a one-shot Notice per `.bak.*` dir per session.
    this.registerEvent(
      this.app.workspace.on('file-open', (file) => { this.maybeNotifyBakOpen(file); })
    );

    // v0.2.240 drain 2026-07-02-2300 — v11.3 backfill on file-open.
    // Pre-v0.2.239 V2 notes lack frontmatter hashes + may lack a
    // `# Python` section. Without backfill, cohort edits don't trigger
    // the "— reference" suffix (state machine sees hashes as absent,
    // defaults to synced) AND Python isn't editable (no section on
    // disk). Backfill on first open per session; idempotent
    // afterwards.
    this.registerEvent(
      this.app.workspace.on('file-open', (file) => { void this.maybeBackfillV113Shape(file); })
    );

    // Drain 2026-08-10-1900 — reactive typed-Lets inputs: stamper,
    // file-open trigger. See maybeStampTypedLetsInputs for the full
    // rationale; registered as its own event (not folded into the
    // v11.3 backfill above) since it has an independent skip-gate
    // (typed Lets presence) and no ordering dependency on the
    // backfill's V2-shape / Python-section concerns.
    this.registerEvent(
      this.app.workspace.on('file-open', (file) => { void this.maybeStampTypedLetsInputs(file); })
    );

    // v0.2.260 drain 1400 Option A — populate the facet-hash cache on
    // file-open so the modify handler has a reliable baseline for
    // identifying which facet was just edited. Without this, the FIRST
    // edit after opening a file gets no canonical_facet write (the
    // handler populates cache on that modify but has nothing to
    // compare against).
    this.registerEvent(
      this.app.workspace.on('file-open', (file) => {
        void this.captureFacetHashCacheForFile(file);
      })
    );

    // v0.2.118 — frontmatter hide for Live Preview Properties widget.
    // v0.2.116's EditorView.editorAttributes facet puts `forge-snippet`
    // on `.cm-editor` (the CM6 root). But Obsidian's Properties widget
    // in Live Preview mode renders OUTSIDE the .cm-editor — it's a
    // sibling under the markdown view container. CSS targeting
    // `.forge-snippet .metadata-container` doesn't match because the
    // class is on a sibling, not an ancestor. Fix: also tag the
    // markdown view's containerEl with `.forge-snippet` on file-open
    // so CSS targeting `.markdown-source-view.forge-snippet .metadata-
    // container` resolves correctly.
    this.registerEvent(
      this.app.workspace.on('file-open', (file) => { this.tagSnippetViews(file); })
    );
    // Also tag on layout-change since opening a new pane or splitting
    // a view doesn't fire file-open for the new pane's existing file.
    this.registerEvent(
      this.app.workspace.on('layout-change', () => { this.tagSnippetViews(null); })
    );

    // Single context-aware Forge entry point (constitution B9 / ribbon
    // spec). Dispatches by forge.toml state: absent → init wizard;
    // present-without-domains → legacy menu; declared → scoped action
    // menu. Distinct from the per-snippet Run button (generate+run).
    addQuietRibbonIcon(this, 'package', 'Forge', (evt: MouseEvent) => {
      openForgeAction(this.forgeHost(), evt);
    });

    // Menu-cleanup PR: the New-Snippet and Open-MoDa ribbon icons are
    // gone — the Forge `package` icon is the single ribbon entry point.
    // The corresponding palette commands stay registered below so power
    // users keep them via Cmd+P; reach New Snippet via the per-note
    // toolbar action.

    // Domain scoping (B9): only register the MoDa palette commands in
    // a vault that declares the "moda" domain (or declares none —
    // back-compat).
    await this.loadActiveDomains();

    // Two-vault Customize / Reset affordances on the file-menu (right-
    // click on a file in the explorer or its tab). Library discovery
    // is synchronous via libraryDirNames() — fresh on every menu open.
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file) => {
        if (file instanceof TFile) this.addTwoVaultMenuItems(menu, file);
      })
    );
    // v0.2.45: per-domain command registration extracted into a
    // helper so EditVaultDomainsModal.applyDiff can re-fire it when
    // a domain is added mid-session (without requiring a full
    // Obsidian quit + reopen).
    if (this.isDomainActive('moda')) {
      this.registerDomainCommands('moda');
    }

    // v0.2.58: B7.2 — intercept wikilink-clicks whose target is a
    // recognized Python builtin. Without this, canonical snippets
    // that reference `[[print]]`, `[[len]]`, etc. would pollute the
    // user's vault with stray `print.md`, `len.md`, etc. on every
    // click (Obsidian's default "create unresolved file" behavior).
    //
    // Coverage: document-level click capture matches both reading-
    // mode (<a class="internal-link">) and live-preview (<span
    // class="cm-hmd-internal-link">) renders via the closest()
    // walk. Source-mode raw `[[...]]` has no rendered link and is
    // an accepted gap. capture=true fires before Obsidian's
    // default handler, so preventDefault stops the file-creation.
    this.registerDomEvent(document, 'click', (evt: MouseEvent) => {
      const target = evt.target as Element | null;
      if (!target) return;
      const linkEl =
        target.closest('a.internal-link') as HTMLElement | null
        ?? target.closest('.cm-hmd-internal-link, .cm-link') as HTMLElement | null;
      if (!linkEl) return;
      // Extract link target. Reading mode carries it on data-href;
      // live preview spans use innerText — hence the `??` fallback.
      const raw =
        linkEl.getAttribute('data-href')
        ?? (linkEl as HTMLElement).innerText
        ?? '';
      const bareTarget = bareWikilinkTarget(raw);
      if (!isPythonBuiltin(bareTarget)) return;
      evt.preventDefault();
      evt.stopPropagation();
      this.notice(`'${bareTarget}' is a Python builtin — no Forge snippet to navigate to.`);
    }, { capture: true });

    // v0.2.18: keep the Pyodide-mounted user vault in sync with
    // direct editor edits. v0.2.17 fixed the writeGeneratedCode →
    // next-compute path, but smoke surfaced that a user editing
    // an English facet in the Obsidian editor + saving → clicking
    // Forge still hit a stale-inventory bug on the FIRST click
    // (α saw pre-edit English; second click worked because the
    // first click's writeGeneratedCode triggered the explicit
    // sync). This hook closes that gap.
    //
    // Obsidian throttles vault.on('modify') to roughly autosave
    // cadence (~1s post-keystroke) plus an immediate fire on
    // explicit Cmd-S. No app-side debounce needed for interactive
    // editing. shouldSkipForMemfsSync filters .obsidian/, .forge/,
    // .trash/, and non-markdown paths so the hook stays quiet on
    // workspace-state churn.
    //
    // Non-fatal try/catch matches v0.2.17's writeGeneratedCode
    // sync — a failed MEMFS push doesn't lose the user's edit
    // (still on disk), just leaves the registry temporarily stale.
    this.registerEvent(
      this.app.vault.on('modify', async (file) => {
        if (!(file instanceof TFile)) return;
        if (shouldSkipForMemfsSync(file.path)) return;
        try {
          const hostManager = getPyodideHost();
          if (!hostManager) return;
          const host = await hostManager.getInstance();
          const content = await this.app.vault.read(file);
          await host.syncUserVaultFile(file.path, content);
        } catch (e) {
          console.error(`onload (modify handler): MEMFS sync on modify failed for '${file.path}'`, e);
        }
      }),
    );

    // 2026-12-24-1286a (CCQA 1281 C1) — the same for a note that is NEW, has another name or is gone: the engine took its copy of the
    // vault when it started, and only an edit was passed on after that. `create` waits for the layout: Obsidian says it for every file
    // of the vault while it opens. An engine that has not started yet is not started for this: it reads the vault when it does.
    // Only in a score-first vault of the music edition (the prompt: the lean edition and other vaults stay as they are).
    const engineFollows = async (what: string, path: string, act: (host: PyodideHostInstance) => Promise<void>) => {
      if (EDITION !== 'music' || !messageDelivery.isScoreFirst() || shouldSkipForMemfsSync(path)) return;
      try {
        const hostManager = getPyodideHost();
        if (!hostManager || hostManager.isStarted?.() === false) return;
        await act(await hostManager.getInstance());
      } catch (e) {
        console.error(`onload (${what} handler): the engine was not told of '${path}'`, e);
      }
    };
    const engineLearns = (what: string, file: unknown) => file instanceof TFile
      ? engineFollows(what, file.path, async (host) => host.syncUserVaultFile(file.path, await this.app.vault.read(file)))
      : Promise.resolve();
    const engineForgets = (what: string, path: string) => engineFollows(what, path, (host) => host.forgetUserVaultFile(path));
    this.app.workspace.onLayoutReady(() => {
      this.registerEvent(this.app.vault.on('create', (file) => { void engineLearns('create', file); }));
    });
    this.registerEvent(this.app.vault.on('delete', (file) => { void engineForgets('delete', file.path); }));
    this.registerEvent(this.app.vault.on('rename', async (file, oldPath) => { await engineForgets('rename', oldPath); await engineLearns('rename', file); }));

    // v0.2.256 drain 2026-07-03-1200 — canonical_facet on hand-edit.
    // Fires on every modify; gated internally by
    // _programmaticWriteInFlight (skips plugin-owned writes) and
    // isV2Shape + type=action (skips non-Forge / V1 notes). Writes
    // canonical_facet via processFrontMatter when the drifted facet
    // differs from the stored value.
    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (!(file instanceof TFile)) return;
        if (shouldSkipForMemfsSync(file.path)) return;
        void this.maybeUpdateSourceFacet(file);
      }),
    );

    // Drain 2026-08-10-1900 — reactive typed-Lets inputs: stamper,
    // save trigger. Fires on every modify; internally gated by
    // _programmaticWriteInFlight (skips the stamper's own write —
    // see maybeStampTypedLetsInputs) + type/typed-Lets/bundled-dir
    // skip conditions.
    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (!(file instanceof TFile)) return;
        void this.maybeStampTypedLetsInputs(file);
      }),
    );

    // v0.2.260 drain 2026-07-03-1400 §3.1 — seed canonical_facet for
    // workspace-restored tabs. Obsidian fires file-open events for
    // restored tabs BEFORE plugin onload completes, so the modify /
    // file-open handlers miss them. onLayoutReady fires AFTER workspace
    // restoration completes, giving a reliable moment to sweep all
    // currently-open MarkdownViews.
    this.app.workspace.onLayoutReady(() => {
      void this.seedSourceFacetForOpenFiles();
    });

    this.addSettingTab(new ForgeSettingTab(this.app, this));

    // Drain 2026-08-27-0400 — Gate S. The hammer re-roll is a designed
    // feature; this is its undo. Decisions live in
    // restore-note-to-git-core.ts, wiring in restore-note-to-git.ts.
    this.addCommand({
      id: 'forge-restore-note-to-last-commit',
      name: 'Restore active note to last commit',
      callback: async () => { await restoreActiveNoteToLastCommit(this.app); },
    });

    this.addCommand({
      id: 'forge-restore-vault-to-last-commit',
      name: 'Restore ALL notes to last commit',
      callback: async () => { await restoreVaultToLastCommit(this.app); },
    });

    // beat_as_data Phase 0.5 (drain 2026-10-04-1200) — palette entry for the New Forge note dialog. The
    // dialog (ForgeSnippetModal) already existed, but was reachable ONLY from the per-note toolbar action
    // (and, until the menu cleanup 84ee2f9, a ribbon icon) — git history shows no palette command for it
    // ever existed, so it could not be started with no note open. This reaches the SAME flow from anywhere.
    // Obsidian prefixes the plugin name, so it shows as "Forge Actions: New Forge note". No ribbon icon,
    // deliberately: the menu cleanup made the Forge `package` icon the single ribbon entry point.
    this.addCommand({
      id: 'forge-new-note',
      name: 'New Forge note',
      callback: () => { void this.createNewSnippet(); },
    });

    this.addCommand({
      id: 'forge-toggle-edges-panel',
      name: 'Toggle edges panel',
      // 1155-91: not offered in a score-first vault (the view stays registered; every other vault is as it was).
      checkCallback: (checking: boolean) => {
        if (!headerActionShown('edges-toggle', messageDelivery.hasBeenScoreFirst())) return false;
        if (!checking) this.toggleEdgesView();
        return true;
      },
    });

    // CW-facet-headings-copyable (drain 2026-07-21-1515). Cmd-A + Cmd-C
    // in Obsidian's Live Preview strips `# Description` / `# Recipe` /
    // `# Python` heading source lines (built-in Markdown parser
    // decoration behavior, not a Forge view plugin). This command
    // bypasses the editor entirely: reads the active file's raw
    // markdown via the vault API and writes it to the clipboard.
    // Guaranteed byte-for-byte reproduction of the on-disk file.
    // CW-copy-source-raw-polish (drain 2026-07-23-1300) — renamed from
    // "Forge: Copy source (raw)" to "Forge: Copy note source with
    // headings" for better palette fuzzy-search. Users reach for this
    // when Cmd-C in Live Preview strips `# Description`/`# Recipe`/
    // `# Python` heading source lines; the new name matches their
    // mental model ("Cmd-C didn't grab my headings, I want a way to
    // copy WITH headings"). Command id kept as `forge-copy-source-raw`
    // so existing hotkey bindings + executeCommandById callers keep
    // working. Ribbon icon below invokes this same command.
    this.addCommand({
      id: 'forge-copy-source-raw',
      name: 'Copy note source with headings',
      callback: async () => {
        const file = this.app.workspace.getActiveFile();
        if (!file) {
          this.notice(prefixed('no active note to copy.'));
          return;
        }
        try {
          const raw = await this.app.vault.read(file);
          await navigator.clipboard.writeText(raw);
          this.notice(`Copied raw source of ${file.basename}.md to clipboard`);
        } catch (e) {
          console.error(prefixed('copy raw failed'), e);
          this.notice(prefixed('copy failed — see console.'));
        }
      },
    });

    // CW-copy-source-raw-polish (drain 2026-07-23-1300) — left-ribbon
    // affordance for the palette command above. Drain 2026-07-23-1100
    // HELD SHIP on native-Cmd-C interception (text/html clipboard-loss
    // + plugin-conflict risks). Ribbon icon closes the discoverability
    // gap without incurring those risks: users see the affordance
    // without knowing to open the palette. Icon `clipboard-copy` is
    // Lucide default in Obsidian. Delegates to executeCommandById so
    // command and ribbon share ONE behavior contract.
    addQuietRibbonIcon(this, 
      'clipboard-copy',
      'Copy note source with headings',
      async () => {
        await (this.app as any).commands.executeCommandById(
          'forge-copy-source-raw',
        );
      },
    );

    // v0.2.119 — Cmd-P escape hatch for v0.2.118's frontmatter hide.
    // v0.2.122 — same toggle now ALSO reveals/hides the
    // `# Dependencies` section per §2.2 option (a) (single mental
    // model). The class flipped (`forge-expanded`) is shared by
    // both CSS rule groups in styles.css.
    this.addCommand({
      id: 'forge-toggle-frontmatter',
      name: 'Toggle frontmatter + dependencies visibility (active snippet)',
      callback: () => { this.toggleFrontmatterVisibility(); },
    });

    // v0.2.139 — granular per-section toggles per v0339 §2.2. Each
    // is independent + persistent. State persisted via the same
    // expanded-state-core (v0.2.138) the "both" toggle uses.
    this.addCommand({
      id: 'forge-toggle-frontmatter-only',
      name: 'Toggle frontmatter only (active snippet)',
      callback: () => { this.toggleFrontmatterOnly(); },
    });

    this.addCommand({
      id: 'forge-toggle-dependencies-only',
      name: 'Toggle dependencies only (active snippet)',
      callback: () => { this.toggleDependenciesOnly(); },
    });

    this.addCommand({
      id: 'forge-sync-edges',
      name: 'Sync edges',
      callback: () => { this.syncEdgesForActive(); },
    });

    // Drain 2026-08-23-0900 — the registry probe. CCQA established
    // there is no eval surface in the plugin (the Pyodide instance is
    // private and attached to nothing), so a question about what the
    // registry holds could not be asked at all from a failing session.
    // A scoped read-only command answers it without giving the plugin
    // an eval hook: it runs one Python helper that reads live objects
    // and returns a plain dict.
    this.addCommand({
      id: 'dump-registry-inventory',
      name: 'Dump registry inventory (debug)',
      callback: () => { void this.dumpRegistryInventory(); },
    });

    // Drain 2026-08-22-2300 (plan F1) — the panel is permanent, so it
    // needs an opener that is not "run something and watch it appear".
    this.addCommand({
      id: 'open-forge-panel',
      name: 'Open Forge panel',
      callback: () => { void this.openForgePanelByGesture('command: Open Forge panel'); },
    });

    // 2026-11-03-1155-91: the "Forge log (N)" button is gone from the Score (1155-91); in a score-first vault this command is the one gesture to the panel (same helper as "Open Forge panel", which every vault has).
    this.addCommand({
      id: 'open-forge-log',
      name: 'Open Forge log',
      checkCallback: (checking: boolean) => {
        if (!messageDelivery.hasBeenScoreFirst()) return false;
        if (!checking) void this.openForgePanelByGesture('command: Open Forge log');
        return true;
      },
    });

    this.addCommand({
      id: 'forge-open-3d',
      name: 'Open 3D View',
      callback: async () => {
        // Drain 2026-08-28-0910 §3 — split rather than evict a sibling
        // Forge panel already in the right sidebar.
        const leaf = this.pickRightLeaf(THREE_VIEW_TYPE);
        await leaf.setViewState({ type: THREE_VIEW_TYPE, active: true });
        this.app.workspace.revealLeaf(leaf);
      },
    });

    // v0.2.244 drain 2026-07-03-0300 — palette cleanup:
    //   `forge-zap-line`, `forge-generate-only`,
    //   `forge-generate-recipe-from-description`,
    //   `forge-show-canonical-layer`, `forge-sync-english-from-python`,
    //   `forge-toggle-edit-mode` all retired.
    //
    // Rationale:
    // - zap-line: V1-era, no V2 use case.
    // - generate-only: superseded by canonical-forge (one pass).
    // - generate-recipe-from-description: same as generate-only under
    //   the Recipe dialect; canonical-forge covers it.
    // - show-canonical-layer: v11.4 tri-state visibility surfaces
    //   the "— source" suffix directly in the note.
    // - sync-english-from-python: V1 vocabulary (English facet retired).
    // - toggle-edit-mode: engineer-mode retired for vault notes per
    //   S10 v11.2; toggle is a no-op or state-corruption risk.
    //
    // showSourceLayer() method retained (status-bar consumer).
    // generate() method retained (used internally by forge-click).
    // Handlers with no other callers deleted below.

    // v0.2.196 — explicit lock commands retired. Implicit 3-layer
    // state machine (description / recipe / python +
    // facet-hash-core.whichLayerIsSource) supersedes them.

    // v0.2.239 — Constitution V2a v11.3 S9 uniform-visibility contract.
    // `forge-toggle-python-visibility` retired: Python is now always
    // visible + editable. Stale facets communicate via title suffix +
    // grayscale dimming (facet-state-view-plugin, v0.2.243 → v11.4
    // tri-state).

    // v0.2.41: right-click a wikilink in a snippet body → freeze /
    // unfreeze the edge directly, no modal. Bypasses the modal-typing
    // UX that surfaced its first real failure as the URGENT
    // 2026-06-03-0000 freeze-capture bug. Caller is the current file's
    // basename; callee is the wikilink target; both auto-qualify via
    // _forge_set_edge_state (v0.2.40). Decision logic lives in the
    // pure-core wikilink-freeze-menu-core helper for testability.
    //
    // v0.2.43: editor.getCursor() returns the editor's LAST cursor
    // position, not the right-click position. In live preview (Obsidian's
    // default mode), right-clicking on a rendered wikilink doesn't move
    // the cursor — so findWikilinkAtCursor ran against the wrong line
    // and silently returned null. Fix: capture the contextmenu event's
    // DOM coordinates via a document.body listener (capture phase, runs
    // before editor-menu), translate to a document offset via
    // CodeMirror's posAtCoords, store on the plugin instance, consume in
    // the editor-menu handler. The DOM-walking rule, inlined here
    // because the module that used to document it (edges-hover.ts) was
    // deleted at drain 2026-08-25-0150: reading mode renders wikilinks
    // as `a.internal-link`, live preview as
    // `span.cm-hmd-internal-link`, and source mode shows raw `[[...]]`
    // with no DOM hook at all — that last one is an accepted gap.
    let lastContextmenuPos: { line: number; ch: number } | null = null;
    const contextmenuHandler = (ev: MouseEvent) => {
      lastContextmenuPos = null;
      const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (!activeView) return;
      // Per v0.2.83's spike: `editor.cm` returns the underlying CM6
      // EditorView — not part of Obsidian's public `Editor` interface,
      // hence the structural cast rather than a real subtype.
      const cm = (activeView.editor as unknown as { cm?: EditorView }).cm;
      if (!cm) return;
      const offset = cm.posAtCoords({ x: ev.clientX, y: ev.clientY }, false);
      if (typeof offset !== 'number' || offset < 0) return;
      lastContextmenuPos = activeView.editor.offsetToPos(offset);
    };
    document.body.addEventListener('contextmenu', contextmenuHandler, true);
    this.register(() => {
      document.body.removeEventListener('contextmenu', contextmenuHandler, true);
    });

    this.registerEvent(
      this.app.workspace.on('editor-menu', (menu, editor, info: any) => {
        const file = info?.file;
        if (!(file instanceof TFile) || file.extension !== 'md') return;
        // v0.2.43: prefer the right-click-derived position over the
        // editor's last cursor position (which is wrong in live preview).
        const cursor = lastContextmenuPos ?? editor.getCursor();
        const lineText = editor.getLine(cursor.line);
        const target = findWikilinkAtCursor(lineText, cursor.ch);
        if (target === null) return;

        // Build a SnippetRegistryLike on top of Obsidian's metadata
        // cache. Returns the resolved file's basename for known
        // snippets, null otherwise. The auto-qualify in
        // _forge_set_edge_state (v0.2.40) translates basenames to
        // qualified IDs Python-side, so we don't need to construct
        // qualified strings here.
        const registry: SnippetRegistryLikeMulti = {
          qualifyBareId: (bareId: string): string | null => {
            const resolved = this.app.metadataCache.getFirstLinkpathDest(
              bareId, file.path,
            );
            if (!resolved) return null;
            const fm = this.app.metadataCache.getFileCache(resolved)?.frontmatter;
            if (!fm) return null;
            const t = (fm as any).type;
            if (t !== 'action' && t !== 'data' && t !== 'snapshot') return null;
            return resolved.basename;
          },
          // v0.2.84 Item B — walk every markdown file with matching
          // basename. Filter to snippet types. Returns ALL qualified
          // candidates (basenames) — engine-side _forge_qualify_snippet_id
          // does the further bare→qualified routing per file.
          qualifyBareIdAll: (bareId: string): string[] => {
            // v0.2.135 — basename audit (v0334 §1.2): safe-by-design.
            // This loop's PURPOSE is to find cross-domain basename
            // collisions so the multi-match menu can offer all
            // candidates. The engine handles disambiguation downstream.
            // The v0.2.104 unsafe-basename pattern doesn't apply here.
            const out: string[] = [];
            for (const f of this.app.vault.getMarkdownFiles()) {
              if (f.basename !== bareId) continue;
              const fmm = this.app.metadataCache.getFileCache(f)?.frontmatter;
              if (!fmm) continue;
              const t = (fmm as any).type;
              if (t !== 'action' && t !== 'data' && t !== 'snapshot') continue;
              out.push(f.basename);
            }
            return out;
          },
        };

        // v0.2.84 — try the multi-match decision first. If single
        // match, falls through to the legacy single-callee path so
        // the existing menu copy stays identical for the dominant
        // case. Only multi-match adds per-candidate menu items.
        const multi = decideWikilinkFreezeMenuMulti(
          file.basename, target, registry);
        if (!multi.showMenu) return;
        const caller = multi.caller as string;
        const callees = multi.callees as string[];
        // Single-match: render one item exactly as v0.2.83 did.
        // Multi-match: render N items, each labeled with its qualified
        // target (e.g. "Forge: Freeze edge song → forge-music/blues/chorus").

        const fireFreezeForCallee = async (
          state: 'frozen' | 'live', targetCallee: string,
        ) => {
          const vaultPath = (this.app.vault.adapter as FileSystemAdapter).getBasePath();
          const verb = state === 'frozen' ? 'freeze' : 'unfreeze';
          try {
            const res = await freezeEdge(
              ENGINE_URL, vaultPath, caller, targetCallee, state,
            );
            if (res.status === 200) {
              this.notice(`${NOTICE_PREFIX}${verb}d ${caller} → ${targetCallee}`);
            } else if (res.status === 404) {
              this.notice(
                `${NOTICE_PREFIX}no snapshot for ${caller} → ${targetCallee}. ` +
                `Forge-click ${caller} once to capture it.`,
              );
            } else {
              const detail = res.json?.detail ?? `HTTP ${res.status}`;
              this.notice(`${NOTICE_PREFIX}${verb} failed — ${detail}`);
            }
          } catch (e) {
            console.error(`Forge ${verb} error:`, e);
            this.notice(`${NOTICE_PREFIX}${verb} failed — check console.`);
          }
        };

        // v0.2.44: state-aware items. v0.2.84 — for multi-match, query
        // state per candidate so each item's enabled-state is accurate.
        const hostManager = getPyodideHost();
        const host = hostManager?.tryGetInstance();

        for (const targetCallee of callees) {
          const state: 'frozen' | 'live' | 'no-snapshot' | null =
            host ? host.readSnapshotStateSync(caller, targetCallee) : null;
          const freezeDisabled = state === 'frozen';
          const unfreezeDisabled = state !== 'frozen';
          menu.addItem((item) => {
            item.setTitle(`${NOTICE_PREFIX}Freeze edge ${caller} → ${targetCallee}`)
              .setIcon('snowflake')
              .setDisabled(freezeDisabled)
              .onClick(() => { void fireFreezeForCallee('frozen', targetCallee); });
          });
          menu.addItem((item) => {
            item.setTitle(`${NOTICE_PREFIX}Unfreeze edge ${caller} → ${targetCallee}`)
              .setIcon('flame')
              .setDisabled(unfreezeDisabled)
              .onClick(() => { void fireFreezeForCallee('live', targetCallee); });
          });
        }
      }),
    );

    this.addCommand({
      id: 'forge-freeze-edge',
      name: 'Freeze edge',
      callback: () => { this.openFreezeModal('frozen'); },
    });

    this.addCommand({
      id: 'forge-unfreeze-edge',
      name: 'Unfreeze edge',
      callback: () => { this.openFreezeModal('live'); },
    });

    // v0.2.221 — manual reset path for bundled library notes.
    // runFirstRunCheck only re-extracts on first install or on
    // forge.toml version drift. Cohort who hand-edited a library note
    // and wants to discard their edits had no clean UX path; the
    // workaround was `rm -rf ~/<vault>/<library>` + relaunch
    // (destructive, no confirmation). This command opens a modal
    // picker with a destructive-action warning; on confirm, edited-
    // locally files go to system trash (recoverable via
    // trashForensicShadow) and the bundled-canonical content is
    // re-copied. User-authored notes inside the library subdir are
    // preserved.
    this.addCommand({
      id: 'forge-re-extract-bundled-vault',
      name: 'Re-extract bundled library vault (overwrites local edits)',
      callback: () => { void this.openReExtractBundledVaultModal(); },
    });

    await runFirstRunCheck(this.app, this.manifest.dir);

    // v0.2.8: ensureServerRunning() was called here in pre-V1 builds
    // to auto-spawn uvicorn from a hardcoded venv path. Pyodide makes
    // that obsolete — the plugin never starts an engine subprocess.
    // Local-uvicorn dev workflows manage their own server lifecycle.

    // v0.2.7: one-shot welcome notice. Persists `seenWelcome` so the
    // notice fires exactly once per (vault, plugin install) pair.
    // Migrating users from v0.2.6 → v0.2.7 also see it once because
    // the field doesn't exist in their data.json and Object.assign in
    // loadSettings preserves the DEFAULT_SETTINGS false. The token-
    // status branch handles both first-install paths cleanly.
    if (!this.settings.seenWelcome) {
      const hasToken = !!this.settings.transpileServiceToken?.trim();
      // 10-second timeout (vs Obsidian's 5s default) because closed-
      // beta students may be mid-other-task when Obsidian finishes
      // loading; 5s is too easy to miss.
      // 2026-12-30-1335 (CCQA card 10): onload runs before the workspace is laid out, so there was no right side to open the panel in
      // (a TypeError in getRightLeaf), the welcome was dropped, and it still counted as seen: nobody ever read it on a true first start.
      this.app.workspace.onLayoutReady(async () => {
        this.notice(welcomeMessage(hasToken), 10000);
        this.settings.seenWelcome = true;
        await this.saveSettings();
      });
    }

    // Drain 2030 — auto-connect on plugin onload. Before this fix, a
    // fresh reload left the plugin with no vault-engine binding, so
    // Sync edges + every dependent flow 400'd on `vault not connected`
    // until the user manually triggered a compute path that happened
    // to call connectVault. Fire-and-forget here so onload() returns
    // fast; the helper handles retry + user-visible failure signal.
    void this._autoConnectOnLoad().catch(e => {
      console.error('Forge auto-connect: unexpected error in retry helper', e);
    });
  }

  /** Drain 2030 — retry `/connect` up to 3× with a 1s gap so a slightly-
   *  late engine (uvicorn still warming when Obsidian mounts the plugin)
   *  still gets picked up without making the user wait > ~3s wall-clock
   *  before the failure notice. On success: one info line to the Forge
   *  Output panel. On terminal failure: a red notice + full error dump
   *  in the panel. Never throws. */
  public async _autoConnectOnLoad(): Promise<void> {
    const serverUrl = ENGINE_URL;
    const vaultPath = (this.app.vault.adapter as FileSystemAdapter).getBasePath();
    // Drain 2026-10-22-1930 — start-up never contacts the HTTP engine (`serverUrl`). With the in-process engine wired the connect below is local; with none wired (a dev workflow
    // against a hand-run uvicorn) there is nothing to connect locally, and the HTTP engine is contacted lazily, by the first operation that needs it (computeSnippetWithArgs
    // calls connectVault before every compute, and a refused engine is its own "Connect failed" notice there).
    if (!hasInProcessEngine()) {
      console.info(`Forge: no in-process engine wired; ${serverUrl} is contacted only when an operation needs it.`);
      return;
    }
    const result = await connectWithRetry(
      () => connectVault(serverUrl, vaultPath),
      { maxAttempts: 3, backoffMs: 1000 },
    );
    if (result.ok) {
      // Cache the inventory so downstream compute paths can skip the
      // in-line connect round-trip on first use.
      this.snippetInventory = result.value?.snippets ?? {};
      void this.forgeOutput(computeAutoConnectBanner({ attempts: result.attempts }).message, 'success');
    } else {
      const detail = result.error instanceof Error
        ? result.error.message
        : String(result.error);
      const failure = computeAutoConnectFailureBanner(result.attempts, detail);
      // Terminal failure — surface via notice() (routes red through
      // forgeOutput because the message contains "failed").
      this.notice(failure.notice);
      void this.forgeOutput(failure.panel, 'error');
    }
  }

  async onunload() {
    // v0.2.7: reset the once-per-session b7-sync explainer flag so a
    // Cmd-R / disable-enable cycle re-fires the info line. The class
    // is also re-instantiated on plugin reload (which would reset the
    // field via the class-field initializer anyway), but the explicit
    // reset here documents the intent + protects against any future
    // pattern where Obsidian reuses the instance.
    this.b7SyncSkippedLogged = false;
    // v0.2.9: same once-per-session reset semantics for the Python-
    // mode discoverability Notice.
    this.pythonModeNoticeShown = false;
    // 2026-12-15-1157: a widget-state change still waiting for its one-second save is written now (a disable or a reload right after a click must not lose it)
    if (this.widgetStateSaveTimer !== undefined) { window.clearTimeout(this.widgetStateSaveTimer); this.widgetStateSaveTimer = undefined; await this.saveSettings(); }
    installWidgetStateStore(null);
  }

  async loadSettings() {
    // 2026-11-18 (R1): the composer position switch (bottom | right) is gone (a wide tab is two columns by itself): an old `dialogDock` value is dropped silently, no notice
    const saved = withoutDialogDock((await this.loadData()) as Record<string, unknown> | null);
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved.data);
    if (saved.changed) void this.saveSettings();
  }

  /** 2026-11-13-1214: the dialog's history is saved at most once a second (every message would otherwise rewrite data.json). */
  private dialogSaveTimer: number | undefined;
  saveDialogSoon(): void {
    if (this.dialogSaveTimer !== undefined) window.clearTimeout(this.dialogSaveTimer);
    this.dialogSaveTimer = window.setTimeout(() => { this.dialogSaveTimer = undefined; void this.saveSettings(); }, 1000);
  }

  /** 2026-12-15-1157: widget state is saved at most once a second (a held-position click would otherwise rewrite data.json each time). */
  private widgetStateSaveTimer: number | undefined;
  saveWidgetStateSoon(): void {
    if (this.widgetStateSaveTimer !== undefined) window.clearTimeout(this.widgetStateSaveTimer);
    this.widgetStateSaveTimer = window.setTimeout(() => { this.widgetStateSaveTimer = undefined; void this.saveSettings(); }, 1000);
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /** Header actions of every open markdown view (drain 2026-10-09-2200). A restored tab can become a usable MarkdownView after the last
   *  `layout-change` of a cold start, and the old code only ever looked at the ACTIVE view at the moment an event happened; this walks every
   *  loaded markdown leaf (a still-deferred leaf is skipped and picked up by the next event) and is idempotent per view. */
  private syncAllHeaderActions(): void {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const v = leaf.view;
      if (v instanceof MarkdownView) this.syncButtons(v);
    }
  }

  /** What each markdown view's header was last built for (note path + frontmatter type); see header-sync-core.ts. */
  private headerSignatures = new WeakMap<MarkdownView, string>();

  syncButtons(target?: MarkdownView) {
    const view = target ?? this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) return;
    this.syncShadowMarker(view);

    // Idempotent: skip when this view's header already carries OUR actions and was built for this note + type. Extra triggers (the cold-start
    // events subscribed in onload) therefore cost nothing and can never duplicate or flicker the header.
    {
      const fmNow = view.file ? this.app.metadataCache.getFileCache(view.file)?.frontmatter : undefined;
      const sig = headerSignature(view.file?.path, fmNow?.type, messageDelivery.hasBeenScoreFirst());
      const present = view.containerEl.querySelector(`.${RESTORE_BTN_CLASS}`) !== null;
      if (!needsHeaderSync({ signature: sig, lastSignature: this.headerSignatures.get(view), actionsPresent: present })) return;
      this.headerSignatures.set(view, sig);
    }

    // Remove any stale Forge buttons from a previous plugin load before adding fresh ones.
    // RUN_BTN_CLASS / HAMMER_BTN_CLASS / LOCK_BTN_CLASS are listed so users still get
    // their predecessors swept after the Run+Generate→Forge and lock→edit-mode
    // refactors.
    view.containerEl.querySelectorAll(
      `.${SNIPPET_BTN_CLASS}, .${RUN_BTN_CLASS}, .${HAMMER_BTN_CLASS}, .${EDGES_BTN_CLASS}, .${FORGE_BTN_CLASS}, .${LOCK_BTN_CLASS}, .forge-chips-btn, .forge-dag-btn, .${RESTORE_BTN_CLASS}`
    ).forEach(el => el.remove());

    // Hoisted frontmatter lookup: one source of truth for the edges and Forge-button gates below.
    const fm = view.file
      ? this.app.metadataCache.getFileCache(view.file)?.frontmatter
      : undefined;

    // Order matters: Obsidian's view.addAction PREPENDS — the most
    // recently added action renders leftmost. So to get the visual
    // left-to-right order [Forge, New Snippet, edges, restore]
    // we add them in REVERSE: restore first, then edges,
    // New Snippet, and Forge LAST so it lands at the far left.
    // Drain 2026-08-28-0900 — surface the existing "Restore active note
    // to last commit" command as a toolbar button. Driver
    // R1: the mechanism already existed (drain 2026-08-27-0200/0400) but
    // was hidden behind Cmd/Ctrl-P.
    //
    // Calls the SAME restore-to-git function the command palette entry
    // calls, directly, rather than re-implementing any of its logic.
    // That function already: shells `git status`, shows a ConfirmModal
    // naming what is lost
    // (describeRestore), refuses an untracked note with a Notice, and
    // refuses a no-op note ("already matches the last commit") with a
    // Notice. A new entry point, not new behavior.
    //
    // UNGATED by file type, matching the underlying command (which has
    // no type restriction) and the New-action-note button below —
    // restore-to-git is a general safety net, not a snippet-authoring
    // action like edges/Forge.
    //
    // Deliberately NOT gated on git status here. syncButtons() fires on
    // every layout-change / editor-change event; shelling `git status`
    // synchronously on every render would be a new, unprecedented cost
    // in a function where every other gate reads cached frontmatter
    // only. The command's own git call already reports "nothing to
    // restore" via Notice when clicked on a clean note — reused as-is
    // rather than duplicated here as a disabled-state precheck.
    const restoreBtn = addHeaderAction(view, 
      'history', 'Restore to last commit',
      () => { void restoreActiveNoteToLastCommit(this.app); });
    restoreBtn.addClass(RESTORE_BTN_CLASS);
    // v0.2.77 — gate the edges panel toggle on snippet-ness. Edges
    // are inherently per-snippet (caller→callee dependency graph);
    // toggling the edges panel from a plain note is meaningless.
    if (edgesToggleShouldShow({ type: typeof fm?.type === 'string' ? fm.type : undefined }) && headerActionShown('edges-toggle', messageDelivery.hasBeenScoreFirst())) {   // 1155-91: not in a score-first vault
      const edgesBtn = addHeaderAction(view, 'network', 'Show or hide the edges panel', () => { this.toggleEdgesView(); });
      edgesBtn.addClass(EDGES_BTN_CLASS);
    }

    const snippetBtn = addHeaderAction(view, 'file-plus', 'Make a new Forge note', () => { this.createNewSnippet(); });
    snippetBtn.addClass(SNIPPET_BTN_CLASS);

    // v0.2.77 — Forge button only on snippet files (type: action|data).
    // Phase 5c (2026-10-07): `type: data` removed from this gate — see forge-button-gate-core.ts.
    // Pre-v0.2.77 the button appeared on every markdown file; clicking
    // on a non-snippet (e.g. forge-tutorial/01-hello/Hello.md lesson
    // note) errored with no helpful feedback. Gate via the pure-core
    // predicate so non-snippet notes show no Forge button at all.
    // Added last → prepended first → leftmost (when shown).
    if (forgeButtonShouldShow({ type: typeof fm?.type === 'string' ? fm.type : undefined })) {
      // CW-plugin-icon-forge-flame-to-play-triangle (drain 2026-07-28-0900):
      // swap the primary Forge button icon from Lucide `flame` to `play`
      // (triangle). Universal "execute this" affordance — matches
      // Jupyter / VS Code / media players.
      // CW-plugin-forge-button-hover-forge-to-run (drain 2026-07-28-1600):
      // swapped the hover verb to 'Run' so the tooltip matched the
      // play-triangle glyph.
      //
      // Drain 2026-08-25-2100 (plan F4) REVERSES both, because the
      // button's job changed. It no longer executes — it derives the
      // facets and hands you a primed panel. A play triangle promising
      // "execute this" over a button that builds is the wrong promise,
      // so the glyph goes back to a making gesture (`hammer`) and the
      // verb to `Forge this note`. Running is the panel's Run button,
      // and only that.
      const forgeBtn = addHeaderAction(view, 'hammer', 'Forge this note', () => {
        // v0.2.218 — wrap with status-bar spinner. 200ms grace so
        // fast snippets don't flash.
        const op = () => this.forgeSnippet();
        if (this.spinner) {
          // F4 — the verb follows the button. "running" over a gesture
          // that no longer runs is the same wrong promise as the play
          // triangle was.
          void this.spinner.wrapImmediate(prefixed('🔨 forging …'), op);
        } else {
          void op();
        }
      });
      forgeBtn.addClass(FORGE_BTN_CLASS);
    }
  }

  // v0.2.102 — markDriftAsync removed alongside locked_english_hash.
  // The drift indicator (toolbar button .is-drifted state) was already
  // dead code (no callers since the v0.2.79 ribbon button removal);
  // removing the body avoids confusion and the sha256Hex helper.

  /** v0.2.83 (from v0.2.80 prompt §3.3 + §3.5) — drift-aware
   *  edit_mode writer shared between the command-palette toggle path
   *  AND the new facet-mutex gesture path. Maintains B8 contract
   *  (`locked_english_hash` drift baseline).
   *
   *  §3.5 palette guard: when the caller wants `python` mode but the
   *  snippet has no `# Python` heading on disk (slot-free canonical
   *  that hasn't been transpiled yet), no-op + show an explanatory
   *  Notice instead of promising editability of nothing. Preferred
   *  path (a) per the prompt — does NOT auto-create a Python stub
   *  (that would risk stale-cache on user edits).
   */
  /** v0.2.84 — host adapter the facet-mutex ViewPlugin calls back
   *  into. Returns null when no active markdown snippet is in focus,
   *  in which case the ViewPlugin no-ops cleanly. */
  private facetMutexHost(): FacetMutexHost {
    return {
      app: this.app,
      getActiveSnippet: () => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) return null;
        const fm = this.app.metadataCache.getFileCache(view.file)?.frontmatter;
        const t = typeof fm?.type === 'string' ? fm.type : undefined;
        if (t !== 'action' && t !== 'data') return null;
        const mode = getEditMode(fm) ?? 'english';
        return { file: view.file, mode: mode as 'english' | 'python' };
      },
      setEditModeForFile: (file, newMode) =>
        this.setEditModeForFile(file, newMode),
    };
  }

  /** v0.2.102 — host adapter for the frontmatter-fold ViewPlugin.
   *  Returns the active snippet file (action/data) for fold-eligibility;
   *  null otherwise. Plain notes pass-through. */
  private frontmatterFoldHost(): FrontmatterFoldHost {
    return {
      app: this.app,
      getActiveSnippetForFold: () => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) return null;
        const fm = this.app.metadataCache.getFileCache(view.file)?.frontmatter;
        const t = typeof fm?.type === 'string' ? fm.type : undefined;
        if (t !== 'action' && t !== 'data') return null;
        return { file: view.file };
      },
    };
  }

  public async setEditModeForFile(
    file: TFile, newMode: 'english' | 'python',
  ): Promise<void> {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (fm?.type !== 'action') {
      this.notice('Edit mode is only meaningful for action snippets.');
      return;
    }

    if (newMode === 'english') {
      // v0.2.90 — invalidate the english_hash cache when leaving
      // python mode. While in python mode the user may have hand-
      // edited `# Python`; switching back to english mode means
      // english is the source of truth again. Without this, the
      // engine's cache contract (english_hash matches current English
      // → return existing `# Python` verbatim) would return the user's
      // python-mode edits as if they were the canonical transpilation
      // — Forge-clicking from english mode wouldn't overwrite them.
      // Deleting english_hash forces a cache miss → re-transpile on
      // the next Forge-click. For canonical slot-bearing snippets
      // this triggers a /resolve-slot roundtrip, but server-side
      // resolution cache keeps it fast.
      await this.guardedProcessFrontMatter(file, (fm: any) => {
        delete fm.edit_mode;
        delete fm.locked;                  // legacy alias — clean up while we're here
        delete fm.locked_english_hash;     // v0.2.102: retired field; clean up old vaults
        delete fm.english_hash;            // v0.2.90: invalidate cache on transition to english
      });
      this.notice(`${NOTICE_PREFIX}${file.basename} → English mode`);
      this.syncButtons();
      return;
    }

    // newMode === 'python'
    // §3.5 guard: refuse to flip to python mode when there's no
    // # Python heading at all. The palette toggle USED to promise
    // "Python is now editable" even on slot-free canonical snippets
    // where no Python facet existed (v0.2.79 smoke Step 5 UX bug).
    // We check heading PRESENCE (not just content) — a heading with
    // empty body is still editable; a missing heading isn't.
    const content = await this.app.vault.read(file);
    if (!/^#{1,6}\s+python\s*$/im.test(content)) {
      this.notice(
        `${NOTICE_PREFIX}'${file.basename}' has no Python facet (slot-free ` +
        `canonical). Add slots and Forge-run to generate one, or ` +
        `stay in English mode.`,
        8000,
      );
      return;
    }

    // v0.2.102 — locked_english_hash retired. v0.2.90's cache
    // invalidation (delete english_hash on transition to english)
    // substitutes for drift detection: next Forge-click re-transpiles
    // and overwrites Python, so an in-place Python edit is preserved
    // until the user toggles back to english + Forges. We previously
    // wrote a snapshot here for a defunct drift ribbon button (v0.2.79
    // removed); the field is dead weight now.
    await this.guardedProcessFrontMatter(file, (fm: any) => {
      fm.edit_mode = 'python';
      delete fm.locked;                  // migrate off the legacy field
      delete fm.locked_english_hash;     // retired field; clean up
    });
    this.notice(`${NOTICE_PREFIX}${file.basename} → Python mode`);
    // v0.2.9: discoverability nudge. The unlock affordances (toolbar
    // pencil, Cmd+P entry, right-click) were too easy to miss in
    // closed-beta smoke. Fire a longer explainer Notice the first
    // time the user enters Python mode this session.
    if (!this.pythonModeNoticeShown) {
      this.notice(
        'Python facet is now editable. To switch back, click the '
        + 'pencil icon in the toolbar, use Cmd+P → '
        + '"Forge: Toggle Python/English editing mode", or right-click '
        + 'the file.',
        12000,
      );
      this.pythonModeNoticeShown = true;
    }
    this.syncButtons();
  }


  // Rewrite leading-tab indentation in the snippet's Python facet to 4-
  // space indentation. Triggered from the modify-event hook on a long
  // debounce so it only fires after the user pauses. No-op exits early
  // when sanitizePythonFacet finds nothing to change, so the modify
  // event our own write fires doesn't recurse.
  private async sanitizePythonTabs(file: TFile) {
    let writtenContent: string | null = null;
    try {
      await this.app.vault.process(file, (content) => {
        const sanitized = sanitizePythonFacet(content);
        if (sanitized === content) return content;
        writtenContent = sanitized;
        return sanitized;
      });
    } catch (e) {
      console.error('sanitizePythonTabs: write failed', e);
      return;
    }
    if (writtenContent === null) return;
    // Drain 2026-08-05-1200 — this rewrites the PYTHON FACET on disk and
    // must tell MEMFS, or the executor runs the pre-sanitize body.
    //
    // Every other body-mutating write in this file syncs; this one and
    // the v11.3 backfill did not, which is the whole of the bug this
    // drain chased. The failure is invisible at the write: disk is
    // correct, the editor is correct, and only the executor — which
    // reads MEMFS through the snippet registry — sees the old bytes.
    await this.syncMemfsAfterBodyWrite(file, writtenContent, 'sanitizePythonTabs');
    // Same setViewData dance as the pre-v0.2.250 english-sync path:
    // vault.process's saving=true gate keeps the open editor from
    // auto-reloading, so push the rewritten content into the active
    // view explicitly.
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (view?.file?.path === file.path) {
      view.setViewData(writtenContent, false);
    }
  }

  /** Push a just-written note body into Pyodide's MEMFS + snippet
   *  registry. Drain 2026-08-05-1200.
   *
   *  Disk is not the executor's source of truth — the registry is, and
   *  it is fed from MEMFS. A body write that skips this leaves the two
   *  disagreeing, and nothing reports it: the note looks right in
   *  Obsidian and runs as its previous self.
   *
   *  Non-fatal by design, matching the writeGeneratedCode sync it was
   *  extracted to mirror. A failed sync means stale execution, which is
   *  bad; a thrown exception here would abandon the rest of the write's
   *  follow-up work, which is worse. Logged with the call site so a
   *  stale-execution report can be traced to the path that caused it.
   */
  private async syncMemfsAfterBodyWrite(
    file: TFile,
    body: string,
    site: string,
  ): Promise<void> {
    try {
      const hostManager = getPyodideHost();
      if (!hostManager) return;
      const host = await hostManager.getInstance();
      await host.syncUserVaultFile(file.path, body);
    } catch (e) {
      console.error(
        `${site}: MEMFS sync after body write failed for '${file.path}' — `
        + 'the executor may run a stale copy of this note',
        e,
      );
    }
  }

  private async createNewSnippet() {
    // Fetch content_types from /connect so the modal's data-snippet dropdown
    // stays in sync with the backend's deserialize_from_wire registry. If the
    // call fails (server offline, older backend), the modal falls back to a
    // hardcoded list — creation still works.
    const vaultPath = (this.app.vault.adapter as FileSystemAdapter).getBasePath();
    let contentTypes: string[] | undefined;
    try {
      const connectRes = await connectVault(ENGINE_URL, vaultPath);
      this.snippetInventory = connectRes?.snippets ?? {};
      contentTypes = connectRes?.content_types;
    } catch (e) {
      console.error('createNewSnippet: connect failed before opening New Snippet modal; falling back to default content_types', e);
    }
    new ForgeSnippetModal(this.app, contentTypes, {
      // Drain 2026-10-20-1700 — a rhythm note the dialog just made opens in the Beat Box, in the tab it was opened in.
      openRhythmNote: (file, leaf) => this.rhythmEdit?.openRhythmNote(file, leaf) ?? Promise.resolve(),
    }).open();
  }

  // Adapter handed to the Forge ribbon action module so it never has to
  // import this class (avoids a cycle). Closes over `this`, so the
  // private openModaView / loadActiveDomains stay
  // private to the plugin while still reachable from the action UI.
  private forgeHost(): ForgeHost {
    return {
      app: this.app,
      pluginDir: this.manifest.dir,
      serverUrlOf: () => ENGINE_URL,
      vaultPathOf: () => (this.app.vault.adapter as FileSystemAdapter).getBasePath(),
      reloadActiveDomains: () => this.loadActiveDomains(),
      openModaView: () => { this.openModaView(); },
      // v0.2.45: domain-activation plumbing for EditVaultDomainsModal.
      currentActiveDomains: () => this.currentActiveDomains(),
      registerDomainCommands: (domain: string) => { this.registerDomainCommands(domain); },
    };
  }

  // Read the vault's forge.toml `domains` once at load (constitution
  // B9). Obsidian is one-vault-per-window, so there's no in-session
  // vault switch to react to — a forge.toml change is picked up on the
  // next plugin reload. Minimal hand-parse (forge.toml is tiny and the
  // engine owns the authoritative parse); any miss falls back to
  // null = "all domains" so we never hide commands by accident.
  private async loadActiveDomains() {
    // Absent forge.toml is the common case for student vaults that
    // haven't run `${NOTICE_PREFIX}install` — silent fall-through to back-compat
    // "all domains" without alarming Console noise. Distinguish from
    // "present but unreadable" below, which IS a real error worth logging.
    if (!(await this.app.vault.adapter.exists('forge.toml'))) {
      this.activeDomains = null;
      return;
    }
    try {
      const raw = await this.app.vault.adapter.read('forge.toml');
      // Match `domains = [ ... ]` (single- or multi-line array body).
      const m = raw.match(/^\s*domains\s*=\s*\[([\s\S]*?)\]/m);
      if (!m) {
        this.activeDomains = null; // field absent → back-compat "all"
        return;
      }
      const names = Array.from(m[1].matchAll(/["']([^"']+)["']/g)).map(x => x[1]);
      this.activeDomains = new Set(names); // possibly empty = core-only
    } catch (e) {
      // forge.toml present but read/parse failed → real error.
      console.error('loadActiveDomains: could not read forge.toml domains; registering all commands', e);
      this.activeDomains = null;
    }
  }

  // null (no declaration / unreadable) → every domain is "active"
  // (back-compat). Otherwise active iff the declared set contains it.
  private isDomainActive(domain: string): boolean {
    return this.activeDomains === null || this.activeDomains.has(domain);
  }

  // v0.2.45: snapshot of the current active-domain set (or null for
  // back-compat all-active). Returns a copy so the caller doesn't see
  // mutation from a subsequent reloadActiveDomains call.
  public currentActiveDomains(): Set<string> | null {
    return this.activeDomains === null ? null : new Set(this.activeDomains);
  }

  // v0.2.45: register the command-palette entries for a given domain.
  // Called from onload (for each domain active at boot) AND from
  // EditVaultDomainsModal.applyDiff (for each newly-added domain).
  // Obsidian's addCommand is idempotent on duplicate id (latest call
  // wins), so re-firing for an already-registered domain is safe.
  public registerDomainCommands(_domain: string): void {
    // v0.2.240 drain 2026-07-02-2330: `forge-step-moda` retired per
    // driver override of the 2030 push-back. `forge-open-moda`
    // previously retired in v0.2.236 (drain 2030). No moda commands
    // remain. Cohort loses the Step capability entirely; if that
    // becomes friction, add a Step button in the moda iframe control
    // bar as a separate drain.
    //
    // music has no commands today; flag DOMAIN_INVENTORY in
    // src/domain-activation-core.ts when music commands ship and add
    // the branch here.
  }

  // ------ Two-vault refactor: library subdir discovery + shadow helpers ------

  // Walk Obsidian's in-memory file index for top-level folders that
  // contain a forge.toml — those are library vaults installed under
  // this user vault (per A5.1). Synchronous, always reflects current
  // state. Called from isShadowedFile / libraryFileInfo on each menu
  // open / editor marker refresh, so the affordances appear
  // immediately after an install instead of waiting for a watcher.
  private libraryDirNames(): Set<string> {
    const out = new Set<string>();
    const root = this.app.vault.getRoot();
    for (const child of root.children) {
      if (!(child instanceof TFolder)) continue;
      if (child.name.startsWith('.')) continue;
      if (this.app.vault.getAbstractFileByPath(`${child.name}/forge.toml`)) {
        out.add(child.name);
      }
    }
    return out;
  }

  // A vault-root .md is "shadowed" when there's a same-basename .md
  // inside any library subdir. The root copy wins resolution per A4;
  // the library copy stays on disk. We surface this in the editor
  // (marker stripe) and in the file menu (Reset to library version).
  private isShadowedFile(file: TFile): { shadowed: true; libraryPath: string } | { shadowed: false } {
    if (file.extension !== 'md') return { shadowed: false };
    const parts = file.path.split('/');
    if (parts.length !== 1) return { shadowed: false };  // not at root
    const name = parts[0];
    for (const dir of this.libraryDirNames()) {
      const candidate = `${dir}/${name}`;
      if (this.app.vault.getAbstractFileByPath(candidate)) {
        return { shadowed: true, libraryPath: candidate };
      }
    }
    return { shadowed: false };
  }

  // A library-side .md is the inverse: it lives inside a library
  // subdir AND it's not already shadowed at root. These get the
  // "Customize (create editable copy at vault root)" affordance.
  private libraryFileInfo(file: TFile): { libraryDir: string; alreadyShadowed: boolean } | null {
    if (file.extension !== 'md') return null;
    const slash = file.path.indexOf('/');
    if (slash === -1) return null;
    const dir = file.path.slice(0, slash);
    if (!this.libraryDirNames().has(dir)) return null;
    const basename = file.path.slice(slash + 1);
    if (basename.includes('/')) return null;       // not directly under libdir
    const alreadyShadowed = this.app.vault.getAbstractFileByPath(basename) !== null;
    return { libraryDir: dir, alreadyShadowed };
  }

  // Add or remove the shadow marker on the active editor's container.
  // Called from syncButtons (same hook chain — layout-change /
  // file-open / debounced modify) so it's a static update tied to
  // discrete file events, never to active-leaf-change.
  private syncShadowMarker(view: MarkdownView) {
    const el = view.containerEl;
    el.removeClass('forge-shadow-file');
    if (view.file) {
      const info = this.isShadowedFile(view.file);
      if (info.shadowed) {
        el.addClass('forge-shadow-file');
        el.setAttribute('data-forge-shadow-of', info.libraryPath);
      } else {
        el.removeAttribute('data-forge-shadow-of');
      }
    }
  }

  // Right-click "Customize" / "Reset to library" affordances on the
  // file menu. Wired from the file-menu event registered in onload —
  // this method just builds the per-file items.
  private addTwoVaultMenuItems(menu: any, file: TFile) {
    const shadow = this.isShadowedFile(file);
    if (shadow.shadowed) {
      menu.addItem((item: any) =>
        item.setTitle(prefixed('Reset to library version'))
          .setIcon('undo-2')
          .onClick(() => this.resetToLibrary(file)));
      return;
    }
    const lib = this.libraryFileInfo(file);
    if (lib && !lib.alreadyShadowed) {
      menu.addItem((item: any) =>
        item.setTitle(prefixed('Customize (create editable copy at vault root)'))
          .setIcon('copy')
          .onClick(() => this.customizeFromLibrary(file)));
    }
  }

  private async resetToLibrary(file: TFile) {
    // Two-step confirmation via a tiny Modal would be the polished
    // path; for v1 we use the synchronous browser confirm so the
    // affordance ships in one PR. Polish later.
    const ok = window.confirm(
      `Reset ${file.path} to library version? This deletes the shadow ` +
      `file and discards your changes. The library version will be the ` +
      `one used by /compute and /generate afterward.`);
    if (!ok) return;
    try {
      await this.app.vault.delete(file);
      this.notice(`${NOTICE_PREFIX}${file.basename} reset — library version now active.`);
    } catch (e) {
      console.error(prefixed('reset failed'), e);
      this.notice(`${NOTICE_PREFIX}reset of ${file.basename} failed — check console.`);
    }
  }

  private async customizeFromLibrary(file: TFile) {
    const targetPath = file.name;  // basename → vault root
    if (this.app.vault.getAbstractFileByPath(targetPath)) {
      this.notice(`${NOTICE_PREFIX}${targetPath} already exists at vault root.`);
      return;
    }
    try {
      const body = await this.app.vault.read(file);
      const created = await this.app.vault.create(targetPath, body);
      this.notice(`${NOTICE_PREFIX}customized ${targetPath} — edit at vault root; ` +
        `your copy shadows the library version.`);
      // Open the new file so the user immediately lands on their copy.
      const leaf = this.app.workspace.getLeaf(false);
      await leaf.openFile(created as TFile);
    } catch (e) {
      console.error(prefixed('customize failed'), e);
      this.notice(`${NOTICE_PREFIX}customize of ${file.basename} failed — check console.`);
    }
  }

  private async openModaView() {
    const existing = this.app.workspace.getLeavesOfType(MODA_VIEW_TYPE)[0];
    if (existing) {
      this.app.workspace.revealLeaf(existing);
      return;
    }
    const leaf = this.app.workspace.getLeaf('tab');
    await leaf.setViewState({ type: MODA_VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }

  /** v0.2.92 — is the file the moda *featured* snippet, i.e. the
   *  entry point that should auto-open the simulation tab on
   *  Forge-click? v0.2.92 originally matched any path under
   *  forge-moda/ which was too greedy: Forge-clicking a LEAF moda
   *  snippet (create_ink_particles, set_ink_speed, etc.) for
   *  authoring would dispatch the iframe-open path instead of
   *  /generate, silently dropping every English→Python regen for
   *  leaf snippets. Cohort smoke (Tamar) on
   *  forge-moda/create_ink_particles after v0.2.105's diagnostic
   *  build surfaced this: NO `[forge-gen]` logs at all because
   *  forgeSnippet's moda branch returned before /generate.
   *
   *  v0.2.106 — narrow to `featured: true` in frontmatter so only
   *  the simulation entry point triggers the auto-open behavior.
   *  Leaf moda snippets fall through to the normal /generate path.
   */
  private isModaFeaturedSnippet(file: TFile): boolean {
    if (!file.path.startsWith('forge-moda/')) return false;
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    return fm?.featured === true;
  }

  /** v0.2.123 — defensive frontmatter read for the forgeSnippet
   *  routing decision. If `cachedFm` (from metadataCache) already
   *  has the routing-critical fields (`featured` / `edit_mode`),
   *  use it as-is. Otherwise read the file from disk and parse
   *  the YAML inline.
   *
   *  Driver smoke against v0.2.122 surfaced the demotion: Forge-
   *  click on forge-moda/simulation.md fell to the english-mode
   *  branch because `app.metadataCache.getFileCache(file)?.
   *  frontmatter` returned undefined OR had `featured` absent at
   *  click-time. Likely cause: the just-opened file's
   *  metadataCache hadn't populated yet, OR a recent BRAT reload
   *  wiped the in-memory cache. Either way, this fallback reads
   *  the file directly so the routing always has authoritative
   *  data. Performance cost: one vault.read() per Forge-click —
   *  negligible vs. the user-facing routing correctness.
   *
   *  Parses only the routing-critical fields. Doesn't try to be a
   *  full YAML parser; we only need `featured: true|false` and
   *  `edit_mode: english|python`. */
  // [2026-08-06-0000] Inline play card click handler. Orchestration
  // lives in the pure-core (runInlinePlay); this glue supplies the
  // Obsidian + pyodide adapters. Target resolution is PATH lookup
  // (`<id>.md`, the V1 snippet-id convention) — no basename fallback.
  private async handleInlinePlay(
    noteId: string,
    outputEl: HTMLElement,
  ): Promise<void> {
    outputEl.textContent = 'Running…';
    const outcome = await runInlinePlay({
      resolveNote: async (id) => {
        const af = this.app.vault.getAbstractFileByPath(`${id}.md`);
        if (!(af instanceof TFile)) return null;
        const content = await this.app.vault.read(af);
        const cachedFm = this.app.metadataCache.getFileCache(af)
          ?.frontmatter as Record<string, unknown> | undefined;
        // metadataCache is eventually-consistent; on a miss, gate on
        // the raw frontmatter block (conservative: declared inputs →
        // the safe open-note fallback).
        const frontmatter = cachedFm
          ?? (hasInputsInRawFrontmatter(content)
            ? { inputs: ['declared'] } : {});
        return { path: af.path, content, frontmatter };
      },
      // L29 — disk → MEMFS before any compute/resolve entry point.
      syncToEngine: async (path, content) => {
        const hostManager = getPyodideHost();
        if (!hostManager) throw new Error('Pyodide host not ready');
        const host = await hostManager.getInstance();
        await host.syncUserVaultFile(path, content);
      },
      snippetIdForPath: (path) =>
        snippetIdFromPath(path, this.libraryDirNames()),
      compute: async (snippetId) => {
        const hostManager = getPyodideHost();
        if (!hostManager) throw new Error('Pyodide host not ready');
        const host = await hostManager.getInstance();
        const res = await host.computeViaEngine(snippetId, [], {});
        if (typeof res.result === 'string' && res.result.trim()) {
          return res.result;
        }
        if (res.result != null) {
          try { return JSON.stringify(res.result); } catch { /* fall through */ }
        }
        return res.stdout;
      },
    }, noteId);

    const mcq = outcome.kind === 'output'
      ? classifyInlineOutput(outcome.text) : null;
    if (mcq && mcq.kind === 'mcq') {
      outputEl.textContent = '';
      renderMcqCard(
        mcq.render,
        outputEl as unknown as McqElement,
        document as unknown as McqDocument,
      );
      return;
    }
    outputEl.textContent = outcome.text;
  }

  private async readFrontmatterForRouting(
    file: TFile,
    cachedFm: Record<string, unknown> | undefined,
  ): Promise<Record<string, unknown> | null> {
    // Fast path: cache has at least one routing-relevant key
    // (`featured` or `edit_mode`). Use cachedFm as-is.
    //
    // v0.2.125: the v0.2.124 fast-path check (`if (cachedFm)`) was
    // too permissive — a stale-but-non-null cache missing both
    // routing keys would short-circuit the disk fallback and the
    // routing decision would silently use the stale data. Closing
    // that gap per the forge-core v0124 review (the simulation
    // regression's prime suspect if the v0.2.124 null-cache
    // fallback wasn't sufficient).
    //
    // The genuinely-no-routing-keys case (an authoring snippet
    // with neither `featured` nor `edit_mode` in frontmatter)
    // falls through to the disk read. Cost: one vault.read per
    // such Forge-click — negligible — and the result is the same
    // routing decision (`english-mode`) the cache would have
    // produced. Correctness wins.
    //
    // Fast-path guard + inline YAML parse extracted to pure-core
    // (`forge-snippet-routing-core.ts`) so the structural logic
    // is testable without an Obsidian-shim build of the CM6
    // integration harness.
    if (hasRoutingKeys(cachedFm)) {
      return cachedFm as Record<string, unknown>;
    }
    // Slow path: read disk + inline-parse routing fields.
    try {
      const body = await this.app.vault.read(file);
      return parseRoutingFrontmatter(body);
    } catch (e) {
      // v0.2.125: per cc-prompt-queue.md HARD RULE #1 (v0.2.120),
      // caught runtime errors MUST use console.error with the
      // originating method name. Was console.warn pre-v0.2.125.
      console.error('readFrontmatterForRouting: vault.read failed', e);
      return null;
    }
  }

  // v0.2.240 drain 2026-07-02-2330: stepModaSimulation retired per
  // driver override. Its sole caller (forge-step-moda Cmd-P command)
  // is gone. Cohort loses the Step capability; add a Step button to
  // the moda iframe control bar as a separate drain if the loss
  // becomes friction.

  private async toggleEdgesView() {
    const existing = this.app.workspace.getLeavesOfType(EDGES_VIEW_TYPE)[0];
    if (existing) {
      existing.detach();
      return;
    }
    // Drain 2026-08-28-0910 §3 — same eviction bug shape as the output/
    // 3D panels, found via a full sweep and fixed alongside them (not named in
    // the original report; see FEEDBACK for why it's included).
    const leaf = this.pickRightLeaf(EDGES_VIEW_TYPE);
    await leaf.setViewState({ type: EDGES_VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }

  private openFreezeModal(state: 'frozen' | 'live') {
    new ForgeFreezeModal(this.app, state, this.freezeCache, async (caller, callee) => {
      this.freezeCache = { caller, callee };
      const vaultPath = (this.app.vault.adapter as FileSystemAdapter).getBasePath();
      const verb = state === 'frozen' ? 'freeze' : 'unfreeze';
      try {
        const res = await freezeEdge(ENGINE_URL, vaultPath, caller, callee, state);
        if (res.status === 200) {
          this.notice(`${NOTICE_PREFIX}${verb}d ${caller} → ${callee}`);
        } else if (res.status === 404) {
          this.notice(`${NOTICE_PREFIX}no snapshot for ${caller} → ${callee}. Run the edge first.`);
        } else {
          const detail = res.json?.detail ?? `HTTP ${res.status}`;
          this.notice(`${NOTICE_PREFIX}${verb} failed — ${detail}`);
        }
      } catch (e) {
        console.error(`Forge ${verb} error:`, e);
        this.notice(`${NOTICE_PREFIX}${verb} failed — check console.`);
      }
    }).open();
  }

  // The merged toolbar button: generate, then (on success) run.
  // Snippets in Python edit-mode skip the generate leg and run cached
  // python directly — same shape as the Phase-5 locked path.
  /** Drain 2026-08-25-2100 (plan F4) — where a Forge-click lands.
   *
   *  Every branch of `forgeSnippet` used to end by calling
   *  `runSnippet`, which is what made ▶ a run button. They now end
   *  here instead: open the Forge panel if it is closed (the F1
   *  "Open Forge panel" command's own logic, invoked automatically),
   *  bind the Inputs strip to the note we just forged, and stop.
   *
   *  The decision itself lives in `decideForgeLanding` so "forging
   *  never runs" is a value a test asserts over every outcome rather
   *  than an absence of call sites that a refactor could undo.
   */
  /** Drain 2026-08-26-1000 — which kind of callable a name is, per the
   *  inventory the model was actually shown.
   *
   *  Falls back to `'unknown'` when the name is not in the payload,
   *  which the cycle belt treats as "do not probe". That is the right
   *  default: a name the model invented is already the closure check's
   *  business, and probing the registry for it would be a second
   *  opinion about vocabulary the closure check owns. */
  private calleeKindFromInventory(
    shown: readonly CallableEntry[] | null,
    name: string,
  ): 'note' | 'chip' | 'unknown' {
    if (!shown) return 'unknown';
    for (const c of shown) {
      if (c.name === name || c.qualified === name) return c.kind;
    }
    return 'unknown';
  }

  /** Drain 2026-08-26-1000 — the committed Recipe of every VAULT-NOTE
   *  callee in a generated Recipe, keyed by the name as written.
   *
   *  Reads are best-effort by design: a callee that cannot be located
   *  or has no `# Recipe` section is simply absent from the map, and
   *  the belt degrades toward accepting. Rejecting on a failed read
   *  would block authoring for a vault-state problem the cohort did not
   *  cause.
   *
   *  Snippet-id resolution goes through `locateSnippetFile` — the path
   *  lookup the HARD RULE requires — not a basename scan. */
  private async readCalleeRecipes(
    generatedRecipe: string,
    targetSnippetId: string,
    shown: readonly CallableEntry[] | null,
  ): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const files = this.app.vault.getMarkdownFiles();
    for (const callee of extractWikilinkTargets(generatedRecipe)) {
      if (matchesTarget(callee, targetSnippetId)) continue;   // 2360 owns this
      if (this.calleeKindFromInventory(shown, callee) !== 'note') continue;
      try {
        const f = locateSnippetFile(callee, files);
        if (!f) continue;
        const recipe = extractRecipeSection(await this.app.vault.read(f));
        if (recipe) out.set(callee, recipe);
      } catch (e) {
        console.error(
          `readCalleeRecipes: could not read Recipe for callee '${callee}'`, e);
      }
    }
    return out;
  }

  /** Writes a Recipe that was made from the note's Description, with the stamps that say so, and gives the engine the new text. (2026-12-24-1281: taken out of forgeSnippet, which writes the model's Recipe with it, unchanged.) */
  private async writeRecipeFromDescription(file: TFile, recipe: string): Promise<void> {
    const currentBody = await this.app.vault.read(file);
    const currentDesc = extractDescription(currentBody) ?? '';
    const currentDescHash = await computeFacetHash(currentDesc);
    const newRecipeHash = await computeFacetHash(recipe);
    const stamps = computeDescriptionDerivedRecipeStamps(
      currentDescHash,
      newRecipeHash,
    );
    await this.withProgrammaticWrite(file.path, () =>
      this.app.vault.process(file, (content) => {
        let next = replaceRecipeSection(content, recipe);
        next = setFmFieldV2(next, 'description_hash', stamps.description_hash);
        next = setFmFieldV2(next, 'recipe_hash', stamps.recipe_hash);
        next = setFmFieldV2(
          next,
          'recipe_derived_from_description_hash',
          stamps.recipe_derived_from_description_hash,
        );
        next = setFmFieldV2(
          next,
          'recipe_derived_from_source_hash',
          stamps.recipe_derived_from_source_hash,
        );
        // Drain 2026-08-10-1030 — record the source explicitly.
        // This branch IS the Description-sourced derivation;
        // pre-drain the field was left to the CW-2230 rescue's
        // routing-time inference (same verdict, absent from
        // frontmatter).
        next = setFmFieldV2(next, 'source_facet', stamps.source_facet);
        return next;
      }),
    );
    // MEMFS sync so the transpile step sees the fresh Recipe.
    try {
      const readBack = await this.app.vault.read(file);
      const pyodideHost = getPyodideHost();
      if (pyodideHost) {
        const host = await pyodideHost.getInstance();
        await host.syncUserVaultFile(file.path, readBack);
      }
    } catch (e) {
      console.error('CW-2000: MEMFS sync after Recipe write failed', e);
    }
  }

  private async landAfterForge(file: TFile, outcome: ForgeOutcome): Promise<void> {
    const landing = decideForgeLanding(outcome);
    try {
      if (landing.openPanel) {
        // Same call the F1 command makes. Creates the leaf when the
        // panel is closed; returns the existing view when it is open.
        // userInitiated (score_first drain 2026-10-22-1610): every call
        // here follows the person's own hammer click (forgeSnippet has no
        // other caller), and Run lives only in this panel, so in a
        // score-first vault it must open instead of being kept silent.
        // Elsewhere the flag changes nothing.
        await this.getOutputView({ userInitiated: true });
      }
      if (landing.primeStrip) {
        // Pass the file EXPLICITLY. `refreshForgePanelStrip` treats a
        // named file as authoritative precisely because re-querying
        // the workspace here races the panel we may have just opened
        // (drain 1610's finding, and drain 1030's opportunistic-refresh
        // guard depends on the caller naming the note).
        await this.refreshForgePanelStrip(undefined, file);
      }
    } catch (e) {
      console.error('landAfterForge: could not prime the Forge panel', e);
    }
  }

  private async forgeSnippet() {
    // Drain 2026-10-13-2100 §4 — the first hammer click in a freshly reloaded window has been reported to do nothing visible. These
    // two lines tell the cases apart in DevTools: no "click received" = the click never reached here (handler bound to a not-yet-usable
    // view); a large "pre-flight done" = it waited for the engine boot below, with no feedback. Logged BEFORE the view lookup, which
    // can return silently-ish, so the absence of this line is itself the finding.
    const clickedAt = Date.now();
    console.log('[Forge] hammer click received', { file: this.app.workspace.getActiveFile()?.path ?? null });
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file) {
      this.notice('No active note to forge.');
      return;
    }
    // v0.2.289 — capture the TFile reference EARLY. `view.file` is a
    // getter that returns null once Obsidian detaches the leaf (e.g.,
    // during the ~seconds /generate LLM roundtrip when focus can shift
    // or a leaf gets re-attached). TFile itself is a stable reference
    // to the vault entry; once captured it doesn't go stale. Passing
    // `file` (not `view.file`) into every callee — writeSourcePythonBack,
    // runSnippet, vault.process, notice text — keeps the auto-forge
    // pipeline pointed at the intended note regardless of workspace
    // state changes.
    //
    // The v0.2.288 fix (threading `view.file` into runSnippet's
    // fallbackFile) still shipped null when view.file had already
    // become null by the time we reached the call site.
    const file = view.file;
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;

    // v0.2.102 — pre-flight disk→MEMFS sync at the TOP of forgeSnippet,
    // before any branch dispatch. Mirrors the v0.2.19 sync that was
    // wrapped inside generate() for the LLM path; the canonical, python,
    // and moda branches all bypassed it, so any Forge-click within
    // ~100ms of an English edit raced the vault.on('modify') handler
    // and the engine read the PRE-edit MEMFS content. Cohort smoke
    // (Tamar) on hello_world after the v0.2.101 canonical write-back
    // fix: "works, but only if I wait 0.5-2 seconds before clicking
    // Forge, otherwise need to Forge twice." Pulling the sync up here
    // makes the active file's fresh disk content visible to every
    // downstream branch without each branch having to remember.
    try {
      const hostManager = getPyodideHost();
      if (hostManager) {
        // v0.2.219 — force-save BEFORE reading. v0.2.217's editor-
        // buffer fix wasn't enough on its own: writeSourcePythonBack
        // later in this same Forge-click does `vault.process(file, …)`
        // and `vault.read(file)` which both go through DISK. If the
        // disk still has stale Recipe (pre-autosave) when the V2
        // transpile runs, the canonical-write step persists STALE
        // Recipe + FRESH-Python — but the run-snippet step that follows
        // also reads MEMFS through the engine, and the engine's
        // registry was refreshed from disk too. Driver smoke against
        // v0.2.217 confirmed first-click still produced stale output.
        // Forcing view.save() flushes the editor → disk SYNCHRONOUSLY
        // before any sync, so every downstream read (disk, MEMFS,
        // editor) sees the same fresh body.
        try {
          await (view as MarkdownView).save();
        } catch (e) {
          console.error('forgeSnippet: view.save() failed', e);
        }
        const host = await hostManager.getInstance();
        // v0.2.217 — read from the EDITOR BUFFER. After v0.2.219's
        // view.save() above, disk + editor are in sync; this still
        // prefers editor for resilience if save() failed.
        const freshContent = await readActiveNoteFresh(view, this.app.vault);
        await host.syncUserVaultFile(file.path, freshContent);
      }
    } catch (e) {
      console.error('forgeSnippet: pre-flight disk→MEMFS sync failed', e);
    }
    console.log('[Forge] pre-flight done', Date.now() - clickedAt, 'ms');

    // v0.2.123 — routing dispatch via pure-core decideForgeRouting.
    // Precedence: python-mode > moda > english-mode. metadataCache
    // may return null frontmatter when the file was just opened or
    // BRAT just reloaded the plugin; fall back to a direct disk
    // read + inline YAML parse so the routing doesn't silently
    // demote a moda featured snippet to the english-mode branch.
    // Cohort smoke (driver, 2026-06-10) on v0.2.122 surfaced the
    // demote: Forge-click on forge-moda/simulation.md fired
    // run_snippet('simulation') instead of opening the moda
    // simulator tab — symptom of metadataCache.featured being
    // undefined at click time.
    const fmForRouting = await this.readFrontmatterForRouting(
      file, fm,
    );
    const routing = decideForgeRouting(file.path, fmForRouting);
    if (routing.kind === 'moda') {
      await this.dispatchModaBranch(view);
      return;
    }

    if (routing.kind === 'python-mode') {
      // The server log won't show a "skipped (edit_mode=python)" line
      // because we don't call /generate at all in this branch — the
      // server-side guard is defense-in-depth, not the primary signal.
      // Log here so devs have explicit confirmation in the browser
      // console alongside the existing Notice.
      console.log(`${NOTICE_PREFIX}skipping /generate, ${file.basename} is in Python mode`);
      this.notice(`${NOTICE_PREFIX}${file.basename} is in Python mode — nothing to derive (switch to English mode to regenerate). Press Run in the Forge panel to execute.`);
      // Drain 2026-08-25-2100 (F4) — was `runSnippet(…, 'python', file)`.
      // Nothing was derived on this branch, so the landing is 'no-op';
      // the panel opens primed and the cohort presses Run.
      await this.landAfterForge(file, 'no-op');
      return;
    }

    // v0.2.201 — Phase 2 implicit locking §3.1: canonical-aware
    // routing for V2 notes. Pre-flight: if the note is V2-shape, probe
    // the canonical layer via the 3-layer hash state machine and
    // branch:
    //
    //   - 'python'      → hand-edited Python facet; run it DIRECTLY
    //                     without re-transpile. This is Path Y closure
    //                     for V2 — replaces the V1 `edit_mode: python`
    //                     workaround. Pre-Phase-2 the standard
    //                     transpile path always overwrote # Python on
    //                     Forge-click, silently destroying cohort
    //                     hand-edits. Driver acknowledged this gap in
    //                     the Phase 1 drain and chose Path Y.
    //   - 'description' → Description was hand-edited; Recipe is stale.
    //                     Abort with a notice pointing at /generate.
    //                     Re-transpiling stale Recipe would produce
    //                     stale Python — worse than failing fast.
    //   - 'recipe' or 'synced' → fall through to standard transpile
    //     path (Recipe → Python via routeActionCodeRegen).
    //
    // V1 notes (not V2-shape) skip this branch and inherit the legacy
    // transpile behavior — Path Y for V1 already exists via the
    // `edit_mode: python` frontmatter (python-mode routing above).
    // v0.2.217 — editor buffer, NOT vault.read. See pre-flight comment
    // above; same race applies to the canonical-layer probe. If we
    // read stale disk content here we'd compute hash mismatch from
    // the wrong baseline and possibly mis-route (e.g. think it's
    // 'synced' when the user just edited Recipe).
    const v2Body = await readActiveNoteFresh(view, this.app.vault);
    // Drain 2026-08-09-2200 — gate widened from isV2Shape to
    // isV2RoutableShape so fresh Description-only notes reach the
    // canonical-layer probe (whichLayerIsSource returns 'description'
    // for them per CW-2230) instead of falling through to the legacy
    // path, whose /generate fallback writes LLM Python with no Recipe.
    if (isV2RoutableShape(v2Body)) {
      let canonicalLayer: 'description' | 'recipe' | 'python' | 'synced' | null = null;
      try {
        canonicalLayer = await whichLayerIsSource(v2Body, {
          extractDescription,
          extractRecipeSection,
          extractPythonSection,
          getFrontmatterField: getFmFieldV2,
        });
      } catch (e) {
        console.error('forgeSnippet: canonical-layer probe failed', e);
        // Fall through to standard transpile path if the probe itself
        // throws — preserves pre-Phase-2 behavior on hash-helper bugs.
      }
      // CW-description-edit-refresh-fix-with-diagnostic-logging (drain
      // 2026-07-22-2030) Phase 1 — Fork A instrumentation. Emits the
      // canonical-layer verdict + v2Body length so a driver DevTools
      // repro of the Description-edit-fails-to-refresh smoke shows
      // whether the probe fired `synced` (indicating stored hashes
      // never got a real Description baseline) vs `description` (probe
      // works; issue is downstream). Phase 2 (a followup drain) applies
      // the fork-specific fix; do NOT interpret this log as a fix.
      console.log(
        '[Forge auto-forge] Fork A: whichLayerIsSource verdict =',
        canonicalLayer,
        '{ v2Body.length:', v2Body.length,
        ', file:', file.basename, '}',
      );
      // Drain 2026-10-14-0900 §1 — `whichLayerIsSource` says what is FRESH, not what the note IS; `resolveForgeGesture` also reads
      // the stored `source_facet`, but a `synced` verdict NEVER selects /generate (it supersedes the 2026-08-26-1500 re-roll):
      // a note the probe calls fresh is transpiled, not regenerated. See the module note in source-aware-forge-click-core.ts
      // before "fixing" a synced Forge back into a re-roll.
      const storedFacetForGesture = getSourceFacet(v2Body, (b, k) => getFmFieldV2(b, k));
      const gesture = resolveForgeGesture(canonicalLayer, storedFacetForGesture);
      console.log(
        '[Forge] gesture =', gesture,
        '{ probe:', canonicalLayer, ', stored:', storedFacetForGesture, '}',
      );
      if (gesture === 'nothing_to_derive') {
        console.log(
          `${NOTICE_PREFIX}${file.basename} is Python-canonical (V2 implicit lock) — running # Python directly without re-transpile`,
        );
        this.notice(
          `${NOTICE_PREFIX}${file.basename} → ${NOTHING_TO_DERIVE_NOTICE} Press Run in the Forge panel to execute.`,
        );
        // Drain 2026-08-25-2100 (F4) — was `runSnippet(…, 'python', file)`,
        // which carried the L45 `canonical_layer: 'python'` signal so the
        // engine skipped the Recipe parse.
        //
        // The strip's Run passes `canonicalLayer: undefined`, so that
        // signal is NOT threaded from here any more. It does not need to
        // be: drain 0110 made `resolve_action_code` default the routing
        // layer from the note's own `source_facet: python` frontmatter
        // when the caller passes none — which is precisely why that drain
        // took toolbar-vs-strip disagreement from 3-of-4 shipped
        // python-canonical notes to 0-of-4. The engine reads the note,
        // not the button.
        await this.landAfterForge(file, 'no-op');
        return;
      }
      // 2026-12-24-1281: in a music vault one sentence ("Make a score of [[lane]] with [[bar]] as the drums, N times.") is the Recipe's source by code: no model, no service.
      const bySentence = gesture === 'generate' && messageDelivery.isScoreFirst()
        ? planLaneScore(stripPlaceholderLines(extractDescription(v2Body) ?? ''), (link) => this.app.metadataCache.getFirstLinkpathDest(link, file.path)?.basename ?? null, (link) => { const to = this.app.metadataCache.getFirstLinkpathDest(link, file.path); return to !== null && this.app.metadataCache.getFileCache(to)?.frontmatter?.score === true; })
        : null;
      if (bySentence !== null) {
        if (bySentence.ok === false) { await this.forgeOutput(`${NOTICE_PREFIX}${file.basename}: ${bySentence.message}`, 'error'); await this.landAfterForge(file, 'rejected'); return; }          // the panel opens: the sentence stands there
        console.log(`${NOTICE_PREFIX}${file.basename}: the Recipe is made from the sentence, no model call`);
        await this.writeRecipeFromDescription(file, bySentence.recipe);
        try { await this.writeSourcePythonBack(file); } catch (e) { console.error('forgeSnippet (lane sentence): writeSourcePythonBack failed', e); }          // Run makes the Python from the Recipe again
        this.notice(`${NOTICE_PREFIX}${file.basename}: the score is ready to play. Press Run in the Forge panel.`);
        await this.landAfterForge(file, 'synced');
        return;
      }
      if (gesture === 'generate') {
        // v0.2.277 CW-2000 Option A — TWO-HOP auto-forge on Description-
        // canonical: LLM Description → Recipe (dialect='recipe'), then
        // E-- transpile Recipe → Python via writeSourcePythonBack
        // (the existing Recipe-canonical write path).
        //
        // Pre-CW-2000 (drain 1100 via v0.2.254): this branch called
        // generate() with default dialect='python', which sent Recipe
        // (as `english`) as authoritative Behavior to the LLM;
        // Description was decorative prose. Recipe was NEVER regenerated
        // — driver A/B confirmed byte-for-byte identical Recipe body
        // across two Description edits. Under CW-2000, /generate is
        // called with dialect='recipe' so the LLM actually produces a
        // Recipe from Description; closure-check validates chip
        // references before overwriting the Recipe body; then existing
        // E-- transpile handles Recipe → Python. Sub-1 stamp policy:
        // on closure failure, NO Description-derived stamps re-baseline
        // — hexa-state shows Recipe + Python `— out of date` until a
        // successful re-forge, signaling to cohort that the Description
        // edit didn't reach the pipeline.
        console.log(
          `${NOTICE_PREFIX}${file.basename} is Description-canonical (V2 implicit lock) — auto-forging: Description → Recipe (LLM) → Python (transpile) → run`,
        );
        this.notice(
          `${NOTICE_PREFIX}${file.basename} → Description-canonical. Description → Recipe (LLM), then Python (transpile), then run.`,
        );
        if (this.spinner) {
          this.spinner.startImmediate(prefixed('🔥 generating Recipe from Description …'));
        }
        try {
          // Drain 2026-08-25-1020 §2 — one BLIND retry before a wobble
          // reaches a human. The belt is right to reject an undeclared
          // free name; what the cohort should not get is a notice
          // telling them to click again for something a second
          // identical call usually fixes. Blind because feeding the
          // violation back needs a service channel that does not exist
          // (2310's `generation_notes` blocker is still real); a
          // re-roll needs nothing new.
          let attempt = 0;
          let retryVerdict: GenerateVerdict = 'ok';
          do {
          attempt += 1;
          retryVerdict = 'ok';
          const llmRecipe = await this._llmGenerateRecipe(
            'Forge failed during Recipe generation',
          );
          if (llmRecipe === null) retryVerdict = 'call-failed';
          if (llmRecipe !== null) {
            // Chip-palette closure check: every [[wikilink]] in the LLM
            // Recipe must resolve to a known snippet. On failure, DO
            // NOT overwrite prior Recipe — cohort's manual work is
            // preserved and Sub-1 stamps stay stale (Recipe renders
            // `— out of date` per CW-1700).
            //
            // v0.2.281 — CW-2100 empty-catalog guardrail. Refactored
            // from v0.2.278's `.size === 0` heuristic to an explicit
            // `_libraryCatalogLoaded` boolean field, so a hypothetical
            // zero-note library domain doesn't false-trigger the skip.
            // Load-race case: catalog not loaded yet → skip closure
            // check (any Recipe referencing engine chips would false-
            // positive reject). Err toward accepting LLM output.
            // Drain 2026-08-24-1000 — validate against THE LIST THE
            // MODEL WAS SHOWN. `lastGenerateCallables` is the payload's
            // own `callables` array, stored on the way out; there is no
            // second computation to drift from it.
            const shownCallables = this.lastGenerateCallables;
            // Drain 2026-08-26-1000 — the SAME id drain 2360 excluded
            // this note by. Derived here rather than reusing the
            // `snippetId` declared further down, which is out of scope
            // in this branch; the expression is identical to the one
            // the 2360 rejection path passes as `targetSnippetId`
            // (line ~2947), and it must stay identical — a belt that
            // matched against a different id than the exclusion used
            // would disagree with it about which note is "self".
            const cycleTargetId = snippetIdFromPath(file.path, this.libraryDirNames());
            const knownIds = shownCallables
              ? callableNamesFrom(shownCallables)
              : new Set<string>();
            const catalogReady = this._libraryCatalogLoaded && shownCallables !== null;
            // CW-description-edit-refresh-fix-with-diagnostic-logging
            // (drain 2026-07-22-2030) Phase 1 — Fork C instrumentation.
            // Log the catalog state at the point the Description branch
            // reads it. Fork C hypothesis: auto-forge fires before
            // catalog is loaded, closure check is bypassed via the
            // load-race guardrail, but downstream code still no-ops.
            console.log(
              '[Forge auto-forge] Fork C: catalog state =',
              { catalogReady, knownIdsSize: knownIds.size },
            );
            const closure = catalogReady
              ? checkRecipeClosure(llmRecipe, (id) => knownIds.has(id))
              : { ok: true as const, wikilinks: [] };
            if (!catalogReady) {
              console.warn(
                'Callable inventory unavailable (catalog not loaded, or no inventory was sent with this /generate); skipping closure check on Description-canonical Recipe. This should be rare — if it repeats, file a bug.',
              );
            }
            // v0.2.280 CW-2200 — sanitize LLM output down to valid V2 E--
            // syntax: strip prose paragraphs + `#` comments that would
            // cause the parser to choke (em-dashes, unquoted words,
            // etc). Returns null when NO valid statements remain →
            // Sub-1 fallback. Replaces the v0.2.279 hasValidStmt gate
            // which passed mixed prose+Let content through.
            const sanitized = sanitizeLlmRecipe(llmRecipe);
            const hasValidStmt = sanitized !== null;
            // Drain 2026-08-26-1000 — resolve the callees' committed
            // Recipes BEFORE the belt, because the belt's core is sync
            // and a vault read is not. Only vault notes are read; chips
            // are skipped here as well as in the core, so a chip never
            // costs a file lookup.
            const calleeRecipes = (catalogReady && sanitized !== null)
              ? await this.readCalleeRecipes(sanitized, cycleTargetId, shownCallables)
              : new Map<string, string>();
            // Drain 2026-08-24-2310 — the Input enforcement belt.
            //
            // Checked on the SANITIZED text, because that is what would
            // be written to the note; and against the SAME `knownIds`
            // the closure check uses, so the two cannot disagree about
            // what counts as callable (§(a)'s one-fact discipline —
            // that set is drain 1000's single inventory).
            //
            // Gated on `catalogReady` for the same reason the closure
            // check is: without the inventory every callable would read
            // as an undeclared free variable and the belt would reject
            // every Recipe. Erring toward accepting matches the
            // pre-existing stance one line up.
            const freeVars = (catalogReady && sanitized !== null)
              ? collectFreeIdentifiers(sanitized, knownIds)
              : [];
            const declaresItsInputs = freeVars.length === 0;
            // Drain 2026-08-26-1000 — the one-hop cycle belt.
            //
            // 2360's self-exclusion closed the ONE-node cycle and, by
            // removing the note from its own inventory, pushed the model
            // toward a sibling — which opened the TWO-node one. The
            // driver hit it live on factorial/show_factorial.
            //
            // Same gate as its siblings above: `catalogReady`, because
            // without the payload's inventory `kindOf` cannot tell a
            // vault note from an engine chip and the belt would probe
            // the registry for chips that have no Recipe at all.
            // Checked on `sanitized` for 2310's reason — what is checked
            // must be what would be written.
            const cycles = (catalogReady && sanitized !== null)
              ? collectOneHopCycles(
                  sanitized,
                  cycleTargetId,
                  (name) => this.calleeKindFromInventory(shownCallables, name),
                  (name) => calleeRecipes.get(name) ?? null,
                )
              : [];
            const noCycles = cycles.length === 0;
            // Drain 2026-08-26-1020 (§2) — the shape gate. Self is a
            // known id again (§1), so a self-call now passes the closure
            // check; what decides it is STRUCTURE. Recursion with a base
            // case and a progressing argument is accepted; a mirror
            // (no guard, unchanged argument) is not. Reads only the
            // generated text plus the target id, which is exactly why
            // the SERVICE can own the corrective half of the same check.
            const shape = (catalogReady && sanitized !== null)
              ? checkRecursionShape(sanitized, cycleTargetId)
              : { callsSelf: false, hasBaseCase: false, progresses: false, ok: true as const };
            const shapeOk = shape.ok;
            // CW-description-edit-refresh-fix-with-diagnostic-logging
            // (drain 2026-07-22-2030) Phase 1 — Fork B instrumentation.
            // Emit the closure-check verdict + sanitize verdict + gate
            // decision. Fork B hypothesis: closure passes + sanitize
            // returns null (Sub-1 stamp preserves prior Recipe), so the
            // re-derive silently skips. Driver DevTools smoke reveals
            // whether closure.ok === false OR hasValidStmt === false.
            console.log(
              '[Forge auto-forge] Fork B: closure-check + sanitize =',
              { closureOk: closure.ok,
                closureWikilinks: closure.wikilinks?.length ?? 0,
                sanitizedIsNull: sanitized === null,
                hasValidStmt,
                gatePasses: closure.ok === true && hasValidStmt },
            );
            if (closure.ok === true && hasValidStmt && declaresItsInputs && noCycles && shapeOk) {
              // v0.2.280 CW-2200: the SANITIZED recipe body, not the raw LLM output.
              await this.writeRecipeFromDescription(file, sanitized!);
            } else if (hasValidStmt && declaresItsInputs && noCycles && !shapeOk) {
              // Drain 2026-08-26-1020 (§2) — the shape gate's rejection.
              // This REPLACES drain 2360's flat "it called itself"
              // message: same UX, smarter criterion. 2360 rejected every
              // self-call because self could not legitimately be called
              // at all; now recursion is legal and only the mirror is
              // refused, so the wording names WHICH half is missing.
              //
              // Not blind-retried, for 373's reason: the shape of the
              // request has not changed between attempts, so a replay
              // asks the same model the same thing.
              console.warn(
                `recursion-shape fail (attempt ${attempt}): ${shape.failure} `
                + `on self-call in ${file.basename}`,
              );
              try {
                const outputView = await this.getOutputView();
                outputView.appendLlmRecipeRejection(file.basename, {
                  failureMode: 'recursion-shape-fail',
                  unresolvedWikilinks: [],
                  recursionFailure: shape.failure,
                  llmRawOutput: llmRecipe,
                  descriptionBody: extractDescription(v2Body) ?? '',
                });
              } catch { /* panel unavailable; toast alone still fires */ }
              this.notice(
                `${NOTICE_PREFIX}${attemptPrefix(attempt)}`
                + `${recursionShapeRejectionMessage(shape, file.basename)} See Forge panel.`,
              );
            } else if (hasValidStmt && declaresItsInputs && !noCycles) {
              // Drain 2026-08-26-1000 — the one-hop cycle belt's
              // rejection. Same treatment as its two siblings: prior
              // Recipe preserved, panel is the load-bearing surface,
              // toast is redundancy, attempt prefix at the FRONT so a
              // first-sentence trim cannot elide it (drain 1800).
              //
              // Ordered AFTER the free-variable arm deliberately: a
              // Recipe can fail both, and the undeclared-input message
              // is the more actionable of the two.
              console.warn(
                `cycle fail (attempt ${attempt}): generated Recipe calls `
                + cycles.map((c) => `${c.callee} -> ${c.backReference}`).join(', '),
              );
              if (shouldBlindRetry(attempt, 'cycle-fail')) {
                retryVerdict = 'cycle-fail';
                continue;
              }
              try {
                const outputView = await this.getOutputView();
                outputView.appendLlmRecipeRejection(file.basename, {
                  failureMode: 'cycle-fail',
                  unresolvedWikilinks: [],
                  cyclicCallees: cycles.map((c) => c.callee),
                  llmRawOutput: llmRecipe,
                  descriptionBody: extractDescription(v2Body) ?? '',
                });
              } catch { /* panel unavailable; toast alone still fires */ }
              this.notice(
                `${NOTICE_PREFIX}${attemptPrefix(attempt)}`
                + `${oneHopCycleRejectionMessage(cycles, file.basename)} See Forge panel.`,
              );
            } else if (hasValidStmt && !declaresItsInputs) {
              // Drain 2026-08-24-2310 — the Input enforcement belt.
              // Mirrors the closure-fail treatment exactly: prior Recipe
              // preserved, panel is the load-bearing surface, toast is
              // redundancy. Same family of failure, so the same UX.
              console.warn(
                `free-variable fail (attempt ${attempt}): generated Recipe references undeclared ${freeVars.join(', ')}`,
              );
              if (shouldBlindRetry(attempt, 'free-variable-fail')) {
                retryVerdict = 'free-variable-fail';
                continue;
              }
              try {
                const outputView = await this.getOutputView();
                outputView.appendLlmRecipeRejection(file.basename, {
                  failureMode: 'free-variable-fail',
                  unresolvedWikilinks: [],
                  undeclaredNames: freeVars,
                  llmRawOutput: llmRecipe,
                  descriptionBody: extractDescription(v2Body) ?? '',
                });
              } catch { /* panel unavailable; toast alone still fires */ }
              this.notice(
                `${NOTICE_PREFIX}${attemptPrefix(attempt)}${freeIdentifierRejectionMessage(freeVars)} See Forge panel.`,
              );
            } else if (!hasValidStmt) {
              // CW-2200: LLM returned prose / missing-chip explanation,
              // not a Recipe. Preserve prior Recipe + surface guidance.
              // CW-description-prose-hallucination-forge-output-visibility
              // (2026-07-17): route the load-bearing diagnostic into the
              // Forge Output panel; console.warn stays for debug, Notice
              // shortens to a pointer.
              console.warn(
                'CW-2200 non-Recipe LLM output (no Let/Return statement); preserving prior Recipe. Body:',
                llmRecipe.slice(0, 500),
              );
              try {
                const outputView = await this.getOutputView();
                outputView.appendLlmRecipeRejection(file.basename, {
                  failureMode: 'sanitize-fail',
                  unresolvedWikilinks: [],
                  llmRawOutput: llmRecipe,
                  descriptionBody: extractDescription(v2Body) ?? '',
                });
              } catch { /* panel unavailable; toast alone still fires */ }
              this.notice(
                `${NOTICE_PREFIX}/generate returned prose, not a Recipe — see Forge panel for guidance. Running prior Recipe.`,
              );
            } else {
              // Sub-1: closure failed. Surface actionable Notice, keep
              // prior Recipe body untouched, run existing Recipe.
              // CW-description-prose-hallucination-forge-output-visibility
              // (2026-07-17): panel is the primary surface now.
              const unresolvedRaw = closure.ok === false
                ? closure.unresolved
                : [];
              console.warn(
                `CW-2000 closure fail (attempt ${attempt}): unresolved wikilinks in LLM Recipe: ${unresolvedRaw.join(', ') || '(closure ok)'}`,
              );
              if (shouldBlindRetry(attempt, 'closure-fail')) {
                retryVerdict = 'closure-fail';
                continue;
              }
              try {
                const outputView = await this.getOutputView();
                outputView.appendLlmRecipeRejection(file.basename, {
                  failureMode: 'closure-fail',
                  unresolvedWikilinks: unresolvedRaw,
                  llmRawOutput: llmRecipe,
                  descriptionBody: extractDescription(v2Body) ?? '',
                  // Drain 2026-08-24-2360 — a generated self-call used
                  // to arrive here as "unresolved" because the note was
                  // excluded from its own inventory. Drain 1020 put it
                  // back (labeled), so the COMMON path is now the shape
                  // gate, not this one.
                  //
                  // Still reachable, and still needed: the label only
                  // lands if the target is in the vault-notes list at
                  // all. A note the registry has not indexed yet — a
                  // freshly created one, or one whose `type` is not
                  // `action` — is absent from the inventory, so a
                  // self-call to it is genuinely unresolved. Without
                  // this the panel would tell the cohort that the note
                  // open in front of them is not registered.
                  targetSnippetId: snippetIdFromPath(file.path, this.libraryDirNames()),
                });
              } catch { /* panel unavailable; toast alone still fires */ }
              const unresolvedList = unresolvedRaw
                .map((id) => `[[${id}]]`)
                .join(', ');
              this.notice(
                `${NOTICE_PREFIX}${attemptPrefix(attempt)}/generate produced a Recipe referencing ${unresolvedList} — see Forge panel for guidance. Running prior Recipe.`,
              );
            }
          }
          } while (shouldBlindRetry(attempt, retryVerdict));
          // Always continue: transpile current Recipe → Python + run.
          // Preserves runSnippet UX even when LLM Recipe failed (cohort
          // still hears output from prior Recipe → prior Python path).
          if (this.spinner) {
            this.spinner.startImmediate(prefixed('🔥 transpiling Recipe → Python …'));
          }
          try {
            await this.writeSourcePythonBack(file);
          } catch (e) {
            console.error(
              'CW-2000: writeSourcePythonBack failed after Description-canonical Recipe write',
              e,
            );
          }
          // v0.2.310 drain 2026-07-30-1030 — the empty-Recipe guard
          // gated only the transpile, not the run. The "always
          // continue" rationale above assumes a PRIOR Recipe exists to
          // fall back on; on a fresh note it doesn't, so a sanitize-fail
          // left Compute executing against an empty snippet and
          // returning `{result: undefined, stdout: ''}` — an empty
          // output that reads to cohort like a broken Forge rather than
          // a failed generation. Gate the run on the same pure-core the
          // transpile uses, so both halves agree on what "empty" means.
          //
          // No second Notice here: writeSourcePythonBack has already
          // surfaced the empty-Recipe guidance from the identical check
          // on the identical body, and two toasts for one event is
          // noise. A read hiccup proceeds with the run, matching the
          // transpile guard's fail-open posture — a read error must not
          // be able to suppress execution.
          let shouldRun = true;
          try {
            const bodyForRunCheck = await this.app.vault.read(file);
            shouldRun = checkEmptyRecipeForTranspile(
              extractRecipeSection(bodyForRunCheck),
            ).shouldTranspile;
          } catch (e) {
            console.error(
              'empty-Recipe pre-run check read failed; running anyway',
              e,
            );
          }
          if (!shouldRun) {
            console.log(
              '[fresh-note-empty-recipe] skipping compute:',
              file.path,
            );
          } else {
            if (this.spinner) {
              this.spinner.startImmediate(prefixed('🔥 executing …'));
            }
            // v0.2.288 — pass captured file so runSnippet doesn't have
            // to re-query workspace state after the /generate LLM call.
            // The LLM roundtrip can shift focus; pre-v0.2.288 this
            // silently emitted "No active note to run." and lost the run.
            //
            // Drain 2026-08-24-1600 — canonicalLayer threaded too. This
            // is CCQA's check-5 failure, and it is NOT the P1's
            // mechanism: the facet-aware hint (drain 0920) shipped fine
            // in v0.2.365, but this call site dropped the argument, so
            // classifyForgeError saw `undefined` and fell back to the
            // generic "open the note's # Python" wording — on the one
            // branch that is Description-canonical BY CONSTRUCTION.
            // The sibling python-canonical call two hundred lines up
            // has always passed 'python'; this one never passed
            // anything.
            // Drain 2026-08-25-2100 (F4) — was `runSnippet(…, canonicalLayer,
            // file)`. This branch DERIVED (generate + transpile both ran),
            // so the landing is 'synced': the panel opens primed on the
            // freshly-forged note and the cohort presses Run.
            await this.landAfterForge(file, 'synced');
          }
        } finally {
          if (this.spinner) {
            this.spinner.stop();
          }
        }
        return;
      }
      // 'recipe', 'synced', or null (probe failed): standard transpile
      // path. Logged so devs can correlate browser console with which
      // branch fired.
      console.log(
        `${NOTICE_PREFIX}${file.basename} V2 canonical = ${canonicalLayer ?? 'unknown'} → standard transpile path`,
      );
    }

    // v0.2.121 — Option C plugin-side routing. facet_form gate
    // removed; the engine's resolve_action_code always attempts E--
    // transpile and returns null on failure (free-text English).
    // Use routeActionCodeRegen to orchestrate: try E-- via the engine,
    // fall back to /generate (LLM) when E-- can't compile.
    void fm;
    const snippetId = snippetIdFromPath(file.path, this.libraryDirNames());
    const regenResult = await routeActionCodeRegen(snippetId, this.routingDeps());
    if (regenResult.ok === false) {
      // v0.2.230 — use explicit `=== false` so TS narrows to the
      // RoutingFailure variants (each carries `.message`). The `!result.ok`
      // shorthand wasn't being recognized for some reason.
      this.notice(`${NOTICE_PREFIX}${regenResult.message}`);
      return;
    }
    if (regenResult.via === 'e--') {
      // E-- succeeded → write back to # Python facet (matches the
      // v0.2.101 canonical write-back UX).
      try {
        await this.writeSourcePythonBack(file);
      } catch (e) {
        // v0.2.129 — per cc-prompt-queue.md HARD RULE #1 (v0.2.120),
        // caught runtime errors → console.error with originating
        // method name. Was console.warn pre-v0.2.129.
        console.error('forgeSnippet (english-mode): writeSourcePythonBack failed', e);
      }
    }
    // Drain 2026-08-24-1600 — deliberately NOT threaded here.
    // `canonicalLayer` is scoped to the V2-shape block far above and is
    // genuinely out of scope at this tail, which is reached by V1 and
    // free-English notes as well. `undefined` is the honest value for
    // "facet unknown", and the hint table's fallback is written for
    // exactly this case. Widening the variable's scope to satisfy a
    // hint would trade a real invariant for a cosmetic one.
    // Drain 2026-08-25-2100 (F4) — was `runSnippet(…, undefined, file)`.
    // The V1 / free-English tail: whatever derivation this path does has
    // completed by here, so it lands 'synced' like the V2 branch above.
    //
    // 2026-09-13 — this was the one Forge-click outcome with zero
    // user-facing message on success (the sibling no-op/generate
    // branches both narrate). No cue that the click did anything or
    // that Run is the next step reads as "nothing happened," which
    // drain 1145's investigation found is the likely cause of the
    // driver's reported "had to click Forge twice."
    this.notice(`${NOTICE_PREFIX}${file.basename} transpiled — press Run in the Forge panel to execute.`);
    await this.landAfterForge(file, 'synced');
  }

  /** v0.2.126 — shared dependencies for routeActionCodeRegen. Both
   *  the english-mode branch (forgeSnippet) and the moda branch
   *  (dispatchModaBranch) regen English → Python via the same
   *  routing — DRY the deps construction. */
  private routingDeps(): RoutingDeps {
    return {
      resolveActionCode: async (id) => {
        const hostManager = getPyodideHost();
        if (!hostManager) return null;
        const host = await hostManager.getInstance();
        try {
          const code = await host.resolveActionCode(id);
          return code && code.trim().length > 0 ? code : null;
        } catch {
          return null;  // E-- couldn't compile; route to /generate
        }
      },
      hasToken: !!this.settings.transpileServiceToken,
      generate: async (_id) => {
        // Drain 2026-08-27-1830 — end the silent fallback on a
        // Recipe-canonical note.
        //
        // This dep is reached from routeActionCodeRegen's Phase 2 and
        // nowhere else, i.e. exactly when E-- yielded nothing and
        // /generate is about to write Python derived from the
        // DESCRIPTION over a note whose Recipe is the source. Drain
        // 1700 measured that /generate's payload carries no Recipe at
        // all, so the Recipe there is not stale — it was never read.
        //
        // Wired HERE rather than at the two call sites on purpose:
        // forgeSnippet's tail and dispatchModaBranch both build their
        // deps from this one method, so a future third caller cannot
        // forget it. Same reasoning drain 1620 used for putting
        // mayMachineWriteFacet inside writeSourcePythonBack.
        //
        // Non-fatal: a failure to warn must never block the generation
        // the cohort asked for (HARD RULE #1 — console.error naming the
        // method).
        try {
          const noteFile = this.app.vault.getAbstractFileByPath(`${_id}.md`);
          if (noteFile instanceof TFile) {
            const body = await this.app.vault.read(noteFile);
            if (shouldWarnRecipeCanonicalFallback(getFmFieldV2(body, 'source_facet'))) {
              this.notice(
                `${NOTICE_PREFIX}${recipeCanonicalFallbackNotice(noteFile.basename)}`,
                8000,
              );
            }
          }
        } catch (e) {
          console.error('routingDeps.generate: recipe-canonical fallback notice failed', e);
        }
        const ok = await this.generate('Forge failed during generation');
        if (!ok) throw new Error('generate failed');
        // generate() writes the new Python to disk + MEMFS via
        // writeGeneratedCode; subsequent runSnippet picks it up.
        // Return a sentinel; routing result.code is unused for the
        // /generate branch since the write already happened.
        return '<generate-write-completed>';
      },
    };
  }

  /** v0.2.126 — moda branch dispatch. Re-transpile English → Python
   *  BEFORE opening the iframe so the iframe's compute reads fresh
   *  Python. Fixes the v0.2.124 cohort regression where editing
   *  # English on a featured moda snippet (e.g. simulation.md) and
   *  Forge-clicking opened the simulator but ran the OLD cached
   *  Python — engine's resolve_action_code returned cached Python
   *  because canonical moda snippets have no english_hash in
   *  frontmatter (legacy preservation per B7.3).
   *
   *  Decision shape extracted to pure-core
   *  (`moda-dispatch-outcome-core.ts`). Ordering: regen FIRST
   *  (option (a) per v0326 §2.3) — correctness over perceived
   *  responsiveness. ~100-500ms additional wall-clock vs. the
   *  v0.2.124 immediate-open. */
  private async dispatchModaBranch(view: MarkdownView): Promise<void> {
    if (!view.file) return;
    // v0.2.290 CW-2400-A (L59) — capture TFile pre-await. Between the
    // routeActionCodeRegen call at line ~2291 (Pyodide + potential
    // /generate LLM roundtrip for featured moda snippets) and
    // writeSourcePythonBack at line ~2295, view.file's getter can
    // return null. Threading a stable captured `file` keeps the
    // write-back pointed at the intended note.
    const file = view.file;
    const snippetId = snippetIdFromPath(file.path, this.libraryDirNames());
    // v0.2.128 — moda branch passes `force: true` to bypass the
    // engine's legacy `stored_hash is None → return cached` rule
    // that fires on canonical moda snippets without english_hash
    // in cohort state. Confirmed root cause of the v0.2.124-127
    // simulation regression (v0327 H2). Force flag retires when
    // forge-moda content backfill writes english_hash on every
    // snippet OR when V2's `source` field replaces this contract.
    const deps: RoutingDeps = {
      ...this.routingDeps(),
      resolveActionCode: async (id: string) => {
        const hostManager = getPyodideHost();
        if (!hostManager) return null;
        const host = await hostManager.getInstance();
        try {
          const code = await host.resolveActionCode(id, { force: true });
          return code && code.trim().length > 0 ? code : null;
        } catch {
          return null;
        }
      },
    };
    const regenResult = await routeActionCodeRegen(snippetId, deps);
    const outcome = decideModaDispatchOutcome(regenResult);
    if (outcome.kind === 'write-and-open') {
      try {
        await this.writeSourcePythonBack(file);
      } catch (e) {
        // Per cc-prompt-queue.md HARD RULE #1 (v0.2.120): caught
        // runtime errors → console.error with method name.
        console.error('dispatchModaBranch: writeSourcePythonBack failed', e);
      }
    } else if (outcome.kind === 'notice-and-open') {
      this.notice(outcome.notice, 5000);
    }
    // 'open' kind: /generate already wrote Python; nothing to do here.
    await this.openModaView();
    const leaf = this.app.workspace.getLeavesOfType(MODA_VIEW_TYPE)[0];
    if (leaf?.view instanceof ForgeModaView) {
      leaf.view.requestFeaturedRun();
    }
  }

  // v0.2.4 α swap: /generate now POSTs to the hosted transpile
  // service instead of the local engine. The plugin materializes the
  // snippet inventory via Pyodide (same resolver the engine uses) and
  // sends it in the body. Recursive walks are dropped — single
  // snippet per call; the plugin can be enhanced later to walk
  // dependencies client-side if needed.
  //
  // Returns true on success. errorPrefix is set by the Forge-button
  // flow (so notices read "Forge failed during generation: …" rather
  // than the standalone "check console" voice).

  /** v0.2.182 — Walk the vault for `type: action` notes; extract each
   *  one's Description + Inputs for the /generate deps payload. The
   *  hosted service uses this to populate the few-shot Available-chips
   *  list in the system prompt so the LLM picks correct `[[name]]`
   *  references in its output.
   *
   *  v2.0 includes every action note in the vault. v2.1 will add
   *  RAG-style relevance filtering per spec §12.6 — defer.
   *
   *  Notes without a # Description (V1 vault notes) contribute an
   *  empty description string but their snippet_id + Inputs still
   *  reach the prompt, giving the LLM the callable surface.
   */
  private async gatherVaultActionNoteDescriptions(): Promise<AlphaDependencyInfo[]> {
    const out: AlphaDependencyInfo[] = [];
    const libraryDirs = this.libraryDirNames();
    const files = this.app.vault.getMarkdownFiles();
    for (const f of files) {
      const fm = this.app.metadataCache.getFileCache(f)?.frontmatter;
      if (fm?.type !== 'action') continue;
      let body: string;
      try {
        body = await this.app.vault.read(f);
      } catch {
        continue;
      }
      const desc = extractDescription(body).trim();
      const inputs = extractInputs(body).map((d) => d.name);
      const id = snippetIdFromPath(f.path, libraryDirs);
      out.push({ snippet_id: id, description: desc, inputs });
    }
    return out;
  }

  // v0.2.239 — togglePythonVisibility retired per Constitution V2a
  // v11.3 S9 uniform-visibility contract. Python is always visible
  // + editable (seeded by the new-note template with
  // `def compute(context): return None`). Stale facets communicate
  // via title suffix + grayscale dimming (stale-facet-view-plugin).

  /** v0.2.206 — Build the library-note catalog at plugin load by
   *  reading the bundled `assets/engine/forge/<domain>/lib.py` source
   *  files and regex-parsing each. Stored as `libraryNoteIndex` for
   *  fast click-time lookup. Failures (missing file, parse error)
   *  log + leave the index empty — Cmd-click falls through to
   *  Obsidian's default behavior, no crash.
   *
   *  Doesn't include forge.tutorial (no lib.py; tutorial chips are
   *  Python builtins like `print` — handled by the existing
   *  python-builtins-core path, which already intercepts Cmd-click
   *  to prevent stray `print.md` notes).
   */
  private async loadLibraryNoteCatalog(): Promise<void> {
    // Drain 2026-08-25-0100 — the domain list moved to
    // ENGINE_LIB_DOMAINS and gained `core`. It was inline here as
    // ['music', 'moda'], which is how random_float, nth, pick_indices
    // and mcq stayed out of the model's vocabulary.
    const domains = ENGINE_LIB_DOMAINS;
    const perDomain: Record<string, LibraryNote[]> = {};
    for (const domain of domains) {
      const path = `${this.manifest.dir}/assets/engine/forge/${domain}/lib.py`;
      try {
        const src = await this.app.vault.adapter.read(path);
        perDomain[domain] = parseEngineLib(src);
      } catch (e) {
        console.error(
          `loadLibraryNoteCatalog: failed to read ${path}`, e,
        );
        perDomain[domain] = [];
      }
    }
    this.libraryNoteIndex = buildLibraryNoteIndex(perDomain);
    // v0.2.281 — flip the explicit readiness signal AFTER the index is
    // populated so any concurrent forgeSnippet flow reads a consistent
    // state (index populated → signal true, not the reverse).
    this._libraryCatalogLoaded = true;
    console.warn(
      `[Forge library-note catalog] loaded ${this.libraryNoteIndex.size} chips `
      + `(${domains.map(d => `${d}: ${perDomain[d]?.length ?? 0}`).join(', ')})`,
    );
    // v0.2.212 — one-shot vault cleanup of forensic library-note
    // shadows (auto-created empty notes from pre-v0.2.206 Cmd-clicks
    // that didn't get intercepted). Runs async; surfaces via
    // forgeNotice when shadows are removed.
    void this.cleanupForensicLibraryNoteShadows();
  }

  /** v0.2.214 — Properly trash a forensic shadow file. v0.2.212/213
   *  used `vault.trash(file, true)` directly but Obsidian silently
   *  skips trash when there's an open WorkspaceLeaf displaying the
   *  file (no exception thrown — the file just stays on disk and a
   *  stale tab keeps showing it). Driver hit this on the v0.2.213
   *  smoke: the click-time cleanup notice fired ("removed forensic
   *  shadow note: play_at_offsets.md") but `find` showed the file
   *  still present at 0 bytes. The previous session had
   *  play_at_offsets.md open as a tab → vault.trash skipped.
   *
   *  Fix: detach every leaf that's showing the file before trashing.
   *  Then verify via `vault.adapter.exists`. If trash still left the
   *  file (e.g., system trash unavailable on this OS), fall back to
   *  `vault.adapter.remove` so the cleanup is reliable. Returns true
   *  iff the file is gone post-call.
   */
  private async trashForensicShadow(file: TFile): Promise<boolean> {
    // 1. Find every leaf displaying this file. Obsidian's trash
    //    silently no-ops when leaves are still attached.
    const leavesToDetach: WorkspaceLeaf[] = [];
    this.app.workspace.iterateAllLeaves(leaf => {
      const v = leaf.view;
      if (v instanceof MarkdownView && v.file?.path === file.path) {
        leavesToDetach.push(leaf);
      }
    });
    // v0.2.223 — discard the editor buffer BEFORE detach. Obsidian's
    // leaf.detach() is async; if the buffer was dirty (or even
    // marked dirty mid-detach by an autosave debouncer), the view's
    // teardown may flush it back to disk AFTER we've trashed +
    // overwritten with bundle content. Driver smoke on v0.2.221
    // Step 4.1 (re-extract command): edited simulation.md survived
    // the re-extract verbatim because the open editor's buffer
    // re-landed on disk after the bundle overlay copy.
    //
    // setViewData('', true) sets buffer to empty + clears the dirty
    // flag (the `clear=true` arg means "this content is now the
    // baseline; no unsaved changes"). After this, detach completes
    // without writing anything back. Forensic-shadow callers
    // (v0.2.212 cleanup) are unaffected: empty shadows are already
    // empty; setting them empty again is a no-op.
    //
    // Sequence enforced via the pure-core discardThenDetach helper —
    // all discards fire BEFORE any detach, so a mid-sequence flush
    // can't race a not-yet-discarded sibling buffer.
    discardThenDetach(
      leavesToDetach.map(leaf => ({
        leaf,
        view: leaf.view as MarkdownView,
      })),
      (msg, err) => console.error(`trashForensicShadow: ${msg} for ${file.path}`, err),
    );
    // 2. Try system trash (recoverable).
    try {
      await this.app.vault.trash(file, true);
    } catch (e) {
      console.error(
        `trashForensicShadow: vault.trash failed for ${file.path}`, e,
      );
    }
    // 3. Verify. If trash silently skipped, fall back to adapter.remove
    //    (no system-trash fallback; the file goes straight away).
    let stillExists = false;
    try {
      stillExists = await this.app.vault.adapter.exists(file.path);
    } catch (e) {
      console.error(
        `trashForensicShadow: adapter.exists failed for ${file.path}`, e,
      );
    }
    if (stillExists) {
      try {
        await this.app.vault.adapter.remove(file.path);
      } catch (e) {
        console.error(
          `trashForensicShadow: adapter.remove fallback failed for ${file.path}`, e,
        );
        return false;
      }
    }
    return true;
  }

  /** v0.2.221 — "Forge: Re-extract bundled library vault" command
   *  callback. Reads each bundled vault's bundled + extracted
   *  forge.toml version, hands them to the modal, and on confirm
   *  delegates to reExtractBundledVault for the file-system actions.
   *
   *  Caller: command palette entry registered in onload(). */
  private async openReExtractBundledVaultModal(): Promise<void> {
    try {
      const options = await loadBundledVaultOptions(this.app.vault.adapter, this.manifest.dir);
      new ReExtractBundledVaultModal(this.app, {
        options,
        onConfirm: (vaultName) => this.reExtractBundledVault(vaultName),
      }).open();
    } catch (e) {
      console.error('openReExtractBundledVaultModal failed', e);
      this.notice(prefixed('re-extract command failed — see console.'));
    }
  }

  /** v0.2.221 — actually perform the re-extract for one bundled vault.
   *
   *  Flow:
   *  1. Walk the bundled-asset side (`plugin-assets/vaults/<name>/`)
   *     + the extracted side (`<vault-root>/<name>/`) and build path →
   *     sha256 maps.
   *  2. Hand both maps to decideReExtractActions (pure-core).
   *  3. For each filesToTrash: look up TFile + trashForensicShadow
   *     (leaf-detach + verify + adapter.remove fallback).
   *  4. Copy each bundled file to the extracted location via
   *     writeBinary (tolerates pre-existing files; mkdir's parent
   *     dirs as needed). filesUntouched get overwritten with
   *     identical bytes — cheap, keeps the implementation simple.
   *  5. forgeNotice + forgeOutput summarizing the counts. */
  private async reExtractBundledVault(vaultName: string): Promise<void> {
    // v0.2.230 — widen BUNDLED_VAULT_NAMES to readonly string[] for the
    // includes check so a string arg satisfies it. The literal tuple
    // type gives us the BundledVaultName union elsewhere; here we
    // only need a runtime membership check.
    if (!(BUNDLED_VAULT_NAMES as readonly string[]).includes(vaultName)) {
      this.notice(`${NOTICE_PREFIX}'${vaultName}' is not a bundled library vault.`);
      return;
    }
    const adapter = this.app.vault.adapter;
    const bundledRoot = `${bundledVaultsRoot(this.manifest.dir)}/${vaultName}`;
    const extractedRoot = vaultName;

    if (!(await adapter.exists(bundledRoot))) {
      this.notice(`${NOTICE_PREFIX}bundled '${vaultName}' missing from plugin assets; cannot re-extract.`);
      return;
    }

    // Drain 2026-08-25-0120 — the manual command gets the same ONE
    // rolling backup as the auto-on-drift path.
    //
    // COPY, not move, and the difference is deliberate. The auto path
    // deletes the tree wholesale, so it can rename it away. This path's
    // whole value is its per-file diff — which files the cohort member
    // actually edited, trashed individually so macOS Trash can recover
    // them. Renaming the tree away first would empty `extractedFiles`
    // and turn every count into "restored", destroying the forensics
    // the command exists to produce. Snapshot first, then proceed
    // unchanged.
    if (await adapter.exists(extractedRoot)) {
      await snapshotToRollingBackup(adapter, extractedRoot);
    }

    try {
      const bundledFiles = await listAllFilesWithHash(adapter, bundledRoot);
      const extractedFiles = (await adapter.exists(extractedRoot))
        ? await listAllFilesWithHash(adapter, extractedRoot)
        : new Map<string, string>();
      const decision = decideReExtractActions(extractedFiles, bundledFiles);

      // Trash edited-locally files. Look up TFile via getAbstractFileByPath;
      // skip silently if it's not a TFile (race: file vanished, or the
      // walker picked up something Obsidian doesn't model as a TFile).
      let trashed = 0;
      for (const relPath of decision.filesToTrash) {
        const fullPath = `${extractedRoot}/${relPath}`;
        const af = this.app.vault.getAbstractFileByPath(fullPath);
        if (af instanceof TFile) {
          if (await this.trashForensicShadow(af)) trashed += 1;
        } else {
          // Not modeled as a TFile — fall back to adapter.remove so the
          // overwrite-from-bundle step doesn't write into stale bytes.
          try {
            await adapter.remove(fullPath);
            trashed += 1;
          } catch (e) {
            console.error(`reExtractBundledVault: adapter.remove ${fullPath} failed`, e);
          }
        }
      }

      // v0.2.229 — trash bundle-dropped files too (closes Pebble 1).
      // The bundle is authoritative for the library subdir; files in
      // extracted-not-in-bundle were either dropped by a newer bundle
      // version (the common case: forge-music v0.7.0 dropped 8 files)
      // or manually authored. Either way, trash via system trash so
      // cohort can recover via macOS Trash if needed. Surface the
      // names so cohort knows what was moved.
      let bundleDroppedTrashed = 0;
      // Drain 2026-10-11-0900 §2 — "not in the bundle" does not mean "not the user's": only a file the extraction MANIFEST lists
      // (i.e. the plugin put it there) is trashed. A note the user authored in the library folder is left alone.
      const libraryManifest = await readLibraryManifest(this.app, this.manifest.dir, vaultName);
      const notOurs: string[] = [];
      for (const relPath of decision.filesBundleDropped) {
        if (!libraryManifest || !(relPath in libraryManifest)) {
          notOurs.push(relPath);
          continue;
        }
        const fullPath = `${extractedRoot}/${relPath}`;
        const af = this.app.vault.getAbstractFileByPath(fullPath);
        if (af instanceof TFile) {
          if (await this.trashForensicShadow(af)) bundleDroppedTrashed += 1;
        } else {
          try {
            await adapter.remove(fullPath);
            bundleDroppedTrashed += 1;
          } catch (e) {
            console.error(`reExtractBundledVault: adapter.remove ${fullPath} failed`, e);
          }
        }
      }

      // Re-copy bundled-canonical content. Walks bundled tree, mirrors
      // each file into the extracted location. mkdir-tolerant of pre-
      // existing parent dirs (the user-authored / filesUntouched cases).
      await copyBundledOverlay(adapter, bundledRoot, extractedRoot);
      // The vault now holds the bundle's files: record their hashes so later per-file drift sees them as unedited.
      await recordLibraryManifestFromBundle(this.app, this.manifest.dir, vaultName);

      let summary =
        `Re-extracted '${vaultName}': ${trashed} edited file(s) trashed, ` +
        `${decision.filesUntouched.length} already-canonical, ` +
        `${decision.filesToCreate.length} restored`;
      if (bundleDroppedTrashed > 0) {
        const trashedNames = decision.filesBundleDropped.filter((r) => !notOurs.includes(r));
        const sample = trashedNames.slice(0, 3).join(', ');
        const more = trashedNames.length > 3 ? `, +${trashedNames.length - 3} more` : '';
        summary += `, ${bundleDroppedTrashed} bundle-dropped file(s) moved to system trash (${sample}${more})`;
      }
      if (notOurs.length > 0) {
        summary += `; ${notOurs.length} other file(s) in the folder are yours and were left alone`;
      }
      summary += '.';
      console.log(`${NOTICE_PREFIX}${summary}`);
      this.notice(`${NOTICE_PREFIX}${summary}`, bundleDroppedTrashed > 0 ? 12000 : 8000);
    } catch (e) {
      console.error(`reExtractBundledVault('${vaultName}') failed`, e);
      this.notice(`${NOTICE_PREFIX}re-extract '${vaultName}' failed — see console.`);
    }
  }

  /** v0.2.212 — Scan vault for files whose basename matches an engine
   *  chip and trash the ones that classify as forensic (empty Obsidian
   *  auto-creations). Preserves intentional shadows (cohort wrote real
   *  content). Uses system trash (recoverable) — never `vault.delete`.
   *
   *  Bug fixed: the v0.2.211 driver smoke surfaced empty `kick.md`,
   *  `play_at_offsets.md`, `play_at_beats.md` at vault root from
   *  pre-v0.2.206 Cmd-clicks. With those present, the v0.2.206
   *  "vault wins" rule kept opening them — cohort never discovered
   *  LibraryNoteView. This sweep + the click-time forensic branch in
   *  decideLibraryNoteClick close the trap.
   */
  private async cleanupForensicLibraryNoteShadows(): Promise<void> {
    if (this.libraryNoteIndex.size === 0) return;
    const cleaned: string[] = [];
    const preserved: string[] = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      const bare = file.basename;
      if (!this.libraryNoteIndex.has(bare)) continue;
      // Plugin-internal paths can never be cohort shadows.
      if (file.path.includes('.obsidian/')) continue;
      if (file.path.includes('assets/vaults/')) continue;
      if (file.path.includes('assets/engine/')) continue;
      let raw: string;
      try {
        raw = await this.app.vault.cachedRead(file);
      } catch (e) {
        console.error(
          `cleanupForensicLibraryNoteShadows: read failed for ${file.path}`, e,
        );
        continue;
      }
      const classification = classifyVaultShadow(raw, bare);
      if (classification === 'forensic') {
        if (await this.trashForensicShadow(file)) {
          cleaned.push(file.path);
        }
      } else {
        preserved.push(file.path);
      }
    }
    if (cleaned.length > 0) {
      // v0.2.246 drain 2026-07-03-0400 — was forgeOutput (panel-
      // persistent). Forensic-shadow cleanup fires rarely + is
      // event-driven; a transient toast matches the semantic weight.
      // Panel is reserved for compute results + tracebacks cohort
      // needs to keep visible while debugging.
      loggedNotice(
        `${NOTICE_PREFIX}removed ${cleaned.length} forensic library-note shadow note(s): `
          + cleaned.join(', '),
        6000,
      );
      console.warn(
        `[Forge library-note shadow cleanup] removed ${cleaned.length}; `
          + `preserved ${preserved.length}.`,
      );
    } else if (preserved.length > 0) {
      console.warn(
        `[Forge library-note shadow cleanup] no forensic shadows; `
          + `preserved ${preserved.length} intentional shadow(s): `
          + preserved.join(', '),
      );
    }
  }

  /** v0.2.206 — Wikilink click interceptor. v0.2.212 — extended with
   *  the forensic-shadow heuristic. Fast-rejects non-chip wikilinks
   *  so 95%+ of cohort clicks (snippet → snippet) skip the async
   *  path entirely. When the bare target matches a chip, defers the
   *  decision to handleLibraryNoteClickAsync because the classifier
   *  needs the resolved file's raw content (async vault read).
   */
  private maybeInterceptLibraryNoteClick(evt: MouseEvent): void {
    // v0.2.213 — CM6 fallback. v0.2.206-v0.2.212 used only
    // `closest('a.internal-link')`, which is the reading-mode-only
    // shape. Source mode + many live-preview shapes use CM6
    // decorated spans with class `.cm-hmd-internal-link` /
    // `.cm-link` and NO surrounding <a>. resolveLibraryNoteClickTarget
    // walks the full selector chain + data-href / href / textContent
    // fallback. Per v0.2.211 + v0.2.212 driver smokes: without this,
    // the interceptor never fired in source mode → Obsidian default
    // link-create reopened forensic shadows even after the v0.2.212
    // cleanup ran. Mirrors the working pattern at main.ts:721-726
    // (the `a.internal-link` / `span.cm-hmd-internal-link` walk with a
    // `data-href ?? innerText` fallback).
    const resolved = resolveLibraryNoteClickTarget(
      evt.target as Element | null,
    );
    if (!resolved) return;
    // Fast reject: not a chip → let Obsidian handle (snippet →
    // snippet wikilinks etc. take zero-latency default path).
    if (!this.libraryNoteIndex.has(resolved.bare)) return;
    // Defer for async classification + dispatch.
    evt.preventDefault();
    evt.stopPropagation();
    void this.handleLibraryNoteClickAsync(resolved.href, resolved.bare);
  }

  /** v0.2.212 — async dispatch for library-note wikilink clicks.
   *  Reads the resolved file's content (if any), runs the forensic-
   *  shadow classifier via decideLibraryNoteClick, then either:
   *    - opens LibraryNoteView (and trashes the shadow if forensic)
   *    - opens the resolved vault note (intentional shadow)
   *    - falls through to Obsidian's default link-create behavior
   */
  private async handleLibraryNoteClickAsync(
    href: string, bare: string,
  ): Promise<void> {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const sourcePath = view?.file?.path ?? '';
    const resolved = this.app.metadataCache.getFirstLinkpathDest(
      href, sourcePath,
    );
    let rawContent: string | null = null;
    if (resolved) {
      try {
        rawContent = await this.app.vault.cachedRead(resolved);
      } catch (e) {
        console.error(
          'handleLibraryNoteClickAsync: vault.cachedRead failed', e,
        );
      }
    }
    const decision = decideLibraryNoteClick(
      href,
      resolved !== null,
      this.libraryNoteIndex.has(bare),
      rawContent,
    );
    if (decision.action === 'open-library-note') {
      if (decision.shadowToCleanup && resolved) {
        if (await this.trashForensicShadow(resolved)) {
          // v0.2.246 drain 2026-07-03-0400 — was forgeOutput
          // (panel-persistent). See sweep-time twin at line ~2810
          // for rationale.
          loggedNotice(
            `${NOTICE_PREFIX}removed forensic shadow note: ${resolved.path}`, 5000,
          );
        }
      }
      await this.openLibraryNoteView(decision.chipName);
      return;
    }
    // open-vault-note path.
    if (resolved) {
      // Existing intentional shadow — open it in the current leaf.
      const leaf = this.app.workspace.getLeaf(false);
      await leaf.openFile(resolved);
      return;
    }
    // No resolved file: let Obsidian create one (default behavior).
    await this.app.workspace.openLinkText(href, sourcePath, false);
  }

  /** Open LibraryNoteView for the named chip, splitting the active
   *  leaf so the Recipe stays open. No-op if the chip is unknown
   *  (defensive — interceptor shouldn't call this in that case). */
  private async openLibraryNoteView(chipName: string): Promise<void> {
    if (!this.libraryNoteIndex.has(chipName)) {
      await this.forgeOutput(
        `Engine library note "${chipName}" not found in catalog.`, 'error',
      );
      return;
    }
    const leaf = this.app.workspace.getLeaf('tab');
    await leaf.setViewState({
      type: LIBRARY_NOTE_VIEW_TYPE,
      active: true,
      state: { chipName },
    } as any);
    this.app.workspace.revealLeaf(leaf);
  }

  /** v0.2.205 — Implicit locking Phase 2.5 §2.3: refresh the status
   *  bar's canonical-layer badge for the currently active note.
   *  Called on active-leaf-change, file-open, and vault.modify of the
   *  active file. Resilient to: no active markdown view, V1 notes
   *  (cleared label), and probe failures (label says "probe failed"
   *  for discoverability).
   */
  private async refreshSourceLayerStatusBar(): Promise<void> {
    if (!this.sourceLayerStatusBarItem) return;
    // 2026-11-20-1005 (F3): while a PANEL (the Forge panel after a Run, the edges view) is the active leaf there is no markdown view, but the last active NOTE is still the note the bar speaks of: it keeps saying that note's state
    // (it used to go blank until the note's tab was clicked again). Blank only when there is no note, or the file is not a note.
    const file = this.app.workspace.getActiveViewOfType(MarkdownView)?.file ?? this.app.workspace.getActiveFile();
    if (!file || file.extension !== 'md') {
      this.sourceLayerStatusBarItem.setText('');
      this.sourceLayerStatusBarItem.title = '';
      return;
    }
    try {
      const body = await this.app.vault.read(file);
      // 2026-10-29-0920: the bar and the facet headings are fed by ONE function (source-layer-status-of-body-core), so "synced" is never said of a note whose heading says a facet is out of date or still a stub.
      const status = await sourceLayerStatusOf(body);
      const named = messageDelivery.isScoreFirst() ? namedSourceLayer(status.canonical, status.effective, status.staleFacets) : status.canonical;          // 2026-11-29-1060
      this.sourceLayerStatusBarItem.setText(
        sourceLayerStatusLabel(status.isV2, named, status.staleFacets),
      );
      this.sourceLayerStatusBarItem.title =
        sourceLayerStatusTooltip(status.canonical, status.staleFacets);
    } catch (e) {
      console.error('refreshSourceLayerStatusBar: vault.read failed', e);
      this.sourceLayerStatusBarItem.setText('');
      this.sourceLayerStatusBarItem.title = '';
    }
  }

  /** v0.2.196 — Report the current canonical layer for the active
   *  note via forgeOutput. Diagnostic command for the implicit-locking
   *  state machine; Phase 2.5 also surfaces this in a status bar
   *  entry with live updates (see refreshSourceLayerStatusBar). */
  private async showSourceLayer(): Promise<void> {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file) {
      this.notice(prefixed('no active note to probe.'));
      return;
    }
    // v0.2.290 CW-2400-A (L59) — capture TFile pre-await so downstream
    // notice-text interpolations don't read `view.file` after
    // whichLayerIsSource's multi-facet hash compute. TFile is stable;
    // view.file getter can go null across the await.
    const file = view.file;
    const body = await this.app.vault.read(file);
    try {
      const canonical = await whichLayerIsSource(body, {
        extractDescription,
        extractRecipeSection,
        extractPythonSection,
        getFrontmatterField: getFmFieldV2,
      });
      const msg = canonical === 'synced'
        ? `${NOTICE_PREFIX}${file.basename} → synced (all facets match their hashes).`
        : `${NOTICE_PREFIX}${file.basename} → ${canonical} canonical (last hand-edited).`;
      await this.forgeOutput(msg, 'info');
    } catch (e) {
      console.error('showSourceLayer: probe failed', e);
      await this.forgeOutput(
        `${NOTICE_PREFIX}canonical-layer probe failed — ${e}`,
        'error',
      );
    }
  }

  private async generate(errorPrefix?: string): Promise<boolean> {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file) {
      this.notice('No active note to generate.');
      return false;
    }

    // v0.2.26: qualified snippet_id for library subdir files.
    const snippetId = snippetIdFromPath(view.file.path, this.libraryDirNames());
    const settings = this.settings;

    // Fail-fast on empty token: actionable Notice without spending a
    // network round-trip discovering a 401.
    if (!settings.transpileServiceToken) {
      const msg = 'Set your transpile token in Settings → Forge Actions (Beta) → Transpile token before using /generate.';
      this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg}`);
      return false;
    }

    console.log(prefixed('generate (α)'), {
      snippetId,
      serviceUrl: settings.transpileServiceUrl,
    });

    const modal = new ForgeGenerationModal(this.app, `Generating Python for ${snippetId}…`);
    modal.open();

    try {
      // 1. Materialize the inventory via Pyodide. Same resolver path
      //    the local compute uses, so A4 shadows + A5.1 library subdirs
      //    are honored. Pyodide is lazy-init; first /generate call pays
      //    the ~1.5s warm-up cost.
      //
      // v0.2.19: pre-flight sync to close the vault.on('modify')
      // race. Cmd-S → modify event fires async → Forge-click within
      // ~100ms can beat the handler to /generate. Reading fresh disk
      // content + syncing to MEMFS synchronously here makes the
      // timing local to the Forge-click handler instead of dependent
      // on hook completion. v0.2.18's hook remains as belt-and-
      // suspenders for the between-clicks case.
      //
      // v0.2.133 — dual-path note (per v0.2.129 §2.3 audit + v0.2.133
      // §3 re-audit). `generate()` is called by TWO paths:
      //   1. forgeSnippet → routingDeps.generate (english-mode regen).
      //      forgeSnippet's v0.2.102 top-level pre-flight ALREADY
      //      syncs disk → MEMFS before this point, so for this path
      //      the sync below is redundant (idempotent — harmless).
      //   2. The 'forge-generate' command-palette callback (line ~680).
      //      No upstream sync; relies entirely on THIS pre-flight.
      // Decision: keep the in-generate() sync as defense-in-depth so
      // path 2 doesn't silently regress if forgeSnippet's pre-flight
      // ever moves or path 2 expands. By design, not duplication to
      // refactor away.
      let payload: AlphaGenerateRequest;
      try {
        const pyodideHost = getPyodideHost();
        if (!pyodideHost) {
          throw new Error('Pyodide host not initialized');
        }
        const host = await pyodideHost.getInstance();

        // v0.2.19: pre-flight disk→MEMFS sync. Best-effort: if the
        // file can't be located or read, fall through to the
        // preflight inventory call which still refreshes from
        // whatever MEMFS currently contains.
        try {
          const file = this.app.vault.getAbstractFileByPath(`${snippetId}.md`);
          if (file instanceof TFile) {
            const freshContent = await this.app.vault.read(file);
            await host.syncUserVaultFile(file.path, freshContent);
          }
        } catch (e) {
          console.error('generate: pre-flight sync failed before /generate', e);
        }

        const inv = await host.preflightThenInventory(snippetId);
        const callablesForThisRun = await this.buildGenerateCallables(snippetId);
        payload = {
          snippet_id: inv.snippet_id,
          // Drain 2026-08-25-1630 §3 — strip the authoring hint's lines
          // when the Description also carries real content. The cohort
          // move is to APPEND under the placeholder rather than replace
          // it, and the hint then travels to /generate as if it were
          // part of the spec — the model is handed "Describe what this
          // note should do" alongside the thing it is meant to build.
          // Placeholder-alone still resolves to empty, so the
          // is-this-note-still-blank callers are unaffected.
          description: stripPlaceholderLines(inv.description),
          english: inv.english,
          inputs: inv.inputs,
          generation_notes: inv.generation_notes,
          deps: inv.deps,
          // active_domains plumbs forge.toml's `domains` field
          // through to the system prompt. null = "all registered"
          // (back-compat for vaults without forge.toml); empty array
          // = core-only; specific list = that subset.
          active_domains:
            this.activeDomains === null ? null : Array.from(this.activeDomains),
          // Drain 2026-09-09-0930 (BYOK Phase 1). See
          // byok-key-resolution-core.ts for the toggle/empty-key
          // decision — pure-core, directly tested there.
          user_anthropic_key: resolveUserAnthropicKey(settings),
          // Drain 2026-08-24-1000 — the resolvable universe, shown to
          // the model. Stored on the way out so the closure check
          // validates against this exact list (§8: one fact, one
          // definition).
          ...(() => {
            const c = (this.lastGenerateCallables = callablesForThisRun);
            return c ? { callables: c } : {};
          })(),
        };
      } catch (e) {
        console.error(prefixed('inventory materialization failed'), e);
        const detail = e instanceof Error ? e.message : String(e);
        this.notice(errorPrefix ? `${errorPrefix}: inventory failed — ${detail}` : `${NOTICE_PREFIX}inventory failed — ${detail}`);
        return false;
      }

      // 2. POST to the hosted service.
      let response;
      try {
        response = await generateSnippetAlpha(
          settings.transpileServiceUrl,
          settings.transpileServiceToken,
          payload,
        );
      } catch (e) {
        // Transport-level (DNS, TCP, TLS handshake). The hosted-α
        // path uses requestUrl + throw:false so HTTP non-2xx never
        // gets here — only true network failures.
        console.error('Forge Generate Error (transport):', e);
        const detail = e instanceof Error ? e.message : String(e);
        const msg = `Could not reach transpile service at ${settings.transpileServiceUrl}. Check your internet connection + Settings → Forge Actions (Beta) → Transpile service URL. (${detail})`;
        this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg}`);
        return false;
      }

      if (response.status === 200) {
        const code: string | undefined = response.json?.code;
        const returnedId: string = response.json?.snippet_id ?? snippetId;
        // Drain 2026-08-05-1700 — the service now validates its own
        // output (transpile 0.2.18). parsed_ok=false means the LLM
        // never produced a parseable Recipe within the retry budget:
        // surface the service's actionable error (it names the
        // Description as the fix locus) and write NOTHING.
        if (response.json?.parsed_ok === false) {
          // Drain 2026-08-10-1840 — see the sibling recipe-dialect
          // site for the full rationale; same structured-Notice route.
          const structuredRefusal = forgeErrorFromGenerateRefusal(response.json);
          // Drain 2026-08-13-0155 — notice() used to fire HERE, before the
          // card. It is not a toast (v0.2.184 routed it to forgeOutput), so
          // it wrote a red line into the same panel carrying the same cause
          // the card already shows — the duplicate CCQA's batch-6 smoke saw.
          // Moved into the catch, which is the fallback the old comment
          // already claimed it was.
          try {
            const outputView = await this.getOutputView();
            outputView.appendForgeError(snippetId, structuredRefusal);
          } catch {
            this.notice(errorPrefix ? `${errorPrefix}: ${structuredRefusal.cause}` : `${NOTICE_PREFIX}${structuredRefusal.cause}`);
          }
          return false;
        }
        if (typeof response.json?.attempts === 'number' && response.json.attempts > 1) {
          this.forgeOutput(`${NOTICE_PREFIX}/generate needed ${response.json.attempts} attempts to produce parseable output.`);
        }
        if (!code) {
          const msg = 'Service returned empty code field';
          this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg} — check console.`);
          console.error(prefixed('empty α response'), response.json);
          return false;
        }
        await this.writeGeneratedCode({ [returnedId]: code });
        if (!errorPrefix) {
          this.notice(`${NOTICE_PREFIX}${returnedId} written.`);
        }
        return true;
      }

      // Non-2xx path. Map status + detail shape to the right
      // actionable Notice. The α service preserves the engine's
      // Anthropic-error translation: {error, retryable,
      // upstream_status, kind} for 502/503; FastAPI's {detail:str}
      // for everything else (including 401).
      const detail = response.json?.detail;
      const status = response.status;
      console.error('Forge α Generate Error:', { status, detail });
      const noticeText = this.formatAlphaErrorNotice(
        status, detail, settings.transpileServiceUrl, errorPrefix);
      this.notice(noticeText);
      return false;
    } catch (outer) {
      console.error(prefixed('unexpected error in generate'), outer);
      const detail = outer instanceof Error ? outer.message : String(outer);
      this.notice(errorPrefix ? `${errorPrefix}: ${detail}` : prefixed('unexpected error — check console.'));
      return false;
    } finally {
      modal.finish();
    }
  }

  /** v0.2.277 CW-2000 Option A — LLM call for Description → Recipe.
   *  Mirrors generate()'s inventory-materialization + POST logic but
   *  sends dialect='recipe' and returns the raw Recipe text on success
   *  (or null on any failure — Notice is surfaced here). Caller
   *  (forgeSnippet's Description-canonical branch) does the closure
   *  check + replaceRecipeSection write on success. Intentional
   *  duplication with generate() — separate paths avoid re-entering
   *  generate()'s writeGeneratedCode side effect. Followup drain to
   *  factor a shared _postToGenerate helper if maintenance cost surfaces.
   */
  private async _llmGenerateRecipe(errorPrefix?: string): Promise<string | null> {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file) {
      this.notice('No active note to generate Recipe from.');
      return null;
    }
    const snippetId = snippetIdFromPath(view.file.path, this.libraryDirNames());
    const settings = this.settings;
    if (!settings.transpileServiceToken) {
      const msg = 'Set your transpile token in Settings → Forge Actions (Beta) → Transpile token before using /generate.';
      this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg}`);
      return null;
    }
    console.log(prefixed('_llmGenerateRecipe (α, dialect=recipe)'), {
      snippetId,
      serviceUrl: settings.transpileServiceUrl,
    });
    const modal = new ForgeGenerationModal(this.app, `Generating Recipe for ${snippetId}…`);
    modal.open();
    try {
      let payload: AlphaGenerateRequest;
      try {
        const pyodideHost = getPyodideHost();
        if (!pyodideHost) throw new Error('Pyodide host not initialized');
        const host = await pyodideHost.getInstance();
        // Drain 2026-08-05-0810 — sync the ACTIVE FILE, not a path
        // reconstructed from its snippet id.
        //
        // The previous shape looked up `${snippetId}.md`. For a note in
        // a non-library subdirectory, snippetIdFromPath returns the
        // BASENAME ONLY, so the round-trip resolves to a vault-root
        // path that does not exist:
        //
        //   music_theory/exercises/complete_this_scale_submit.md
        //     -> snippetId  'complete_this_scale_submit'
        //     -> lookup     'complete_this_scale_submit.md'   (root) -> null
        //
        // `getAbstractFileByPath` returned null, `instanceof TFile` was
        // false, and the sync was skipped in silence. preflightThenInventory
        // then read whatever MEMFS last held — persistent stale bytes,
        // which is precisely how a Recipe reverts to an older version
        // byte-for-byte rather than partially.
        //
        // `view.file` is the file we already have. It cannot fail to
        // round-trip because there is no round trip.
        //
        // Failure is now LOUD and ABORTS. Proceeding on a failed sync
        // means generating against content nobody chose, and the
        // resulting Recipe overwrites the real one — silently doing
        // that is worse than not generating.
        try {
          const freshContent = await this.app.vault.read(view.file);
          await host.syncUserVaultFile(view.file.path, freshContent);
        } catch (e) {
          console.error('_llmGenerateRecipe: pre-flight MEMFS sync failed', e);
          const detail = e instanceof Error ? e.message : String(e);
          this.notice(
            `${NOTICE_PREFIX}could not sync ${view.file.basename} before generating — `
            + `aborting rather than generating from a stale copy. (${detail})`,
          );
          return null;
        }
        const inv = await host.preflightThenInventory(snippetId);
        const callablesForThisRun = await this.buildGenerateCallables(snippetId);
        payload = {
          snippet_id: inv.snippet_id,
          // Drain 2026-08-25-1630 §3 — strip the authoring hint's lines
          // when the Description also carries real content. The cohort
          // move is to APPEND under the placeholder rather than replace
          // it, and the hint then travels to /generate as if it were
          // part of the spec — the model is handed "Describe what this
          // note should do" alongside the thing it is meant to build.
          // Placeholder-alone still resolves to empty, so the
          // is-this-note-still-blank callers are unaffected.
          description: stripPlaceholderLines(inv.description),
          english: inv.english,
          inputs: inv.inputs,
          generation_notes: inv.generation_notes,
          deps: inv.deps,
          active_domains:
            this.activeDomains === null ? null : Array.from(this.activeDomains),
          // Drain 2026-09-09-0930 (BYOK Phase 1). See
          // byok-key-resolution-core.ts for the toggle/empty-key
          // decision — pure-core, directly tested there.
          user_anthropic_key: resolveUserAnthropicKey(settings),
          // Drain 2026-08-24-1000 — see the sibling payload above. This
          // is the Recipe-dialect path the Description-canonical
          // auto-forge uses, i.e. the one whose closure check rejected
          // the driver's `[[random_float]]`.
          ...(() => {
            const c = (this.lastGenerateCallables = callablesForThisRun);
            return c ? { callables: c } : {};
          })(),
          // CW-2000 core: request Recipe (V2 dialect), NOT Python (V1 default).
          dialect: 'recipe',
        };
      } catch (e) {
        console.error(prefixed('inventory materialization failed (recipe dialect)'), e);
        const detail = e instanceof Error ? e.message : String(e);
        this.notice(
          errorPrefix
            ? `${errorPrefix}: inventory failed — ${detail}`
            : `${NOTICE_PREFIX}inventory failed — ${detail}`,
        );
        return null;
      }
      let response;
      try {
        response = await generateSnippetAlpha(
          settings.transpileServiceUrl,
          settings.transpileServiceToken,
          payload,
        );
      } catch (e) {
        console.error('Forge Generate Error (transport, recipe dialect):', e);
        const detail = e instanceof Error ? e.message : String(e);
        const msg = `Could not reach transpile service at ${settings.transpileServiceUrl}. Check your internet connection + Settings → Forge Actions (Beta) → Transpile service URL. (${detail})`;
        this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg}`);
        return null;
      }
      if (response.status === 200) {
        const code: string | undefined = response.json?.code;
        // Drain 2026-08-05-1700 — see the sibling check in the V1
        // path. parsed_ok=false: surface the service's actionable
        // error, write nothing, return null so the caller treats it
        // as generation-failed rather than empty-code mystery.
        if (response.json?.parsed_ok === false) {
          // Drain 2026-08-10-1840 — route through the structured
          // Notice card (same component every other migrated error
          // class uses) instead of a Notice toast + plain log line.
          // The old code also left a THIRD line from the downstream
          // empty-Recipe guard; that guard fires unconditionally on
          // whatever Recipe body is on disk, so it's suppressed here
          // via the early `return null` (unchanged) — this refusal
          // never reaches that guard's caller with anything to guard.
          const structuredRefusal = forgeErrorFromGenerateRefusal(response.json);
          // Drain 2026-08-13-0155 — notice() used to fire HERE, before the
          // card. It is not a toast (v0.2.184 routed it to forgeOutput), so
          // it wrote a red line into the same panel carrying the same cause
          // the card already shows — the duplicate CCQA's batch-6 smoke saw.
          // Moved into the catch, which is the fallback the old comment
          // already claimed it was.
          try {
            const outputView = await this.getOutputView();
            outputView.appendForgeError(snippetId, structuredRefusal);
          } catch {
            this.notice(errorPrefix ? `${errorPrefix}: ${structuredRefusal.cause}` : `${NOTICE_PREFIX}${structuredRefusal.cause}`);
          }
          return null;
        }
        if (typeof response.json?.attempts === 'number' && response.json.attempts > 1) {
          this.forgeOutput(`${NOTICE_PREFIX}/generate needed ${response.json.attempts} attempts to produce parseable output.`);
        }
        if (!code) {
          const msg = 'Service returned empty code field';
          this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg} — check console.`);
          console.error(prefixed('empty α response (recipe dialect)'), response.json);
          return null;
        }
        // Q4: log proceduralness pushback (if returned) but do NOT open
        // modal in auto-forge path. Cohort clicked Forge; they expect
        // it to run. Followup drain wires the modal for an explicit
        // "Rewrite Description" command if UX surfaces the need.
        const pushback = response.json?.pushback;
        if (pushback && typeof pushback === 'object') {
          console.log(
            `${NOTICE_PREFIX}proceduralness pushback (score=${pushback.proceduralness}) — auto-forge proceeds without modal (Q4).`,
          );
        }
        // drain 2026-07-31-1100 — completion log.
        //
        // The entry log above fires BEFORE the network call, so on its
        // own it cannot distinguish "response landed" from "response in
        // flight". Drain 1030 read the entry log's position in the
        // console stream as evidence of a race and was wrong; drain 2330
        // spent a cycle on the same ambiguity. One line here settles it.
        //
        // The preview is the load-bearing part: when /generate returns
        // something that sanitizes to nothing, THIS is where the raw
        // output is visible. CCQA's 2026-07-31 report describes exactly
        // that gap — a silently-empty Recipe with no way to see what the
        // LLM actually said. Capped so a long Recipe doesn't flood the
        // console; `chars` carries the true length.
        console.log(prefixed('_llmGenerateRecipe (α) returned'), {
          chars: code.length,
          lines: code.split('\n').length,
          preview: code.length > 300 ? `${code.slice(0, 300)}…` : code,
        });
        return code;
      }
      const detail = response.json?.detail;
      const status = response.status;
      console.error('Forge α Generate Error (recipe dialect):', { status, detail });
      const noticeText = this.formatAlphaErrorNotice(
        status, detail, settings.transpileServiceUrl, errorPrefix);
      this.notice(noticeText);
      return null;
    } catch (outer) {
      console.error(prefixed('unexpected error in _llmGenerateRecipe'), outer);
      const detail = outer instanceof Error ? outer.message : String(outer);
      this.notice(errorPrefix ? `${errorPrefix}: ${detail}` : prefixed('unexpected error — check console.'));
      return null;
    } finally {
      modal.finish();
    }
  }

  /** v0.2.277 CW-2000 / v0.2.278 CW-2100 — collect the flat set of
   *  known snippet IDs for chip-palette closure check after LLM Recipe
   *  generation. Two sources merged:
   *
   *  1. Pyodide-hosted vault registry (getConnectInventory) — vault
   *     notes. Bare IDs + qualified `vault/id` + sub-path basename
   *     (mirrors the vault registry's find_qualified_by_bare semantic).
   *  2. Engine library chip catalog (this.libraryNoteIndex) — chips
   *     from `forge/<domain>/lib.py` known to the plugin via
   *     parseEngineLib. CW-2100 fix: pre-fix these were omitted, so
   *     LLM Recipes referencing legitimate engine chips (kick, snare,
   *     show_score, voices_canonical, play_at_offsets, etc.) were
   *     false-positive rejected by closure check. Symmetric with
   *     server-side engine_chip_introspector.py catalog.
   *
   *  Empty Set on Pyodide failure — caller handles via empty-catalog
   *  guardrail (see forgeSnippet Description-canonical branch). */
  /** Drain 2026-08-24-1000 — build the callable inventory: the vault's
   *  own action notes PLUS the engine chips, each with its declared
   *  inputs and a one-line summary.
   *
   *  THE single producer. Its result is both what /generate is shown
   *  and, via `callableNamesFrom`, what the closure check accepts —
   *  there is deliberately no other path to either. */
  private async buildGenerateCallables(
    // Drain 2026-08-24-2360 — the note being generated FOR. Excluded
    // from its own inventory: at /generate time the target already
    // carries the Description being transpiled, so leaving it in shows
    // the model a callable whose summary IS the request. CCQA's
    // `ccqa_random_r2` called itself and died on recursion depth.
    targetSnippetId?: string,
  ): Promise<CallableEntry[] | null> {
    // Null when the engine-chip catalog has not loaded yet. Sending a
    // list that is missing the chips would be worse than sending none:
    // the service treats a supplied inventory as AUTHORITATIVE and
    // skips its own engine-chip augmentation, so the model would lose
    // vocabulary it has always had. Omitting the field restores the
    // pre-drain path exactly, and the closure check skips in the same
    // breath — which is the behaviour it already had for this case.
    if (!this._libraryCatalogLoaded) return null;
    let vaultNotes: VaultNoteInput[] = [];
    try {
      const pyodideHost = getPyodideHost();
      if (pyodideHost) {
        const host = await pyodideHost.getInstance();
        vaultNotes = await host.getCallableInventory();
      }
    } catch (e) {
      // A vault-notes read failure must not take /generate down: the
      // engine chips alone are still a better prompt than none, and
      // the closure check narrows with it (fewer names shown = fewer
      // accepted), so the two stay consistent either way.
      console.error('buildGenerateCallables: vault-notes step failed', e);
    }
    const chips = Array.from(this.libraryNoteIndex.values());
    // Exclusion happens HERE, at the one producer, so the prompt
    // payload, the closure check's accept-set and drain 2310's belt
    // all stop seeing the self-name together. Filtering in a single
    // consumer would leave the other two disagreeing — the exact
    // failure drain 1000's one-object discipline exists to prevent.
    // Drain 2026-08-26-1020 (§1) — the target is back IN its own
    // inventory, labeled as itself. 2360's exclusion stopped the mirror
    // and relocated the model's choice onto a sibling that called back
    // (the 373 casualty); the mirror is now held out by SHAPE
    // (recursion-shape-core), not by absence. Labeling at the one
    // producer keeps drain 1000's one-object discipline: payload,
    // closure accept-set and 2310's belt all see self as known again,
    // together.
    return labelSelfInInventory(
      buildCallableInventory(vaultNotes, chips),
      targetSnippetId,
      selfReferenceLabel,
    );
  }

  // Format the user-facing Notice for a non-2xx α /generate response.
  // - 401: token-side problem (rejected by the service).
  // - 502/503 with retryable flag: Anthropic upstream — translate per
  //   the retryable hint (transient → try again; terminal → escalate).
  // - 500: server-side misconfiguration (e.g., FORGE_TRANSPILE_SECRET
  //   not set). Surface the detail string for the service operator.
  // - Anything else: include the status + raw detail for visibility.
  private formatAlphaErrorNotice(
    status: number,
    detail: unknown,
    serviceUrl: string,
    errorPrefix?: string,
  ): string {
    const prefix = errorPrefix ?? prefixed('Generation failed');
    if (status === 401) {
      return `${prefix}: Transpile token rejected — check Settings → Forge Actions (Beta) → Transpile token, or contact the service operator (${serviceUrl}) if you believe it should be valid.`;
    }
    if (detail && typeof detail === 'object' && 'retryable' in detail) {
      const { error, retryable, kind } = detail as {
        error?: string; retryable: boolean; kind?: string;
      };
      const tail = retryable
        ? 'transient — try again in a moment.'
        : 'not retryable — paste the error to the service operator.';
      return `${prefix}: ${error ?? `Anthropic ${kind}`} (${tail})`;
    }
    if (typeof detail === 'string') {
      return `${prefix}: ${detail}`;
    }
    return `${prefix}: HTTP ${status} — check console.`;
  }

  private async writeGeneratedCode(generated: Record<string, string>) {
    const files = this.app.vault.getMarkdownFiles();
    const vaultPath = (this.app.vault.adapter as FileSystemAdapter).getBasePath();

    for (const [id, code] of Object.entries(generated)) {
      // v0.2.104 — qualified snippet_id fix. Path lookup first;
      // fall back to basename for root-level snippets.
      // v0.2.135 — basename audit (v0334 §1.2): the find-by-basename
      // fallback is reachable ONLY when `id` is a bare snippet name
      // (path lookup for `${id}.md` failed). Bare-id callers in the
      // current code paths are legacy root-level snippets (welcome.md,
      // greet.md) that don't collide cross-domain. If a future caller
      // passes a bare id that DOES collide, the first-match-wins
      // behavior may surface — at that point migrate the caller to
      // pass a qualified id (the v0.2.104 pattern).
      const pathLookup = this.app.vault.getAbstractFileByPath(`${id}.md`);
      const file = (pathLookup instanceof TFile)
        ? pathLookup
        : files.find(f => f.basename === id);
      if (!(file instanceof TFile)) {
        console.warn(`${NOTICE_PREFIX}no file found for snippet '${id}'`);
        continue;
      }
      const content = await this.app.vault.read(file);
      // v0.2.99 — use replaceOrInsertPythonHeading (replaces existing
      // # Python OR inserts in canonical English→Python→Dependencies
      // order) instead of the legacy replacePythonSection (which
      // no-op'd on missing heading for welcome.md / greet.md).
      //
      // v0.2.132 — switched to writePythonAndEnglishHash so the
      // /generate (LLM) write path ALSO stamps english_hash into
      // frontmatter. Pre-v0.2.132, only the E-- branch wrote
      // english_hash (via writeSourcePythonBack); the /generate
      // path called replaceOrInsertPythonHeading directly, leaving
      // the hash absent. Driver smoke against v0.2.131 caught the
      // gap: moda branch's /generate fallback updated # Python but
      // simulation.md frontmatter still had no english_hash after
      // Forge-click. This unifies the write contract: every Python
      // write — whether from E-- transpile or /generate LLM —
      // stamps english_hash, satisfying the v0.2.128 self-heal
      // promise that "after one successful Forge-click, the snippet
      // has english_hash and the cache contract works going
      // forward."
      //
      // CW-generate-persist-path-fix-backfill-and-write (drain
      // 2026-07-29-2230) Option 3 — do NOT stamp english_hash when
      // there is no `# English` facet to hash. V2 notes carry
      // `# Description`, never `# English`, so pre-fix every
      // /generate write on a V2 note stamped the hash of `''`. In the
      // engine that is strictly worse than absent: an ABSENT
      // english_hash means "no invalidation contract → return the
      // cached `# Python`" (executor.py:956-957, which would have
      // worked), while a present-but-empty one fails the equality
      // check at executor.py:961 and drops through to a doomed E--
      // re-transpile that returns None → `SnippetExecError: Empty or
      // missing Python code` even though the Python sits populated on
      // disk. This was "additional bug 1" in the drain 2100
      // investigation and is a second, independent cause of that
      // error.
      // Drain 2026-08-05-2100 mechanism (b) — all three english_hash
      // writers route through englishHashForStamp (absent beats
      // empty; see english-hash-core.ts + the suite drift-guard).
      const englishHash = await englishHashForStamp(
        _extractEnglishFromBody(content),
      );
      let newContent = writePythonAndEnglishHash(content, {
        pythonCode: code,
        englishHash,
        stripStaleSlots: false,
      });
      // v0.2.275 CW-1900 Option B — auto-forge re-baselines all three
      // stored `<facet>_hash` fields to current body SHAs. Pre-CW-1900
      // this block read STORED description_hash / recipe_hash for the
      // derived-from stamps, which were stale when cohort edited
      // Description body after a prior forge → CW-1700 freshness
      // rendered "— derived from Description, out of date" even though
      // /generate had just run. Post-CW-1900: compute current body
      // SHAs for all 3 facets; write to stored + derived-from fields.
      // Matches drain 1200 invariant intent ("stored = last-forged
      // snapshot" applies to /generate too since it IS a forge event).
      const descText = extractDescription(newContent);
      const recipeText = extractRecipeSection(newContent) ?? '';
      const pythonText = extractPythonSection(newContent) ?? '';
      const currentDescHash = await computeFacetHash(descText);
      const currentRecipeHash = await computeFacetHash(recipeText);
      const currentPythonHash = await computeFacetHash(pythonText);
      const stamps = computeAutoForgeStamps({
        currentDescriptionHash: currentDescHash,
        currentRecipeHash,
        currentPythonHash,
        // Drain 2026-08-27-1700 — the stamps helper needs to know
        // whether the Recipe is this forge's own product or the
        // cohort's hand-authored source. See the write below.
        sourceFacet: getFmFieldV2(newContent, 'source_facet'),
      });
      // CW-generate-persist-path-fix-backfill-and-write (drain
      // 2026-07-29-2230) Option 3 — when this note has no Recipe body,
      // /generate produced Python WITHOUT a Recipe in the loop (the
      // legacy dialect='python' path). Stamping `recipe_hash` at the
      // empty-string SHA and pointing
      // `python_derived_from_recipe_hash` at it asserts a Recipe →
      // Python derivation that never happened. That fabricated
      // provenance is what made the bug read as a persist failure and
      // cost drain 1305 + the drain 2100 investigation real time. Omit
      // both fields instead: absent lineage is honest, and CW-1700
      // freshness already treats absent-parent as "no contract".
      const hasRecipeBody = recipeText.trim().length > 0;
      newContent = setFmFieldV2(newContent, 'description_hash', stamps.description_hash);
      if (hasRecipeBody) {
        newContent = setFmFieldV2(newContent, 'recipe_hash', stamps.recipe_hash);
      }
      newContent = setFmFieldV2(newContent, 'python_hash', stamps.python_hash);
      newContent = setFmFieldV2(
        newContent, 'recipe_derived_from_description_hash',
        stamps.recipe_derived_from_description_hash,
      );
      // Drain 2026-08-27-1700 — refuse AND RETRACT the recipe-parent
      // claim when this forge did not derive the Python from the
      // Recipe. Skipping the write alone is not enough: a stamp left
      // by an earlier, genuine E-- transpile would survive next to
      // freshly LLM-generated Python and tell the same lie by a
      // different route. `removeFrontmatterField` is idempotent, so
      // the common case (no stamp to begin with, as on the pristine
      // bundled fixture) is a no-op.
      if (stamps.python_derived_from_recipe_hash === null) {
        newContent = removeFmFieldV2(newContent, 'python_derived_from_recipe_hash');
      } else if (hasRecipeBody) {
        newContent = setFmFieldV2(
          newContent, 'python_derived_from_recipe_hash',
          stamps.python_derived_from_recipe_hash,
        );
      }
      // Legacy fields kept aligned during v11.5 → v11.6 transition.
      newContent = setFmFieldV2(
        newContent, 'recipe_derived_from_source_hash',
        stamps.recipe_derived_from_source_hash,
      );
      newContent = setFmFieldV2(
        newContent, 'python_derived_from_source_hash',
        stamps.python_derived_from_source_hash,
      );
      // v0.2.256 drain 1200 — programmatic write flag prevents this
      // /generate write-back from triggering the canonical_facet
      // hand-edit path.
      // Drain 2026-08-03-1400 — re-read-before-write guard.
      //
      // `newContent` was built from the `content` read above, and four
      // SubtleCrypto awaits sit in between. `vault.modify` writes the
      // whole body, so anything another actor wrote to this file in
      // that window — an MCP commit, a second pane, the plugin's own
      // reactive restamp — is silently overwritten by a body that
      // predates it. The window is milliseconds rather than the
      // seconds of the /generate round trip, but the failure is total
      // and silent when it lands, which is a bad combination to leave
      // to luck.
      //
      // Note this is NOT the site drain 1400 named. The
      // Description-canonical branch it pointed at re-reads after its
      // await and writes through `vault.process`, so it never held a
      // stale body; see this drain's FEEDBACK.
      const beforeWrite = await this.app.vault.read(file);
      if (beforeWrite !== content) {
        console.warn(
          `${NOTICE_PREFIX}${file.path} changed while generated code was being `
          + 'prepared; skipping write-back rather than overwriting the '
          + 'newer content.',
        );
        this.notice(
          `${NOTICE_PREFIX}${file.basename} was updated externally during `
          + 'generation — kept the newer version. Re-forge to '
          + 'regenerate against it.',
        );
        continue;
      }
      await this.withProgrammaticWrite(file.path, async () => {
        await this.app.vault.modify(file, newContent);
      });

      // v0.2.17: keep Pyodide's MEMFS-mounted user vault in sync with
      // this disk write. The v0.2.16 diagnostic confirmed compute reads
      // from the pre-init MEMFS snapshot — without this sync, the next
      // Forge-click runs the PRE-write Python (stale "hello", not the
      // just-written "hello1"). Non-fatal: if the host isn't wired yet,
      // log + continue; defensive fallback because writeGeneratedCode
      // ran on the HTTP path before v0.2.6 routed compute to Pyodide.
      try {
        const hostManager = getPyodideHost();
        if (hostManager) {
          const host = await hostManager.getInstance();
          await host.syncUserVaultFile(file.path, newContent);
        }
      } catch (e) {
        console.error(`writeGeneratedCode: MEMFS sync after write failed for '${id}'`, e);
      }

      // v0.2.24: reconcile frontmatter `inputs:` with the Python
      // signature we just wrote. Pre-v0.2.24 the frontmatter stayed
      // empty (or stale) while compute() carried new params; the
      // modal worked via signature inference (v0.2.20) but the file
      // looked self-contradictory to a student reader. Best-effort:
      // failure is non-fatal — frontmatter drift is a readability
      // concern, not a correctness one. Order matters: MEMFS sync
      // (above) MUST run first so getInputNames sees the just-
      // written Python; reconcile runs SECOND so the frontmatter
      // catches up; dependency-sync (below) runs THIRD.
      try {
        await this.reconcileFrontmatterInputs(file, id);
      } catch (e) {
        console.error(`writeGeneratedCode: frontmatter reconciliation failed for '${id}'`, e);
      }

      // After writing the new Python, ask the BE to sync the # Dependencies
      // section so the body reflects the just-written code (B7).
      try {
        await this.syncDependenciesLocal(file);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (isNetRefusalError(msg)) {
          // Closed-beta typical path: no uvicorn → ECONNREFUSED on every
          // Forge-click. Log the explainer once per session at info
          // level so dev console doesn't bloom yellow stacks.
          if (!this.b7SyncSkippedLogged) {
            console.info(
              prefixed('dependency sync skipped — no local engine reachable at ')
              + `${ENGINE_URL}. This is expected in closed-beta; `
              + 'dependency-section refresh is engine-side only.',
            );
            this.b7SyncSkippedLogged = true;
          }
        } else {
          // Non-network failure — keep the warn so real bugs surface.
          console.error(`writeGeneratedCode: sync_dependencies failed for '${id}'`, e);
        }
      }
    }
  }

  /** v0.2.101 — persist the just-transpiled Python from a canonical-
   *  mode runSnippet back to the file's # Python section. The
   *  canonical (facet_form: canonical) path skips /generate and
   *  transpiles via E-- at runtime — the engine had the code in
   *  memory, but pre-v0.2.101 it was never written to disk, leaving
   *  the user-visible Python facet stale relative to its English.
   *
   *  Uses resolveActionCode (no re-execution; deterministic), then
   *  writePythonAndEnglishHash — same write contract as
   *  handleSlotCacheMiss. Best-effort: a failure is logged but does
   *  not surface to the user (the run already succeeded; this is
   *  cosmetic persistence). */
  private async writeSourcePythonBack(file: TFile): Promise<void> {
    // v0.2.285 drain 1700 — defensive empty-Recipe guard. Fresh notes
    // + Sub-1 fallback (CW-2200) can leave the Recipe body empty;
    // resolveActionCode on empty Recipe has undefined behavior
    // (parser raise, cached None, or silent stub-run). Detect empty
    // + skip transpile with an actionable Notice. Non-empty malformed
    // Recipes still surface as E-- parse errors downstream (per the
    // "syntax errors are a separate concern" scope note).
    try {
      const bodyForEmptyCheck = await this.app.vault.read(file);
      // Drain 2026-08-26-1620 (P1) — machinery may never overwrite a
      // SOURCE facet. Drain 2530's post-run refresh is correct on a
      // recipe-canonical note, where `# Python` is derived; on a
      // python-canonical note `# Python` is the cohort's hand-written
      // SOURCE, and refreshing it destroyed their code after exactly one
      // run while leaving `source_facet: python` stamped — data loss
      // plus a frontmatter lie.
      //
      // The guard lives HERE, at the writer, rather than at each caller:
      // a per-caller check is the shape that lets the next caller
      // forget, which is precisely how 2530's refresh reached a source
      // facet. Uses the read this method already does.
      const storedSourceFacet = getSourceFacet(
        bodyForEmptyCheck, (b, k) => getFmFieldV2(b, k));
      if (!mayMachineWriteFacet('python', storedSourceFacet)) {
        console.log(sourceFacetWriteRefusal('python', file.path));
        return;
      }
      const recipeForEmptyCheck = extractRecipeSection(bodyForEmptyCheck);
      const emptyCheck = checkEmptyRecipeForTranspile(recipeForEmptyCheck);
      if (!emptyCheck.shouldTranspile) {
        console.log(
          '[fresh-note-empty-recipe] skipping transpile:',
          file.path,
        );
        if (emptyCheck.noticeText) {
          this.notice(emptyCheck.noticeText);
        }
        return;
      }
    } catch (e) {
      // Defensive read failed — fall through to the existing
      // transpile path so we don't gate the whole flow on a read
      // hiccup.
      console.error(
        'writeSourcePythonBack: empty-Recipe pre-check read failed; proceeding',
        e,
      );
    }
    const hostManager = getPyodideHost();
    if (!hostManager) return;
    const host = await hostManager.getInstance();
    const snippetId = snippetIdFromPath(file.path, this.libraryDirNames());
    // v0.2.128 — pass force: true so the cohort-state
    // simulation.md case (no english_hash → engine's legacy rule
    // returns cached Python) is bypassed here too. Without it,
    // the v0.2.126 moda branch's regen call could return fresh
    // code but this 2nd resolveActionCode call would still return
    // the stale # Python body, and writeSourcePythonBack would
    // write back the SAME stale content. With force, both calls
    // return fresh transpile output, and the freshly-written
    // english_hash self-heals the snippet's cache contract going
    // forward.
    //
    // Drain 2026-08-30-0945 — self-heal a SlotCacheMissError instead of
    // letting it propagate to the caller's swallow-and-console.error
    // (the CW-2000 catch around this call). The RUN path has always
    // self-healed this (handleSlotCacheMiss, via the HTTP 409 branch);
    // this transpile-only write-back path had no equivalent, so a
    // fresh Description-canonical note with any unresolved {{ ... }}
    // slot silently never got a # Python facet on first Forge-click.
    //
    // Per forge/core/slot_cache.py's SlotCacheMissError docstring, this
    // is the SANCTIONED place to catch and resolve it — the error must
    // NOT be caught at runtime (execution), but this is transpile time,
    // exactly the "plugin orchestration layer" the docstring names.
    //
    // Bounded to ONE retry, matching handleSlotCacheMiss's own
    // second-pass shape: if the retry itself throws (a genuinely
    // different failure, or a second miss), let it propagate to the
    // existing outer catch unchanged — no retry loop.
    let python: string;
    let resolvedSlotsForCache: Record<string, string> | null = null;
    try {
      python = await host.resolveActionCode(snippetId, { force: true });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const missing = parseSlotCacheMissFromPythonError(message);
      if (missing === null) throw e;
      const resolveOutcome = await this.resolveMissingSlotsViaAlpha(snippetId, missing);
      if (resolveOutcome === null) throw e;
      resolvedSlotsForCache = resolveOutcome.slotResolutions;
      python = await host.resolveActionCode(
        snippetId, { force: true, slotResolutions: resolvedSlotsForCache });
    }
    if (!python) return;
    const body = await this.app.vault.read(file);
    // Drain 2026-08-05-2100 mechanism (b) — this site's `?? ''` +
    // unconditional hash stamped sha256("") on every V2 note (no
    // # English section): the "present-but-empty english_hash" state
    // that fails the executor's cache-equality check and ends in
    // `SnippetExecError: Empty or missing Python code`. Route through
    // the guarded helper: no English facet → no stamp.
    const englishHash = await englishHashForStamp(_extractEnglishFromBody(body));
    // v0.2.196 — stamp python_hash on the V2 path so the implicit
    // 3-layer state machine has a baseline. Hand-edits to the Python
    // facet after this point surface as `python` canonical. Only stamp
    // if the body has a `# Python` section visible (toggle on) — when
    // hidden, the python_hash from the prior visibility cycle is left
    // in place (and a body-level toggle-on will refresh it).
    const pythonHash = await computeFacetHash(python);
    // v0.2.248 drain 2026-07-03-0600 §3.2 — determine the CANONICAL
    // that drove this compile so we can stamp
    // python_derived_from_source_hash with its ROOT-source hash. The
    // v0.2.243 shortcut ("prefer recipe_hash, fall back to
    // description_hash") was wrong for two-hop Description-canonical
    // forge: Python would show `— stale` immediately after forge
    // because its stored derived-from = recipe_hash didn't match
    // description_hash when Description was source. Compute canonical
    // pre-write and use its hash below.
    const canonicalForStamp = await whichLayerIsSource(body, {
      extractDescription,
      extractRecipeSection,
      extractPythonSection,
      getFrontmatterField: (b, k) => {
        const v = getFmFieldV2(b, k);
        return typeof v === 'string' ? v : null;
      },
    });
    // Drain 2026-10-13-2100 §2 — the stamping body is `applyPythonWriteBack` (python-write-back-core.ts): pure, so "does Run rewrite this
    // note?" is answerable headless by the very function called here. Contract unchanged (python_hash + lineage rooted at the
    // CANONICAL's hash per v0.2.248 §3.2; Recipe is the parent per v0.2.264; no stamps when Python is itself the source).
    //
    // Drain 2026-10-15-2100 §1 — and "does Run rewrite this note?" now has a second answer: for a note under a bundled-library
    // directory, a write whose ONLY difference is derived lineage or trailing whitespace is not made (CCQA: the hammer on the
    // shipped hello_world dirtied the library tree). The plan is made from a fresh read; the file is touched only if it says so.
    // A real difference (new Python, a changed python_hash, an English hash) still persists, and a cohort note keeps its lineage
    // maintenance.
    const writeInput = {
      python,
      pythonHash,
      englishHash,
      sourceLayer: canonicalForStamp,
      resolvedSlots: resolvedSlotsForCache,
    };
    const plan = planPythonWriteBack(
      await this.app.vault.read(file), writeInput,
      { library: isInBundledLibraryDir(file.path, this.libraryDirNames()) });
    if (plan.write) {
      await this.withProgrammaticWrite(file.path, () =>
        this.app.vault.process(file, (content) =>
          planPythonWriteBack(content, writeInput, { library: false }).next));
    }
    // Keep MEMFS in sync for the next compute.
    try {
      const readBack = await this.app.vault.read(file);
      await host.syncUserVaultFile(file.path, readBack);
    } catch (e) {
      console.error('writeSourcePythonBack: MEMFS sync after canonical write failed', e);
    }
  }

  /** v0.2.24: glue between writeGeneratedCode and the pure-core
   *  reconcileInputs helper. Routes the three obsidian-coupled
   *  operations (getInputNames via Pyodide host, read current
   *  frontmatter via metadataCache, write new frontmatter via
   *  processFrontMatter) through the structural adapter so the
   *  decision-logic stays testable without an obsidian shim. */
  private async reconcileFrontmatterInputs(file: TFile, snippetId: string): Promise<void> {
    await reconcileInputs(snippetId, {
      getInferredInputs: async (id) => {
        const hostManager = getPyodideHost();
        if (!hostManager) throw new Error('Pyodide host not wired');
        const host = await hostManager.getInstance();
        return host.getInputNames(id);
      },
      readCurrentInputs: () => {
        const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
        return Array.isArray(fm?.inputs)
          ? (fm!.inputs as unknown[]).map(String)
          : [];
      },
      writeInputs: async (next) => {
        await this.guardedProcessFrontMatter(file, (fm: any) => {
          fm.inputs = next;
        });
      },
    });
  }

  private async syncEdgesForActive() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file) {
      this.notice('No active snippet to sync.');
      return;
    }
    // v0.2.26: qualified snippet_id for library subdir files.
    const snippetId = snippetIdFromPath(view.file.path, this.libraryDirNames());
    try {
      const deps = await this.syncDependenciesLocal(view.file);
      this.notice(`${NOTICE_PREFIX}synced ${deps.length} dependenc${deps.length === 1 ? 'y' : 'ies'}.`);
    } catch (e) {
      this.notice(`${NOTICE_PREFIX}sync failed — ${e instanceof Error ? e.message : String(e)}`);
      console.error('Forge sync_dependencies failed', e);
    }
  }

  /** Drain 2026-08-27-1500 (Gate Z) — B7 dependency sync, in-process.
   *  Read the note, hand its Python facet and body to the engine through
   *  Pyodide, write the result back. The same read-transform-write shape
   *  writeSourcePythonBack uses; no network, so it works with the engine
   *  unreachable, which is the whole point of going local. */
  private async syncDependenciesLocal(file: TFile): Promise<string[]> {
    const body = await this.app.vault.read(file);
    const res = await syncDependencies(body);
    if (res.status !== 200) {
      throw new Error(`sync_dependencies returned ${res.status}`);
    }
    if (res.json.body !== body) {
      await this.app.vault.modify(file, res.json.body);
      // The executor reads MEMFS through the snippet registry, so a body
      // write that skips this leaves the note RUNNING AS ITS PREVIOUS SELF
      // while looking correct everywhere a human would check. Caught by
      // memfs-sync-after-body-write.test.ts the moment this write landed.
      await this.syncMemfsAfterBodyWrite(file, res.json.body, 'syncDependenciesLocal');
    }
    return res.json.dependencies;
  }

  // errorPrefix forwards into computeSnippetWithArgs so the forge flow can
  // tag execution-side errors with "Forge failed during execution".
  //
  // v0.2.288 — `fallbackFile` param closes a real bug in the Description-
  // canonical auto-forge flow: forgeSnippet captures `view` at the top,
  // spends ~seconds in the /generate LLM call, and can return here with
  // the active view no longer being what it was. Pre-v0.2.288 we
  // silently emitted "No active note to run." even though the caller
  // knew exactly which file to run. The fallback lets the caller pass
  // its captured file straight through so the run stage doesn't
  // re-derive workspace state — same fix pattern L45 codifies for
  // plugin ↔ engine routing.
  private async runSnippet(
    // F4 — FIRST, because it is the only required one now. A required
    // parameter cannot follow optional ones in TypeScript, and keeping
    // it required is the point (see the note below).
    presetInputs: Record<string, unknown>,
    errorPrefix?: string,
    canonicalLayer?: 'description' | 'recipe' | 'python' | 'synced',
    fallbackFile?: TFile,
    // Drain 2026-08-22-2300 (plan F1) — the Inputs strip already HAS
    // the user's values, so it dispatches through here with them rather
    // than opening the dialog. Going through runSnippet rather than
    // straight to computeSnippetWithArgs is the point: the strip then
    // gets the L29 pre-flight (editor save + MEMFS sync) and the
    // snippet-id derivation for free, instead of quietly running stale
    // MEMFS content the moment a user types and hits Run without
    // saving.
    //
    // Drain 2026-08-25-2100 (plan F4) — REQUIRED, not optional. The Run
    // dialog is retired, so "no preset inputs" no longer has a meaning:
    // there is no surface left that could ask the user for them. Making
    // the parameter required means a future caller that tries to run
    // without values fails to compile rather than silently reviving the
    // ask-the-user path. This is the type-level half of §1's "no third
    // run path may survive"; the grep-guard in
    // forge-landing-core.test.ts is the other half.
  ) {
    const activeView = this.app.workspace.getActiveViewOfType(MarkdownView);
    const target = resolveRunTarget(activeView, fallbackFile);
    if (!target.file) {
      // v0.2.290 (CW-2400-A D2) — downgraded from console.error. This
      // path means the fallback SUCCEEDED at nothing (both live view
      // and caller-captured fallback were null). It's a signal-worthy
      // event but not an internal error — no exception raised, no
      // state corruption. `console.warn` keeps the payload in DevTools
      // without shouting. If we ever see it in the wild post-v0.2.289,
      // the payload names which of activeView/activeView.file/
      // fallbackFile was null so a follow-up drain can pinpoint the
      // missing capture site.
      console.warn(
        '[runSnippet] fallback fired: "No active note to run".',
        'activeView=', activeView ? 'present' : 'null',
        'activeView.file=', activeView?.file ? activeView.file.path : 'null',
        'fallbackFile=', fallbackFile ? fallbackFile.path : 'null',
      );
      this.notice('No active note to run.');
      return;
    }
    const view: MarkdownView | null = target.view;
    const file: TFile = target.file as TFile;

    // v0.2.246 drain 2026-07-03-0400 — HARD RULE L29 pre-sync.
    // forgeSnippet (Forge-button click, line ~2016) saves editor +
    // syncs MEMFS before running. Cmd-P "Run only" reaches this
    // method WITHOUT going through that path; sibling-handler
    // consistency required the same pre-sync here or Pyodide reads
    // stale MEMFS when cohort edited but didn't save. Same shape as
    // forgeSnippet's pre-flight.
    //
    // v0.2.288 — when we came in via `fallbackFile` (active view gone),
    // there's no editor buffer to save, so skip view.save() and read
    // straight from disk. The auto-forge callers write via
    // writeSourcePythonBack immediately before calling us, so disk is
    // already fresh.
    try {
      const hostManager = getPyodideHost();
      if (hostManager) {
        if (view) {
          try {
            await view.save();
          } catch (e) {
            console.error('runSnippet: view.save() failed', e);
          }
        }
        const host = await hostManager.getInstance();
        const freshContent = view
          ? await readActiveNoteFresh(view, this.app.vault)
          : await this.app.vault.read(file);
        await host.syncUserVaultFile(file.path, freshContent);
      }
    } catch (e) {
      console.error('runSnippet: pre-flight disk→MEMFS sync failed', e);
    }

    // v0.2.26: derive a qualified snippet_id when the file lives
    // inside a library-vault subdir (forge-music/blues/song.md →
    // "forge-music/blues/song"). Pre-v0.2.26 used view.file.basename
    // which produced bare "song" for any subdir file — invisible to
    // the registry, which indexes library subdir snippets under
    // qualified bare IDs like `blues/song`.
    const snippetId = snippetIdFromPath(file.path, this.libraryDirNames());
    const vaultPath = (this.app.vault.adapter as FileSystemAdapter).getBasePath();
    const frontmatter = this.app.metadataCache.getFileCache(file)?.frontmatter;

    // Drain 2026-08-24-2370 — THE shared door for the error hint's
    // facet. CCQA hit "Fix: Open the note's # Python section" three
    // times on a Description-canonical note because two entry points
    // into runSnippet never passed a facet: the Cmd-P "Run only"
    // command and — the one that actually bit — the Inputs strip's ▶,
    // which is exactly how a note with declared inputs gets run.
    //
    // Deriving here instead of adding the argument to those two call
    // sites is the drain-2330 lesson: a value each caller must
    // remember to pass is a value some future caller will forget, and
    // the failure is silent. An explicit facet still wins, so the
    // branches that know keep deciding.
    //
    // DISPLAY ONLY — this never reaches `engineRoutingLayer`. What the
    // cohort reads changes; what the engine runs does not.
    let displayFacetForRun: 'description' | 'recipe' | 'python' | 'synced' | undefined;
    try {
      displayFacetForRun = await resolveHintFacet(
        canonicalLayer,
        await this.app.vault.read(file),
        {
          isV2RoutableShape,
          whichLayerIsSource: (body) => whichLayerIsSource(body, {
            extractDescription,
            extractRecipeSection,
            extractPythonSection,
            getFrontmatterField: getFmFieldV2,
          }),
        },
      );
    } catch (e) {
      console.error('runSnippet: hint-facet derivation failed', e);
      displayFacetForRun = canonicalLayer;
    }

    // Drain 2026-08-24-2390 — the derived facet now also decides
    // ROUTING, for python-canonical notes only.
    //
    // 2370 deliberately kept this display-only and flagged the
    // question. Probed since, on a note whose Python returns 42 and
    // whose Recipe returns 7: the toolbar play button ran 42 and BOTH
    // the Inputs strip and Cmd-P ran 7 — the same note giving
    // different answers depending on which button was pressed, with
    // the cohort member's hand-edited Python silently ignored. Three
    // of the four shipped notes declaring `source_facet: python`
    // behave that way, and for all three the no-layer path raises
    // SlotCacheMissError, so the strip would spend an LLM call and
    // then run resolved Recipe code instead of the hand edit.
    //
    // No engine-side backstop exists: resolve_action_code never reads
    // `source_facet`, only `edit_mode: python`, which nothing writes.
    //
    // Only 'python' is promoted; 'description' stays filtered. See
    // engine-routing-layer-core.ts.
    const routingFacetForRun = routingFacetFor(canonicalLayer, displayFacetForRun);

    // Drain 2026-08-22-2300 — the strip supplies its own values, so
    // there is nothing to ask for: dispatch straight past the input
    // resolution (which exists to populate the dialog) and past the
    // dialog itself. The pre-flight above has already run, which is
    // why the strip comes through here at all.
    // Drain 2026-08-25-2100 (plan F4) — the Run dialog is retired and
    // `presetInputs` is now REQUIRED, so there is nothing left to ask
    // for and nobody left to ask. Everything that used to live between
    // here and the dialog existed solely to populate it: the engine
    // signature lookup, the declared defaults, the derived enums, the
    // disk-fresh frontmatter re-read for widget declarations, the
    // widget-seeded input stripping. The strip resolves all of that
    // itself (forge-panel-strip-core) before it ever dispatches.
    //
    // The pre-flight above (editor force-save + MEMFS sync, L29) still
    // runs, which is the reason the strip comes through runSnippet at
    // all instead of calling computeSnippetWithArgs directly.
    await this.computeSnippetWithArgs(
      vaultPath, snippetId, [], presetInputs, errorPrefix, routingFacetForRun, file,
      displayFacetForRun);
  }

  // Walk the inventory to find a snippet's declared inputs. Resolution order
  // isn't carried over the wire, so the first match wins; the empty-stub
  // case (the only place the fallback fires) doesn't have an authoring entry
  // anyway.
  private lookupInventoryInputs(bareId: string): string[] | null {
    for (const vault of Object.values(this.snippetInventory)) {
      if (!Array.isArray(vault)) continue;
      for (const entry of vault) {
        if (entry?.id === bareId && Array.isArray(entry?.inputs)) {
          return entry.inputs;
        }
      }
    }
    return null;
  }

  // Triggered on every file-open. Cheap-checks frontmatter; only does real
  // work when the file is a hand-authored data snippet with a known
  // content_type. Binary data (content_ref present) goes to the asset-based
  // renderer; text data renders the body inline.
  // v0.2.82 Item B — per-session dedup of `.bak.*` open Notices. Keyed
  // by the bak dir's path (per bakDedupKey); opening multiple files
  // inside the same backup dir fires the Notice once.
  private _bakNoticeSeenSet = new Set<string>();

  /** v0.2.138 — get the host's localStorage (or null in headless
   *  tests). Wrapped so a future migration to vault-local config
   *  (V2 cross-device sync) swaps the backend at one site. */
  private expandedStateStorage(): ExpandedStateStorage | null {
    try {
      const ls = globalThis.localStorage;
      if (ls && typeof ls.getItem === 'function'
          && typeof ls.setItem === 'function') {
        return ls as ExpandedStateStorage;
      }
    } catch {
      // SecurityError in some Obsidian sandboxing configurations.
    }
    return null;
  }

  /** v0.2.139 — apply a fully-computed ExpandedState to the active
   *  markdown view's containerEl. Sets the granular `forge-fm-
   *  expanded` / `forge-deps-expanded` classes; clears the legacy
   *  `forge-expanded` shorthand (CSS still honors it as "both
   *  visible" for any third-party styling that might key off it,
   *  but tagSnippetViews emits only granular classes). */
  private applyExpandedStateToView(
    containerEl: HTMLElement, state: ExpandedState,
  ): void {
    containerEl.classList.toggle('forge-fm-expanded', state.frontmatter);
    containerEl.classList.toggle('forge-deps-expanded', state.dependencies);
    // Legacy shorthand: keep mirroring both-true → forge-expanded so
    // any external CSS targeting `.forge-expanded` keeps working.
    containerEl.classList.toggle(
      'forge-expanded', state.frontmatter && state.dependencies,
    );
  }

  /** v0.2.119 → v0.2.138 → v0.2.139 — "Toggle both" command. Flips
   *  BOTH sections together per the v0339 §2.2 OR-of-current-states
   *  semantic: if EITHER section is currently hidden, show BOTH; if
   *  both are visible, hide BOTH. State persists per snippet path. */
  private toggleFrontmatterVisibility() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const containerEl = (view as unknown as { containerEl?: HTMLElement })?.containerEl;
    if (!containerEl) {
      this.notice(prefixed('no active markdown view to toggle.'));
      return;
    }
    if (!containerEl.classList.contains('forge-snippet')) {
      this.notice(prefixed('this file is not a snippet — visibility is not managed here.'));
      return;
    }
    const file = view?.file;
    if (!file) return;
    const next = togglePersistedBoth(this.expandedStateStorage(), file.path);
    this.applyExpandedStateToView(containerEl, next);
    const summary =
      next.frontmatter && next.dependencies ? 'shown' : 'hidden';
    this.notice(`${NOTICE_PREFIX}frontmatter + dependencies ${summary}.`);
  }

  /** v0.2.139 — Toggle ONLY frontmatter visibility. Dependencies
   *  state preserved. */
  private toggleFrontmatterOnly() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const containerEl = (view as unknown as { containerEl?: HTMLElement })?.containerEl;
    if (!containerEl?.classList.contains('forge-snippet')) {
      this.notice(prefixed('this file is not a snippet — frontmatter visibility is not managed here.'));
      return;
    }
    const file = view?.file;
    if (!file) return;
    const next = togglePersistedFrontmatter(this.expandedStateStorage(), file.path);
    this.applyExpandedStateToView(containerEl, next);
    this.notice(`${NOTICE_PREFIX}frontmatter ${next.frontmatter ? 'shown' : 'hidden'}.`);
  }

  /** v0.2.139 — Toggle ONLY dependencies visibility. Frontmatter
   *  state preserved. */
  private toggleDependenciesOnly() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const containerEl = (view as unknown as { containerEl?: HTMLElement })?.containerEl;
    if (!containerEl?.classList.contains('forge-snippet')) {
      this.notice(prefixed('this file is not a snippet — dependencies visibility is not managed here.'));
      return;
    }
    const file = view?.file;
    if (!file) return;
    const next = togglePersistedDependencies(this.expandedStateStorage(), file.path);
    this.applyExpandedStateToView(containerEl, next);
    this.notice(`${NOTICE_PREFIX}dependencies ${next.dependencies ? 'shown' : 'hidden'}.`);
  }

  /** v0.2.118 — DOM-level frontmatter hide. Adds `forge-snippet`
   *  class to every snippet markdown view's containerEl so CSS
   *  targeting `.forge-snippet .metadata-container` (the Live
   *  Preview Properties widget) resolves correctly. The CM6 facet
   *  in frontmatter-fold-view-plugin.ts still tags the `.cm-editor`
   *  root for source-mode YAML line hiding; this is the sibling-
   *  case fix.
   *
   *  Sweeps ALL markdown views (not just the active one) on each
   *  event since layout-change can affect multiple panes. Idempotent:
   *  re-adding a class that exists is a no-op.
   *
   *  Param `_file` is ignored (event signature only); we sweep all
   *  views from the workspace API. */
  private tagSnippetViews(_file: TFile | null) {
    void _file;
    const leaves = this.app.workspace.getLeavesOfType('markdown');
    for (const leaf of leaves) {
      const view = leaf.view as MarkdownView;
      const f = view?.file;
      const containerEl = (view as unknown as { containerEl?: HTMLElement }).containerEl;
      if (!containerEl) continue;
      const fm = f ? this.app.metadataCache.getFileCache(f)?.frontmatter : null;
      const t = typeof fm?.type === 'string' ? fm.type : undefined;
      const isSnippet = t === 'action' || t === 'data';
      if (isSnippet) {
        containerEl.classList.add('forge-snippet');
        // v0.2.138 → v0.2.139 — apply persisted expanded state per
        // snippet path. localStorage-backed; defaults to collapsed
        // for snippets the user hasn't toggled. View-switches +
        // Obsidian restarts honor the user's previous per-section
        // choices.
        if (f) {
          const st = readExpandedState(this.expandedStateStorage(), f.path);
          this.applyExpandedStateToView(containerEl, st);
        }
      } else {
        containerEl.classList.remove('forge-snippet');
        containerEl.classList.remove('forge-expanded');
        containerEl.classList.remove('forge-fm-expanded');
        containerEl.classList.remove('forge-deps-expanded');
      }
    }
  }

  /** v0.2.240 drain 2026-07-02-2300 — Constitution V2a v11.3 backfill.
   *  Pre-v0.2.239 V2 notes lack frontmatter hashes + may lack the
   *  `# Python` section. Cohort opening one sees Python "not editable"
   *  (no section on disk) and Recipe edits don't trigger the stale
   *  suffix (state machine returns 'synced' when hashes are absent).
   *  Backfill on first open per session; idempotent thereafter.
   *
   *  Gated: only V2 action notes (isV2Shape + type: action). Data
   *  notes, non-Forge markdown, and V1 notes pass through untouched.
   *  In-session dedup via a Set so re-opening a tab doesn't re-run. */
  private _v113BackfillSeen: Set<string> = new Set();

  /** v0.2.256 drain 2026-07-03-1200 — programmatic write guard for the
   *  `canonical_facet` write path. Set of file paths currently being
   *  written to by plugin code (forge-click transpile output,
   *  /generate write-back, backfill, etc.). The vault.on('modify')
   *  handler that updates canonical_facet on hand-edits skips paths
   *  in this set — programmatic writes should NOT overwrite the
   *  cohort's canonical hint.
   *
   *  Cleanup timing: paths are added before the programmatic write
   *  and removed via setTimeout(500) after the write completes. The
   *  500ms window covers Obsidian's async modify-event dispatch.
   *  If a real hand-edit happens inside the window it's mis-classified
   *  as programmatic — a rare edge case worth trading for simplicity. */
  private _programmaticWriteInFlight: Set<string> = new Set();

  /** Drain 2026-10-11-0900 §4 — every frontmatter write the plugin makes goes through here. Obsidian's `processFrontMatter` is
   *  read -> transform -> `fs.writeFile`, which CREATES a missing file, so a write that lands after an external `git rm` re-created the
   *  deleted note (ClaudeQA 7df5c08). The guard never starts a write to a path that is gone, and removes the note again if a delete was
   *  observed while the write ran. `'event'` writes (the modify handlers, the ones that race a git operation) also wait
   *  EVENT_WRITE_SETTLE_MS for a late delete event; `'user'` writes pay no latency. See frontmatter-write-guard-core.ts. */
  private readonly deletionTracker = createDeletionTracker();

  /** Run `write` (a `processFrontMatter` or a whole-body `vault.modify` — both end in an adapter write that CREATES a missing file)
   *  under the write-after-delete guard. */
  private async guardedWrite(file: TFile, write: () => Promise<void>, kind: 'user' | 'event' = 'user'): Promise<void> {
    await guardedFrontMatterWrite({
      path: file.path,
      now: () => Date.now(),
      tracker: this.deletionTracker,
      exists: () => this.app.vault.adapter.exists(file.path),
      remove: () => this.app.vault.adapter.remove(file.path),
      write,
      settle: (ms) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); }),
      settleMs: kind === 'event' ? EVENT_WRITE_SETTLE_MS : 0,
      log: (m) => console.warn(`[forge] ${m}`),
    });
  }

  private async guardedProcessFrontMatter(
    file: TFile,
    fn: (fm: any) => void,
    kind: 'user' | 'event' = 'user',
  ): Promise<void> {
    await this.guardedWrite(file, () => this.app.fileManager.processFrontMatter(file, fn), kind);
  }

  private async withProgrammaticWrite<T>(
    filePath: string,
    op: () => Promise<T>,
  ): Promise<T> {
    this._programmaticWriteInFlight.add(filePath);
    try {
      return await op();
    } finally {
      // Delay cleanup so the async modify-event dispatch after the
      // write still sees the flag.
      setTimeout(() => {
        this._programmaticWriteInFlight.delete(filePath);
      }, 500);
    }
  }

  /** v0.2.256 drain 1200 — canonical_facet write path on hand-edits.
   *  Fires from vault.on('modify'). Reads current body, computes
   *  which facet drifted, writes canonical_facet if the stored value
   *  differs. Gated by:
   *    (a) programmatic-write flag (skip if plugin just wrote the file)
   *    (b) V2 action shape
   *    (c) modify-event dedup within a short window
   *
   *  Uses hash-mismatch inference (upstream-wins) to determine which
   *  facet was hand-edited. Note this fires on ANY modify — including
   *  benign whitespace edits — so idempotency (only write when
   *  stored differs from computed) prevents frontmatter churn. */
  private _sourceUpdateInFlight: Set<string> = new Set();

  /** v0.2.260 drain 1400 Option A — per-file body-hash cache.
   *  Records the last observed body hashes for each facet. The modify
   *  handler compares CURRENT hashes to CACHED (not stored_hash) to
   *  identify which facet was just edited. Populated on file-open,
   *  onLayoutReady, and inside the modify handler itself. */
  private _facetHashCache: Map<string, FacetHashes> = new Map();

  /** 2026-11-20-1005 (F7): a read of a note failed. A note that vanished (deleted from outside Obsidian: ENOENT, or no longer in the vault) is said once, quietly; anything else is `loud` (the red line it always was). */
  private fileTaskFailed(label: string, file: TFile, e: unknown, loud: () => void): void {
    if (isVanishedFileError(e) || this.app.vault.getAbstractFileByPath(file.path) === null) { vanishedNotes.report(file.path, label); return; }
    loud();
  }

  /** 2026-11-20-1005 (F9): a renamed note of ours gets its generated description's name followed (rename-follow-core.ts, behind the list-model seam: lean does nothing). */
  private followRenamedDescription(f: TFile, oldPath: string): Promise<void> {
    return listModel.renamed.follow(f, oldPath, { read: (x) => this.app.vault.read(x), process: async (x, fn) => { const next = await this.app.vault.process(x, fn); await this.syncMemfsAfterBodyWrite(x, next, 'followRenamedDescription'); }, onError: (x, e) => { this.fileTaskFailed('followRenamedDescription', x, e, () => console.error(`followRenamedDescription: failed for '${x.path}'`, e)); } });
  }

  /** 2026-11-21-1011: a renamed note's chat history moves to the new path with it (dialog-follow-core.ts, behind the list-model seam: lean keeps none); the file's own creation time is stored with it. */
  private moveDialogHistory(f: TFile, oldPath: string): void { listModel.dialogs.renamed(this, f, oldPath); }
  /** 2026-11-21-1011: a deleted note's chat history is dropped (a note re-created at the path starts empty). */
  private dropDialogHistory(f: TFile): void { listModel.dialogs.deleted(this, f); }
  /** 2026-11-21-1011: the creation time of the note at this path (undefined: no such note, or no time to read): the dialog asks it to tell a note re-created at an old path from the old one. */
  private noteCtime(path: string): number | undefined { return listModel.dialogs.ctime(this.app, path); }

  private async captureFacetHashCacheForFile(file: TFile | null) {
    if (!file) return;
    try {
      const body = await this.app.vault.read(file);
      if (!isV2Shape(body)) return;
      const typeField = getFmFieldV2(body, 'type');
      if (typeField !== 'action') return;
      const descText = extractDescription(body);
      const recipeText = extractRecipeSection(body) ?? '';
      const pythonText = extractPythonSection(body) ?? '';
      this._facetHashCache.set(file.path, {
        desc: await computeFacetHash(descText),
        recipe: await computeFacetHash(recipeText),
        python: await computeFacetHash(pythonText),
        // Drain 2026-09-08-1240 — seed the lineage-stamp snapshot too,
        // so a note that's ALREADY lineage-current before any edit this
        // session (fix_me.md's exact repro) compares its first hand-edit
        // against this pre-existing value, not against `undefined`. See
        // Gate M's refinement comment in facet-edit-tracker-core.ts.
        pyDerivedFrom: getFmFieldV2(body, 'python_derived_from_recipe_hash'),
      });
    } catch (e) {
      this.fileTaskFailed('captureFacetHashCacheForFile', file, e, () => console.error(`captureFacetHashCacheForFile: failed for '${file.path}'`, e));
    }
  }

  private async maybeUpdateSourceFacet(file: TFile | null) {
    if (!file) return;
    if (this._programmaticWriteInFlight.has(file.path)) {
      return;
    }
    if (this._sourceUpdateInFlight.has(file.path)) {
      // Modify events can fire multiple times per keystroke sequence;
      // this in-flight flag prevents re-entrant frontmatter churn.
      return;
    }
    this._sourceUpdateInFlight.add(file.path);
    try {
      const body = await this.app.vault.read(file);
      if (!isV2Shape(body)) return;
      const typeField = getFmFieldV2(body, 'type');
      if (typeField !== 'action') return;

      const descText = extractDescription(body);
      const recipeText = extractRecipeSection(body) ?? '';
      const pythonText = extractPythonSection(body) ?? '';
      // Drain 2026-08-25-1060 §1 — CW-1800 refinement (driver adopted).
      // A multi-facet change that did NOT touch the facet the note
      // declares as its source leaves that declaration alone. See
      // decideSourceWriteFromChange for the reasoning and the trade.
      // Gate M (drain 2026-08-27-1320) — the caller already holds every
      // signal the carve-out needs: `body` carries the stamp and
      // `currentHashes.recipe` was computed three lines up. Nothing had to
      // be threaded through; only the decision function was blind to it.
      const pyDerivedFrom = getFmFieldV2(body, 'python_derived_from_recipe_hash');
      const currentHashes: FacetHashes = {
        desc: await computeFacetHash(descText),
        recipe: await computeFacetHash(recipeText),
        python: await computeFacetHash(pythonText),
        pyDerivedFrom,
      };

      const cached = this._facetHashCache.get(file.path) ?? null;
      // 2026-09-14 cold-cache fix (hello_world.md incident) — a cold
      // cache (no in-memory baseline yet) falls back to the note's own
      // STORED hash fields instead of silently reporting no change.
      // See changedFacets' own doc comment for the full reasoning.
      const storedDescHash = getFmFieldV2(body, 'description_hash');
      const storedRecipeHash = getFmFieldV2(body, 'recipe_hash');
      const storedPythonHash = getFmFieldV2(body, 'python_hash');
      const changed = changedFacets(currentHashes, cached, {
        desc: typeof storedDescHash === 'string' ? storedDescHash : null,
        recipe: typeof storedRecipeHash === 'string' ? storedRecipeHash : null,
        python: typeof storedPythonHash === 'string' ? storedPythonHash : null,
      });

      // Gate M refinement (drain 2026-09-08-1240) — was the stamp value
      // ITSELF written as part of THIS observation, or is it sitting at
      // whatever it was the last time we looked? Compared against the
      // cache BEFORE this call overwrites it below. `cached === null`
      // (never observed this file before) counts as "not fresh" — there
      // is no prior write event to attribute freshness to, and
      // `changed.length === 0` in that case short-circuits before Gate M
      // is reached anyway (see decideSourceWriteFromChange's first line).
      const pythonLineageStampJustWritten =
        cached !== null && cached.pyDerivedFrom !== pyDerivedFrom;

      // Always update the cache to the current snapshot — even if we
      // don't write canonical (bootstrap case) or the edit was on
      // a non-facet body region.
      this._facetHashCache.set(file.path, currentHashes);

      // v0.2.286 (drain 2026-07-09-1600) — the field was renamed
      // `canonical_facet` → `source_facet`. Read either name; the
      // write path below only writes the new one AND deletes the
      // legacy one, so notes migrate lazily.
      const storedSource = getSourceFacet(body, (b, k) => {
        const v = getFmFieldV2(b, k);
        return typeof v === 'string' ? v : null;
      });

      const pythonLineageIsCurrent =
        typeof pyDerivedFrom === 'string' && pyDerivedFrom === currentHashes.recipe;

      const target = decideSourceWriteFromChange(
        changed, storedSource, pythonLineageIsCurrent, pythonLineageStampJustWritten,
      );

      // Drain 2026-08-17-0100 (sync_state Phase 2) — the sync_state
      // rollup that was co-written here is GONE. It is derived from the
      // note's hash lineage at read time now (forge-mcp 0.4.7), so a
      // writer here could only disagree with the readers. Anything a
      // note already carries is left alone; Phase 3 strips it.
      if (target === null) return; // no write needed

      // Write via processFrontMatter so we don't churn body text.
      await this.withProgrammaticWrite(file.path, async () => {
        await this.guardedProcessFrontMatter(file, (fm: any) => {
          if (target !== null) {
            fm.source_facet = target;
            // Drain 2026-08-25-1060 §2 — when a note BECOMES
            // python-canonical, the `python_derived_from_*` stamps
            // describe a derivation the hand-edit just orphaned. They
            // are inert (computeFacetStates returns Source for a
            // python-canonical note without consulting them) but not
            // harmless: those fossils misled three consecutive drains
            // into believing shipped notes carried lying metadata.
            //
            // Writer-side only. Existing fossils on shipped notes are
            // deliberately left alone — drain 1040 established they are
            // a truthful record of a past derivation, not a lie.
            if (target === 'python') {
              delete fm.python_derived_from_recipe_hash;
              delete fm.python_derived_from_source_hash;
            }
          }
          // v0.2.286 migration — flush the legacy field name so notes
          // don't carry both. Idempotent on already-migrated notes.
          if ('canonical_facet' in fm) {
            delete fm.canonical_facet;
          }
        }, 'event');
      });
      if (target !== null) {
        console.log(
          `[source-facet] ${file.path}: `
          + `${storedSource ?? '(absent)'} → ${target}`,
        );
      }
    } catch (e) {
      console.error('maybeUpdateSourceFacet failed', e);
    } finally {
      // Small delay before re-arming: covers the write's own modify
      // event.
      setTimeout(() => {
        this._sourceUpdateInFlight.delete(file.path);
      }, 250);
    }
  }

  /** v0.2.260 drain 2026-07-03-1400 §3.1 — seed canonical_facet for
   *  every currently-open V2 action note. Fires once on workspace
   *  layout-ready. Bypasses the session-Set dedup that the modify /
   *  file-open backfill uses (those Sets are meant for user-initiated
   *  events; the layout-ready pass is the one-time seed opportunity
   *  for restored tabs).
   *
   *  For each open MarkdownView:
   *    - Skip if not V2 action.
   *    - Skip if `canonical_facet` already present.
   *    - Otherwise: run the same seed logic as the backfill (infer via
   *      hash inference, write to frontmatter).
   *
   *  Non-fatal: any per-file failure is logged and the pass continues. */
  private async seedSourceFacetForOpenFiles() {
    const leaves = this.app.workspace.getLeavesOfType('markdown');
    for (const leaf of leaves) {
      const view = leaf.view as MarkdownView | undefined;
      const file = view?.file;
      if (!file) continue;
      // Drain 2026-08-09-2130 — run the v11.3 backfill for restored
      // tabs too. Obsidian fires file-open for workspace-restored tabs
      // BEFORE plugin onload completes (the reason this sweep exists),
      // so the file-open-driven backfill NEVER runs for a note that
      // rides a restored tab — its stub-sync repair (drain 0400) and
      // hash backfill silently skip for the whole session. Live capture
      // on v0.2.339 showed the full chain heals on any GENUINE
      // file-open; this closes the restored-tab delivery gap. The
      // backfill's own _v113BackfillSeen dedup makes this idempotent
      // with the file-open path, and awaiting it here means the seed
      // logic below reads the post-backfill body.
      try {
        await this.maybeBackfillV113Shape(file);
      } catch (e) {
        console.error(
          `seedSourceFacetForOpenFiles: layout-ready backfill failed for '${file.path}'`,
          e,
        );
      }
      // Drain 2026-08-10-1900 — I19 sweep twin for the typed-Lets
      // inputs stamper: restored tabs never fire file-open through a
      // freshly-onload'd handler (same reasoning as the backfill
      // twin above), so the stamper needs the identical sweep.
      try {
        await this.maybeStampTypedLetsInputs(file);
      } catch (e) {
        console.error(
          `seedSourceFacetForOpenFiles: layout-ready typed-Lets stamp failed for '${file.path}'`,
          e,
        );
      }
      try {
        const body = await this.app.vault.read(file);
        if (!isV2Shape(body)) continue;
        const typeField = getFmFieldV2(body, 'type');
        if (typeField !== 'action') continue;

        // Drain 2026-10-13-2100 — every decision below is `planOpenSeed` (open-seed-core.ts): pure, so "does merely opening this note
        // rewrite it?" is answerable headless by the function called here. Moved out of this method unchanged.
        const plan = await planOpenSeed(body, {
          extractDescription,
          extractRecipeSection,
          extractPythonSection,
          getFrontmatterField: (b, k) => getFmFieldV2(b, k),
          computeFacetHash,
        });

        // v0.2.260 drain 1400 Option A — populate the hash cache for
        // this file so the modify handler can identify "just edited"
        // facets by comparing to a reliable baseline. Always fires
        // regardless of canonical_facet presence.
        this._facetHashCache.set(file.path, {
          desc: plan.current.desc,
          recipe: plan.current.recipe,
          python: plan.current.python,
          // Drain 2026-09-08-1240 — seed the lineage-stamp snapshot on the workspace-restored-tab path too (CW-1500-A's twin of
          // captureFacetHashCacheForFile): without it a restored tab whose lineage was ALREADY current would cache
          // `pyDerivedFrom: undefined` and its first hand-edit would read as "the stamp just changed".
          pyDerivedFrom: plan.pyDerivedFrom as any,
        });

        // Skip write entirely when there is nothing to change.
        if (!plan.write) {
          continue;
        }
        // Drain 2026-10-14-0900 §2 — the hash cache above is in-memory and stays (a user's deliberate edit of a library note still
        // needs its baseline); the FRONTMATTER WRITE below does not happen for a bundled-library note. Opening writes nothing.
        if (isInBundledLibraryDir(file.path, this.libraryDirNames())) {
          continue;
        }

        await this.withProgrammaticWrite(file.path, async () => {
          await this.guardedProcessFrontMatter(file, (fm: any) => {
            if (plan.setSourceFacet !== null) {
              // Seeded by inference, or (legacy) copied across from `canonical_facet` — the delete below removes the legacy field.
              fm.source_facet = plan.setSourceFacet;
            }
            // v0.2.286 migration — drop the legacy field name on any
            // note that had it. Idempotent when already absent.
            if ('canonical_facet' in fm) {
              delete fm.canonical_facet;
            }
            if (plan.seedRecipeParent !== null) {
              fm.recipe_derived_from_description_hash = plan.seedRecipeParent;
            }
            if (plan.seedPythonParent !== null) {
              fm.python_derived_from_recipe_hash = plan.seedPythonParent;
            }
          });
        });
      } catch (e) {
        console.error(
          `seedSourceFacetForOpenFiles: failed for '${file.path}'`,
          e,
        );
      }
    }
  }

  private async maybeBackfillV113Shape(file: TFile | null) {
    if (!file) return;
    // Drain 2026-10-14-0900 §2 — a bundled-library note is read-only from the cohort's side: merely OPENING it must write nothing.
    // This is the same gate `maybeStampTypedLetsInputs` has always had; the backfill lacked it, so opening any library note
    // inserted a stub `# Python` and stamped hashes (58 of 82 shipped action notes, measured). Checked BEFORE the dedup Set add
    // (L37): the Set must only record files that were actually considered. The source vault's own notes are not under a library
    // dir, so authoring is unaffected.
    if (isInBundledLibraryDir(file.path, this.libraryDirNames())) return;
    if (this._v113BackfillSeen.has(file.path)) {
      return;
    }
    this._v113BackfillSeen.add(file.path);
    try {
      // v0.2.241 drain 2026-07-03-0000: parse type from body directly,
      // not metadataCache. Cache may be stale at file-open time (parse
      // race). Body is the source of truth for the field we care about.
      const body = await this.app.vault.read(file);
      const typeField = getFmFieldV2(body, 'type');
      if (typeField !== 'action') return;
      if (!isV2Shape(body)) return;
      const result = await backfillV113Shape(body, {
        extractDescription,
        extractRecipeSection,
        extractPythonSection,
        getFrontmatterField: (b, k) => {
          const v = getFmFieldV2(b, k);
          return typeof v === 'string' ? v : null;
        },
        setFrontmatterField: setFmFieldV2,
        removeFrontmatterField: removeFmFieldV2,
        replacePythonSection,
        computeFacetHash,
      });
      if (!result.changed) return;
      // v0.2.256 drain 1200 — programmatic write flag prevents
      // backfill (including canonical_facet seeding) from triggering
      // the hand-edit canonical_facet write path.
      await this.withProgrammaticWrite(file.path, async () => {
        // Drain 2026-10-11-0900 §4: same TOCTOU as processFrontMatter (vault.modify -> adapter.write creates a missing file), so the
        // file-open backfill goes through the same guard.
        await this.guardedWrite(file, () => this.app.vault.modify(file, result.newBody), 'event');
      });
      // Drain 2026-08-05-1200 — the backfill can ADD a `# Python`
      // section (v11.3 shape). Without this sync, disk gains the
      // section and MEMFS does not, so `extract_python` on the
      // registry's copy returns empty and the engine raises
      // `SnippetExecError: Empty or missing Python code` — for a note
      // whose Python is plainly there when you open it.
      await this.syncMemfsAfterBodyWrite(file, result.newBody, 'v11-3-backfill');
      const parts: string[] = [];
      if (result.actions.pythonSection) parts.push('# Python section');
      if (result.actions.hashes.length > 0) {
        parts.push(`${result.actions.hashes.length} hash(es): ${result.actions.hashes.join(', ')}`);
      }
      if (result.actions.derivedFromFields.length > 0) {
        parts.push(
          `${result.actions.derivedFromFields.length} v11.4 derived-from field(s): `
          + result.actions.derivedFromFields.join(', '),
        );
      }
      if (result.actions.canonicalHashRepairs.length > 0) {
        parts.push(
          `${result.actions.canonicalHashRepairs.length} v11.4.1 canonical-hash repair(s): `
          + result.actions.canonicalHashRepairs.join(', '),
        );
      }
      if (result.actions.stubSyncRepairs.length > 0) {
        parts.push(
          'stub-sync repair (Python was a backfill stub; source_facet '
          + 're-seeded honestly — drain 2026-08-09-0400)',
        );
      }
      if (result.actions.stubReplacedClaims.length > 0) {
        parts.push(
          `${result.actions.stubReplacedClaims.length} stale Python claim(s) voided `
          + '(the `# Python` section was missing, so the stub replaced a body those '
          + 'fields described — drain 2026-08-17-1200): '
          + result.actions.stubReplacedClaims.join(', '),
        );
      }
      void this.forgeOutput(
        `Backfilled ${file.basename} to V2a v11.4 shape (${parts.join(', ')}).`,
        'info',
      );
    } catch (e) {
      this.fileTaskFailed('maybeBackfillV113Shape', file, e, () => console.error('maybeBackfillV113Shape failed', e));
    }
  }

  /** Drain 2026-08-10-1900 — reactive frontmatter `inputs:` stamper
   *  for typed Lets (Approach C, drain 1610). Closes the gap left by
   *  v0.2.24's reconcileFrontmatterInputs: that reconciliation only
   *  fires inside writeGeneratedCode (the V1 /generate write-back
   *  path) via getInputNames (parses the TRANSPILED `# Python`
   *  signature) — so a typed-Lets note transpiled through the V2
   *  canonical path (writeSourcePythonBack) or hand-edited without a
   *  forge-click never got its frontmatter reconciled at all. This
   *  stamper derives directly from the RECIPE body's typed Lets
   *  (correct even pre-transpile) and reuses the SAME pure-core
   *  reconcileInputs no-op/write decision — only the adapter's
   *  getInferredInputs differs.
   *
   *  Skip conditions: not `type: action|data`; no typed Lets present
   *  (cheap regex pre-filter, avoids a Pyodide round-trip for the
   *  far-more-common untyped case AND distinguishes "nothing to
   *  derive" from "typed Lets present but genuinely zero inputs");
   *  bundled-library subdir (read-only from the cohort's
   *  perspective, matching drain 2130's convention for the v11.3
   *  backfill). Idempotency is reconcileInputs's own no-op check —
   *  no separate seen-set needed; withProgrammaticWrite prevents the
   *  stamper's own write from re-triggering itself via modify. */
  private async maybeStampTypedLetsInputs(file: TFile | null) {
    if (!file) return;
    if (this._programmaticWriteInFlight.has(file.path)) return;
    try {
      const body = await this.app.vault.read(file);
      const typeField = getFmFieldV2(body, 'type');
      if (typeField !== 'action' && typeField !== 'data') return;
      if (isInBundledLibraryDir(file.path, this.libraryDirNames())) return;
      const recipeBody = extractRecipeSection(body);
      if (!recipeBody || !hasTypedLetsInRecipe(recipeBody)) return;
      const hostManager = getPyodideHost();
      if (!hostManager) return;
      const host = await hostManager.getInstance();
      const snippetId = snippetIdFromPath(file.path, this.libraryDirNames());
      const result = await reconcileInputs(snippetId, {
        getInferredInputs: async () => host.getTypedLetsInputNames(recipeBody),
        readCurrentInputs: () => {
          const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
          return Array.isArray(fm?.inputs)
            ? (fm!.inputs as unknown[]).map(String)
            : [];
        },
        writeInputs: async (next) => {
          await this.withProgrammaticWrite(file.path, async () => {
            await this.guardedProcessFrontMatter(file, (fm: any) => {
              fm.inputs = next;
            }, 'event');
          });
        },
      });
      if (result.status === 'wrote') {
        void this.forgeOutput(
          `${file.basename}: inputs: re-derived from typed Lets → [${result.inputs.join(', ')}]`,
          'info',
        );
      }
    } catch (e) {
      this.fileTaskFailed('maybeStampTypedLetsInputs', file, e, () => console.error('maybeStampTypedLetsInputs failed', e));
    }
  }

  private maybeNotifyBakOpen(file: TFile | null) {
    if (!file) return;
    const path = file.path;
    if (!isBakPath(path)) return;
    const key = bakDedupKey(path);
    if (!key || this._bakNoticeSeenSet.has(key)) return;
    this._bakNoticeSeenSet.add(key);
    // The bak dir's basename is the last segment of the dedup key.
    const bakDirName = key.split('/').pop() ?? key;
    const liveName = baseLibraryName(bakDirName);
    this.notice(
      `${NOTICE_PREFIX}'${bakDirName}' is a backup of an older library version. ` +
      `The live version is at '${liveName}/'. Backups are read-only ` +
      `by convention; running Forge on them is not recommended.`,
      8000,
    );
  }

  private async maybePreviewDataSnippet(file: TFile | null) {
    if (!file) return;
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (fm?.type !== 'data') return;
    const contentType = fm.content_type as string | undefined;
    if (!contentType) return;

    const contentRef = fm.content_ref as string | undefined;
    if (contentRef) {
      try {
        const outputView = await this.getOutputView();
        await outputView.previewBinarySnippet(file.basename, contentType, contentRef);
      } catch (e) {
        console.error('maybePreviewDataSnippet: binary data snippet preview failed', e);
      }
      return;
    }

    let content: string;
    try {
      content = await this.app.vault.read(file);
    } catch (e) {
      this.fileTaskFailed('maybePreviewDataSnippet', file, e, () => console.error('maybePreviewDataSnippet: could not read data snippet for preview', e));
      return;
    }
    // 2026-12-30-1336-1, in every vault since 2026-12-31-1345: a phrase (or a kit, an arrangement, a cell ...) and a note of headings are no JSON to preview: they showed a red "Invalid JSON" over whatever the panel held. Nothing is drawn, nothing is cleared.
    if (contentType === 'json' && !isPlainDataBody(content)) return;
    const body = extractDataBody(content);

    try {
      // 2026-11-23-1022z: a MusicXML note is a score and its Score is drawn in the Forge panel: in a score-first vault a call WITHOUT a gesture gets a buffered sink while the panel is closed (M4), so the note showed only its XML text and nothing said why. Opening one is the person's own gesture.
      const outputView = await this.getOutputView(contentType === 'musicxml' ? { userInitiated: true } : undefined);
      await outputView.previewDataSnippet(file.basename, contentType, body, file.path);
    } catch (e) {
      console.error('maybePreviewDataSnippet: data snippet preview failed', e);
    }
  }

  /** v0.2.184 — primary "user feedback" channel. Replaces `this.notice(...)`
   *  per driver preference: open (or reveal) the Forge output panel
   *  and write the message there. Failures fall back to console only
   *  (no toast) so a missing output panel can't suppress the message
   *  permanently — but the in-panel write is the expected path.
   *
   *  `kind`: 'info' (default) | 'error' | 'success'. 'error' styles
   *  the line red in the panel.
   *
   *  Use as: `await this.forgeOutput(prefixed('token missing.'), 'error');`
   *  No Notice; user sees the message in the dedicated panel.
   */
  public async forgeOutput(
    text: string,
    kind: 'info' | 'error' | 'success' = 'info',
    snippetId: string = GENERIC_ATTRIBUTION,
  ): Promise<void> {
    try {
      const view = await this.getOutputView();
      view.appendMessage(snippetId, text, kind);
      // score_first M4: a top-ranked message also goes on the Score (the router decides; outside a score-first vault this is skipped).
      if (messageDelivery.isScoreFirst()) {
        const route = routeMessage({ scoreFirst: true, kind, source: classifyMessageSource(text) });
        if (route.score) messageDelivery.postToScore({ text, kind, line: route.score });
      }
    } catch (e) {
      // Output panel unavailable — log + bail silently per driver:
      // no toasts even when the panel is missing.
      console.error('Forge.forgeOutput: output panel unavailable; message dropped:', text, e);
    }
  }

  /** v0.2.184 — Notice-replacement shim used by bulk-rewritten call
   *  sites across this file. Single-arg + optional-timeout shape that
   *  matches `this.notice(text, timeout?)` so a regex rewrite is
   *  mechanical; the timeout is ignored (output-panel messages
   *  persist until cleared, which is fine — no more autodismissing
   *  toasts that the user might miss).
   *
   *  Kind defaults to 'info'. If the message text contains "failed",
   *  "error", or starts with "Forge:" + a verb that implies failure,
   *  the kind shifts to 'error' so red styling fires. Cheap heuristic;
   *  for finer control, callers should use forgeOutput() directly.
   */
  public notice(text: string, _timeout?: number): void {
    const lower = text.toLowerCase();
    const isError =
      lower.includes('failed') || lower.includes('error') || lower.includes('could not');
    // Drain 2026-08-14-0350 — swallow the render failure HERE, once, for
    // every call site. This used to be a bare `void`, so a forgeOutput
    // rejection escaped as an unhandled rejection and no caller's own
    // try/catch could ever catch it (notice() had already returned).
    // Drain 0300 fixed one instance of that by hand; this closes it for
    // all of them. Terminal by design — logs and stops, no retry.
    swallowRenderFailure(
      this.forgeOutput(text, isError ? 'error' : 'info'),
      (err) => console.error('Forge notice render failed:', err),
    );
  }

  /**
   * Read the live registry and write the dump to the Forge panel.
   *
   * Load-bearing diagnostics rule: the panel is the surface, the
   * console is the copy. A reading that exists only in DevTools is a
   * reading the person who hit the bug cannot send anyone.
   */
  private async dumpRegistryInventory(): Promise<void> {
    let view: ForgeOutputView;
    try {
      view = await this.getOutputView();
    } catch (e) {
      console.error('dumpRegistryInventory: no panel', e);
      this.notice('Forge: could not open the Forge panel for the registry dump.');
      return;
    }
    try {
      const hostManager = getPyodideHost();
      if (!hostManager) throw new Error('Pyodide host not wired');
      const host = await hostManager.getInstance();
      const dump = await host.getRegistryInventory();
      const text = formatRegistryInventory(dump);
      view.appendMessage('registry-inventory', text, 'info');
      console.log('Forge registry inventory', dump);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      view.appendMessage(
        'registry-inventory', `Registry dump failed: ${msg}`, 'error');
      console.error('dumpRegistryInventory failed', e);
    }
  }

  // ------------------------------------------------- Forge panel strip
  //
  // Drain 2026-08-22-2300 (plan F1). The strip is the panel's only run
  // affordance; the note-toolbar ▶ and the Run dialog are untouched and
  // stay as they are (their retirement is F4's decision, not this
  // drain's).

  /** The open Forge panel, if one exists. Deliberately does NOT create
   *  one — following the active note must not conjure a panel. */
  private existingOutputView(): ForgeOutputView | null {
    for (const leaf of this.app.workspace.getLeavesOfType(OUTPUT_VIEW_TYPE)) {
      if (leaf.view instanceof ForgeOutputView) return leaf.view;
    }
    return null;
  }

  /** One host object for the life of the plugin, so the view's
   *  identity check makes re-wiring free. */
  private stripHostSingleton: ForgeStripHost | null = null;

  /** Drain 2026-08-25-1030 — the file the strip actually bound to.
   *  Kept so the Run button never has to reconstruct it from the
   *  snippet id, which is a lossy projection of the path. */
  private _stripBoundFile: TFile | null = null;
  /** snippet id -> the control signature the strip last built for it (see recallValidPanelValues). */
  private readonly stripSignatures = new Map<string, string>();

  private wireStripHost(view: ForgeOutputView) {
    this.stripHostSingleton ??= {
      run: (snippetId, kwargs, raw) => {
        // Drain 2026-08-25-2100 (F4) — the `this.inputCache[snippetId] = raw`
        // write that used to sit here is GONE along with the dialog it
        // fed. It existed to keep the dialog and the strip agreeing about
        // last-used values; with no dialog there is no second opinion to
        // reconcile, and its only reader lived in the block F4 deleted,
        // so keeping it would have left write-only state that reads like
        // a live cache. The strip's own memory is `panelStripValues`
        // (remember/forget below), which is persisted to settings.
        void raw;
        // Drain 2026-08-24-1610 — run the note the strip is DISPLAYING.
        // Clicking a button inside the panel makes the panel the active
        // leaf, so re-deriving "active" at click time finds no markdown
        // note and the run died 3/3 with "No active note to run" while
        // the toolbar arrow worked on the same notes. Third instance of
        // this class: v0.2.288 fixed it for the auto-forge path, drain
        // 1600 for a dropped facet argument. Same lesson each time —
        // use what you were handed.
        //
        // Path lookup, not basename (the snippet-id HARD RULE): a
        // library-subdir note's id is qualified and basename matching
        // silently returns undefined for it.
        // Drain 2026-08-25-1030 — the id lookup ALONE was not enough,
        // and this is the fourth instance of the class the comment
        // above names three of. `snippetIdFromPath` keeps only the
        // BASENAME for a note in a non-library subfolder (any folder
        // without a forge.toml — any folder a cohort member makes), so
        // `<id>.md` from the vault root misses, fallbackFile went
        // undefined, and runSnippet re-queried a workspace whose active
        // leaf is the panel: "No active note to run." Library-subdir
        // notes keep a qualified id and round-trip, which is exactly
        // why CCQA's check 2 was green while the driver's smoke vault
        // failed. The strip already HELD the file when it bound; use it.
        const target = resolveStripRunFile(
          snippetId,
          this._stripBoundFile,
          (p) => {
            const f = this.app.vault.getAbstractFileByPath(p);
            return f instanceof TFile ? f : null;
          },
        );
        if (!target) {
          console.error(
            `strip run: no file for snippet id ${snippetId} — neither the `
            + `strip's bound file nor '${snippetId}.md' resolves in this vault.`);
        }
        const op = () => this.runSnippet(
          kwargs, 'Forge failed during execution', undefined, target ?? undefined);
        if (this.spinner) {
          void this.spinner.wrapImmediate(prefixed('🔥 running …'), op);
        } else {
          void op();
        }
      },
      remember: (snippetId, raw) => {
        // The signature the strip built this note's controls under. Absent (it always is set by the build that preceded the run, but
        // an unknown signature must not be invented): remember the values without one, i.e. the legacy, name-filtered recall.
        const sig = this.stripSignatures.get(snippetId);
        const next = sig === undefined
          ? { memory: { ...(this.settings.panelStripValues ?? {}), [snippetId]: { ...raw } }, signatures: this.settings.panelStripSignatures ?? {} }
          : rememberPanelValuesWithSignature(
            this.settings.panelStripValues ?? {}, this.settings.panelStripSignatures ?? {}, snippetId, raw, sig);
        this.settings.panelStripValues = next.memory;
        this.settings.panelStripSignatures = next.signatures;
        void this.saveSettings();
      },
      forget: (snippetId) => {
        const next = forgetPanelNote(
          this.settings.panelStripValues ?? {}, this.settings.panelStripSignatures ?? {}, snippetId);
        this.settings.panelStripValues = next.memory;
        this.settings.panelStripSignatures = next.signatures;
        void this.saveSettings();
      },
      // THE READ PATH CLAMPS, not the write path: a dangerous value can
      // also arrive from a hand-edited data.json or an older build.
      getStripFraction: () => clampStripFraction(this.settings.panelStripFraction),
      setStripFraction: (fraction) => {
        this.settings.panelStripFraction = clampStripFraction(fraction);
        void this.saveSettings();
      },
      isCollapsed: () => this.settings.panelStripCollapsed ?? false,
      setCollapsed: (collapsed) => {
        this.settings.panelStripCollapsed = collapsed;
        void this.saveSettings();
      },
    };
    view.setStripHost(this.stripHostSingleton);
  }

  /**
   * Re-point the strip at the active note.
   *
   * Non-action notes hand the view `null`, which greys the last action
   * note rather than emptying the strip — permanence is the product.
   */
  /** Drain 2026-08-24-1610 — a snippet id back to its TFile.
   *
   *  `<id>.md` relative to the vault root is the V1 convention the
   *  snippet-id HARD RULE names; basename matching is what returned
   *  undefined for library-subdir notes for 78 releases (v0.2.104). */
  private fileForSnippetId(snippetId: string): TFile | null {
    const f = this.app.vault.getAbstractFileByPath(`${snippetId}.md`);
    return f instanceof TFile ? f : null;
  }

  private async refreshForgePanelStrip(
    leaf?: WorkspaceLeaf | null,
    file?: TFile | null,
  ): Promise<void> {
    const view = this.existingOutputView();
    if (!view) return;
    this.wireStripHost(view);
    // Drain 2026-08-25-0100 — a leaf change onto something that is not
    // a markdown leaf is not a note switch. Clicking the panel's own
    // Run button focuses the PANEL leaf, which used to leave the strip
    // with nothing to bind to: it fell to `stale`, dimmed itself, and
    // captioned "The open note is not an action note" about a note
    // that is one. Measured: the first run still dispatched, but the
    // strip then refused a second one.
    //
    // Leaf TYPE only. A markdown leaf holding a non-action note still
    // greys — that is CCQA check-2 behaviour and stays.
    if (!shouldRebindStrip({
      leafGiven: leaf !== undefined && leaf !== null,
      leafIsMarkdown: leaf?.view instanceof MarkdownView,
      fileGiven: file !== undefined && file !== null,
    })) return;
    try {
      // Drain 2026-08-24-1610 — prefer the file the EVENT handed us.
      // `active-leaf-change` fires before the workspace's active-view
      // pointer settles (the same hazard the StateField rule in
      // cc-prompt-queue.md is written about), so re-querying returned
      // the PREVIOUS note and the strip stayed 'active' on it after a
      // tab switch. URI-navigation worked only because its timing
      // happened to be kinder.
      const eventFile = file
        ?? (leaf?.view instanceof MarkdownView ? leaf.view.file : null);
      const note = await this.activeStripNote(eventFile);
      // Drain 2026-08-25-1030 — an opportunistic refresh (nobody named
      // a leaf or a file; `getOutputView` just re-checks on every run)
      // may BIND the strip but must never UNBIND it. It re-queries the
      // workspace, and after a click inside the panel that query finds
      // no markdown view — which greyed the strip out on v0.2.369 even
      // with 0100's leaf-change guard in place. Two roads, one dead
      // end. An event that names a leaf or a file is still authoritative
      // and still greys (CCQA check 2).
      if (note === null && isOpportunisticRefresh({
        leafGiven: leaf !== undefined && leaf !== null,
        fileGiven: file !== undefined && file !== null,
      })) return;
      this._stripBoundFile = note ? (eventFile ?? this._stripBoundFile) : null;
      view.showNoteInputs(note);
    } catch (e) {
      // A strip that throws must not take the panel with it.
      console.error('refreshForgePanelStrip failed', e);
      view.showNoteInputs(null);
    }
  }

  /** The active note as the strip needs it, or null when the active
   *  note is not an action note. */
  private async activeStripNote(
    eventFile?: TFile | null,
  ): Promise<StripNoteWithDefaults | null> {
    // Drain 2026-08-24-1610 — the event's file wins when we have one;
    // the workspace re-query stays as the fallback for callers with no
    // event in hand (the initial wire-up).
    const file = eventFile
      ?? this.app.workspace.getActiveViewOfType(MarkdownView)?.file;
    if (!file) return null;
    const frontmatter = this.app.metadataCache.getFileCache(file)?.frontmatter;
    // Drain 2026-09-17-0100 — metadataCache is eventually-consistent
    // and can lag a just-completed write (same mechanism as v0.2.123's
    // isModaFeaturedSnippet/handleInlinePlay precedent). A Forge-click
    // on a recipe-canonical note writes # Python + hashes back, then
    // immediately calls into here; on the FIRST click the cache had
    // not yet re-parsed, so `frontmatter?.type` read undefined even
    // though the note's real, on-disk frontmatter always said
    // `type: action`. Only pay for the extra disk read when the cache
    // doesn't already say the note qualifies.
    let freshType: string | null = null;
    if (frontmatter?.type !== 'action') {
      try {
        freshType = getFmFieldV2(await this.app.vault.read(file), 'type');
      } catch (e) {
        console.error('activeStripNote: fresh disk read fallback failed', e);
      }
    }
    if (!isActionNoteForStrip(frontmatter?.type, freshType)) return null;

    const snippetId = snippetIdFromPath(file.path, this.libraryDirNames());

    let inputs: string[] = Array.isArray(frontmatter?.inputs) ? frontmatter.inputs : [];
    let defaults: Record<string, string> = {};
    let derivedEnums: Record<string, string[]> = {};
    // The signature is the source of truth when the host is already up.
    // It is NOT worth warming Pyodide for a leaf change, so an
    // unavailable host degrades to the frontmatter list — the same
    // fallback the dialog uses, one drain older.
    try {
      const hostManager = getPyodideHost();
      if (hostManager) {
        const host = await hostManager.getInstance();
        inputs = await host.getInputNames(snippetId);
        try {
          defaults = await host.getInputDefaults(snippetId);
        } catch (e) {
          console.warn(`${NOTICE_PREFIX}strip: declared defaults unavailable for '${snippetId}'`, e);
        }
        try {
          derivedEnums = await host.getInputEnums(snippetId);
        } catch (e) {
          console.warn(`${NOTICE_PREFIX}strip: derived enum options unavailable for '${snippetId}'`, e);
        }
      }
    } catch (e) {
      // Drain 2026-08-25-1060 §3 — DEBUG, not warn. This fires on
      // every note-open when Pyodide is not yet warm, and the
      // frontmatter fallback right below handles it correctly. A
      // yellow console line on an expected, fully-handled path trains
      // people to ignore the console. CCQA flagged it for that reason.
      console.debug(
        `${NOTICE_PREFIX}strip: signature-inferred inputs unavailable for '${snippetId}',`
        + ' falling back to frontmatter', e);
    }

    const enums = parseInputEnums(frontmatter as Record<string, unknown> | null);
    const widgets = parseInputWidgets(frontmatter as Record<string, unknown> | null);
    // [2026-08-06-0100 (A)] widgets start fresh; typed values keep their
    // intentional pre-fill.
    // Drain 2026-10-15-2100 §2 — recall only what was remembered under THIS note's current control set (see the signature note in
    // forge-panel-strip-core.ts); the signature is kept so `remember` below stores the value under the one it was typed in.
    const signature = stripInputSignature({ inputs, enums, widgets, derivedEnums });
    this.stripSignatures.set(snippetId, signature);
    const cached = stripWidgetSeededInputs(
      recallValidPanelValues(
        this.settings.panelStripValues ?? {}, this.settings.panelStripSignatures ?? {}, snippetId, signature, inputs),
      widgets);

    const sources: InputFieldSources = {
      inputs, cached, enums, widgets, defaults, derivedEnums,
    };
    return { snippetId, sources, fields: buildInputFieldModels(sources) };
  }

  // Drain 2026-08-28-0910 §3 (R5) / §4 (R6) — the shared fix for the
  // right-sidebar leaf-eviction bug. `getRightLeaf(false)` reuses the
  // sidebar's existing leaf regardless of what view it holds, so
  // opening a Forge panel while a DIFFERENT Forge panel already
  // occupies that leaf silently overwrote it — one panel button
  // evicting the Run panel (R5) and, in reverse, a run evicting an
  // open sibling panel (R6, confirmed same mechanism — see FEEDBACK).
  //
  // Decision lives in right-leaf-eviction-core.ts so it is testable
  // without an `obsidian` import. This wrapper does the one impure
  // step the pure core can't: reading the candidate leaf's CURRENT
  // view type before deciding whether reusing it would evict a
  // sibling Forge panel.
  private pickRightLeaf(wantType: string): WorkspaceLeaf {
    const candidate = this.app.workspace.getRightLeaf(false) as WorkspaceLeaf;
    const currentType = candidate?.view?.getViewType?.() ?? null;
    const placement = decideRightLeafPlacement(currentType, wantType);
    if (placement === 'split') {
      return this.app.workspace.getRightLeaf(true) as WorkspaceLeaf;
    }
    return candidate;
  }

  /** A person's own gesture that must show the Forge panel ("Open Forge panel", "Open Forge log"). Never silent: it logs its steps, and if the panel cannot be opened it says so in the
   *  console AND in a Notice (the click used to be `void this.getOutputView(...)`: a rejection vanished and the click looked dead). */
  private async openForgePanelByGesture(origin: string): Promise<void> {
    console.log(`[forge-log] openForgePanelByGesture: ${origin}`);
    try {
      await this.getOutputView({ userInitiated: true });
      console.log(`[forge-log] openForgePanelByGesture: panel ready (${origin})`);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      console.error(`openForgePanelByGesture (${origin}): could not open the Forge panel`, e);
      loggedNotice(`Forge: could not open the Forge panel (${detail}). See the console for [forge-log] lines.`);
    }
  }

  private async getOutputView(opts?: { userInitiated?: boolean }): Promise<ForgeOutputView> {
    // score_first M4 (drain 2026-10-21-2010): in a score-first vault a run or a message does not open, reveal or expand the panel; the caller gets the panel if it already exists, or a
    // sink that keeps its calls until the panel is first opened. A person's own gesture (the "Open Forge panel" command, "Open Forge log") passes userInitiated and takes the path below,
    // which is the one every other vault has always taken, unchanged.
    if (messageDelivery.isScoreFirst() && !opts?.userInitiated) {
      const open = this.app.workspace.getLeavesOfType(OUTPUT_VIEW_TYPE)[0]?.view;
      // 2026-11-03-1155-91: no "Forge log (N)" button any more, so the four error methods of the panel are mirrored to the Score line and the console (an error is never in the panel alone).
      return mirrorPanelErrors(open instanceof ForgeOutputView ? open : (messageDelivery.bufferedSink() as unknown as ForgeOutputView), messageDelivery, (l) => console.info(l));
    }
    // [forge-log] lines (drain 2026-10-22-1610): only on a person's gesture, so the driver can see which step a click reaches in the real Obsidian.
    const gesture = opts?.userInitiated === true;
    if (gesture) console.log(`[forge-log] getOutputView: userInitiated=true scoreFirst=${messageDelivery.isScoreFirst()}`);

    // v0.2.10: Obsidian sometimes parks a DeferredView placeholder on
    // the leaf right after setViewState resolves — the real view's
    // onload() hasn't run yet, so `leaf.view as ForgeOutputView` is a
    // structural lie and method calls (`append`, `appendError`) 404.
    // Symptom: "TypeError: outputView.append is not a function" on
    // the success path of a fresh Forge-click that opens the panel
    // for the first time. The same bug bit the iframe relay path in
    // V1 Phase 2 (fixed there); the plugin's own getOutputView still
    // had the naive cast.
    //
    // Fix: confirm the cast holds before returning. Poll up to ~10
    // microtask ticks (≈50ms wall clock); in practice the view
    // resolves within 1-2 ticks. If the cast still fails after the
    // budget, fall back to a second setViewState — Obsidian will
    // construct a fresh ForgeOutputView synchronously the second
    // time around.
    const waitForRealView = async (leaf: WorkspaceLeaf): Promise<ForgeOutputView> => {
      for (let i = 0; i < 10; i++) {
        if (leaf.view instanceof ForgeOutputView) return leaf.view;
        await new Promise(r => setTimeout(r, 5));
      }
      // Last-ditch — re-fire setViewState. Obsidian's deferred-view
      // logic resolves on the second call in the small handful of
      // real-world cases that get here.
      await leaf.setViewState({ type: OUTPUT_VIEW_TYPE, active: true });
      if (leaf.view instanceof ForgeOutputView) return leaf.view;
      throw new Error(prefixed('output view failed to materialize after retry'));
    };

    // Drain 2026-08-22-2300 — whichever branch below produces the view,
    // the strip gets its host and the active note before the caller
    // appends anything, so a panel opened BY a run already shows that
    // note's inputs.
    const withStrip = async (leaf: WorkspaceLeaf): Promise<ForgeOutputView> => {
      const view = await waitForRealView(leaf);
      void this.refreshForgePanelStrip();
      return view;
    };

    const existing = this.app.workspace.getLeavesOfType(OUTPUT_VIEW_TYPE)[0];
    if (gesture) console.log(`[forge-log] getOutputView: ${existing ? 'a panel leaf already exists' : 'no panel yet'}`);
    if (existing) {
      // v0.2.11: also reveal when the leaf already exists. Without
      // this, an existing output leaf parked in the right sidebar
      // (e.g., persisted from a prior session) stays offscreen if the
      // sidebar is collapsed or focus is on a different tab — the
      // append succeeds but the user sees nothing happen.
      // v0.2.12: expand the containing sidebar first if collapsed.
      // revealLeaf alone activates the tab but does NOT unfold a
      // collapsed WorkspaceSplit in some Obsidian versions — the
      // leaf stays offscreen and the user sees nothing happen.
      // Cast through {collapsed?, expand?} because Obsidian's public
      // WorkspaceItem type doesn't surface those, but WorkspaceSplit
      // (the actual runtime type for sidebar roots) has both. The
      // typeof check covers the case where the leaf's root isn't a
      // sidebar at all (user dragged it into the main rootSplit).
      const root = existing.getRoot() as unknown as { collapsed?: boolean; expand?: () => void };
      if (root?.collapsed && typeof root.expand === 'function') {
        root.expand();
      }
      this.app.workspace.revealLeaf(existing);
      if (gesture) console.log('[forge-log] getOutputView: revealLeaf(existing) done');
      return withStrip(existing);
    }

    // Drain 2026-08-28-0910 §3 (R6) — the reverse direction of the R5
    // report: a run opening the Forge panel while chips/edges/3D
    // already occupies the right leaf used to evict it in place.
    const leaf = this.pickRightLeaf(OUTPUT_VIEW_TYPE);
    await leaf.setViewState({ type: OUTPUT_VIEW_TYPE, active: true });
    if (gesture) console.log('[forge-log] getOutputView: setViewState done');
    // score_first only (drain 2026-10-22-1610, hardening for a hypothesis the real Obsidian has to confirm): a leaf created for a person's gesture in a COLLAPSED sidebar was
    // never seen — `revealLeaf` alone does not unfold a collapsed split in some versions (the existing-panel branch above has always expanded first). Every other vault
    // keeps the old creation path exactly (no getRoot call, no expand).
    if (gesture && messageDelivery.isScoreFirst()) {
      const root = leaf.getRoot() as unknown as { collapsed?: boolean; expand?: () => void };
      console.log(`[forge-log] getOutputView: sidebar collapsed=${root?.collapsed === true}`);
      if (root?.collapsed && typeof root.expand === 'function') root.expand();
    }
    this.app.workspace.revealLeaf(leaf);
    if (gesture) console.log('[forge-log] getOutputView: revealLeaf(new leaf) done');
    return withStrip(leaf);
  }

  private async computeSnippetWithArgs(
    vaultPath: string,
    snippetId: string,
    args: unknown[],
    inputs: Record<string, unknown>,
    errorPrefix?: string,
    // v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — plugin's
    // canonical-layer decision from `whichLayerIsSource`, threaded
    // to the engine so resolve_action_code short-circuits Recipe
    // parse on python-canonical. Undefined preserves pre-v0.2.252
    // behavior when caller hasn't been updated.
    canonicalLayer?: 'description' | 'recipe' | 'python' | 'synced',
    // Drain 2530 — when set, write the freshly-transpiled Python
    // back into the note's `# Python` section AFTER a successful
    // compute. Fires ONLY on 2xx compute; skipped on error paths.
    // Callers pass `runSnippet`'s captured `file` here so cohort
    // notes' Python section stays consistent with the D → R → P
    // chain per the Medium post.
    refreshPythonAfter?: TFile,
    // Drain 2026-08-24-2370 — the facet the error hint points at,
    // derived once at runSnippet's door. Separate from `canonicalLayer`
    // ON PURPOSE: that one is the engine's routing directive (drain
    // 2330) and must keep coming from the caller alone.
    displayFacet?: 'description' | 'recipe' | 'python' | 'synced',
  ) {
    // Drain 2026-08-24-2330 — THE one door between the note's source
    // facet and the engine's routing directive. `canonicalLayer` stays
    // the raw facet everywhere cohort-facing (every classifyForgeError
    // call below reads it directly, which is what drain 1600 threaded
    // it here for); only the value that goes ON THE WIRE passes through
    // engineRoutingLayer. Sending `'description'` makes the engine
    // return no code at all — see engine-routing-layer-core.ts.
    const routingLayer = engineRoutingLayer(canonicalLayer);
    console.log('Forge Compute →', { serverUrl: ENGINE_URL, vaultPath, snippetId, args, inputs, canonicalLayer, routingLayer });

    try {
      const connectRes = await connectVault(ENGINE_URL, vaultPath);
      this.snippetInventory = connectRes?.snippets ?? {};
    } catch (e) {
      console.error('Forge Connect Error:', e);
      const detail = e instanceof Error ? e.message : String(e);
      // Drain 2026-10-22-1930 — this is the ONE place the HTTP engine is asked for, lazily, and only when no in-process engine is wired (a dev workflow). A refusal here is said plainly,
      // naming the engine and the note, in the primary surface (a notice containing "failed" is routed red to the Forge panel).
      const why = `the engine at ${ENGINE_URL} did not answer, so ${snippetId} could not run (${detail}).`;
      this.notice(errorPrefix ? `${errorPrefix}: connect failed — ${why}` : prefixed(`connect failed — ${why}`));
      return;
    }

    let res;
    try {
      res = await computeSnippet(
        ENGINE_URL, vaultPath, snippetId, args, inputs,
        undefined, routingLayer,
      );
    } catch (e) {
      console.error('Forge Compute Error:', e);
      const detail = e instanceof Error ? e.message : String(e);
      // v0.2.183 — route long tracebacks to the output panel instead
      // of the toast.
      const shortMsg = detail.length < 120 && !detail.includes('\n')
        ? detail
        : 'see Forge panel for details';
      // Best-effort show the detail in the output view (the view may not
      // have materialized yet if the failure was very early — fall back
      // silently to the toast if so).
      try {
        const outputView = await this.getOutputView();
        // Drain 2026-08-08-1300 — thrown compute errors can embed the
        // engine exception text; render structured when recognized.
        // Drain 2026-08-24-0920 — canonicalLayer is the note's
        // source_facet and was already in scope here, so the facet-aware
        // hint needed no new plumbing.
        const structuredThrow = classifyForgeError({ errorMsg: detail, sourceFacet: displayFacet, vaultName: vaultNameOf(this.app) });
        if (structuredThrow) {
          outputView.appendForgeError(snippetId, structuredThrow);
        } else {
          outputView.appendError(snippetId, detail, '');
        }
      } catch { /* output panel unavailable; toast carries the brief msg */ }
      this.notice(errorPrefix ? `${errorPrefix}: ${shortMsg}` : `${NOTICE_PREFIX}Compute failed — ${shortMsg}`);
      return;
    }

    // v0.2.72 — B7.3 unified cache. Engine surfaces SlotCacheMissError
    // when a canonical snippet's {{ }} slot can't be resolved. Plugin
    // batches missing slots into one /resolve-slot call, makes a
    // SECOND computeSnippet call with the resolutions inline (engine
    // splices them into the transpile output), writes the resulting
    // `# Python` + `english_hash` to disk, and returns the compute
    // result directly to the caller — no retry needed.
    if (res.status === 409 && Array.isArray(res.json?.slot_cache_miss)) {
      const result = await this.handleSlotCacheMiss(
        snippetId, res.json.slot_cache_miss as SlotRequestPayload[],
        vaultPath, args, inputs, errorPrefix,
        // CW-slot-cache-writer-not-found — pass the source file so
        // handleSlotCacheMiss can locate nested-path notes even when
        // snippetIdFromPath returned the bare basename.
        refreshPythonAfter);
      if (result === null) {
        // handleSlotCacheMiss surfaced a Notice on failure; abort.
        return;
      }
      // Repackage result to match the standard res envelope shape so
      // downstream code (Output panel rendering, install metadata
      // refresh) consumes it uniformly.
      res = { status: 200, json: result };
    }

    const outputView = await this.getOutputView();

    if (res.status >= 400) {
      const detail = res.json?.detail;
      const errorMsg = (detail && typeof detail === 'object' && detail.error)
        ? detail.error
        : (typeof detail === 'string' ? detail : `HTTP ${res.status}`);
      const stdout = (detail && typeof detail === 'object' && detail.stdout) ? detail.stdout : '';
      console.error('runSnippet: Forge Compute non-2xx:', res.status, detail);
      // Drain 2026-08-08-1300 — structured 3-field errors for the
      // migrated classes (Ambiguous / Resolution / Exec / 5xx). Runs
      // BEFORE friendlyRecipeParseError: the class sets are disjoint
      // (ParseError is not a migrated class), so precedence is safe.
      // Unmatched errors fall through to the existing paths unchanged
      // (backwards compat).
      const structured = classifyForgeError({ status: res.status, errorMsg, stdout, sourceFacet: displayFacet, vaultName: vaultNameOf(this.app) });
      if (structured) {
        // 2026-12-24-1286a and 1287: a score made from a lane: a lane or a bar that is not there is said as the Forge press says it, and a chord is repaired in the lane, not in the note that plays it.
        const scoreText = refreshPythonAfter ? await this.app.vault.read(refreshPythonAfter) : '';
        const missing = scoreNoteMissing(structured.cause, scoreText, (link) => this.app.metadataCache.getFirstLinkpathDest(link, refreshPythonAfter?.path ?? '')?.basename ?? null);
        if (missing !== null) { structured.cause = missing; structured.suggested_fix = 'Make that note, or write the name of another one in the Description, then press Forge.'; }
        structured.suggested_fix = laneHint(structured.cause, scoreText) ?? structured.suggested_fix;
        if (errorPrefix) {
          this.notice(`${errorPrefix}: ${structured.cause}`);
        }
        outputView.appendForgeError(snippetId, structured);
        return;
      }
      // v0.2.249 drain 2026-07-03-0700 — cohort-friendly Recipe
      // ParseError surfacing. Intercept the raw traceback + rewrite
      // to cohort-facing language for known engine error classes.
      // Raw traceback still surfaces in the panel under the friendly
      // wrap so engineers can inspect the internal detail.
      const friendly = friendlyRecipeParseError(errorMsg);
      const panelBody = friendly.matched
        ? `${friendly.userMessage}\n\n--- Engineer detail ---\n${friendly.rawTraceback}`
        : friendly.userMessage.length > 0 && friendly.userMessage !== errorMsg
          ? `${friendly.userMessage}\n\n--- Engineer detail ---\n${friendly.rawTraceback}`
          : errorMsg;
      // Toast still avoids multi-line dumps.
      const noticeMsg = friendly.matched
        ? friendly.userMessage
        : (errorMsg.length < 120 && !errorMsg.includes('\n')
            ? errorMsg
            : 'see Forge panel for details');
      if (errorPrefix) {
        this.notice(`${errorPrefix}: ${noticeMsg}`);
      }
      outputView.appendError(snippetId, panelBody, stdout);
      return;
    }

    const result = res.json;
    console.log('Forge Compute Result:', result);

    // Drain 2570 — route moda_sim_state results to the simulator
    // sidebar instead of dumping raw JSON to Forge Output. The Forge-
    // button flow already dispatches via dispatchModaBranch; this
    // brings Cmd-P Run only into parity so cohort users see animated
    // particles instead of `{"type":"moda_sim_state","content":{...}}`.
    // Stdout still renders in the output panel (print() debug output
    // is useful even when the primary result renders elsewhere).
    const modaDispatch = decideModaDispatch(result.result);
    if (modaDispatch === 'sidebar') {
      // Preserve stdout visibility; skip the result JSON dump.
      if (result.stdout) {
        outputView.append(snippetId, result.stdout, null);
      }
      try {
        await this.openModaView();
        const leaf = this.app.workspace.getLeavesOfType(MODA_VIEW_TYPE)[0];
        if (leaf?.view instanceof ForgeModaView) {
          leaf.view.requestFeaturedRun();
        }
      } catch (e) {
        console.error('computeSnippetWithArgs: moda sidebar dispatch failed', e);
        // Fall back to the JSON dump so the user sees SOMETHING.
        outputView.append(snippetId, '', result.result);
      }
    } else {
      outputView.append(snippetId, result.stdout ?? '', result.result);
    }
    if (refreshPythonAfter) void this.noteScores?.ran(refreshPythonAfter.path, result.result);          // 2026-12-30-1329: a score stands in the note's own tab too

    // Drain 2530 — refresh the note's `# Python` section from the
    // freshly-transpiled code so the visible facet stays consistent
    // with what actually ran. Fires ONLY on the success path (we
    // returned early on 4xx / 5xx above). Best-effort — a
    // writeSourcePythonBack failure is logged but does not surface
    // to the user (the run already succeeded and its output rendered
    // in the panel; the Python-facet refresh is cosmetic
    // persistence). Only fires when the caller passed a file (i.e.
    // Cmd-P "Run only" flow); other callers (install refresh,
    // forgeSnippet path — which does its own writeSourcePythonBack
    // pre-compute) don't need it here. The gate is `shouldRefreshPythonAfterRun`
    // in the pure-core so unit tests exercise the same decision logic.
    if (shouldRefreshPythonAfterRun(res.status, refreshPythonAfter)) {
      try {
        await this.writeSourcePythonBack(refreshPythonAfter);
      } catch (e) {
        console.error(
          'computeSnippetWithArgs: refreshPythonAfter writeSourcePythonBack failed',
          e,
        );
      }
    }

    // Surface install metadata to the debug log; the message is rendered to the user.
    if (snippetId === 'install' && result.result && typeof result.result === 'object') {
      console.log('Forge Install:', {
        vault_name: result.result.vault_name,
        version: result.result.version,
      });

      // Refresh inventory so newly installed snippets become visible.
      try {
        const refreshed = await connectVault(ENGINE_URL, vaultPath);
        this.snippetInventory = refreshed?.snippets ?? {};
        invalidateLibraryVaultCache();
        console.log('Forge inventory after install:', this.snippetInventory);
      } catch (e) {
        console.error('computeSnippetWithArgs (post-install refresh): post-install refresh failed', e);
      }
    }
  }

  /** v0.2.72 — handle a slot-cache miss via the B7.3 unified-cache
   *  contract:
   *
   *  1. Batch missing slots into one `/resolve-slot` call.
   *  2. Make a SECOND `computeViaEngineWithPython` call with the
   *     resolutions inline. Engine returns transpiled Python + the
   *     compute result.
   *  3. Write the Python to the snippet's `# Python` heading and
   *     `english_hash` to frontmatter via vault.process (strips any
   *     stale `# Slots` heading from v0.2.70/v0.2.71 in the same
   *     write).
   *  4. Sync the new file content into Pyodide MEMFS so future
   *     compute calls see the populated cache.
   *  5. Return the compute result to the caller.
   *
   *  Returns the compute result envelope on success; null on
   *  failure (after surfacing a Notice).
   */
  // Drain 2026-08-30-0945 — extracted from handleSlotCacheMiss's own
  // step 1, verbatim, so writeSourcePythonBack's new self-heal path
  // (transpile-only, no compute) reuses the exact same /resolve-slot
  // batching + error handling instead of a second, independently-
  // drifting implementation. Per the standing rule against vendoring
  // drift: two slot-cache-miss recovery paths is exactly the shape
  // this codebase has been burned by before.
  private async resolveMissingSlotsViaAlpha(
    snippetId: string,
    // Narrower than SlotRequestPayload on purpose: this function never
    // reads domain_hints from `missing` (it always sets its own `[]`
    // below), and the engine's SlotCacheMissError.missing shape
    // (forge/core/slot_cache.py) never carries domain_hints either —
    // requiring the full SlotRequestPayload shape here would force
    // every caller into a lying `as` cast.
    missing: Array<{ slot_text: string; snippet_id: string; surrounding_context: string }>,
    errorPrefix?: string,
  ): Promise<{ slotResolutions: Record<string, string>; responseCount: number } | null> {
    const requests: SlotRequestPayload[] = missing.map((m) => ({
      slot_text: m.slot_text,
      snippet_id: m.snippet_id ?? snippetId,
      surrounding_context: m.surrounding_context ?? '',
      domain_hints: [],
    }));
    let resolved;
    try {
      resolved = await resolveSlotsAlpha(
        this.settings.transpileServiceUrl,
        this.settings.transpileServiceToken,
        requests,
      );
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      console.error('Forge slot resolution call failed:', e);
      this.notice(errorPrefix
        ? `${errorPrefix}: slot resolution failed — ${detail}`
        : `${NOTICE_PREFIX}slot resolution failed — ${detail}`);
      return null;
    }

    if (resolved.status === 0) {
      const msg = resolved.json?.detail ?? 'Slot resolution requires a transpile token.';
      this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg}`);
      return null;
    }
    if (resolved.status >= 400) {
      const detail = resolved.json?.detail;
      const errorMsg = (detail && typeof detail === 'object' && detail.error)
        ? detail.error
        : (typeof detail === 'string' ? detail : `HTTP ${resolved.status}`);
      console.error('Forge slot resolution non-2xx:', resolved.status, detail);
      this.notice(errorPrefix
        ? `${errorPrefix}: slot resolution failed — ${errorMsg}`
        : `${NOTICE_PREFIX}slot resolution failed — ${errorMsg}`);
      return null;
    }

    const responses = resolved.json?.responses ?? [];
    if (!Array.isArray(responses) || responses.length !== requests.length) {
      const msg = `slot resolution returned ${responses?.length ?? 0} responses for ${requests.length} requests; bailing`;
      console.error('Forge:', msg);
      this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg}`);
      return null;
    }

    const slotResolutions: Record<string, string> = {};
    for (const r of responses) {
      slotResolutions[r.cache_key] = r.python_expr;
    }
    return { slotResolutions, responseCount: responses.length };
  }

  private async handleSlotCacheMiss(
    snippetId: string,
    missing: SlotRequestPayload[],
    _vaultPath: string,
    args: unknown[],
    inputs: Record<string, unknown>,
    errorPrefix?: string,
    // CW-slot-cache-writer-not-found (2026-07-17): the callsite already
    // has the source TFile in scope (runSnippet → computeSnippetWithArgs).
    // Thread it through so nested-path notes whose snippetId is bare
    // (non-library subdir → snippetIdFromPath falls back to basename)
    // are located directly instead of relying on a vault-root path
    // lookup that misses.
    sourceFile?: TFile,
  ): Promise<any | null> {
    console.log(prefixed('slot cache miss'), { snippetId, missingCount: missing.length });

    // Delegate to the pure-core locator: providedFile wins, then
    // exact-path, then basename walk over the vault's markdown files.
    // CW-slot-cache-panel-treatment (2026-07-20-1710): capture the
    // attempt trace so we can render a persistent diagnostic in the
    // Forge Output panel when the lookup misses.
    const markdownFiles = this.app.vault.getMarkdownFiles();
    const attempts: LocateAttempt[] = [];
    const file = locateSnippetFile(
      snippetId,
      markdownFiles,
      sourceFile,
      attempts,
    );
    if (!file) {
      const msg = `slot cache write skipped — could not locate ${snippetId}.md in vault`;
      // Redundancy tier — DevTools console + toast per protocol L41
      // ("console.warn + Notice toast is redundancy, not the load-
      // bearing signal"). Load-bearing surface is the Forge Output
      // panel, populated below.
      console.error('Forge:', msg);
      this.notice(
        errorPrefix
          ? `${errorPrefix}: ${msg} (see Forge panel)`
          : `${NOTICE_PREFIX}${msg} (see Forge panel)`,
      );
      try {
        const outputView = await this.getOutputView();
        outputView.appendSlotCacheNotFound(snippetId, {
          snippetId,
          providedFilePath: sourceFile?.path ?? null,
          attempts,
          markdownFileCount: markdownFiles.length,
        });
      } catch {
        // Panel unavailable (view not registered / vault not open) —
        // the redundant Notice + console.error still fired above.
      }
      return null;
    }

    // 1. Batch /resolve-slot, via the shared helper (drain 0945).
    const resolveOutcome = await this.resolveMissingSlotsViaAlpha(
      snippetId, missing, errorPrefix);
    if (resolveOutcome === null) return null;
    const { slotResolutions, responseCount } = resolveOutcome;

    // 2. Second compute call with slot_resolutions inline. Returns
    //    the transpiled Python + result + stdout.
    const pyodideHost = getPyodideHost();
    if (!pyodideHost) {
      const msg = 'Pyodide host not ready for slot-resolution second pass';
      console.error('Forge:', msg);
      this.notice(errorPrefix ? `${errorPrefix}: ${msg}` : `${NOTICE_PREFIX}${msg}`);
      return null;
    }
    let host;
    let computeOut;
    try {
      host = await pyodideHost.getInstance();
      computeOut = await host.computeViaEngineWithPython(
        snippetId, args, inputs, slotResolutions);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      console.error(prefixed('second-pass compute failed'), e);
      this.notice(errorPrefix
        ? `${errorPrefix}: slot resolution second pass failed — ${detail}`
        : `${NOTICE_PREFIX}slot resolution second pass failed — ${detail}`);
      return null;
    }

    const python = computeOut.python;
    if (!python) {
      const msg = 'second-pass compute returned no Python source; cache not written';
      console.warn('Forge:', msg);
      // The compute SUCCEEDED — return the result envelope. The cache
      // write is best-effort; missing it means the next compute will
      // re-hit the LLM, not a correctness bug.
      return {
        type: 'action',
        result: computeOut.result,
        stdout: computeOut.stdout,
      };
    }

    // 3. Read the English facet to compute english_hash, then write
    //    # Python + english_hash to the snippet body.
    let body: string;
    try {
      body = await this.app.vault.read(file);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      console.error('handleSlotCacheMiss: failed to read snippet for cache write', e);
      // Still return the compute result; caller renders output.
      return {
        type: 'action',
        result: computeOut.result,
        stdout: computeOut.stdout,
      };
    }
    // Drain 2026-08-05-2100 mechanism (b) — same guarded stamping as
    // the other two writers (absent beats empty).
    const englishHash = await englishHashForStamp(_extractEnglishFromBody(body));

    try {
      await this.app.vault.process(file, (content) =>
        // Drain 2026-08-24-2350 — PERSIST the resolutions instead of
        // discarding them. This call used to pass
        // `stripStaleSlots: true`, deleting the `# Slots` heading as
        // v0.2.70/v0.2.71 migration cleanup, because the sidecar cache
        // was never wired up on the engine side. It is now
        // (`parse_slots_section` in resolve_action_code's V2 path), so
        // stripping would delete the very thing we just paid an LLM
        // call for and every run would keep re-resolving.
        //
        // The migration concern the strip served is preserved rather
        // than dropped: `writeSlotsSection` removes any existing
        // heading before writing, so a v0.2.70/71 remnant is replaced,
        // never duplicated or accumulated. A test pins "exactly one
        // `# Slots` heading, always".
        //
        // `stripStaleSlots: false` because the two writers would
        // otherwise fight — the inner one deleting what the outer one
        // is about to merge from.
        writeSlotsSection(
          writePythonAndEnglishHash(content, {
            pythonCode: python,
            englishHash,
            stripStaleSlots: false,
          }),
          slotResolutions,
        ));
    } catch (e) {
      console.error('handleSlotCacheMiss: # Python / english_hash / # Slots write failed', e);
      // Best-effort — the result is in hand.
    }

    // 4. Sync MEMFS so the next compute sees the populated cache.
    try {
      await syncFileToMemfsAfterWrite(
        file.path,
        { readPath: (path) => {
          const f = this.app.vault.getAbstractFileByPath(path);
          if (!(f instanceof TFile)) {
            return Promise.reject(new Error(`not a TFile: ${path}`));
          }
          return this.app.vault.read(f);
        } },
        { syncFileToMemfs: (relPath, content) =>
          host.syncUserVaultFile(relPath, content) },
      );
    } catch (e) {
      console.error('handleSlotCacheMiss: post-write MEMFS sync failed', e);
    }

    console.log(prefixed('slot cache write succeeded'), { snippetId, count: responseCount });

    // 5. Return the compute envelope to the caller.
    return {
      type: 'action',
      result: computeOut.result,
      stdout: computeOut.stdout,
    };
  }
}

/** v0.2.72 — extract the # English section content from a snippet
 *  body. Used by handleSlotCacheMiss to compute english_hash on the
 *  current English facet before writing # Python + hash. */
function _extractEnglishFromBody(body: string): string | null {
  const lines = body.split('\n');
  let collecting = false;
  const out: string[] = [];
  for (const line of lines) {
    if (/^#\s+english\s*$/i.test(line.trim())) {
      collecting = true;
      continue;
    }
    if (collecting) {
      if (/^#\s+\S/.test(line) || line.trim() === '---') break;
      out.push(line);
    }
  }
  return collecting ? out.join('\n').trim() : null;
}

/** v0.2.221 — Walk every file under `root` and return a map of
 *  root-relative path → sha256(content). Used by reExtractBundledVault
 *  to detect which files drifted between bundled-canonical and the
 *  user's extracted copy. Recursive — handles arbitrary subdir depth
 *  (forge-music/blues/song.md, forge-moda/_meta/_chips.md, etc.). */
async function sha256OfBuffer(data: ArrayBuffer): Promise<string> {
  const digestBuf = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digestBuf);
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

async function listAllFilesWithHash(
  adapter: { list: (p: string) => Promise<{ files: string[]; folders: string[] }>;
             readBinary: (p: string) => Promise<ArrayBuffer> },
  root: string,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  async function walk(dir: string): Promise<void> {
    const listing = await adapter.list(dir);
    for (const filePath of listing.files) {
      const rel = filePath.slice(root.length + 1);
      const data = await adapter.readBinary(filePath);
      out.set(rel, await sha256OfBuffer(data));
    }
    for (const dirPath of listing.folders) {
      await walk(dirPath);
    }
  }
  await walk(root);
  return out;
}

/** Drain 2026-08-25-0120 — snapshot an extracted vault into its ONE
 *  rolling backup dir, replacing any previous backup.
 *
 *  The auto-on-drift path (welcome.ts `backupExtractedDir`) RENAMES,
 *  because it is about to delete the tree anyway. The manual re-extract
 *  command cannot: it diffs the extracted tree file-by-file and trashes
 *  only what drifted, so the tree has to still be there. It copies
 *  instead. Both end at the same invariant — exactly one backup dir per
 *  vault, holding the pre-re-extract state.
 *
 *  Best-effort: a failed backup must not block the re-extract the user
 *  asked for, so failures log and carry on. */
async function snapshotToRollingBackup(
  adapter: DataAdapter,
  extractedRoot: string,
): Promise<void> {
  try {
    let folders: string[] = [];
    try {
      const root = await adapter.list('/');
      folders = root?.folders ?? [];
    } catch (e) {
      console.error('snapshotToRollingBackup: vault root list failed', e);
    }
    const plan = planRollingBackup(extractedRoot, folders);
    if (plan.removeExistingFirst) {
      await adapter.rmdir(plan.backupDir, true);
    }
    await copyDirRecursive(adapter, extractedRoot, plan.backupDir);
    console.log(`Forge: ${extractedRoot} → ${plan.backupDir} (rolling backup)`);
  } catch (e) {
    console.error('snapshotToRollingBackup failed; re-extract continues', e);
  }
}

/** v0.2.221 — copyBundledOverlay: like copyDirRecursive but tolerant of
 *  pre-existing destination dirs (the re-extract case: user-authored
 *  files still live in the target tree, so we can't blow it away and
 *  rebuild). Walks `src`, mirrors each file via writeBinary, mkdir's
 *  any missing parent dir along the way. mkdir failures are swallowed
 *  silently (Obsidian's adapter throws on existing dirs in some
 *  versions; that's exactly the case we want to tolerate). */
async function copyBundledOverlay(
  adapter: { mkdir: (p: string) => Promise<void>;
             exists: (p: string) => Promise<boolean>;
             list: (p: string) => Promise<{ files: string[]; folders: string[] }>;
             readBinary: (p: string) => Promise<ArrayBuffer>;
             writeBinary: (p: string, data: ArrayBuffer) => Promise<void> },
  src: string,
  dst: string,
): Promise<void> {
  try { await adapter.mkdir(dst); } catch { /* may already exist */ }
  const listing = await adapter.list(src);
  for (const filePath of listing.files) {
    const name = filePath.slice(src.length + 1);
    const dstPath = `${dst}/${name}`;
    const srcData = await adapter.readBinary(filePath);
    // v0.2.230 — skip no-op writes when dst exists with identical bytes.
    // 100s-of-files vaults (forge-tutorial's chapters) re-extract
    // measurably faster when we don't churn the disk on every file.
    // Compared by sha256 because byte-comparison + arraybuffer-equals
    // would have to allocate twice; sha256 is fast in WebCrypto and
    // already a primitive elsewhere in the plugin.
    if (await adapter.exists(dstPath)) {
      try {
        const dstData = await adapter.readBinary(dstPath);
        const [srcHash, dstHash] = await Promise.all([
          sha256OfBuffer(srcData),
          sha256OfBuffer(dstData),
        ]);
        if (srcHash === dstHash) continue;
      } catch (e) {
        // Hash failure → fall through to a regular write; safer than skipping.
        console.error(`copyBundledOverlay: hash compare failed for ${dstPath}`, e);
      }
    }
    await adapter.writeBinary(dstPath, srcData);
  }
  for (const dirPath of listing.folders) {
    const name = dirPath.slice(src.length + 1);
    // Drain 2026-08-25-1010 — same authority the extraction path uses.
    // The manual re-extract command overlays the bundle onto the user's
    // vault, so it is the second way bundle content reaches a vault and
    // needs the same guarantee.
    if (isReservedDirName(name)) continue;
    await copyBundledOverlay(adapter, dirPath, `${dst}/${name}`);
  }
}
