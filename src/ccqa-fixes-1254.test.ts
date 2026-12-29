// 2026-12-24-1254: two findings of CCQA's staff-names report (2026-12-23-2240), both older than 1251. F3: "Triad kinds" scrolled sideways in frames from 280 to 294 px (the four kind buttons take 295 px in one row). F2: on "the triads of a key" a new level empties the staff, and the
// staff kept the name of the last key. The widths themselves are measured in real Chrome at every frame from 280 to 900 (scripts/dev/measure-ccqa-fixes-1254.mjs); here: the rule, its place, the names, and that nothing else changed.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { TRIAD_PLAYER_FILES, buildTriadPlayer } from '../scripts/dev/make-triad-player.mjs';
import { openPage, staffName } from './test-support/staff-names-1251.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), KINDS = 'triads/resources/html/triad_kinds.html', KEYS = 'triads/resources/html/triad_build_the_triads_of_a_key.html';
const page = (f: string): string => undoTo(fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8'), '1254');
const RULE = '@media (max-width: 303px) { #kinds { gap: 4px; } #kinds button { padding: 4px 5px; } }';

test('1254.1 F2: the staff of "the triads of a key" is "Treble staff" on opening and again when a new level empties it; with triads on it, it has their key', () => {
  const win = openPage(page(KEYS)), d = win.document, heads = (): number => d.querySelectorAll('#staff ellipse').length, press = (sel: string): void => { d.querySelector(sel).dispatchEvent(new win.MouseEvent('click', { bubbles: true })); };
  assert.equal(staffName(d), 'Treble staff'); assert.equal(heads(), 0);
  for (let round = 0; round < 3; round++) {
    press('#next'); assert.equal(heads(), 21); const named = staffName(d); assert.match(named, /^Treble staff: the seven triads of [A-G]( sharp| flat)? major, under its key signature$/);
    press('#staff [data-degree="3"]'); assert.equal(staffName(d), named, 'a triad chosen: the key stays the name');
    press('#levels button[aria-pressed="false"]'); assert.equal(heads(), 0); assert.equal(staffName(d), 'Treble staff', 'the emptied staff');
  }
  assert.equal(d.querySelectorAll('#staff-name').length, 1, 'one hidden text, not one a round'); assert.deepEqual(win.__errors, []); win.happyDOM?.abort?.();
});

test('1254.2 F3: the four kind buttons stand closer in a frame of 303 px or less, in the page that has them and in no other, before the page\'s other narrow rule', () => {
  for (const f of TRIAD_PLAYER_FILES) { const h = page(f), n = h.split(RULE).length - 1; assert.equal(n, f === KINDS ? 1 : 0, f); assert.equal(h.includes('id="kinds"'), f === KINDS, f); }
  const h = page(KINDS); assert.ok(h.indexOf(RULE) > h.indexOf('select, button { font: inherit'), 'after the rule it narrows'); assert.ok(h.indexOf(RULE) < h.indexOf('</style>'));
});

test('1254.3 the pages are what the generators write, and with 1254 taken back they are the ones music-theory 0.11.243 shipped; no other page of the player changed', () => {
  const sha = (h: string): string => crypto.createHash('sha256').update(h).digest('hex').slice(0, 16), was = (f: string): string => undoThrough(fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8'), '1254');
  assert.equal(page(KINDS), undoTo(buildTriadPlayer(BUNDLE, KINDS), '1254'));
  assert.deepEqual([sha(was(KINDS)), sha(was(KEYS))], ['64ed1132aff33d86', '7f0204851d01d15f']);
  assert.notEqual(page(KINDS), was(KINDS)); assert.notEqual(page(KEYS), was(KEYS));
  for (const f of TRIAD_PLAYER_FILES.filter((x) => x !== KINDS)) assert.equal(page(f), was(f), f);
});
