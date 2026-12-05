// score_first (drain 2026-10-25-1000) — the visible way from a mix to its morph: a **Morph this mix** button in the mix tab's control strip. Plain DOM (happy-dom), fake vault, fake engine.
// The button exists only when the strip is given the action (the phrase view does, in a score-first vault), asks for it on click and writes NOTHING itself; it is disabled while the mix is wrong, like the
// other mix controls; the extend and morph strips have no such button; and a mix strip WITHOUT the action is byte-identical to before.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { mountPhrase, type PhraseMountPorts } from './phrase-dom.ts';
import type { PhraseParams } from './phrase-core.ts';
import { visibleText } from './test-support/accessible-name.ts';

const PHRASE_PATH = 'phrases/phrase_002.md';
const text = (p: Record<string, unknown>) => `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${JSON.stringify(p, null, 2)}\n\`\`\`\n`;
const MIX = { kind: 'mix', a: 'bar_005', b: 'bar_001', weight: 0, threshold: 0.65, ghost: true };
const MORPH = { kind: 'morph', a: 'bar_005', b: 'bar_001', bars: 5, order: 'musical', seed: 0 };
const EXTEND = { kind: 'extend', source: 'bar_005', bars: 4, style: 'repeat_with_fills', tempo_change_pct: 0 };
const barText = `---\ntype: data\ncontent_type: json\n---\n\n\`\`\`json\n${JSON.stringify({ time_signature: '4/4', steps: 16, group_size: 4, swing_pct: 0, tempo_bpm: 100, channels: { kick: Array(16).fill(false) } })}\n\`\`\`\n`;
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

function rig(phrase: Record<string, unknown>, withAction: boolean) {
  const win: any = new Window({ url: 'http://localhost/' });
  const parent = win.document.createElement('div'); win.document.body.appendChild(parent);
  const files = new Map<string, string>([[PHRASE_PATH, text(phrase)], ['bars/bar_005.md', barText], ['bars/bar_001.md', barText]]);
  const asked: number[] = []; const writes: PhraseParams[] = [];
  const ports: PhraseMountPorts = {
    path: PHRASE_PATH, title: 'phrase_002', plan: 'score', initial: files.get(PHRASE_PATH),
    listBars: () => ['bar_005', 'bar_001'],
    readNote: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('File not found'); return t; },
    writePhrase: async (params) => { writes.push(params); return { ok: true }; },
    compute: async () => ({ type: 'musicxml', content: '<score-partwise/>' }),
    renderInto: (host) => { host.textContent = 'engraved'; return true; },
    stopPlayers: () => {},
    setTimer: (fn, ms) => setTimeout(fn, ms) as unknown as number,
    clearTimer: (h) => clearTimeout(h as never),
    ...(withAction ? { turnIntoMorph: () => { asked.push(1); } } : {}),
  };
  const handle = mountPhrase(parent, ports);
  const q = (sel: string) => parent.querySelector(sel) as any;
  return { handle, parent, q, asked, writes, win };
}

// 2026-12-04-1099: the three tests of the strip's **Morph this mix** button went with the strip (a code-only switch put it on the page); the command "Turn this mix into a morph" stays (phrase-mix-to-morph-wiring), and it asks the handle below.



test('the handle says what kind of phrase it shows (the command asks it): mix, morph, extend', async () => {
  for (const [phrase, kind] of [[MIX, 'mix'], [MORPH, 'morph'], [EXTEND, 'extend']] as const) {
    const r = rig(phrase, true);
    await r.handle.load(); await flush();
    assert.equal(r.handle.kind(), kind);
  }
});
