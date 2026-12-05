// score_first M7 Phase A (drain 2026-10-22-2330) — the mix phrase surface: a strip of two bar dropdowns, a Weight slider, a Threshold slider, a Ghost notes checkbox and one plain-words sentence
// over the live Score, in plain DOM (happy-dom) with a fake vault and a fake engine. What it writes, when it redraws, what it does NOT have (no lineage inspector, no source link:
// M8), and what it says when the mix is wrong. The REAL engine renders the same surface in phrase-engine.test.ts; real Chrome in scripts/dev/measure-phrase.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { MIX_SCORE_DEBOUNCE_MS, mountPhrase, type PhraseMountPorts } from './phrase-dom.ts';
import { applyPhraseWrite, readPhraseNote, type PhraseParams } from './phrase-core.ts';
import { LIVE_SCORE_DEBOUNCE_MS } from './live-score-core.ts';
import { LEAN_SCORE_NOTE } from './score-first-core.ts';
import { accessibleName, visibleText } from './test-support/accessible-name.ts';

const PHRASE_PATH = 'phrases/phrase_002.md';
const mixText = (p: Record<string, unknown> = {}) => `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${JSON.stringify({ kind: 'mix', a: 'bar_005', b: 'bar_006', weight: 0.5, threshold: 0.5, ghost: false, ...p }, null, 2)}\n\`\`\`\n`;
const extendText = (p: Record<string, unknown> = {}) => `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${JSON.stringify({ kind: 'extend', source: 'bar_005', bars: 8, style: 'repeat_with_fills', tempo_change_pct: -20, ...p }, null, 2)}\n\`\`\`\n`;
const barText = (tempo: number) => `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${JSON.stringify({ time_signature: '4/4', steps: 16, group_size: 4, swing_pct: 0, tempo_bpm: tempo, channels: { kick: Array(16).fill(false) } })}\n\`\`\`\n`;
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

interface Opts { plan?: 'score' | 'lean-note'; phrase?: string; bars?: Record<string, string | null>; listBars?: string[]; initial?: boolean; computeThrows?: string }

function rig(opts: Opts = {}) {
  const win: any = new Window({ url: 'http://localhost/' });
  const parent = win.document.createElement('div'); win.document.body.appendChild(parent);
  const files = new Map<string, string>([[PHRASE_PATH, opts.phrase ?? mixText()]]);
  for (const [name, text] of Object.entries({ bar_005: barText(100), bar_006: barText(120), bar_007: barText(110), ...(opts.bars ?? {}) })) if (text !== null) files.set(`bars/${name}.md`, text);
  const computes: Array<{ data: any; params: PhraseParams; title: string }> = [];
  const drawn: string[] = [];
  const writes: PhraseParams[] = [];
  const opened: string[] = [];
  const gate: { hold: Promise<void> | null; modifyHold: Promise<void> | null } = { hold: null, modifyHold: null };
  let now = 0;
  const timers: Array<{ id: number; at: number; fn: () => void }> = []; let nextId = 1;
  let handle: ReturnType<typeof mountPhrase>;
  let writeResult: { ok: true } | { ok: false; message: string } = { ok: true };
  const ports: PhraseMountPorts = {
    path: PHRASE_PATH,
    title: 'phrase_002',
    plan: opts.plan ?? 'score',
    inspector: { openNote: (id) => { opened.push(id); } },       // the view passes this for every phrase; a mix must not use it
    listBars: () => opts.listBars ?? ['bar_005', 'bar_006', 'bar_007'],
    initial: opts.initial ? files.get(PHRASE_PATH) : undefined,
    readNote: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('File not found'); return t; },
    writePhrase: async (params) => {
      writes.push(params);
      if (!writeResult.ok) { if (gate.hold) await gate.hold; return writeResult; }
      const w = applyPhraseWrite(files.get(PHRASE_PATH)!, params);
      if (w.ok === false) return w;
      files.set(PHRASE_PATH, w.text);
      if (gate.hold && gate.modifyHold) { queueMicrotask(() => { void gate.modifyHold!.then(() => handle.noteModified(PHRASE_PATH)); }); await gate.hold; return { ok: true }; }   // the file landed, the modify event is held, the write has not returned yet
      if (gate.hold) await gate.hold;
      queueMicrotask(() => { void (gate.modifyHold ?? Promise.resolve()).then(() => handle.noteModified(PHRASE_PATH)); });
      return { ok: true };
    },
    compute: async (data, params, title) => {
      computes.push({ data, params, title });
      if (opts.computeThrows) throw new Error(opts.computeThrows);
      const tag = params.kind === 'mix' ? `${params.a}:${params.b}:${params.weight}:${params.threshold}:${params.ghost}` : `extend:${params.bars}`;
      return { type: 'musicxml', content: `<score-partwise>${tag}</score-partwise>` };
    },
    renderInto: (host, payload) => { drawn.push(payload.content as string); host.textContent = 'engraved'; return true; },
    stopPlayers: () => {},
    setTimer: (fn, ms) => { const id = nextId++; timers.push({ id, at: now + ms, fn }); return id; },
    clearTimer: (h) => { const i = timers.findIndex((t) => t.id === h); if (i >= 0) timers.splice(i, 1); },
  };
  handle = mountPhrase(parent, ports);
  const advance = async (ms: number) => { now += ms; for (;;) { const due = timers.filter((t) => t.at <= now).sort((a, b) => a.at - b.at)[0]; if (!due) break; timers.splice(timers.indexOf(due), 1); due.fn(); } await flush(); };
  const q = (sel: string) => parent.querySelector(sel) as any;
  const status = () => q('.forge-rhythm-edit-score-status').textContent as string;
  const fire = async (sel: string, value: string | boolean, type: 'input' | 'change') => {
    const el = q(sel);
    if (typeof value === 'boolean') el.checked = value; else el.value = value;
    el.dispatchEvent(new win.Event(type, { bubbles: true }));
    await flush();
  };
  return { handle, parent, files, computes, drawn, writes, opened, q, status, fire, advance, gate, setWrite: (r: typeof writeResult) => { writeResult = r; }, win, timers };
}

const shown = (r: ReturnType<typeof rig>) => readPhraseNote(r.files.get(PHRASE_PATH)!);

// 2026-12-04-1099: the tests of the mix strip (the two bar dropdowns, Weight, Threshold, Ghost notes, its writes and refusals) went with the strip (a code-only switch put it on the page). The two below are the Score's own: a person still has them.


// M8 (drain 2026-10-23-0230) REVERSES the M7 pin "a mix has no inspector": a mix has one now (the pure and DOM halves are in mix-lineage-core.test.ts and mix-inspector.test.ts, real engine and real Chrome beside
// them). It still has no source link (the extend's), and the extend strip is still gone. This rig's fake engine returns no mixed bar, so the inspector says it cannot map the Score.






test('a missing bar names which one; two bars on different grids is the engine\'s own mix_rhythm line in the status, not a console error', async () => {
  const missing = rig({ initial: true, bars: { bar_006: null } });
  await missing.handle.load(); await flush();
  assert.match(missing.status(), /\bb\b.*bar_006.*(not found|could not be read)/);
  assert.equal(missing.computes.length, 0);

  const origErr = console.error; const errors: unknown[] = []; console.error = (...a: unknown[]) => { errors.push(a); };
  try {
    const mismatch = rig({ initial: true, computeThrows: 'mix_rhythm: a and b must agree on steps, but a has 16 and b has 12' });
    await mismatch.handle.load(); await flush();
    assert.match(mismatch.status(), /^Phrase: mix_rhythm: a and b must agree on steps/);
    assert.equal(errors.length, 0);
  } finally { console.error = origErr; }
});

test('either bar changing under the mix redraws it; a note that is neither does not', async () => {
  const r = rig({ initial: true });
  await r.handle.load(); await flush();
  const n = r.drawn.length;
  r.files.set('bars/bar_006.md', barText(90)); r.handle.noteModified('bars/bar_006.md'); await flush(); await r.advance(MIX_SCORE_DEBOUNCE_MS);
  assert.equal(r.drawn.length, n + 1);
  assert.equal(r.computes.at(-1)!.data.b.tempo_bpm, 90);
  r.files.set('bars/bar_005.md', barText(80)); r.handle.noteModified('bars/bar_005.md'); await flush(); await r.advance(MIX_SCORE_DEBOUNCE_MS);
  assert.equal(r.drawn.length, n + 2);
  r.handle.noteModified('bars/bar_007.md'); await flush(); await r.advance(MIX_SCORE_DEBOUNCE_MS);
  assert.equal(r.drawn.length, n + 2, 'bar_007 is not part of this mix');
});





// ---- gaps found by the mutants (client pass) ----------------------------------------------------------------------------------------------------------------------------------------




test('lean edition: the mix tab\'s Score is the one-line explanation, the engine is never asked (2026-12-04-1099: moved from the strip test; no strip is on the page)', async () => {
  const r = rig({ initial: true, plan: 'lean-note' });
  await r.handle.load(); await flush();
  assert.equal(r.parent.querySelector('.forge-mix-weight'), null, 'no strip');
  assert.match(r.parent.textContent, new RegExp(LEAN_SCORE_NOTE.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(r.computes.length, 0);
});
