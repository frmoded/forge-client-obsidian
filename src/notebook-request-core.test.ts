// 2026-11-21-1011 (deliberate): the words that send the person to the settings tab now say "Settings → Forge Actions (Beta)" (the tab's real name, manifest.json); they said "Settings → Forge". The strings quoted below moved with the code.
// 2026-10-27-0720 (M14 slice 2): the notebook's typed request, the pure core, offline (the service is a stub answer, never the network). A sentence plus the SELECTION becomes the POST /plan payload; the service's answer becomes the ops Run
// would have made from the op picker; the bars and the row are the selection's, whatever the answer says; every refusal is one plain sentence.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  EMPTY_REQUEST, NOT_A_TRANSFORM, NO_BARS_SELECTED, REQUEST_NEEDS_VERSION, askedLine, oneLine, versionAtLeast,} from './notebook-request-core.ts';
import { planTransportRefusal } from './sentence-plan-core.ts';

const SOURCE = 'phrases/phrase_006';
const RUNS: Array<[number, number]> = [[3, 5]];
const ctx = (over: Partial<{ runs: Array<[number, number]>; row: string | null }> = {}) => ({ source: SOURCE, runs: RUNS, row: 'kick' as string | null, ...over });
const ok = (plan: unknown) => ({ status: 200, json: { ok: true, parsed_ok: true, plan, error: null } });

// ---- the request ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------

// 2026-12-04-1102: the tests of exports only deleted code used (the strips, the notebook, the controls rows) went with those exports.

// ---- the answer -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------

// ---- 2026-10-29-0800: the answer carries the service version -----------------------------------------------------------------------------------------------------------------------

// ---- the version ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------

test('a version is compared by its numbers, not its text; what is not a version is unknown (null), never old', () => {
  assert.equal(versionAtLeast('0.2.41', '0.2.41'), true);
  assert.equal(versionAtLeast('0.2.40', '0.2.41'), false);
  assert.equal(versionAtLeast('0.2.9', '0.2.41'), false, 'by number: 9 is less than 41');
  assert.equal(versionAtLeast('0.2.100', '0.2.41'), true, 'by number: 100 is more than 41');
  assert.equal(versionAtLeast('0.10.0', '0.2.41'), true);
  assert.equal(versionAtLeast('1.0.0', '0.2.41'), true);
  assert.equal(versionAtLeast('0.1.99', '0.2.41'), false);
  assert.equal(versionAtLeast('0.9.9', '1.0.0'), false, 'the major decides first');
  assert.equal(versionAtLeast('1.0.0', '1.0.0'), true);
  assert.equal(versionAtLeast('1.2.3', '1.2.4'), false);
  assert.equal(versionAtLeast(' 0.2.41-dev', '0.2.41'), true, 'what follows the third number is ignored');
  for (const v of [null, undefined, '', 'unknown', '0.2', 'v0.2.41', 5 as unknown as string]) assert.equal(versionAtLeast(v, '0.2.41'), null, String(v));
  assert.equal(versionAtLeast('0.2.41', 'garbage'), null);
});

// ---- the evidence line ----------------------------------------------------------------------------------------------------------------------------------------------------------------------

test('the evidence line: asked "<sentence>" -> thin_out | double_up | refused: <why>; a long sentence is cut at 80 characters and whitespace is one space', () => {
  assert.equal(askedLine('make this half as busy', { ok: true, op: 'thin_out', ops: [] }), '[forge-notebook] asked "make this half as busy" -> thin_out');
  assert.equal(askedLine('double  the\nhits', { ok: true, op: 'double_up', ops: [] }), '[forge-notebook] asked "double the hits" -> double_up');
  assert.equal(askedLine('make it jazzier', { ok: false, message: 'I cannot make a bar jazzier.' }), '[forge-notebook] asked "make it jazzier" -> refused: I cannot make a bar jazzier.');
  const long = askedLine('x'.repeat(81), { ok: false, message: 'm' });
  assert.equal(long, `[forge-notebook] asked "${'x'.repeat(80)}..." -> refused: m`);
  assert.equal(askedLine('x'.repeat(80), { ok: false, message: 'm' }), `[forge-notebook] asked "${'x'.repeat(80)}" -> refused: m`);
});
