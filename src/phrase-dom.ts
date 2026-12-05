// score_first M5 (drain 2026-10-22-1850) - the phrase surface, plain DOM (no obsidian import, so a happy-dom test mounts the very code the tab runs): the live Score, the same panel the Beat Box tab has, first in the tab
// (2026-11-03-1155-93), with the inspector of the phrase's kind (an extend or a transform, a mix, a morph), the bars selected on the Score and their menu, and "Edit this bar". The Score area is rebuilt when the note's `kind`
// changes (a hand edit), so the tab always shows the surface of what the note says; the Score redraws when the vault's modify event for the note arrives (ONE path). The live Score controller has a `produce` step of its own:
// no second scheduler (debounce, one render in flight, the latest request queued).
// 2026-12-04-1099: the strips that INPUT a value (the extend's Bars / Style / Tempo, the mix, morph and transform strips), the chips row and the notebook are gone, with the code-only switches that alone put them on the page
// (1098 kept them for tests). A phrase is edited by its Description.

import { attachScoreArea, type ScoreArea, type ScoreAreaPorts } from './live-score-dom.ts';
import type { ScoreInspectorPorts } from './score-inspector.ts';
import { phraseTabTitle } from './phrase-tab-title-core.ts';
import { pinnedNoteFor, type PinnedNote } from './linked-panes-core.ts';
import { barsContributedBy, litBarIds, litEvidence } from './structure-strip-core.ts';
import type { Provenance, ProvenanceMap, ProvenanceResult } from './provenance-core.ts';
import type { LineageEntry } from './artifact-inspector-core.ts';
import { PHRASE_BAR_ROLE, PHRASE_BAR_SCOPE, annotatePhraseXml, phraseLineageOf, phraseNoteId, phraseProvenance, transformProvenance } from './phrase-lineage-core.ts';
import {
  NO_SELECTION, SELECTION_MENU, disabledReason, extendSelection, limitTo, menuRun, planAction, sameSelection, selectRange as barsRange, selectionText, toggleSelection, type BarSelection, type SelectionAction,
} from './bar-selection-core.ts';
import { mountSelectionMenu, type SelectionMenuHandle } from './bar-selection-menu-dom.ts';
import { barSelectionHost } from './bar-selection-bus.ts';
import { listModel } from './list-model-selected.ts';       // 2026-11-19-0997: `barNumberOf` (Duplicate's bar word) comes through the list-model seam
import { isStructureOp } from './bar-structure-core.ts';
import { MIX_BAR_ROLE, MIX_HIT_ROLE, annotateMixPayload, mixLineageOf } from './mix-lineage-core.ts';
import { paintMixHits } from './mix-hits-dom.ts';
import { MORPH_BAR_ROLE, MORPH_HIT_ROLE, annotateMorphPayload, morphLineageOf, morphTraceInspector } from './morph-lineage-core.ts';
import { paintMorphHits } from './morph-hits-dom.ts';
import { editThisBar, revertThisBar, type ForkPorts } from './phrase-fork-core.ts';
import { phraseDepsWithArrangements, type ArrangementDeps } from './arrangement-core.ts';
import { phraseDepsWithSources, type CompositionDeps } from './composition-core.ts';
import { paintSelectionTint } from './selection-tint-dom.ts';
import type { RhythmData } from './rhythm-edit-core.ts';
import type { ScorePanelPlan } from './score-first-core.ts';
import {
  mixTraceInspector, phraseSourcePath, salvageOverrideRefusal, producePhraseNote, barsOfPayload, readPhraseKind, readPhraseNote, type PhraseParams, type PhraseScoreDeps,
} from './phrase-core.ts';
import { isEmptyNote } from './empty-note-core.ts';

/** The mix tab is dragged, not clicked, so its Score does not wait for the person to stop (a trailing debounce restarts on every input: nothing would redraw until the drag paused). 0 = the first change draws
 *  at once; changes that arrive while a draw is in flight collapse into ONE next draw with the latest values — one render in flight, never a queue of them (createScoreScheduler). The cell-click Score waits LIVE_SCORE_DEBOUNCE_MS. */
export const MIX_SCORE_DEBOUNCE_MS = 0;

/** M6: present = the phrase's Score is inspectable (click a bar: its lineage; the source link). Absent = exactly the M5 tab. */
export interface PhraseInspectorPorts {
  /** Open a note by its lineage id (`phrases/phrase_001`, `bars/bar_005`): the plugin's own openers. */
  openNote(noteId: string): void;
  /** 2026-10-26-1250 (M12): the note that made the pinned bar (`pinnedNoteFor`), or `null` when the pin is released or forgotten. Absent = nothing is told. */
  onPin?(pin: PinnedNote | null): void;
}

/** 2026-10-26-1270 (M13): the notes pane of this Score's pair. Present = the bars of the note the person navigates the pane to are lit on the Score (2026-12-04-1099: the chips row that also used it is gone). */
export interface PhraseStructurePorts {
  /** Be told the note path when the PERSON navigates this Score's notes pane. Returns the way to stop. */
  onNotesNavigated(fn: (path: string) => void): () => void;
  trace?(line: string): void;
}

/** M8: a mix has one bar, so there is nothing to walk between with the arrow keys; Esc lets go. */
export const MIX_INSPECTOR_HINT = 'Click the bar or a note to see where it came from. Esc lets go.';
export const PHRASE_INSPECTOR_HINT = 'Click a bar to see where it came from. Arrow keys move between bars; Esc lets go.';
/** M7c Phase B: a morph's bars and each of its hits. */
export const MORPH_INSPECTOR_HINT = 'Click a bar or a note to see where it came from. Arrow keys move between bars; Esc lets go.';

export interface PhraseMountPorts extends Omit<ScoreAreaPorts, 'compute' | 'produce' | 'inspector'> {
  inspector?: PhraseInspectorPorts;
  /** 2026-10-26-1270 (M13): the notes pane of the pair (its note's bars lit on the Score). */
  structure?: PhraseStructurePorts;
  /** The phrase note's path. */
  path: string;
  /** 2026-10-30-1010: the phrase on screen changed in a way that changes its TAB TITLE (a note that became, or stopped being, a transform; a transform whose source changed). Not called while the title stays what it was. Absent = nothing is told. */
  titleChanged?(): void;
  plan: ScorePanelPlan;
  /** A vault note's text by path (fresh on every call). Rejects when the note is not there. */
  readNote(path: string): Promise<string>;
  /** Rewrite the phrase note's json block (one atomic read-modify-write on the vault side). */
  /** 2026-10-31-1120: may the phrase be written right now (the one decision `applyPhraseWrite` makes)? null = yes, else the sentence that says why not. Asked before work that precedes the write (a fork note). Absent = always. */
  canWritePhrase?(): Promise<string | null>;
  writePhrase(params: PhraseParams): Promise<{ ok: true } | { ok: false; message: string }>;
  compute: PhraseScoreDeps['compute'];
  /** 2026-10-30-1050 (M15b): the engine's arrangement step, so a transform whose source is an ARRANGEMENT can be drawn (the Score reads either). Absent = such a transform is a refusal that says this surface cannot draw one. */
  computeArrangement?: ArrangementDeps['compute'];
  /** 2026-10-31-1100 (M17b): the same for a COMPOSITION as a transform's source (with `computeArrangement`; absent = such a transform is a refusal that says so). */
  computeComposition?: CompositionDeps['compute'];
  /** 2026-11-02-1155 (M16b): run the Python of a CUSTOM note in the engine, with a time limit. Absent = a custom note cannot be drawn here and the Score says so. */
  runCustom?: PhraseScoreDeps['runCustom'];
  /** M9 (fork on edit): the vault side of "Edit this bar" (create the fork note, list `bars/`, tell the person). Absent = the extend inspector offers no Edit this bar / Revert to generated. The phrase write and
   *  the opener are the ports above (`writePhrase`, `inspector.openNote`). */
  fork?: Pick<ForkPorts<unknown>, 'listBarBasenames' | 'exists' | 'create' | 'notify' | 'isAlreadyExists'>;
  /** M7: the phrase note's text when the caller already has it, so the FIRST surface drawn is the right one for its `kind` (no extend inspector before a mix). Absent = the extend surface until `load()`. */
  initial?: string;
}

export interface PhraseHandle {
  /** Read the phrase note and show it (the first draw is immediate). */
  load(): Promise<void>;
  /** The phrase on screen right now (what its note says; `null` = not readable or not read yet): the tab's title is made from it (phrase-tab-title-core.ts). */
  params(): PhraseParams | null;
  /** The kind of phrase on screen right now (what the Score and its inspector are for). The "Turn this mix into a morph" command asks it, synchronously, to know whether it is offered. `null` = the note has no kind yet (2026-11-19-0960: a NEW note is empty; its first sentence makes the kind): the tab has no strip. */
  kind(): PhraseParams['kind'] | null;
  /** The vault's `modify` event for any note: the phrase note reloads; its source bar redraws; anything else is ignored. */
  noteModified(path: string): void;
  /** 2026-11-19-0975: the note this tab shows was RENAMED (Obsidian keeps the tab and moves the file): from now on it is `path` (its `modify` events, its Score, its ids, its title), and the surface is drawn again from it. */
  renamed(path: string): Promise<void>;
  dispose(): void;
}

type NoteText = string | { unreadable: string };

/** What makes the bars of a phrase's Score mean what they mean: a transform's source and its steps that change which bars there are (a Thin out or a Double up keeps every number); any other kind is just its kind (a different number of bars is the redraw's own `limitTo`). */
function numberingKey(p: PhraseParams | null): string {
  if (p === null) return '';
  if (p.kind !== 'transform' && p.ops !== undefined && p.ops.length > 0) return JSON.stringify([p.kind, p.ops]);          // 2026-11-20-1000: steps renumber the bars of any head
  return p.kind === 'transform' ? JSON.stringify([p.source, p.ops.filter(isStructureOp)]) : p.kind;
}

/** 2026-11-20-1000: the Score of a phrase with step lines, tied through them (list-model seam); null = not one: the builders below answer. */
function annotateThroughSteps(path: string, note: NoteText, payload: Record<string, unknown>): ProvenanceResult | null {
  if (payload.forge_steps === undefined) return null;
  const parsed = typeof note === 'string' ? readPhraseNote(note) : null;
  return parsed && parsed.ok ? listModel.steps.annotate(phraseNoteId(path), parsed.value, payload) : null;
}

/** 2026-11-20-1000: the bars of any phrase surface that are tied through steps (the Inspector asks the list model, so lean carries none of it). */
const stepBarsPort = { role: PHRASE_BAR_ROLE, lineage: (prov: Provenance): LineageEntry[] => listModel.steps.lineageOf(prov) };

/** The map of a phrase's Score: parse the phrase the Score was rendered for, put the bar ids on the engine's MusicXML, and tie each id to the phrase, its source and its tempo. Never throws. */
function annotateForPhrase(path: string, note: NoteText, payload: Record<string, unknown>): ProvenanceResult {
  const through = annotateThroughSteps(path, note, payload);
  if (through !== null) return through;
  const none = (problem: string): ProvenanceResult => ({ payload, map: {}, problems: [problem], kitProblems: [] });
  const parsed = typeof note === 'string' ? readPhraseNote(note) : null;
  if (!parsed || parsed.ok === false) return none('the phrase could not be read');
  if (parsed.value.kind === 'transform') {                                   // 2026-11-16-1000: the bars of a transform get ids too, so they can be pinned and selected
    const transform = parsed.value;
    const count = Array.isArray(payload.bars_data) ? payload.bars_data.length : 0;
    const key = typeof payload.multi_staff_content === 'string' ? 'multi_staff_content' : typeof payload.content === 'string' ? 'content' : null;
    if (key === null || count < 1) return none('the Score payload carries no MusicXML or no bars');
    try {
      const t = annotatePhraseXml(payload[key] as string, typeof payload.kit_content === 'string' ? payload.kit_content : null, count, PHRASE_BAR_SCOPE);
      if (t.ok === false) return none(t.problems[0]);
      const out: Record<string, unknown> = { ...payload, [key]: t.multiXml };
      if (t.kitXml !== null) out.kit_content = t.kitXml;
      return { payload: out, map: transformProvenance(phraseNoteId(path), transform.source, t.bars), problems: [], kitProblems: t.kitProblems };
    } catch (e) {
      console.error('annotateForPhrase failed', e);
      return none(`the bars could not be tied to the phrase (${(e as Error)?.message ?? e})`);
    }
  }
  if (parsed.value.kind !== 'extend') return none('a mix has no bar lineage yet');
  const extend = parsed.value;
  const multiKey = typeof payload.multi_staff_content === 'string' ? 'multi_staff_content' : typeof payload.content === 'string' ? 'content' : null;
  if (multiKey === null) return none('the Score payload carries no MusicXML');
  let r;
  try {
    r = annotatePhraseXml(payload[multiKey] as string, typeof payload.kit_content === 'string' ? payload.kit_content : null, extend.bars, PHRASE_BAR_SCOPE);
  } catch (e) {
    console.error('annotateForPhrase failed', e);
    return none(`the bars could not be tied to the phrase (${(e as Error)?.message ?? e})`);
  }
  if (r.ok === false) return none(r.problems[0]);
  const next: Record<string, unknown> = { ...payload, [multiKey]: r.multiXml };
  if (r.kitXml !== null) next.kit_content = r.kitXml;
  return { payload: next, map: phraseProvenance(phraseNoteId(path), extend, r.bars), problems: [], kitProblems: r.kitProblems };
}

/** The map of a MIX's Score (M8): the bar and every hit, each tied to the two bars it was made of. Never throws. */
function annotateForMix(path: string, note: NoteText, payload: Record<string, unknown>): ProvenanceResult {
  const through = annotateThroughSteps(path, note, payload);
  if (through !== null) return through;
  const parsed = typeof note === 'string' ? readPhraseNote(note) : null;
  if (!parsed || parsed.ok === false || parsed.value.kind !== 'mix') return { payload, map: {}, problems: ['the mix could not be read'], kitProblems: [] };
  const result = annotateMixPayload(phraseNoteId(path), parsed.value, payload);
  console.info(mixTraceInspector(result.problems, result.map));          // evidence ships with the feature: a mix that cannot be inspected says why, in the console too
  return result;
}

/** The map of a MORPH's Score (M7c Phase B): every bar and every hit of every generated bar, tied to the path between the two bars. Never throws. */
function annotateForMorph(path: string, note: NoteText, payload: Record<string, unknown>): ProvenanceResult {
  const through = annotateThroughSteps(path, note, payload);
  if (through !== null) return through;
  const parsed = typeof note === 'string' ? readPhraseNote(note) : null;
  if (!parsed || parsed.ok === false || parsed.value.kind !== 'morph') return { payload, map: {}, problems: ['the morph could not be read'], kitProblems: [] };
  const result = annotateMorphPayload(phraseNoteId(path), parsed.value, payload);
  console.info(morphTraceInspector(result.problems, result.map));        // evidence ships with the feature: a morph that cannot be inspected says why, in the console too
  return result;
}


export function mountPhrase(parent: HTMLElement, ports: PhraseMountPorts): PhraseHandle {
  let current: PhraseParams | null = null;
  let last: NoteText = { unreadable: 'not read yet' };
  let seq = 0;
  let disposed = false;
  let selectedBars: ReadonlySet<number> = new Set();   // 2026-10-30-1020: the bars selected on the Score, tinted (the inspector's own repaint draws it, so a redrawn engraving has it again)
  let tintHost: HTMLElement | null = null;
  let tintRole = PHRASE_BAR_ROLE;
  let tintMap: ProvenanceMap | null = null;
  const tintedIds = (map: ProvenanceMap): string[] => Object.keys(map).filter((id) => (map[id].role === tintRole || map[id].role === PHRASE_BAR_ROLE) && typeof map[id].params.bar === 'number' && selectedBars.has(map[id].params.bar as number));
  const tintAttached = (host: HTMLElement, map: ProvenanceMap): void => { tintHost = host; tintMap = map; listModel.repair.paintNames(host, map); paintSelectionTint(host, tintedIds(map)); paintSelectionMenu(); };          // 2026-11-24-1033: paintNames (the list model's paintBarNotes): the note each bar was made from, on the measure, for the composer (`please duplicate [[bar_007]]`)
  const withTint = (inner?: (host: HTMLElement, map: ProvenanceMap, pinnedId: string | null) => void) => (host: HTMLElement, map: ProvenanceMap, pinnedId: string | null): void => {
    tintHost = host; tintMap = map;
    inner?.(host, map, pinnedId);
    listModel.repair.paintNames(host, map);
    paintSelectionTint(host, tintedIds(map));
    paintSelectionMenu();
  };
  let scoreBars: RhythmData[] | null = null;     // the bars of the Score on screen (the selection's menu: how many there are)
  let barsData: RhythmData[] | null = null;      // M9: the bars as the engine laid them out in the Score on screen (the data "Edit this bar" writes into the fork note)

  const insp = ports.inspector;
  const { path: _path, titleChanged: _titleChanged, plan, readNote: _read, writePhrase: _write, compute: _compute, inspector: _insp, structure: _structure, initial: _initial, fork: _fork, canWritePhrase: _canWrite, ...areaPorts } = ports;   // what the Score area itself takes (the rest is the phrase's)

  // 2026-11-19-0960: a note that is EMPTY (its json cache is `{}`) has no kind until its first sentence: the tab builds no inspector for it. Any other note without a kind keeps what it always had (the extend surface, disabled, with the Score saying why).
  let kind: PhraseParams['kind'] | null = ports.initial !== undefined ? (readPhraseKind(ports.initial) ?? (isEmptyNote(ports.initial) ? null : 'extend')) : 'extend';
  let area: ScoreArea | null = null;
  // 2026-10-26-1270 (M13): the bars the notes pane's note lit (kept until the next navigation)
  // 2026-11-19-0975: the note's path and name are NOT constants: the person renames a note while its tab is open (the "Note title" dialog a new phrase made from the Score's bars opens), and Obsidian keeps the tab and gives the note its new path.
  // A path read once at mount made every later `modify` of the renamed note "another note" to this tab: the Score kept what it showed until the tab was reopened. `renamed()` below moves them.
  const nameOf = (p: string): string => (p.split('/').pop() ?? p).replace(/\.md$/, '');
  let notePath = ports.path;
  let phraseName = nameOf(notePath);
  let notesLit: number[] = [];
  let shownTitle = phraseName;                    // the tab title the view last asked for: only a change is told (titleChanged)
  const noteName = (noteId: string): string => (noteId.split('/').pop() ?? noteId).replace(/\.md$/, '');
  const showLit = (bars: readonly number[]): void => { area?.lightAll(litBarIds(bars)); };
  const stopListening = ports.structure?.onNotesNavigated((path) => {
    const name = noteName(path);
    notesLit = current === null || !(path.startsWith('bars/') || path.startsWith('phrases/')) ? [] : barsContributedBy(current, name, path.startsWith('phrases/') ? phraseName : undefined);
    showLit(notesLit);
    ports.structure?.trace?.(litEvidence(path, notesLit));
  });

  // ---- 2026-11-16-1000: SELECT BARS on the Score, then act on them. The selection lives HERE (bar-selection-core.ts: the model, the words, what each action writes); the tint is paintSelectionTint, the menu is bar-selection-menu-dom.ts
  // in the Score's area. Shift-click extends, Ctrl/Cmd-click toggles, a drag is a range, Esc clears; a plain click is still the pin. Any change to the note or to the number of bars lets it go.
  // (2026-12-04-1099: the notebook below the Score, the other producer of a selection, is gone.)
  let selection: BarSelection = NO_SELECTION;
  let selMenu: SelectionMenuHandle | null = null;
  let selResize: { disconnect(): void } | null = null;                       // the Score's area changed size (a pane dragged, a narrower window): the bars moved, so does the menu
  let selNote: string | null = null;                                           // a line the menu says after its count (a refusal, "no prompt box"): gone with the next change of selection
  /** The box of the range of selected bars last touched, in the area's own coordinates (where the menu is placed), or undefined when none can be measured. */
  const selectionBox = (): { left: number; top: number; right: number; bottom: number } | undefined => {
    const run = menuRun(selection);
    if (!area || !tintHost || !tintMap || run === null) return undefined;
    const base = area.el.getBoundingClientRect();
    let box: { left: number; top: number; right: number; bottom: number } | undefined;
    for (const id of tintedIds(tintMap)) {
      const bar = tintMap[id].params.bar as number;
      if (bar < run[0] || bar > run[1]) continue;
      const el = tintHost.querySelector(`[id="${id.replace(/"/g, '')}"]`) as Element | null;
      const r = el?.getBoundingClientRect?.();
      if (!r || !(r.width > 0 && r.height > 0)) continue;
      const b = { left: r.left - base.left, top: r.top - base.top, right: r.right - base.left, bottom: r.bottom - base.top };
      box = box ? { left: Math.min(box.left, b.left), top: Math.min(box.top, b.top), right: Math.max(box.right, b.right), bottom: Math.max(box.bottom, b.bottom) } : b;
    }
    return box;
  };
  const paintSelectionMenu = (): void => {
    if (!selMenu) return;
    if (selection.bars.length === 0) { selMenu.hide(); return; }
    const total = scoreBars?.length ?? 0;
    const disabled = Object.fromEntries(SELECTION_MENU.map((m) => [m.id, disabledReason(m.id, selection, total)])) as Record<SelectionAction, string | null>;
    selMenu.show({ text: selectionText(selection), note: selNote, disabled, anchor: selectionBox() });
  };
  /** The selection is now `next` (from the Score's gestures, Esc, or a redraw that dropped bars). Tint and menu follow. */
  const setSelection = (next: BarSelection, from: 'score' | 'esc' | 'redraw'): void => {
    if (sameSelection(next, selection)) { if (next.anchor !== selection.anchor) selection = next; return; }
    selection = next; selNote = null;
    selectedBars = new Set(next.bars);
    if (tintHost && tintHost.isConnected !== false) paintSelectionTint(tintHost, tintMap ? tintedIds(tintMap) : []);
    paintSelectionMenu();
    console.info(`[forge-barsel] ${from}: ${selectionText(next)}`);
  };
  /** A menu action: plan it (bar-selection-core.ts), then APPEND the sentence to the phrase's list (a transform phrase), or make the new phrase (everything else). */
  const runSelectionAction = async (action: SelectionAction): Promise<void> => {
    const host = barSelectionHost();
    const plan = planAction(action, selection, current, phraseName, scoreBars?.length ?? 0);
    console.info(`[forge-barsel] action ${action} on ${selectionText(selection)} -> ${plan.kind}${plan.kind === 'refused' ? `: ${plan.message}` : `: ${plan.kind === 'preview' ? plan.sentence : plan.sentence}`}`);
    const say = (line: string): void => { selNote = line; paintSelectionMenu(); };
    if (plan.kind === 'refused') { say(plan.message); return; }
    if (host === null) { say('no prompt box here to show it in.'); return; }
    if (plan.kind === 'preview') {
      const done = await host.appendLine(notePath, plan.sentence);                                          // 2026-11-19-0980: the step is a LINE of the list now: added at once, one write, Cmd/Ctrl+Z in the composer takes it back
      say(done.ok ? `${done.message} (Cmd/Ctrl+Z in the composer takes it back.)` : done.message);
      return;
    }
    const made = await host.makePhrase(plan.params);
    if (made.ok === false) { say(made.message); return; }
    console.info(`[forge-barsel] new phrase ${made.path}: ${plan.sentence} (${plan.because})`);
    setSelection(NO_SELECTION, 'esc');
  };
  const onSelectionEsc = (e: Event): void => {
    const k = e as KeyboardEvent;
    if (k.key !== 'Escape' || selection.bars.length === 0) return;
    const t = k.target as HTMLElement | null;
    if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName ?? '')) return;       // the prompt box and the pickers keep their own Esc
    setSelection(NO_SELECTION, 'esc');
  };
  parent.addEventListener('keydown', onSelectionEsc);
  /** The inspector's port for selecting bars ON the Score: every phrase surface has it (2026-11-16-1000). */
  /** 2026-11-19-0992: the COPY CLICK of the three phrase inspectors. While the composer of this note says "Duplicate" (asked of the host at the click), the next plain click on a bar does not pin it: the note that made THAT bar (the rule the notes pane follows: `pinnedNoteFor`) is handed to the host, which appends its name to the composer's text and shows the preview. */
  const copyClickPort = (): ScoreInspectorPorts['copyClick'] => ({
    armed: () => barSelectionHost()?.duplicateArmed?.(notePath) === true,
    alsoPin: () => barSelectionHost()?.duplicateEmpty?.(notePath) === true,          // 2026-11-24-1034 (R2): an empty composer: the click writes `bar K` and still pins
    onBar: (e) => {
      const bar = listModel.duplicate.barNumberOf(e.prov.params, e.prov.role === MIX_BAR_ROLE || e.prov.role === MIX_HIT_ROLE);          // 2026-11-19-0996b: the bar's number in the Score now (a mix is one bar and has none: bar 1)
      const pin = pinnedNoteFor(e.prov);
      const host = barSelectionHost();
      console.info(`[forge-duplicate] copy click on ${e.id}: ${pin ? pin.noteId : 'no source note'} (bar ${bar ?? '?'})`);
      void host?.duplicateClick?.(notePath, pin ? pin.noteId : null, bar);
    },
  });
  const selectBarsPort = (): ScoreInspectorPorts['selectBars'] => ({
    onRange: (a, b) => { setSelection(barsRange(a, b), 'score'); },
    onRangeEnd: () => {},
    onShiftClick: (n) => { setSelection(extendSelection(selection, n), 'score'); },
    onToggleClick: (n) => { setSelection(toggleSelection(selection, n), 'score'); },
  });
  const build = (k: PhraseParams['kind'] | null): void => {
    kind = k;
    tintRole = k === 'morph' ? MORPH_BAR_ROLE : k === 'mix' ? MIX_BAR_ROLE : PHRASE_BAR_ROLE;
    const inspectorPorts: ScoreInspectorPorts | undefined = insp && (k === 'extend' || k === 'transform') ? {
      noteId: phraseNoteId(notePath),
      openNote: insp.openNote,
      onPinned: (e) => { insp.onPin?.(e ? pinnedNoteFor(e.prov) : null); },
      annotate: (note, payload) => { barsData = Array.isArray(payload.bars_data) ? (payload.bars_data as RhythmData[]) : null; return annotateForPhrase(notePath, note as NoteText, payload); },
      onAction: ports.fork ? (action) => { void runForkAction(action); } : undefined,
      lineage: phraseLineageOf,
      hint: PHRASE_INSPECTOR_HINT,
      enlargeTargets: null,                          // no hit rectangle: it would sit over the noteheads and take the Score's click; a click on any drawn part of a bar (a notehead, a staff line) selects the BAR
      pointRoles: [PHRASE_BAR_ROLE],                 // 1100: ... and so does a click on the UNPAINTED part of a bar (empty staff, just off a small notehead): the bar's box decides
      trace: (line) => { console.info(line); },
      pinLabel: (id, prov) => (typeof prov.params.bar === 'number' ? `bar ${prov.params.bar}` : id),
      previewOnHover: true,
      releaseOnEscapeFrom: parent,                   // 2026-10-29-0900 (c): Esc from anywhere in the tab lets go too (phrase surfaces only: P3)
      keepPinOnControls: true,                       // 2026-10-26-1800: the Score's player and zoom buttons do not release the pin (phrase surfaces only: P3)
      band: true,                                    // 2300: the class recolour alone was not visible in the real Obsidian; the band does not depend on the stylesheet or the theme
      kitNote: 'Kit view: not mapped for this phrase (use the multi-staff view to inspect).',
      decorate: withTint(),                          // 2026-10-30-1020: the selected bars are tinted on the Score ...
      attached: tintAttached,                        // ... from the moment a Score is shown, not from the first hover
      copyClick: copyClickPort(),
      stepBars: stepBarsPort,
      selectBars: selectBarsPort(),                  // 2026-10-30-1020: a drag across bars selects them, a Shift-click extends, a Ctrl/Cmd-click toggles
    } : insp && k === 'mix' ? {
      // M8: the mix's one bar and each of its hits, tied to the two bars they came from. Clicking a notehead pins THAT hit, clicking the staff the bar; a redraw (the Weight slider) keeps the pin; the
      // pinned bar's noteheads are painted by parent. No source link (the extend's); arrows have nowhere to go.
      noteId: phraseNoteId(notePath),
      openNote: insp.openNote,
      onPinned: (e) => { insp.onPin?.(e ? pinnedNoteFor(e.prov) : null); },
      annotate: (note, payload) => annotateForMix(notePath, note as NoteText, payload),
      lineage: mixLineageOf,
      hint: MIX_INSPECTOR_HINT,
      order: () => [],
      keepPin: true,
      previewOnHover: true,
      releaseOnEscapeFrom: parent,                   // 2026-10-29-0900 (c): Esc from anywhere in the tab lets go too (phrase surfaces only: P3)
      keepPinOnControls: true,                       // 2026-10-26-1800: the Score's player and zoom buttons do not release the pin (phrase surfaces only: P3)
      enlargeIds: (map) => Object.keys(map).filter((id) => map[id].role === MIX_HIT_ROLE),
      pointRoles: [MIX_BAR_ROLE],                    // 1100: a click on the empty staff shows the bar's stack (a note, drawn or enlarged, still pins itself first)
      trace: (line) => { console.info(line); },
      pinLabel: (id, prov) => (prov.role === MIX_BAR_ROLE ? 'bar 1' : id),
      decorate: withTint(paintMixHits),
      attached: tintAttached,
      copyClick: copyClickPort(),
      stepBars: stepBarsPort,
      selectBars: selectBarsPort(),
      kitNote: 'Kit view: not mapped for this mix (use the multi-staff view to inspect).',
    } : insp && k === 'morph' ? {
      // M7c Phase B: every bar of the path and each of its hits, tied to the two bars and the single-hit changes between them. Clicking a notehead pins THAT hit, a click anywhere else in a bar pins the BAR; arrows walk the
      // bars; a redraw (a control moved) keeps the pin; the pinned bar's noteheads are painted by where the hit came from. "Edit this bar" forks a bar exactly as an extend's. No source link.
      noteId: phraseNoteId(notePath),
      openNote: insp.openNote,
      onPinned: (e) => { insp.onPin?.(e ? pinnedNoteFor(e.prov) : null); },
      annotate: (note, payload) => { barsData = Array.isArray(payload.bars_data) ? (payload.bars_data as RhythmData[]) : null; return annotateForMorph(notePath, note as NoteText, payload); },
      onAction: ports.fork ? (action) => { void runForkAction(action); } : undefined,
      lineage: morphLineageOf,
      hint: MORPH_INSPECTOR_HINT,
      order: (map) => Object.keys(map).filter((id) => map[id].role === MORPH_BAR_ROLE).sort((x, y) => Number(map[x].params.bar) - Number(map[y].params.bar)),
      keepPin: true,
      previewOnHover: true,
      releaseOnEscapeFrom: parent,                   // 2026-10-29-0900 (c): Esc from anywhere in the tab lets go too (phrase surfaces only: P3)
      keepPinOnControls: true,                       // 2026-10-26-1800: the Score's player and zoom buttons do not release the pin (phrase surfaces only: P3)
      enlargeIds: (map) => Object.keys(map).filter((id) => map[id].role === MORPH_HIT_ROLE),
      pointRoles: [MORPH_BAR_ROLE],                  // a click anywhere inside a bar's box pins it (Iteration 123)
      trace: (line) => { console.info(line); },
      pinLabel: (id, prov) => (prov.role === MORPH_BAR_ROLE ? `bar ${String(prov.params.bar)}` : `bar ${String(prov.params.bar)}, ${String(prov.params.channel)} step ${Number(prov.params.step) + 1}`),
      decorate: withTint(paintMorphHits),
      attached: tintAttached,
      copyClick: copyClickPort(),
      stepBars: stepBarsPort,
      selectBars: selectBarsPort(),
      kitNote: 'Kit view: not mapped for this morph (use the multi-staff view to inspect).',
    } : undefined;
    area = attachScoreArea(parent, plan, {
      ...areaPorts,
      first: true,                                                                              // 2026-11-03-1155-93 (R6): the Score is the first thing in the tab
      inspector: inspectorPorts,
      debounceMs: k === 'mix' || k === 'morph' ? MIX_SCORE_DEBOUNCE_MS : undefined,           // a mix and a morph are dragged (sliders): the first change draws at once, later ones collapse into one draw
      produce: async (note, title) => {
        const base = { readNote: ports.readNote, compute: ports.compute, ...(ports.runCustom ? { runCustom: ports.runCustom } : {}) };
        const deps = ports.computeArrangement && ports.computeComposition ? phraseDepsWithSources(base, { computeArrangement: ports.computeArrangement, computeComposition: ports.computeComposition }) : ports.computeArrangement ? phraseDepsWithArrangements(base, ports.computeArrangement) : base;
        const out = await producePhraseNote(deps, note as NoteText, title);
        if (out.kind === 'score' && !disposed) {
          const bars = barsOfPayload(out.payload);
          if (bars !== null) { scoreBars = bars; setSelection(limitTo(selection, bars.length), 'redraw'); }          // 2026-11-24-1031: a melody bar has no channel rows
        }
        return out;
      },
    });
    if (area && inspectorPorts) {                                                                // 2026-11-16-1000: the floating menu (only where there is an inspector: the lean edition's one line is what it was) of a selection lives in the Score's area (positioned over it), outside the engraving's own element
      const view = area.el.ownerDocument.defaultView;
      const position = view?.getComputedStyle?.(area.el)?.position;
      if (!position || position === 'static') area.el.style.position = 'relative';
      selMenu = mountSelectionMenu(area.el, { onAction: (a) => { void runSelectionAction(a); }, onClear: () => { setSelection(NO_SELECTION, 'esc'); } });
      const RO = (view as unknown as { ResizeObserver?: new (cb: () => void) => { observe(el: Element): void; disconnect(): void } } | null)?.ResizeObserver;
      if (RO) { const ro = new RO(() => { paintSelectionMenu(); }); ro.observe(area.el); selResize = ro; }
      paintSelectionMenu();
    }
  };
  const teardown = (): void => {
    area?.dispose();
    area = null;
    selResize?.disconnect(); selResize = null;
    selMenu?.dispose(); selMenu = null; selection = NO_SELECTION; selNote = null;
    selectedBars = new Set(); tintHost = null; tintMap = null;
  };
  build(kind);

  const readText = async (): Promise<NoteText> => {
    try { return await ports.readNote(notePath); } catch (e) { return { unreadable: (e as Error)?.message ?? String(e) }; }
  };
  const apply = (text: NoteText): void => {
    last = text;
    const parsed = typeof text === 'string' ? readPhraseNote(text) : null;
    // 2026-10-26-1100: a phrase refused ONLY because a fork lies past Bars is still the phrase on screen without that fork (the title, the selection, "Edit this bar" read it); the Score says why it is not drawn.
    const salvage = parsed && parsed.ok === false && typeof text === 'string' ? salvageOverrideRefusal(text) : null;
    const before = numberingKey(current);
    current = parsed && parsed.ok ? parsed.value : salvage ? salvage.keep : null;
    if (selection.bars.length > 0 && numberingKey(current) !== before) setSelection(NO_SELECTION, 'redraw');          // 2026-11-16-1000: the bars were renumbered (a Keep / Delete / Copy / Move applied, another source): the numbers of a selection mean other bars now. A change that keeps the numbers (a Thin out, a tempo) keeps the selection
    const title = phraseTabTitle(phraseName, current);
    if (title !== shownTitle) { shownTitle = title; ports.titleChanged?.(); }
    // The surface follows what the note SAYS it is, even when the rest of it is wrong (a mix with weight 3 still gets the mix inspector, and the Score says what is wrong).
    const says = typeof text === 'string' ? readPhraseKind(text) : null;
    if (says !== null && says !== kind) { teardown(); build(says); }
  };

  /** M9: "Edit this bar" / "Revert to generated" pressed on the pinned bar of an extend phrase (M7c Phase B: or of a morph). The vault is the `fork` port; the phrase write and the opener are the tab's own. */
  async function runForkAction(action: { id: 'fork' | 'revert'; barNumber: number }): Promise<void> {
    if (!current || (current.kind !== 'extend' && current.kind !== 'morph') || !ports.fork || !insp) return;
    const f = ports.fork;
    const forkPorts: ForkPorts<unknown> = { ...f, canWrite: ports.canWritePhrase, writePhrase: (p) => ports.writePhrase(p), open: (id) => insp.openNote(id), trace: (line) => console.info(line) };
    if (action.id === 'revert') {
      const r = await revertThisBar(forkPorts, { params: current, barNumber: action.barNumber });
      if (r.ok) current = r.params;                                          // the vault's modify event for this write brings the Score
      return;
    }
    if (current.kind === 'extend' && current.style === 'repeat') { f.notify('Edit this bar: that button copies a bar of beats. For a melody phrase make a melody bar (New melody bar), say its notes, then say "Bar N is replaced by [[bar_NNN]]."'); return; }          // 2026-11-24-1031
    const data = barsData?.[action.barNumber - 1];
    if (!data) { f.notify(`Edit this bar: the Score has no data for bar ${action.barNumber} yet (wait for it to draw).`); return; }
    const r = await editThisBar(forkPorts, { params: current, barNumber: action.barNumber, phraseNoteId: phraseNoteId(notePath), barData: data });
    if (r.ok) current = r.params;
  }

  const load = async (): Promise<void> => {
    const mine = ++seq;
    const text = await readText();
    if (disposed || mine !== seq) return;
    apply(text);
    area?.showNow(text);
  };
  return {
    kind: () => kind,
    params: () => current,
    load,
    async renamed(path) {
      if (disposed || path === notePath) return;
      notePath = path; phraseName = nameOf(path); shownTitle = '';          // the next read tells the tab its title again (the leaf's header is asked to read it)
      teardown(); build(kind);                                              // the Score area and the inspector were made with the old path (the ids of the bars name the note): made again for the new one
      await load();
    },
    noteModified(path) {
      if (disposed) return;
      if (path === notePath) {
        const mine = ++seq;
        void readText().then((text) => {
          if (disposed || mine !== seq) return;
          apply(text);
          area?.update(text);
        });
        return;
      }
      // the notes this phrase is made of: a mix's two bars; an extend's source bar and (M9) every fork note named in its overrides
      const made = current === null ? [] : current.kind === 'transform' ? [`${current.source}.md`, ...Object.values(current.overrides ?? {}).map((id) => `${id}.md`)] : current.kind === 'mix' ? [phraseSourcePath(current.a), phraseSourcePath(current.b)] : current.kind === 'morph' ? [phraseSourcePath(current.a), phraseSourcePath(current.b), ...Object.values(current.overrides ?? {}).map((id) => `${id}.md`)] : [phraseSourcePath(current.source), ...Object.values(current.overrides ?? {}).map((id) => `${id}.md`)];
      if (made.includes(path)) area?.update(last);                       // a bar this phrase is made of changed: the Score is read fresh by the next render
    },
    dispose() {
      disposed = true;
      stopListening?.();
      parent.removeEventListener('keydown', onSelectionEsc);
      teardown();
    },
  };
}
