// score_first M7c Phase A (drain 2026-10-24-1200) — the morph phrase surface: a strip of Bar a and Bar b, Bars with an Atomic button, Order, Seed (only for the seeded order), a Position slider (only while Bars is 1)
// and one plain-words sentence over the live Score, in plain DOM (happy-dom) with a fake vault and a fake engine. What it writes, what it shows, what it does NOT have (no bracket, no source link, no Inspector: that is
// the next prompt), and that a mix and an extend phrase still get their own surfaces. The real engine runs the same Score in phrase-morph-engine.test.ts; real Chrome in scripts/dev/measure-morph.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { MIX_SCORE_DEBOUNCE_MS, mountPhrase, type PhraseMountPorts } from './phrase-dom.ts';
import { applyPhraseWrite, readPhraseNote, type MorphPhrase, type PhraseParams } from './phrase-core.ts';
import { accessibleName, visibleText } from './test-support/accessible-name.ts';

const PATH = 'phrases/phrase_004.md';
const noteOf = (json: object) => `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${JSON.stringify(json, null, 2)}\n\`\`\`\n`;
const morphText = (p: Record<string, unknown> = {}) => noteOf({ kind: 'morph', a: 'bar_005', b: 'bar_006', bars: 5, order: 'musical', seed: 0, ...p });
const barText = (kick: number[], snare: number[], tempo = 100) => noteOf({ time_signature: '4/4', steps: 16, group_size: 4, swing_pct: 0, tempo_bpm: tempo, channels: { kick: Array.from({ length: 16 }, (_, i) => kick.includes(i)), snare: Array.from({ length: 16 }, (_, i) => snare.includes(i)) } });
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
// bar_005 -> bar_006 differ in 4 cells; bar_007 -> bar_005 differ in 7
const BARS: Record<string, string> = { bar_005: barText([0, 2, 3, 6, 8], [4, 6, 12]), bar_006: barText([0, 8], [4, 12], 120), bar_007: barText([0], []) };

function rig(opts: { phrase?: string; bars?: Record<string, string>; initial?: boolean; listBars?: string[] } = {}) {
  const gate: { reads: Promise<void> | null; write: Promise<void> | null } = { reads: null, write: null };            // hold every read of a bar note (not the phrase note) until released: a count that comes back late
  const win: any = new Window({ url: 'http://localhost/' });
  const parent = win.document.createElement('div'); win.document.body.appendChild(parent);
  const files = new Map<string, string>([[PATH, opts.phrase ?? morphText()]]);
  for (const [name, text] of Object.entries({ ...BARS, ...(opts.bars ?? {}) })) files.set(`bars/${name}.md`, text);
  const computes: Array<{ data: any; params: PhraseParams }> = [];
  const drawn: string[] = [];
  const writes: PhraseParams[] = [];
  const opened: string[] = [];
  let now = 0;
  const timers: Array<{ id: number; at: number; fn: () => void }> = []; let nextId = 1;
  let handle: ReturnType<typeof mountPhrase>;
  const ports: PhraseMountPorts = {
    path: PATH, title: 'phrase_004', plan: 'score',
    inspector: { openNote: (id) => { opened.push(id); } },
    listBars: () => opts.listBars ?? ['bar_005', 'bar_006', 'bar_007'],
    initial: opts.initial === false ? undefined : files.get(PATH),
    readNote: async (p) => { if (gate.reads && p.startsWith('bars/')) await gate.reads; const t = files.get(p); if (t === undefined) throw new Error('File not found'); return t; },
    writePhrase: async (params) => {
      writes.push(params);
      if (gate.write) await gate.write;                                      // a write that takes a while (a slow vault)
      const w = applyPhraseWrite(files.get(PATH)!, params);
      if (w.ok === false) return w;
      files.set(PATH, w.text);
      queueMicrotask(() => handle.noteModified(PATH));
      return { ok: true };
    },
    compute: async (data, params) => {
      computes.push({ data, params });
      return { type: 'musicxml', content: `<score-partwise>${JSON.stringify(params)}</score-partwise>` };
    },
    renderInto: (host, payload) => { drawn.push(payload.content as string); host.textContent = 'engraved'; return true; },
    stopPlayers: () => {},
    setTimer: (fn, ms) => { const id = nextId++; timers.push({ id, at: now + ms, fn }); return id; },
    clearTimer: (h) => { const i = timers.findIndex((t) => t.id === h); if (i >= 0) timers.splice(i, 1); },
  };
  handle = mountPhrase(parent, ports);
  const advance = async (ms: number) => { now += ms; for (;;) { const due = timers.filter((t) => t.at <= now).sort((a, b) => a.at - b.at)[0]; if (!due) break; timers.splice(timers.indexOf(due), 1); due.fn(); await flush(); } await flush(); };
  const q = (sel: string) => parent.querySelector(sel) as any;
  const fire = async (sel: string, value: string | boolean, type: 'input' | 'change') => {
    const el = q(sel);
    if (typeof value === 'boolean') el.checked = value; else el.value = value;
    el.dispatchEvent(new win.Event(type, { bubbles: true }));
    await flush();
  };
  const click = async (sel: string) => { q(sel).dispatchEvent(new win.Event('click', { bubbles: true })); await flush(); };
  const shown = () => readPhraseNote(files.get(PATH)!);
  const loaded = async () => { await handle.load(); await flush(); await advance(MIX_SCORE_DEBOUNCE_MS); };
  return { handle, parent, files, computes, drawn, writes, opened, q, fire, click, advance, shown, loaded, win, gate };
}

// 2026-12-04-1099: the tests of the morph strip (its controls, writes and sentence) went with the strip; the tests of what a person still has (the inspector, a redraw, the surface per kind) stay.

// M7c Phase B (drain 2026-10-24-1230) REVERSES the Phase A pin "a morph has no Inspector": it has one now (the pure half is in morph-lineage-core.test.ts, the DOM half in morph-inspector.test.ts, real engine and real
// Chrome beyond them). It still has no source link and no other strip (and, since 2026-11-19-0950, nobody has a bracket). This rig's fake engine returns no bars, so the Inspector says it cannot map the Score.
test('a morph has an Inspector (Phase B) and no strip at all (2026-12-04-1099: the strips are gone); no stray open', async () => {
  const r = rig();
  await r.loaded();
  assert.ok(r.q('.forge-inspector') !== null, 'the morph tab has the Inspector');
  assert.ok(r.q('.forge-phrase-source') === null);
  assert.equal(r.parent.querySelectorAll('.forge-phrase-controls, .forge-morph-bars, .forge-mix-weight, .forge-phrase-bars').length, 0, 'no strip');
  assert.deepEqual(r.opened, []);
});











test('a bar this morph is made of changing redraws the Score (and the number of changes follows on the next strip refresh)', async () => {
  const r = rig();
  await r.loaded();
  const before = r.computes.length;
  r.files.set('bars/bar_006.md', barText([0, 8], [4, 12, 14], 120));
  r.handle.noteModified('bars/bar_006.md');
  await flush(); await r.advance(MIX_SCORE_DEBOUNCE_MS);
  assert.equal(r.computes.length, before + 1);
  r.handle.noteModified('bars/bar_007.md');
  await flush(); await r.advance(MIX_SCORE_DEBOUNCE_MS);
  assert.equal(r.computes.length, before + 1, 'a bar it is not made of does nothing');
});

test('the surface follows what the note SAYS it is: an extend note hand-edited into a morph (and back) gets that kind\'s Inspector, a mix gets the mix\'s (2026-12-04-1099: read from the kind and its one Inspector, the strips are gone)', async () => {
  const extend = noteOf({ kind: 'extend', source: 'bar_005', bars: 8, style: 'repeat_with_fills', tempo_change_pct: -20 });
  const r = rig({ phrase: extend });
  await r.loaded();
  // The rig's engraving has no part, so each Inspector shows its "could not be mapped" line, not its hint: the kind and the one Inspector are what is read.
  const one = (x: { parent: Element }, what: string) => assert.equal(x.parent.querySelectorAll('.forge-inspector').length, 1, `${what}: one Inspector, never two`);
  assert.equal(r.handle.kind(), 'extend'); one(r, 'extend');
  r.files.set(PATH, morphText());
  r.handle.noteModified(PATH);
  await flush(); await r.advance(MIX_SCORE_DEBOUNCE_MS);
  assert.equal(r.handle.kind(), 'morph'); one(r, 'morph');
  r.files.set(PATH, extend);
  r.handle.noteModified(PATH);
  await flush(); await r.advance(MIX_SCORE_DEBOUNCE_MS);
  assert.equal(r.handle.kind(), 'extend'); one(r, 'extend again');
  const mix = rig({ phrase: noteOf({ kind: 'mix', a: 'bar_005', b: 'bar_006' }) });
  await mix.loaded();
  assert.equal(mix.handle.kind(), 'mix'); one(mix, 'mix');
});





