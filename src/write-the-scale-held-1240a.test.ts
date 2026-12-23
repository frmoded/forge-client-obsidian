// 2026-12-23-1240a (driver: "[6] accept recommendation"): the write-the-scale page no longer SHOWS the held line {"held":[...]} of 1236: it says nothing to a learner and goes nowhere. The page keeps wsHeld() and held(), and the strip's root carries the line as data-held, so a relay between widgets can be added later.
// Written and run red before the page was changed. Real Chrome (heights, tab stops, names, the accessibility tree): scripts/dev/measure-write-the-scale-1235.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { undoThrough } from './test-support/page-undo-registry.ts';
import { open } from './test-support/wheel-names-1179.ts';

const read = (): string => fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory/scales/resources/html/scale_write_the_scale.html'), 'utf8');
const fnOf = (h: string, name: string): string => { const m = new RegExp('  function ' + name + '\\(.*').exec(h); assert.ok(m, name); return m![0]; };

test('1240a.1 the readout is gone from the page: no node, no words, no style, before and after a key press (so nothing for a screen reader to read either)', () => {
  const p = open(read()), d = p.doc, words = (): string => { const c = d.body.cloneNode(true); for (const s of [...c.querySelectorAll('script, style')]) s.remove(); return c.textContent; };
  const none = (why: string): void => { assert.equal(d.getElementById('held') === null, true, why); assert.equal(d.querySelectorAll('.heldline').length, 0, why); assert.doesNotMatch(words(), /held/i, why); };
  none('fresh'); d.querySelector('#strip .key[data-midi="63"]').dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); assert.equal(d.querySelectorAll('#strip .key.lit').length, 1); none('after a press'); assert.doesNotMatch(read(), /heldline|#held/); assert.deepEqual(p.errors, []);
});

test('1240a.2 the strip carries the line as data-held: empty at first, then every placed note, low to high, whatever puts it there or takes it away; one node only', () => {
  const p = open(read()), d = p.doc, strip = d.getElementById('strip'), at = (want: number[], why: string): void => assert.equal(strip.getAttribute('data-held'), JSON.stringify({ held: want }), why);
  const fire = (e: any): void => { e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); }, press = (m: number): void => fire(d.querySelector('#strip .key[data-midi="' + m + '"]'));
  at([], 'fresh'); press(70); at([70], 'one'); press(63); at([63, 70], 'low to high'); fire(d.getElementById('sign3')); at([65, 70], 'E flat made E sharp'); fire(d.getElementById('show')); at([65, 70], 'the shown answer is not held'); fire(d.getElementById('clear')); at([], 'Clear'); assert.equal(d.querySelectorAll('[data-held]').length, 1);
});

test('1240a.3 held() and wsHeld() are the functions 1236 shipped, and nothing is sent anywhere', () => {
  const now = read(), was = undoThrough(now, '1240a'); assert.notEqual(now, was); for (const f of ['wsHeld', 'held']) assert.equal(fnOf(now, f), fnOf(was, f)); assert.match(now, /module\.exports[\s\S]*wsHeld: wsHeld/);
  assert.doesNotMatch(now, /postMessage|window\.parent|widget-state/);
});

test('1240a.4 with 1240a taken back the page is the one 1236 shipped', () => {
  assert.equal(crypto.createHash('sha256').update(undoThrough(read(), '1240a')).digest('hex'), '072670948330c7c62eacdfcba110e510e0f52d0172c1b9614cbb6301916e1b28');
});
