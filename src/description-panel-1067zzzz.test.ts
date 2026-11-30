// 2026-11-30-1067zzzz (driver 2026-11-30: "While composing I would like to see both the score and the note description I am working with") - the score tab's composer panel shows the note's DESCRIPTION, read only,
// between the dialog and the Prompts block: the lines exactly as the file holds them, each with the prompt that wrote it, the lines added by the latest change marked `new`. Through the REAL controller, composer and
// dialog against a fake service (no network). The layout at phone, narrow and wide widths is measured in real Chrome: scripts/dev/measure-description-panel.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ARR, BAR, EXTEND, PH, rig, type Rig, type Svc } from './test-support/service-lines-rig.ts';
import { extractDescription } from './v2-note-core.ts';

const COPY = 'Copy bar 1 and put it at the end.', SLOW = 'Make it 20 percent slower.';
const refusal = { status: 200, json: { ok: false, error: 'I cannot say that yet.', lines: null, question: null } };
const no: Svc = async () => refusal;

const flush = async (): Promise<void> => { for (let i = 0; i < 400; i++) await Promise.resolve(); };
const block = (r: Rig): HTMLElement | null => r.el.querySelector('.forge-description-list');
/** Each row as a person reads it: number | sentence | prompt | new. */
const rows = (r: Rig): string[] => [...r.el.querySelectorAll('.forge-description-list-row')].map((x) => ['n', 'words', 'prompt', 'new'].map((k) => x.querySelector(`.forge-description-list-${k}`)?.textContent ?? '').join(' | '));
const row = (n: number, words: string, prompt = '', added = false): string => `${n}. | ${words} | ${prompt} | ${added ? 'new' : ''}`;

async function open(path?: string, note?: string): Promise<Rig> {
  const r = rig({ service: no, drawn: 4, ...(path ? { path } : {}), ...(note !== undefined ? { note } : {}) });
  await r.ready(); return r;
}

test('an empty note shows no Description block; the first sentence shows at once, with its prompt, marked new', async () => {
  const r = await open();
  assert.equal(block(r), null);
  await r.say(EXTEND);
  assert.ok(block(r), 'the block is in the composer panel');
  assert.equal(block(r)!.querySelector('.forge-description-list-title')!.textContent, 'Description');
  assert.deepEqual(rows(r), [row(1, EXTEND, 'prompt 1', true)]);
});

test('the tab keeps room for the Score only while there is a Description (the class the stacked layout reads); a note without one looks as it always did', async () => {
  const r = await open(); const host = (): boolean => r.el.classList.contains('forge-has-description');
  assert.equal(host(), false);
  await r.say(EXTEND); assert.equal(host(), true);
  await r.say('Pop.'); assert.equal(block(r), null); assert.equal(host(), false, 'popped to nothing: gone again');
});

test('it sits in the composer panel, after the dialog, above the Prompts block, and the card stays last', async () => {
  const r = await open(); await r.say(EXTEND); await r.say(COPY);
  const panel = r.el.querySelector('.forge-chat-panel')!;
  const order = [...panel.children].map((c) => c.classList[0]).filter((c) => ['forge-chat-log', 'forge-description-list', 'forge-prompts', 'forge-prompt-box'].includes(c));
  assert.deepEqual(order, ['forge-chat-log', 'forge-description-list', 'forge-prompts', 'forge-prompt-box']);
});

test('each push adds its line, marked new, and only that one; Pop takes it away at once and marks nothing', async () => {
  const r = await open(); await r.say(EXTEND); await r.say(COPY);
  assert.deepEqual(rows(r), [row(1, EXTEND, 'prompt 1'), row(2, COPY, 'prompt 2', true)]);
  await r.say(SLOW);
  assert.deepEqual(rows(r), [row(1, EXTEND, 'prompt 1'), row(2, COPY, 'prompt 2'), row(3, SLOW, 'prompt 3', true)]);
  await r.say('Pop.');
  assert.deepEqual(rows(r), [row(1, EXTEND, 'prompt 1'), row(2, COPY, 'prompt 2')]);
});

test('Cmd/Ctrl+Z takes the last line away; Shift+Cmd/Ctrl+Z puts it back, marked new', async () => {
  const r = await open(); await r.say(EXTEND); await r.say(COPY);
  await r.press({ key: 'z', metaKey: true });
  assert.deepEqual(rows(r), [row(1, EXTEND, 'prompt 1')]);
  await r.press({ key: 'z', metaKey: true, shiftKey: true });
  assert.deepEqual(rows(r), [row(1, EXTEND, 'prompt 1'), row(2, COPY, 'prompt 2', true)]);
});

test('a hand edit of the file shows the file\'s own words after the usual reconcile: an unreadable line is shown as written, with no prompt', async () => {
  const r = await open(); await r.say(EXTEND); await r.say(COPY);
  r.store.set(PH, r.store.get(PH)!.replace(`2. ${COPY}`, `2. ${COPY}\n3. please   make it sparkle`));
  r.ctl.modified(PH); await flush();
  assert.deepEqual(rows(r), [row(1, EXTEND, 'prompt 1'), row(2, COPY, 'prompt 2'), row(3, 'please   make it sparkle', '', true)]);
  r.store.set(PH, r.store.get(PH)!.replace(`1. ${EXTEND}`, '1. Extend [[bar_007]] to 4 bars, repeating with fills.'));
  r.ctl.modified(PH); await flush();
  assert.deepEqual(rows(r).map((x) => x.split(' | ').slice(1).join(' | ')), ['Extend [[bar_007]] to 4 bars, repeating with fills. |  | new', `${COPY} |  | `, 'please   make it sparkle |  | '],
    'line 1 changed: it is new, and no prompt vouches for the lines any more');
});

test('a Description that is not a numbered list is shown as the file holds it, one row per line, unnumbered', async () => {
  const note = '---\ntype: data\ncontent_type: phrase\n---\n\n# Description\n\nA slow beat for the verse.\nThen louder.\n\n# Recipe\n\n# Python\n';
  const r = await open(PH, note);
  assert.deepEqual(rows(r), [' | A slow beat for the verse. |  | ', ' | Then louder. |  | ']);
  assert.deepEqual(extractDescription(r.store.get(PH)!).split('\n').filter((l) => l.trim()), ['A slow beat for the verse.', 'Then louder.'], 'looking wrote nothing');
});

test('an arrangement shows its lines the same way', async () => {
  const r = await open(ARR); await r.say('Play [[phrase_001]] on [[rock]].');
  assert.equal(rows(r).length >= 1, true, rows(r).join(' / '));
  assert.match(rows(r).at(-1)!, /^\d+\. \| .* \| prompt 1 \| new$/);
});

test('P3: a bar\'s tab (its list is not a Description) gets no block', async () => {
  const r = await open(BAR);
  assert.equal(block(r), null);
});

test('looking writes nothing, and a redraw with the same text keeps the same rows element', async () => {
  const r = await open(); await r.say(EXTEND);
  const before = r.store.get(PH)!; const first = r.el.querySelector('.forge-description-list-row'); assert.ok(first, 'there is a row to keep');
  r.ctl.modified(PH); await flush();
  assert.equal(r.store.get(PH), before);
  assert.equal(r.el.querySelector('.forge-description-list-row'), first, 'not rebuilt: the scroll position and a selection stay');
});
