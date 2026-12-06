// 2026-11-30-1071 (prompt stack, stage 6 C1; driver 2026-11-30: option D) - YOUR OWN AGENT SUGGESTS LINES (no `obsidian` import). `Ask my own agent` writes the composer's sentence and the note's state to `<vault>/.forge/agent/request.json`: the
// script request the service would get, never a key or a token. The person's own agent writes `answer.json`. `Preview my agent's answer` reads it, and the composer previews it by today's path: nothing is written to the note before the person's Enter.
// The answer is untrusted: the same size cap, character filter and grammar check as a service reply, ALL OR NOTHING (one refused line refuses it), and it is refused when the note's lines or bar count changed since the question. What became of it goes to `result.json`.
// 2026-12-05-1113 (item 3, CCQA): how a refusal is worded. A refusal of ONE LINE of the answer is prefixed "Your agent's answer was refused: " (or, said of the whole answer, "..., nothing of it was used. "); a refusal of the FILE (wrong request id, too large, not JSON, stale) is the plain `SAID.*` sentence with no prefix (pinned in agent-handoff-1071.test.ts). `result.json` is `{ v: 1, request_id, outcome, why }`.
/** 2026-11-19-0997: this module is the LIST MODEL's (music-composer code, reached only through src/list-model-selected.ts). */
export const LIST_MODEL_SENTINEL_AGENT_HANDOFF_CORE = 'forge-list-model-core:agent-handoff-core';
import { drawnBarNames } from './did-you-mean-core.ts';
import type { GrammarVault } from './phrase-grammar-core.ts';
import { listOfNote } from './sentence-list-note-core.ts';
import { buildFamilyPlanRequest } from './sentence-plan-families-core.ts';
import { SENTENCE_MAX, buildPlanRequest } from './sentence-plan-core.ts';
import { SCRIPT_ANSWER_MAX, scriptRequest, type LinesOutcome, type ScriptWay } from './service-lines-core.ts';
import { isWaitingLine } from './waiting-line-core.ts';

export const AGENT_DIR = '.forge/agent';
export const REQUEST_FILE = `${AGENT_DIR}/request.json`, ANSWER_FILE = `${AGENT_DIR}/answer.json`, RESULT_FILE = `${AGENT_DIR}/result.json`;
export const ASK_COMMAND_ID = 'ask-my-own-agent', ASK_COMMAND_NAME = 'Ask my own agent';
export const PREVIEW_COMMAND_ID = 'preview-my-agents-answer', PREVIEW_COMMAND_NAME = 'Preview my agent\'s answer';
export const AGENT_SETTING_NAME = 'Let my own agent suggest lines';
const AGENT_SETTING_DESC = 'Off (default): nothing is written. On: the command "Ask my own agent" writes the composer\'s sentence, the note\'s own lines, the bar count and the bar names (for an arrangement or a composition, the names of the notes it may use) to '
  + `${REQUEST_FILE} in this vault, for an agent you run yourself: what you let it read goes to that agent's model provider. No key and no token is written. The command "Preview my agent's answer" shows what it wrote; the note changes only when you press Enter.`;
/** The largest request.json read back (the largest the plugin writes is far below). */
export const REQUEST_MAX = 60_000;
/** The only fields of a script request that go into the file (the person's own key, `user_anthropic_key`, is never one of them). */
export const PACKET_KEYS = ['mode', 'note_kind', 'sentence', 'list', 'bar_count', 'bar_numbers', 'bar_names', 'kits', 'phrases', 'arrangements', 'compositions'] as const;
/** The script request cut to those fields: whatever else a request ever carries stays out of the file. */
export const packetOf = (full: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(PACKET_KEYS.filter((k) => full[k] !== undefined).map((k) => [k, full[k]]));

const NAME_FIELDS = ['kits', 'phrases', 'arrangements', 'compositions'] as const;
const strings = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** 2026-12-02-1079 (driver's choice B): the user message the person's own agent answers, one JSON object `{state, previous, prompt}` written from the packet and nothing else. The bar note names go in whenever the packet has them (a phrase, one name per bar): the sentence service's own rule about when to keep them is private and is not here. forge-mcp hands this string on as written. */
export function agentMessageOf(packet: Record<string, unknown>): string {
  const kind = typeof packet.note_kind === 'string' && packet.note_kind !== '' ? packet.note_kind : 'phrase';
  const numbers = strings(packet.bar_numbers), names = strings(packet.bar_names), before = packet.previous;
  const barNames = kind === 'phrase' && names.length > 0 && names.length === numbers.length ? names : null;
  const previous = isObj(before) ? { sentence: before.sentence, question: before.question } : null;
  const state: Record<string, unknown> = { note_kind: kind, script: strings(packet.list), bar_count: packet.bar_count ?? null, bar_numbers: numbers, bar_names: barNames };
  if (kind === 'arrangement' || kind === 'composition') state.names = Object.fromEntries(NAME_FIELDS.map((f) => [f, strings(packet[f])]));
  return JSON.stringify({ state, previous, prompt: typeof packet.sentence === 'string' ? packet.sentence.trim() : '' });
}

export const SAID = {
  off: `Turn on "${AGENT_SETTING_NAME}" in Settings → Forge Actions (Beta) first.`,
  noComposer: 'Open a phrase, an arrangement or a composition in its score tab first.',
  empty: `Type your sentence in the composer first, then run "${ASK_COMMAND_NAME}".`,
  waiting: 'This note holds a Waiting line: translate it or delete it first.',
  written: `The question for your agent is in ${REQUEST_FILE}. When it has answered, run "${PREVIEW_COMMAND_NAME}".`,
  noQuestion: `There is no question yet: run "${ASK_COMMAND_NAME}" first.`,
  badRequest: `${REQUEST_FILE} could not be read: run "${ASK_COMMAND_NAME}" again.`,
  noAnswer: 'There is no answer from your agent yet.',
  otherNote: (note: string): string => `The question is about ${note}: open that note's score tab first.`,
  busy: 'The composer is busy: try again when it has finished.',
  stale: 'The note changed since the question was asked: ask again.',
  tooLong: `answer.json is too large to trust (more than ${SCRIPT_ANSWER_MAX} characters).`,
  notJson: 'answer.json is not valid JSON.',
  notAnswer: 'answer.json is not an answer this version reads.',
  wrongId: 'answer.json answers another question (its request_id is not this one).',
  badAgent: 'answer.json names no usable agent (letters, digits, dot, dash and underscore, at most 40).',
  badCard: 'answer.json names no usable card_version.',
  oneKind: 'answer.json must hold exactly one of lines, question, error or gap.',
  failed: (why: string): string => `Could not do that: ${why}`,
};

type ListKind = 'phrase' | 'arrangement' | 'composition';
type Res = { status: number; json: unknown };
export type AgentOutcome = 'previewed' | 'refused' | 'gap';

/** An answer the composer is about to preview. The controller uses it in place of the service for ONE preview of `sentence`. */
export interface AgentAnswerer {
  sentence: string;
  /** The note's text then (a gap is kept for review against it). */
  note: string;
  askPlan(payload: unknown): Promise<Res>;
  /** Read as a script reply, whatever the script setting says. */
  way: ScriptWay;
  /** What the request ended as, in the agent's words; a question and an answer with any refused line become refusals. */
  read(outcome: LinesOutcome, question: string | null): LinesOutcome;
  /** `gap` once `read` saw one. */
  gap: boolean;
  /** The first call wins. */
  done(outcome: AgentOutcome, why: string): void;
}
export interface AgentBox { state(): { text: string }; composer(): { phase: string }; reset(disk: string): void; suggest(text: string): void; submit(): void }
/** What the description controller hands over. */
export interface AgentHost {
  ports: { read(path: string): Promise<string>; vault(): GrammarVault; panes(): Array<{ path: string; contentEl: HTMLElement }>; barNames(): Iterable<string>; phraseNames(): Iterable<string> };
  family(path: string): string | null;
  box(path: string): AgentBox | undefined;
  /** Drop what the composer has pending for the note (nothing is written). */
  discard(path: string): void;
  arm(path: string, by: AgentAnswerer | null): void;
}
export interface AgentDeps {
  adapter: { exists(path: string): Promise<boolean>; read(path: string): Promise<string>; write(path: string, text: string): Promise<void>; mkdir(path: string): Promise<void> };
  enabled(): boolean; activePath(): string | null; notice(text: string): void; now(): number; rand(): number;
}

/** A short fingerprint of the note's lines and bar count (FNV-1a), to see that they changed. */
export function listHash(list: readonly string[], barCount: number | null): string {
  const text = JSON.stringify([barCount, ...list]); let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `${h.toString(16).padStart(8, '0')}-${text.length}`;
}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const parse = (text: string): unknown => { try { return JSON.parse(text); } catch { return undefined; } };
export interface AgentRequest { v: 1; id: string; time: string; note: string; list_hash: string; packet: Record<string, unknown> & { sentence: string }; /** 2026-12-02-1079: absent in a question written before it */ message?: string }
/** The question as read back. Its sentence goes into the composer (and, after the person's Enter, beside the first line), so a file an agent changed is held to a sentence: one plain line, at most SENTENCE_MAX characters. */
export function readRequestFile(text: string): AgentRequest | null {
  const r = text.length > REQUEST_MAX ? undefined : parse(text);
  if (!isObj(r) || r.v !== 1 || typeof r.id !== 'string' || r.id === '' || typeof r.note !== 'string' || typeof r.list_hash !== 'string' || !isObj(r.packet) || (r.message !== undefined && typeof r.message !== 'string')) return null;
  const s = r.packet.sentence;
  return typeof s === 'string' && s.trim() !== '' && s.length <= SENTENCE_MAX && !/[\u0000-\u001f\u007f]/.test(s) ? (r as unknown as AgentRequest) : null;          // eslint-disable-line no-control-regex
}
const KINDS = ['lines', 'question', 'error', 'gap'] as const;
/** answer.json as the reply `readScriptAnswer` reads, with `model: "agent:<agent>"`; or why it is not used. */
export function readAnswerFile(text: string, requestId: string): { ok: true; reply: Res } | { ok: false; why: string } {
  const no = (why: string): { ok: false; why: string } => ({ ok: false, why });
  if (text.length > SCRIPT_ANSWER_MAX) return no(SAID.tooLong);
  const a = parse(text);
  if (a === undefined) return no(SAID.notJson);
  if (!isObj(a) || a.v !== 1 || !isObj(a.answer)) return no(SAID.notAnswer);
  if (a.request_id !== requestId) return no(SAID.wrongId);
  if (typeof a.agent !== 'string' || !/^[A-Za-z0-9._-]{1,40}$/.test(a.agent)) return no(SAID.badAgent);
  if (typeof a.card_version !== 'string' || !/^[A-Za-z0-9._:-]{1,100}$/.test(a.card_version)) return no(SAID.badCard);
  const answer = a.answer, said = Object.keys(answer).filter((k) => answer[k] !== undefined && answer[k] !== null);
  if (said.length !== 1 || !(KINDS as readonly string[]).includes(said[0])) return no(SAID.oneKind);
  const kind = said[0];
  return { ok: true, reply: { status: 200, json: { ok: kind !== 'error', [kind]: answer[kind], model: `agent:${a.agent}`, card_version: a.card_version } } };
}
/** The service reader's words, said of the agent. */
const ofAgent = (m: string): string => m.replace('The service answered, but I could not use any line of it', 'No line of the answer could be used').replace(/\b([Tt])he service\b/g, '$1he agent');

export function answererOf(sentence: string, note: string, reply: Res, done: (outcome: AgentOutcome, why: string) => void): AgentAnswerer {
  let ended = false;
  const by: AgentAnswerer = {
    sentence, note, gap: false, askPlan: async () => reply, way: { memo: { old: false } },
    read: (o, question) => {
      if (question !== null) return { ok: false, message: `Your agent asks: ${question}` };
      if (o.ok === false) { if (o.gap) { by.gap = true; return o; } return { ok: false, message: `Your agent's answer was refused: ${ofAgent(o.message)}` }; }
      return o.droppedNotice === undefined ? o : { ok: false, message: `Your agent's answer was refused, nothing of it was used. ${ofAgent(o.droppedNotice)}` };          // all or nothing
    },
    done: (outcome, why) => { if (!ended) { ended = true; done(outcome, why); } },
  };
  return by;
}

export interface AgentHandoff { ask(): Promise<boolean>; preview(): Promise<boolean> }
export function createAgentHandoff(host: AgentHost, deps: AgentDeps): AgentHandoff {
  const say = (text: string): false => { deps.notice(text); return false; };
  const log = (line: string): void => { console.info(`[forge-agent] ${line}`); };
  const write = async (path: string, value: unknown): Promise<void> => {
    for (const dir of ['.forge', AGENT_DIR]) if (!(await deps.adapter.exists(dir))) await deps.adapter.mkdir(dir);
    await deps.adapter.write(path, `${JSON.stringify(value, null, 1)}\n`);
  };
  /** The note as it is now: its lines and the bars its Score draws. */
  const state = async (path: string, family: ListKind): Promise<{ text: string; list: string[]; drawn: number | null; pane: HTMLElement | undefined }> => {
    const text = await host.ports.read(path), list = listOfNote(text, family, host.ports.vault()).list;
    const pane = host.ports.panes().find((p) => p.path === path)?.contentEl, n = pane?.querySelector('.forge-rhythm-score-host')?.querySelectorAll('g.measure').length ?? 0;
    return { text, list, drawn: n > 0 ? n : null, pane };
  };
  const listFamily = (path: string): ListKind | null => { const f = host.family(path); return f === 'phrase' || f === 'arrangement' || f === 'composition' ? f : null; };

  async function ask(): Promise<boolean> {
    if (!deps.enabled()) return say(SAID.off);
    const path = deps.activePath(), family = path === null ? null : listFamily(path), box = path === null ? undefined : host.box(path);
    if (path === null || family === null || box === undefined) return say(SAID.noComposer);
    const sentence = box.state().text.trim();
    if (sentence === '') return say(SAID.empty);
    const now = await state(path, family);
    if (now.list.some(isWaitingLine)) return say(SAID.waiting);
    const v = host.ports.vault();
    const built = family === 'phrase'          // no `ownKey`: a key is never part of the question
      ? buildPlanRequest({ sentence, barNames: host.ports.barNames(), phraseNames: host.ports.phraseNames() })
      : buildFamilyPlanRequest({ family, sentence, kitNames: v.kits, phraseNames: host.ports.phraseNames(), arrangementNames: v.arrangements, compositionNames: v.compositions, note: path.replace(/\.md$/, '') });
    if (built.ok === false) return say(built.message);
    const full = scriptRequest(built.payload, { family, list: now.list, barCount: now.drawn, barNames: drawnBarNames(now.pane) });
    const packet = packetOf(full);
    const id = `${deps.now().toString(36)}-${Math.floor(deps.rand() * 36 ** 6).toString(36).padStart(6, '0')}`;
    await write(REQUEST_FILE, { v: 1, id, time: new Date(deps.now()).toISOString(), note: path, list_hash: listHash(now.list, now.drawn), packet, message: agentMessageOf(packet) });
    log(`question written: ${id}`); deps.notice(SAID.written); return true;
  }

  async function preview(): Promise<boolean> {
    if (!deps.enabled()) return say(SAID.off);
    if (!(await deps.adapter.exists(REQUEST_FILE))) return say(SAID.noQuestion);
    const request = readRequestFile(await deps.adapter.read(REQUEST_FILE));
    if (request === null) return say(SAID.badRequest);
    if (!(await deps.adapter.exists(ANSWER_FILE))) return say(SAID.noAnswer);
    const result = async (outcome: AgentOutcome, why: string): Promise<void> => { await write(RESULT_FILE, { v: 1, request_id: request.id, outcome, why }); log(`answer ${outcome}: ${request.id}`); };
    const refuse = async (why: string): Promise<false> => { await result('refused', why); return say(why); };
    const read = readAnswerFile(await deps.adapter.read(ANSWER_FILE), request.id);
    if (read.ok === false) return refuse(read.why);
    const path = request.note;
    if (deps.activePath() !== path) return say(SAID.otherNote(path));
    const family = listFamily(path), box = host.box(path);
    if (family === null || box === undefined) return say(SAID.noComposer);
    const now = await state(path, family);
    if (now.list.some(isWaitingLine)) return refuse(SAID.waiting);
    if (listHash(now.list, now.drawn) !== request.list_hash) return refuse(SAID.stale);
    const phase = box.composer().phase;
    if (phase === 'working' || phase === 'applying') return say(SAID.busy);
    let end: (v: { outcome: AgentOutcome; why: string }) => void = () => {};
    const ended = new Promise<{ outcome: AgentOutcome; why: string }>((resolve) => { end = resolve; });
    const by = answererOf(request.packet.sentence, now.text, read.reply, (outcome, why) => end({ outcome, why }));
    host.discard(path); box.reset('');          // what was pending goes: the next Enter must mean this answer
    host.arm(path, by); box.suggest(by.sentence); box.submit();
    if (box.composer().phase !== 'working') { host.arm(path, null); return say(SAID.busy); }
    const r = await ended;
    await result(r.outcome, r.why);
    return r.outcome === 'previewed';
  }
  const guarded = (run: () => Promise<boolean>) => async (): Promise<boolean> => {
    try { return await run(); } catch (e) { console.error('[forge-agent] failed', e); return say(SAID.failed((e as Error)?.message ?? String(e))); }
  };
  return { ask: guarded(ask), preview: guarded(preview) };
}

export interface AgentPlugin { app: { vault: { adapter: AgentDeps['adapter'] }; workspace: { getActiveFile(): { path: string } | null } }; addCommand(command: { id: string; name: string; callback(): void }): unknown }
/** The two commands (registered only where a composer exists: the score-first gate, music edition). */
export function registerAgentHandoff(plugin: AgentPlugin, host: AgentHost, o: { enabled(): boolean; notice(text: string): void }): AgentHandoff {
  const handoff = createAgentHandoff(host, { adapter: plugin.app.vault.adapter, enabled: o.enabled, notice: o.notice, activePath: () => plugin.app.workspace.getActiveFile()?.path ?? null, now: () => Date.now(), rand: () => Math.random() });
  plugin.addCommand({ id: ASK_COMMAND_ID, name: ASK_COMMAND_NAME, callback: () => { void handoff.ask(); } });
  plugin.addCommand({ id: PREVIEW_COMMAND_ID, name: PREVIEW_COMMAND_NAME, callback: () => { void handoff.preview(); } });
  return handoff;
}

interface Toggle { setValue(v: boolean): Toggle; onChange(fn: (v: boolean) => Promise<void>): unknown }
interface Row { setName(name: string): Row; setDesc(desc: string): Row; addToggle(build: (toggle: Toggle) => unknown): unknown }
/** The settings page's row (the page hands in Obsidian's own `Setting`). */
export function agentSettingRow(row: () => unknown, plugin: { settings: { ownAgentSuggestsLines: boolean }; saveSettings(): Promise<void> }): void {
  (row() as Row).setName(AGENT_SETTING_NAME).setDesc(AGENT_SETTING_DESC).addToggle((toggle) => toggle.setValue(plugin.settings.ownAgentSuggestsLines === true).onChange(async (value) => { plugin.settings.ownAgentSuggestsLines = value; await plugin.saveSettings(); }));
}
