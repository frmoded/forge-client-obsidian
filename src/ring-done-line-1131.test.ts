// 2026-12-09-1131 PART 1 - the "Exercise done" line of the three circle exercises (circle_exercise_outer_ring.html, _inner_ring.html, _signature_counts.html) is ONE short line (at most about 60 characters, one line at 328 px): "Exercise done." plus at most one short fact that belongs to the exercise.
// The whole answer stays for a screen reader: the visually hidden #prompt (1129) and the spoken announcement keep it. A wrong tap's words, a looked-at key's words, the start and a right tap are unchanged (1129). The three pages run in happy-dom from what scripts/dev/make-circle-gadgets.mjs writes into a scratch vault;
// the heights in real Chrome are measured by scripts/dev/measure-ring-captions-1129.mjs (reused: the done state and the worst wrong-tap message at 328 to 800 px).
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

const SHORT = { outer: 'Exercise done. F\u266F and G\u266D are one key.', inner: 'Exercise done. D\u266Fm and E\u266Dm are one key.', counts: 'Exercise done. From C the counts step by one.' };
const signed = (c: number): number => (c <= 6 ? c : c - 12);
function done(file: string): { x: any; s: any } {
  const x = pureOf(scriptOf(read(file)));
  if (file === OUTER) { let s = x.o1Start(seeded(3)); for (let k = 1; k < 12; k++) s = x.o1Tap(s, k).state; return { x, s }; }
  if (file === INNER) { let s = x.i2Start(seeded(3)); for (let g = 0; g < 14 && s.phase !== 'done'; g++) s = x.i2Tap(s, x.i2Next(s)).state; return { x, s }; }
  let s = x.c3Start(); for (let g = 0; g < 14 && s.phase !== 'done'; g++) s = x.c3Tap(s, signed(x.c3Next(s))).state; return { x, s };
}
const fb = (file: string, x: any, s: any): string => (file === OUTER ? x.o1Feedback(s) : file === INNER ? x.i2Feedback(s) : x.c3Feedback(s));
const spoken = (file: string, x: any, s: any): string => (file === OUTER ? x.o1Prompt(s) : file === INNER ? x.i2Prompt(s) : x.c3Prompt(s));
const answer = (file: string, x: any): string => (file === OUTER ? x.o1Answer() : file === INNER ? x.i2Answer() : x.c3Answer());

test('each ring page, finished: what is SEEN is one short line (at most 60 characters: "Exercise done." and one fact of the exercise), and it is not the whole answer', () => {
  for (const [file, key] of [[OUTER, 'outer'], [INNER, 'inner'], [COUNTS, 'counts']] as const) {
    const { x, s } = done(file); assert.equal(s.phase, 'done', file); const seen = fb(file, x, s);
    assert.equal(seen, SHORT[key], file); assert.ok(seen.length <= 60, `${file}: ${seen.length} characters`); assert.ok(seen.startsWith('Exercise done.')); assert.ok(!seen.includes('\n'));
    assert.ok(seen.length < answer(file, x).length / 3, `${file}: far shorter than the answer`);
  }
});

test('each ring page, finished: a screen reader still has the whole answer: the hidden standing line (#prompt) and the spoken "Done." announcement carry it unchanged', () => {
  for (const file of RINGS) { const { x, s } = done(file); assert.equal(spoken(file, x, s), 'Exercise done. ' + answer(file, x), file); }
  const o = done(OUTER); assert.equal(o.x.o1Announce(o.s, 'built', 11), 'Done. ' + o.x.o1Answer()); const i = done(INNER); assert.equal(i.x.i2Announce(i.s, 'built', 11), 'Done. ' + i.x.i2Answer());
  for (const file of RINGS) {   // in the page itself, after the real clicks to the end
    const p = open(file); assert.equal(p.doc.getElementById('prompt').classList.contains('sr'), true); assert.equal(p.doc.getElementById('feedback').getAttribute('aria-hidden'), 'true');
  }
});

test('the page itself (outer ring): the last tap writes the short line into #feedback and the whole answer into the hidden #prompt', () => {
  const p = open(OUTER); for (let k = 1; k < 12; k++) p.click(p.doc.getElementById(`tile-${k}`));
  assert.equal(p.text('feedback'), SHORT.outer); assert.ok(p.text('prompt').startsWith('Exercise done. The middle ring, clockwise from C:'), p.text('prompt')); assert.equal(p.errors.length, 0);
});

test('what the finished line replaces and what it does not: the counts page still shows the words of a key looked at after the end (a designed feature of 1065), a wrong tap and the start show what they showed', () => {
  const { x, s } = done(COUNTS); const looked = x.c3Pick(s, 3).state; assert.equal(looked.look, 3); assert.ok(x.c3Feedback(looked).startsWith('Exercise done. '));
  assert.equal(x.c3Feedback(looked), 'Exercise done. ' + x.c3Prompt(looked).replace('Exercise done. ', ''));
  const o = pureOf(scriptOf(read(OUTER))); let t = o.o1Start(seeded(3)); assert.equal(o.o1Feedback(t), ''); const w = o.o1Tap(t, 4); assert.equal(o.o1Feedback(w.state), 'E is four half steps above C, not seven.');
});

test('the shared block stays identical in the three exercises: the #feedback rules of ring.css are the same text in all three pages, and the standing instruction is still hidden', () => {
  const rule = (h: string): string => /#feedback \{[^}]*\}\s*\n\s*#feedback:empty \{ display: none; \}/.exec(h)![0];
  assert.equal(rule(read(OUTER)), rule(read(INNER))); assert.equal(rule(read(OUTER)), rule(read(COUNTS)));
});
