// 2026-12-05-1113 item 1 (CCQA: "Redo cleared has no words"): after an Undo and a NEW typed line the redo is gone; the typed `Redo` said "There is nothing to redo." but Cmd/Ctrl+Shift+Z (the keyboard) did nothing and said nothing. The same words in the dialog for every way in
// (typed, keyboard), and for Undo with nothing to take back; nothing is written.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EXTEND, PH, rig } from './test-support/service-lines-rig.ts';

const never = async () => ({ status: 500, json: { ok: false, error: 'the service was asked' } });
const redoKey = (r: ReturnType<typeof rig>) => r.press({ key: 'Z', metaKey: true, shiftKey: true });
const undoKey = (r: ReturnType<typeof rig>) => r.press({ key: 'z', metaKey: true });

async function afterUndoAndANewLine() {
  const r = rig({ service: never, drawn: 4, path: PH }); await r.ready();
  await r.say(EXTEND); await r.say('Move bar 4 to the start.');
  await undoKey(r);                                  // the keyboard Undo takes the last line off (the redo is now one line)
  await r.say('Move bar 3 after bar 1.');            // a new line clears the redo
  return r;
}

test('1113 the keyboard Redo with nothing to put back says so in the dialog, in the typed Redo\'s words; nothing is written', async () => {
  const r = await afterUndoAndANewLine();
  const before = r.store.get(PH), n = r.texts().length;
  await redoKey(r);
  assert.equal(r.texts().at(-1), 'There is nothing to redo.');
  assert.equal(r.texts().length, n + 1, 'one new entry');
  assert.equal(r.kinds().at(-1), 'notice');
  assert.equal(r.store.get(PH), before, 'nothing written');
});

test('1113 the typed Redo says the same words (the one sentence in every way in)', async () => {
  const r = await afterUndoAndANewLine();
  await r.say('Redo');
  assert.equal(r.texts().at(-1), 'There is nothing to redo.');
  assert.equal(r.kinds().at(-1), 'notice');
});

test('1113 the keyboard Undo with nothing to take back says "There is nothing to undo." (as the typed Undo does)', async () => {
  const r = rig({ service: never, drawn: 4, path: PH }); await r.ready();
  const before = r.store.get(PH);
  await undoKey(r);
  assert.equal(r.texts().at(-1), 'There is nothing to undo.');
  assert.equal(r.store.get(PH), before);
});

test('1113 a Redo that has something to put back still puts it back and says what (the words did not change)', async () => {
  const r = rig({ service: never, drawn: 4, path: PH }); await r.ready();
  await r.say(EXTEND); await r.say('Move bar 4 to the start.');
  await undoKey(r);
  await redoKey(r);
  assert.match(r.texts().at(-1) ?? '', /^Added again: Move bar 4 to the start\./);
});
