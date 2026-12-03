// 2026-12-03-1090: the circle explorer (circle_of_fifths.html, `fun with the fifths` and `triads/names and numbers`) shows the chosen key's scale on the piano, the guitar, the mandolin or the lute: four buttons, one pressed. The necks are the plugin's
// (1089): the gadget is a sandboxed page and cannot import the plugin, so the generator copies the block `circle neck core` (scripts/dev/templates/circle/circle-neck-core.js) into the page, and this test pins that its positions ARE the plugin's
// positionsOf (src/guitar-core.ts) for every instrument and every key. The page runs in happy-dom from what the generator writes into a scratch vault; its height in real Chrome: scripts/dev/measure-circle-explorer-1090.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { INSTRUMENT_TUNINGS, positionsOf } from './guitar-core.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
let dir: string | null = null;
function generated(): string {
  if (dir) return dir;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1090-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans its temp dir */ } });
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true });
  fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
  fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  dir = path.join(tmp, 'circle_of_fifths/resources/html'); return dir;
}
const read = (f: string): string => fs.readFileSync(path.join(generated(), f), 'utf8');
const EXPLORER = 'circle_of_fifths.html';
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const plain = (x: unknown): unknown => JSON.parse(JSON.stringify(x));

test('the neck core in the page IS the plugin\'s: the same tunings, and for every instrument and every major key the same positions (course, fret, pitch, root) as positionsOf with 12 frets', () => {
  const g = pureOf(scriptOf(read(EXPLORER)));
  assert.deepEqual(plain(g.NK_TUNINGS), { guitar: [...INSTRUMENT_TUNINGS.guitar], mandolin: [...INSTRUMENT_TUNINGS.mandolin], lute: [...INSTRUMENT_TUNINGS.lute] });
  assert.deepEqual(plain(g.NK_INSTRUMENTS), ['piano', 'guitar', 'mandolin', 'lute']);
  assert.equal(g.NK_FRETS, 12);
  let compared = 0;
  for (const inst of ['guitar', 'mandolin', 'lute'] as const) for (let root = 0; root < 12; root++) {
    const pcs = [0, 2, 4, 5, 7, 9, 11].map((s) => (root + s) % 12);
    const ours = plain(g.nkPositions(inst, pcs, root)) as { course: number; fret: number; midi: number; root: boolean }[];
    const theirs = positionsOf(pcs, 12, { root, tuning: INSTRUMENT_TUNINGS[inst] }).map((p) => ({ course: p.string, fret: p.fret, midi: p.midi, root: p.isRoot }));
    assert.deepEqual(ours.map((p) => ({ course: p.course, fret: p.fret, midi: p.midi, root: p.root })), theirs, `${inst} ${root}`);
    compared += theirs.length;
  }
  assert.ok(compared > 1000, `non-vacuous: ${compared} positions compared`);
  assert.deepEqual(plain(g.nkOpenNames('mandolin')), ['G', 'D', 'A', 'E']); assert.deepEqual(plain(g.nkOpenNames('lute')), ['G', 'C', 'F', 'A', 'D', 'G']);
});

function open() {
  const h = read(EXPLORER); const stub = audioStub(); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  const queue: Array<() => void> = [];
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  win.__schedule = (fn: () => void) => { queue.push(fn); return queue.length; }; win.__unschedule = () => {};
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const btn = (i: string) => doc.querySelector(`#inst button[data-inst="${i}"]`);
  const pressed = () => [...doc.querySelectorAll('#inst button')].filter((b: any) => b.getAttribute('aria-pressed') === 'true').map((b: any) => b.textContent);
  const dots = () => [...doc.querySelectorAll('#neck circle.ndot')] as any[];
  const pcs = (sel = '#neck circle.ndot') => [...new Set([...doc.querySelectorAll(sel)].map((d: any) => Number(d.getAttribute('data-midi')) % 12))].sort((a: number, b: number) => a - b);
  return { win, doc, errors, queue, click, btn, pressed, dots, pcs, seg: (k: number) => doc.querySelector(`.seg.major[data-sector="${k}"]`), off: (id: string) => doc.getElementById(id).getAttribute('class') === 'off' };
}

test('four instrument buttons, the piano pressed at first; the strip shows and the neck is off; no hover text, no quiz word', () => {
  const p = open();
  assert.deepEqual([...p.doc.querySelectorAll('#inst button')].map((b: any) => b.textContent), ['Piano', 'Guitar', 'Mandolin', 'Lute']);
  assert.deepEqual(p.pressed(), ['Piano']);
  assert.equal(p.off('strip'), false); assert.equal(p.off('neck'), true);
  const h = read(EXPLORER); assert.doesNotMatch(h, /\stitle="/); assert.doesNotMatch(h, /quiz/i);
  assert.deepEqual(p.errors, []);
});

test('a key, then Guitar: the neck replaces the strip in the same box and shows every position of the key\'s scale, the tonic ringed; Mandolin and Lute redraw it in their tunings; Piano brings the strip back', () => {
  const p = open();
  p.click(p.btn('guitar'));
  assert.deepEqual(p.pressed(), ['Guitar']); assert.equal(p.off('neck'), false); assert.equal(p.off('strip'), true);
  assert.equal(p.dots().length, 0, 'no key chosen yet: an empty neck');
  assert.equal(p.doc.querySelectorAll('#neck line.nstring').length, 6);
  p.click(p.seg(3));                                                                  // A major
  assert.deepEqual(p.pcs(), [1, 2, 4, 6, 8, 9, 11]);
  assert.deepEqual(p.pcs('#neck circle.ndot.tonic'), [9]);
  assert.equal(p.dots().length, positionsOf([9, 11, 1, 2, 4, 6, 8], 12, { tuning: INSTRUMENT_TUNINGS.guitar }).length);
  p.click(p.btn('mandolin'));
  assert.equal(p.doc.querySelectorAll('#neck line.nstring').length, 4);
  assert.deepEqual([...p.doc.querySelectorAll('#neck text.nopen')].map((t: any) => t.textContent), ['E', 'A', 'D', 'G'], 'the highest course on top');
  assert.deepEqual(p.pcs(), [1, 2, 4, 6, 8, 9, 11]);
  p.click(p.btn('lute'));
  assert.deepEqual([...p.doc.querySelectorAll('#neck text.nopen')].map((t: any) => t.textContent), ['G', 'D', 'A', 'F', 'C', 'G']);
  assert.match(p.doc.getElementById('neck').getAttribute('aria-label'), /^Lute neck/);
  p.click(p.seg(11));                                                                 // F major follows on the neck
  assert.deepEqual(p.pcs(), [0, 2, 4, 5, 7, 9, 10]);
  p.click(p.btn('piano'));
  assert.equal(p.off('strip'), false); assert.equal(p.off('neck'), true); assert.equal(p.doc.querySelectorAll('.key.lit').length, 8);
  assert.deepEqual(p.errors, []);
});

test('Play on a neck: each sounding note lights its dots green, one note at a time, and the last step clears them', () => {
  const p = open();
  p.click(p.btn('guitar')); p.click(p.seg(0));
  p.click(p.doc.getElementById('play'));
  assert.ok(p.queue.length >= 8);
  p.queue.shift()!();                                                                  // the first note, C
  assert.deepEqual(p.pcs('#neck circle.ndot.sounding'), [0]);
  p.queue.shift()!();                                                                  // D
  assert.deepEqual(p.pcs('#neck circle.ndot.sounding'), [2]);
  while (p.queue.length) p.queue.shift()!();
  assert.equal(p.doc.querySelectorAll('#neck circle.ndot.sounding').length, 0);
  assert.deepEqual(p.errors, []);
});
