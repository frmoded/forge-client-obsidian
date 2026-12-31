// 2026-11-19-0996 - the Beat Box page (rhythm_box.html, the REAL page in happy-dom) posts `forge-rhythm-undo` / `forge-rhythm-redo` to its host on Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z and Ctrl+Y (the host has understood both since 0993: a key
// pressed INSIDE the widget's iframe never reaches the tab's own listener). Written RED first against the page of HEAD (it listened to no key at all). Pinned:
//   * which key combination posts which message, and the EXACT message shape the host reads (`{ type }` and nothing else);
//   * it posts only when the focus is on the grid, the circle, a button, a range slider, a select or the page body - never inside a text-entry control (a text-like <input>, a <textarea>, contenteditable): that field keeps its own undo;
//   * `preventDefault` happens exactly when it posts;
//   * it posts only to a host that loaded a note in `edit` mode: a standalone page, a page whose load was refused, and a PLAYGROUND (the `forge-rhythm` embed in an ordinary note) post nothing and leave the key alone;
//   * P3: every OTHER widget page of the vault is byte for byte what it was (sha-256 pin; move a hash only on purpose).
// A DOM element is never an assert operand (a failure would format the whole tree).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { buildLoadMessage } from './rhythm-edit-core.ts';
import { gadgetSha } from './test-support/gadget-shas.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { ROCK, WIDGET_FILE, loadWidget, skip, type Harness } from './test-support/rhythm-widget-harness.ts';
import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const UNDO = { type: 'forge-rhythm-undo' };
const REDO = { type: 'forge-rhythm-redo' };
const steps = (h: Harness) => h.posted.filter((m) => m && (m.type === 'forge-rhythm-undo' || m.type === 'forge-rhythm-redo'));

test('the Beat Box page (rhythm_box.html) is found, so none of the tests below can skip (a missing page is a failure, never a skip)', () => { assert.equal(skip, false, String(skip)); assert.ok(WIDGET_FILE); });

/** A page hosted as a bar's Beat Box tab would host it: a fake parent, then the host's load message (edit mode). */
async function hosted(mode: 'edit' | 'playground' = 'edit'): Promise<Harness> {
  const h = await loadWidget(true);
  await h.send(buildLoadMessage(ROCK as never, 'bar_001', mode, null, false, false, false, []));
  return h;
}
/** Press a key at `target`; returns whether the page prevented the browser's own action. */
function press(h: Harness, target: any, init: Record<string, unknown>): boolean {
  const e = new h.win.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e.defaultPrevented as boolean;
}
const KEY = {
  cmdZ: { key: 'z', metaKey: true }, ctrlZ: { key: 'z', ctrlKey: true },
  shiftCmdZ: { key: 'Z', metaKey: true, shiftKey: true }, shiftCtrlZ: { key: 'Z', ctrlKey: true, shiftKey: true },
  ctrlY: { key: 'y', ctrlKey: true },
};

test('every key combination that means undo or redo posts exactly its message (the shape the host reads), from the grid, the page body and a button', async () => {
  const cases: Array<[string, Record<string, unknown>, object]> = [
    ['Cmd+Z', KEY.cmdZ, UNDO], ['Ctrl+Z', KEY.ctrlZ, UNDO],
    ['Shift+Cmd+Z', KEY.shiftCmdZ, REDO], ['Shift+Ctrl+Z', KEY.shiftCtrlZ, REDO], ['Ctrl+Y', KEY.ctrlY, REDO],
    ['Shift+Cmd+Z with the lower-case letter some keyboards report', { key: 'z', metaKey: true, shiftKey: true }, REDO],
    ['Ctrl+Y typed with caps lock (upper-case Y)', { key: 'Y', ctrlKey: true }, REDO],
  ];
  const h = await hosted();
  for (const [what, init, want] of cases) {
    for (const [where, target] of [['a grid cell', h.cell('kick', 1)], ['the page body', h.doc.body], ['the play button', h.el('bPlay')]] as Array<[string, any]>) {
      const before = steps(h).length;
      const prevented = press(h, target, init);
      assert.deepEqual(steps(h).slice(before), [want], `${what} on ${where} posts one ${(want as { type: string }).type}`);
      assert.equal(prevented, true, `${what} on ${where}: the page took the key (preventDefault), so the browser does not also act on it`);
    }
  }
});

test('keys that are not undo or redo post nothing and are left alone: plain Z, Cmd+Alt+Z, Cmd+X, Cmd+Y, Ctrl+Shift+Y, Ctrl+Alt+Y, Shift+Z, Cmd+Shift+X, Alt+Z', async () => {
  const h = await hosted();
  const none: Array<[string, Record<string, unknown>]> = [
    ['plain Z', { key: 'z' }], ['plain Shift+Z', { key: 'Z', shiftKey: true }], ['Cmd+Alt+Z (a modifier mix)', { key: 'z', metaKey: true, altKey: true }],
    ['Ctrl+Alt+Z', { key: 'z', ctrlKey: true, altKey: true }], ['Cmd+Shift+Alt+Z', { key: 'Z', metaKey: true, shiftKey: true, altKey: true }], ['Alt+Z', { key: 'z', altKey: true }],
    ['Cmd+X', { key: 'x', metaKey: true }], ['Cmd+Shift+X', { key: 'X', metaKey: true, shiftKey: true }],
    ['plain Y', { key: 'y' }], ['Cmd+Y (the browser\'s history on a Mac)', { key: 'y', metaKey: true }], ['Ctrl+Shift+Y', { key: 'Y', ctrlKey: true, shiftKey: true }], ['Ctrl+Alt+Y', { key: 'y', ctrlKey: true, altKey: true }],
    ['Cmd+Ctrl+Y', { key: 'y', metaKey: true, ctrlKey: true }],
    ['Enter, Space and the arrows (the grid\'s own keys)', { key: 'Enter' }], ['Space', { key: ' ' }], ['ArrowRight', { key: 'ArrowRight' }],
  ];
  for (const [what, init] of none) {
    const prevented = press(h, h.cell('kick', 1), init);
    assert.deepEqual(steps(h), [], `${what} posts nothing`);
    assert.equal(prevented, false, `${what}: not taken (preventDefault only when it posts)`);
  }
});

test('inside a text-entry control the key is the field\'s own: a text, number, search or email input, a textarea, contenteditable (also a child of one) post nothing and are not prevented', async () => {
  const h = await hosted();
  const make = (tag: string, attrs: Record<string, string> = {}) => { const el: any = h.doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); h.doc.body.appendChild(el); return el; };
  const editable = make('div', { contenteditable: 'true' }); const child = h.doc.createElement('span'); editable.appendChild(child);
  const targets: Array<[string, any]> = [
    ['a text input', make('input', { type: 'text' })], ['an input with no type (text)', make('input')], ['a number input', make('input', { type: 'number' })],
    ['a search input', make('input', { type: 'search' })], ['an email input', make('input', { type: 'email' })], ['a textarea', make('textarea')],
    ['a contenteditable div', editable], ['a span inside a contenteditable div', child], ['contenteditable="" (an empty value is "true")', make('div', { contenteditable: '' })],
    ['contenteditable="plaintext-only"', make('div', { contenteditable: 'plaintext-only' })],
  ];
  for (const [what, el] of targets) {
    for (const [name, init] of Object.entries(KEY)) {
      const prevented = press(h, el, init);
      assert.deepEqual(steps(h), [], `${what}: ${name} posts nothing`);
      assert.equal(prevented, false, `${what}: ${name} is left to the field`);
    }
  }
  const off = make('div', { contenteditable: 'false' });
  assert.equal(press(h, off, KEY.cmdZ), true, 'contenteditable="false" is not editable: the key posts'); assert.deepEqual(steps(h), [UNDO]);
});

test('the widget\'s OWN controls: a range slider (swing, volume) and a select (time signature, add instrument) have no text undo, so the key posts from them too; a mid-composition key (IME) never does', async () => {
  const h = await hosted();
  for (const id of ['swing', 'volume', 'timeSig', 'addInstrument']) {
    const el = h.el(id); assert.ok(el, id);
    const before = steps(h).length;
    assert.equal(press(h, el, KEY.cmdZ), true, `${id}: Cmd+Z`); assert.equal(press(h, el, KEY.shiftCmdZ), true, `${id}: Shift+Cmd+Z`);
    assert.deepEqual(steps(h).slice(before), [UNDO, REDO], id);
  }
  const before = steps(h).length;
  assert.equal(press(h, h.cell('kick', 1), { ...KEY.cmdZ, isComposing: true }), false); assert.equal(steps(h).length, before, 'an IME composition keeps its own keys');
});

test('the circle view: Cmd+Z with focus on the ring posts too, and the ring\'s own arrow keys are untouched', async () => {
  const h = await hosted();
  h.el('bViewCircle').click(); await new Promise((r) => setTimeout(r, 5));
  const ring = h.el('circle'); assert.ok(ring);
  assert.equal(press(h, ring, KEY.cmdZ), true); assert.deepEqual(steps(h), [UNDO]);
  assert.equal(press(h, ring, { key: 'ArrowRight' }), false, 'the ring\'s keydown handler (no focused cell here) is as it was; the new handler adds nothing to it');
});

test('a page that is not a bar tab\'s widget posts nothing and leaves the key alone: standalone (no host), before any load, after a REFUSED load, and a PLAYGROUND (the `forge-rhythm` embed in an ordinary note)', async () => {
  const alone = await loadWidget(false);
  for (const init of Object.values(KEY)) assert.equal(press(alone, alone.cell('kick', 1), init), false, 'standalone: the browser\'s own');
  assert.deepEqual(alone.posted, []);

  const unloaded = await loadWidget(true);                                                         // a host, but no load message yet
  for (const init of Object.values(KEY)) assert.equal(press(unloaded, unloaded.doc.body, init), false, 'before the load');
  assert.deepEqual(steps(unloaded), []);

  const refused = await loadWidget(true);
  await refused.send({ type: 'forge-rhythm-load', data: { not: 'rhythm data' }, noteName: 'x' });
  for (const init of Object.values(KEY)) assert.equal(press(refused, refused.doc.body, init), false, 'a refused load');
  assert.deepEqual(steps(refused), []);

  const play = await hosted('playground');
  for (const init of Object.values(KEY)) assert.equal(press(play, play.cell('kick', 1), init), false, 'a playground has no list to undo: the key is the browser\'s');
  assert.deepEqual(steps(play), []);
});

test('a later load (Reset, the note changed) keeps the key working, and a load that switches the mode to playground switches it off', async () => {
  const h = await hosted();
  await h.send(buildLoadMessage(ROCK as never, 'bar_001', 'edit', null, false, false, false, []));
  assert.equal(press(h, h.doc.body, KEY.cmdZ), true); assert.deepEqual(steps(h), [UNDO]);
  await h.send(buildLoadMessage(ROCK as never, 'bar_001', 'playground', null, false, false, false, []));
  assert.equal(press(h, h.doc.body, KEY.cmdZ), false); assert.deepEqual(steps(h), [UNDO], 'nothing more');
});

test('the page\'s own behaviour is untouched by the key handler: a click still toggles a step and posts ONE save, and a key press posts no save', async () => {
  const h = await hosted();
  const savesBefore = h.posted.filter((m) => m.type === 'forge-rhythm-save').length;
  press(h, h.cell('kick', 1), KEY.cmdZ); press(h, h.cell('kick', 1), KEY.shiftCmdZ);
  assert.equal(h.posted.filter((m) => m.type === 'forge-rhythm-save').length, savesBefore, 'a key never writes');
  h.cell('kick', 1).click(); await new Promise((r) => setTimeout(r, 5));
  assert.equal(h.posted.filter((m) => m.type === 'forge-rhythm-save').length, savesBefore + 1);
});

// ---- P3: the other widget pages ----------------------------------------------------------------------------------------------------------------------------------------------------------------
const OTHER_WIDGET_SHA256: Record<string, string> = {
  'instruments.html': '5a8d23bcb9b1c6f697fb406c3e5ed20db0fded1fca69ed47bd14f9b5df7a1ca9',          // 2026-12-29-1323b (deliberate): one note per string (undo-1323b.ts gives the page before); 2026-12-28-1317 (deliberate): the tunings and the examples of the tuning lessons (undo-1317.ts gives the page before); 2026-12-28-1312 (deliberate): the tuning menu has room for its name and stays inside a narrow frame (undo-1312.ts gives the page before); 2026-12-28-1303 (deliberate): settings from the embed line, one instrument alone (undo-1303.ts gives the page before); 2026-12-25-1302 (deliberate): the scrollbar where the drawing is wider than its frame (undo-1302.ts gives the page before); 2026-12-16-1163 (deliberate): a held note is a PITCH shared by the four instruments (one set of MIDI numbers); 2026-12-15-1157: the new instruments widget (guitar, lute, mandolin, piano); the table moves with a new widget by design
  'guitar_fretboard.html': '37badd6326af53b6d60a42e84335612ef422ed0c130bc900bb30c8a1458d11f8',          // 2026-12-25-1302 (deliberate): the scrollbar where the drawing is wider than its frame (undo-1302.ts gives the page before); 2026-12-09-1132 (deliberate): the baked caption block taken out
  'interval_ear_both_at_once.html': 'e2d82f8fc3e63c6f78af5e7f56d0963866369e8c3d8ed17ed43ce91acb3c1647',          // 2026-12-09-1132 (deliberate): the baked caption block taken out
  'interval_ear_one_after_the_other.html': '7b931fd169f21e571bb4ddd53cfb85e3509f53cc216985cf205a6274c61249f8',          // 2026-12-09-1132 (deliberate): the baked caption block taken out
  'interval_ear_triads.html': 'f26fb34a17cafd8811a3c56fe64c45df51a70c4ff5c7e019544964ce796db475',          // 2026-12-09-1132 (deliberate): the baked caption block taken out
  'interval_pair.html': '9f65796cdb753941e0f900e15ba5daaa44ba7ecc0810045c828e73e1fecad056',
  'interval_widget.html': 'f3ccaef4f4116b06764c20aa98cc12f7bc5a1a3292795517b69b22b116a2f4ba',          // 2026-12-28-1312 (deliberate): the tuning menu has room for its name and stays inside a narrow frame (undo-1312.ts gives the page before); 2026-12-28-1304 (deliberate): settings from the embed line (undo-1304.ts gives the page before); 2026-12-28-1303a (deliberate): a frame under 280 px (undo-1303a.ts gives the page before); 2026-12-25-1302 (deliberate): the scrollbar where the drawing is wider than its frame, and the Shift tab fits 280 px (undo-1302.ts gives the page before); 2026-12-25-1296 (deliberate): the Chart tab in two lines a row under 520 px (undo-1296.ts gives the page before)
  'lute_fretboard.html': '097be5c41de7f6e65de575f793bc215aae65ec7f26db8fdbf707b0f07b682b66',          // 2026-12-29-1323 (deliberate): the tuning list is never wider than a narrow frame; 2026-12-25-1302 (deliberate): the scrollbar where the drawing is wider than its frame (undo-1302.ts gives the page before); 2026-12-09-1132 (deliberate): the baked caption block taken out
  'monochord.html': '1f0f226cbed33243fcdb21cb32f8133b87e7451b5a168b41531ad3aba75d4bc4',          // 2026-12-09-1132 (deliberate): the baked caption block taken out
  'piano_keyboard.html': '1a96fe9d06f6f309b7b8bb08059663892e14cbe7fae9a26d897dbe840e9a9f19',          // 2026-12-25-1302 (deliberate): the scrollbar where the drawing is wider than its frame (undo-1302.ts gives the page before); 2026-12-09-1132 (deliberate): the baked caption block taken out
  'piano_keyboard_c_major_triad.html': '9724d8f574c2ad10681db08c8c69d051288646ccff6991be6e601951a84eb1b1',          // 2026-12-25-1302 (deliberate): the scrollbar where the drawing is wider than its frame (undo-1302.ts gives the page before)
  'rhythm_show.html': gadgetSha('music_instruments/resources/html/rhythm_show.html').whole,   // 2026-12-24-1279 (deliberate): the rhythm page, cut from the box (make-rhythm-show.mjs)
  'tune_shifter.html': gadgetSha('music_instruments/resources/html/tune_shifter.html').whole,   // 2026-12-19-1209: read from the table, no private copy;          // 2026-12-09-1132 (deliberate): the baked caption block taken out
  'whole_half_steps.html': 'ce568dcdcd660fe14c1f5ffa805d64b876dc736ffd9d4fe14c0cab7d8de546b4',          // 2026-12-09-1132 (deliberate): the baked caption block taken out
};

test('P3: every OTHER html widget of the vault (those beside rhythm_box.html; 1293: two demos deleted, the piano lab moved out) is byte for byte what it was before 0996 (sha-256); a new or removed widget is a deliberate move of this table', { skip }, () => {
  const dir = path.dirname(WIDGET_FILE as string);
  const have = fs.readdirSync(dir).filter((n) => n.endsWith('.html') && n !== 'rhythm_box.html').sort();
  const gone = Object.keys(OTHER_WIDGET_SHA256).filter((n) => RETIRED.includes(`music_instruments/resources/html/${n}`)); assert.equal(gone.length, 9);          // 2026-12-29-1320 (deliberate): five are retired (1350: and the lute; 1347: and the three ear pages); their kept copies are held to the same table
  assert.deepEqual([...have, ...gone].sort(), Object.keys(OTHER_WIDGET_SHA256).sort(), 'the same set of widgets');
  const LIVE = ['rhythm_show.html', 'tune_shifter.html'];          // 2026-12-30-1331 (deliberate): the hashes written out above are of the pages before their dark look (undo-1331.ts gives them); these two are read from the table of today's pages
  for (const n of [...have, ...gone]) {
    const now = fs.readFileSync(pagePath(path.join(dir, n)), 'utf8'), page = LIVE.includes(n) ? now : undoThrough(now, '1331');
    assert.equal(crypto.createHash('sha256').update(page).digest('hex'), OTHER_WIDGET_SHA256[n], `${n} is byte for byte what it was`);
  }
});
