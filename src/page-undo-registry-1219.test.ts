// 2026-12-20-1219 - the undo registry (src/test-support/page-undo-registry.ts): ONE ordered list of "take this byte-changing step back" functions and one undoAll / undoTo / undoThrough, so a byte-changing step adds ONE line and edits no old test.
// This test holds what the registry promises: the order (a step registered out of order is refused), the semantics (newest first; undoTo = the page as a step left it; undoThrough = the page as it was before a step), the check that names the step whose undo
// does not restore the recorded page, and the guard that no undoNNNN helper in src/test-support is missing from the registry. The real chains the old tests used are compared with the registry in the FEEDBACK table of 1219 (one-time, from scripts kept in the evidence folder).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { UNDO_STEPS, createUndoRegistry, undoAll, undoThrough, undoTo, undoPinned } from './test-support/page-undo-registry.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
/** A toy registry: three steps, each appends its letter on the way forward; its undo takes the letter off the end. */
const toy = () => {
  const r = createUndoRegistry();
  for (const [id, n] of [['1000', 1000], ['1001', 1001], ['1001b', 1001], ['1002', 1002]] as const) r.register(id, n, (h) => (h.endsWith(`<${id}>`) ? h.slice(0, -`<${id}>`.length) : h));
  return r;
};

test('1219.1 the order: a step registered out of order or twice is refused, and the refusal names the step and the one before it', () => {
  const r = createUndoRegistry(); r.register('1179', 1179, (h) => h); r.register('1201c', 1201, (h) => h);
  assert.throws(() => r.register('1196', 1196, (h) => h), /1196.*1201c|1201c.*1196/, 'older than the last one');
  assert.throws(() => r.register('1201c', 1201, (h) => h), /1201c/, 'twice');
  assert.throws(() => r.register('1201b', 1201, (h) => h), /1201b/, 'a letter before the last one');
  assert.throws(() => r.register('12x', 12, (h) => h), /id/, 'an id that is not a prompt number with an optional letter');
  assert.throws(() => r.register('1300', 1299, (h) => h), /1300.*1299|1299.*1300/, 'the prompt number must match the id');
  assert.deepEqual(r.steps.map((s) => s.id), ['1179', '1201c'], 'a refused step is not in the list');
  r.register('1202', 1202, (h) => h);
  assert.deepEqual(r.steps.map((s) => s.id), ['1179', '1201c', '1202']);
});

test('1219.2 the semantics: newest first; undoTo gives the page as a step left it; undoThrough the page as it was before that step; undoAll before the oldest; an unknown step is named', () => {
  const r = toy(), page = 'P<1000><1001><1001b><1002>';
  assert.equal(r.undoAll(page), 'P');
  assert.equal(r.undoTo(page, '1000'), 'P<1000>');
  assert.equal(r.undoTo(page, '1001'), 'P<1000><1001>');
  assert.equal(r.undoTo(page, '1001b'), 'P<1000><1001><1001b>');
  assert.equal(r.undoTo(page, '1002'), page, 'the newest step left it as it is');
  assert.equal(r.undoThrough(page, '1002'), 'P<1000><1001><1001b>');
  assert.equal(r.undoThrough(page, '1001'), 'P<1000>');
  assert.equal(r.undoThrough(page, '1000'), 'P');
  assert.equal(r.undoAll('P'), 'P', 'a page that carries none of the steps comes back as it is');
  assert.throws(() => r.undoTo(page, '999'), /999.*1000|unknown/i, 'an unknown step is named');
  // newest first: a step whose undo only works when the newer one is gone is undone after it
  const strict = createUndoRegistry();
  strict.register('2000', 2000, (h) => h.replace(/\[a\]$/, '')); strict.register('2001', 2001, (h) => h.replace(/\[b\]$/, ''));
  assert.equal(strict.undoAll('x[a][b]'), 'x', 'the newer step is undone first: [a] is only at the end once [b] is gone');
});

test('1219.3 the check: undoPinned names the step whose undo does not restore the recorded page, and a right pin passes', () => {
  const r = toy(), page = 'P<1000><1001><1001b><1002>';
  const pins = { '1002': sha('P<1000><1001><1001b>'), '1001b': sha('P<1000><1001>'), '1001': sha('P<1000>'), '1000': sha('P') };
  assert.equal(r.undoPinned(page, pins), 'P');
  assert.equal(r.undoPinned(page, { '1001': sha('P<1000>') }), 'P', 'a step without a pin is not checked');
  assert.throws(() => r.undoPinned(page, { ...pins, '1001': sha('P<1000> but not quite') }), /step 1001\b.*(restore|recorded)/, 'the step is named');
  const broken = createUndoRegistry(); broken.register('3000', 3000, (h) => h); broken.register('3001', 3001, (h) => h.replace('<3001>', '<3001-not-undone>'));
  assert.throws(() => broken.undoPinned('Q<3001>', { '3001': sha('Q') }), /step 3001\b/, 'an undo that does not give the recorded page is named');
});

test('1219.4 the real registry: the steps are in order with their prompt numbers, nothing is registered twice, and every undoNNNN helper in src/test-support is in it', () => {
  const ids = UNDO_STEPS.map((s) => s.id);
  assert.ok(ids.length >= 8 && ids[0] === '1179', ids.join(' '));
  assert.deepEqual(new Set(ids).size, ids.length);
  const key = (id: string): number => Number(id.replace(/\D/g, '')) * 100 + (/[a-z]$/.test(id) ? id.charCodeAt(id.length - 1) - 96 : 0);
  for (let i = 1; i < ids.length; i++) assert.ok(key(ids[i]!) > key(ids[i - 1]!), `${ids[i - 1]} before ${ids[i]}`);
  for (const s of UNDO_STEPS) { assert.equal(String(s.prompt), s.id.replace(/\D/g, ''), `${s.id}: the prompt number`); assert.equal(typeof s.undo, 'function'); }
  const defined = fs.readdirSync(path.join(HERE, 'test-support')).filter((f) => f.endsWith('.ts') && f !== 'page-undo-registry.ts')
    .flatMap((f) => [...fs.readFileSync(path.join(HERE, 'test-support', f), 'utf8').matchAll(/^export function undo(\d+[a-z]?)\(/gm)].map((m) => m[1]!));
  assert.ok(defined.length >= 8, 'the helpers are found');
  for (const d of defined) assert.ok(ids.includes(d), `undo${d} is defined in src/test-support but is not in the registry (add ONE line to src/test-support/page-undo-registry.ts)`);
  for (const id of ids) assert.ok(defined.includes(id), `${id} is registered but no export function undo${id} exists`);
});

test('1219.5 the registry on the real pages: undoAll of a bundled page that none of the steps touch comes back as it is, and undoTo / undoThrough are the same functions at both ends', () => {
  const BUNDLE = path.join(HERE, '..', 'assets/vaults/music-theory');
  const html = fs.readFileSync(path.join(BUNDLE, 'scales/resources/html/scale_player.html'), 'utf8');
  assert.equal(undoThrough(html, UNDO_STEPS[0]!.id), undoAll(html), 'through the oldest = all');
  assert.equal(undoTo(html, UNDO_STEPS[UNDO_STEPS.length - 1]!.id), html, 'to the newest = as it is');
  assert.equal(undoPinned(html, {}), undoAll(html));
  const other = fs.readFileSync(path.join(BUNDLE, 'forge.toml'), 'utf8');
  assert.equal(undoAll(other), other, 'a file that is no page comes back as it is');
});
