// 2026-11-30-1071 (stage 6 C1) - your own agent suggests lines: `Ask my own agent` writes the question, `Preview my agent's answer` shows what it wrote, and the note changes only on the person's Enter. Through the REAL controller, composer, dialog and
// grammar (the rig of the service wiring tests), a fake hosted service that counts its calls, and an in-memory `.forge/agent/`. The shared fixtures forge-mcp's M1 reads are test/fixtures/agent-handoff/{request,answer}.json.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';

import { ANSWER_FILE, ASK_COMMAND_ID, PREVIEW_COMMAND_ID, REQUEST_FILE, RESULT_FILE, SAID, createAgentHandoff, listHash, packetOf, registerAgentHandoff, type AgentHandoff } from './agent-handoff-core.ts';
import { ARR, EXTEND, OWN_KEY, PH, SECRET_BODY, phraseWithHead, rig, type Rig, type Svc } from './test-support/service-lines-rig.ts';
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import type { RealPlugin } from './test-support/bundle-real-plugin.ts';

const FIXTURES = path.join(process.cwd(), 'test/fixtures/agent-handoff');
const SAY = 'exchange bars 1 and 2', MOVE = 'Move bar 1 after bar 2.';          // 2026-12-03-1095 (deliberate): was 'swap bars 1 and 2', which the grammar now reads itself (shorthand for moves): a sentence it cannot read goes to the agent
const KEPT = MOVE;          // 2026-12-03-1096 (deliberate): no `(you said: ...)` is written any more (the group keeps the words); was `${MOVE} (you said: ${SAY})`
const hosted: Svc = async () => ({ status: 200, json: { ok: true, lines: ['Delete bar 4.'] } });
const flush = async (): Promise<void> => { for (let i = 0; i < 600; i++) await Promise.resolve(); };

interface Side { r: Rig; files: Map<string, string>; notices: string[]; on: { value: boolean }; h: AgentHandoff; active: { path: string }; answer(over?: Record<string, unknown>, body?: Record<string, unknown>): void; result(): any; request(): any; note(): string; preview(): Promise<boolean> }
async function side(o: { r?: Rig; hooks?: Record<string, unknown> } = {}): Promise<Side> {
  const r = o.r ?? (await phraseWithHead(hosted, 4));
  const files = new Map<string, string>(), notices: string[] = [], on = { value: true }, active = { path: PH };
  const h = createAgentHandoff((r.ctl as any).agentHost, {
    adapter: { exists: async (p) => files.has(p) || [...files.keys()].some((k) => k.startsWith(`${p}/`)), read: async (p) => files.get(p)!, write: async (p, t) => { files.set(p, t); }, mkdir: async () => {} },
    enabled: () => on.value, activePath: () => active.path, notice: (t) => { notices.push(t); }, now: () => 1_795_000_000_000, rand: () => 0.5,
  });
  const request = (): any => JSON.parse(files.get(REQUEST_FILE)!);
  return { r, files, notices, on, h, active, request, result: () => (files.has(RESULT_FILE) ? JSON.parse(files.get(RESULT_FILE)!) : null), note: () => r.store.get(active.path)!,
    answer: (over = {}, body = { lines: [MOVE] }) => { files.set(ANSWER_FILE, JSON.stringify({ v: 1, request_id: request().id, agent: 'claude-code', card_version: 'card-60ebdc9b5616', answer: body, ...over })); },
    preview: async () => { const p = h.preview(); await flush(); return p; } };
}
/** Asked, and the answer written. */
async function asked(body?: Record<string, unknown>, o: Parameters<typeof side>[0] = {}): Promise<Side> {
  const s = await side(o); s.r.type(SAY); assert.equal(await s.h.ask(), true, s.notices.join(' / ')); s.answer({}, body); return s;
}

test('Ask writes the question: the script request with the note\'s state, no key, no token, nothing of the note\'s other text; the note and the service are untouched', async () => {
  const s = await side(); const note = s.note(); s.r.type(`  ${SAY} `);
  assert.equal(await s.h.ask(), true);
  const q = s.request();
  assert.deepEqual(Object.keys(q), ['v', 'id', 'time', 'note', 'list_hash', 'packet', 'message']); assert.equal(q.v, 1); assert.equal(q.note, PH); assert.equal(q.list_hash, listHash([EXTEND], 4));
  assert.deepEqual(q.packet, { mode: 'script', note_kind: 'phrase', sentence: SAY, list: [EXTEND], bar_count: 4, bar_numbers: [1, 2, 3, 4] });
  for (const secret of [OWN_KEY, 'user_anthropic_key', SECRET_BODY, 'token']) assert.ok(!s.files.get(REQUEST_FILE)!.includes(secret), secret);
  assert.equal(s.note(), note); assert.equal(s.r.requests.length, 0); assert.deepEqual([...s.files.keys()], [REQUEST_FILE]); assert.deepEqual(s.notices, [SAID.written]);
});

test('Ask in an arrangement sends the names of the notes it may use, and no key', async () => {
  const r = rig({ path: ARR, service: hosted }); await r.ready(); const s = await side({ r }); s.active.path = ARR; r.type('make the rock part quieter');
  assert.equal(await s.h.ask(), true, s.notices.join());
  const p = s.request().packet; assert.equal(p.note_kind, 'arrangement'); assert.ok(p.kits.includes('rock') && p.phrases.includes('phrase_001')); assert.ok(!('user_anthropic_key' in p) && !('previous' in p));
});

test('Preview shows the usual card and writes NOTHING to the note, with the one-Enter setting on too; the second Enter writes the lines, with the agent and the card on the group', async () => {
  const s = await asked(); const note = s.note();
  assert.equal(await s.preview(), true, s.r.texts().join(' / '));
  assert.equal(s.note(), note, 'nothing written'); assert.equal(s.r.requests.length, 0, 'the hosted service is not called');
  assert.match(s.r.suggestion(), /Move bar 1 after bar 2\./); assert.deepEqual(s.result(), { v: 1, request_id: s.request().id, outcome: 'previewed', why: '' });
  assert.ok(!s.r.texts().some((t) => /Asking the sentence service|did not accept/.test(t)), s.r.texts().join(' / '));
  await s.r.enter();
  assert.deepEqual(s.r.list(), [EXTEND, KEPT], s.note()); assert.equal(s.r.requests.length, 0);
  assert.match(s.note(), /"model":"agent:claude-code"/); assert.match(s.note(), /"card":"card-60ebdc9b5616"/); assert.match(s.note(), /"who":"service"/);
});

test('the answer is previewed even for a sentence the grammar reads (the command asked for the agent\'s answer)', async () => {
  const s = await side(); s.r.type('Delete bar 4.'); await s.h.ask(); s.answer({}, { lines: [MOVE] });
  assert.equal(await s.preview(), true); assert.match(s.r.suggestion(), /Move bar 1 after bar 2\./); assert.equal(s.r.requests.length, 0);
});

test('a suggestion already waiting for Enter is dropped: the next Enter writes the agent\'s lines, never the other ones', async () => {
  const s = await asked(); await s.r.say('please take the last one away'); assert.equal(s.r.requests.length, 1); assert.match(s.r.suggestion(), /Delete bar 4\./);
  assert.equal(await s.preview(), true, s.notices.join()); await s.r.enter();
  assert.deepEqual(s.r.list(), [EXTEND, KEPT]);
});

for (const [what, body, why] of [
  ['one bad line among good ones', { lines: [MOVE, 'Make it sparkle.'] }, /nothing of it was used.*Make it sparkle/],
  ['only unreadable lines', { lines: ['Make it sparkle.'] }, /No line of the answer could be used/],
  ['an error', { error: 'That is not a change to this note.' }, /refused: That is not a change to this note\./],
  ['a question', { question: 'Which bar do you mean?' }, /Your agent asks: Which bar do you mean\?/],
  ['lines that are not a list', { lines: 'Delete bar 1.' }, /refused/],
  ['a line with markup', { lines: ['Delete bar 1. <b>x</b>'] }, /refused/],
  ['more lines than a service may give', { lines: Array.from({ length: 13 }, () => 'Make it 1 percent slower.') }, /refused/],
] as Array<[string, Record<string, unknown>, RegExp]>) {
  test(`${what}: nothing is applied, no Waiting line, and result.json says why`, async () => {
    const records: unknown[] = []; const s = await asked(body, { r: await (async () => { const r = rig({ service: hosted, drawn: 4, hooks: { failedPrompts: { record: (i: unknown) => { records.push(i); }, known: () => null } } }); await r.ready(); await r.say(EXTEND); records.length = 0; return r; })() });
    const note = s.note();
    assert.equal(await s.preview(), false);
    assert.equal(s.note(), note); assert.equal(s.r.requests.length, 0);
    assert.equal(s.result().outcome, 'refused'); assert.match(s.result().why, why); assert.ok(!/the service/i.test(s.result().why), s.result().why);
    assert.ok(s.r.texts().some((t) => why.test(t)), s.r.texts().join(' / ')); assert.equal(records.length, 0, 'a refused answer is not a failed sentence');
    assert.ok(!/Waiting:/.test(s.note()));
  });
}

test('a gap writes nothing to the note, keeps ONE failure record with the proposal, and says it cannot be said yet', async () => {
  const records: any[] = []; const r = rig({ service: hosted, drawn: 4, hooks: { failedPrompts: { record: (i: unknown) => { records.push(i); }, known: () => null } } }); await r.ready(); await r.say(EXTEND); records.length = 0;
  const gap = { wanted: 'make bar 3 softer', closest: [], proposed: 'Make bar 3 softer.' };
  const s = await asked({ gap }, { r }); const note = s.note();
  assert.equal(await s.preview(), false); await flush();
  assert.equal(s.note(), note); assert.equal(s.result().outcome, 'gap'); assert.match(s.result().why, /This cannot be said yet\./);
  assert.equal(records.length, 1, JSON.stringify(records)); assert.deepEqual(records[0].gap, gap); assert.equal(records[0].service.result, 'gap'); assert.equal(records[0].sentence, SAY);
  assert.ok(r.texts().includes('This cannot be said yet.'), r.texts().join(' / '));
});

test('refused before the composer is touched: stale note, another bar count, a wrong id, a broken or oversize file, a bad agent or card, two kinds', async () => {
  const cases: Array<[string, (s: Side) => Promise<void> | void, string]> = [
    ['stale lines', async (s) => { await s.r.say('Delete bar 4.'); await s.r.enter(); }, SAID.stale],
    ['stale bar count', (s) => { s.r.el.querySelector('g.measure')!.remove(); }, SAID.stale],
    ['wrong id', (s) => s.answer({ request_id: 'someone-else' }), SAID.wrongId],
    ['broken', (s) => { s.files.set(ANSWER_FILE, '{"v":1,'); }, SAID.notJson],
    ['oversize', (s) => s.answer({}, { lines: [MOVE], error: null, question: 'x'.repeat(9000) }), SAID.tooLong],
    ['not an answer', (s) => { s.files.set(ANSWER_FILE, '[1]'); }, SAID.notAnswer],
    ['version 2', (s) => s.answer({ v: 2 }), SAID.notAnswer],
    ['bad agent', (s) => s.answer({ agent: 'a b/..' }), SAID.badAgent],
    ['long agent', (s) => s.answer({ agent: 'a'.repeat(41) }), SAID.badAgent],
    ['bad card', (s) => s.answer({ card_version: '<x>' }), SAID.badCard],
    ['two kinds', (s) => s.answer({}, { lines: [MOVE], error: 'no' }), SAID.oneKind],
    ['no kind', (s) => s.answer({}, {}), SAID.oneKind],
    ['an unknown kind', (s) => s.answer({}, { shell: 'rm' }), SAID.oneKind],
  ];
  for (const [what, spoil, why] of cases) {
    const s = await asked(); await spoil(s); await flush(); const note = s.note(), texts = s.r.texts().length;
    assert.equal(await s.preview(), false, what);
    assert.equal(s.note(), note, what); assert.equal(s.result().outcome, 'refused', what); assert.equal(s.result().why, why, what); assert.equal(s.notices.at(-1), why, what); assert.equal(s.r.texts().length, texts, `${what}: the dialog is untouched`);
  }
});

test('a question file that was changed into something that is not a sentence is not read: nothing reaches the composer', async () => {
  for (const spoil of [(q: any) => { q.packet.sentence = 'two\nlines'; }, (q: any) => { q.packet.sentence = 'x'.repeat(5000); }, (q: any) => { q.packet.sentence = '  '; }, (q: any) => { q.v = 2; }, (q: any) => { delete q.list_hash; }, (q: any) => { q.extra = 'x'.repeat(70000); }]) {
    const s = await asked(); const q = s.request(); spoil(q); s.files.set(REQUEST_FILE, JSON.stringify(q)); const texts = s.r.texts().length;
    assert.equal(await s.preview(), false); assert.equal(s.notices.at(-1), SAID.badRequest); assert.equal(s.r.texts().length, texts); assert.equal(s.result(), null);
  }
});

test('no question, no answer, another note, an empty composer, a bar: said, and nothing is written', async () => {
  const s = await side();
  await s.h.preview(); assert.equal(s.notices.at(-1), SAID.noQuestion);
  await s.h.ask(); assert.equal(s.notices.at(-1), SAID.empty); assert.equal(s.files.size, 0);
  s.r.type(SAY); await s.h.ask(); await s.h.preview(); assert.equal(s.notices.at(-1), SAID.noAnswer);
  s.answer(); s.active.path = 'bars/bar_001.md'; await s.h.preview(); assert.equal(s.notices.at(-1), SAID.otherNote(PH));
  await s.h.ask(); assert.equal(s.notices.at(-1), SAID.noComposer); assert.equal(s.result(), null);
});

test('a note with a Waiting line is refused, for the question and for the answer', async () => {
  const s = await asked(); s.r.store.set(PH, s.note().replace(`1. ${EXTEND}`, `1. ${EXTEND}\n2. Waiting: lose a bar`)); s.r.ctl.modified(PH); await flush();
  assert.equal(await s.preview(), false); assert.equal(s.result().why, SAID.waiting);
  s.files.delete(REQUEST_FILE); s.r.type(SAY); assert.equal(await s.h.ask(), false); assert.equal(s.notices.at(-1), SAID.waiting); assert.ok(!s.files.has(REQUEST_FILE));
});

test('a suggestion waiting for Enter for the SAME sentence is never applied by the preview: nothing is written, and the next Enter writes the agent\'s lines', async () => {
  const s = await asked(); await s.r.say(SAY); assert.equal(s.r.requests.length, 1); assert.match(s.r.suggestion(), /Delete bar 4\./); const note = s.note();
  assert.equal(await s.preview(), true, s.notices.join()); assert.equal(s.note(), note, 'the preview applied the waiting suggestion'); assert.match(s.r.suggestion(), /Move bar 1 after bar 2\./);
  await s.r.enter(); assert.deepEqual(s.r.list(), [EXTEND, KEPT]);
});

test('the question holds only the listed fields: a key or anything else a request carried stays out', () => {
  assert.deepEqual(packetOf({ mode: 'script', note_kind: 'phrase', sentence: 'x', user_anthropic_key: OWN_KEY, previous: { sentence: 'a', question: 'b' }, token: 't', list: [] }), { mode: 'script', note_kind: 'phrase', sentence: 'x', list: [] });
});

test('one answer, one preview: the next sentence goes to the service as ever', async () => {
  const s = await asked(); await s.preview(); await s.r.press({ key: 'Escape' }); await s.r.say('please take the last one away');
  assert.equal(s.r.requests.length, 1); assert.match(s.r.suggestion(), /Delete bar 4\./);
});

test('setting off: neither command writes a file, and no byte of a service request depends on the setting or on a question asked', async () => {
  const run = async (use: 'off' | 'on'): Promise<string> => {
    const s = await side(); s.on.value = use === 'on'; s.r.type(SAY); await s.h.ask(); await s.h.preview();
    if (use === 'off') { assert.equal(s.files.size, 0); assert.deepEqual(s.notices, [SAID.off, SAID.off]); } else assert.ok(s.files.has(REQUEST_FILE));
    await s.r.enter(); assert.equal(s.r.requests.length, 1); return JSON.stringify(s.r.requests);
  };
  assert.equal(await run('off'), await run('on'));
});

test('the shared fixtures: the question this note writes is test/fixtures/agent-handoff/request.json, and answer.json is accepted and previewed', async () => {
  const s = await side(); s.r.type(SAY); await s.h.ask();
  assert.equal(s.files.get(REQUEST_FILE), fs.readFileSync(path.join(FIXTURES, 'request.json'), 'utf8'));
  s.files.set(ANSWER_FILE, fs.readFileSync(path.join(FIXTURES, 'answer.json'), 'utf8'));
  assert.equal(await s.preview(), true, JSON.stringify(s.result())); assert.match(s.r.suggestion(), /Move bar 1 after bar 2\./);
});

test('the two commands', () => {
  const added: Array<{ id: string; name: string }> = [];
  registerAgentHandoff({ app: { vault: { adapter: {} as never }, workspace: { getActiveFile: () => null } }, addCommand: (c) => { added.push(c); } }, {} as never, { enabled: () => false, notice: () => {} });
  assert.deepEqual(added.map((c) => [c.id, c.name]), [[ASK_COMMAND_ID, 'Ask my own agent'], [PREVIEW_COMMAND_ID, 'Preview my agent\'s answer']]);
});

// ---- the real plugin ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
let real: RealPlugin;
before(async () => { real = await realMusicPlugin(); });

test('E2E on the real music plugin: ask, answer, preview, Enter; the file goes under .forge/agent and the note changes only on that Enter; a vault that is not score-first has no such command', async () => {
  const w = await musicTabsWorld(real);
  try {
    const target = (w.plugin as any).target, files = new Map<string, string>(), adapter = target.app.vault.adapter, toml = adapter.read;
    adapter.read = async (p: string) => { if (p === 'forge.toml') return toml(p); if (files.has(p)) return files.get(p); throw new Error('ENOENT'); };
    adapter.write = async (p: string, t: string) => { files.set(p, t); }; adapter.append = async (p: string, t: string) => { files.set(p, (files.get(p) ?? '') + t); };
    adapter.exists = async (p: string) => files.has(p) || [...files.keys()].some((k) => k.startsWith(`${p}/`)); adapter.mkdir = async () => {};
    target.settings.dialogHistory = {};
    const leaf = await w.restoreTab('forge-phrase', 'phrases/phrase_001.md'), view: any = w.viewOf(leaf), note = w.store.get('phrases/phrase_001.md')!;
    const type = (t: string): void => { const f: any = w.field(view); f.value = t; f.dispatchEvent(new (globalThis as any).window.Event('input', { bubbles: true })); };
    const run = async (id: string): Promise<void> => { (w.plugin.commands.get(id) as any).callback(); await w.settle(800); };
    target.app.workspace.getActiveFile = () => target.app.vault.getAbstractFileByPath('phrases/phrase_001.md');
    type(SAY); await run(ASK_COMMAND_ID); assert.equal(files.size, 0, 'the setting is off by default');
    target.settings.ownAgentSuggestsLines = true; await run(ASK_COMMAND_ID);
    const q = JSON.parse(files.get(REQUEST_FILE)!); assert.equal(q.packet.sentence, SAY); assert.equal(q.note, 'phrases/phrase_001.md');
    files.set(ANSWER_FILE, JSON.stringify({ v: 1, request_id: q.id, agent: 'claude-code', card_version: 'card-60ebdc9b5616', answer: { lines: ['Make it 20 percent slower.'] } }));
    await run(PREVIEW_COMMAND_ID);
    assert.equal(JSON.parse(files.get(RESULT_FILE)!).outcome, 'previewed', files.get(RESULT_FILE)); assert.equal(w.store.get('phrases/phrase_001.md'), note, 'nothing written yet');
    assert.match([...view.contentEl.querySelectorAll('.forge-chat-suggestion-description')].pop()?.textContent ?? '', /Make it 20 percent slower\./);
    await w.press(view, { key: 'Enter' }); await w.settle(800);
    assert.match(w.store.get('phrases/phrase_001.md')!, /Make it 20 percent slower\./); assert.match(w.store.get('phrases/phrase_001.md')!, /"model":"agent:claude-code"/);
  } finally { w.done(); }
  const toml = fs.readFileSync(path.join(process.cwd(), 'test/fixtures/score-first/music-playground.forge.toml'), 'utf8').replace('profile = "score_first"', '');
  const plain = await musicTabsWorld(real, {}, { toml });
  try { assert.equal(plain.plugin.commands.get(ASK_COMMAND_ID), undefined); assert.equal(plain.plugin.commands.get(PREVIEW_COMMAND_ID), undefined); } finally { plain.done(); }
});
