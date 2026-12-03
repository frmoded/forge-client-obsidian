// 2026-12-02-1084 - the history timeline opens ONE section of its note: the widget posts `{ openSection: i }` from its sandboxed frame; the renderer accepts only that exact shape from that frame (`event.source`), finds the note the frame sits in, and folds every `##` but the
// i-th through Obsidian's `applyFoldInfo` (private: feature-tested; without it nothing folds and the strip still works). Pure core: section-fold-core.ts. What only the real app shows (CCQA): that the call folds a `##` in Reading view and Live Preview, survives a re-render, a phone, PDF export.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSectionFolder, foldInfoFor, sectionStarts, sectionsRequest, startSectionFolder } from './section-fold-core.ts';
import { iterateAllLeavesLikeObsidian } from './test-support/host-workspace.ts';

test('sectionsRequest: exactly { openSection: i } with i a whole number 0 to 99; anything else is not a request', () => {
  for (const i of [0, 1, 9, 99]) assert.equal(sectionsRequest({ openSection: i }), i);
  for (const bad of [null, undefined, 'sections', 3, [], {}, { open: 1 }, { opensection: 1 }, { openSection: -1 }, { openSection: 100 }, { openSection: 1.5 }, { openSection: '1' }, { openSection: NaN }, { openSection: 1, extra: true }, { openSection: true }, { forge: 'sections', open: 1 }])
    assert.equal(sectionsRequest(bad), null, JSON.stringify(bad));
});

const H = (level: number, line: number) => ({ level, position: { start: { line } } });
test('sectionStarts: the lines of the level-2 headings, in order; other levels and a missing list give none', () => {
  assert.deepEqual(sectionStarts([H(2, 10), H(3, 12), H(2, 14), H(1, 0), H(2, 20)]), [10, 14, 20]);
  assert.deepEqual(sectionStarts(undefined), []); assert.deepEqual(sectionStarts([]), []);
  assert.deepEqual(sectionStarts([H(2, 20), H(2, 10)]), [10, 20], 'sorted by line');
});

test('foldInfoFor: every section but the open one is folded from its heading to the line before the next level-2 heading (the last one to the end); `lines` is the note\'s line count; an index past the sections folds nothing', () => {
  assert.deepEqual(foldInfoFor([10, 14, 20], 1, 30), { folds: [{ from: 10, to: 13 }, { from: 20, to: 29 }], lines: 30 });
  assert.deepEqual(foldInfoFor([10, 14, 20], 0, 30), { folds: [{ from: 14, to: 19 }, { from: 20, to: 29 }], lines: 30 });
  assert.deepEqual(foldInfoFor([10, 14, 20], 2, 30), { folds: [{ from: 10, to: 13 }, { from: 14, to: 19 }], lines: 30 });
  assert.equal(foldInfoFor([10, 14, 20], 3, 30), null); assert.equal(foldInfoFor([], 0, 30), null);
  assert.deepEqual(foldInfoFor([5], 0, 9), { folds: [], lines: 9 }, 'one section, open: nothing to fold');
});

function world(o: { applyFoldInfo?: boolean; text?: string } = {}) {
  const frameWin = { name: 'the frame' }, other = { name: 'another frame' };
  const frame = { contentWindow: frameWin }; const applied: unknown[] = []; const lines: string[] = [];
  const text = o.text ?? Array.from({ length: 30 }, (_, i) => (i === 10 ? '## A' : i === 14 ? '## B' : i === 20 ? '## C' : `line ${i}`)).join('\n');
  const target = { text, headings: [H(2, 10), H(2, 14), H(2, 20)], mode: o.applyFoldInfo === false ? {} : { applyFoldInfo: (info: unknown) => { applied.push(info); } } };
  const folder = createSectionFolder({ frames: () => [frame, { contentWindow: other }], targetOf: (f) => (f === frame ? target : null), trace: (l) => lines.push(l) });
  return { frameWin, other, folder, applied, lines };
}

test('the folder: a request from a known frame folds every section but the chosen one, through applyFoldInfo, and says so in one line', () => {
  const w = world(); assert.equal(w.folder.onMessage({ data: { openSection: 1 }, source: w.frameWin }), 'folded');
  assert.deepEqual(w.applied, [{ folds: [{ from: 10, to: 13 }, { from: 20, to: 29 }], lines: 30 }]); assert.deepEqual(w.lines, ['[forge-sections] open 1 of 3: 2 section(s) folded']);
});

test('the folder ignores: another shape, an unknown source, a frame in no note; with no applyFoldInfo it folds nothing (the strip still works); past the last section nothing', () => {
  const w = world();
  assert.equal(w.folder.onMessage({ data: { openSection: '1' }, source: w.frameWin }), 'ignored');
  assert.equal(w.folder.onMessage({ data: { openSection: 1 }, source: { name: 'a stranger' } }), 'ignored');
  assert.equal(w.folder.onMessage({ data: { openSection: 1 }, source: w.other }), 'no-target');
  assert.equal(w.folder.onMessage({ data: { openSection: 7 }, source: w.frameWin }), 'no-section');
  assert.deepEqual(w.applied, []);
  const n = world({ applyFoldInfo: false }); assert.equal(n.folder.onMessage({ data: { openSection: 0 }, source: n.frameWin }), 'no-api'); assert.match(n.lines.join(), /no fold API/);
});

test('startSectionFolder: the window\'s message listener reaches the note a frame sits in through the workspace\'s leaves (host-faithful walk); removed on unload', () => {
  const frameWin = {}; const frame: any = { contentWindow: frameWin, className: 'forge-html-embed-iframe' };
  const applied: unknown[] = []; const text = ['intro', '## A', 'a', '## B', 'b'].join('\n');
  const view = { getViewType: () => 'markdown', containerEl: { contains: (el: unknown) => el === frame }, data: text, file: { path: 'n.md' }, currentMode: { applyFoldInfo: (i: unknown) => applied.push(i) } };
  const other = { getViewType: () => 'markdown', containerEl: { contains: () => false }, data: '', file: { path: 'x.md' }, currentMode: {} };
  const listeners: Array<(e: any) => void> = []; const unload: Array<() => void> = [];
  const win = { addEventListener: (t: string, f: any) => { assert.equal(t, 'message'); listeners.push(f); }, removeEventListener: (t: string, f: any) => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); } };
  const doc = { querySelectorAll: (sel: string) => { assert.equal(sel, 'iframe.forge-html-embed-iframe'); return [frame]; } };
  const plugin = { register: (cb: () => void) => unload.push(cb), app: { workspace: { iterateAllLeaves: iterateAllLeavesLikeObsidian(() => ({ root: [{ view: other }, { view }] })) }, metadataCache: { getFileCache: (f: { path: string }) => (f.path === 'n.md' ? { headings: [H(2, 1), H(2, 3)] } : null) } } };
  startSectionFolder(plugin, { win, doc, trace: () => {} }); assert.equal(listeners.length, 1);
  listeners[0]({ data: { openSection: 1 }, source: frameWin }); assert.deepEqual(applied, [{ folds: [{ from: 1, to: 2 }], lines: 5 }]);
  for (const cb of unload) cb(); assert.equal(listeners.length, 0);
});
