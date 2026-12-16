// 2026-12-15-1157 - the widget state bridge, the PURE half (src/widget-state-core.ts: no `obsidian` import): which messages a widget frame may send, what a stored state may hold, and the store.
// A vault widget runs in a blob: iframe sandboxed with allow-scripts ONLY, so it cannot keep state itself (localStorage throws there); it asks its host. Rules under test (prompt 1157 item 3):
// the message shapes, the 4 KB cap, a strict validation (instrument one of four names, tuning one of five, 1163: `held` the shared set of pitches, distinct integers 40..91), anything else DROPPED, a no-op set stays a no-op.
// 2026-12-16-1163: the held shape changed from {guitar: [[s,f]..], lute, mandolin, piano: [midi..]} to ONE array of MIDI numbers (a held note is a pitch shared by the four instruments); the 1157 shape is dropped, never repaired (src/instruments-shared-pitch-1163.test.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  FRETTED_LIMITS, INSTRUMENT_NAMES, PIANO_RANGE, PITCH_RANGE, TUNING_NAMES, WIDGET_STATE_GET, WIDGET_STATE_MAX_BYTES, WIDGET_STATE_SET,
  createWidgetStateStore, parseWidgetStateMessage, validateInstrumentsState,
} from './widget-state-core.ts';

const good = () => ({ instrument: 'mandolin', tuning: 'pythagorean', held: [40, 55, 60, 72, 91] });

test('1157 B.1 the message names are the contract: widget-state (a set, and the host\'s answer) and widget-state-get', () => {
  assert.equal(WIDGET_STATE_SET, 'widget-state'); assert.equal(WIDGET_STATE_GET, 'widget-state-get');
  // the instruments widget is a PUBLISHED gadget (theory-site embeds it): theory-site's lint (GADGET_WORDS = /style_guide|\bforge\b|forge[-_]/i) fails a gadget that names the plugin anywhere, code included, so the message names carry no such word (1157: the prompt's first spelling began with the plugin's name and was changed for this)
  for (const name of [WIDGET_STATE_SET, WIDGET_STATE_GET]) assert.doesNotMatch(name, /style_guide|\bforge\b|forge[-_]/i, name);
  assert.equal(WIDGET_STATE_MAX_BYTES, 4096);
  assert.deepEqual([...INSTRUMENT_NAMES], ['guitar', 'lute', 'mandolin', 'piano']);
  assert.deepEqual([...TUNING_NAMES], ['roe', 'equal', 'pythagorean', 'meantone', 'well']);
});

test('1157 B.2 parseWidgetStateMessage: a set and a get are read; everything else is null, never a throw', () => {
  assert.deepEqual(parseWidgetStateMessage({ type: 'widget-state', key: 'instruments', state: { a: 1 } }), { kind: 'set', key: 'instruments', state: { a: 1 } });
  assert.deepEqual(parseWidgetStateMessage({ type: 'widget-state-get', key: 'instruments' }), { kind: 'get', key: 'instruments' });
  for (const bad of [null, undefined, 0, 1, 'x', true, [], [1], {}, { type: 'widget-state' }, { type: 'widget-state', key: 3, state: {} }, { type: 'widget-state', key: '', state: {} },
    { type: 'widget-state', key: 'x'.repeat(65), state: {} }, { type: 'widget-state-get' }, { type: 'widget-state-get', key: {} }, { type: 'other', key: 'instruments', state: {} },
    { type: 'widget-state', key: 'instruments' }, { forgeFrameBox: 1, l: 0, r: 1, b: 2, vw: 3 }]) {
    assert.equal(parseWidgetStateMessage(bad), null, JSON.stringify(bad));
  }
  const evil = Object.create(null); evil.type = 'widget-state-get'; evil.key = 'instruments'; assert.deepEqual(parseWidgetStateMessage(evil), { kind: 'get', key: 'instruments' });
  const throwing = { get type(): string { throw new Error('boom'); } }; assert.equal(parseWidgetStateMessage(throwing), null);
});

test('1157 B.3 validateInstrumentsState accepts a good state and returns a CLEAN COPY (not the sender\'s object)', () => {
  const s = good(); const v = validateInstrumentsState(s);
  assert.deepEqual(v, s); assert.notEqual(v, s); assert.notEqual(v!.held, s.held);
  s.held.push(56); assert.deepEqual(v!.held, [40, 55, 60, 72, 91], 'a later change of the sender\'s object does not reach the stored one');
  // nothing held is an empty list
  assert.deepEqual(validateInstrumentsState({ instrument: 'piano', tuning: 'equal', held: [] }), { instrument: 'piano', tuning: 'equal', held: [] });
});

test('1157 B.4 the instrument must be one of the four names and the tuning one of the five: anything else drops the whole state', () => {
  for (const i of ['Guitar', 'banjo', '', 7, null, undefined, ['guitar'], {}]) assert.equal(validateInstrumentsState({ ...good(), instrument: i }), null, String(i));
  for (const t of ['Equal', 'just', '', 5, null, undefined, ['equal']]) assert.equal(validateInstrumentsState({ ...good(), tuning: t }), null, String(t));
  for (const i of INSTRUMENT_NAMES) for (const t of TUNING_NAMES) assert.ok(validateInstrumentsState({ instrument: i, tuning: t, held: [] }), `${i} ${t}`);
});

test('1157 B.5 (1163) held pitches are distinct integers inside the shared range 40..91 (the union of the four instruments\' ranges): the edges pass, one past each edge drops the state; the old limits still match the widget table', () => {
  const L = FRETTED_LIMITS;
  assert.deepEqual({ guitar: [L.guitar.strings, L.guitar.frets], lute: [L.lute.strings, L.lute.frets], mandolin: [L.mandolin.strings, L.mandolin.frets] }, { guitar: [6, 12], lute: [6, 12], mandolin: [4, 15] });
  assert.deepEqual([PIANO_RANGE.low, PIANO_RANGE.high], [48, 72]);
  // independent: guitar E2 (40) .. 40+36, lute G2 (43) .. 43+36, mandolin G3 (55) .. E5 (76) + 15, piano C3 .. C5
  assert.deepEqual([PITCH_RANGE.low, PITCH_RANGE.high], [Math.min(40, 43, 55, 48), Math.max(40 + 36, 43 + 36, 76 + 15, 72)]);
  assert.deepEqual([PITCH_RANGE.low, PITCH_RANGE.high], [40, 91]);
  const with1 = (m: unknown) => ({ instrument: 'guitar', tuning: 'equal', held: [m] });
  for (const ok of [40, 41, 60, 90, 91]) assert.ok(validateInstrumentsState(with1(ok)), `pitch ${ok}`);
  for (const bad of [39, 92, 60.5, NaN, Infinity, '60', null, [60], {}, -1, 1e9, [0, 3]]) assert.equal(validateInstrumentsState(with1(bad)), null, `pitch ${String(bad)}`);
  assert.equal(validateInstrumentsState({ instrument: 'guitar', tuning: 'equal', held: [60, 60] }), null, 'a pitch twice');
});

test('1157 B.6 (1163) the shape is closed: an unknown field, a non-object, a missing or non-array held (the 1157 object shape included), an over-long list all drop the state', () => {
  assert.equal(validateInstrumentsState({ ...good(), extra: 1 }), null);
  for (const bad of [null, undefined, 0, 'x', [], [good()], true]) assert.equal(validateInstrumentsState(bad), null);
  assert.deepEqual(validateInstrumentsState({ ...good(), held: [] }), { ...good(), held: [] }, 'nothing held is valid');
  assert.equal(validateInstrumentsState({ ...good(), held: null }), null); assert.equal(validateInstrumentsState({ ...good(), held: {} }), null);
  assert.equal(validateInstrumentsState({ instrument: 'guitar', tuning: 'equal' }), null, 'held is required');
  assert.equal(validateInstrumentsState({ ...good(), held: { guitar: [[1, 2]], lute: [], mandolin: [], piano: [60] } }), null, 'the 1157 shape is dropped, not repaired');
  assert.equal(validateInstrumentsState({ ...good(), held: { piano: 60 } }), null);
  const many = Array.from({ length: 53 }, (_, i) => 40 + (i % 52));   // 52 pitches at most (40..91)
  assert.equal(validateInstrumentsState({ ...good(), held: many }), null, 'more entries than there are pitches');
  const proto = JSON.parse('{"instrument":"guitar","tuning":"equal","held":[],"__proto__":{"x":1}}'); assert.equal(validateInstrumentsState(proto), null, 'a __proto__ field is an unknown field');
  assert.equal(({} as Record<string, unknown>).x, undefined, 'and nothing was polluted');
});

test('1157 B.7 (1163) the 4 KB cap: the worst case the widget can send (every pitch 40..91 held) is under it, and anything over it is dropped before it is read', () => {
  const all = Array.from({ length: 52 }, (_, i) => 40 + i);
  const worst = { instrument: 'piano', tuning: 'well', held: all };
  const bytes = JSON.stringify(worst).length;
  assert.ok(validateInstrumentsState(worst), 'the worst case is a valid state');
  assert.ok(bytes < WIDGET_STATE_MAX_BYTES, `worst case ${bytes} bytes is under the cap`);
  const store = createWidgetStateStore(undefined, () => {});
  assert.equal(store.set('instruments', worst), true);
  const padded = { ...good(), held: all, note: 'x'.repeat(WIDGET_STATE_MAX_BYTES) };
  assert.equal(store.set('instruments', padded), false, 'over 4 KB: dropped (it would also be an unknown field)');
  const m = parseWidgetStateMessage({ type: 'widget-state', key: 'instruments', state: { blob: 'y'.repeat(WIDGET_STATE_MAX_BYTES + 1) } });
  assert.equal(m, null, 'a message whose state alone is over the cap is not even read');
  const cyc: Record<string, unknown> = {}; cyc.self = cyc; assert.equal(parseWidgetStateMessage({ type: 'widget-state', key: 'instruments', state: cyc }), null, 'a state that cannot be serialized is dropped');
});

test('1157 B.8 the store: set keeps a COPY, get returns a copy, a changed value calls onChange once with the whole snapshot, the same value again is a no-op', () => {
  const seen: unknown[] = []; const store = createWidgetStateStore(undefined, (snap) => seen.push(snap));
  assert.equal(store.get('instruments'), undefined);
  assert.equal(store.set('instruments', good()), true); assert.equal(seen.length, 1);
  assert.deepEqual(seen[0], { instruments: good() });
  assert.equal(store.set('instruments', good()), true, 'the same value again is accepted'); assert.equal(seen.length, 1, 'but it is a no-op: nothing is written');
  const a = store.get('instruments') as ReturnType<typeof good>; a.held.push(1); assert.deepEqual((store.get('instruments') as ReturnType<typeof good>).held, [40, 55, 60, 72, 91], 'get hands out a copy');
  const next = { ...good(), instrument: 'lute' }; assert.equal(store.set('instruments', next), true); assert.equal(seen.length, 2);
  assert.equal((store.get('instruments') as ReturnType<typeof good>).instrument, 'lute');
});

test('1157 B.9 the store drops what it does not know or cannot validate: an unknown key, a bad state; the stored state is unchanged and onChange is not called', () => {
  const seen: unknown[] = []; const store = createWidgetStateStore(undefined, (s) => seen.push(s));
  store.set('instruments', good());
  assert.equal(store.set('somethingElse', good()), false); assert.equal(store.get('somethingElse'), undefined);
  assert.equal(store.set('instruments', { instrument: 'banjo', tuning: 'equal', held: [] }), false);
  assert.equal(store.set('__proto__', good()), false); assert.equal(store.set('constructor', good()), false); assert.equal(store.get('constructor'), undefined);
  assert.deepEqual(store.get('instruments'), good()); assert.equal(seen.length, 1);
});

test('1157 B.10 a restart: a store built from the saved snapshot answers with the same state; a corrupt or foreign saved value is dropped key by key, never a throw', () => {
  const seen: unknown[] = []; const first = createWidgetStateStore(undefined, (s) => seen.push(s)); first.set('instruments', good());
  const saved = JSON.parse(JSON.stringify(seen[0]));   // what saveData wrote and loadData read back
  const second = createWidgetStateStore(saved, () => {}); assert.deepEqual(second.get('instruments'), good());
  for (const bad of [null, undefined, 3, 'x', [], { instruments: 5 }, { instruments: { instrument: 'banjo' } }, { other: good() }, { instruments: good(), other: good() }]) {
    const s = createWidgetStateStore(bad, () => {});
    assert.equal(s.get('other'), undefined);
    const got = s.get('instruments'); assert.ok(got === undefined || JSON.stringify(got) === JSON.stringify(good()), JSON.stringify(bad));
  }
  assert.deepEqual(createWidgetStateStore({ instruments: good(), other: good() }, () => {}).snapshot(), { instruments: good() }, 'the snapshot holds only known, valid keys');
});
