// 2026-12-05-1113 item 5 (CCQA): the timeline strip starts with nothing chosen, and after the note is redrawn (or reopened with a section folded) it said "first date" while the note showed another section. The strip now ASKS its note
// which section is open (`{ sectionAsk: true }`, a neutral key); the host answers from the note's fold state with `{ sectionOpen: i }` to that frame only; the strip chooses that date WITHOUT posting `openSection` back (no loop).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSectionFolder, foldInfoFor, openSectionOf, sectionAsk } from './section-fold-core.ts';

test('sectionAsk: exactly { sectionAsk: true }; anything else is not an ask', () => {
  assert.equal(sectionAsk({ sectionAsk: true }), true);
  for (const bad of [null, undefined, 'x', 1, [], {}, { sectionAsk: false }, { sectionAsk: 1 }, { sectionAsk: true, openSection: 1 }, { openSection: 1 }]) assert.equal(sectionAsk(bad), false, JSON.stringify(bad));
});

test('openSectionOf: the one section not folded; nothing folded, everything folded, or a fold info of another shape say null', () => {
  const starts = [10, 14, 20];
  for (const open of [0, 1, 2]) assert.equal(openSectionOf(starts, foldInfoFor(starts, open, 30)), open);
  assert.equal(openSectionOf(starts, { folds: [], lines: 30 }), null, 'nothing folded: the note shows every section');
  assert.equal(openSectionOf(starts, { folds: [{ from: 10, to: 13 }, { from: 14, to: 19 }, { from: 20, to: 29 }], lines: 30 }), null);
  assert.equal(openSectionOf(starts, { folds: [{ from: 10, to: 13 }], lines: 30 }), null, 'two sections open: no single answer');
  for (const bad of [null, undefined, {}, { folds: 'x' }, 7]) assert.equal(openSectionOf(starts, bad as never), null);
  assert.equal(openSectionOf([], { folds: [], lines: 3 }), null);
});

function world(o: { getFoldInfo?: unknown } = {}) {
  const frameWin = { name: 'the frame', sent: [] as unknown[], postMessage(m: unknown, to: string) { assert.equal(to, '*'); this.sent.push(m); } };
  const other = { name: 'another frame', sent: [] as unknown[], postMessage(m: unknown) { this.sent.push(m); } };
  const frame = { contentWindow: frameWin }; const lines: string[] = []; const timers: Array<{ fn: () => void; ms: number }> = [];
  let fold: unknown = foldInfoFor([10, 14, 20], 1, 30);
  const text = Array.from({ length: 30 }, (_, i) => (i === 10 ? '## A' : i === 14 ? '## B' : i === 20 ? '## C' : `line ${i}`)).join('\n');
  const H = (line: number) => ({ level: 2, position: { start: { line } } });
  const mode = o.getFoldInfo === undefined ? { applyFoldInfo: () => {}, getFoldInfo: () => fold } : { applyFoldInfo: () => {}, getFoldInfo: o.getFoldInfo };
  const target = { text, headings: [H(10), H(14), H(20)], mode };
  const folder = createSectionFolder({ frames: () => [frame, { contentWindow: other }], targetOf: (f) => (f === frame ? target : null), trace: (l) => lines.push(l), later: (fn, ms) => { timers.push({ fn, ms }); } });
  return { frameWin, other, folder, lines, timers, setFold: (f: unknown) => { fold = f; } };
}

test('the host answers an ask from the note\'s fold state, to that frame only, and again after 400 and 1200 ms (the fold is restored a moment after the note draws)', () => {
  const w = world();
  assert.equal(w.folder.onMessage({ data: { sectionAsk: true }, source: w.frameWin }), 'answered');
  assert.deepEqual(w.frameWin.sent, [{ sectionOpen: 1 }]); assert.deepEqual(w.timers.map((t) => t.ms), [400, 1200]);
  w.setFold(foldInfoFor([10, 14, 20], 2, 30)); w.timers[0].fn(); w.timers[1].fn();
  assert.deepEqual(w.frameWin.sent, [{ sectionOpen: 1 }, { sectionOpen: 2 }, { sectionOpen: 2 }], 'each send reads the state again');
  assert.deepEqual(w.other.sent, []);
});

test('the host says nothing when nothing is open or known: no fold API, no single open section, an unknown frame, a frame in no note, another shape', () => {
  const none = world({ getFoldInfo: () => ({ folds: [], lines: 30 }) }); assert.equal(none.folder.onMessage({ data: { sectionAsk: true }, source: none.frameWin }), 'nothing-open'); assert.deepEqual(none.frameWin.sent, []);
  const noApi = world({ getFoldInfo: 5 }); assert.equal(noApi.folder.onMessage({ data: { sectionAsk: true }, source: noApi.frameWin }), 'no-api');
  const w = world();
  assert.equal(w.folder.onMessage({ data: { sectionAsk: true }, source: { name: 'a stranger' } }), 'ignored');
  assert.equal(w.folder.onMessage({ data: { sectionAsk: true }, source: w.other }), 'no-target');
  assert.equal(w.folder.onMessage({ data: { sectionAsk: 'yes' }, source: w.frameWin }), 'ignored');
  assert.deepEqual(w.frameWin.sent, []);
  const throws = world({ getFoldInfo: () => { throw new Error('private call changed'); } }); assert.equal(throws.folder.onMessage({ data: { sectionAsk: true }, source: throws.frameWin }), 'nothing-open');
});

test('the host reads the fold state without folding anything: an ask never calls applyFoldInfo', () => {
  const w = world(); let applied = 0;
  const f = createSectionFolder({ frames: () => [{ contentWindow: w.frameWin }], targetOf: () => ({ text: 'a', headings: [], mode: { applyFoldInfo: () => { applied += 1; }, getFoldInfo: () => ({ folds: [], lines: 1 }) } }), trace: () => {}, later: () => {} });
  f.onMessage({ data: { sectionAsk: true }, source: w.frameWin }); assert.equal(applied, 0);
});

/** The widget as the generator builds it from the template, in a temp vault (the live vault is never written). */
let generated: string | null = null;
function widget(): string {
  if (generated === null) {
    const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), bundled = path.join(root, 'assets/vaults/music-theory'), live = path.join(os.homedir(), 'projects/music-theory');
    const source = fs.existsSync(path.join(live, 'captions.json')) ? live : bundled;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'timeline-1113-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp directory */ } });
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(bundled, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(path.join(source, 'captions.json'), path.join(tmp, 'captions.json'));
    const r = spawnSync(process.execPath, [path.join(root, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    generated = path.join(tmp, 'circle_of_fifths/resources/html/circle_history_timeline.html');
  }
  return fs.readFileSync(generated, 'utf8');
}

function strip() {
  const h = widget();
  const posted: unknown[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.postMessage = (d: unknown) => { posted.push(JSON.parse(JSON.stringify(d))); };
  const centred: string[] = []; win.HTMLElement.prototype.scrollIntoView = function (o: any) { centred.push(`${this.id}:${o?.inline}`); };
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const nodes = (): any[] => [...win.document.querySelectorAll('#strip .node')];
  const pressed = (): number[] => nodes().flatMap((n, i) => (n.getAttribute('aria-pressed') === 'true' ? [i] : []));
  const tab = (): number[] => nodes().flatMap((n, i) => (n.getAttribute('tabindex') === '0' ? [i] : []));
  const parentOfPage = win.eval('parent');          // the page's own realm: an event's source is compared with it there
  const tell = (data: unknown, source: unknown = parentOfPage) => win.dispatchEvent(new win.MessageEvent('message', { data, source }));
  return { win, posted, centred, pressed, tab, tell };
}

test('the strip asks once at the start (and posts no openSection); an answer chooses that date, centres it, and posts nothing back', () => {
  const s = strip(); assert.deepEqual(s.posted, [{ sectionAsk: true }]); assert.deepEqual([s.pressed(), s.tab()], [[], [0]]);
  s.tell({ sectionOpen: 4 }); assert.deepEqual([s.pressed(), s.tab(), s.centred], [[4], [4], ['node-4:center']]); assert.deepEqual(s.posted, [{ sectionAsk: true }], 'no loop: nothing posted back');
  s.tell({ sectionOpen: 4 }); assert.deepEqual(s.pressed(), [4]);
});

test('the strip takes only the exact answer from its parent: another shape, an out-of-range date, or another source is left alone', () => {
  const s = strip();
  for (const bad of [{ sectionOpen: 99 }, { sectionOpen: -1 }, { sectionOpen: 1.5 }, { sectionOpen: '2' }, { sectionOpen: 2, x: 1 }, { openSection: 2 }, null, 'sectionOpen']) s.tell(bad);
  s.tell({ sectionOpen: 3 }, { name: 'someone else' }); assert.deepEqual(s.pressed(), [], 'the answer comes from the strip\'s parent only');
  s.tell({ sectionOpen: 3 }); assert.deepEqual(s.pressed(), [3], 'and the exact answer from the parent is taken (the checks above are not vacuous)');
});
