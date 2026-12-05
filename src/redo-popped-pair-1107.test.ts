// 2026-12-04-1107 (plan section 3 "Redo") - Undo and Redo of a Description line and its group, through the REAL controller, composer and dialog against a fake service (no network).
// Undo takes back the last Description line AND its group of Recipe lines at once; Redo puts the same pair back byte for byte; a new line clears the redo; neither asks the service.
// The decision (FEEDBACK 1107): the popped pair is kept in the controller's in-memory stack (no `popped:` key: the note's bytes are untouched, a v1 note with nothing popped is byte-identical). Closing
// and reopening the note keeps it (the stack is per path, not per pane). A restart has no stack: Undo then still takes the whole last GROUP off (its lines and its words, from `groups:`), never one line
// of it, and keeps that pair for Redo.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EXTEND, PH, rig, type Rig, type Svc } from './test-support/service-lines-rig.ts';
import { readGroups } from './group-note-core.ts';

const SAID = 'lose two of them', TWO = ['Delete bar 2.', 'Delete bar 1.'];
const COPY = 'Copy bar 1 and put it at the end.', SLOW = 'Make it 20 percent slower.', FAST = 'Make it 10 percent faster.';
const answer = (...l: string[]) => ({ status: 200, json: { ok: true, lines: l } });
const refusal = { status: 200, json: { ok: false, error: 'I cannot say that yet.', lines: null, question: null } };
const queue = (...a: unknown[]): Svc => async () => (a.length > 1 ? a.shift() : a[0]) as { status: number; json: unknown };

type R = Rig & { text(): string; groups(): ReturnType<typeof readGroups>['groups']; undo(): Promise<void>; redo(): Promise<void>; last(): string; writes: string[] };
function dress(r: Rig): R {
  const writes: string[] = []; const set = r.store.set.bind(r.store);
  r.store.set = (k, v) => { if (k === PH && r.store.get(k) !== v) writes.push(v); return set(k, v); };
  return Object.assign(r, {
    writes, text: () => r.store.get(PH)!, groups: () => readGroups(r.store.get(PH)!).groups,
    undo: () => r.press({ key: 'z', metaKey: true }), redo: () => r.press({ key: 'z', metaKey: true, shiftKey: true }), last: () => r.texts().at(-1) ?? '',
  });
}
const open = async (service: Svc, note?: string): Promise<R> => { const r = dress(rig({ service, drawn: 4, ...(note !== undefined ? { note } : {}) })); await r.ready(); return r; };
/** The head, a free-word prompt the service answers with TWO lines (one group), a canonical line. */
async function pushed(): Promise<R> {
  const r = await open(queue(answer(...TWO)));
  await r.say(EXTEND); await r.say(SAID); await r.enter(); await r.say(COPY);
  assert.deepEqual(r.list(), [EXTEND, ...TWO, COPY]);
  assert.deepEqual(r.groups().map((g) => [g.p, g.n]), [['Extend bar_005 to 4 bars, repeating with fills.', 1], [SAID, 2], [COPY, 1]]);
  return r;
}

test('1107 Undo takes the last line and its group off; Redo puts the same pair back byte for byte; neither asks the service', async () => {
  const r = await pushed(); const full = r.text(), asked = r.requests.length;
  await r.undo();
  assert.deepEqual(r.list(), [EXTEND, ...TWO]); assert.equal(r.groups().length, 2);
  const one = r.text();
  await r.undo();
  assert.deepEqual(r.list(), [EXTEND], 'the two-line group goes at once, never one line of it'); assert.equal(r.groups().length, 1);
  await r.redo(); assert.equal(r.text(), one, 'Redo: the two lines and their words, byte for byte');
  await r.redo(); assert.equal(r.text(), full);
  assert.equal(r.requests.length, asked, 'no model call for Undo or Redo');
});

test('1107 typed `Redo` and `Redo 2` put back the same pairs, byte for byte', async () => {
  const r = await pushed(); const full = r.text();
  await r.undo(); const one = r.text(); await r.undo();
  await r.say('Redo'); assert.equal(r.text(), one);
  await r.undo(); await r.say('Redo 2'); assert.equal(r.text(), full);
});

test('1107 a NEW line clears the redo: Redo then writes nothing', async () => {
  const r = await pushed();
  await r.undo(); await r.say(FAST);
  const after = r.text(), n = r.writes.length;
  await r.redo();
  assert.equal(r.text(), after); assert.equal(r.writes.length, n);
  assert.equal(r.ctl.canRedo(PH), false);
});

test('1107 a Waiting group: Undo takes the waiting line and its words off; Redo puts them back byte for byte', async () => {
  const r = await open(queue(refusal));
  await r.say(EXTEND); await r.say(SAID);
  assert.deepEqual(r.list(), [EXTEND, `Waiting: ${SAID}`]); assert.deepEqual(r.groups().map((g) => g.p).at(-1), SAID);
  const waiting = r.text(), asked = r.requests.length;
  r.type('');          // (the refused words stay in the box; the dialog says "with the box empty, Cmd/Ctrl+Z takes it back")
  await r.undo(); assert.deepEqual(r.list(), [EXTEND]); assert.equal(r.groups().length, 1);
  await r.redo(); assert.equal(r.text(), waiting);
  assert.equal(r.requests.length, asked);
});

test('1107 closing and reopening the note keeps the redo: Redo after the reopen is byte for byte', async () => {
  const r = await pushed(); const full = r.text();
  await r.undo();
  const pane = r.panes.pop()!; await r.ready(); r.panes.push(pane); await r.ready();          // the tab closed, then the note opened again
  await r.redo(); assert.equal(r.text(), full);
});

test('1107 after a RESTART (no stack in memory) Undo still takes the whole last group (its two lines and its words), and Redo puts that pair back byte for byte (RED before 1107: one line went, the words were lost)', async () => {
  const r = await pushed(); await r.undo(); const withTwo = r.text();          // the note ends in the two-line group
  const s = await open(queue(answer('never asked')), withTwo);           // a new controller over the same note: the restart
  await s.undo();
  assert.deepEqual(s.list(), [EXTEND], 'the whole group, not its last line');
  assert.equal(s.groups().length, 1);
  await s.redo();
  assert.equal(s.text(), withTwo, 'the same pair, byte for byte (the words came back with it)');
  assert.equal(s.requests.length, 0);
});

test('1107 after a restart, a note whose groups do not describe its list keeps the old rule: the last line goes (nothing a group does not describe is removed)', async () => {
  const r = await pushed(); await r.undo();
  const handLine = r.text().replace(`3. ${TWO[1]}`, `3. ${TWO[1]}\n4. ${SLOW}`);          // a hand edit added a line no group holds
  const s = await open(queue(answer('never asked')), handLine);
  await s.undo();
  assert.deepEqual(s.list(), [EXTEND, ...TWO]);
});

test('1107 P3 no-harm: nothing is added to the note: no `popped:` key after an undo, a redo, a reopen or a restart; a note with nothing popped is never written by opening it', async () => {
  const r = await pushed(); const full = r.text(), n = r.writes.length;
  const s = await open(queue(answer('never asked')), full); assert.equal(s.writes.length, 0);
  await r.undo(); assert.doesNotMatch(r.text(), /^popped:/m);
  await r.redo(); assert.equal(r.text(), full); assert.equal(r.writes.length, n + 2);
});

test('1107 after a restart, a Waiting group goes whole too and Redo puts it back byte for byte; a second Undo takes the next group', async () => {
  const r = await open(queue(refusal)); await r.say(EXTEND); await r.say(COPY); await r.say(SAID);
  const waiting = r.text(); assert.deepEqual(r.list(), [EXTEND, COPY, `Waiting: ${SAID}`]);
  const s = await open(queue(answer('never asked')), waiting);
  await s.undo(); assert.deepEqual(s.list(), [EXTEND, COPY]); assert.equal(s.groups().length, 2);
  await s.redo(); assert.equal(s.text(), waiting);
  await s.undo(); await s.undo(); assert.deepEqual(s.list(), [EXTEND]); assert.equal(s.groups().length, 1);
  await s.redo(); await s.redo(); assert.equal(s.text(), waiting);
  assert.equal(s.requests.length, 0);
});
