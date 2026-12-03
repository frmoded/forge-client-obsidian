// 2026-11-20-1003 (THE SENTENCE SERVICE AS THE FLUENT FRONT END) - the pure core (no obsidian, no DOM, no network). The GRAMMAR stays the canonical language: the service is asked, for what the grammar cannot read, to
// answer in CANONICAL SENTENCES (lines), or with ONE short clarifying question. This file builds the extra request fields and reads such an answer; the controller checks every line with the grammar (the `check` callback)
// before anything is shown, so a line the grammar refuses is dropped and said, never applied. An answer that has neither `lines` nor `question` (an older service: it answers the old `plan`) is LEGACY: the caller reads it as
// it always did. Nothing here sends vault text beyond what the request lists: the grammar table, the note's own lines, the Score's bar count and numbers, and the previous question.
/** 2026-11-19-0997: this core is the LIST MODEL's (music-composer code, reached only through src/list-model-selected.ts); the music edition's list-model.full.ts lists this string in `cores`, scripts/build-main.test.mjs greps the lean bundle for it. */
export const LIST_MODEL_SENTINEL_SERVICE_LINES_CORE = 'forge-list-model-core:service-lines-core';
import { VERBS } from './phrase-grammar-core.ts';
import { BAR_FORMS } from './bar-grammar-core.ts';
import { buildPlanRequest, planTransportRefusal } from './sentence-plan-core.ts';
import { drawSeeds, planAppend, type ReplayCtx } from './sentence-list-core.ts';
import { listOfNote } from './sentence-list-note-core.ts';
import { drawnBarNames } from './did-you-mean-core.ts';
import { answerVersion, versionAtLeast } from './notebook-request-core.ts';
import { shortenChains } from './move-chain-simplify-core.ts';
import type { GrammarParams, GrammarVault } from './phrase-grammar-core.ts';

export type LinesFamily = 'phrase' | 'arrangement' | 'composition' | 'bar';
/** The most lines taken from one answer, the longest line, the longest question, the largest answer (its json), and the caps on what the request carries. */
export const LINES_MAX = 12, LINE_MAX = 300, QUESTION_MAX = 300, ANSWER_MAX = 4000, REQUEST_LINES_MAX = 60, REQUEST_BARS_MAX = 200;
/** The version of the service that answers in lines (the proposal in the 1003 FEEDBACK). */
export const LINES_SERVICE_VERSION = '0.2.49';
/** 2026-11-28-1055: the first service that knows `mode: "script"` (it holds the grammar card; the request carries data only). */
export const SCRIPT_SERVICE_VERSION = '0.3.0';
/** 2026-11-28-1055: the largest script answer (its json without `simulated_order`, which is checked by itself), a gap's texts and closest lines, the longest name (of a model, a card, a replacing bar) and the longest order kept. */
export const SCRIPT_ANSWER_MAX = 8000, GAP_TEXT_MAX = 300, GAP_CLOSEST_MAX = 5, NAME_MAX = 100, ORDER_MAX = 400;

export const LINES_INSTRUCTION = 'Answer only with canonical sentences from the grammar table, one per line, that do what the request says to this note; or, when the request is unclear, answer with ONE short clarifying question and no sentences.';

/** The verbs of the grammar a family can say (generated from VERBS: a verb with a kind belongs to that kind's family; the rest are listed by name, and a test fails when a new verb belongs to no family). */
const PHRASE_KINDS = new Set(['extend', 'mix', 'morph', 'transform']);
const PHRASE_VERBS = new Set(['thin out', 'double up', 'keep', 'delete', 'copy', 'copy to a place', 'move', 'move to a place', 'bar replaced', 'threshold', 'ghost notes', 'make it']);
const ARRANGEMENT_VERBS = new Set(['volume', 'mute', 'only', 'together']);
const COMPOSITION_VERBS = new Set(['then play', 'repeat that']);
const inFamily = (f: Exclude<LinesFamily, 'bar'>, v: (typeof VERBS)[number]): boolean => f === 'phrase' ? (v.kind !== null && PHRASE_KINDS.has(v.kind)) || PHRASE_VERBS.has(v.verb)
  : f === 'arrangement' ? v.kind === 'arrangement' || ARRANGEMENT_VERBS.has(v.verb)
  : v.kind === 'composition' || COMPOSITION_VERBS.has(v.verb);

/** `verb: example` rows for the family; a bar's rows are the bar grammar's own forms. */
export function grammarTable(family: LinesFamily): string[] {
  if (family === 'bar') return BAR_FORMS.map((form) => `bar: ${form}`);
  return VERBS.filter((v) => inFamily(family, v)).map((v) => `${v.verb}: ${v.example}`);
}

export interface LinesFields {
  mode: 'lines'; note_kind: LinesFamily; grammar: string[]; list: string[]; bar_count: number | null; bar_numbers: number[]; instruction: string;
  /** 2026-11-24-1033: the note each drawn bar was made from (`bar_007`), one per `bar_numbers`; ABSENT when the Score does not say (an older service ignores it) */
  bar_names?: string[];
  previous?: { sentence: string; question: string };
}
/** The fields ADDED to a plan request. `barCount` null = the Score is not drawn (no numbers). */
export function linesRequestFields(input: { family: LinesFamily; list: readonly string[]; barCount: number | null; previous?: { sentence: string; question: string }; barNames?: readonly string[] | null }): LinesFields {
  const list = input.list.slice(0, REQUEST_LINES_MAX).map((l) => l.slice(0, LINE_MAX));
  const n = input.barCount !== null && Number.isFinite(input.barCount) ? Math.max(0, Math.floor(input.barCount)) : 0;
  const numbers = Array.from({ length: Math.min(n, REQUEST_BARS_MAX) }, (_, i) => i + 1), names = input.barNames;
  return {
    mode: 'lines', note_kind: input.family, grammar: grammarTable(input.family), list, bar_count: input.barCount, bar_numbers: numbers, instruction: LINES_INSTRUCTION,
    ...(input.family === 'phrase' && names !== undefined && names !== null && names.length > 0 && names.length === numbers.length ? { bar_names: [...names] } : {}),          // 2026-11-24-1033: only when the Score names EVERY drawn bar (same length as bar_numbers); never a guess
    ...(input.previous !== undefined ? { previous: { sentence: input.previous.sentence, question: input.previous.question } } : {}),
  };
}

// ---- the answer ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

export type LinesRead =
  | { kind: 'legacy' }
  | { kind: 'lines'; lines: string[]; dropped: Array<{ line: string; why: string }> }
  | { kind: 'question'; question: string }
  /** `status` (askLinesBar only): the HTTP status of an answer that was refused for its transport (0 = unreachable); absent = the service answered and refused. */
  | { kind: 'refused'; message: string; status?: number };

/** What the grammar says of the next line, given the lines accepted so far: null = it reads it, else the reason. */
export type LineCheck = (accepted: readonly string[], line: string) => Promise<string | null>;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
// control characters and the characters of markup, code and escapes: a sentence of the grammar has none of them (links are `[[ ]]`, which stay)
// eslint-disable-next-line no-control-regex
const UNSAFE = /[\u0000-\u001f\u007f<>`{}\\]/;
const UNSAFE_ALL = new RegExp(UNSAFE.source, 'g');          // for SHOWING a dropped line: every such character becomes a space

const REASON_MAX = 240;
/** 2026-11-23-1018: the service's own words, made safe to show: markup, code and control characters become spaces, one line, capped. */
const plainReason = (v: unknown, max = REASON_MAX): string => (typeof v === 'string' ? v.replace(UNSAFE_ALL, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '');
const NO_REASON = 'The service refused without saying why. Try saying it differently.';
const TOO_LONG = 'The service\'s answer was too long to trust; nothing was used.';
const NOT_A_LIST = 'The service\'s answer could not be read: its lines were not a list.';
const NO_LINES = 'The service gave no lines.';
const sizeOf = (v: unknown): number => { try { return JSON.stringify(v).length; } catch { return Number.POSITIVE_INFINITY; } };

type Dropped = Array<{ line: string; why: string }>;
/** Each line of an answer, in order: what is not a sentence at all is left out, the rest is the grammar's to accept (`check`), one after the other. Shared by both modes. */
async function checkedLines(raw: readonly unknown[], check: LineCheck): Promise<{ lines: string[]; dropped: Dropped }> {
  const lines: string[] = [], dropped: Dropped = [];
  for (const item of raw) {
    if (typeof item !== 'string') { dropped.push({ line: String(typeof item === 'object' ? JSON.stringify(item) : item).slice(0, 80), why: 'it was not text' }); continue; }
    const line = item.trim();
    if (lines.length >= LINES_MAX) { dropped.push({ line, why: `more than ${LINES_MAX} lines` }); continue; }
    if (line === '') { dropped.push({ line, why: 'it was empty' }); continue; }
    if (item.length > LINE_MAX) { dropped.push({ line: `${line.slice(0, 60)}…`, why: 'it is too long' }); continue; }
    if (UNSAFE.test(item)) { dropped.push({ line: line.replace(UNSAFE_ALL, ' ').slice(0, 80), why: 'it has markup or control characters' }); continue; }
    let why: string | null;
    try { why = await check(lines, line); } catch { why = 'the line could not be checked'; }
    if (why !== null) dropped.push({ line, why }); else lines.push(line);
  }
  return { lines, dropped };
}
const questionOf = (q: unknown): LinesRead => (typeof q !== 'string' || q.trim() === '' || q.length > QUESTION_MAX || UNSAFE.test(q)
  ? { kind: 'refused', message: 'The service asked a question I could not use. Try saying it differently.' } : { kind: 'question', question: q.trim() });
const noUsableLine = (dropped: Dropped): LinesRead => ({ kind: 'refused', message: `The service answered, but I could not use any line of it: ${dropped.slice(0, 3).map((d) => `"${d.line}" (${d.why})`).join('; ')}.` });

export async function readLinesAnswer(res: { status: number; json: unknown }, check: LineCheck): Promise<LinesRead> {
  if (res.status !== 200 || !isObj(res.json)) return { kind: 'legacy' };
  const json = res.json;
  if (!('lines' in json) && !('question' in json)) return { kind: 'legacy' };
  // 2026-11-23-1018: the service answers EVERY failure as { ok: false, error: <reason>, lines: null, question: null }: its reason is what the driver is told (it used to be read as "lines were not a list")
  if (json.ok === false) { const why = plainReason(json.error); return { kind: 'refused', message: why !== '' ? why : NO_REASON }; }
  if (sizeOf(json) > ANSWER_MAX) return { kind: 'refused', message: TOO_LONG };
  const raw = json.lines;
  if (raw !== undefined && raw !== null && !Array.isArray(raw)) return { kind: 'refused', message: NOT_A_LIST };
  if (raw === null && (json.question === undefined || json.question === null)) return { kind: 'refused', message: NO_LINES };          // 2026-11-23-1018: ok with neither lines nor a question
  const { lines, dropped } = await checkedLines((raw ?? []) as unknown[], check);
  if (lines.length > 0) return { kind: 'lines', lines, dropped };
  return 'question' in json ? questionOf(json.question) : noUsableLine(dropped);
}

// ---- 2026-11-28-1055: SCRIPT MODE (prompt stack stage 4B): the card is held by the service; the request is data only; the reply is exactly one of lines / question / error / gap -----------------------------------------------------------------

/** What the grammar cannot say, and what it could learn to say: shown (the closest lines) and kept for review (all of it). Never applied. */
export interface Gap { wanted: string; closest: string[]; proposed: string }
/** Who wrote an answer of lines: kept on the group it becomes. */
export interface Provenance { model?: string; card?: string }
/** The service's own order of the bars after its lines (a bar by its position as drawn now, a replacing bar by its name), for the `count` bars that were drawn when it was asked. */
export interface ServedOrder { count: number; order: Array<number | string> }
export type GapRead = { kind: 'gap'; gap: Gap; message: string };
export type ScriptRead = Exclude<LinesRead, { kind: 'lines' }> | (Extract<LinesRead, { kind: 'lines' }> & { by: Provenance; order: ServedOrder['order'] | null }) | GapRead;

export const UNUSABLE_ANSWER = 'The service\'s answer could not be read.';
export const GAP_SAID = 'This cannot be said yet.';
const gapMessage = (g: Gap): string => (g.closest.length === 0 ? GAP_SAID : `${GAP_SAID} Closest lines: ${g.closest.map((l) => `"${l}"`).join(', ')}`);

function gapOf(v: unknown): Gap | null {
  if (!isObj(v) || (v.closest !== undefined && v.closest !== null && !Array.isArray(v.closest))) return null;
  const wanted = plainReason(v.wanted, GAP_TEXT_MAX), proposed = plainReason(v.proposed, GAP_TEXT_MAX);
  if (wanted === '' || proposed === '') return null;
  return { wanted, proposed, closest: ((v.closest ?? []) as unknown[]).map((l) => plainReason(l, GAP_TEXT_MAX)).filter((l) => l !== '').slice(0, GAP_CLOSEST_MAX) };
}
const orderOf = (v: unknown): ServedOrder['order'] | null => (Array.isArray(v) && v.length > 0 && v.length <= ORDER_MAX
  && v.every((x) => (typeof x === 'number' ? Number.isInteger(x) && x > 0 : typeof x === 'string' && x.trim() !== '' && x.length <= NAME_MAX && !UNSAFE.test(x))) ? v as ServedOrder['order'] : null);
const nameOf = (v: unknown): string | undefined => (typeof v === 'string' && v.length <= NAME_MAX && /^[A-Za-z0-9._:-]+$/.test(v) ? v : undefined);

export async function readScriptAnswer(res: { status: number; json: unknown }, check: LineCheck): Promise<ScriptRead> {
  if (res.status !== 200 || !isObj(res.json)) return { kind: 'legacy' };          // transport trouble: said as it always was
  const json = res.json, unusable: ScriptRead = { kind: 'refused', message: UNUSABLE_ANSWER };
  if (sizeOf({ ...json, simulated_order: null }) > SCRIPT_ANSWER_MAX) return { kind: 'refused', message: TOO_LONG };
  const said = (['lines', 'question', 'error', 'gap'] as const).filter((k) => json[k] !== undefined && json[k] !== null);
  if (said.length !== 1) return unusable;
  if (said[0] === 'error') return { kind: 'refused', message: plainReason(json.error) || NO_REASON };
  if (json.ok !== true) return unusable;
  if (said[0] === 'question') return questionOf(json.question) as ScriptRead;
  if (said[0] === 'gap') { const gap = gapOf(json.gap); return gap === null ? unusable : { kind: 'gap', gap, message: gapMessage(gap) }; }
  if (!Array.isArray(json.lines)) return { kind: 'refused', message: NOT_A_LIST };
  if (json.lines.length === 0) return { kind: 'refused', message: NO_LINES };
  const { lines, dropped } = await checkedLines(json.lines, check);
  if (lines.length === 0) return noUsableLine(dropped) as ScriptRead;
  const model = nameOf(json.model), card = nameOf(json.card_version);
  return { kind: 'lines', lines, dropped, by: { ...(model !== undefined ? { model } : {}), ...(card !== undefined ? { card } : {}) }, order: dropped.length === 0 ? orderOf(json.simulated_order) : null };          // (a dropped line: the service's order is of lines that will not be applied)
}

/** The script request: the plan payload's sentence (and own key, and, for an arrangement or a composition, the vault's names of that kind) with the note's state. No grammar table, no instruction: the card is the service's. */
export function scriptRequest(payload: unknown, input: Parameters<typeof linesRequestFields>[0]): Record<string, unknown> {
  const p = payload as { sentence?: string; user_anthropic_key?: string; kits?: string[]; phrases?: string[]; arrangements?: string[]; compositions?: string[] };
  const f = linesRequestFields(input);
  const names = input.family === 'arrangement' ? { kits: p.kits ?? [], phrases: p.phrases ?? [] } : input.family === 'composition' ? { phrases: p.phrases ?? [], arrangements: p.arrangements ?? [], compositions: p.compositions ?? [] } : {};
  return {
    mode: 'script', note_kind: f.note_kind, sentence: p.sentence, list: f.list, bar_count: f.bar_count, bar_numbers: f.bar_numbers, ...(f.bar_names !== undefined ? { bar_names: f.bar_names } : {}), ...(f.previous !== undefined ? { previous: f.previous } : {}), ...names,
    ...(p.user_anthropic_key ? { user_anthropic_key: p.user_anthropic_key } : {}),
  };
}

/** How the script mode is asked; ABSENT = the setting `Ask the service in script mode` is off. */
export interface ScriptWay {
  /** The session's memory: true once the service showed it does not know the script mode. */
  memo: { old: boolean };
  /** The version /health reports, asked only when an answer does not say one. */
  version?(): Promise<string | null>;
  /** The person has left this sentence (Esc, Detach): nothing more is sent for it. */
  stop?(): boolean;
  trace?(line: string): void;
}
/** Is this the answer of a service that does not know the script mode? A 422 that names `mode`, or a version below 0.3.0 (the answer's own; else /health's). A version nobody can read is not "old"; transport trouble never is. */
async function fromOldService(res: Res, way: ScriptWay): Promise<boolean> {
  if (res.status !== 200 && res.status !== 422) return false;
  const detail = isObj(res.json) ? res.json.detail : undefined;
  if (res.status === 422 && Array.isArray(detail) && detail.some((d) => isObj(d) && Array.isArray(d.loc) && d.loc[d.loc.length - 1] === 'mode')) return true;
  let version = isObj(res.json) ? answerVersion(res.json) : null;
  if (version === null && way.version !== undefined) { try { version = await way.version(); } catch { version = null; } }
  return versionAtLeast(version, SCRIPT_SERVICE_VERSION) === false;
}
/** ONE sentence asked: in script mode when that way is given and the service is not known to be old; else (and, once, when it turns out to be old) in lines mode, the request as it always was. `script` says how to read the answer. */
export async function askScriptOrLines(askPlan: (payload: unknown) => Promise<Res>, payload: unknown, input: Parameters<typeof linesRequestFields>[0], way: ScriptWay | undefined): Promise<{ script: boolean; res: Res }> {
  if (way !== undefined && !way.memo.old) {
    const res = await askPlan(scriptRequest(payload, input));
    if (!(await fromOldService(res, way))) return { script: true, res };
    way.memo.old = true; way.trace?.(`the service does not know script mode (it needs ${SCRIPT_SERVICE_VERSION}): asking in lines mode for the rest of this session`);
    if (way.stop?.() === true) return { script: true, res };
  }
  return { script: false, res: await askPlan({ ...(payload as object), ...linesRequestFields(input) }) };
}

export const SCRIPT_SETTING_NAME = 'Ask the service in script mode';
const SCRIPT_SETTING_DESC = 'On (default): a sentence the grammar cannot read goes to the sentence service in its script mode: the sentence, the note\'s own lines, the bar count and the bar names (for an arrangement or a composition, the names of the notes it may use); the service holds the grammar. A service that does not know this mode is asked the old way. Off: asked the old way, with the grammar table in the request.';
interface Toggle { setValue(v: boolean): Toggle; onChange(fn: (v: boolean) => Promise<void>): unknown }
interface Row { setName(name: string): Row; setDesc(desc: string): Row; addToggle(build: (toggle: Toggle) => unknown): unknown }
/** The settings page's row (the page hands in Obsidian's own `Setting`: no `obsidian` import here). */
export function scriptSettingRow(row: () => unknown, plugin: { settings: { askServiceInScriptMode: boolean }; saveSettings(): Promise<void> }): void {
  (row() as Row).setName(SCRIPT_SETTING_NAME).setDesc(SCRIPT_SETTING_DESC).addToggle((toggle) => toggle.setValue(plugin.settings.askServiceInScriptMode).onChange(async (value) => { plugin.settings.askServiceInScriptMode = value; await plugin.saveSettings(); }));
}

// ---- asking (the controller's side, moved here so the lean edition carries none of it) ---------------------------------------------------------------------------------------------------------

type Res = { status: number; json: unknown };
export interface AskLinesIo<T> {
  payload: unknown; askPlan(payload: unknown): Promise<Res>;
  /** Only a sentence typed in the composer is asked in lines mode (or script mode); a hand-edited Description (no composer) is asked the old way. */
  fromBox: boolean; family: LinesFamily; previous: { sentence: string; question: string } | undefined;
  /** 2026-11-28-1055: absent = the setting is off: lines mode, as before. */
  script?: ScriptWay;
  readNote(): Promise<string>;
  /** The note's pane (its Score is counted for the bar numbers), the vault's names and the replay context: what the grammar needs to check a line. */
  pane: HTMLElement | undefined; vault: GrammarVault; ctx: ReplayCtx; draw(): number;
  /** The old answer (a plan), read as it always was. */
  legacy(res: Res): Promise<T>;
}
/** An answer of lines is the plan itself (`params` of the replay, the seeded `lines`); a question or a gap rides on a refusal. `by` and `served`: of a script answer only. */
export type LinesOutcome = { ok: true; params: GrammarParams; lines: string[]; droppedNotice?: string; by?: Provenance; served?: ServedOrder; /** 2026-12-03-1096: the answer had this many lines before a chain of moves was written as one Reverse or Swap */ shortened?: { from: number }; /** 2026-12-03-1096: why a run of moves was kept long (for the log) */ kept?: string[] } | { ok: false; message: string; question?: string; gap?: Gap };

/** What was left out of an answer, in one muted sentence. */
export const droppedNoticeOf = (dropped: ReadonlyArray<{ line: string; why: string }>): string => `Left out of the service's answer: ${dropped.map((d) => `"${d.line}" (${d.why})`).join('; ')}.`;

/** Ask the service for a list note's sentence: with the lines fields when it is typed in the composer, then read the answer (lines checked by the grammar, a question, or the old plan = legacy). */
export async function askLinesNote<T>(io: AskLinesIo<T>): Promise<T | LinesOutcome> {
  if (!io.fromBox || io.family === 'bar') return io.legacy(await io.askPlan(io.payload));
  const family = io.family;
  const base = listOfNote(await io.readNote().catch(() => ''), family, io.vault).list;
  const host = io.pane?.querySelector('.forge-rhythm-score-host');
  const drawn = host === null || host === undefined ? 0 : host.querySelectorAll('g.measure').length;
  const asked = await askScriptOrLines(io.askPlan, io.payload, { family, list: base, barCount: drawn > 0 ? drawn : null, barNames: drawnBarNames(io.pane), ...(io.previous !== undefined ? { previous: io.previous } : {}) }, io.script), res = asked.res;
  const planOf = async (acc: readonly string[], draw: () => number) => { const seeded = drawSeeds([...acc], family, draw); return { seeded, plan: await planAppend(base, family, seeded, io.ctx) }; };
  const lr: ScriptRead | LinesRead = await (asked.script ? readScriptAnswer : readLinesAnswer)(res, async (acc, line) => { const p = (await planOf([...acc, line], io.draw)).plan; return p.ok === false ? p.message : null; });
  if (lr.kind === 'legacy') return io.legacy(res);
  if (lr.kind === 'refused') return { ok: false, message: lr.message };
  if (lr.kind === 'question') return { ok: false, message: lr.question, question: lr.question };
  if (lr.kind === 'gap') return { ok: false, message: lr.message, gap: lr.gap };
  const long = await planOf(lr.lines, io.draw);
  if (long.plan.ok === false) return { ok: false, message: long.plan.message };
  // 2026-12-03-1096: a model's chain of moves that reverses a range or exchanges two bars is written as ONE line (move-chain-simplify-core.ts); the short list must read as well as the long one, else the long one stays
  const sentence = typeof (io.payload as { sentence?: unknown })?.sentence === 'string' ? (io.payload as { sentence: string }).sentence : '';
  const sh = family === 'phrase' ? shortenChains(long.seeded, { barCount: drawn > 0 ? drawn : null, words: sentence }) : { lines: long.seeded, kept: [] };
  const shorter = sh.lines.length < long.seeded.length ? await planAppend(base, family, sh.lines, io.ctx) : null;
  const useShort = shorter !== null && shorter.ok === true && shorter.replay.params !== null;
  const seeded = useShort ? sh.lines : long.seeded, plan = useShort ? shorter : long.plan;
  const kept = shorter !== null && !useShort ? [...sh.kept, 'the short lines do not read as the note\'s lines'] : sh.kept;
  if (plan.replay.params === null) return { ok: false, message: 'The service\'s lines do not change this note.' };
  const order = 'order' in lr ? lr.order : null;
  const whole = base.length <= REQUEST_LINES_MAX && base.every((l) => l.length <= LINE_MAX);          // the service saw the note's whole list, so its order is of this note
  return { ok: true, params: plan.replay.params, lines: seeded, ...(useShort ? { shortened: { from: long.seeded.length } } : {}), ...(kept.length > 0 ? { kept } : {}), ...(lr.dropped.length > 0 ? { droppedNotice: droppedNoticeOf(lr.dropped) } : {}), ...('by' in lr ? { by: lr.by } : {}), ...(order !== null && whole && drawn > 0 && drawn <= REQUEST_BARS_MAX ? { served: { count: drawn, order } } : {}) };
}

export interface AskBarIo {
  askPlan: ((payload: unknown) => Promise<Res>) | undefined; configured: (() => boolean) | undefined; barNames(): string[]; ownKey(): string | undefined;
  sentence: string; list: readonly string[]; check: LineCheck; previous: { sentence: string; question: string } | undefined;
  remember(q: { sentence: string; question: string } | null): void; asking(): void; trace(outcome: string): void;
  /** 2026-11-28-1055: absent = the setting is off. */
  script?: ScriptWay;
}
/** A BAR sentence the bar grammar cannot read: null = the service is not offered here (the bar grammar's own refusal stands); an older service (the old plan) says it does not know bar sentences yet. */
export async function askLinesBar(io: AskBarIo): Promise<LinesRead | GapRead | null> {
  if (io.askPlan === undefined || io.configured?.() === false) return null;
  const built = buildPlanRequest({ sentence: io.sentence, barNames: io.barNames(), phraseNames: [], ownKey: io.ownKey() });
  if (built.ok === false) return { kind: 'refused', message: built.message };
  io.asking();
  let asked: { script: boolean; res: Res };
  try { asked = await askScriptOrLines(io.askPlan, built.payload, { family: 'bar', list: io.list, barCount: null, ...(io.previous !== undefined ? { previous: io.previous } : {}) }, io.script); }
  catch (e) { return { kind: 'refused', status: 0, message: `Could not reach the transpile service (${(e as Error)?.message ?? e}). Check your connection and Settings → Forge Actions (Beta) → Transpile service URL.` }; }
  const res = asked.res;
  const lr: ScriptRead | LinesRead = await (asked.script ? readScriptAnswer : readLinesAnswer)(res, io.check);
  if (lr.kind === 'legacy') { io.remember(null); return { kind: 'refused', status: res.status, message: planTransportRefusal(res, LINES_SERVICE_VERSION) ?? `This transpile service does not know bar sentences yet (it needs version ${LINES_SERVICE_VERSION} or newer). The person who runs it has to update it.` }; }
  io.remember(lr.kind === 'question' ? { sentence: io.sentence, question: lr.question } : null);
  io.trace(lr.kind);
  return lr;
}
