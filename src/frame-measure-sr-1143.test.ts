// 2026-12-10-1143 A: the frame measure (frame-measure-core.ts, 1132) skips every descendant of a clipped 1 px box. The incident (1142, real Chrome): the free progression
// gadget's hidden mark names live in `#mark-words.sr` (1 px, overflow hidden, clip); the box itself was skipped (<= 2 px), but its spans keep their text's width and sat at
// x = 1919..2033, so the measure saw content far right of the column and the frame never narrowed. A gadget with a long hidden name gets a frame wider than what it draws.
// The fixture carries the gadgets' own `.sr` rule, read from the shared head template (no copy to drift). Run in happy-dom like 1132's test: layout is stubbed per element,
// styles are happy-dom's computed styles of that rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Window } from 'happy-dom';
import { FRAME_BOX_KEY, frameMeasureScript, frameSize } from './frame-measure-core.ts';

const HEAD = fs.readFileSync(path.join(import.meta.dirname, '../scripts/dev/templates/circle/head.html'), 'utf8');
const SR_RULE = (HEAD.match(/^\s*\.sr \{[^}]*\}/m) ?? [''])[0].trim();
const rect = (l: number, t: number, r: number, b: number) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t, x: l, y: t });

/** The box the measuring script posts for `body`, with `rects` (id -> [l, t, r, b]) as the layout. */
async function measure(body: string, rects: Record<string, [number, number, number, number]>, styles: Record<string, Record<string, string>> = {}): Promise<any> {
  const win: any = new Window({ url: 'http://localhost/', width: 700, height: 900 }); const posted: any[] = [];
  win.parent = { postMessage: (m: unknown) => { posted.push(m); } }; win.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  win.document.write(`<html><head><style>${SR_RULE}</style></head><body>${body}</body></html>`);
  for (const [id, [l, t, r, b]] of Object.entries(rects)) win.document.getElementById(id).getBoundingClientRect = () => rect(l, t, r, b);
  // a computed style happy-dom does not produce (it ignores `clip`, even inline: checked 2026-12-10) is stubbed per element, as the layout is; Chrome computes it (the real-Chrome probe)
  const own = win.getComputedStyle.bind(win);
  win.getComputedStyle = (el: any) => { const s = own(el), o = styles[el.id]; return o ? new Proxy(s, { get: (t: any, k: string) => (k in o ? o[k] : t[k]) }) : s; };
  win.eval(frameMeasureScript()); await new Promise((r) => setTimeout(r, 60));
  assert.ok(posted.length >= 1, 'the script posts');
  const last = posted[posted.length - 1]; assert.equal(last[FRAME_BOX_KEY], 1); return last;
}

test('1143 A: the fixture carries the gadgets\' real .sr rule (1 px, overflow hidden, clip)', () => {
  assert.match(SR_RULE, /width: 1px; height: 1px;.*overflow: hidden; clip: rect\(0 0 0 0\)/);
});

test('1143 A: the hidden names in a clipped 1 px box (spans at x = 1919..2033, as in the free progression gadget) are not content: the box is what the page draws', async () => {
  const box = await measure(
    '<div id="wrap"><p id="a">the wheel and its rows</p></div><div id="mark-words" class="sr"><span id="w1">step 1, C major</span><span id="w2">step 2, G major, on the outer ring</span></div>',
    { wrap: [20, 10, 480, 300], a: [20, 10, 480, 40], 'mark-words': [0, 0, 1, 1], w1: [1919, 0, 1990, 18], w2: [1990, 0, 2033, 18] });
  assert.equal(box.l, 20); assert.equal(box.r, 480, 'the right edge is the visible content\'s, not a hidden name\'s'); assert.equal(box.b, 300);
  assert.deepEqual(frameSize(box, 700), { heightPx: 304, widthPx: 484 }, 'so in a 700 px column the frame is the content\'s width, centred (1132), not the column');
});

test('1143 A: a hidden name BELOW the content does not make the frame taller either', async () => {
  const box = await measure('<div id="a">content</div><div id="sr" class="sr"><span id="s">a long hidden name</span></div>',
    { a: [20, 10, 480, 300], sr: [0, 0, 1, 1], s: [0, 900, 300, 918] });
  assert.equal(box.b, 300); assert.equal(box.r, 480);
});

test('1143 A, control: a 1 px box that does NOT clip its children (overflow visible) still lets them count: what overflows it is drawn', async () => {
  const box = await measure('<div id="a">content</div><div id="tiny" style="width:1px;height:1px"><span id="s">drawn outside</span></div>',
    { a: [20, 10, 480, 300], tiny: [0, 0, 1, 1], s: [10, 20, 600, 40] });
  assert.equal(box.r, 600, 'a visible overflow is content');
});

test('1143 A, control: ordinary content narrower than the column is measured as before (no clipped box involved)', async () => {
  const box = await measure('<div id="a">content</div><div id="b">more</div>', { a: [20, 10, 300, 100], b: [40, 100, 460, 200] });
  assert.deepEqual([box.l, box.r, box.b], [20, 460, 200]);
});

test('1143 A: a tiny box that hides its children with `clip` alone (no overflow rule) hides them too', async () => {
  const box = await measure('<div id="a">content</div><div id="cl" style="position:absolute;width:1px;height:1px"><span id="s">a long hidden name</span></div>',
    { a: [20, 10, 480, 300], cl: [0, 0, 1, 1], s: [1919, 0, 2033, 18] }, { cl: { clip: 'rect(0px, 0px, 0px, 0px)', overflow: 'visible', overflowX: 'visible', overflowY: 'visible' } });
  assert.equal(box.r, 480, 'clip: rect(0 0 0 0) draws nothing of what the box holds');
});

test('1143 A: a tiny box that hides its children with clip-path alone hides them too', async () => {
  const box = await measure('<div id="a">content</div><div id="cp" style="position:absolute;width:1px;height:1px;clip-path:inset(50%)"><span id="s">a long hidden name</span></div>',
    { a: [20, 10, 480, 300], cp: [0, 0, 1, 1], s: [1919, 0, 2033, 18] });
  assert.equal(box.r, 480);
});
