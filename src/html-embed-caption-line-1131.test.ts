// 2026-12-09-1131 PART 2 - an `html-embed` block may carry a THIRD line `caption: <text>` (at most 120 characters, the forge-scale block's rule): the line drawn under THAT embed in place of the captions.json line of the gadget file (the title stays).
// 2026-12-09-1132 (deliberate, reverses 1131's mechanism, keeps its syntax and limits): the line is no longer written INTO the gadget's html (embedHtmlFor / withEmbedCaption are gone): the PAGE draws it under the frame (figure-caption-core.ts drawFigureCaption, the override argument).
// An older client reads only line 1 (the path) and line 2 (the height) and ignores the rest.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import * as core from './html-embed-view-core.ts';
import { EMBED_CAPTION_MAX, parseHtmlEmbedSource } from './html-embed-view-core.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const GADGET = 'circle_of_fifths/resources/html/circle_exercise_outer_ring.html';
const P = `${GADGET}\n594`;

test('two lines: nothing new is parsed (caption and captionError null), the path and height are what they always were', () => {
  const r = parseHtmlEmbedSource(P); assert.deepEqual(r, { path: GADGET, heightPx: 594, heightWasExplicit: true, caption: null, captionError: null });
  const one = parseHtmlEmbedSource(GADGET); assert.equal(one.caption, null); assert.equal(one.heightWasExplicit, false);
});

test('three lines: the caption is the text after "caption:" (trimmed, any case of the word), the path and height are the same as without it', () => {
  const r = parseHtmlEmbedSource(`${P}\ncaption:   Tap any slot, then the key  `); assert.equal(r.caption, 'Tap any slot, then the key'); assert.equal(r.captionError, null);
  assert.equal(r.path, GADGET); assert.equal(r.heightPx, 594); assert.equal(r.heightWasExplicit, true);
  assert.equal(parseHtmlEmbedSource(`${P}\nCaption: Same`).caption, 'Same');
  assert.equal(parseHtmlEmbedSource(`${P}\n\ncaption: With a blank line before\n`).caption, 'With a blank line before');
  const noHeight = parseHtmlEmbedSource(`${GADGET}\ncaption: No height line`); assert.equal(noHeight.caption, 'No height line'); assert.equal(noHeight.heightWasExplicit, false);
});

test('the limit is 120 characters (the forge-scale block\'s own): 120 is taken, 121 and an empty caption are said, not guessed', () => {
  assert.equal(EMBED_CAPTION_MAX, 120);
  assert.equal(parseHtmlEmbedSource(`${P}\ncaption: ${'x'.repeat(120)}`).caption!.length, 120);
  const long = parseHtmlEmbedSource(`${P}\ncaption: ${'x'.repeat(121)}`); assert.equal(long.caption, null); assert.match(long.captionError!, /at most 120 characters \(got 121\)/);
  const empty = parseHtmlEmbedSource(`${P}\ncaption:`); assert.equal(empty.caption, null); assert.match(empty.captionError!, /short line of text/);
});

test('an older client (reads lines[0] and lines[1] only, html-embed-view-core.ts before 1131) sees the same path and height from a three-line block and ignores the third line', () => {
  const old = (s: string) => { const l = s.split('\n').map((x) => x.trim()).filter(Boolean); const m = (l[1] ?? '').match(/^(\d+)(px)?$/i); return { path: l[0], height: m ? Number(m[1]) : 720 }; };
  const three = `${P}\ncaption: A line for this one embed`; const n = parseHtmlEmbedSource(three);
  assert.deepEqual(old(three), old(P)); assert.deepEqual({ path: n.path, height: n.heightPx }, old(three));
});

test('the gadget\'s html is never rewritten to carry a caption any more: the 1131 helpers that did it are gone', () => {
  assert.equal('withEmbedCaption' in core, false); assert.equal('embedHtmlFor' in core, false);
});

test('the embed view draws the line under the frame, as text, and a caption that cannot be used is shown as an error, not dropped', () => {
  const v = fs.readFileSync(path.join(ROOT, 'src/html-embed-view.ts'), 'utf8');
  assert.match(v, /drawFigureCaption\(el\.ownerDocument, captionFor\(await captions\.get\(\), parsed\.path, BUNDLED_VAULT_NAMES, parsed\.hash\), parsed\.caption\)/); assert.match(v, /parsed\.captionError/); assert.match(v, /html-embed: caption/);
  assert.doesNotMatch(v, /embedHtmlFor|withEmbedCaption/);
});
