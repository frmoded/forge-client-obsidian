// 2026-11-28-1055 (prompt stack stage 4B) - the PURE core of the service's `script` mode: the request (no grammar table: the card is held by the service), the reply (exactly one of lines / question / error / gap), the fallback to `lines` mode for a service
// that does not know the mode, and the bar line made from the service's `simulated_order`. No obsidian, no network. Written RED first.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import {
  GAP_CLOSEST_MAX, GAP_SAID, GAP_TEXT_MAX, LINES_SERVICE_VERSION, REQUEST_BARS_MAX, REQUEST_LINES_MAX, SCRIPT_ANSWER_MAX, SCRIPT_SERVICE_VERSION, UNUSABLE_ANSWER,
  askLinesBar, askLinesNote, askScriptOrLines, linesRequestFields, readScriptAnswer, scriptRequest, scriptSettingRow, SCRIPT_SETTING_NAME, type ScriptWay,
} from './service-lines-core.ts';
import { barOrderLine, scoreFits, servedOrderLine } from './bar-order-core.ts';
import { buildPlanRequest } from './sentence-plan-core.ts';
import { buildFamilyPlanRequest } from './sentence-plan-families-core.ts';
import { PHRASE_VAULT } from './test-support/phrase-list-fixtures.ts';
import { asListNote } from './test-support/phrase-list-fixtures.ts';
import { noteContentFor, PHRASE_DEFAULTS, type PhraseParams } from './phrase-core.ts';
import { PREVIEW_HINT } from './composer-core.ts';
import { EXTEND as HEAD4, PH, rig, type Rig, type Svc } from './test-support/service-lines-rig.ts';          // 2026-11-29-1058: the real controller, for the production path

type Res = { status: number; json: unknown };
const win: any = new Window({ url: 'http://localhost/' });
const ok = async () => null;
const only = (good: string[]) => async (_acc: readonly string[], line: string) => (good.includes(line) ? null : 'the grammar cannot read it');
const bytes = (v: unknown): string => JSON.stringify(v);

const EXTEND12 = 'Extend [[bar_005]] to 12 bars, repeating with fills.';
const SENTENCE = 'delete the first bar, then move the last bar to the start';
const NUMBERS = Array.from({ length: 12 }, (_, i) => i + 1);
/** The reply of forge-transpile 0.3.0 to that request (the 1049 FEEDBACK's real-shaped example, from its fake model). */
const REPLY = { ok: true, parsed_ok: true, plan: null, error: null, version: '0.3.0', lines: ['Delete bar 1.', 'Move bar 11 to the start.'], question: null, gap: null, simulated_order: [12, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], card_version: 'card-1864edeb1244', model: 'claude-haiku-4-5-20251001', model_calls: 2 };
const answer = (over: Record<string, unknown> = {}): Res => ({ status: 200, json: { ...REPLY, lines: null, simulated_order: null, ...over } });
const GAP = { wanted: 'reverse the whole phrase', closest: ['Move bar 12 to the start.', 'Move bar 12 after bar 1.'], proposed: 'Reverse the bars.' };
const phraseInput = { family: 'phrase' as const, list: [EXTEND12], barCount: 12, barNames: NUMBERS.map(() => 'bar_005') };
const phrasePayload = (own?: string) => { const b = buildPlanRequest({ sentence: SENTENCE, barNames: ['bar_001', 'bar_005'], phraseNames: ['phrase_001'], ownKey: own }); assert.ok(b.ok); return (b as { payload: object }).payload; };

// ---- the request ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1055 the version that knows the script mode is 0.3.0, beside the lines version', () => { assert.equal(SCRIPT_SERVICE_VERSION, '0.3.0'); assert.equal(LINES_SERVICE_VERSION, '0.2.49'); });

test('1055 the script request of a phrase: mode script and the data only: no grammar table, no instruction, none of the vault\'s names (the 1049 real-shaped request, exactly)', () => {
  const q = scriptRequest(phrasePayload(), phraseInput);
  assert.deepEqual(q, { mode: 'script', note_kind: 'phrase', sentence: SENTENCE, list: [EXTEND12], bar_count: 12, bar_numbers: NUMBERS, bar_names: NUMBERS.map(() => 'bar_005') });
  for (const k of ['grammar', 'instruction', 'bars', 'phrases', 'previous', 'user_anthropic_key']) assert.equal(k in q, false, k);
});

test('1055 the script request: the person\'s own key rides only when the payload has it; the previous question goes back; names that do not cover every drawn bar are not sent', () => {
  const q = scriptRequest(phrasePayload('sk-ant-own'), { ...phraseInput, barNames: ['bar_005'], previous: { sentence: 'swap them', question: 'Which bars?' } });
  assert.equal(q.user_anthropic_key, 'sk-ant-own'); assert.deepEqual(q.previous, { sentence: 'swap them', question: 'Which bars?' }); assert.equal('bar_names' in q, false);
  const none = scriptRequest(phrasePayload(), { ...phraseInput, barCount: null, barNames: null });
  assert.equal(none.bar_count, null); assert.deepEqual(none.bar_numbers, []); assert.equal('bar_names' in none, false);
});

test('1055 the script request keeps the caps: at most 60 list lines of at most 300 characters, at most 200 bar numbers (the count itself is said as it is)', () => {
  const q = scriptRequest(phrasePayload(), { family: 'phrase', list: Array.from({ length: 80 }, (_, i) => (i === 0 ? 'x'.repeat(400) : `Keep bars 1 to ${i}.`)), barCount: 500 });
  assert.equal((q.list as string[]).length, REQUEST_LINES_MAX); assert.ok((q.list as string[]).every((l) => l.length <= 300)); assert.equal((q.bar_numbers as number[]).length, REQUEST_BARS_MAX); assert.equal(q.bar_count, 500);
});

test('1055 an arrangement sends its kits and phrases, a composition its phrases, arrangements and compositions: the names that exist, and nothing the mode does not read', () => {
  const arr = buildFamilyPlanRequest({ family: 'arrangement', sentence: 'quieter rock', kitNames: ['rock', 'latin'], phraseNames: ['phrase_001'], arrangementNames: ['arr_001'], compositionNames: [] });
  const comp = buildFamilyPlanRequest({ family: 'composition', sentence: 'then the second one', kitNames: [], phraseNames: ['phrase_001'], arrangementNames: ['arr_001'], compositionNames: ['comp_001'], note: 'compositions/comp_001' });
  assert.ok(arr.ok && comp.ok);
  assert.deepEqual(scriptRequest((arr as { payload: object }).payload, { family: 'arrangement', list: [], barCount: null }),
    { mode: 'script', note_kind: 'arrangement', sentence: 'quieter rock', list: [], bar_count: null, bar_numbers: [], kits: ['latin', 'rock'], phrases: ['phrase_001'] });
  assert.deepEqual(scriptRequest((comp as { payload: object }).payload, { family: 'composition', list: ['Play [[arr_001]].'], barCount: 8 }),
    { mode: 'script', note_kind: 'composition', sentence: 'then the second one', list: ['Play [[arr_001]].'], bar_count: 8, bar_numbers: [1, 2, 3, 4, 5, 6, 7, 8], phrases: ['phrase_001'], arrangements: ['arr_001'], compositions: ['comp_001'] });
});

test('1055 a bar\'s script request: its own lines, no bar numbers, no vault names', () => {
  const b = buildPlanRequest({ sentence: 'make the kick busier', barNames: ['bar_001'], phraseNames: [] }); assert.ok(b.ok);
  assert.deepEqual(scriptRequest((b as { payload: object }).payload, { family: 'bar', list: ['Hit kick on step 1.'], barCount: null }),
    { mode: 'script', note_kind: 'bar', sentence: 'make the kick busier', list: ['Hit kick on step 1.'], bar_count: null, bar_numbers: [] });
});

test('1055 the script request never carries more than the lines request (the service\'s 20,000-character cap only gets easier): every field of it but `mode` is a field of the lines request, with the same value', () => {
  const big = { family: 'phrase' as const, list: Array.from({ length: 60 }, () => 'y'.repeat(300)), barCount: 200, barNames: Array.from({ length: 200 }, () => 'bar_005'), previous: { sentence: 's'.repeat(500), question: 'q'.repeat(300) } };
  const old = { ...phrasePayload(), ...linesRequestFields(big) } as Record<string, unknown>, q = scriptRequest(phrasePayload(), big);
  for (const [k, v] of Object.entries(q)) if (k !== 'mode') assert.deepEqual(v, old[k], k);
  assert.ok(bytes(q).length < bytes(old).length);
});

// ---- the reply ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1055 lines: checked one by one by the grammar; the reply\'s model and card are kept as the provenance, the simulated order as it came', async () => {
  const seen: string[][] = [];
  const out = await readScriptAnswer({ status: 200, json: REPLY }, async (acc, line) => { seen.push([...acc, line]); return null; });
  assert.deepEqual(out, { kind: 'lines', lines: ['Delete bar 1.', 'Move bar 11 to the start.'], dropped: [], by: { model: 'claude-haiku-4-5-20251001', card: 'card-1864edeb1244' }, order: [12, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] });
  assert.deepEqual(seen, [['Delete bar 1.'], ['Delete bar 1.', 'Move bar 11 to the start.']]);
});

test('1055 a line the grammar refuses is dropped and said, and then the service\'s order is not used (it is of lines that will not be applied)', async () => {
  const out = await readScriptAnswer(answer({ lines: ['Delete bar 1.', 'Make it sparkle.'], simulated_order: [2, 3] }), only(['Delete bar 1.']));
  assert.deepEqual(out, { kind: 'lines', lines: ['Delete bar 1.'], dropped: [{ line: 'Make it sparkle.', why: 'the grammar cannot read it' }], by: { model: REPLY.model, card: REPLY.card_version }, order: null });
  const none = await readScriptAnswer(answer({ lines: ['Make it sparkle.'] }), only([]));
  assert.equal(none.kind, 'refused'); assert.match((none as { message: string }).message, /could not use any line/);
});

test('1055 a question goes back to the person; an error is the refusal in the service\'s words, made safe', async () => {
  assert.deepEqual(await readScriptAnswer(answer({ question: 'Which bar do you mean?' }), ok), { kind: 'question', question: 'Which bar do you mean?' });
  assert.deepEqual(await readScriptAnswer(answer({ ok: false, error: 'Bar 13 is <not> there.' }), ok), { kind: 'refused', message: 'Bar 13 is not there.' });
  assert.equal((await readScriptAnswer(answer({ question: 'x'.repeat(301) }), ok)).kind, 'refused');
});

test('1055 a gap: never lines; the message is the fixed sentence and the closest lines; the proposal is kept, not shown', async () => {
  const out = await readScriptAnswer(answer({ gap: GAP }), async () => { throw new Error('a gap checks no line'); });
  assert.deepEqual(out, { kind: 'gap', gap: GAP, message: 'This cannot be said yet. Closest lines: "Move bar 12 to the start.", "Move bar 12 after bar 1."' });
  assert.equal(GAP_SAID, 'This cannot be said yet.');
  const bare = await readScriptAnswer(answer({ gap: { wanted: 'w', closest: [], proposed: 'P.' } }), ok);
  assert.deepEqual(bare, { kind: 'gap', gap: { wanted: 'w', closest: [], proposed: 'P.' }, message: GAP_SAID });
  for (const closest of [undefined, null]) assert.deepEqual(await readScriptAnswer(answer({ gap: { wanted: 'w', closest, proposed: 'P.' } }), ok), bare, `closest ${closest}`);
});

test('1055 a gap is cut to its limits: strings 300 characters, at most 5 closest lines, markup and line breaks made plain, entries that are not text left out', async () => {
  const out = await readScriptAnswer(answer({ gap: { wanted: 'w'.repeat(400), proposed: 'Say <b>it</b>\nso.', closest: ['a.', 7, 'b.', 'c.', 'd.', 'e.', 'f.', 'g'.repeat(301)] } }), ok);
  assert.equal(out.kind, 'gap'); const g = (out as { gap: typeof GAP }).gap;
  assert.equal(GAP_TEXT_MAX, 300); assert.equal(GAP_CLOSEST_MAX, 5);
  assert.equal(g.wanted.length, 300); assert.equal(g.proposed, 'Say b it /b so.'); assert.deepEqual(g.closest, ['a.', 'b.', 'c.', 'd.', 'e.']);
});

test('1055 an unusable reply is an error in the existing words, whatever is in it: more than one of lines / question / error / gap, none, ok false with anything but an error, a field of the wrong shape', async () => {
  assert.equal(UNUSABLE_ANSWER, 'The service\'s answer could not be read.');
  const bad: Array<[string, Res]> = [
    ['lines and a question', answer({ lines: ['Delete bar 1.'], question: 'Sure?' })], ['lines and a gap', answer({ lines: ['Delete bar 1.'], gap: GAP })], ['an error and lines', answer({ ok: false, error: 'no', lines: ['Delete bar 1.'] })],
    ['a gap and an error', answer({ gap: GAP, error: 'no' })], ['an empty list and a question', answer({ lines: [], question: 'Sure?' })], ['none (all null)', answer()], ['none (no keys)', { status: 200, json: { ok: true, version: '0.3.1' } }],
    ['ok false with lines', answer({ ok: false, lines: ['Delete bar 1.'] })], ['ok false with a gap', answer({ ok: false, gap: GAP })], ['ok missing with lines', { status: 200, json: { version: '0.3.1', lines: ['Delete bar 1.'] } }],
    ['a gap that is text', answer({ gap: 'no' })], ['a gap with nothing wanted', answer({ gap: { closest: [], proposed: 'P.' } })], ['a gap with no proposal', answer({ gap: { wanted: 'w', closest: [] } })], ['closest that is not a list', answer({ gap: { wanted: 'w', proposed: 'P.', closest: 'a.' } })],
  ];
  for (const [what, res] of bad) assert.deepEqual(await readScriptAnswer(res, ok), { kind: 'refused', message: UNUSABLE_ANSWER }, what);
  assert.deepEqual(await readScriptAnswer(answer({ lines: 'Delete bar 1.' }), ok), { kind: 'refused', message: 'The service\'s answer could not be read: its lines were not a list.' });
  assert.deepEqual(await readScriptAnswer(answer({ lines: [] }), ok), { kind: 'refused', message: 'The service gave no lines.' });
  assert.deepEqual(await readScriptAnswer(answer({ ok: false, error: 42 }), ok), { kind: 'refused', message: 'The service refused without saying why. Try saying it differently.' });
});

test('1055 size: an enormous answer is refused; a long simulated order alone does not count against it; transport trouble is LEGACY (read as it always was)', async () => {
  assert.equal(SCRIPT_ANSWER_MAX, 8000);
  const huge = await readScriptAnswer(answer({ lines: ['Delete bar 1.'], plan: { junk: 'z'.repeat(9000) } }), ok);
  assert.deepEqual(huge, { kind: 'refused', message: 'The service\'s answer was too long to trust; nothing was used.' });
  const long = await readScriptAnswer(answer({ lines: ['Copy bar 1.'], simulated_order: Array.from({ length: 4000 }, () => 1) }), ok);
  assert.equal(long.kind, 'lines'); assert.equal((long as { order: unknown }).order, null, 'an order too long to show is not kept');
  const gapBig = await readScriptAnswer(answer({ gap: { wanted: 'w'.repeat(300), proposed: 'p'.repeat(300), closest: Array.from({ length: 12 }, () => 'c'.repeat(300)) } }), ok);
  assert.equal(gapBig.kind, 'gap', 'the largest gap the service may send is read');
  for (const status of [0, 401, 404, 422, 429, 502, 503]) assert.deepEqual(await readScriptAnswer({ status, json: { detail: 'x' } }, ok), { kind: 'legacy' }, `status ${status}`);
  assert.deepEqual(await readScriptAnswer({ status: 200, json: 'text' }, ok), { kind: 'legacy' });
});

test('1055 an order or a name that is not what it should be is left out: nothing else changes', async () => {
  for (const order of ['1 2 3', [0, 1], [1.5], [-1], ['<b>'], [''], ['x'.repeat(101)], [null], [{}], []]) {
    const out = await readScriptAnswer(answer({ lines: ['Delete bar 1.'], simulated_order: order }), ok);
    assert.equal(out.kind, 'lines', bytes(order)); assert.equal((out as { order: unknown }).order, null, bytes(order));
  }
  const named = await readScriptAnswer(answer({ lines: ['Delete bar 1.'], simulated_order: [2, 'bar_010'] }), ok); assert.deepEqual((named as { order: unknown }).order, [2, 'bar_010']);
  for (const [model, card_version] of [[7, null], ['a b', 'x'.repeat(101)], ['', '<card>']]) {
    const out = await readScriptAnswer(answer({ lines: ['Delete bar 1.'], model, card_version }), ok); assert.deepEqual((out as { by: unknown }).by, {}, bytes([model, card_version]));
  }
});

// ---- the fallback ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const server = (script: (req: Record<string, unknown>) => Res, lines: Res = { status: 200, json: { ok: true, version: '0.2.55', lines: ['Delete bar 1.'], question: null } }) => {
  const sent: Array<Record<string, unknown>> = [];
  return { sent, askPlan: async (p: unknown) => { const q = JSON.parse(bytes(p)); sent.push(q); return q.mode === 'script' ? script(q) : lines; } };
};
const way = (over: Partial<ScriptWay> = {}): ScriptWay => ({ memo: { old: false }, ...over });
const OLD_422 = (): Res => ({ status: 422, json: { detail: [{ type: 'literal_error', loc: ['body', 'mode'], msg: 'Input should be \'lines\'', input: 'script' }] } });
const asBefore = (input: Parameters<typeof linesRequestFields>[0]) => bytes({ ...phrasePayload(), ...linesRequestFields(input) });

test('1055 a service that refuses the mode (422 naming it) is asked in lines mode instead, once, with the request as it always was; the session remembers', async () => {
  const s = server(OLD_422), said: string[] = [], w = way({ trace: (l) => { said.push(l); } });
  const first = await askScriptOrLines(s.askPlan, phrasePayload(), phraseInput, w);
  assert.equal(first.script, false); assert.equal((first.res.json as { lines: string[] }).lines[0], 'Delete bar 1.');
  assert.deepEqual(s.sent.map((q) => q.mode), ['script', 'lines']); assert.equal(bytes(s.sent[1]), asBefore(phraseInput)); assert.equal(w.memo.old, true);
  await askScriptOrLines(s.askPlan, phrasePayload(), phraseInput, w);
  assert.deepEqual(s.sent.map((q) => q.mode), ['script', 'lines', 'lines'], 'remembered: no second try'); assert.equal(bytes(s.sent[2]), asBefore(phraseInput));
  assert.equal(said.length, 1); assert.match(said[0], /script mode/); assert.ok(!said[0].includes(SENTENCE), 'the line carries no words of the person');
});

test('1055 a service whose answer says a version below 0.3.0 is asked in lines mode; /health is not asked when the answer says its version', async () => {
  let health = 0;
  const s = server(() => ({ status: 200, json: { ok: true, plan: { kind: 'extend' }, version: '0.2.55' } })), w = way({ version: async () => { health++; return '0.3.1'; } });
  const out = await askScriptOrLines(s.askPlan, phrasePayload(), phraseInput, w);
  assert.equal(out.script, false); assert.deepEqual(s.sent.map((q) => q.mode), ['script', 'lines']); assert.equal(w.memo.old, true); assert.equal(health, 0);
});

test('1055 an answer with no version asks /health: below 0.3.0 falls back, 0.3.0 and up does not, a version that cannot be read is not old', async () => {
  const other422 = (): Res => ({ status: 422, json: { detail: [{ type: 'missing', loc: ['body', 'bars'], msg: 'Field required' }] } });
  const noVersion = (): Res => ({ status: 200, json: { ok: true, lines: ['Delete bar 1.'] } });
  for (const [reply, v, old] of [[other422, '0.2.40', true], [other422, '0.3.1', false], [other422, null, false], [noVersion, '0.2.40', true], [noVersion, '0.3.0', false], [noVersion, 'dev', false]] as const) {
    const s = server(reply); let health = 0; const w = way({ version: async () => { health++; return v; } });
    const out = await askScriptOrLines(s.askPlan, phrasePayload(), phraseInput, w);
    assert.equal(health, 1, `${v}`); assert.equal(out.script, !old, `${reply === noVersion ? '200' : '422'} ${v}`); assert.equal(w.memo.old, old); assert.equal(s.sent.length, old ? 2 : 1);
  }
  const s = server(other422), w = way({ version: async () => { throw new Error('down'); } }); assert.equal((await askScriptOrLines(s.askPlan, phrasePayload(), phraseInput, w)).script, true, 'a /health that throws is unknown');
  const none = server(other422); assert.equal((await askScriptOrLines(none.askPlan, phrasePayload(), phraseInput, way())).script, true, 'no /health at all');
});

test('1055 trouble on the way (unreachable, token, busy, a server error) is not an old service: no second request, nothing remembered, no /health', async () => {
  for (const status of [0, 401, 404, 429, 500, 502, 503]) {
    const s = server(() => ({ status, json: { detail: 'x' } })); let health = 0; const w = way({ version: async () => { health++; return '0.2.1'; } });
    const out = await askScriptOrLines(s.askPlan, phrasePayload(), phraseInput, w);
    assert.deepEqual([out.script, s.sent.length, w.memo.old, health], [true, 1, false, 0], `status ${status}`);
  }
});

test('1055 the person left (Esc, Detach) while the old service answered: nothing more is sent; the session still remembers', async () => {
  const s = server(OLD_422), w = way({ stop: () => true });
  const out = await askScriptOrLines(s.askPlan, phrasePayload(), phraseInput, w);
  assert.deepEqual(s.sent.map((q) => q.mode), ['script']); assert.equal(w.memo.old, true); assert.equal(out.script, true);
});

test('1055 without the script way (the setting off) the one request is byte for byte the old one, for a phrase, an arrangement and a bar', async () => {
  for (const [payload, input] of [[phrasePayload('sk-ant-own'), phraseInput], [{ sentence: 'x', bars: [], phrases: ['phrase_001'], family: 'arrangement', kits: ['rock'] }, { family: 'arrangement' as const, list: [], barCount: null }]] as const) {
    const s = server(OLD_422); const out = await askScriptOrLines(s.askPlan, payload, input, undefined);
    assert.equal(out.script, false); assert.equal(s.sent.length, 1); assert.equal(bytes(s.sent[0]), bytes({ ...payload, ...linesRequestFields(input) }));
  }
});

// ---- through the controller's two asks ------------------------------------------------------------------------------------------------------------------------------------------------------------
const vault = PHRASE_VAULT as never;
const NOTE = asListNote(noteContentFor('phrase_001', { kind: 'extend', source: 'bar_005', ...PHRASE_DEFAULTS, bars: 4 } as PhraseParams), 'phrase_001');
const paneWith = (n: number) => { const el = win.document.createElement('div'); el.innerHTML = `<div class="forge-rhythm-score-host"><svg>${'<g class="measure"></g>'.repeat(n)}</svg></div>`; return el; };
const askNote = (askPlan: (p: unknown) => Promise<Res>, script: ScriptWay | undefined, drawn = 4) => askLinesNote({
  payload: phrasePayload(), askPlan, fromBox: true, family: 'phrase', previous: undefined, readNote: async () => NOTE, pane: paneWith(drawn), vault, ctx: { vault, self: 'phrases/phrase_001', readSections: async () => null } as never, draw: () => 7,
  legacy: async (res) => ({ ok: false as const, message: `legacy ${res.status}` }), ...(script !== undefined ? { script } : {}),
});

test('1055 askLinesNote: a script answer of lines is the plan, with who wrote it and the order the service saw for the bars drawn', async () => {
  const s = server(() => ({ status: 200, json: { ...REPLY, version: '0.3.1', lines: ['Delete bar 1.'], simulated_order: [2, 3, 4] } }));
  const out = await askNote(s.askPlan, way()) as { ok: boolean; lines: string[]; by: unknown; served: unknown };
  assert.equal(out.ok, true); assert.deepEqual(out.lines, ['Delete bar 1.']); assert.deepEqual(out.by, { model: REPLY.model, card: REPLY.card_version }); assert.deepEqual(out.served, { count: 4, order: [2, 3, 4] });
  assert.equal(s.sent[0].mode, 'script'); assert.equal(s.sent[0].bar_count, 4);
  const undrawn = await askNote(server(() => ({ status: 200, json: { ...REPLY, version: '0.3.1', lines: ['Delete bar 1.'], simulated_order: [2, 3, 4] } })).askPlan, way(), 0) as { served?: unknown };
  assert.equal(undrawn.served, undefined, 'no Score drawn: there are no bar numbers to speak of');
});

test('1055 askLinesNote: a gap is a refusal that carries the proposal; a question and an error are as they were; the fallback answer carries no provenance', async () => {
  const gap = await askNote(server(() => answer({ version: '0.3.1', gap: GAP })).askPlan, way());
  assert.deepEqual(gap, { ok: false, message: 'This cannot be said yet. Closest lines: "Move bar 12 to the start.", "Move bar 12 after bar 1."', gap: GAP });
  assert.deepEqual(await askNote(server(() => answer({ version: '0.3.1', question: 'Which?' })).askPlan, way()), { ok: false, message: 'Which?', question: 'Which?' });
  assert.deepEqual(await askNote(server(() => answer({ version: '0.3.1', ok: false, error: 'Not here.' })).askPlan, way()), { ok: false, message: 'Not here.' });
  assert.deepEqual(await askNote(server(() => ({ status: 503, json: {} })).askPlan, way()), { ok: false, message: 'legacy 503' });
  const fell = await askNote(server(OLD_422).askPlan, way()) as Record<string, unknown>;
  assert.equal(fell.ok, true); assert.equal('by' in fell, false); assert.equal('served' in fell, false);
});

test('1055 askLinesNote: a list longer than the request carries is not the note the service saw: no order from it', async () => {
  const many = asListNote(noteContentFor('phrase_001', { kind: 'extend', source: 'bar_005', ...PHRASE_DEFAULTS, bars: 4 } as PhraseParams), 'phrase_001').replace(/# Description\n+[\s\S]*?\n+# Recipe/, `# Description\n\n1. Extend [[bar_005]] to 64 bars, repeating with fills.\n${Array.from({ length: 61 }, (_, i) => `${i + 2}. ${i % 2 === 0 ? 'Copy bar 1.' : 'Delete bar 1.'}`).join('\n')}\n\n# Recipe`);
  const out = await askLinesNote({ payload: phrasePayload(), askPlan: server(() => ({ status: 200, json: { ...REPLY, version: '0.3.1', lines: ['Delete bar 1.'], simulated_order: [2, 3, 4] } })).askPlan, fromBox: true, family: 'phrase', previous: undefined, readNote: async () => many, pane: paneWith(4), vault,
    ctx: { vault, self: 'phrases/phrase_001', readSections: async () => null } as never, draw: () => 7, legacy: async () => ({ ok: false as const, message: 'legacy' }), script: way() }) as { served?: unknown };
  assert.equal(out.served, undefined);
});

test('1055 askLinesNote: a line longer than the request carries, or more drawn bars than it names, and the service\'s order is not of this note', async () => {
  const reply = () => server(() => ({ status: 200, json: { ...REPLY, version: '0.3.1', lines: ['Delete bar 1.'], simulated_order: [2, 3, 4] } }));
  const ask = async (note: string, drawn: number) => await askLinesNote({ payload: phrasePayload(), askPlan: reply().askPlan, fromBox: true, family: 'phrase', previous: undefined, readNote: async () => note, pane: paneWith(drawn), vault,
    ctx: { vault, self: 'phrases/phrase_001', readSections: async () => null } as never, draw: () => 7, legacy: async () => ({ ok: false as const, message: 'legacy' }), script: way() }) as { ok: boolean; served?: unknown };
  const long = NOTE.replace(/\n\n# Recipe/, `\n2. Delete bar 4. (you said: ${'z'.repeat(300)})\n\n# Recipe`);
  const a = await ask(long, 4); assert.equal(a.ok, true); assert.equal(a.served, undefined, 'a line was cut');
  const b = await ask(NOTE, 4); assert.deepEqual(b.served, { count: 4, order: [2, 3, 4] }, 'control');
  const c = await ask(NOTE, 201); assert.equal(c.served, undefined, 'more bars drawn than the request names');
});

const barAsk = (askPlan: (p: unknown) => Promise<Res>, script: ScriptWay | undefined, traces: string[] = []) => askLinesBar({
  askPlan, configured: () => true, barNames: () => ['bar_001'], ownKey: () => undefined, sentence: 'make it rain', list: ['Hit kick on step 1.'], check: ok, previous: undefined,
  remember: () => {}, asking: () => {}, trace: (o) => { traces.push(o); }, ...(script !== undefined ? { script } : {}),
});
test('1055 askLinesBar: asked in script mode; a gap comes back as a gap (traced by its kind only); an old service is asked in lines mode; without the script way the request is the old one', async () => {
  const s = server(() => answer({ version: '0.3.1', gap: GAP })), traces: string[] = [];
  const out = await barAsk(s.askPlan, way(), traces);
  assert.equal(out?.kind, 'gap'); assert.equal(s.sent[0].mode, 'script'); assert.equal(s.sent[0].note_kind, 'bar'); assert.deepEqual(traces, ['gap']);
  const o = server(OLD_422, { status: 200, json: { ok: true, lines: ['Clear kick.'] } }); assert.equal((await barAsk(o.askPlan, way()))?.kind, 'lines'); assert.deepEqual(o.sent.map((q) => q.mode), ['script', 'lines']);
  const off = server(OLD_422, { status: 200, json: { ok: true, lines: ['Clear kick.'] } }); await barAsk(off.askPlan, undefined);
  assert.equal(bytes(off.sent[0]), bytes({ sentence: 'make it rain', bars: ['bar_001'], phrases: [], ...linesRequestFields({ family: 'bar', list: ['Hit kick on step 1.'], barCount: null }) }));
  const busy = await barAsk(server(() => ({ status: 503, json: {} })).askPlan, way()); assert.deepEqual(busy, { kind: 'refused', status: 503, message: 'The planner is busy right now. Try again in a moment.' });
});

// ---- the bar line from the service's order --------------------------------------------------------------------------------------------------------------------------------------------------------
const P = (ops: unknown[] = [], over: Record<string, unknown> = {}) => ({ kind: 'extend', source: 'bar_005', ...PHRASE_DEFAULTS, bars: 4, ...(ops.length > 0 ? { ops } : {}), ...over }) as unknown as PhraseParams;
test('1055 the service\'s order in the words of the 1050 line; a bar that is not there, or a line too long to show, is no line', () => {
  assert.equal(servedOrderLine(4, [4, 1, 2, 3]), 'bars 1 2 3 4 become 4 1 2 3');
  assert.equal(servedOrderLine(4, [1, 'bar_007', 3, 4]), 'bars 1 2 3 4 become 1 bar_007 3 4');
  assert.equal(servedOrderLine(4, [5]), null); assert.equal(servedOrderLine(200, Array.from({ length: 200 }, (_, i) => i + 1)), null);
  assert.equal(barOrderLine(4, P(), P([{ op: 'move', runs: [[4, 4]], after: 0 }])), 'bars 1 2 3 4 become 4 1 2 3', 'the same words as the local line');
});
test('1055 the Score is the note\'s own only when its head and steps give the drawn count', () => {
  assert.equal(scoreFits(4, P()), true); assert.equal(scoreFits(5, P()), false); assert.equal(scoreFits(3, P([{ op: 'delete', runs: [[1, 1]] }])), true); assert.equal(scoreFits(4, P([{ op: 'delete', runs: [[9, 9]] }])), false);
  assert.equal(scoreFits(7, { kind: 'transform', source: 'phrase_001', ops: [] } as unknown as PhraseParams), true, 'a Take\'s source is not counted here');
});

// ---- the setting's row ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1055 the settings row: its name, words that say on and off, the value shown, and a change saved', async () => {
  const seen: { name?: string; desc?: string; value?: boolean; change?: (v: boolean) => Promise<void> } = {};
  const row = { setName(n: string) { seen.name = n; return this; }, setDesc(d: string) { seen.desc = d; return this; }, addToggle(cb: (t: unknown) => unknown) { const t = { setValue(v: boolean) { seen.value = v; return t; }, onChange(f: (v: boolean) => Promise<void>) { seen.change = f; return t; } }; cb(t); return this; } };
  let saves = 0; const plugin = { settings: { askServiceInScriptMode: true }, saveSettings: async () => { saves++; } };
  scriptSettingRow(() => row as never, plugin);
  assert.equal(seen.name, SCRIPT_SETTING_NAME); assert.equal(SCRIPT_SETTING_NAME, 'Ask the service in script mode'); assert.match(seen.desc!, /On \(default\)/); assert.match(seen.desc!, /Off:/); assert.equal(seen.value, true);
  await seen.change!(false); assert.equal(plugin.settings.askServiceInScriptMode, false); assert.equal(saves, 1);
});

// 2026-11-28-1055 (mutation pass): the two limits exactly at their edge
test('1055 (mutation pass) a name of exactly 100 characters is kept and one of 101 is not; an order of exactly 400 bars is kept and one of 401 is not', async () => {
  const by = async (n: number) => ((await readScriptAnswer(answer({ lines: ['Copy bar 1.'], model: 'm'.repeat(n), card_version: 'c'.repeat(n) }), ok)) as { by: unknown }).by;
  assert.deepEqual(await by(100), { model: 'm'.repeat(100), card: 'c'.repeat(100) });
  assert.deepEqual(await by(101), {});
  const order = async (n: number) => ((await readScriptAnswer(answer({ lines: ['Copy bar 1.'], simulated_order: Array.from({ length: n }, () => 1) }), ok)) as { order: unknown }).order;
  assert.equal(((await order(400)) as unknown[]).length, 400);
  assert.equal(await order(401), null);
});

// ---- 2026-11-29-1058: the line is not shown when the order is unchanged -----------------------------------------------------------------------------------------------------------------------
const TWELVE = 'bars 1 2 3 4 5 6 7 8 9 10 11 12 become ';

test('1058 the service\'s order that is the one on screen is no line; the 12-bar swap and reverse still are', () => {
  assert.equal(servedOrderLine(4, [1, 2, 3, 4]), null);
  assert.equal(servedOrderLine(12, NUMBERS), null);
  assert.equal(servedOrderLine(1, [1]), null);
  assert.equal(servedOrderLine(12, [1, 2, 9, 4, 5, 6, 7, 8, 3, 10, 11, 12]), `${TWELVE}1 2 9 4 5 6 7 8 3 10 11 12`);
  assert.equal(servedOrderLine(12, [...NUMBERS].reverse()), `${TWELVE}12 11 10 9 8 7 6 5 4 3 2 1`);
  assert.equal(servedOrderLine(200, Array.from({ length: 200 }, (_, i) => 200 - i)), null, 'a changed order too long to show is still no line');          // 1058 (deliberate): the 1055 case above uses an unchanged order, which no longer reaches the length limit
});

test('1058 another count with the same bars in front is a change, and so is a new or a named bar', () => {
  assert.equal(servedOrderLine(4, [1, 2, 3]), 'bars 1 2 3 4 become 1 2 3', 'shorter');
  assert.equal(servedOrderLine(4, [1, 2, 3, 4, 1]), 'bars 1 2 3 4 become 1 2 3 4 1', 'longer, a copy');
  assert.equal(servedOrderLine(4, [1, 2, 3, 4, 'bar_007']), 'bars 1 2 3 4 become 1 2 3 4 bar_007', 'longer, a named bar');
  assert.equal(servedOrderLine(4, [1, 2, 'bar_007', 4]), 'bars 1 2 3 4 become 1 2 bar_007 4', 'a named bar at an old position');
  assert.equal(servedOrderLine(4, [1, 2, 3, 'new']), 'bars 1 2 3 4 become 1 2 3 new');
});

// through the production path: the REAL controller (the rig of the wiring tests: real composer and dialog, a fake service), from the service's reply to the card and the confirm
const served = (lines: string[], simulated_order: unknown): Svc => async () => ({ status: 200, json: { ...REPLY, version: '0.3.1', lines, simulated_order } });
const headed = async (service: Svc, autoApply = true): Promise<Rig> => { const r = rig({ service, drawn: 4, scriptMode: true, autoApply }); await r.ready(); r.type(HEAD4); await r.enter(); if (!autoApply) await r.enter(); assert.deepEqual(r.list(), [HEAD4]); return r; };
const barLines = (r: Rig): Array<string | null> => [...r.el.querySelectorAll('.forge-chat-suggestion-bars')].map((e) => e.textContent);
const orderTraces = (r: Rig): string[] => r.traces.filter((t) => /bar order/.test(t));
/** A card with no bar line is a whole card: its lines, its hint, nothing written yet; the next Enter writes them. */
async function cardThenConfirm(r: Rig, said: string, line: string, what: string): Promise<void> {
  const before = r.store.get(PH)!;
  await r.say(said);
  assert.equal(r.suggestion(), line, what); assert.deepEqual(barLines(r), [], `${what}: no bar line`);
  assert.equal([...r.el.querySelectorAll('.forge-chat-msg.is-suggestion .forge-chat-chosen')].pop()?.textContent, PREVIEW_HINT, `${what}: the card waits for its confirm`);
  assert.ok(!r.texts().some((t) => /refused/i.test(t)), `${what}: nothing is refused`);
  assert.equal(r.store.get(PH), before, `${what}: nothing is written before the confirm`);
  await r.enter();
  assert.equal(r.list().length, 2, `${what}: confirmed`); assert.ok(r.list()[1].startsWith(line), what);
}

test('1058 production path: a tempo change asked of the service (its order is the one on screen) shows its card with no bar line, and the confirm writes it', async () => {
  const r = await headed(served(['Make it 20 percent slower.'], [1, 2, 3, 4]));
  await cardThenConfirm(r, 'a bit slower please', 'Make it 20 percent slower.', 'tempo');
  assert.deepEqual(orderTraces(r), []);
});

test('1058 production path: `Make it 8 bars long.` shows no bar line, with the order the 0.3.x service sends (none) and with an unchanged one', async () => {
  for (const order of [null, [1, 2, 3, 4]]) {
    const r = await headed(served(['Make it 8 bars long.'], order));
    await cardThenConfirm(r, 'twice as long please', 'Make it 8 bars long.', `long, order ${bytes(order)}`);
    assert.deepEqual(orderTraces(r), [], bytes(order));
  }
});

test('1058 production path: both orders unchanged: no line and no console line', async () => {
  const r = await headed(served(['Keep bars 1 to 4.'], [1, 2, 3, 4]));
  await cardThenConfirm(r, 'keep them all', 'Keep bars 1 to 4.', 'both unchanged');
  assert.deepEqual(orderTraces(r), []);
});

test('1058 production path: the plugin knows the order is unchanged and the service says otherwise: the service\'s line does NOT stand in; one console line names the difference', async () => {
  const r = await headed(served(['Keep bars 1 to 4.'], [4, 1, 2, 3]));
  await cardThenConfirm(r, 'keep them all', 'Keep bars 1 to 4.', 'local unchanged');
  assert.deepEqual(orderTraces(r).map((t) => t.replace(/^.*?bar order/, 'bar order')), ['bar order differs: the plugin has the order unchanged (no line shown), the service has "bars 1 2 3 4 become 4 1 2 3"']);
});

test('1058 production path: the service says unchanged and the plugin does not: the plugin\'s line is shown; one console line names the difference', async () => {
  const r = await headed(served(['Move bar 4 to the start.'], [1, 2, 3, 4]));
  await r.say('last one first');
  assert.deepEqual(barLines(r), ['bars 1 2 3 4 become 4 1 2 3']);
  assert.deepEqual(orderTraces(r).map((t) => t.replace(/^.*?bar order/, 'bar order')), ['bar order differs: the plugin has "bars 1 2 3 4 become 4 1 2 3" (shown), the service has the order unchanged']);
});

test('1058 production path: the typed grammar\'s card (`Preview before applying`) for a step that leaves the order as it is has no bar line, and its confirm writes it', async () => {
  const r = await headed(served([], null), false);
  await cardThenConfirm(r, 'Keep bars 1 to 4.', 'Keep bars 1 to 4.', 'typed');
  assert.equal(r.requests.length, 0, 'the grammar read it');
});

test('1058 production path: a translated waiting line that changes the tempo has no bar line, and its confirm writes it', async () => {
  let n = 0;
  const r = await headed(async () => ({ status: 200, json: { ...REPLY, version: '0.3.1', ...(n++ === 0 ? { ok: false, error: 'not yet', lines: null, simulated_order: null } : { lines: ['Make it 20 percent slower.'], simulated_order: [1, 2, 3, 4] }) } }));
  await r.say('take it easy'); assert.deepEqual(r.list(), [HEAD4, 'Waiting: take it easy']);
  await r.say('Translate line 2.');
  assert.equal(r.suggestion(), 'Make it 20 percent slower.'); assert.deepEqual(barLines(r), []); assert.deepEqual(orderTraces(r), []);
  await r.enter();
  assert.ok(r.list()[1].startsWith('Make it 20 percent slower.'), r.list().join(' | '));
});
