// 2026-12-09-1129 - the three ring exercises of `building the circle of fifths (7 half steps)` (circle_exercise_outer_ring.html, _inner_ring.html, _signature_counts.html), polished on the driver's word (2026-12-08, R1: "to gain vertical space, please remove both
// captions from first widget ... move the row of notes to top of widget ... add styleguide captions below first widget ... This should NOT be inside the grayed area. Same for other 3 widgets"):
//  1. the STANDING INSTRUCTION ("Exercise: build the middle ring. C is given at the top. Count seven half steps ...") is no longer on the page: it stays in the document as visually hidden text (the screen reader still reads it, the old tests still read #prompt),
//     and what is SEEN is only the feedback (a wrong tap's words, the sentence after a right count, the done text) in #feedback, which takes NO height when there is nothing to say;
//  2. the row of twelve note names (#notestrip) is the first thing on the page of the outer ring and of the inner ring (the counts page has none);
//  3. the caption block stays the one block the other captioned gadgets carry (byte for byte: src/captions-inside-figure.test.ts), but the page is TRANSPARENT and only .wrap (the exercise) is the panel (--paper): the caption sits below it on whatever is
//     behind the frame, not inside the panel. The outer ring's caption line is "Tap any empty slot, then the key" (the driver's words; the house style drops a caption line's final full stop: src/captions-inside-figure.test.ts)
// The pages run in happy-dom from what scripts/dev/make-circle-gadgets.mjs writes into a scratch vault; heights, the transparent canvas and the strip's place in real Chrome: scripts/dev/measure-ring-captions-1129.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { gadgetCaptionOf } from '../scripts/dev/caption-core.mjs';
import { pureOf, seeded } from './test-support/interval-ear-core-checks.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const OUTER = 'circle_exercise_outer_ring.html', INNER = 'circle_exercise_inner_ring.html', COUNTS = 'circle_exercise_signature_counts.html';
const RINGS = [OUTER, INNER, COUNTS];
const plain = (x: unknown): unknown => JSON.parse(JSON.stringify(x));
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rings-1129-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
const read = (f: string): string => fs.readFileSync(path.join(generatedDir(), f), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
function open(file: string, seed = 7) {
  const h = read(file); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  return { doc, errors, click: (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true })), text: (id: string): string => doc.getElementById(id).textContent.trim() };
}
const STANDING = /Exercise: (build the middle ring|build the inner ring|add the number of sharps or flats)/;

// ---- the feedback each page SHOWS (pure) -----------------------------------------------------------------------------------------------------------------------------
test('outer ring: o1Feedback is empty at the start and after a right tap, a wrong tap\'s words after a wrong one, and "Exercise done." plus the answer when the ring is built; it never carries the standing instruction', () => {
  const x = pureOf(scriptOf(read(OUTER))); assert.equal(typeof x.o1Feedback, 'function');
  let s = x.o1Start(seeded(3)); assert.equal(x.o1Feedback(s), '');
  const w = x.o1Tap(s, 4); assert.equal(w.event, 'wrong'); assert.equal(x.o1Feedback(w.state), 'E is four half steps above C, not seven.'); assert.equal(x.o1Feedback(w.state), w.state.note);
  assert.ok(x.o1Prompt(w.state).startsWith('Exercise: build the middle ring.'), 'the spoken line is unchanged');
  const r = x.o1Tap(s, 1); assert.equal(r.event, 'right'); assert.equal(x.o1Feedback(r.state), '');
  s = r.state; for (let k = 2; k < 12; k++) s = x.o1Tap(s, k).state;
  assert.equal(s.phase, 'done'); assert.equal(x.o1Feedback(s), 'Exercise done. F\u266F and G\u266D are one key.', '2026-12-09-1131 (deliberate): the done line SEEN is one short line; the whole answer is in o1Prompt'); assert.equal(x.o1Prompt(s), 'Exercise done. ' + x.o1Answer()); assert.ok(!STANDING.test(x.o1Feedback(s).replace('Exercise done. ', '')));
});
test('inner ring: i2Feedback is empty at the start, a wrong tap\'s words after a wrong one, empty after a right one, "Exercise done." plus the answer at the end', () => {
  const x = pureOf(scriptOf(read(INNER))); assert.equal(typeof x.i2Feedback, 'function');
  let s = x.i2Start(seeded(3)); assert.equal(x.i2Feedback(s), '');
  const c = x.i2Next(s), wrong = (c + 1) % 12; const w = x.i2Tap(s, wrong); assert.equal(w.event, 'wrong'); assert.ok(w.state.note.length > 0); assert.equal(x.i2Feedback(w.state), w.state.note);
  const r = x.i2Tap(s, c); assert.equal(r.event, 'right'); assert.equal(x.i2Feedback(r.state), '');
  s = r.state; for (let guard = 0; guard < 12 && s.phase !== 'done'; guard++) s = x.i2Tap(s, x.i2Next(s)).state;
  assert.equal(s.phase, 'done'); assert.equal(x.i2Feedback(s), 'Exercise done. D\u266Fm and E\u266Dm are one key.', '2026-12-09-1131 (deliberate): one short line SEEN'); assert.equal(x.i2Prompt(s), 'Exercise done. ' + x.i2Answer());
});
test('counts: c3Feedback is empty at the start, the wrong count\'s words after a wrong one, the sentence about the scale after a right one, the done text at the end; looking at another key shows what is said of it and which key is still lit', () => {
  const x = pureOf(scriptOf(read(COUNTS))); assert.equal(typeof x.c3Feedback, 'function');
  const signed = (c: number): number => (c <= 6 ? c : c - 12);
  let s = x.c3Start(); assert.equal(x.c3Feedback(s), '');
  const c0 = x.c3Next(s), bad = signed(c0) === 1 ? 2 : 1; const w = x.c3Tap(s, bad); assert.equal(w.event, 'wrong'); assert.ok(w.state.note.length > 0); assert.equal(x.c3Feedback(w.state), w.state.note);
  const r = x.c3Tap(s, signed(c0)); assert.equal(r.event, 'right'); assert.ok(r.state.say.length > 0); assert.equal(x.c3Feedback(r.state), r.state.say);
  s = r.state; for (let guard = 0; guard < 14 && s.phase !== 'done'; guard++) s = x.c3Tap(s, signed(x.c3Next(s))).state;
  assert.equal(s.phase, 'done'); assert.ok(x.c3Feedback(s).startsWith('Exercise done. '));
});

// ---- the pages -------------------------------------------------------------------------------------------------------------------------------------------------------------
test('every ring page: the standing instruction is in the document but visually hidden (class sr, which the shared head makes a 1 px clipped box), the visible feedback is #feedback (aria-hidden: #sr announces the same words), empty at the start', () => {
  for (const f of RINGS) {
    const p = open(f); const prompt = p.doc.getElementById('prompt'), fb = p.doc.getElementById('feedback');
    assert.ok(prompt, `${f}: #prompt stays`); assert.ok(prompt.classList.contains('sr'), `${f}: #prompt is visually hidden`); assert.match(prompt.textContent, STANDING, `${f}: the instruction is still there for the screen reader`);
    assert.ok(fb, `${f}: #feedback`); assert.equal(fb.getAttribute('aria-hidden'), 'true', `${f}: the live region (#sr) says it, #feedback is not read twice`); assert.equal(fb.textContent, '', `${f}: nothing to say at the start`);
    assert.equal(p.errors.length, 0, `${f}: ${p.errors}`);
  }
});
test('outer and inner ring: a wrong tile shows its words in #feedback, the next right one clears them; the instruction in #prompt is not what is shown', () => {
  for (const [f, wrongTile, rightTile] of [[OUTER, 4, 1], [INNER, 0, 0]] as const) {
    const p = open(f);
    if (f === OUTER) {
      p.click(p.doc.getElementById(`tile-${wrongTile}`)); assert.equal(p.text('feedback'), 'E is four half steps above C, not seven.'); assert.ok(p.doc.getElementById('tile-4').classList.contains('wrongbtn'));
      p.click(p.doc.getElementById(`tile-${rightTile}`)); assert.equal(p.text('feedback'), '', 'a right tile clears the words');
    } else {
      const tiles = [...p.doc.querySelectorAll('#bank button')] as any[]; assert.equal(tiles.length, 12);
      // the asked slot is the lit one: tap a tile that is not its minor and read the words
      let shown = ''; for (const b of tiles) { p.click(b); shown = p.text('feedback'); if (shown) break; }
      assert.ok(shown.length > 0, 'one of the twelve tiles is wrong, and says so in #feedback');
    }
    assert.equal(p.errors.length, 0, `${f}: ${p.errors}`);
  }
});
test('every ring page: the page is transparent and only .wrap is the panel (--paper), #feedback takes no height when empty, and the caption block is a child of the body AFTER the panel, never inside it', () => {
  for (const f of RINGS) {
    const h = read(f); const css = h.slice(h.indexOf('<style>'), h.indexOf('</head>'));
    const head = css.indexOf('html, body { margin: 0; padding: 0; background: var(--paper); }'), transparent = css.search(/html, body \{ background: transparent; \}/), panel = css.search(/\.wrap \{ background: var\(--paper\); \}/);
    assert.ok(head >= 0, `${f}: the shared head still paints the page (the other captioned gadgets keep it)`); assert.ok(transparent > head, `${f}: the ring pages turn it transparent AFTER the head`); assert.ok(panel > head, `${f}: .wrap is the panel`);
    assert.match(css, /#feedback:empty \{ display: none; \}/, `${f}: no feedback, no height`);
    const p = open(f); assert.equal(p.doc.querySelector('.fig-cap'), null, `${f}: no caption element in the page (2026-12-09-1132 (deliberate, reversing 2026-11-19 and 1129/1131): the page under the frame draws it)`); assert.ok(!h.includes('class="fig-cap"'), `${f}: no caption block in the file`);
    assert.match(h, /@media \(prefers-color-scheme: dark\) \{\n  :root \{ color-scheme: dark;/, `${f}: the dark page declares its colour scheme, so Obsidian's dark theme paints nothing behind the transparent page`);
  }
});
test('the other captioned gadgets keep the page painted (the polish is the ring pages\' own): the explorer, the three older exercises and hear-the-distance have no transparent rule and no #feedback', () => {
  for (const f of ['circle_of_fifths.html', 'circle_exercise_key_to_signature.html', 'circle_exercise_signature_to_key.html', 'circle_exercise_neighbours.html', 'circle_exercise_hear_distance.html', 'circle_history_timeline.html']) {
    const h = read(f); assert.ok(!/html, body \{ background: transparent; \}/.test(h), `${f}: still painted`); assert.ok(!h.includes('id="feedback"'), `${f}: no feedback slot`);
  }
});
test('outer and inner ring: the row of twelve note names comes BEFORE the wheel; the counts page has none; the outer ring\'s strip has no top margin (the first thing on the page: a margin would collapse through the body and add a scroll)', () => {
  for (const f of [OUTER, INNER]) { const h = read(f); assert.ok(h.indexOf('id="notestrip"') > 0 && h.indexOf('id="notestrip"') < h.indexOf('id="wheel"'), `${f}: strip, then wheel`); assert.match(h, /#notestrip \{ margin-top: 0; \}/, `${f}: no margin on the first thing`); }
  assert.ok(!read(COUNTS).includes('id="notestrip"'), 'the counts page has no note row');
  assert.match(read(COUNTS), /#counts \{ margin-top: 0; \}/, 'the counts page: its row is the first thing, no margin');
  for (const f of RINGS) assert.match(read(f), /#prompt\.sr \{ min-height: 0; \}/, `${f}: the hidden instruction is a 1 px box (the head's #prompt rule would make it 36 px)`);
});
test('the captions: the outer ring says "Tap any empty slot, then the key" (the driver\'s words, without the closing full stop the house style drops); the inner ring and the counts keep theirs; every ring page carries NO caption of its own (2026-12-09-1132: the page draws the entry)', () => {
  const captions = JSON.parse(fs.readFileSync(path.join(VAULT, 'captions.json'), 'utf8')); const key = (f: string): string => `circle_of_fifths/resources/html/circle_of_fifths.html#exercise=${f === OUTER ? 'middle_ring' : f === INNER ? 'inner_ring' : 'sharps_flats'}`;          // 1337 (deliberate): they are settings of the wheel's page
  assert.deepEqual(plain(captions[key(OUTER)]), { title: 'Exercise: build the middle ring', line: 'Tap any empty slot, then the key' });
  assert.equal(captions[key(INNER)].title, 'Exercise: build the inner ring'); assert.equal(captions[key(COUNTS)].title, 'Exercise: add the sharps and flats');
  for (const f of RINGS) assert.equal(gadgetCaptionOf(read(f)), null, f);
  for (const f of RINGS) assert.equal(gadgetCaptionOf(fs.readFileSync(path.join(VAULT, key(f).split('#')[0]!), 'utf8')), null, `${f}: the bundle's own file`);
});
