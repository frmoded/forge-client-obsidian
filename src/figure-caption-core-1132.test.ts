// 2026-12-09-1132 (driver R1 to R4; style guide 24 extended, 25, 26) - the PURE half of "the page draws the caption, outside the frame, centred; the frame follows its content":
//  - captions.json (key = the vault path of a gadget .html, image or .svg; value { title, line }) is read by the PLUGIN now, the gadget and the figure carry no caption of their own;
//  - the key of an embed is found whatever folder the library was extracted to (`music-theory/` + the key) and however the note spells the path;
//  - an html-embed block's own `caption:` line replaces the line (the title stays; a block with a line but no entry draws the line alone);
//  - the frame's content box (left, right, bottom edge of what the gadget draws) arrives as a message and sets the height, and the width when the content is narrower than the column.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { captionFor, drawFigureCaption, parseCaptions } from './figure-caption-core.ts';
import { FRAME_BOX_KEY, FRAME_MAX_HEIGHT, FRAME_MIN_HEIGHT, frameMeasureScript, frameSize, parseFrameMessage, withFrameMeasure } from './frame-measure-core.ts';
import { widgetFrameHtml } from './widget-iframe-core.ts';

const JSON_TEXT = JSON.stringify({
  'circle_of_fifths/resources/html/circle_exercise_outer_ring.html': { title: 'Exercise: build the middle ring', line: 'Tap any empty slot, then the key' },
  'circle_of_fifths/resources/images/coltrane_circle.jpg': { title: "Coltrane's circle of fifths", line: 'Hand-drawn, as it circulates' },
  'bad/no-line.html': { title: 'Only a title' },
  'bad/empty.svg': { title: ' ', line: 'x' },
});

test('parseCaptions: every entry with a non-empty title and line, as a map; a bad entry or unreadable text is skipped, never thrown', () => {
  const m = parseCaptions(JSON_TEXT); assert.equal(m.size, 2);
  assert.deepEqual(m.get('circle_of_fifths/resources/html/circle_exercise_outer_ring.html'), { title: 'Exercise: build the middle ring', line: 'Tap any empty slot, then the key' });
  assert.equal(parseCaptions('not json').size, 0); assert.equal(parseCaptions('[1,2]').size, 0); assert.equal(parseCaptions('').size, 0);
});

test('captionFor: the key as written, with ./ or a library folder in front, URL-encoded, with a #heading or ?query after; never a different file', () => {
  const m = parseCaptions(JSON_TEXT); const key = 'circle_of_fifths/resources/images/coltrane_circle.jpg'; const want = m.get(key);
  for (const p of [key, `./${key}`, `music-theory/${key}`, `/${key}`, `circle_of_fifths/resources/images/coltrane_circle.jpg#x`, `circle_of_fifths/resources/images/coltrane_circle.jpg?raw`, 'circle_of_fifths/resources/images/coltrane%5Fcircle.jpg']) assert.equal(captionFor(m, p, ['music-theory']), want, p);
  assert.equal(captionFor(m, 'circle_of_fifths/resources/images/other.jpg', ['music-theory']), null);
  assert.equal(captionFor(m, `other-lib/${key}`, ['music-theory']), null, 'only a known library folder may be in front');
  assert.equal(captionFor(m, '', ['music-theory']), null);
});

test('drawFigureCaption: a title and one line as TEXT (never markup) in the vault caption style classes; the block\'s own line replaces the line, an entry-less block draws the line alone, nothing at all draws nothing', () => {
  const doc = new Window({ url: 'http://localhost/' }).document as unknown as Document;
  const a = drawFigureCaption(doc, { title: 'T <b>x</b>', line: 'L & "q"' }, null)!;
  assert.equal(a.className, 'forge-fig-caption'); assert.equal(a.querySelector('.t')!.textContent, 'T <b>x</b>'); assert.equal(a.querySelector('.l')!.textContent, 'L & "q"'); assert.equal(a.querySelector('b'), null);
  const b = drawFigureCaption(doc, { title: 'T', line: 'old' }, 'new line')!; assert.equal(b.querySelector('.t')!.textContent, 'T'); assert.equal(b.querySelector('.l')!.textContent, 'new line');
  const c = drawFigureCaption(doc, null, 'only a line')!; assert.equal(c.querySelector('.t'), null); assert.equal(c.querySelector('.l')!.textContent, 'only a line');
  assert.equal(drawFigureCaption(doc, null, null), null);
  assert.equal(drawFigureCaption(doc, { title: 'T', line: 'L' }, '   ')!.querySelector('.l')!.textContent, 'L', 'a blank override is no override');
});

test('parseFrameMessage: only a well-formed box message is taken (numbers, finite, in range); everything else is ignored', () => {
  const ok = parseFrameMessage({ [FRAME_BOX_KEY]: 1, l: 10, r: 610, b: 300.4, vw: 800 }); assert.deepEqual(ok, { l: 10, r: 610, b: 300.4, vw: 800 });
  for (const bad of [null, undefined, 5, 'x', {}, { [FRAME_BOX_KEY]: 1 }, { [FRAME_BOX_KEY]: 1, l: 'a', r: 2, b: 3, vw: 4 }, { [FRAME_BOX_KEY]: 1, l: 0, r: Infinity, b: 3, vw: 4 }, { [FRAME_BOX_KEY]: 1, l: 0, r: 10, b: -5, vw: 10 }, { [FRAME_BOX_KEY]: 1, l: 0, r: 10, b: 5e9, vw: 10 }, { openSection: 2 }]) assert.equal(parseFrameMessage(bad), null, JSON.stringify(bad));
});

test('frameSize: the height is the content\'s bottom edge plus a few pixels, held between a floor and a ceiling; the width is set only when the content is narrower than the column', () => {
  const full = frameSize({ l: 0, r: 700, b: 420, vw: 700 }, 700); assert.equal(full.widthPx, null); assert.ok(full.heightPx >= 420 && full.heightPx <= 430, String(full.heightPx));
  assert.equal(frameSize({ l: 0, r: 5, b: 3, vw: 700 }, 700).heightPx, FRAME_MIN_HEIGHT); assert.equal(frameSize({ l: 0, r: 5, b: 9e6, vw: 700 }, 700).heightPx, FRAME_MAX_HEIGHT);
  assert.equal(frameSize({ l: 0, r: 360, b: 200, vw: 800 }, 800).widthPx, 360, 'a left-aligned 360 px gadget in an 800 px column: the frame is 360 px wide (and centred by the page)');
  assert.equal(frameSize({ l: 10, r: 610, b: 200, vw: 800 }, 800).widthPx, 620, 'a gadget with a 10 px margin each side: content + both margins');
  assert.equal(frameSize({ l: 170, r: 630, b: 200, vw: 800 }, 800).widthPx, 484, 'a gadget that centres itself keeps 12 px each side at most');
  assert.equal(frameSize({ l: 0, r: 328, b: 200, vw: 328 }, 328).widthPx, null, 'content that fills the column leaves the frame at the column width');
  assert.equal(frameSize({ l: 0, r: 322, b: 200, vw: 328 }, 328).widthPx, null, 'within 8 px of the column counts as filling it');
  assert.equal(frameSize({ l: 0, r: 460, b: 200, vw: 460 }, 460).widthPx, null, 'fixpoint: once narrowed to its own content the frame reports the same box and the width does not move again');
  const first = frameSize({ l: 0, r: 460, b: 200, vw: 800 }, 800); assert.equal(first.widthPx, 460);
  assert.equal(frameSize({ l: 0, r: first.widthPx!, b: 200, vw: first.widthPx! }, 800).widthPx, 460, 'the report from the narrowed frame gives the same width');
});

test('withFrameMeasure / widgetFrameHtml: the measuring script is put before the last </body> (or at the end), once; the text is otherwise untouched; the theme step is the same as before', () => {
  const html = '<html><body><p>x</p><script>var a=1;</script></body></html>';
  const out = withFrameMeasure(html); assert.ok(out.includes(`${FRAME_BOX_KEY}`)); assert.equal(out.indexOf('</body>'), out.lastIndexOf('</body>')); assert.ok(out.indexOf(FRAME_BOX_KEY) < out.lastIndexOf('</body>'));
  assert.equal(out.replace(/<script data-forge-frame-measure>[\s\S]*?<\/script>/, ''), html, 'removing the injected script gives back the file byte for byte');
  assert.equal(withFrameMeasure(out), out, 'idempotent'); assert.ok(withFrameMeasure('<p>no body tag</p>').endsWith('</script>'));
  assert.equal(widgetFrameHtml(html, undefined, true), withFrameMeasure(html)); assert.equal(widgetFrameHtml(html, undefined, false), html, 'no measuring where the music edition is not running (the lean edition is byte for byte as before)');
  const dark = widgetFrameHtml('<style>@media (prefers-color-scheme: dark){a{}}</style><body></body>', true, true); assert.ok(dark.includes('(min-width: 0px)') && dark.includes(FRAME_BOX_KEY));
});

test('the measuring script (run in a happy-dom page): it posts the content box of what the page draws, ignores hidden and 1 px clipped nodes, and says it again when the content changes', async () => {
  const win: any = new Window({ url: 'http://localhost/', width: 700, height: 900 }); const posted: any[] = [];
  win.parent = { postMessage: (m: unknown) => { posted.push(m); } }; win.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  win.document.write('<html><body><div id="a" style="display:block"></div><div id="sr" class="sr"></div></body></html>');
  const rect = (l: number, t: number, r: number, b: number) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
  win.document.getElementById('a').getBoundingClientRect = () => rect(20, 10, 480, 300); win.document.getElementById('sr').getBoundingClientRect = () => rect(0, 0, 1, 1);
  win.eval(frameMeasureScript()); await new Promise((r) => setTimeout(r, 60));
  assert.ok(posted.length >= 1, 'it posts once at start'); const last = posted[posted.length - 1]; assert.equal(last[FRAME_BOX_KEY], 1); assert.equal(last.l, 20); assert.equal(last.r, 480); assert.equal(last.b, 300);
});
