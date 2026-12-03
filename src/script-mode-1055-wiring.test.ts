// 2026-11-28-1055 (prompt stack stage 4B) - on the surface a person uses: the REAL controller (the plugin's own ports mapping, the real composer, dialog, bar list and failure list) against a FAKE service (no network). A free sentence goes in `script` mode;
// lines are previewed and written only on the second Enter, with the model and card on their group; a question and an error are as before; a `gap` is never applied and is kept in the failure list; an old service is asked in lines mode; the setting off asks
// exactly as before; a late answer changes nothing. Written RED first.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PH, ARR, BAR, EXTEND, rig, phraseWithHead, win, type Req, type Svc, type Rig } from './test-support/service-lines-rig.ts';
import { createReview } from './failed-prompt-setup-core.ts';
import { FAILED_FILE, parseQueue } from './failed-prompt-core.ts';
import { readGroups } from './group-note-core.ts';
import { splitSaid } from './sentence-list-core.ts';
import { grammarTable, LINES_INSTRUCTION } from './service-lines-core.ts';
import { asCustom } from './phrase-notes-core.ts';
import { writeListNote } from './sentence-list-note-core.ts';
import { replayGrammar } from './sentence-list-core.ts';
import { PHRASE_VAULT } from './test-support/phrase-list-fixtures.ts';

const plain = (l: readonly string[]): string[] => l.map((x) => splitSaid(x).line);
const MODEL = 'claude-haiku-4-5-20251001', CARD = 'card-c5b14ed461e7';
const reply = (over: Record<string, unknown>) => ({ status: 200, json: { ok: true, parsed_ok: true, plan: null, error: null, version: '0.3.1', lines: null, question: null, gap: null, simulated_order: null, card_version: CARD, model: MODEL, model_calls: 1, ...over } });
const script = (over: Record<string, unknown>): Svc => async () => reply(over);
const GAP = { wanted: 'reverse the whole phrase', closest: ['Move bar 4 to the start.', 'Move bar 4 after bar 1.'], proposed: 'Reverse the bars of SECRET-PROPOSAL.' };
const GAP_MESSAGE = 'This cannot be said yet. Closest lines: "Move bar 4 to the start.", "Move bar 4 after bar 1."';
const BACKWARDS = 'play the whole thing backwards';
const REPLACE = 'Bar 2 is replaced by [[bar_007]].';

/** The real failure list (store, port, tracker) over a map. */
function failures() {
  const files = new Map<string, string>(); let n = 0;
  const review = createReview({
    adapter: { read: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('ENOENT'); return t; }, write: async (p, t) => { files.set(p, t); }, append: async (p, t) => { files.set(p, (files.get(p) ?? '') + t); }, exists: async (p) => files.has(p) },
    dir: 'd', enabled: () => true, build: () => 'b', now: () => 1_800_000_000_000 + (n++) * 1000, rand: () => 0.42, warn: () => {}, vault: () => PHRASE_VAULT as never, active: () => null, applyLines: async () => ({ ok: true, message: '' }), copy: async () => {},
  });
  const records = async () => { await review.settle(); return parseQueue(files.get(`d/${FAILED_FILE}`) ?? '').records; };
  return { review, records, hooks: { failedPrompts: review.port } };
}
const headed = async (svc: Svc, over: Partial<Parameters<typeof rig>[0]> = {}, drawn = 4): Promise<Rig> => { const r = rig({ service: svc, drawn, scriptMode: true, ...over }); await r.ready(); r.type(EXTEND); await r.enter(); assert.deepEqual(r.list(), [EXTEND]); return r; };
const card = (r: Rig): string => [...r.el.querySelectorAll('.forge-chat-suggestion-bars')].map((e) => e.textContent ?? '').pop() ?? '';
/** A service whose next answer waits until it is released. */
function held(json: Record<string, unknown>) { let release: () => void = () => {}; const gate = new Promise<void>((res) => { release = res; }); const svc: Svc = async () => { await gate; return reply(json); }; return { svc, release: async () => { release(); for (let i = 0; i < 600; i++) await Promise.resolve(); } }; }

// ---- the request and the answer -------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1055 a free sentence goes in script mode: the note\'s lines, the drawn bars, the sentence and the own key; no grammar table, no vault names', async () => {
  const r = await headed(script({ lines: ['Move bar 4 to the start.'] }));
  await r.say('last one first please');
  assert.equal(r.requests.length, 1);
  assert.deepEqual(Object.keys(r.requests[0]).sort(), ['bar_count', 'bar_numbers', 'list', 'mode', 'note_kind', 'sentence', 'user_anthropic_key']);
  assert.equal(r.requests[0].mode, 'script'); assert.deepEqual(r.requests[0].list, [EXTEND]); assert.deepEqual(r.requests[0].bar_numbers, [1, 2, 3, 4]);
});

test('1055 lines: nothing is written by the first Enter; the second writes them (2026-12-03-1096: with no (you said:) marker), and the group says the model and the card', async () => {
  const r = await headed(script({ lines: ['Move bar 4 to the start.', 'Delete bar 4.'] }));
  const before = r.store.get(PH)!;
  await r.say('last one first and drop the new last');
  assert.equal(r.store.get(PH), before, 'nothing before the confirm');
  assert.match(r.suggestion(), /Move bar 4 to the start\./);
  await r.enter();
  assert.deepEqual(r.list(), [EXTEND, 'Move bar 4 to the start.', 'Delete bar 4.']);          // 2026-12-03-1096 (deliberate): no `(you said: ...)` is written any more (the group keeps the words)
  const groups = readGroups(r.store.get(PH)!).groups;
  assert.equal(groups.length, 2);
  assert.equal('model' in groups[0], false, 'the typed head is no answer of a model'); assert.equal('card' in groups[0], false);
  assert.deepEqual([groups[1].model, groups[1].card, groups[1].who, groups[1].p], [MODEL, CARD, 'service', 'last one first and drop the new last']);
  assert.match(r.store.get(PH)!, new RegExp(`"who":"service","model":"${MODEL}","card":"${CARD}"`), 'where 1050 kept room for them');
});

test('1055 with `Preview before applying` on, a script answer is previewed and confirmed the same way', async () => {
  const r = rig({ service: script({ lines: ['Delete bar 2.'] }), drawn: 4, scriptMode: true, autoApply: false }); await r.ready();
  await r.say(EXTEND); await r.enter(); assert.deepEqual(r.list(), [EXTEND]);
  await r.say('lose the second'); assert.deepEqual(r.list(), [EXTEND], 'previewed only');
  await r.enter(); assert.deepEqual(plain(r.list()), [EXTEND, 'Delete bar 2.']);
});

test('1055 a question goes back to the person; the next sentence carries it, in script mode', async () => {
  let n = 0;
  const r = await headed(async () => (n++ === 0 ? reply({ question: 'Which two bars?' }) : reply({ lines: ['Delete bar 2.'] })));
  const before = r.store.get(PH)!;
  await r.say('swap them'); assert.equal(r.store.get(PH), before); assert.ok(r.texts().includes('The service asks: Which two bars?'));
  await r.say('the second one, get rid of it');
  assert.equal(r.requests[1].mode, 'script'); assert.deepEqual(r.requests[1].previous, { sentence: 'swap them', question: 'Which two bars?' });
});

test('1055 an error is the refusal as it was, and the sentence is kept waiting as before', async () => {
  const r = await headed(script({ ok: false, error: 'That cannot be done here.' }));
  await r.say('do the impossible');
  assert.ok(r.texts().includes('The service refused: That cannot be done here.'));
  assert.deepEqual(r.list(), [EXTEND, 'Waiting: do the impossible']);
});

test('1055 a reply with two of the four is an error of the service: nothing of it is applied', async () => {
  const r = await headed(script({ lines: ['Delete bar 2.'], gap: GAP }));
  await r.say('mixed answer');
  assert.ok(r.texts().includes('The service refused: The service\'s answer could not be read.')); assert.equal(r.suggestion(), '');
  assert.deepEqual(r.list(), [EXTEND, 'Waiting: mixed answer']);
});

// ---- the gap ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1055 a gap: `This cannot be said yet.` and the closest lines; NOTHING is written, no waiting line; one record with the gap in the failure list; the console says only that it was a gap', async () => {
  const f = failures(); const r = await headed(script({ gap: GAP }), { hooks: f.hooks });
  const before = r.store.get(PH)!;
  await r.say(BACKWARDS);
  assert.equal(r.store.get(PH), before, 'the note is byte for byte what it was');
  assert.ok(r.texts().includes(GAP_MESSAGE), r.texts().join('\n')); assert.ok(!r.texts().some((t) => /The service refused|Kept as line/.test(t)));
  assert.equal(r.suggestion(), '', 'no card to confirm'); assert.ok(!r.el.textContent!.includes('SECRET-PROPOSAL'), 'the proposal is for the failure list');
  await r.enter(); assert.equal(r.store.get(PH), before, 'a second Enter applies nothing');
  const recs = await f.records();
  assert.ok(recs.every((x) => x.sentence === BACKWARDS)); assert.equal(recs.filter((x) => x.gap !== undefined).length, 1);
  assert.deepEqual(recs[0].gap, GAP); assert.deepEqual(recs[0]['service-result'], { result: 'gap', text: '' }); assert.deepEqual(recs[0].lines, [EXTEND]); assert.equal(recs[0]['bar-count'], 4); assert.ok(recs[0]['grammar-error']);
  const logged = r.traces.join('\n'); assert.match(logged, /gap/); assert.ok(!/SECRET-PROPOSAL|Move bar 4 to the start|reverse the whole phrase/.test(logged), logged);
});

test('1055 one gap, one record', async () => {
  const f = failures(); const r = await headed(script({ gap: GAP }), { hooks: f.hooks });
  await r.say(BACKWARDS); assert.equal((await f.records()).length, 1);
});

test('1055 with the failure list off (no port) a gap still writes nothing and says so', async () => {
  const r = await headed(script({ gap: GAP })); const before = r.store.get(PH)!;
  await r.say(BACKWARDS); assert.equal(r.store.get(PH), before); assert.ok(r.texts().includes(GAP_MESSAGE));
});

test('1055 a gap after Esc: nothing written, nothing said as a gap, no gap record (it is a cancel, as every dropped answer)', async () => {
  const f = failures(); const h = held({ gap: GAP }); const r = await headed(h.svc, { hooks: f.hooks }); const before = r.store.get(PH)!;
  await r.say(BACKWARDS); await r.press({ key: 'Escape' }); await h.release();
  assert.equal(r.store.get(PH), before); assert.ok(!r.texts().includes(GAP_MESSAGE));
  assert.deepEqual((await f.records()).map((x) => [x['service-result'].result, x.gap]), [['cancelled', undefined]]);
});

test('1055 a gap after the note changed: dropped, said, no record, the hand edit stands', async () => {
  const f = failures(); const h = held({ gap: GAP }); const r = await headed(h.svc, { hooks: f.hooks });
  await r.say(BACKWARDS);
  const edited = r.store.get(PH)!.replace('# Recipe', '2. Delete bar 2.\n\n# Recipe'); r.store.set(PH, edited); await r.ctl.inspect(PH);
  await h.release();
  assert.equal(r.store.get(PH), edited); assert.ok(!r.texts().includes(GAP_MESSAGE)); assert.deepEqual(await f.records(), []);
});

test('1055 a gap, or lines, after Detach: the custom note\'s bytes stay, no record', async () => {
  for (const json of [{ gap: GAP }, { lines: ['Delete bar 2.'] }]) {
    const f = failures(); const h = held(json); const r = await headed(h.svc, { hooks: f.hooks });
    await r.say(BACKWARDS);
    const custom = asCustom(r.store.get(PH)!); r.store.set(PH, custom); await r.ctl.inspect(PH);
    await h.release();
    assert.equal(r.store.get(PH), custom); assert.deepEqual(await f.records(), []); assert.ok(!r.texts().includes(GAP_MESSAGE));
  }
});

test('1055 a gap for a bar note: said, the bar unchanged, one record with the gap', async () => {
  const f = failures(); const r = rig({ path: BAR, service: script({ gap: GAP }), scriptMode: true, hooks: f.hooks }); await r.ready(); const before = r.store.get(BAR)!;
  await r.say('make the kick sound like thunder');
  assert.equal(r.requests[0].mode, 'script'); assert.equal(r.requests[0].note_kind, 'bar'); assert.equal(r.store.get(BAR), before); assert.ok(r.texts().includes(GAP_MESSAGE), r.texts().join('\n'));
  const recs = await f.records(); assert.equal(recs.length, 1); assert.deepEqual([recs[0].kind, recs[0]['service-result'].result, recs[0].gap], ['bar', 'gap', GAP]);
});

test('1055 a gap for a bar note after Esc is a cancel: no gap record, nothing said as a gap', async () => {
  const f = failures(); const h = held({ gap: GAP }); const r = rig({ path: BAR, service: h.svc, scriptMode: true, hooks: f.hooks }); await r.ready(); const before = r.store.get(BAR)!;
  await r.say('make the kick sound like thunder'); await r.press({ key: 'Escape' }); await h.release();
  assert.equal(r.store.get(BAR), before); assert.ok(!r.texts().includes(GAP_MESSAGE)); assert.deepEqual((await f.records()).map((x) => x.gap), [undefined]);
});

test('1055 lines for a bar note in script mode are checked by the bar grammar and applied on the second Enter', async () => {
  const r = rig({ path: BAR, service: script({ lines: ['Clear kick.', 'Make it sparkle.'] }), scriptMode: true }); await r.ready(); const before = r.store.get(BAR)!;
  await r.say('no more kick'); assert.equal(r.store.get(BAR), before); assert.ok(r.texts().some((t) => /Left out of the service's answer/.test(t)));
  await r.enter(); assert.ok(r.list().includes('Clear kick.'));
});

const WAITING_NOTE = async (answers: Array<Record<string, unknown>>, f: ReturnType<typeof failures>) => {
  let n = 0; const r = await headed(async () => reply(answers[Math.min(n++, answers.length - 1)]), { hooks: f.hooks });
  await r.say('do the impossible'); assert.deepEqual(r.list(), [EXTEND, 'Waiting: do the impossible']);
  return r;
};

test('1055 a gap for `Translate line N`: said, the waiting line stays, no card, one record with the gap and the waiting words', async () => {
  const f = failures(); const r = await WAITING_NOTE([{ ok: false, error: 'not yet' }, { gap: GAP }], f); const before = r.store.get(PH)!;
  await r.say('Translate line 2.');
  assert.equal(r.store.get(PH), before); assert.ok(r.texts().includes(GAP_MESSAGE), r.texts().join('\n')); assert.equal(r.suggestion(), '');
  const gaps = (await f.records()).filter((x) => x.gap !== undefined); assert.equal(gaps.length, 1); assert.equal(gaps[0].sentence, 'do the impossible');
});

test('1055 a gap for a sentence typed after a waiting line: the blocked message carries it, nothing is added, one record', async () => {
  const f = failures(); const r = await WAITING_NOTE([{ ok: false, error: 'not yet' }, { gap: GAP }], f); const before = r.store.get(PH)!;
  await r.say(BACKWARDS);
  assert.equal(r.store.get(PH), before); assert.ok(r.texts().some((t) => t.includes(GAP_MESSAGE) && /Line 2 is waiting/.test(t)), r.texts().join('\n'));
  const gaps = (await f.records()).filter((x) => x.gap !== undefined); assert.deepEqual(gaps.map((x) => x.sentence), [BACKWARDS]);
});

test('1055 a translation from a script answer: the group that held the waiting line says the model and the card', async () => {
  const r = await WAITING_NOTE([{ ok: false, error: 'not yet' }, { lines: ['Delete bar 2.'], simulated_order: [1, 3, 4] }], failures());
  await r.say('Translate line 2.'); await r.enter();
  assert.deepEqual(plain(r.list()), [EXTEND, 'Delete bar 2.']);
  const groups = readGroups(r.store.get(PH)!).groups; assert.equal(groups.length, 2); assert.deepEqual([groups[1].model, groups[1].card, groups[1].p], [MODEL, CARD, 'do the impossible']); assert.equal('model' in groups[0], false);
});

test('1055 a gap for a sentence with place words (asked BEFORE any repair is offered): nothing written, no waiting line, exactly one record with the gap', async () => {
  const f = failures(); const r = await headed(script({ gap: GAP }), { hooks: f.hooks }); const before = r.store.get(PH)!;
  await r.say('Move bars 4 to 2 before bar 1.');
  assert.equal(r.requests.length, 1); assert.equal(r.store.get(PH), before); assert.ok(r.texts().includes(GAP_MESSAGE), r.texts().join('\n'));
  assert.deepEqual((await f.records()).map((x) => x.gap), [GAP]);
});

test('1055 after a gap the next refused sentence keeps its waiting line, as before', async () => {
  let n = 0; const r = await headed(async () => reply(n++ === 0 ? { gap: GAP } : { ok: false, error: 'no' }));
  await r.say(BACKWARDS); assert.deepEqual(r.list(), [EXTEND]);
  await r.say('do the impossible'); assert.deepEqual(r.list(), [EXTEND, 'Waiting: do the impossible']);
});

test('1055 a gap that comes back after Esc on `Translate line N`, or after Detach: no gap record', async () => {
  for (const leave of ['escape', 'detach'] as const) {
    const f = failures(); let release: () => void = () => {}; const gate = new Promise<void>((res) => { release = res; }); let n = 0;
    const r = await headed(async () => { if (n++ === 0) return reply({ ok: false, error: 'not yet' }); await gate; return reply({ gap: GAP }); }, { hooks: f.hooks });
    await r.say('do the impossible'); await r.say('Translate line 2.');
    if (leave === 'escape') await r.press({ key: 'Escape' }); else { r.store.set(PH, asCustom(r.store.get(PH)!)); await r.ctl.inspect(PH); }
    const before = r.store.get(PH)!; release(); for (let i = 0; i < 600; i++) await Promise.resolve();
    assert.equal(r.store.get(PH), before, leave); assert.deepEqual((await f.records()).filter((x) => x.gap !== undefined), [], leave);
  }
});

// ---- the fallback and the setting -------------------------------------------------------------------------------------------------------------------------------------------------------------------
const OLD: Svc = async (q: Req) => (q.mode === 'script' ? { status: 422, json: { detail: [{ type: 'literal_error', loc: ['body', 'mode'], msg: 'Input should be \'lines\'' }] } } : { status: 200, json: { ok: true, version: '0.2.55', lines: ['Delete bar 2.'], question: null } });

test('1055 an old service: lines mode instead, silently, with the old request; the next sentence goes straight there; the group has no model or card', async () => {
  const r = await headed(OLD);
  await r.say('lose the second');
  assert.deepEqual(r.requests.map((q) => q.mode), ['script', 'lines']); assert.deepEqual(r.requests[1].grammar, grammarTable('phrase')); assert.equal(r.requests[1].instruction, LINES_INSTRUCTION);
  assert.ok(!r.texts().some((t) => /script|lines mode|422|refused/.test(t)), 'nothing is said of it');
  await r.enter(); assert.deepEqual(plain(r.list()), [EXTEND, 'Delete bar 2.']);
  assert.equal(readGroups(r.store.get(PH)!).groups.some((g) => 'model' in g || 'card' in g), false);
  await r.say('lose the second again'); assert.deepEqual(r.requests.map((q) => q.mode), ['script', 'lines', 'lines']);
});

test('1055 the memory is the session\'s: the bar composer of the same controller goes straight to lines mode', async () => {
  const r = await headed(OLD); await r.say('lose the second');
  r.panes[0].path = BAR; r.ctl.syncBars(); for (let i = 0; i < 400; i++) await Promise.resolve();
  await r.say('make the kick sound like thunder');
  assert.deepEqual(r.requests.map((q) => q.mode), ['script', 'lines', 'lines']); assert.equal(r.requests[2].note_kind, 'bar');
});

test('1055 an old service that says only its version at /health: asked, then lines mode', async () => {
  let health = 0;
  const r = await headed(async (q: Req) => (q.mode === 'script' ? { status: 422, json: { detail: [{ type: 'missing', loc: ['body', 'bars'] }] } } : { status: 200, json: { ok: true, lines: ['Delete bar 2.'] } }), { hooks: { serviceVersion: async () => { health++; return '0.2.40'; } } });
  await r.say('lose the second'); assert.deepEqual(r.requests.map((q) => q.mode), ['script', 'lines']); assert.equal(health, 1);
});

test('1055 Esc while an old service answers: no second request', async () => {
  let release: () => void = () => {}; const gate = new Promise<void>((res) => { release = res; });
  const r = await headed(async (q: Req) => { await gate; return OLD(q); });
  await r.say('lose the second'); await r.press({ key: 'Escape' }); release(); for (let i = 0; i < 600; i++) await Promise.resolve();
  assert.deepEqual(r.requests.map((q) => q.mode), ['script']);
});

test('1055 Detach, or the plugin unloading, while an old service answers: no second request', async () => {
  for (const leave of ['detach', 'dispose'] as const) {
    let release: () => void = () => {}; const gate = new Promise<void>((res) => { release = res; });
    const r = await headed(async (q: Req) => { await gate; return OLD(q); });
    await r.say('lose the second');
    if (leave === 'detach') { r.store.set(PH, asCustom(r.store.get(PH)!)); await r.ctl.inspect(PH); } else r.ctl.dispose();
    release(); for (let i = 0; i < 600; i++) await Promise.resolve();
    assert.deepEqual(r.requests.map((q) => q.mode), ['script'], leave);
  }
});

test('1055 an Esc on a bar earlier does not stop the fallback of the next bar sentence', async () => {
  let first = true; let release: () => void = () => {}; const gate = new Promise<void>((res) => { release = res; });
  const r = rig({ path: BAR, scriptMode: true, service: async (q: Req) => { if (first) { first = false; await gate; return { status: 503, json: {} }; } return OLD(q); } }); await r.ready();
  await r.say('make the kick sound like thunder'); await r.press({ key: 'Escape' }); release(); for (let i = 0; i < 600; i++) await Promise.resolve();
  await r.say('make the snare sound like rain'); assert.deepEqual(r.requests.map((q) => q.mode), ['script', 'script', 'lines']);
});

test('1055 the setting off: every request is byte for byte the request of a plugin without the setting, for a phrase, an arrangement, a bar and a translation', async () => {
  const run = async (scriptMode: boolean | undefined): Promise<string[]> => {
    const sent: string[] = [];
    for (const path of [PH, ARR, BAR]) {
      const r = rig({ path, drawn: path === PH ? 4 : undefined, names: path === PH ? ['bar_005', 'bar_005', 'bar_005', 'bar_005'] : undefined, service: async () => ({ status: 200, json: { ok: false, error: 'no', lines: null, question: null } }), ...(scriptMode === undefined ? {} : { scriptMode }) });
      await r.ready(); if (path === PH) await r.say(EXTEND);
      await r.say('do the impossible'); if (path !== BAR) await r.say('Translate line ' + (path === PH ? 2 : 1) + '.');
      sent.push(...r.requests.map((q) => JSON.stringify(q)));
    }
    return sent;
  };
  const was = await run(undefined), off = await run(false), on = await run(true);
  assert.equal(was.length, 5); assert.deepEqual(off, was); assert.ok(on.some((q) => q.includes('"mode":"script"')), 'control: the setting on asks otherwise');
});

test('1055 the setting is read at every sentence', async () => {
  let on = true; const r = await headed(script({ ok: false, error: 'no' }), { scriptMode: () => on });
  await r.say('do the impossible'); on = false; await r.say('Translate line 2.');
  assert.deepEqual(r.requests.map((q) => q.mode), ['script', 'lines']);
});

test('1055 a hand-edited Description asked from the strip is asked the old way, setting on (no mode at all)', async () => {
  const r = await headed(async () => ({ status: 200, json: { ok: false, error: 'no', plan: null } }));
  r.store.set(PH, r.store.get(PH)!.replace(/1\. Extend[^\n]*/, '1. make it purple')); await r.ctl.inspect(PH);          // (no line can be read: the strip offers the service)
  await r.ctl.ask(PH); for (let i = 0; i < 400; i++) await Promise.resolve();
  assert.equal(r.requests.length, 1); assert.deepEqual(Object.keys(r.requests[0]).sort(), ['bars', 'phrases', 'sentence', 'user_anthropic_key']);
});

// ---- the bar line from the service ------------------------------------------------------------------------------------------------------------------------------------------------------------------
const orderCase = async (lines: string[], simulated_order: unknown, over: Record<string, unknown> = {}) => {
  const r = await headed(script({ lines, simulated_order, ...over }));
  await r.say('shuffle it somehow');
  return r;
};

test('1055 the local bar line is left out (a bar is replaced): the card shows the service\'s order, in the 1050 words', async () => {
  const r = await orderCase([REPLACE], [1, 'bar_007', 3, 4]);
  assert.equal(card(r), 'bars 1 2 3 4 become 1 bar_007 3 4');
});

test('1055 both orders there and the same: shown once, no console line; they differ: the plugin\'s is shown and ONE console line names the difference', async () => {
  const same = await orderCase(['Move bar 4 to the start.'], [4, 1, 2, 3]);
  assert.equal(card(same), 'bars 1 2 3 4 become 4 1 2 3'); assert.equal(same.traces.filter((t) => /bar order/.test(t)).length, 0);
  const differ = await orderCase(['Move bar 4 to the start.'], [1, 4, 2, 3]);
  assert.equal(card(differ), 'bars 1 2 3 4 become 4 1 2 3');
  const said = differ.traces.filter((t) => /bar order/.test(t)); assert.equal(said.length, 1); assert.match(said[0], /bars 1 2 3 4 become 4 1 2 3/); assert.match(said[0], /bars 1 2 3 4 become 1 4 2 3/);
  assert.ok(!differ.texts().some((t) => /become 1 4 2 3/.test(t)), 'no visible change');
});

test('1055 no service order where it would not be true: null, a dropped line, a bar that is not there, a Score that changed while the service thought, a Score behind the note', async () => {
  assert.equal(card(await orderCase([REPLACE], null)), '');
  assert.equal(card(await orderCase([REPLACE, 'Make it sparkle.'], [1, 'bar_007', 3, 4])), '');
  assert.equal(card(await orderCase([REPLACE], [1, 'bar_007', 3, 9])), '');
  const h = held({ lines: [REPLACE], simulated_order: [1, 'bar_007', 3, 4] }); const r = await headed(h.svc); await r.say('shuffle it somehow');
  r.el.querySelector('.forge-rhythm-score-host svg')!.appendChild(win.document.createElementNS('http://www.w3.org/2000/svg', 'g')).setAttribute('class', 'measure'); await h.release();
  assert.match(r.suggestion(), /replaced by/); assert.equal(card(r), '');
  const behind = await headed(script({ lines: [REPLACE], simulated_order: [1, 'bar_007', 3, 4, 5] }), {}, 5); await behind.say('shuffle it somehow');
  assert.match(behind.suggestion(), /replaced by/); assert.equal(card(behind), '', 'the head makes 4 bars, the Score draws 5: the Score is behind the note');
});

test('1055 `Translate line N` shows the service\'s order only when line N is the last line: the service saw the lines before it, not the ones after', async () => {
  for (const after of [[], ['Delete bar 4.']]) {
    const r = await WAITING_NOTE([{ ok: false, error: 'not yet' }, { lines: [REPLACE], simulated_order: [1, 'bar_007', 3, 4] }], failures());
    const list = [EXTEND, 'Waiting: do the impossible', ...after];
    const w = writeListNote(r.store.get(PH)!, 'phrase_001', 'phrase', { params: replayGrammar(list, 'phrase', { vault: PHRASE_VAULT as never }).params, list });
    assert.ok(w.ok); r.store.set(PH, (w as { text: string }).text); await r.ctl.inspect(PH);
    await r.say('Translate line 2.');
    assert.match(r.suggestion(), /replaced by/); assert.equal(card(r), after.length === 0 ? 'bars 1 2 3 4 become 1 bar_007 3 4' : '', JSON.stringify(after));
  }
});
