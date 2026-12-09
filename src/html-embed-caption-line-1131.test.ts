// 2026-12-09-1131 PART 2 - an `html-embed` block may carry a THIRD line `caption: <text>` (at most 120 characters, the forge-scale block's rule): the line drawn under THAT embed in place of the captions.json line of the gadget file (the title stays).
// A block of two lines is unchanged to the byte (the gadget's html is passed through as the same string). An older client reads only line 1 (the path) and line 2 (the height) and ignores the rest: the gadget shows with its own caption line.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { gadgetCaptionOf, stripGadgetCaption } from '../scripts/dev/caption-core.mjs';
import { EMBED_CAPTION_MAX, embedHtmlFor, parseHtmlEmbedSource, withEmbedCaption } from './html-embed-view-core.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const GADGET = 'circle_of_fifths/resources/html/circle_exercise_outer_ring.html';
const html = fs.readFileSync(path.join(ROOT, 'assets/vaults/music-theory', GADGET), 'utf8');
const P = `${GADGET}\n594`;

test('two lines: nothing new is parsed (caption and captionError null), the path and height are what they always were, and the html is passed through as the SAME string', () => {
  const r = parseHtmlEmbedSource(P); assert.deepEqual(r, { path: GADGET, heightPx: 594, heightWasExplicit: true, caption: null, captionError: null });
  assert.equal(embedHtmlFor(r, html), html); assert.ok(embedHtmlFor(r, html) === html);
  const one = parseHtmlEmbedSource(GADGET); assert.equal(one.caption, null); assert.equal(one.heightWasExplicit, false); assert.equal(embedHtmlFor(one, html), html);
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

test('withEmbedCaption: only the text of the gadget\'s caption LINE changes (the title, the style, the markers and the rest of the page are byte for byte), and it is drawn as text', () => {
  const before = gadgetCaptionOf(html)!; assert.ok(before.title.length > 0);
  const out = withEmbedCaption(html, 'Drag a number; <b>not</b> "markup" & done');
  const after = gadgetCaptionOf(out)!; assert.equal(after.title, before.title); assert.equal(after.line, 'Drag a number; <b>not</b> "markup" & done');
  assert.equal(stripGadgetCaption(out), stripGadgetCaption(html), 'everything outside the caption block is the same');
  assert.ok(!out.includes('<b>not</b>'), 'escaped, not markup');
  assert.equal(withEmbedCaption(html, before.line), html, 'the same text back gives the same file');
});

test('a gadget with no caption block is returned as it is (the line is not invented)', () => {
  const bare = '<html><body><p>x</p></body></html>'; assert.equal(withEmbedCaption(bare, 'Anything'), bare);
});

test('the embed view uses it: the html of a block with a caption line goes through embedHtmlFor, and a caption that cannot be used is shown as an error, not dropped', () => {
  const v = fs.readFileSync(path.join(ROOT, 'src/html-embed-view.ts'), 'utf8');
  assert.match(v, /embedHtmlFor\(parsed, widget\.html\)/); assert.match(v, /parsed\.captionError/); assert.match(v, /html-embed: caption/);
});
