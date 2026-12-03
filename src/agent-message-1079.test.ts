// 2026-12-02-1079 (stage 6 rework, driver's choice B) - `request.json` carries `message`: the user message the person's own agent answers, written by THIS plugin from its own packet as `{state, previous, prompt}`. forge-mcp hands it on as written and builds nothing.
// The service's link rule (which bar names it keeps) is private and is NOT here: the plugin keeps the bar names whenever the packet has them. The private service's golden cases are read from the sibling checkout at a pinned commit, for comparison only (never copied).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { REQUEST_FILE, REQUEST_MAX, agentMessageOf, readRequestFile } from './agent-handoff-core.ts';
import { pinnedSiblingFile } from './test-support/sibling-pin.ts';
import { ARR, EXTEND, OWN_KEY, PH, phraseWithHead, rig, type Svc } from './test-support/service-lines-rig.ts';
import { createAgentHandoff } from './agent-handoff-core.ts';

const SAY = 'exchange bars 1 and 2';          // 2026-12-03-1095 (deliberate): was 'swap bars 1 and 2', which the grammar now reads itself (shorthand for moves); test/fixtures/agent-handoff/request.json says the same
const hosted: Svc = async () => ({ status: 200, json: { ok: true, lines: ['Delete bar 4.'] } });
const parse = (m: string): any => JSON.parse(m);

async function asked(sentence: string, o: { arrangement?: boolean } = {}) {
  const r = o.arrangement ? rig({ path: ARR, service: hosted }) : await phraseWithHead(hosted, 4); if (o.arrangement) await r.ready();
  const files = new Map<string, string>(), active = { path: o.arrangement ? ARR : PH };
  const h = createAgentHandoff((r.ctl as any).agentHost, { adapter: { exists: async (p) => files.has(p) || [...files.keys()].some((k) => k.startsWith(`${p}/`)), read: async (p) => files.get(p)!, write: async (p, t) => { files.set(p, t); }, mkdir: async () => {} }, enabled: () => true, activePath: () => active.path, notice: () => {}, now: () => 1_795_000_000_000, rand: () => 0.5 });
  r.type(sentence); assert.equal(await h.ask(), true);
  return { text: files.get(REQUEST_FILE)!, file: JSON.parse(files.get(REQUEST_FILE)!) };
}

test('Ask writes `message` after the packet: one string, `{state, previous, prompt}`, from the packet and nothing else; the request has no other new field', async () => {
  const { file } = await asked(`  ${SAY} `);
  assert.deepEqual(Object.keys(file), ['v', 'id', 'time', 'note', 'list_hash', 'packet', 'message']); assert.equal(typeof file.message, 'string');
  assert.deepEqual(Object.keys(parse(file.message)), ['state', 'previous', 'prompt']);
  assert.deepEqual(parse(file.message), { state: { note_kind: 'phrase', script: [EXTEND], bar_count: 4, bar_numbers: [1, 2, 3, 4], bar_names: null }, previous: null, prompt: SAY });
  assert.deepEqual(Object.keys(parse(file.message).state), ['note_kind', 'script', 'bar_count', 'bar_numbers', 'bar_names']);
});

test('Ask in an arrangement puts the names of the notes it may use in the message, under `names`, and no key', async () => {
  const { file, text } = await asked('make the rock part quieter', { arrangement: true }); const m = parse(file.message);
  assert.equal(m.state.note_kind, 'arrangement'); assert.deepEqual(Object.keys(m.state.names), ['kits', 'phrases', 'arrangements', 'compositions']);
  assert.ok(m.state.names.kits.includes('rock') && m.state.names.phrases.includes('phrase_001')); assert.equal(m.state.bar_names, null);
  for (const secret of [OWN_KEY, 'user_anthropic_key']) assert.ok(!text.includes(secret), secret);
});

const names = (n: number, name = 'bar_005'): string[] => Array.from({ length: n }, () => name);
const phrase = (over: Record<string, unknown> = {}): Record<string, unknown> => ({ mode: 'script', note_kind: 'phrase', sentence: SAY, list: ['Delete bar 1.'], bar_count: 3, bar_numbers: [1, 2, 3], ...over });

test('the bar note names are kept whenever the packet has them, with or without a link in the sentence (the service\'s link rule is not here)', () => {
  for (const sentence of [SAY, 'put [[bar_007]] at bar 2', 'use bar_005 again', 'make it quieter']) assert.deepEqual(parse(agentMessageOf(phrase({ sentence, bar_names: names(3) }))).state.bar_names, names(3), sentence);
  assert.deepEqual(parse(agentMessageOf(phrase({ bar_names: ['bar_005', 'bar_005', 'bar_006'], previous: { sentence: 'swap them', question: 'Which two bars?' } }))).previous, { sentence: 'swap them', question: 'Which two bars?' });
});

test('bar names that are not one per bar number, or of a note that is not a phrase, are not sent', () => {
  assert.equal(parse(agentMessageOf(phrase({ bar_names: names(2) }))).state.bar_names, null);
  assert.equal(parse(agentMessageOf(phrase({ bar_names: names(3), note_kind: 'arrangement' }))).state.bar_names, null);
  assert.equal(parse(agentMessageOf(phrase({ bar_names: [] }))).state.bar_names, null); assert.equal(parse(agentMessageOf(phrase())).state.bar_names, null);
});

test('the message is built from named fields only: a key, a token or any other field of a packet stays out; the sentence is trimmed; a missing note kind is a phrase', () => {
  const m = agentMessageOf({ ...phrase({ note_kind: undefined, sentence: '  hello  ' }), user_anthropic_key: OWN_KEY, token: 't-123', extra: 'x', previous: { sentence: 'a', question: 'b', secret: 's' } } as Record<string, unknown>);
  assert.ok(!/sk-|t-123|extra|secret|user_anthropic_key/.test(m), m);
  assert.deepEqual(parse(m), { state: { note_kind: 'phrase', script: ['Delete bar 1.'], bar_count: 3, bar_numbers: [1, 2, 3], bar_names: null }, previous: { sentence: 'a', question: 'b' }, prompt: 'hello' });
  assert.deepEqual(parse(agentMessageOf({ mode: 'script', note_kind: 'arrangement', sentence: 'x', list: [], kits: ['rock'] })).state, { note_kind: 'arrangement', script: [], bar_count: null, bar_numbers: [], bar_names: null, names: { kits: ['rock'], phrases: [], arrangements: [], compositions: [] } });
});

test('the private service\'s own golden cases (script cases, pinned commit): the message says what the service\'s says, except that the plugin keeps the bar names (choice B)', (t) => {
  const got = pinnedSiblingFile('forge-transpile', 'tests/golden_agent_message_1070.json');
  if ('skip' in got) { t.skip(got.skip); return; }
  const cases = Object.values(JSON.parse(got.text).cases as Record<string, { request: Record<string, any>; message: string }>).filter((c) => c.request.mode === 'script');
  assert.ok(cases.length >= 3, `${cases.length} script cases`); let kept = 0;
  for (const { request, message } of cases) {
    const want = parse(message), have = parse(agentMessageOf(request)), usable = request.note_kind === 'phrase' && Array.isArray(request.bar_names) && request.bar_names.length === request.bar_numbers.length;
    assert.deepEqual(Object.keys(have), Object.keys(want)); assert.deepEqual(Object.keys(have.state), Object.keys(want.state));
    assert.deepEqual({ ...have, state: { ...have.state, bar_names: null } }, { ...want, state: { ...want.state, bar_names: null } }, 'everything but the bar names');
    assert.deepEqual(have.state.bar_names, usable ? request.bar_names : null);
    if (want.state.bar_names !== null) assert.deepEqual(have.state.bar_names, want.state.bar_names); else if (usable) kept++;
  }
  assert.ok(kept >= 1, 'a golden case where the service drops the names and the plugin keeps them: the divergence is exercised');
});

test('forge-mcp\'s fixture copy of the question is this client\'s, message included', () => {
  const mine = fs.readFileSync(path.join(process.cwd(), 'test/fixtures/agent-handoff/request.json'), 'utf8'), f = JSON.parse(mine);
  assert.equal(typeof f.message, 'string'); assert.equal(f.message, agentMessageOf(f.packet));
});

test('the plugin holds no rule of the private sentence service: no link rule, no written-bar pattern, in any source file that ships', () => {
  const NAMES = ['sentence_holds' + '_a_link', 'sentenceHolds' + 'ALink', 'holdsA' + 'Link', '_WRITTEN' + '_BAR', 'WRITTEN' + '_BAR', 'script_packet'];
  const hits: string[] = [];
  for (const dir of ['src', 'scripts']) for (const f of fs.readdirSync(path.join(process.cwd(), dir), { recursive: true, encoding: 'utf8' })) {
    if (!/\.(ts|mjs|js|css|json|html)$/.test(f) || /\.test\.|test-support|node_modules/.test(f)) continue;
    const text = fs.readFileSync(path.join(process.cwd(), dir, f), 'utf8');
    for (const n of NAMES) if (text.includes(n)) hits.push(`${dir}/${f}: ${n}`);
  }
  assert.deepEqual(hits, []);
});

test('an older request file with no message is still read back by the plugin; one whose message is not text is not', () => {
  const base = { v: 1, id: 'a', time: 't', note: 'n.md', list_hash: 'h', packet: { sentence: SAY } };
  assert.ok(readRequestFile(JSON.stringify(base))); assert.ok(readRequestFile(JSON.stringify({ ...base, message: '{}' })));
  assert.equal(readRequestFile(JSON.stringify({ ...base, message: 7 })), null);
});

test('the file with its message still fits what the plugin reads back (REQUEST_MAX) at the largest a phrase can ask: 60 lines of 300 characters, 200 bars', async () => {
  const list = Array.from({ length: 60 }, (_, i) => `Line ${i} `.padEnd(300, 'x')), numbers = Array.from({ length: 200 }, (_, i) => i + 1);
  const packet = phrase({ list, bar_count: 200, bar_numbers: numbers, bar_names: names(200, 'bar_005_long_name_x'), sentence: 'y'.repeat(500) });
  const file = JSON.stringify({ v: 1, id: 'mwm0nk74-i00000', time: new Date().toISOString(), note: 'phrases/phrase_001.md', list_hash: 'f'.repeat(8), packet, message: agentMessageOf(packet) }, null, 1);
  assert.ok(file.length < REQUEST_MAX, `${file.length} of ${REQUEST_MAX}`);
});
