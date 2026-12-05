// 2026-11-12-1203 - the prompt box and the controls on the REAL phrase tab (mountPhrase, plain DOM) with the description controller beside it, the way the plugin wires them: a control write reaches the box through the vault's `modify`,
// and an apply from the box makes the controls show the new values (the tab re-reads the parsed note on the same `modify`). The note on disk is the only source of truth in both directions.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { mountPhrase, type PhraseMountPorts } from './phrase-dom.ts';
import { createDescriptionController } from './description-apply.ts';
import { noteContentFor, type PhraseParams } from './phrase-core.ts';
import { writePhraseStrip } from './sentence-list-note-core.ts';
import { extractDescription } from './v2-note-core.ts';

const PATH = 'phrases/phrase_002.md';
const MIX: PhraseParams = { kind: 'mix', a: 'bar_005', b: 'bar_006', weight: 0.5, threshold: 0.5, ghost: false };
const bar = (tempo: number) => `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${JSON.stringify({ time_signature: '4/4', steps: 16, group_size: 4, swing_pct: 0, tempo_bpm: tempo, channels: { kick: Array(16).fill(false) } })}\n\`\`\`\n`;
const flush = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };

function rig() {
  const win: any = new Window({ url: 'http://localhost/' });
  const parent = win.document.createElement('div'); win.document.body.appendChild(parent);
  const files = new Map<string, string>([[PATH, noteContentFor('phrase_002', MIX)], ['bars/bar_005.md', bar(100)], ['bars/bar_006.md', bar(120)]]);
  const timers: Array<() => void> = [];
  let handle: ReturnType<typeof mountPhrase>;
  const modified = (p: string) => { queueMicrotask(() => { handle.noteModified(p); ctl.modified(p); }); };   // Obsidian's vault `modify`, heard by the tab and by the controller
  const ctl = createDescriptionController({
    read: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('gone'); return t; },
    process: async (p, fn) => { await Promise.resolve(); const cur = files.get(p)!; const next = fn(cur); if (next !== cur) { files.set(p, next); modified(p); } },
    vault: () => ({ bars: ['bar_005', 'bar_006'], phrases: ['phrase_002'], arrangements: [], compositions: [], kits: [] }),
    barNames: () => ['bar_005', 'bar_006'], phraseNames: () => ['phrase_002'],
    setTimer: (fn) => { timers.push(fn); return timers.length; }, clearTimer: () => {},
    trace: () => {}, panes: () => [{ path: PATH, contentEl: parent, tab: true }],
  });
  const ports: PhraseMountPorts = {
    path: PATH, title: 'phrase_002', plan: 'score', initial: files.get(PATH)!,
    listBars: () => ['bar_005', 'bar_006'],
    readNote: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('File not found'); return t; },
    writePhrase: async (params) => { const w = writePhraseStrip(files.get(PATH)!, 'phrase_002', params, { bars: ['bar_005', 'bar_006'], phrases: ['phrase_002'] }); if (w.ok === false) return w;       // 2026-11-19-0980: the plugin's strip write: the Description is the LIST, edited in the smallest way
    files.set(PATH, w.text); modified(PATH); return { ok: true }; },
    compute: async (_d, params) => ({ type: 'musicxml', content: `<score-partwise>${params.kind === 'mix' ? params.weight : '?'}</score-partwise>` }),
    renderInto: (host) => { host.textContent = 'engraved'; return true; },
    stopPlayers: () => {},
    setTimer: (fn) => { fn(); return 0; }, clearTimer: () => {},
  };
  handle = mountPhrase(parent, ports);
  const q = (sel: string) => parent.querySelector(sel) as any;
  return { win, parent, files, ctl, handle, q, timers };
}

test('on the real phrase tab: the box is at the bottom; applying a sentence typed in the box writes the list (2026-12-04-1099: the slider half went with the strip)', async () => {
  const r = rig();
  await r.handle.load(); await flush();
  await r.ctl.inspect(PATH); await flush();
  assert.ok(r.q('.forge-prompt-box'), 'the box is on the tab');
  assert.equal(r.parent.lastElementChild.className, 'forge-chat-panel', '2026-11-13-1214 (it said "the box is the last child of the tab"): the panel is the last thing in the tab, below the body that holds the strip and the Score');
  assert.equal(r.parent.lastElementChild.lastElementChild, r.q('.forge-composer-error'), 'and the card is the LAST thing in it but the one muted line under it: at the bottom');
  assert.equal(r.q('.forge-prompt-box').nextElementSibling, r.q('.forge-composer-error'));
  assert.equal(r.q('.forge-prompt-box-text').value, '', '2026-11-19-0980 (deliberate): the phrase composer does not show the Description (a list: it is in the note and the dialog; the prompt line is for the next sentence)');
  assert.equal(r.q('.forge-mix-weight'), null, 'no strip');
  // the box -> the note
  const f = r.q('.forge-prompt-box-text');
  f.value = 'Mix [[bar_005]] and [[bar_006]], 80 percent [[bar_005]], as a vote. Threshold 65 percent.'; f.dispatchEvent(new r.win.Event('input', { bubbles: true }));
  for (let n = 0; n < 2; n++) { f.dispatchEvent(new r.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await flush(); }                  // 2026-11-17-2001: the first Enter previews, the second applies
  assert.equal(extractDescription(r.files.get(PATH)!), '1. Mix [[bar_005]] and [[bar_006]], 80 percent [[bar_005]], as a vote.\n2. Threshold 65 percent.');       // 2026-11-19-0980 (deliberate): the head replaced line 1, the threshold is a line of its own
  assert.equal(r.q('.forge-prompt-box-text').value, '', 'the composer is empty after an apply');
});

// 2026-12-04-1099: the test of the mix strip's Path switch went with the strip (a code-only switch put it on the page); a sentence typed in the box is applied in the test above.

test('a tab that rebuilds itself for a new kind of note (a mix hand-edited into a morph) keeps ONE box, and the box is still last (2026-12-04-1099: no strip is built any more)', async () => {
  const r = rig();
  await r.handle.load(); await flush(); await r.ctl.inspect(PATH); await flush();
  r.files.set(PATH, noteContentFor('phrase_002', { kind: 'morph', a: 'bar_005', b: 'bar_006', bars: 5, order: 'musical', seed: 0 }));
  r.handle.noteModified(PATH); r.ctl.modified(PATH); await flush(); await flush();
  assert.equal(r.handle.kind(), 'morph', 'the premise: the tab now shows a morph');
  assert.equal(r.parent.querySelectorAll('.forge-prompt-box').length, 1, 'one box');
  assert.equal(r.q('.forge-prompt-box').nextElementSibling, r.q('.forge-composer-error'), 'and it is still the last thing in the panel (2026-11-13-1214)');
  assert.equal(r.parent.lastElementChild.lastElementChild, r.q('.forge-composer-error'));
  assert.equal(r.q('.forge-prompt-box-text').value, '', '2026-11-19-0980 (deliberate): the composer shows nothing of the Description, whatever the kind');
});
