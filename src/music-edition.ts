// Music-edition seam (music-edition project, Phase 1).
//
// One git history produces two builds: LEAN (the public / Community-Plugins default: no music21,
// no score rendering, no MIDI player, no music input widgets) and MUSIC (everything the lean
// strip, commit 787961d, removed). Every place the plugin touches a music-only feature goes
// through this interface, so the rest of the code never imports verovio, html-midi-player or the
// music input widgets directly.
//
// Two implementations: music-edition.lean.ts and music-edition.full.ts. A third file,
// music-edition-selected.ts, re-exports exactly one of them; scripts/build-main.mjs redirects
// that file to the full implementation when FORGE_EDITION=music. Because the lean build never
// reaches music-edition.full.ts, the music modules and their npm dependencies are UNREACHABLE
// from lean's entry point — which is checkable (a build test greps lean main.js for them) rather
// than depending on dead-code elimination.
//
// This file is types only: no runtime code, nothing to bundle.
import type { Plugin } from 'obsidian';
import type { FailedPromptsPort } from './failed-prompt-setup-core.ts';

/** Per-render options. Absent = what every surface did before. */
export interface RenderOptions {
  /** Asked at every click on an engraved note: false = the click does not start playback (the Score's own Play control still does). Absent = a click plays. A score-first vault says no (score-click-policy.ts). */
  clickToPlay?: () => boolean;
  /** 2026-10-26-1100: the zoom a tab's Score is shown at, remembered across redraws (zoom-memory-core.ts). Absent = every render starts at 100%, as before. */
  zoom?: { get(): number; set(index: number): void; reset(): void };
  /** 2026-10-26-1100: where the playback follower's evidence lines go (score-follower-trace-core.ts). Absent = it says nothing. */
  trace?: (line: string) => void;
  /** 2026-11-05-1189 (score-first tabs only): the declutter. ONE toolbar row (the MIDI player, then the zoom buttons, then the Kit / multi-staff button, all in the player's own button style), no engraved title above the Score,
   *  and the Score never wider than its pane (a horizontal scrollbar inside it). Absent = what every other surface (the output panel, an embedded Beat Box, a vault that is not score-first) always had. */
  compact?: boolean;
}

export interface MusicEdition {
  readonly id: 'lean' | 'music';

  /** 2026-12-07-1124: put the class `forge-music-edition` on Obsidian's `body` (every window, now and when a popout opens) and take it off at unload, so the stylesheet's music-only rule (hiding Obsidian's `</>` edit button on HTML blocks) applies only where this edition runs.
   *  Lean: no-op, the class is never set. */
  markMusicEdition(plugin: Plugin): void;

  /** Register the music run-input widgets (piano / guitar fretboard / chord builder). Lean: no-op,
   *  so a widget type in frontmatter falls back to the plain text box plus a Notice naming it. */
  registerInputWidgets(): void;

  /** 2026-11-04-1170: register the Scale Explorer — the `forge-scale` code block, its side view and the command "Open Scale Explorer". Lean: no-op, so a lean vault sees no new block, view or command. */
  registerScaleExplorer(plugin: Plugin): void;

  /** 2026-11-20-1004: the failed-prompt review queue: the plugin tab, its two commands and its file store (failed-prompt-view.ts). Returns the port the composer's controller records through, or null when this edition has none. Lean: null (no tab, no command, nothing kept). */
  registerReviewQueue(plugin: Plugin, setup: { enabled(): boolean; build(): string }): { port: FailedPromptsPort; open(): Promise<void> } | null;

  /** 2026-12-30-1329: the score of an action note's last Run in the note's own tab (run-score-view.ts); told each Run's result. Lean: null (nothing is kept or drawn). */
  registerNoteScores(plugin: Plugin): { ran(note: string, result: unknown): Promise<void> } | null;

  /** Silence any playing MIDI players under `root` before the DOM is torn down (Clear, close,
   *  preview swap). Lean: no-op — there are no players. */
  stopPlayers(root: HTMLElement, onError: (message: string, e: unknown) => void): void;

  /** Render a MusicXML document (the body of a data-note preview). Returns false when this edition
   *  cannot — the caller then shows the source as text. */
  renderMusicXML(entry: HTMLElement, musicxml: string, snippetId: string): boolean;

  /** Render a tagged `musicxml` result object from the engine (single-XML, or the dual
   *  multi-staff + kit percussion shape). Returns false when this edition cannot — the caller then
   *  shows the payload's `content` as text. */
  renderTaggedMusicXML(
    entry: HTMLElement,
    result: Record<string, unknown>,
    snippetId: string,
    opts?: RenderOptions,
  ): boolean;
}

/**
 * 2026-11-19-0997: THE LIST MODEL's seam. The cores of the list model (a bar's list and its grammar, the Beat Box's host of it, the note writer of `lines:`, Duplicate) are music-composer code: the lean edition has no Score
 * and no composer to type them into, so its bundle must not carry them (the lean size cap and scripts/build-main.test.mjs say so). Every shared module that used one of them takes it from `listModel`
 * (src/list-model-selected.ts) instead of importing the core.
 *
 * THE DIRECTION IS THE REVERSE OF `music-edition-selected`, on purpose: that file is committed pointing at the LEAN implementation, so the 28 test files that drive description-apply.ts / description-wiring.ts
 * under `node --test` (no bundle: the committed selector is what they get) would run the lean stub and lose the list model they test. `list-model-selected.ts` is committed pointing at list-model.full.ts (tsc, node
 * --test and the music build see the real cores); scripts/build-main.mjs redirects it to list-model.lean.ts for the LEAN edition only, and src/test-support/bundle-real-plugin.ts does the same for its lean variant.
 *
 * The types come from the cores themselves (`typeof import(...)`, erased: no bundle weight); the lean stubs have the same shapes and answer what lean answered before the list model existed (no action sentence, no bar
 * list, no Beat Box host: the tab writes through its autosave).
 */
export interface ListModel {
  /** true for list-model.full.ts, false for the lean stub. */
  readonly present: boolean;
  /** The sentinel string of every core this implementation carries (`forge-list-model-core:<file>`); empty in lean. The build test greps the lean bundle for each. */
  readonly cores: readonly string[];
  /** bar-list-controller.ts: the BAR half of the description controller. Lean: an inert handle (every write refused in words, nothing evaluated, no undo). */
  createBarList: typeof import('./bar-list-controller.ts').createBarList;
  /** bar-box-host-core.ts: a bar's Beat Box tab turns the widget's messages into the bar's list. Lean: null (the tab then writes as it always did). */
  createBarBoxHost(...args: Parameters<typeof import('./bar-box-host-core.ts').createBarBoxHost>): ReturnType<typeof import('./bar-box-host-core.ts').createBarBoxHost> | null;
  /** bar-list-note-core.ts `withBarLines`: a NEW bar starts with an empty `lines:`. Lean: the text as it is (a bar with no list, as before the list model). */
  withBarLines: typeof import('./bar-list-note-core.ts').withBarLines;
  /** duplicate-sentence-core.ts, duplicate-note-core.ts, duplicate-undo-core.ts: the composer's action sentences and the bar words. Lean: no sentence is an action, nothing can be copied. */
  duplicate: {
    readActionText: typeof import('./duplicate-sentence-core.ts').readActionText;
    barNumberOf: typeof import('./duplicate-sentence-core.ts').barNumberOf;
    barClickText: typeof import('./duplicate-sentence-core.ts').barClickText;          // 2026-11-24-1034: what a click on a phrase bar writes (barWordVerb and barInsertion, 2026-11-19-0996b, went with the "first word" rule)
    linkInsertion: typeof import('./duplicate-sentence-core.ts').linkInsertion;
    idParts: typeof import('./duplicate-sentence-core.ts').idParts;
    resolveDuplicateTarget: typeof import('./duplicate-sentence-core.ts').resolveDuplicateTarget;
    duplicatePreviewLine: typeof import('./duplicate-sentence-core.ts').duplicatePreviewLine;
    copyNoteText: typeof import('./duplicate-note-core.ts').copyNoteText;
    createdLine: typeof import('./duplicate-note-core.ts').createdLine;
    duplicateNote: typeof import('./duplicate-note-core.ts').duplicateNote;
    undoCopy: typeof import('./duplicate-undo-core.ts').undoCopy;
  };
  /** 2026-11-20-1000: phrase-steps-lineage-core.ts: the Score's Inspector mapped THROUGH the step lines of a phrase (which note made each bar, which step made it, in plain words). Lean: no Score, so nothing is mapped (null: the builders that were always there answer) and nothing is said. */
  steps: {
    annotate: typeof import('./phrase-steps-lineage-core.ts').annotateWithSteps;
    lineageOf: typeof import('./phrase-steps-lineage-core.ts').stepLineageOf;
  };
  /** 2026-11-20-1002: typed-step-core.ts: a typed Undo or Redo (read by the same reader as Duplicate): previewed (applied at once) and run through the note's own undo stack; null = not a step sentence. Lean: always null (no sentence is a step). */
  typed: {
    preview: typeof import('./typed-step-core.ts').previewTyped;
    apply: typeof import('./typed-step-core.ts').applyTyped;
  };
  /** 2026-11-20-1002: did-you-mean-core.ts: the deterministic repair of a sentence the grammar cannot read (`Did you mean: ...?`), said in the dialog and handed back as the composer's proposal; null = none. Lean: always null (the bare message stays). */
  repair: { offer: typeof import('./did-you-mean-core.ts').offerRepair; placeWords: typeof import('./did-you-mean-core.ts').placeWordSentence; notAsked: typeof import('./did-you-mean-core.ts').notAskedNote; duplicate: typeof import('./did-you-mean-core.ts').duplicateByLink; names: typeof import('./did-you-mean-core.ts').drawnBarNames; paintNames: typeof import('./selection-tint-dom.ts').paintBarNotes };          // 2026-11-24-1033: a copy said by the bar's link, and the note name each drawn bar was made from          // 2026-11-21-1015: placeWords: a sentence with place words the grammar cannot read goes to the service FIRST (lean: never)
  /** 2026-11-27-1053: chat-panel-dom.ts `mountChatPanel`, the composer of a score tab (the dialog, the card, the divider), and with it prompt-box-dom.ts, prompt-box-core.ts, chat-divider-dom.ts, relative-time-core.ts and the composer parts of composer-core.ts and chat-layout-core.ts. Only a pane marked `tab` gets one (description-apply.ts `syncBoxes`), and score-first.ts marks one only when the score panel plan is `score` (the music edition). Lean: no pane is ever one; the stand-in THROWS, so a lean build that gets there fails loudly. */
  composer: { mount: typeof import('./chat-panel-dom.ts').mountChatPanel };
  /** 2026-11-30-1071: agent-handoff-core.ts: the two commands and the setting of `Let my own agent suggest lines`. Lean: registers nothing and shows no row. */
  agent: { register: typeof import('./agent-handoff-core.ts').registerAgentHandoff; setting: typeof import('./agent-handoff-core.ts').agentSettingRow };
  /** 2026-11-20-1004z (4a): the undo-trigger trace (undo-trace-core.ts): which way in asked for each undo or redo, in memory, readable as `window.__forgeUndoTrace`. Lean: records nothing. */
  trace: { create: typeof import('./undo-trace-core.ts').createUndoTrace };
  /** 2026-11-20-1005 (F9): a renamed note's generated description follows the new name (rename-follow-core.ts). Lean: nothing (it has none of these notes). */
  renamed: { follow: typeof import('./rename-follow-core.ts').followRenamedDescription };
  /** 2026-11-21-1011: a note's chat history follows the note: a rename moves the entry, a delete drops it (dialog-follow-core.ts). Lean: nothing changes (it keeps no such history). */
  /** 2026-11-21-1015 (Part C): waiting lines and "Translate line N" (waiting-line-core.ts). Lean: no waiting line is ever made or read. */
  waiting: {
    line: typeof import('./waiting-line-core.ts').waitingLine; words: typeof import('./waiting-line-core.ts').waitingWords; translate: typeof import('./waiting-line-core.ts').translateRequest;
    kept: typeof import('./waiting-line-core.ts').keptMessage; is: typeof import('./waiting-line-core.ts').isWaitingLine;
    /** 2026-11-23-1027: the words for a sentence typed while a waiting line is in the note (lean: never reached) */
    already: typeof import('./waiting-line-core.ts').alreadyWaiting; blocked: typeof import('./waiting-line-core.ts').blockedMessage; tail: typeof import('./waiting-line-core.ts').blockedTail;
  };
  /** 2026-11-23-1023: the Forge button's replay (script-edit-core.ts). `on` is false in lean: no Forge button, a hand-edited Description is applied by itself. */
  script: { on: boolean; forge: typeof import('./script-edit-core.ts').forgeText };
  /** 2026-11-27-1050 (the prompt stack): group-note-core.ts (`carry`: every write of a list drops the groups it no longer matches; `drop`: Detach; `write`: the stack of the controller's list write) and group-controller.ts (`create`: pop, the
   *  bar-order line, the Prompts block; `command`: `Pop the last prompt`). Lean: it mounts no composer, so nothing is pushed or popped: no key is read or written (a key a note has is left as it is) and there is no command. */
  groups: {
    carry: typeof import('./group-note-core.ts').carryGroups;
    drop: typeof import('./group-note-core.ts').dropGroups;
    write: typeof import('./group-note-core.ts').writeNoteGroups;
    create: typeof import('./group-controller.ts').createGroups;
    command: typeof import('./group-controller.ts').popCommand;
  };
  /** 2026-12-04-1108 (the guarded simplify, simplify-line-core.ts): `plan` the whole Recipe simplified, `differ` the engine check of two renders, `guard` the side-effect guard of a structural line. Lean: it has no engine check, so `plan`
   *  refuses with a clear sentence and nothing is written; `guard` and `differ` are never reached (lean pushes nothing). */
  simplify: {
    plan: typeof import('./simplify-line-core.ts').planSimplify;
    differ: typeof import('./simplify-line-core.ts').renderDifference;
    /** 2026-12-05-1112: the MusicXML excerpt of an XML-only difference, for the console (lean: null, it never reaches the check). */
    detail: typeof import('./simplify-line-core.ts').scoreDifferenceDetail;
    guard: typeof import('./simplify-line-core.ts').structuralGuard;
  };
  /** 2026-12-05-1111 (stage B, the migration, list-migration-core.ts): the stack a migrated note keeps. Lean answers null (it has no prompt stack): the migration then gives a note without `groups:` one group per line and refuses one with them. */
  migration: { stack: (...a: Parameters<import('./list-migration-core.ts').StackPort>) => ReturnType<import('./list-migration-core.ts').StackPort> | null };
  dialogs: {
    renamed: typeof import('./dialog-follow-core.ts').dialogRenamed; deleted: typeof import('./dialog-follow-core.ts').dialogDeleted; ctime: typeof import('./dialog-follow-core.ts').noteCtimeOf;
    fresh: typeof import('./dialog-follow-core.ts').dialogFresh; stamp: typeof import('./dialog-follow-core.ts').dialogStamp; prune: typeof import('./dialog-follow-core.ts').dialogPrune;
  };
  /** 2026-11-20-1004: the failed-prompt review queue (failed-prompt-*.ts): `note` hands one sentence that ended unprocessed to the queue's port (lean: nothing), `create` builds the queue for the plugin (lean: null, so no tab, no command, no menu entry). */
  review: {
    create(...args: Parameters<typeof import('./failed-prompt-setup-core.ts').createReview>): ReturnType<typeof import('./failed-prompt-setup-core.ts').createReview> | null;
    /** The controller's bookkeeping of which sentence ended how; null in lean and when there is no queue port. */
    track: typeof import('./failed-prompt-setup-core.ts').createTracker;
  };
  /** 2026-11-23-1030 (pitch in bars, Stage 1a): melody-bar-core.ts: a MELODY bar (a bar note whose json has `notes`, no `channels`). `read` gives its data or null (every rhythm bar and every other note: null); `template` is the text of a NEW melody bar. Lean: always null and ''. */
  melody: { read(text: string): import('./melody-bar-core.ts').MelodyData | null; template: typeof import('./melody-bar-core.ts').melodyNoteTemplate;
    /** 2026-11-25-1042: the basenames in a folder whose note says `melody: true` (the four lists of the composers: the cache's word, or, while the cache has no front matter for a note, the session's own writes); `mark` records a write's text (the plugin's own writes of a note). Lean: the cache only, `mark` does nothing. */
    names: typeof import('./melody-bar-core.ts').melodyNames; mark: typeof import('./melody-bar-core.ts').markMelody };
  /** 2026-11-20-1003: service-lines-core.ts: the sentence service as the FLUENT FRONT END: the extra request fields (the grammar table, the note's lines, the Score's bar numbers) and the reader of an answer of canonical LINES or one clarifying QUESTION (every line is checked by the grammar first). `fields` null = lean: nothing is added and every answer is LEGACY (read as it always was). */
  service: {
    fields(input: Parameters<typeof import('./service-lines-core.ts').linesRequestFields>[0]): ReturnType<typeof import('./service-lines-core.ts').linesRequestFields> | null;
    read: typeof import('./service-lines-core.ts').readLinesAnswer;
    /** The version of the service that answers in lines ('' in lean). */
    version: string;
    /** The controller's ask for a list note (composer sentence): fields, answer, lines checked through `io.plan`. Lean: just the old request, every answer LEGACY. */
    ask: typeof import('./service-lines-core.ts').askLinesNote;
    /** The bar composer's ask. Lean: null (the service is not offered for a bar). */
    askBar: typeof import('./service-lines-core.ts').askLinesBar;
    /** 2026-11-28-1055: the settings page's row `Ask the service in script mode`. Lean: no row. */
    setting: typeof import('./service-lines-core.ts').scriptSettingRow;
  };
}
