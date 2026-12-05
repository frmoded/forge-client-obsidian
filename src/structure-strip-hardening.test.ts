// 2026-10-27-1000 (FULL-profile hardening of what shipped under DEMO): the survivors of the mutation pass over structure-strip-core.ts and structure-strip-dom.ts. What the person sees of the strip is its attributes, classes and the
// inline emphasis (this plugin has no stylesheet rule for it), so they are pinned as the browser would read them, not just the text.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import type { PhraseParams } from './phrase-core.ts';
import { barParent, barsContributedBy, chipsFor, type Chip } from './structure-strip-core.ts';
import { accessibleName, shownChildren, visibleText } from './test-support/accessible-name.ts';

const win: any = new Window({ url: 'http://localhost/' });

// ---- the rule: which note made bar n ----------------------------------------------------------------------------------------------------------------------------------------------------

const EXTEND: PhraseParams = { kind: 'extend', source: 'bar_005', bars: 4, style: 'building', tempo_change_pct: 0, overrides: { '2': 'bars/bar_009' } };
const MORPH: PhraseParams = { kind: 'morph', a: 'bar_007', b: 'bar_008', bars: 5, order: 'musical', seed: 0, overrides: { '4': 'bars/bar_012' } };
const MIX = { kind: 'mix', a: 'bar_005', b: 'bar_006', weight: 0.7, threshold: 0.5, ghost: false } as PhraseParams;

test('barParent: a fork wins in an extend AND in a morph; otherwise the source, a before the middle, b after it; a mix is its heavier side', () => {
  assert.equal(barParent(EXTEND, 2), 'bar_009');
  assert.equal(barParent(EXTEND, 3), 'bar_005');
  assert.equal(barParent(MORPH, 4), 'bar_012');
  assert.equal(barParent(MORPH, 3), 'bar_007');
  assert.equal(barParent(MORPH, 5), 'bar_008');
  assert.equal(barParent(MIX, 1), 'bar_005');
  assert.equal(barParent({ ...MIX, weight: 0.2 } as PhraseParams, 1), 'bar_006');
  assert.equal(barParent({ ...MIX, weight: 0.5 } as PhraseParams, 1), 'bar_005', 'a tie is a');
  assert.equal(barParent({ ...MIX, overrides: { '1': 'bars/bar_099' } } as unknown as PhraseParams, 1), 'bar_005', 'a mix has no forks');
});

test('barsContributedBy: the phrase\'s own name is every bar only when a phrase name is given AND it is the note asked about', () => {
  assert.deepEqual(barsContributedBy(EXTEND, 'phrase_001', 'phrase_001'), [1, 2, 3, 4]);
  assert.deepEqual(barsContributedBy(EXTEND, 'bar_007', 'phrase_001'), [], 'another note, with a phrase name given: its own bars only (none)');
  assert.deepEqual(barsContributedBy(EXTEND, 'phrase_001'), [], 'no phrase name given: the name is just a note that took no part');
  assert.deepEqual(barsContributedBy(EXTEND, 'bar_005', 'phrase_001'), [1, 3, 4]);
  assert.deepEqual(barsContributedBy(EXTEND, 'bar_009'), [2]);
  assert.deepEqual(barsContributedBy(MIX, 'bar_005'), [1]);
});

test('chipsFor: the fork chips of an extend and of a morph, in bar order, after the rest', () => {
  const texts = (c: Chip[]) => c.map((x) => `${x.kind}:${x.text}>${x.noteId}`);
  assert.deepEqual(texts(chipsFor('phrase_001', EXTEND)), ['bar:bar_005>bars/bar_005', 'phrase:phrase_001 extend 4 bars>phrases/phrase_001', 'fork:bar_009 fork of bar 2>bars/bar_009']);
  assert.deepEqual(texts(chipsFor('phrase_002', MORPH)), ['bar:bar_007>bars/bar_007', 'phrase:phrase_002 morph, 5 bars>phrases/phrase_002', 'bar:bar_008>bars/bar_008', 'fork:bar_012 fork of bar 4>bars/bar_012']);
  assert.deepEqual(texts(chipsFor('phrase_003', MIX)), ['bar:bar_005>bars/bar_005', 'bar:bar_006>bars/bar_006', 'phrase:phrase_003 mix, vote>phrases/phrase_003']);
});

// ---- the DOM -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------

function parentWith(n = 2) {
  const parent = win.document.createElement('div'); win.document.body.appendChild(parent);
  const kids = Array.from({ length: n }, (_, i) => { const k = win.document.createElement('p'); k.id = `k${i}`; parent.appendChild(k); return k; });
  return { parent, kids };
}
const ports = () => { const events: string[] = []; return { events, p: { onHover: (c: Chip | null) => events.push(`hover ${c ? c.noteId : 'none'}`), onClick: (c: Chip) => events.push(`click ${c.noteId}`) } }; };

// 2026-12-04-1099: the tests of the strip's DOM (structure-strip-dom.ts) went with it; the pure rules above stay while chipsFor / barParent / barsContributedBy are still in the plugin.
