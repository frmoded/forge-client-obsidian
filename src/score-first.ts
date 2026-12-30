// score_first_experiment M1 (drain 2026-10-21-1100) — "New bar": the one-minute fast path from an empty score-first vault to a first bar you can hear and see.
//
// The Obsidian-coupled half (the decisions are in score-first-core.ts, the gate in vault-profile-core.ts). In a vault that is NOT score-first NOTHING is registered that a
// person can see: no "New bar" command and no ribbon button are registered. The vault's profile is a constant, so both are added once, when the workspace is ready; a forge.toml
// edited mid-session to ADD the profile takes effect on the next load.

import { nameTakenAnywhere } from './note-name-rules-core.ts';
import type { FailedPromptsPort } from './failed-prompt-setup-core.ts';
import { addQuietRibbonIcon } from './sr-label-core.ts';
import { composerAutoApplyOf, uiFlags } from './ui-flags-core.ts';
import { onHandEditRefusal } from './hand-edit-refusal-core.ts';
import { registerRestoreParticipants, type RestoreParticipant } from './restore-hold-core.ts';
import { deferredTabName } from './deferred-tab-title-core.ts';
import { cacheFoldInfo, cacheFoldKind, shouldFoldCache, type FoldInfo } from './cache-fold-core.ts';
import { ARRANGEMENT_VIEW_TYPE } from './arrangement-core.ts';
import { COMPOSITION_VIEW_TYPE } from './composition-core.ts';
import { MarkdownView, Menu, Modal, Notice, TFile, addIcon, removeIcon, type Plugin, type ViewState, type WorkspaceLeaf } from 'obsidian';
import { loggedNotice } from './logged-notice.ts';
import { isScoreFirstVault } from './vault-profile-core.ts';
import { BAR_FOLDER, createNewBar, isFileExistsError, newBarAvailable, scorePanelPlan } from './score-first-core.ts';
import { BAR_FROM_CLIPBOARD_COMMAND_ID, BAR_FROM_CLIPBOARD_COMMAND_NAME, newBarFromClipboard } from './bar-clipboard-core.ts';
import { LANE_FROM_CLIPBOARD_COMMAND_ID, LANE_FROM_CLIPBOARD_COMMAND_NAME, PROGRESSION_FOLDER, newLaneFromClipboard, type LanePorts } from './lane-clipboard-core.ts';
import { SCORE_FOLDER, SCORE_FROM_CLIPBOARD_COMMAND_ID, SCORE_FROM_CLIPBOARD_COMMAND_NAME, newScoreFromClipboard } from './score-clipboard-core.ts';
import { messageDelivery } from './score-first-messages-core.ts';
import { musicEdition } from './music-edition-selected.ts';
import { refreshLine, refreshNoteLinks, refreshNotice } from './refresh-notes-core.ts';
import { descriptionPortsFor, vaultListsOf } from './description-wiring.ts';
import { BAR_FOLDER_NAME, PHRASE_FOLDER, PHRASE_VIEW_TYPE, createNewMix, isBarPath, createNewMorph, createNewEmptyPhrase, createNewPhrase, createNewPhraseFromParams, isPhrasePath, type NewPhraseResult, newMixAvailable, newMorphAvailable, newPhraseAvailable, readPhraseKind, turnMixIntoMorph, turnMixIntoMorphAvailable, type PhraseParams } from './phrase-core.ts';
import { computeArrangementScoreViaEngine, computeCompositionScoreViaEngine, computePhraseScoreViaEngine, morphChangesViaEngine } from './phrase-engine.ts';
import { installNotePreflight, makeNotePreflight, makeNoteRender } from './note-preflight-core.ts';
import { installNoteRender } from './note-preflight-seam.ts';
import { PhraseView, openPhrase, openPhraseInLeaf, type PhraseStructureHooks } from './phrase-view.ts';
import { ArrangementView, openArrangementInLeaf, registerKitsAndArrangements } from './kits-arrangements.ts';
import { CompositionView, openCompositionInLeaf, registerCompositions } from './compositions.ts';
import { ConfirmModal } from './confirm-modal.ts';
import { createDescriptionController } from './description-apply.ts';
import { registerBarSelectionHost } from './bar-selection-bus.ts';
import { registerBarListHost } from './bar-list-bus.ts';
import { offerRenameWatched } from './rename-offer.ts';
import { openNewNoteNameDialog } from './new-note-name-modal.ts';
import { onTitleClosed, type WrittenNote } from './new-note-cancel-core.ts';
import { familyOfPath } from './description-apply-core.ts';
import { SCORE_VIEW_TYPES, isScoreNotePath, scoreViewTypeOf } from './note-score-core.ts';
import { MIGRATE_COMMAND_NAME, RESTORE_COMMAND_NAME } from './list-migration-core.ts';
import { openMigration, restoreFromMigration } from './list-migration-modal.ts';
import { listModel } from './list-model-selected.ts';          // 2026-11-23-1030: "New melody bar" is registered only where the list model is (the music edition)
import { hasNoCacheFence } from './cache-fence-core.ts';
import { repairForOpen } from './note-open-repair-core.ts';
import { isCompositionPath } from './composition-core.ts';
import { isKitPath } from './kit-core.ts';
import { isArrangementPath } from './arrangement-core.ts';
import { choosePhraseTarget, createPhraseHeaderSync } from './phrase-header-core.ts';
import { FORGE_ICON, FORGE_TITLE, setForgeRunner, wantsForge } from './forge-button-core.ts';
import { headerResync } from './header-resync.ts';
import { createPhraseRouter } from './phrase-default-view-core.ts';
import { createPaneLinker, openPairAvailable, type PairSource } from './linked-panes-core.ts';
import { collectLeaves } from './workspace-leaves-core.ts';
import { RHYTHM_EDIT_VIEW_TYPE } from './rhythm-edit-core.ts';
import { RHYTHM_SCORE_VIEW_TYPE } from './rhythm-mode-core.ts';
import { PLAN_COMMAND_ID, PLAN_COMMAND_NAME, createSentencePlanner, planAvailable, type PlanPayload } from './sentence-plan-core.ts';
import { SentencePlanModal } from './sentence-plan-modal.ts';
import { ICON_BAR, ICON_PHRASE, MUSIC_RIBBON, NOT_MUSIC_VAULT_REASON, registerMusicIcons, registerMusicRibbon, ribbonNotRegisteredLine, ribbonProbe, ribbonStatus } from './music-ribbon-core.ts';
import { registerMusicRibbonStatus } from './music-ribbon-status.ts';
import { NEW_MENU_VIEW_TYPES, createNewMenuSync, newMenuItems, runNewMenuItem, type NewMenuView } from './new-menu-core.ts';
import { pickNoteLink } from './note-picker-modal.ts';

export const NEW_BAR_COMMAND_ID = 'new-bar';
export const NEW_BAR_COMMAND_NAME = 'New bar';
// score_first M5 (drain 2026-10-22-1850): phrases. Registered after the SAME gate as "New bar", never in another vault.
export const NEW_PHRASE_ANYWHERE_COMMAND_ID = 'new-phrase';
export const NEW_PHRASE_ANYWHERE_COMMAND_NAME = 'New phrase';
export const NEW_PHRASE_COMMAND_ID = 'new-phrase-from-bar';
export const NEW_PHRASE_COMMAND_NAME = 'New phrase from this bar';
export const OPEN_PHRASE_COMMAND_ID = 'open-phrase-as-score';
export const OPEN_PHRASE_COMMAND_NAME = 'Open phrase as Score';
// score_first M7 Phase A (drain 2026-10-22-2330): a mix of two bars is a phrase too. Same gate, same place.
export const NEW_MIX_COMMAND_ID = 'new-mix-from-bar';
export const NEW_MIX_COMMAND_NAME = 'New mix from this bar';
// score_first M7c Phase A (drain 2026-10-24-1200): a morph from this bar to another is a phrase too. Same gate, same place.
export const NEW_MORPH_COMMAND_ID = 'new-morph-from-bar';
export const NEW_MORPH_COMMAND_NAME = 'New morph from this bar';
// score_first (drain 2026-10-25-1000): a mix has only about two visible states; its morph has the path. One gesture from the first to the second: offered ONLY while the active tab shows a mix phrase.
export const TURN_MIX_COMMAND_ID = 'turn-mix-into-morph';
export const TURN_MIX_COMMAND_NAME = 'Turn this mix into a morph';
// score_first M12 (drain 2026-10-26-1250): the two-pane spike. Same gate, same place; offered on a phrase tab, a phrase's JSON text tab or a bar's Beat Box tab.
export const OPEN_PAIR_COMMAND_ID = 'open-score-with-notes';
export const OPEN_PAIR_COMMAND_NAME = 'Open Score with notes';
// score_first M7b (a) (drain 2026-10-26-1260): phrase and bar notes read as notes (Description, Recipe, wikilinks). This command brings every phrase and bar note of the vault up to date; the plugin's own writes keep them in step.
export const REFRESH_LINKS_COMMAND_ID = 'refresh-note-links';
export const REFRESH_LINKS_COMMAND_NAME = 'Refresh note links';

export interface ScoreFirstHooks {
  /** 2026-11-20-1004: the failed-prompt review queue's port (music edition; absent in lean): the composer's controller records the sentences that end unprocessed through it, and its "+" menu offers `Review unprocessed (N)`. */
  failedPrompts?: FailedPromptsPort;
  /** 2026-11-30-1071: the setting `Let my own agent suggest lines`. */
  ownAgent?(): boolean;
  /** Open a rhythm note in the Beat Box (the plugin's own opener: a tab already showing the note is reused, else a new tab). */
  openRhythmNote(file: TFile): Promise<void>;
  /** 2026-10-26-1250 (M12): keep this leaf showing this (bar) note as text, so the Beat Box default view does not swap the notes pane into an editor. Absent = nothing is marked. */
  markRhythmText?(leaf: WorkspaceLeaf, path: string): void;
  /** 2026-10-26-1800: hold / release a leaf as reading text for the Beat Box default view (the pair's notes pane). */
  holdRhythmText?(leaf: WorkspaceLeaf, on: boolean): void;
  /** 2026-10-27-1015 ("New phrase from a sentence"): POST the sentence to the hosted service's /plan with the person's token, and the BYOK key to send (or undefined). Absent = the dialog says the service cannot be reached. */
  askPlan?(payload: PlanPayload): Promise<{ status: number; json: unknown }>;
  ownKey?(): string | undefined;
  /** 2026-10-27-0720 (the notebook's typed request): the service's /health version, or null. Asked only to tell an old service from a sentence it cannot plan. */
  serviceVersion?(): Promise<string | null>;
  /** 2026-10-31-1120 (M15c): is the sentence service set up (a URL and a token)? "Ask the sentence service" is offered only then. Absent = offered (the answer to a missing token is the dialog's own sentence). */
  planConfigured?(): boolean;
  /** 2026-11-13-1214: where the dialog's history, height and dock are kept (the plugin's data.json). Absent = the session's own memory. */
  dialogStore?: import('./dialog-core.ts').DialogStore;
  /** 2026-11-21-1011: the creation time of the note at this path (undefined = unknown): the dialog's history is kept per note, so a note re-created at the path starts empty. */
  noteCtime?(path: string): number | undefined;
  /** 2026-11-28-1055: the setting `Ask the service in script mode`. */
  askInScriptMode?(): boolean;
}

export function registerScoreFirst(plugin: Plugin, hooks: ScoreFirstHooks): void {
  const app = plugin.app;
  let scoreFirst = false;
  // M4 (drain 2026-10-21-2010): the same answer tells the message router whether this vault keeps the Forge output panel closed. Asked at registration too (not only when the workspace is
  // ready), so the first messages of a session already follow the vault's profile.
  const refresh = async () => {
    scoreFirst = await isScoreFirstVault(app.vault);
    messageDelivery.setScoreFirst(scoreFirst);
    console.info(`[forge-profile] refresh: score_first=${scoreFirst}`);                // a permanent evidence line: a report that a score-first behaviour is missing arrives with the answer the plugin had
  };
  void refresh();

  // 2026-10-31-1135 (CCQA smoke 10, B5/B5x): every note-creating command asks the ENGINE before it writes (note-preflight-core.ts): the check draws the prospective note with the producers and the engine calls that draw every Score, so a
  // refusal (sections of another meter, an extend of a 12-step bar) is one sentence and no note exists. Installed once; the flows that have a port of their own use that.
  installNotePreflight(makeNotePreflight({
    readNote: async (p) => { const f = app.vault.getAbstractFileByPath(p); if (!(f instanceof TFile)) throw new Error('File not found'); return app.vault.read(f); },
    compute: (data, params, t) => computePhraseScoreViaEngine(data, params, t),
    computeArrangement: (data, t) => computeArrangementScoreViaEngine(data, t),
    computeComposition: (data, t) => computeCompositionScoreViaEngine(data, t),
  }));
  plugin.register(() => installNotePreflight(null));
  // 2026-12-04-1108: the guarded simplify's engine check draws the phrase before and after with the same engine (the lean edition never asks: its list model refuses Simplify first).
  installNoteRender(makeNoteRender({
    readNote: async (p) => { const f = app.vault.getAbstractFileByPath(p); if (!(f instanceof TFile)) throw new Error('File not found'); return app.vault.read(f); },
    compute: (data, params, t) => computePhraseScoreViaEngine(data, params, t),
    computeArrangement: (data, t) => computeArrangementScoreViaEngine(data, t),
    computeComposition: (data, t) => computeCompositionScoreViaEngine(data, t),
  }));
  plugin.register(() => installNoteRender(null));

  const nameTaken = nameTakenAnywhere(app);          // 2026-12-30-1325: a new note's name is free in the whole vault (Forge refuses two notes with one basename), not only in its own folder
  const createBar = (template?: (name: string) => string): Promise<unknown> => createNewBar<TFile>({
    ...(template ? { template } : {}),
    folderExists: () => app.vault.getAbstractFileByPath(BAR_FOLDER) !== null,
    createFolder: async () => { await app.vault.createFolder(BAR_FOLDER); },
    listBarBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${BAR_FOLDER}/`)).map((f) => f.basename),
    exists: nameTaken,
    create: async (p, content) => { const f = await app.vault.create(p, content); listModel.melody.mark(p, content); return f; },          // 2026-11-25-1042: a new melody bar is remembered while the cache has no front matter for it
    open: (file) => hooks.openRhythmNote(file),
    notify: (message) => { loggedNotice(message); },
  });

  const activePath = (): string | null => app.workspace.getActiveFile()?.path ?? null;
  // 2026-11-16-0901: the flow takes the bar it is to start from as a function, so "New phrase" (any note) can hand it a bar it picked; "New phrase from this bar" still hands it the note you are on.
  const phraseFrom = (barPath: () => string | null): Promise<unknown> => createNewPhrase<TFile>({
    activePath: barPath,
    folderExists: () => app.vault.getAbstractFileByPath(PHRASE_FOLDER) !== null,
    createFolder: async () => { await app.vault.createFolder(PHRASE_FOLDER); },
    listPhraseBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${PHRASE_FOLDER}/`)).map((f) => f.basename),
    exists: nameTaken,
    create: (p, content) => app.vault.create(p, content),
    open: (file) => openPhrase(app, file),
    notify: (message) => { loggedNotice(message); },
    isAlreadyExists: isFileExistsError,
  });
  const createPhrase = (): Promise<unknown> => phraseFrom(activePath);
  // "New phrase" (2026-11-19-0960): an EMPTY phrase (no source bar, no kind, no sentence), opened with the composer ready: the palette entry and the ribbon button are this command. Nothing is needed from the vault, so it never refuses and never makes a bar first.
  // 2026-11-19-0991: the NAME is asked first (`askPhraseName` below opens the dialog: nothing is made until a valid name is confirmed; Esc and Cancel make nothing); `beforeOpen` closes the dialog right before the note opens.
  const createEmptyPhraseNote = (name?: string, beforeOpen: () => void = () => {}): Promise<NewPhraseResult> => createNewEmptyPhrase<TFile>({
    activePath,
    folderExists: () => app.vault.getAbstractFileByPath(PHRASE_FOLDER) !== null,
    createFolder: async () => { await app.vault.createFolder(PHRASE_FOLDER); },
    listPhraseBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${PHRASE_FOLDER}/`)).map((f) => f.basename),
    exists: nameTaken,
    create: (p, content) => app.vault.create(p, content),
    open: (file) => { beforeOpen(); return openPhrase(app, file); },
    notify: (message) => { loggedNotice(message); },
    isAlreadyExists: isFileExistsError,
  }, name === undefined ? {} : { name });

  const createMix = (): Promise<unknown> => createNewMix<TFile>({
    activePath,
    folderExists: () => app.vault.getAbstractFileByPath(PHRASE_FOLDER) !== null,
    createFolder: async () => { await app.vault.createFolder(PHRASE_FOLDER); },
    listPhraseBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${PHRASE_FOLDER}/`)).map((f) => f.basename),
    listBarBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${BAR_FOLDER_NAME}/`)).map((f) => f.basename),
    exists: nameTaken,
    create: (p, content) => app.vault.create(p, content),
    open: (file) => openPhrase(app, file),
    notify: (message) => { loggedNotice(message); },
    isAlreadyExists: isFileExistsError,
  });

  const createMorph = (): Promise<unknown> => createNewMorph<TFile>({
    activePath,
    folderExists: () => app.vault.getAbstractFileByPath(PHRASE_FOLDER) !== null,
    createFolder: async () => { await app.vault.createFolder(PHRASE_FOLDER); },
    listPhraseBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${PHRASE_FOLDER}/`)).map((f) => f.basename),
    listBarBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${BAR_FOLDER_NAME}/`)).map((f) => f.basename),
    exists: nameTaken,
    create: (p, content) => app.vault.create(p, content),
    open: (file) => openPhrase(app, file),
    notify: (message) => { loggedNotice(message); },
    isAlreadyExists: isFileExistsError,
  });

  // 2026-10-30-1010 (0900 item (d)): when the pair of the tab the person STARTED the sentence dialog from is open, the pair's notes pane shows the new phrase's note after Create. The pair itself (linker, the active tab) is built later, inside the gate;
  // this is the seam: `origin` is read when the dialog opens (before any await: L59), `follow` asks the pair to show the note. No pair = false and nothing at all happens (P3: the pair exists only once the person asked for it).
  // 2026-10-31-1110 (CCQA smoke 9, item 1): `origin` is the SCORE leaf of the pair the person started from, whichever pane of the pair was active (the notes pane may be: Obsidian's getLeaf(true) would open the new tab in ITS group), and
  // `openIn` opens the new phrase as the Score in that very leaf, then asks the pair to show its note. false = the pair is gone since the dialog opened: the caller opens the phrase the ordinary way.
  const pairBridge: { origin(): WorkspaceLeaf | null; openIn(origin: WorkspaceLeaf, file: TFile): Promise<boolean> } = { origin: () => null, openIn: async () => false };
  // 2026-10-31-1135 (smoke 10, B1/B4): the same seam for "New composition" (set below, where the linker is).
  const compositionBridge: { origin(): WorkspaceLeaf | null; openIn(origin: WorkspaceLeaf, file: TFile): Promise<boolean> } = { origin: () => null, openIn: async () => false };
  // 2026-10-27-1015: "New phrase from a sentence". A fresh planner (no memory of an earlier sentence) per dialog; Create goes through the same loop every new phrase does.
  const openSentencePlan = (): void => {
    const origin = pairBridge.origin();
    const barNames = (): string[] => app.vault.getFiles().filter((f) => f.path.startsWith(`${BAR_FOLDER_NAME}/`)).map((f) => f.basename);
    const planner = createSentencePlanner<TFile>({
      activePath,
      folderExists: () => app.vault.getAbstractFileByPath(PHRASE_FOLDER) !== null,
      createFolder: async () => { await app.vault.createFolder(PHRASE_FOLDER); },
      listPhraseBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${PHRASE_FOLDER}/`)).map((f) => f.basename),
      listBarBasenames: barNames,
      exists: nameTaken,
      create: (p, content) => app.vault.create(p, content),
      open: async (file) => {
        let followed = false;
        if (origin !== null) {
          try { followed = await pairBridge.openIn(origin, file); } catch (e) { console.error('openSentencePlan: the pair could not follow the new phrase', e); }       // the phrase is made: a pair that cannot follow is not a failure of Create
        }
        if (!followed) await openPhrase(app, file);
      },
      notify: (message) => { loggedNotice(message); },
      isAlreadyExists: isFileExistsError,
      ask: (payload) => (hooks.askPlan ? hooks.askPlan(payload) : Promise.resolve({ status: 0, json: { detail: 'planning is not available in this build' } })),
      ownKey: () => hooks.ownKey?.(),
      trace: (line) => { console.info(line); },
    });
    new SentencePlanModal(app, planner, barNames().filter((n) => n !== 'README').sort()).open();
  };

  // 2026-10-25-1000 "Turn this mix into a morph": the note it acts on is named by the caller BEFORE any await (the active view's own file, or the strip button's own tab: never re-read from a getter later). It never
  // rejects: every failure is one Notice naming why (turnMixIntoMorph), and anything unexpected is a console.error plus a Notice, never a silent promise.
  const turnMix = (file: TFile): Promise<void> => {
    const path = file.path;
    return turnMixIntoMorph<TFile>({
      activePath: () => path,
      folderExists: () => app.vault.getAbstractFileByPath(PHRASE_FOLDER) !== null,
      createFolder: async () => { await app.vault.createFolder(PHRASE_FOLDER); },
      listPhraseBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${PHRASE_FOLDER}/`)).map((f) => f.basename),
      exists: nameTaken,
      create: (p, content) => app.vault.create(p, content),
      open: (created) => openPhrase(app, created),
      notify: (message) => { loggedNotice(message); },
      isAlreadyExists: isFileExistsError,
      readNote: async (p) => {
        const f = app.vault.getAbstractFileByPath(p);
        if (!(f instanceof TFile)) throw new Error('File not found');
        return app.vault.read(f);
      },
      changes: (a, b, order, seed) => morphChangesViaEngine(a, b, order, seed),
      trace: (line) => { console.info(line); },
    }).then(() => undefined, (e) => { console.error('turnMix: unexpected failure', e); loggedNotice(`Could not turn this mix into a morph: ${(e as Error)?.message ?? e}`); });
  };
  // The phrase the person is on, from the ACTIVE VIEW (not from a leaf lookup): a phrase tab (its Score) or a phrase's own text tab, with the kind it says it is. null = not on a phrase.
  const activePhrase = (): { kind: PhraseParams['kind'] | null; file: TFile } | null => {
    const tab = app.workspace.getActiveViewOfType(PhraseView);
    if (tab?.file) return { kind: tab.phraseKind(), file: tab.file };
    const text = app.workspace.getActiveViewOfType(MarkdownView);
    if (text?.file && isPhrasePath(text.file.path)) return { kind: readPhraseKind(text.editor?.getValue() ?? text.data ?? ''), file: text.file };
    return null;
  };

  // The profile is a constant of the vault, so the command and the ribbon button are added ONCE, when the workspace is ready (the adapter is up) — and only if this vault is
  // score-first. In any other vault they are not registered at all: not in the palette, not in Settings -> Hotkeys, not in the ribbon. The command still asks the live answer
  // when run, so a forge.toml that stops declaring the profile mid-session turns it off at once.
  plugin.registerEvent(app.vault.on('modify', (f) => { if (f.path === 'forge.toml') void refresh(); }));
  // 2026-11-16-1102: what Settings -> Forge -> Music tabs says about the four ribbon buttons ("shown" / "hidden because ..."), read live from Obsidian's left ribbon; and the one trace line at registration
  let profileKnown = false, ribbonMade = 0;
  plugin.register(registerMusicRibbonStatus(() => {
    const probe = ribbonProbe((app.workspace as unknown as { leftRibbon?: never }).leftRibbon, plugin.manifest.id, MUSIC_RIBBON.map((m) => m.title));
    return ribbonStatus({ musicVault: profileKnown ? scoreFirst : null, registered: ribbonMade > 0, probes: probe.probes, fits: probe.fits }).text;
  }));
  app.workspace.onLayoutReady(() => {
    void refresh().then(() => {
      profileKnown = true;
      if (!newBarAvailable(scoreFirst)) console.info(ribbonNotRegisteredLine(NOT_MUSIC_VAULT_REASON));          // 2026-11-16-1102: the reason, said once; the gate line below is the one it always was
      if (!newBarAvailable(scoreFirst)) return;
      plugin.addCommand({
        id: NEW_BAR_COMMAND_ID,
        name: NEW_BAR_COMMAND_NAME,
        icon: ICON_BAR,
        checkCallback: (checking: boolean) => {
          if (!newBarAvailable(scoreFirst)) return false;
          if (!checking) void createBar();
          return true;
        },
      });
      if (listModel.present) plugin.addCommand({ id: 'new-melody-bar', name: 'New melody bar', checkCallback: (checking: boolean) => { if (!newBarAvailable(scoreFirst)) return false; if (!checking) void createBar(listModel.melody.template); return true; } });          // 2026-11-23-1030 (pitch in bars, Stage 1a): a melody bar is made here (one past the highest bar_NNN), never from a rhythm bar
      // 2026-12-24-1258: the clipboard's bar becomes the next bar. It takes a drum bar only (the way back, "Copy bar for the board", was retired by 1267).
      plugin.addCommand({
        id: BAR_FROM_CLIPBOARD_COMMAND_ID,
        name: BAR_FROM_CLIPBOARD_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!newBarAvailable(scoreFirst)) return false;
          if (!checking) void newBarFromClipboard({ read: () => navigator.clipboard.readText(), create: createBar, notify: (message) => { loggedNotice(message); } });
          return true;
        },
      });
      const clipboardPorts = (folder: string): LanePorts<TFile> => ({
        read: () => navigator.clipboard.readText(),
        ensureFolder: async () => { if (app.vault.getAbstractFileByPath(folder) === null) await app.vault.createFolder(folder); },
        names: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${folder}/`)).map((f) => f.basename),
        taken: nameTaken,
        create: (p, content) => app.vault.create(p, content),
        open: (file) => app.workspace.getLeaf(true).openFile(file),
        isAlreadyExists: isFileExistsError,
        notify: (message) => { loggedNotice(message); },
      });
      // 2026-12-24-1280: the clipboard's chord lane (the Time board's "Copy as lane") becomes the next progressions/lane_NNN.md, a plain note in a tab of its own.
      plugin.addCommand({
        id: LANE_FROM_CLIPBOARD_COMMAND_ID,
        name: LANE_FROM_CLIPBOARD_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!newBarAvailable(scoreFirst)) return false;
          if (!checking) void newLaneFromClipboard<TFile>(clipboardPorts(PROGRESSION_FOLDER));
          return true;
        },
      });
      // 2026-12-29-1320a: the clipboard's score (the score editor's "Copy as score") becomes the next scores/score_NNN.md.
      plugin.addCommand({
        id: SCORE_FROM_CLIPBOARD_COMMAND_ID,
        name: SCORE_FROM_CLIPBOARD_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!newBarAvailable(scoreFirst)) return false;
          if (!checking) void newScoreFromClipboard<TFile>(clipboardPorts(SCORE_FOLDER));
          return true;
        },
      });
      // 2026-11-16-0901: the four music buttons ("New phrase", "New arrangement", "New composition", "New bar") with icons of our own, registered ONCE here (only in a vault whose music tabs are on) and taken away when the plugin unloads.
      plugin.register(registerMusicIcons({ addIcon, removeIcon }));
      plugin.addCommand({
        id: NEW_PHRASE_ANYWHERE_COMMAND_ID,
        name: NEW_PHRASE_ANYWHERE_COMMAND_NAME,
        icon: ICON_PHRASE,
        checkCallback: (checking: boolean) => {
          if (!newBarAvailable(scoreFirst)) return false;
          if (!checking) openNewNoteNameDialog(app, 'phrase', (name, beforeOpen) => createEmptyPhraseNote(name, beforeOpen));
          return true;
        },
      });
      const ribbonRunDeps = {
        pluginId: plugin.manifest.id,
        runCommand: (fullId: string) => (app as unknown as { commands: { executeCommandById(id: string): boolean } }).commands.executeCommandById(fullId),
        notify: (message: string) => { loggedNotice(message); },
      };
      ribbonMade = registerMusicRibbon({
        ...ribbonRunDeps,
        addRibbonIcon: (icon, title, onClick) => addQuietRibbonIcon(plugin, icon, title, onClick),
        trace: (line) => { console.info(line); },
      });
      // 2026-11-16-1102: the same four actions in a "+ New" menu in the header of every music tab (it does not depend on the ribbon, which has no scrolling: an icon below its box is cut off)
      const newMenu = createNewMenuSync<NewMenuView>({
        isMusicVault: () => newBarAvailable(scoreFirst),
        show: (_view, evt) => { const menu = new Menu(); for (const item of newMenuItems()) menu.addItem((i) => i.setTitle(item.title).setIcon(item.icon).onClick(() => { runNewMenuItem(item, ribbonRunDeps); })); menu.showAtMouseEvent(evt); },
      });
      const syncNewMenu = (): void => { newMenu.sync(NEW_MENU_VIEW_TYPES.flatMap((t) => app.workspace.getLeavesOfType(t).map((l) => l.view as unknown as NewMenuView))); };
      syncNewMenu();
      plugin.registerEvent(app.workspace.on('layout-change', syncNewMenu));
      plugin.registerEvent(app.workspace.on('active-leaf-change', syncNewMenu));
      // M5: the phrase tab (a control strip over a live Score) and its two commands. The view type is registered here, after the gate, so no other vault knows it exists. Both commands still ask
      // the live answer when offered, like "New bar".
      const plan = scorePanelPlan({ scoreFirst: true, edition: musicEdition.id });
      // M6: a lineage link names a note by its path without .md. A phrase opens as a phrase tab, a bar in the Beat Box; a note that is not there is a Notice naming it (the person just clicked it).
      const openNote = (noteId: string) => {
        const file = app.vault.getAbstractFileByPath(`${noteId}.md`);
        if (!(file instanceof TFile)) { loggedNotice(`Could not open ${noteId}: that note is not in this vault.`); return; }
        if (noteId.startsWith(`${PHRASE_FOLDER}/`)) { void openPhrase(app, file); return; }
        // 2026-10-25-0800: a bar that is already open in a tab (its Beat Box, its Score or its text) is focused THERE, as a phrase is; only otherwise is it opened (the fork's "Open note" used to open a second tab of a bar already open)
        let open: WorkspaceLeaf | null = null;
        app.workspace.iterateAllLeaves((l) => {
          if (open) return;
          const s = l.getViewState();
          if ((s.type === 'markdown' || s.type === RHYTHM_EDIT_VIEW_TYPE || s.type === RHYTHM_SCORE_VIEW_TYPE) && (s.state as { file?: unknown } | undefined)?.file === file.path) open = l;
        });
        if (open) { app.workspace.setActiveLeaf(open, { focus: true }); console.info(`[forge-phrase] reused ${file.path} (focused existing tab)`); return; }
        void hooks.openRhythmNote(file);
      };
      // 2026-10-23-0630: a phrase note opens as its Score by default. Created only here, after the gate, so a vault that is not score-first has no router at all. The person's Open as JSON is a mark on
      // the leaf (set before the tab switches), cleared again by Open as Score; the tabs that exist now (restored with the layout) keep their text until their leaf navigates.
      const router = createPhraseRouter<WorkspaceLeaf>({
        scoreFirst: () => scoreFirst,
        describe: (leaf) => {
          if (!leaf.view) return null;
          const root = leaf.getRoot();
          const location = root === app.workspace.rootSplit ? 'main' : root === app.workspace.leftSplit || root === app.workspace.rightSplit ? 'sidebar' : 'other';
          const isPlainMarkdownView = leaf.view instanceof MarkdownView;
          return { location, isPlainMarkdownView, filePath: isPlainMarkdownView ? (leaf.view as MarkdownView).file?.path ?? null : null, reading: (leaf.getViewState().state as { mode?: unknown } | undefined)?.mode === 'preview' };
        },
        // popstate (an internal flag of setViewState, as in the Beat Box swap) keeps the swap out of the leaf's history, so Back does not land on text that is swapped again
        swapTo: async (leaf, path) => {
          const active = app.workspace.getActiveViewOfType(MarkdownView)?.leaf === leaf;
          await leaf.setViewState({ type: scoreViewTypeOf(path) ?? PHRASE_VIEW_TYPE, active, state: { file: path }, popstate: true } as ViewState);        // 2026-11-19-0990: the Score of the note's own family (phrase, arrangement, composition)
        },
        isSwapped: (leaf) => SCORE_VIEW_TYPES.includes(leaf.view.getViewType()),
        sleep: (ms) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); }),
        trace: (line) => { console.info(line); },
        // one tab per phrase (2026-10-24-0900). Obsidian's explorer / link / quick switcher open a file with getLeaf(false).openFile(): they navigate the current tab and never look for a tab that already shows the note.
        // A leaf "shows" the phrase when its saved view state says so (a Score, or the note as markdown text; a background tab that has not loaded yet answers the same way).
        findOpen: (self, path) => {
          let found: WorkspaceLeaf | null = null;
          app.workspace.iterateAllLeaves((l) => {
            if (found || l === self) return;
            const s = l.getViewState();
            if ((SCORE_VIEW_TYPES.includes(s.type) || s.type === 'markdown') && (s.state as { file?: unknown } | undefined)?.file === path) found = l;
          });
          return found;
        },
        focus: (leaf) => { app.workspace.setActiveLeaf(leaf, { focus: true }); },
        // 2026-10-25-0800: the leaf that just opened the phrase is PUT BACK to the view it had, and never closed unless the gesture itself made it. Not Obsidian's own history: setViewState records the replaced view in
        // `leaf.history` only at its END, while `file-open` (our trigger) fires inside it, so the back stack is still empty here (measured in Obsidian 1.14.5's app.js) and the old "nothing to go back to -> detach" closed the
        // person's tab in the middle of its own load (Obsidian then logs a RangeError from saveHistory). So the view the leaf had is recorded by us, on every workspace event (trackLeaves), and restored with setViewState
        // once the leaf is idle (a busy leaf silently drops setViewState and history.go only raises a "tab busy" notice), verified, and retried.
        dismiss: async (leaf) => {
          const before = beforeState.get(leaf);
          await idle(leaf);
          if (before === undefined || before === null) {                   // a leaf never seen before this open: the gesture made it (a new tab)
            const siblings = (leaf.parent as unknown as { children?: unknown[] } | null)?.children;
            if (siblings && siblings.length > 1) { leaf.detach(); return { kind: 'closed' as const }; }
            return null;
          }
          const file = (before.state as { file?: unknown } | undefined)?.file;
          if (before.type === 'markdown' && typeof file === 'string' && isScoreNotePath(file)) router.setMark(leaf, file, 'markdown');   // a phrase that was showing as text stays text (the choice was dropped when the leaf moved on)
          for (let attempt = 0; attempt < 4; attempt++) {
            await leaf.setViewState({ type: before.type, state: before.state, active: false, popstate: true } as ViewState);
            if (stateKey(leaf.getViewState()) === stateKey(before)) return { kind: 'restored' as const, other: typeof file === 'string' ? file : null };
            await new Promise<void>((resolve) => { window.setTimeout(resolve, 60 * (attempt + 1)); });
            await idle(leaf);
          }
          return null;
        },
      });
      // The view every leaf showed before its CURRENT one, kept by us (see dismiss). A leaf first seen at the state it opens the phrase in has no "before": it was made by this very gesture.
      const lastState = new WeakMap<WorkspaceLeaf, ViewState>();
      const beforeState = new WeakMap<WorkspaceLeaf, ViewState | null>();
      const stateKey = (s: ViewState): string => `${s.type}|${String((s.state as { file?: unknown } | undefined)?.file ?? '')}`;
      const trackLeaves = () => app.workspace.iterateAllLeaves((leaf) => {
        const s = leaf.getViewState();
        const last = lastState.get(leaf);
        if (last !== undefined && stateKey(last) === stateKey(s)) return;
        beforeState.set(leaf, last ?? null);
        lastState.set(leaf, { type: s.type, state: s.state } as ViewState);
      });
      /** Wait (up to ~1 s) until the leaf is not in the middle of changing its view: Obsidian ignores setViewState and history.go on a leaf that is `working`. */
      const idle = async (leaf: WorkspaceLeaf): Promise<void> => {
        for (let i = 0; i < 50 && (leaf as unknown as { working?: boolean }).working === true; i++) await new Promise<void>((resolve) => { window.setTimeout(resolve, 20); });
      };
      trackLeaves();
      const baseline: Array<[WorkspaceLeaf, string]> = [];
      app.workspace.iterateAllLeaves((leaf) => {
        const s = leaf.getViewState();
        const f = (s.state as { file?: unknown } | undefined)?.file;
        if (s.type === 'markdown' && typeof f === 'string') baseline.push([leaf, f]);
      });
      router.restore(baseline);
      const routeAll = () => {
        trackLeaves();                                                      // first: what every tab showed before this event is what a duplicate open puts back
        for (const leaf of app.workspace.getLeavesOfType('markdown')) router.evaluate(leaf).catch((e) => console.warn('[forge-phrase] default-view pass failed:', e));
      };
      plugin.registerEvent(app.workspace.on('file-open', routeAll));
      plugin.registerEvent(app.workspace.on('active-leaf-change', routeAll));
      plugin.registerEvent(app.workspace.on('layout-change', routeAll));
      // 2026-10-26-1250 (M12, the two-pane spike): the notes pane beside a Score is a markdown leaf in READING view that follows the bar pinned in the Score. We keep our OWN pairing record (linked-panes-core.ts) rather
      // than Obsidian's linked-tab group: `setGroupMember`/`setGroup` exist in the typings, but a group syncs scroll between notes, and nothing says it behaves for a custom view. The notes leaf is marked "text" for BOTH
      // default-view routers (phrase and Beat Box) before every navigation, or they would swap the note into a Score / an editor.
      const liveLeaves = (): Set<WorkspaceLeaf> => collectLeaves<WorkspaceLeaf>((each) => app.workspace.iterateAllLeaves(each));   // never `(l) => set.add(l)`: a truthy return stops Obsidian's walk (workspace-leaves-core.ts)
      const showReadOnly = async (leaf: WorkspaceLeaf, path: string): Promise<void> => {
        router.setMark(leaf, path, 'markdown', 'plugin');
        hooks.markRhythmText?.(leaf, path);
        await leaf.setViewState({ type: 'markdown', active: false, state: { file: path, mode: 'preview' } } as ViewState);
        // 2026-11-03-1155-8 (D2): Obsidian silently drops setViewState on a leaf that is `working` (the notes pane is, right after the Score beside it changed). So the result is CHECKED, and the show waits for the leaf and asks again;
        // a pane that still is not on the note after four tries is an error the linker traces (it keeps what it last showed), never a silent success.
        const onNote = (): boolean => (leaf.getViewState().state as { file?: unknown } | undefined)?.file === path;
        for (let attempt = 0; attempt < 4 && !onNote(); attempt++) {
          await new Promise<void>((resolve) => { window.setTimeout(resolve, 60 * (attempt + 1)); });
          await idle(leaf);
          await leaf.setViewState({ type: 'markdown', active: false, state: { file: path, mode: 'preview' } } as ViewState);
        }
        if (!onNote()) throw new Error(`the notes pane did not move to ${path}`);
      };
      const savedLeaves = (keep: (vs: ViewState) => boolean): Array<{ leaf: WorkspaceLeaf; path: string }> => {
        const out: Array<{ leaf: WorkspaceLeaf; path: string }> = [];
        for (const leaf of liveLeaves()) {
          const vs = leaf.getViewState();
          const file = (vs.state as { file?: unknown } | undefined)?.file;
          if (typeof file === 'string' && keep(vs)) out.push({ leaf, path: file });
        }
        return out;
      };
      const linker = createPaneLinker<WorkspaceLeaf>({
        openBeside: async (score, path) => { const notes = app.workspace.createLeafBySplit(score, 'vertical', false); await showReadOnly(notes, path); return notes; },
        show: showReadOnly,
        alive: (leaf) => liveLeaves().has(leaf),
        focus: (leaf) => { app.workspace.setActiveLeaf(leaf, { focus: true }); },
        trace: (line) => { console.info(line); },
        pathOf: (leaf) => { const f = (leaf.getViewState().state as { file?: unknown } | undefined)?.file; return typeof f === 'string' ? f : null; },
        leafCount: () => liveLeaves().size,
        idOf: (leaf) => String((leaf as unknown as { id?: unknown }).id ?? '?'),
        isReading: (leaf) => (leaf.getViewState().state as { mode?: unknown } | undefined)?.mode === 'preview',
        hold: (leaf, on) => { router.hold(leaf, on); hooks.holdRhythmText?.(leaf, on); },      // BOTH default-view routers: a wikilink click in the notes pane must stay a reading view
        // 2026-11-04-1175 (B): read from the leaves' SAVED view state, so a restored tab that is still deferred counts as it does once loaded.
        scoreLeaves: () => savedLeaves((vs) => SCORE_VIEW_TYPES.includes(vs.type)),
        readingPanes: () => savedLeaves((vs) => vs.type === 'markdown' && (vs.state as { mode?: unknown } | undefined)?.mode === 'preview'),
      });
      // 2026-11-04-1175 (B): a reload restores the Score tab and the notes pane and none of the in-memory pair: when the layout is ready they are linked again (Create then moves that pane; the command focuses it).
      app.workspace.onLayoutReady(() => { linker.relink(); });
      plugin.registerEvent(app.workspace.on('layout-change', () => linker.sweep()));
      // 2026-10-26-1270 (M13): when the workspace says something moved, see whether the PERSON navigated a notes pane (a wikilink click in the Recipe, a backlink): the Score lights the bars that note contributed. A show we made
      // ourselves is tagged and never echoed back (linked-panes-core.ts).
      const onWorkspaceMoved = (fn: () => void) => { plugin.registerEvent(app.workspace.on('file-open', fn)); plugin.registerEvent(app.workspace.on('active-leaf-change', fn)); plugin.registerEvent(app.workspace.on('layout-change', fn)); };
      onWorkspaceMoved(() => linker.checkNotes());
      // 2026-12-04-1099: the Score tabs hear the person navigate the notes pane (the chips that also sent the pane to a note are gone)
      const structureHooks: PhraseStructureHooks = {
        onNotesNavigated: (leaf, fn) => linker.onNotesNavigated(leaf, fn),
      };
      // 2026-10-27-1030: removing a note closes the tabs that show it FIRST (L12: a trash of an open note can no-op), then trashes it, then checks it is gone, then falls back to the adapter (the "Note title" dialog's
      // Cancel of a new phrase made from the Score's bars uses it; 2026-12-04-1099: the notebook, its first user, is gone).
      const removeNote = async (path: string): Promise<void> => {
        const f = app.vault.getAbstractFileByPath(path);
        if (!(f instanceof TFile)) return;
        for (const leaf of app.workspace.getLeavesOfType(PHRASE_VIEW_TYPE)) if ((leaf.view as { file?: TFile | null }).file?.path === path) leaf.detach();
        for (const leaf of app.workspace.getLeavesOfType('markdown')) if ((leaf.view as { file?: TFile | null }).file?.path === path) leaf.detach();
        await app.vault.trash(f, true);
        if (app.vault.getAbstractFileByPath(path) !== null) await app.vault.adapter.remove(path);
        if (await app.vault.adapter.exists(path)) throw new Error(`${path} is still there`);
      };
      // 2026-11-19-0990: a note with NO json cache is valid and empty; when its Description already says something its cache is computed before its Score is drawn, by the writers the controls use (note-open-repair-core.ts).
      // Written only when there is something to repair (a note that has its cache is never touched by an open).
      const prepareScoreNote = async (file: TFile): Promise<void> => {
        const family = familyOfPath(file.path);
        if (family === null || !hasNoCacheFence(await app.vault.read(file))) return;
        const vault = vaultListsOf(app);          // 2026-11-24-1031: a melody phrase's own cache is repaired with the same lists (2026-11-25-1042: one reading of them)
        await app.vault.process(file, (current) => repairForOpen(current, file.basename, family, vault));
        console.info(`[forge-open] computed the cache of ${file.path} (it had no json block)`);
      };
      plugin.registerView(PHRASE_VIEW_TYPE, (leaf) => new PhraseView(leaf, plan, openNote, (l, path) => router.setMark(l, path, 'markdown'), (l, pin) => { void linker.pinned(l, pin); }, structureHooks));
      // 2026-10-29-0820 (M10 slice 1): kits and arrangements. Registered here, inside the score-first gate, so no other vault gets a view, a command or a byte of it (P3).
      registerKitsAndArrangements(plugin, { plan, scoreFirst: () => scoreFirst, structure: structureHooks, openNote, onPin: (l, pin) => { void linker.pinned(l, pin); }, onJson: (l, path) => router.setMark(l, path, 'markdown'), prepare: prepareScoreNote });
      // 2026-10-31-1100 (M17b): compositions, the root note of a piece. Registered here too, inside the score-first gate (P3). `pair` opens the notes pane beside a composition's Score (the pair machinery is defined below; it is called later).
      registerCompositions(plugin, { plan, scoreFirst: () => scoreFirst, structure: structureHooks, openNote, newCompositionPair: compositionBridge, onPin: (l, pin) => { void linker.pinned(l, pin); }, pair: (leaf, file) => openPair({ kind: 'composition', leaf, file }), onJson: (l, path) => router.setMark(l, path, 'markdown'), prepare: prepareScoreNote });
      // 2026-11-05-1189: a bar's tab (its Beat Box or its Score) no longer shows the "used by:" chips above it (they were mounted here from the vault's resolved links, 2026-10-26-1270). The phrase, arrangement and composition tabs keep
      // their own strips: they are mounted by phrase-dom.ts and arrangement-strip-dom.ts, not from this file.
      // 2026-10-31-1120 (M15c, "Update from Description"): the person edits the Description of a phrase, arrangement or composition by hand; once they stop typing the note is updated from it (or the bar says where the sentence is wrong).
      // Only in a score-first vault (this code runs after the gate). A `modify` is heard for the three families only; opening a note or moving a pane only LOOKS (the bar), it never writes.
      const noteFile = (p: string): TFile => { const f = app.vault.getAbstractFileByPath(p); if (!(f instanceof TFile)) throw new Error('File not found'); return f; };
      // 2026-11-13-1211: the ports are built by description-wiring.ts (no obsidian import) so a test runs this very mapping: settings -> askPlan / configured, folders -> bar and phrase names.
      const descriptions = createDescriptionController(descriptionPortsFor({
        read: async (p) => app.vault.read(noteFile(p)),
        process: async (p, fn) => { let out = ''; await app.vault.process(noteFile(p), (c) => (out = fn(c))); listModel.melody.mark(p, out); },          // 2026-11-25-1042: what the plugin wrote says whether the note is a melody note before the cache does
        basenamesIn: (folder) => app.vault.getFiles().filter((f) => f.path.startsWith(`${folder}/`)).map((f) => f.basename),
        melodyIn: (folder) => listModel.melody.names(app, folder),          // 2026-11-23-1030: a melody bar says so in its front matter (the phrase sentences read it synchronously; a host without a metadata cache has no melody bars)
        setTimer: (fn, ms) => window.setTimeout(fn, ms), clearTimer: (h) => window.clearTimeout(h as number),
        trace: (line) => { console.info(line); },
        warn: (line) => { console.warn(line); },
        redraw: (p) => { app.workspace.iterateAllLeaves((leaf) => { const v = leaf.view as unknown as { file?: TFile | null; reloadAfterRestore?: () => void }; if (v?.file?.path === p && typeof v.reloadAfterRestore === 'function') v.reloadAfterRestore(); }); },          // 2026-11-23-1023: the Forge button redraws the Score of the note even when it writes nothing
        panes: () => {
          const out: Array<{ path: string; contentEl: HTMLElement; tab?: boolean }> = [];
          app.workspace.iterateAllLeaves((leaf) => { const v = leaf.view as unknown as { file?: TFile | null; contentEl?: HTMLElement }; if (v?.file && v.contentEl && (familyOfPath(v.file.path) !== null || isBarPath(v.file.path))) out.push({ path: v.file.path, contentEl: v.contentEl, tab: plan === 'score' && SCORE_VIEW_TYPES.includes(leaf.view.getViewType()) || plan === 'score' && isBarPath(v.file.path) && leaf.view.getViewType() === RHYTHM_EDIT_VIEW_TYPE }); });   // 2026-11-12-1203: the docked prompt box lives on a score tab of the music edition only (the lean edition's tabs are as they were: P3). 2026-11-19-0993: and on a bar's Beat Box tab (its list is the bar grammar's)
          return out;
        },
        confirm: (message) => new ConfirmModal(app, { title: 'Detach', message, confirmText: 'Detach', cancelText: 'Cancel', focusCancel: true }).openAndWait(),        // 2026-11-26-1047: says it cannot be undone (2026-11-27-1049z: so Enter cancels)
        // 2026-11-19-0992 (Duplicate [[bar_007]].): a copy is a NEW note, made by `create` (which refuses to overwrite: "File already exists." tries the next number); nothing is opened (the dialog's link opens it)
        create: async (p, content) => { await app.vault.create(p, content); listModel.melody.mark(p, content); },
        exists: (p) => app.vault.getAbstractFileByPath(p) !== null, nameTaken,          // 2026-12-30-1325: `exists` is asked by the undo of a copy too (is that very file there?), so the name of a copy has its own question
        isAlreadyExists: isFileExistsError,
        // 2026-11-19-0992a (Cmd/Ctrl+Z takes a fresh copy back): L12 - Obsidian's trash NO-OPS on a note a tab still shows, so every tab that shows it is closed FIRST (a Beat Box, a Score, the text), then `vault.trash(file, true)` (the SYSTEM trash, recoverable),
        // then it is checked to be gone; if it is not, this THROWS (the words say it was left in place) - never `adapter.remove`: a copy is never deleted for good. A tab with UNSAVED changes to it keeps the copy (its text is not the file's: it was edited).
        trash: async (p) => {
          const f = app.vault.getAbstractFileByPath(p);
          if (!(f instanceof TFile)) return;
          const disk = await app.vault.read(f);
          const showing: WorkspaceLeaf[] = [];
          app.workspace.iterateAllLeaves((leaf) => { if ((leaf.view as { file?: TFile | null } | undefined)?.file?.path === p) showing.push(leaf); });
          for (const leaf of showing) { const v = leaf.view as { getViewData?: () => string }; if (typeof v.getViewData === 'function' && v.getViewData() !== disk) throw new Error('a tab shows it with changes that are not saved yet'); }
          for (const leaf of showing) leaf.detach();
          await app.vault.trash(f, true);
          if (app.vault.getAbstractFileByPath(p) !== null) throw new Error('Obsidian left it in the vault');
        },
      }, {
        ...hooks,
        // 2026-11-17-2001: the composer's switch and its "+" menu: the same four New actions as the header menu and the ribbon (ONE list, newMenuItems), and a note picker for "Insert a link to a note"
        composerAutoApply: () => composerAutoApplyOf(uiFlags()),
        openNote,                                                                                          // 2026-11-19-0992: the links of the dialog ("Created [[bar_010]], a copy of [[bar_007]].") open the note the way a lineage link does (a bar in the Beat Box)
        composerMenu: () => ({
          items: [...newMenuItems().map((item) => ({ id: item.commandId, label: item.title })), ...(hooks.failedPrompts?.menuItem?.() ? [hooks.failedPrompts.menuItem()!] : [])],          // 2026-11-20-1004: `Review unprocessed (N)` when N > 0
          run: (id) => { if (id === hooks.failedPrompts?.menuItem?.()?.id) { hooks.failedPrompts.open?.(); return; } const item = newMenuItems().find((i) => i.commandId === id); if (item) runNewMenuItem(item, ribbonRunDeps); },
          pickNote: () => pickNoteLink(app),
        }),
      }));
      // 2026-11-19-0993 (THE LIST MODEL, stage 3: BARS): what a bar's Beat Box tab needs from the plugin: its gestures APPENDED to the bar's list through the controller (one write each, undoable), and the controller's undo and redo. Only a score-first vault gets here (P3).
      listModel.agent.register(plugin, descriptions.agentHost, { enabled: () => hooks.ownAgent?.() === true, notice: (text) => { loggedNotice(text); } });          // 2026-11-30-1071: your own agent suggests lines (two commands)
      setForgeRunner((p) => { void descriptions.forge(p); }); plugin.register(() => { setForgeRunner(null); });          // 2026-11-23-1023: the Forge buttons of the Score tabs click through the controller
      plugin.register(registerBarListHost({
        appendLine: (path, sentence, opts) => descriptions.appendLine(path, sentence, opts),
        undoLast: (path) => descriptions.undoLast(path),
        redoLast: (path) => descriptions.redoLast(path),
      }));
      // 2026-11-16-1000: what the Score's selection menu needs from the plugin: a sentence APPENDED to the note's list (2026-11-19-0980; it was shown in the prompt box as a preview), and a new transform phrase (the next free phrase_NNN, no dialog, opened, its title offered for renaming)
      plugin.register(registerBarSelectionHost({
        appendLine: (path, sentence) => descriptions.appendLine(path, sentence),
        duplicateArmed: (path) => descriptions.duplicateArmed(path),                                       // 2026-11-19-0992: the composer says "Duplicate": the next click on a bar copies it, it does not pin
        duplicateEmpty: (path) => descriptions.duplicateEmpty(path),                                       // 2026-11-24-1034 (R2): an EMPTY phrase composer: the click writes `bar K` and still pins
        duplicateClick: (path, noteId, bar) => descriptions.duplicateClick(path, noteId, bar),
        makePhrase: (params) => {
          // 2026-11-19-0975: what this action wrote (the text and the modification time of the new note), so a Cancel on the "Note title" dialog can take the note back (new-note-cancel-core.ts) and only an untouched one
          const wrote = new Map<TFile, WrittenNote>();
          return createNewPhraseFromParams<TFile>({
            activePath,
            folderExists: () => app.vault.getAbstractFileByPath(PHRASE_FOLDER) !== null,
            createFolder: async () => { await app.vault.createFolder(PHRASE_FOLDER); },
            listPhraseBasenames: () => app.vault.getFiles().filter((f) => f.path.startsWith(`${PHRASE_FOLDER}/`)).map((f) => f.basename),
            exists: nameTaken,
            create: async (p, content) => { const f = await app.vault.create(p, content); wrote.set(f, { path: p, content, mtime: f.stat?.mtime ?? null }); return f; },
            open: async (file) => {
              await openPhrase(app, file);
              const title = offerRenameWatched(app, file, Modal);                                  // the dialog is not waited for: the Score's selection is released as before
              const written = wrote.get(file);
              if (written === undefined) return;
              void title.closed.then((outcome) => onTitleClosed<TFile>({
                current: (f) => { const now = app.vault.getAbstractFileByPath(f.path); return now === f ? { path: f.path, mtime: f.stat?.mtime ?? null } : null; },       // the TFile itself follows a rename: a note moved is a different path
                read: (f) => app.vault.read(f),
                remove: removeNote,
                trace: (line) => { console.info(line); },
              }, file, written, outcome));
            },
            notify: (message) => { loggedNotice(message); },
            isAlreadyExists: isFileExistsError,
          }, params);
        },
      }));
      plugin.registerEvent(app.vault.on('modify', (f) => { descriptions.modified(f.path); }));
      plugin.registerEvent(app.workspace.on('file-open', (f) => { if (f) void descriptions.inspect(f.path); }));
      // 2026-11-03-1155-8 (C): the bar is computed from the note when a pane OPENS and when a restored layout settles, not only heard from a modify (a reload brought the panes back and a custom note had no banner until `touch`).
      onWorkspaceMoved(() => { void descriptions.inspectOpen().then(() => descriptions.syncBars()); });
      // 2026-11-19-0975: a note renamed while its tab is open (the "Note title" dialog): the prompt box and the bar of that tab belong to the new path from now on; Obsidian says nothing else about it (no `modify`, no layout change)
      plugin.registerEvent(app.vault.on('rename', () => { void descriptions.inspectOpen().then(() => descriptions.syncBars()); }));
      // 2026-11-03-1155-8 (D1): a restored tab that has not been opened yet is a deferred leaf, titled with its view type (`forge-phrase`); it is named after its note from its saved state, without loading the view.
      const nameDeferredTabs = (): void => {
        app.workspace.iterateAllLeaves((leaf) => {
          const l = leaf as unknown as { isDeferred?: boolean; tabHeaderInnerTitleEl?: HTMLElement; view?: { title?: unknown } };
          if (l.isDeferred !== true) return;
          const s = leaf.getViewState();
          const name = deferredTabName(s.type, s.state);
          if (name === null) return;
          if (l.tabHeaderInnerTitleEl && l.tabHeaderInnerTitleEl.textContent !== name) l.tabHeaderInnerTitleEl.textContent = name;
          // 2026-11-04-1175 (A): the tab-list menu (the chevron) reads `leaf.view.getDisplayText()`, and a deferred leaf's view answers its `title` field (what the layout saved: `forge-phrase`); the next layout save keeps the right one.
          if (l.view && typeof l.view.title === 'string' && l.view.title !== name) l.view.title = name;
        });
      };
      onWorkspaceMoved(nameDeferredTabs);
      nameDeferredTabs();
      // 2026-11-05-1177: the `# Cache` section of a phrase, bar, kit, arrangement or composition is generated; the first time a leaf shows such a note (in the notes pane, "Open as Forge note", a restored tab) the heading is folded through
      // Obsidian's own fold state (`currentMode.applyFoldInfo`, in the editor and in the reading view alike - not in the public typings, so asked defensively). Fold state lives in the workspace: the note is never written. A leaf is
      // given ONE chance per note (`cacheHandled`): a person who unfolds it keeps it open while the note stays open. A view whose text is not loaded yet is looked at again a moment later (not counted as its chance).
      type FoldMode = { getFoldInfo?: () => FoldInfo | null; applyFoldInfo?: (info: FoldInfo | null) => void };
      const cacheHandled = new WeakMap<WorkspaceLeaf, Set<string>>();
      const foldCaches = (retries = 20): void => {
        let waiting = false;
        app.workspace.iterateAllLeaves((leaf) => {                                                      // a truthy return would stop Obsidian's walk
          if (!(leaf.view instanceof MarkdownView)) return;
          const view = leaf.view as MarkdownView & { currentMode?: FoldMode };
          const path = view.file?.path;
          if (!path) return;
          const done = cacheHandled.get(leaf) ?? new Set<string>();
          if (!shouldFoldCache(scoreFirst, cacheFoldKind(path), done.has(path))) return;
          const text = view.getViewData?.() ?? '';
          const editorText = view.getMode?.() === 'source' ? view.editor?.getValue?.() : undefined;       // the editor must hold the text too, or Obsidian ignores a fold state for another line count
          if (text === '' || (editorText !== undefined && editorText !== text)) { waiting = true; return; }
          const mode = view.currentMode;
          let current: FoldInfo | null = null;
          try { current = mode?.getFoldInfo?.() ?? null; } catch (e) { console.error('foldCaches: getFoldInfo failed', e); }
          const info = cacheFoldInfo(text, current);
          done.add(path); cacheHandled.set(leaf, done);
          if (info === null || typeof mode?.applyFoldInfo !== 'function') return;
          try { mode.applyFoldInfo(info); console.info(`[forge-fold] ${path}: # Cache folded`); } catch (e) { console.error('foldCaches: applyFoldInfo failed', e); }
        });
        if (waiting && retries > 0) window.setTimeout(() => { foldCaches(retries - 1); }, 150);
      };
      onWorkspaceMoved(() => { foldCaches(); });
      foldCaches();
      void descriptions.inspectOpen();
      // 2026-11-03-1155-92 (R4): "Restore to last commit" on a Score tab: the open Score tabs of the note take part (restore-hold-core.ts): a hand edit still waiting is dropped before the checkout, and afterwards the tab redraws from the restored file and the bar forgets what it said.
      plugin.register(registerRestoreParticipants(() => {
        const out: RestoreParticipant[] = [];
        app.workspace.iterateAllLeaves((leaf) => {
          const v = leaf.view;
          if ((v instanceof PhraseView || v instanceof ArrangementView || v instanceof CompositionView) && v.file) {
            const path = v.file.path;
            out.push({ path, flush: async () => {}, hold: async () => { descriptions.drop(path); }, release: async () => { v.reloadAfterRestore(); await descriptions.reset(path); } });
          }
        });
        return out;
      }));
      plugin.register(onHandEditRefusal((p) => { descriptions.refused(p); }));                   // 2026-11-03-1155-8 (A): a control refused for a hand edit: the bar that answers it is drawn at once
      // 2026-11-26-1047: DETACH, the one way to hand-edit a score note's Python: it becomes custom Python (asked first; there is no way back)
      plugin.addCommand({
        id: 'detach-to-custom-python',
        name: 'Detach',
        checkCallback: (checking) => {
          const file = app.workspace.getActiveFile?.();
          if (!file || !descriptions.canDetach(file.path)) return false;
          if (!checking) void descriptions.detach(file.path);
          return true;
        },
      });
      listModel.groups.command(plugin, app, descriptions);          // 2026-11-27-1050: `Pop the last prompt` (music edition; lean: no command)
      // 2026-11-12-1203: the docked prompt box (the Description of the note, at the bottom of its tab): a command puts the cursor in it, so it can be reached without the mouse
      plugin.addCommand({
        id: 'focus-prompt-box',
        name: 'Focus prompt box',
        checkCallback: (checking) => {
          const file = app.workspace.getActiveFile?.();
          if (!file || familyOfPath(file.path) === null) return false;
          if (!checking) descriptions.focusBox(file.path);
          return true;
        },
      });
      plugin.addCommand({
        id: 'update-from-description',
        name: 'Update from Description',
        checkCallback: (checking) => {
          const file = app.workspace.getActiveFile?.();
          if (!file || !descriptions.canUpdate(file.path)) return false;
          if (!checking) void descriptions.update(file.path);
          return true;
        },
      });
      // Open as Score is the person asking for the Score again: forget an earlier Open as JSON on that leaf
      // 2026-11-19-0990: the Score of the note's own family, in THIS leaf (a text tab of an arrangement or a composition has its "Open as Score" too)
      const openScore = (leaf: WorkspaceLeaf, file: TFile) => {
        router.setMark(leaf, file.path, null);
        const family = familyOfPath(file.path);
        return family === 'composition' ? openCompositionInLeaf(app, leaf, file) : family === 'arrangement' ? openArrangementInLeaf(app, leaf, file) : openPhraseInLeaf(app, leaf, file);
      };
      // The tab the command acts on comes from the ACTIVE VIEW (never a leaf lookup), as the other palette commands do. A bar's tab is its Beat Box (or its Score): the most recent leaf, which is the one the palette was opened from.
      const pairTarget = (): { kind: PairSource; leaf: WorkspaceLeaf; file: TFile } | null => {
        const tab = app.workspace.getActiveViewOfType(PhraseView);
        if (tab?.file) return { kind: 'phrase', leaf: tab.leaf, file: tab.file };
        const arrangement = app.workspace.getActiveViewOfType(ArrangementView);                 // 2026-10-29-0830: the notes pane shows the arrangement note itself (an arrangement's bars carry no pin)
        if (arrangement?.file) return { kind: 'arrangement', leaf: arrangement.leaf, file: arrangement.file };
        const composition = app.workspace.getActiveViewOfType(CompositionView);               // 2026-10-31-1100 (M17b): the notes pane shows the composition note itself until a bar is pinned
        if (composition?.file) return { kind: 'composition', leaf: composition.leaf, file: composition.file };
        const text = app.workspace.getActiveViewOfType(MarkdownView);
        if (text?.file && isPhrasePath(text.file.path)) return { kind: 'phrase-text', leaf: text.leaf, file: text.file };
        const recent = app.workspace.getMostRecentLeaf();
        const type = recent?.view?.getViewType();
        const file = (recent?.view as { file?: TFile | null } | undefined)?.file;
        if (recent && (type === RHYTHM_EDIT_VIEW_TYPE || type === RHYTHM_SCORE_VIEW_TYPE) && file && isBarPath(file.path)) return { kind: 'bar', leaf: recent, file };
        return null;
      };
      pairBridge.origin = () => {
        const leaf = pairTarget()?.leaf ?? app.workspace.getMostRecentLeaf();
        return leaf ? linker.scoreOf(leaf) : null;
      };
      compositionBridge.origin = () => pairBridge.origin();
      compositionBridge.openIn = async (origin, file) => {
        if (linker.scoreOf(origin) !== origin) return false;
        await openCompositionInLeaf(app, origin, file);
        return linker.navigate(origin, file.path.replace(/\.md$/, ''), 'new composition');
      };
      pairBridge.openIn = async (origin, file) => {
        if (linker.scoreOf(origin) !== origin) return false;
        await openScore(origin, file);
        return linker.navigate(origin, file.path.replace(/\.md$/, ''), 'new phrase');
      };
      const openPair = async (target: { kind: PairSource; leaf: WorkspaceLeaf; file: TFile }): Promise<void> => {
        try {
          if (target.kind === 'phrase-text') await openScore(target.leaf, target.file);        // the Score in this very tab first, then the pair
          const result = await linker.open(target.leaf, target.file.path, target.file.path);
          if (result === 'failed') loggedNotice(`${OPEN_PAIR_COMMAND_NAME} failed: the notes pane could not be opened (see the console).`);
        } catch (e) {
          console.error('Open Score with notes failed', e);
          loggedNotice(`${OPEN_PAIR_COMMAND_NAME} failed: ${(e as Error)?.message ?? e}`);
        }
      };
      plugin.addCommand({
        id: OPEN_PAIR_COMMAND_ID,
        name: OPEN_PAIR_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          const target = pairTarget();
          if (!openPairAvailable({ scoreFirst, kind: target?.kind ?? null })) return false;
          if (!checking && target) void openPair(target);
          return true;
        },
      });
      // 1260: idempotent over every `phrases/phrase_NNN.md` and `bars/bar_NNN.md` (never README.md): a note that is already current is not written; one that cannot be read is named in the Notice; nothing ever throws.
      const refreshLinks = async (): Promise<void> => {
        try {
          const named = (f: TFile) => ({ path: f.path, name: f.basename });
          const summary = await refreshNoteLinks({
            phrases: () => app.vault.getFiles().filter((f) => isPhrasePath(f.path)).map(named),
            bars: () => app.vault.getFiles().filter((f) => isBarPath(f.path)).map(named),
            kits: () => app.vault.getFiles().filter((f) => isKitPath(f.path)).map(named),
            arrangements: () => app.vault.getFiles().filter((f) => isArrangementPath(f.path)).map(named),
            compositions: () => app.vault.getFiles().filter((f) => isCompositionPath(f.path)).map(named),
            read: async (p) => { const f = app.vault.getAbstractFileByPath(p); if (!(f instanceof TFile)) throw new Error('File not found'); return app.vault.read(f); },
            process: async (p, fn) => { const f = app.vault.getAbstractFileByPath(p); if (!(f instanceof TFile)) throw new Error('File not found'); await app.vault.process(f, fn); },
          });
          console.info(refreshLine(summary));
          loggedNotice(refreshNotice(summary));
        } catch (e) {
          console.error('Refresh note links failed', e);
          loggedNotice(`${REFRESH_LINKS_COMMAND_NAME} failed: ${(e as Error)?.message ?? e}`);
        }
      };
      plugin.addCommand({
        id: REFRESH_LINKS_COMMAND_ID,
        name: REFRESH_LINKS_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!scoreFirst) return false;
          if (!checking) void refreshLinks();
          return true;
        },
      });
      // 2026-12-05-1111 (stage B): the one-time migration to list_format 2 and its way back. Only in a score-first vault (P3), never at load: the dry run first, then the button "Migrate N notes".
      plugin.addCommand({
        id: 'migrate-notes-to-description-and-recipe',
        name: MIGRATE_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!scoreFirst) return false;
          if (!checking) void openMigration(app);
          return true;
        },
      });
      plugin.addCommand({
        id: 'restore-notes-from-migration',
        name: RESTORE_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!scoreFirst) return false;
          if (!checking) void restoreFromMigration(app);
          return true;
        },
      });
      plugin.addCommand({
        id: NEW_PHRASE_COMMAND_ID,
        name: NEW_PHRASE_COMMAND_NAME,
        icon: ICON_PHRASE,
        checkCallback: (checking: boolean) => {
          if (!newPhraseAvailable({ scoreFirst, activePath: activePath() })) return false;
          if (!checking) void createPhrase();
          return true;
        },
      });
      plugin.addCommand({
        id: NEW_MIX_COMMAND_ID,
        name: NEW_MIX_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!newMixAvailable({ scoreFirst, activePath: activePath() })) return false;
          if (!checking) void createMix();
          return true;
        },
      });
      plugin.addCommand({
        id: TURN_MIX_COMMAND_ID,
        name: TURN_MIX_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          const active = activePhrase();
          if (!turnMixIntoMorphAvailable({ scoreFirst, kind: active?.kind })) return false;
          if (!checking && active) void turnMix(active.file);
          return true;
        },
      });
      plugin.addCommand({
        id: NEW_MORPH_COMMAND_ID,
        name: NEW_MORPH_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!newMorphAvailable({ scoreFirst, activePath: activePath() })) return false;
          if (!checking) void createMorph();
          return true;
        },
      });
      plugin.addCommand({
        id: PLAN_COMMAND_ID,
        name: PLAN_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          if (!planAvailable({ scoreFirst })) return false;
          if (!checking) openSentencePlan();
          return true;
        },
      });
      // 2100: the way back. A phrase shown as text (a markdown tab) carries "Open as Score" in its header, for exactly as long as it shows a phrase. A markdown view is reused when its tab
      // navigates, so the set is re-synced on every event that can change the answer (the same events the Beat Box's header buttons use).
      const headers = createPhraseHeaderSync<MarkdownView>({
        isScoreFirst: () => scoreFirst || messageDelivery.hasBeenScoreFirst(),      // this code only runs after the gate said yes; a later failed re-read must not take the button away
        open: (view, path) => {
          const file = app.vault.getAbstractFileByPath(path);
          if (file instanceof TFile) void openScore(view.leaf, file);
        },
      });
      // 2026-11-23-1023: the Forge button of the TEXT view of a list note (the same bookkeeping: added while the tab shows such a note, taken away when it shows anything else)
      const forgeHeaders = createPhraseHeaderSync<MarkdownView>({ isScoreFirst: () => scoreFirst || messageDelivery.hasBeenScoreFirst(), icon: FORGE_ICON, title: FORGE_TITLE, wants: (sf, p) => sf && wantsForge(p), open: (_view, path) => { void descriptions.forge(path); } });
      const syncHeaders = (reason = 'event') => {
        const views: MarkdownView[] = [];
        for (const leaf of app.workspace.getLeavesOfType('markdown')) if (leaf.view instanceof MarkdownView) views.push(leaf.view);
        headers.sync(views); forgeHeaders.sync(views);
        const shown = views.filter((v) => isPhrasePath(v.file?.path)).length;
        if (shown > 0) console.info(`[forge-header] phrase text tabs: ${shown}; header sync (${reason}); score-first now=${scoreFirst} ever=${messageDelivery.hasBeenScoreFirst()}`);
      };
      plugin.registerEvent(app.workspace.on('file-open', () => syncHeaders('file-open')));
      plugin.registerEvent(app.workspace.on('active-leaf-change', () => syncHeaders('active-leaf-change')));
      plugin.registerEvent(app.workspace.on('layout-change', () => syncHeaders('layout-change')));
      // the rhythm sync also listens to the metadata cache (a file's cache arriving after its tab did): the phrase's must too, or the two see different moments
      plugin.registerEvent(app.metadataCache.on('changed', () => syncHeaders('metadata-changed')));
      plugin.register(headerResync.subscribe((reason) => syncHeaders(reason)));
      plugin.register(messageDelivery.onScoreFirst(() => syncHeaders('profile-answer')));
      syncHeaders('registered');
      plugin.addCommand({
        id: OPEN_PHRASE_COMMAND_ID,
        name: OPEN_PHRASE_COMMAND_NAME,
        checkCallback: (checking: boolean) => {
          // 2105: act on the tab that SHOWS the phrase (the active markdown view's leaf, as the Beat Box's commands do), and never fail silently (a `void` on a rejected promise is invisible).
          const active = app.workspace.getActiveViewOfType(MarkdownView);
          const target = choosePhraseTarget<WorkspaceLeaf>({
            scoreFirst,
            activeMarkdown: active ? { path: active.file?.path, leaf: active.leaf } : null,
            markdownLeaves: app.workspace.getLeavesOfType('markdown').map((l) => ({ path: l.view instanceof MarkdownView ? l.view.file?.path : null, leaf: l })),
            activePath: app.workspace.getActiveFile()?.path ?? null,
          });
          if (!target) return false;
          if (!checking) {
            const file = app.vault.getAbstractFileByPath(target.path);
            if (!(file instanceof TFile)) { loggedNotice(`${OPEN_PHRASE_COMMAND_NAME} failed: ${target.path} is not in this vault.`); return true; }
            openScore(target.leaf ?? app.workspace.getLeaf(false), file).catch((e) => {
              console.error('Open phrase as Score failed', e);
              loggedNotice(`${OPEN_PHRASE_COMMAND_NAME} failed: ${(e as Error)?.message ?? e}`);
            });
          }
          return true;
        },
      });
    });
  });
}
