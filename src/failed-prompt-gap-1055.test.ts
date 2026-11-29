// 2026-11-28-1055 (prompt stack stage 4B) - the failure list keeps a GAP: one record with `gap: { wanted, closest, proposed }` (strings 300 characters, at most 5 closest lines), carried through every rewrite of the queue file, said in the weekly list and on
// the review tab. A record without a gap is what it always was, byte for byte. Written RED first.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { FAILED_FILE, FP_LIMITS, RESOLVED_FILE, exportLines, failureList, gapWords, makeRecord, parseQueue, queueText, resolve, unresolve, type FailedRecord, type FailureInput } from './failed-prompt-core.ts';
import { createFailedStore, type FileAdapter } from './failed-prompt-store.ts';
import { createReview, createTracker, type FailedPromptsPort } from './failed-prompt-setup-core.ts';
import { mountReviewTab } from './failed-prompt-tab-dom.ts';
import { PHRASE_VAULT } from './test-support/phrase-list-fixtures.ts';

const DIR = '.obsidian/plugins/forge-actions';
const META = { id: 'fp-a-000001', time: '2026-11-28T10:00:00.000Z', build: '0.6.1 music abc', vaultId: 'v-abc' };
const GAP = { wanted: 'reverse the whole phrase', closest: ['Move bar 12 to the start.', 'Move bar 12 after bar 1.'], proposed: 'Reverse the bars.' };
const INPUT: FailureInput = { kind: 'phrase', sentence: 'play the whole thing backwards', lines: ['Extend [[bar_005]] to 12 bars, repeating with fills.'], barCount: 12, grammarError: { message: 'Expected a verb', column: 1 }, service: { result: 'gap' }, gap: GAP };
const PLAIN: FailureInput = { kind: 'phrase', sentence: 'swap them', lines: ['Keep bars 1 to 2.'], barCount: 4, grammarError: { message: 'bad', column: 1 }, service: { result: 'none' } };
/** A line of the queue as the plugin before 1055 wrote it. */
const OLD_LINE = '{"id":"fp-old-000001","time":"2026-11-21T01:02:03.000Z","build":"0.5.41 music abc","vault-id":"v-abc","kind":"phrase","sentence":"swap them","lines":["Keep bars 1 to 2."],"bar-count":4,"grammar-error":{"message":"bad","column":1},"service-result":{"result":"refused","text":"no"},"resolution":null,"cut":["lines"]}';

test('1055 a gap record: the service result is `gap`, the gap is kept whole; the record without a gap has the fields it always had', () => {
  const r = makeRecord(INPUT, META);
  assert.deepEqual(r.gap, GAP); assert.deepEqual(r['service-result'], { result: 'gap', text: '' }); assert.equal('cut' in r, false);
  const old = makeRecord(PLAIN, META);
  assert.deepEqual(Object.keys(old), ['id', 'time', 'build', 'vault-id', 'kind', 'sentence', 'lines', 'bar-count', 'grammar-error', 'service-result', 'resolution']);
});

test('1055 the gap\'s limits: strings 300 characters, at most 5 closest lines, control characters out, entries that are not text left out; a cut is said', () => {
  const r = makeRecord({ ...INPUT, gap: { wanted: 'w'.repeat(301), proposed: 'a\nb', closest: ['1', 2 as never, '3', '4', '5', '6', '7'] } }, META);
  assert.equal(r.gap!.wanted.length, 300); assert.equal(r.gap!.proposed, 'a b'); assert.deepEqual(r.gap!.closest, ['1', '3', '4', '5', '6']); assert.deepEqual(r.cut, ['gap']);
  assert.deepEqual(makeRecord({ ...INPUT, gap: { wanted: 'w', proposed: 'p', closest: ['c'.repeat(301)] } }, META).cut, ['gap']);
  assert.equal('cut' in makeRecord({ ...INPUT, gap: { wanted: 'w'.repeat(300), proposed: 'p', closest: ['a', 'b', 'c', 'd', 'e'] } }, META), false, 'exactly at the limits nothing is cut');
});

test('1055 the record stays within 8 KB even when every text is at its limit in three-byte characters: the lines go first, then closest lines', () => {
  const wide = '€';
  const r = makeRecord({ kind: 'phrase', sentence: wide.repeat(500), lines: Array.from({ length: 50 }, () => wide.repeat(300)), barCount: 12, grammarError: { message: wide.repeat(500), column: 1 }, service: { result: 'gap', text: wide.repeat(500) }, gap: { wanted: wide.repeat(300), proposed: wide.repeat(300), closest: Array.from({ length: 5 }, () => wide.repeat(300)) } }, { ...META, build: wide.repeat(100) });
  assert.ok(new TextEncoder().encode(JSON.stringify(r)).length <= FP_LIMITS.record); assert.equal(r.lines.length, 0); assert.ok(r.gap!.closest.length < 5); assert.equal(r.gap!.proposed.length, 300); assert.ok(r.cut!.includes('gap') && r.cut!.includes('lines'));
});

test('1055 the queue file: a gap survives parse and rewrite byte for byte; an old record is unchanged; a `gap` that is not an object is dropped, a half one is made whole', () => {
  const text = `${OLD_LINE}\n${JSON.stringify(makeRecord(INPUT, META))}\n`;
  const q = parseQueue(text);
  assert.equal(q.bad, 0); assert.equal(q.records[1]['service-result'].result, 'gap'); assert.deepEqual(q.records[1].gap, GAP); assert.equal('gap' in q.records[0], false);
  assert.equal(queueText(q.records), text, 'a rewrite of nothing changes nothing');
  const withCut = `${JSON.stringify(makeRecord({ ...INPUT, gap: { ...GAP, wanted: 'w'.repeat(301) } }, META))}\n`; assert.equal(queueText(parseQueue(withCut).records), withCut, 'the gap stands before `cut`, as it is written');
  const odd = parseQueue(`${JSON.stringify({ ...JSON.parse(OLD_LINE), gap: 'x' })}\n${JSON.stringify({ ...JSON.parse(OLD_LINE), gap: { proposed: 'P.', closest: [1, 'c'] } })}\n`).records;
  assert.equal('gap' in odd[0], false); assert.deepEqual(odd[1].gap, { wanted: '', closest: ['c'], proposed: 'P.' });
});

test('1055 resolve, undo and export carry the gap', () => {
  const records = parseQueue(`${OLD_LINE}\n${JSON.stringify(makeRecord(INPUT, META))}\n`).records;
  const done = resolve(records, META.id, { kind: 'teach', note: 'a Reverse verb' }, '2026-11-29T00:00:00.000Z');
  assert.deepEqual(done[1].gap, GAP); assert.deepEqual(unresolve(done, META.id)[1].gap, GAP);
  assert.deepEqual(JSON.parse(exportLines(done).trim()).gap, GAP);
  assert.deepEqual(parseQueue(queueText(done)).records[1].gap, GAP);
});

function memory(initial: Record<string, string> = {}) {
  const files = new Map<string, string>(Object.entries(initial));
  const adapter: FileAdapter = { read: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('ENOENT'); return t; }, write: async (p, t) => { files.set(p, t); }, append: async (p, t) => { files.set(p, (files.get(p) ?? '') + t); }, exists: async (p) => files.has(p) };
  return { files, adapter };
}

test('1055 the round trip through the store: record, record a gap, resolve ANOTHER record and save: the gap record\'s line is the same bytes; the old line too', async () => {
  const m = memory({ [`${DIR}/${FAILED_FILE}`]: `${OLD_LINE}\n` }); let n = 0;
  const s = createFailedStore({ adapter: m.adapter, dir: DIR, enabled: () => true, build: () => 'b', now: () => Date.parse('2026-11-28T00:00:00Z') + (n++) * 1000, rand: () => 0.42, warn: () => {} });
  await s.record(INPUT); await s.record(PLAIN);
  const before = m.files.get(`${DIR}/${FAILED_FILE}`)!.split('\n');
  const { records } = await s.load();
  await s.save(resolve(records, records[2].id, { kind: 'not-a-request' }, '2026-11-29T00:00:00.000Z'));
  const after = m.files.get(`${DIR}/${FAILED_FILE}`)!.split('\n');
  assert.equal(after[0], OLD_LINE); assert.equal(after[1], before[1]); assert.deepEqual(JSON.parse(after[1]).gap, GAP); assert.notEqual(after[2], before[2]);
  const again = (await s.load()).records; await s.save(resolve(again, again[1].id, { kind: 'teach', note: 'Reverse' }, '2026-11-29T00:00:01.000Z'));
  assert.deepEqual(JSON.parse(m.files.get(`${DIR}/${FAILED_FILE}`)!.split('\n')[1]).gap, GAP);
  await s.exportResolved(); assert.match(m.files.get(`${DIR}/${RESOLVED_FILE}`)!, /"proposed":"Reverse the bars\."/);
});

const rec = (over: Partial<FailedRecord>): FailedRecord => ({ ...makeRecord(PLAIN, META), ...over });

test('1055 the failure list: with no gap it is exactly what it was; a gap adds the proposals, each distinct one once, oldest first, whatever the top-N cut leaves out', () => {
  const plain = [rec({}), rec({ id: 'b', time: '2026-11-28T11:00:00.000Z' })];
  assert.equal(failureList(plain, 20), 'Failed sentences (top 1 of 1 different, 2 in all)\n2\tswap them');
  const gap = makeRecord(INPUT, { ...META, id: 'g1', time: '2026-11-28T12:00:00.000Z' });
  const other = makeRecord({ ...INPUT, sentence: 'make bar 3 softer', gap: { wanted: 'bar 3 softer', closest: [], proposed: 'Make bar 3 softer.' } }, { ...META, id: 'g2', time: '2026-11-28T11:30:00.000Z' });
  const text = failureList([...plain, gap, other, { ...gap, id: 'g3' }], 1);
  assert.equal(text, [
    'Failed sentences (top 1 of 3 different, 5 in all)', '2\tswap them',
    'Proposals of the sentence service for what cannot be said yet (2):',
    'make bar 3 softer', '\twanted: bar 3 softer', '\tproposed: Make bar 3 softer.',
    'play the whole thing backwards', '\twanted: reverse the whole phrase', '\tproposed: Reverse the bars.', '\tclosest: "Move bar 12 to the start.", "Move bar 12 after bar 1."',
  ].join('\n'));
});

test('1055 `Copy the failure list` copies the proposal', async () => {
  const m = memory(); const copied: string[] = [];
  const review = createReview({ adapter: m.adapter, dir: DIR, enabled: () => true, build: () => 'b', now: () => 1_800_000_000_000, rand: () => 0.5, warn: () => {}, vault: () => PHRASE_VAULT as never, active: () => null, applyLines: async () => ({ ok: true, message: '' }), copy: async (t) => { copied.push(t); } });
  review.port.record(INPUT); await review.settle(); await review.copyFailureList();
  assert.match(copied[0], /\tproposed: Reverse the bars\./); assert.match(copied[0], /play the whole thing backwards/);
});

const win: any = new Window({ url: 'http://localhost/' });
test('1055 the review tab shows a gap\'s proposal as text; a record without a gap has no such line', async () => {
  const host = win.document.createElement('div'); let records: FailedRecord[] = [makeRecord({ ...INPUT, gap: { ...GAP, proposed: '<b>Reverse</b> the bars.' } }, META)];
  const tab = mountReviewTab(host, { enabled: () => true, load: async () => records, save: async () => {}, check: async () => [], copy: async () => {}, exportResolved: async () => ({ count: 0, file: 'x' }), active: () => null, applyLines: async () => ({ ok: true, message: '' }), now: () => META.time });
  await tab.refresh();
  const said = host.querySelector('.forge-review-gap')!.textContent;
  assert.equal(said, 'The service\'s proposal: wanted: reverse the whole phrase; proposed: <b>Reverse</b> the bars.; closest: "Move bar 12 to the start.", "Move bar 12 after bar 1."'); assert.equal(host.querySelector('b'), null, 'text, never markup');
  const list = failureList(records, 20); for (const w of gapWords(records[0].gap!)) { assert.ok(list.includes(`\t${w}`), w); assert.ok(said.includes(w), w); }          // one description, two surfaces
  records = [makeRecord(PLAIN, META)]; await tab.refresh(); assert.equal(host.querySelector('.forge-review-gap'), null);
});

// ---- the tracker ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const NOTE = '---\ntype: action\n---\n# Description\n\n1. Extend [[bar_005]] to 4 bars, repeating with fills.\n';
function tracker() {
  const got: FailureInput[] = []; const port: FailedPromptsPort = { record: (i) => { got.push(JSON.parse(JSON.stringify(i))); }, known: () => null };
  const t = createTracker({ failedPrompts: port, askPlan: () => 0, vault: () => PHRASE_VAULT as never, panes: () => [] }, (p) => (p.startsWith('bars/') ? 'bar' : 'phrase'))!;
  return { t, got };
}
test('1055 the tracker: a gap is ONE record with the grammar\'s verdict; a later end of the same request adds nothing; an earlier refusal of the same sentence does not hide it; after a write it is new', () => {
  const { t, got } = tracker();
  t.gap('phrases/p.md', 'x', GAP); assert.equal(got.length, 0, 'no note to take the lines from');
  t.rejected('phrases/p.md', { message: 'bad', column: 7 }, NOTE); t.svc('phrases/p.md', 503, 'busy'); t.ended('phrases/p.md', 'x'); assert.equal(got.length, 1);
  t.svc('phrases/p.md', null); t.gap('phrases/p.md', 'x', GAP); t.gap('phrases/p.md', 'x', GAP); t.ended('phrases/p.md', 'x'); t.fail('phrases/p.md', 'x', 'cancelled');
  assert.equal(got.length, 2); assert.deepEqual(got[1], { kind: 'phrase', sentence: 'x', lines: ['Extend [[bar_005]] to 4 bars, repeating with fills.'], barCount: null, grammarError: { message: 'bad', column: 7 }, service: { result: 'gap', text: '' }, gap: GAP });
  t.forget('phrases/p.md'); t.gap('phrases/p.md', 'x', GAP); assert.equal(got.length, 3);
  t.fail('phrases/p.md', 'y', 'cancelled'); t.gap('phrases/p.md', 'x', GAP); assert.equal(got.length, 5, 'another sentence in between: it is a new failure, as for every other result');
});
test('1055 the tracker: a gap for a line the composer did not reject here (Translate, a sentence after a waiting line) takes the note it is given and says no grammar verdict', () => {
  const { t, got } = tracker();
  t.rejected('phrases/p.md', { message: 'stale', column: 2 }, '---\n---\n'); t.gap('phrases/p.md', 'words', GAP, NOTE);
  assert.deepEqual([got[0].grammarError, got[0].lines.length, got[0].sentence], [null, 1, 'words']);
});
test('1055 the tracker: a bar\'s gap is one record, also after the same sentence was recorded for another reason', () => {
  const { t, got } = tracker();
  t.bar('bars/b.md', 'a', ['L'], { message: 'm', column: 1 }, { status: 503, text: 'busy' });
  t.bar('bars/b.md', 'a', ['L'], { message: 'm', column: 1 }, { gap: GAP }); t.bar('bars/b.md', 'a', ['L'], null, { gap: GAP });
  assert.equal(got.length, 2); assert.deepEqual(got[1], { kind: 'bar', sentence: 'a', lines: ['L'], barCount: null, grammarError: { message: 'm', column: 1 }, service: { result: 'gap', text: '' }, gap: GAP });
});

// 2026-11-28-1055 (mutation pass): when one closest line is still too much, the last one goes too
test('1055 (mutation pass) the closest lines go to NONE when even one would break 8 KB', () => {
  const w = (n: number) => '€'.repeat(n);
  // every text over its limit, and ids longer than the plugin makes them: the only way to reach this with characters of three bytes
  const r = makeRecord({ kind: 'composition', sentence: w(600), lines: Array.from({ length: 60 }, () => w(400)), barCount: 999999, grammarError: { message: w(600), column: 999999 }, service: { result: 'error:abcdefghij0123456789' as never, text: w(600) }, gap: { wanted: w(400), proposed: w(400), closest: Array.from({ length: 8 }, () => w(400)) } },
    { ...META, id: `fp-${w(60)}`, vaultId: `v-${w(60)}`, build: w(200) });
  assert.deepEqual(r.gap!.closest, []); assert.equal(r.gap!.wanted.length, 300); assert.ok(new TextEncoder().encode(JSON.stringify(r)).length <= FP_LIMITS.record);
});
