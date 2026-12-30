// 2026-12-30-1334 - A BEAT OF SEVERAL BARS WRITES ITS TIME SIGNATURE ONCE: the plugin's own path (the bundled engine and the glue the phrase, arrangement and composition tabs call) gives a MusicXML whose
// every staff names the time in its first bar and nowhere else; each bar keeps its own tempo mark. The no-harm proof over whole vaults is the engine repo's scripts/vault_scores.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIP_REASON, computePhrase, engine } from './test-support/real-rhythm-engine.ts';

const on = (every: number, at = 0) => Array.from({ length: 16 }, (_, i) => i % every === at);
const bar = (bpm = 100) => ({ time_signature: '4/4', steps: 16, group_size: 4, tempo_bpm: bpm, channels: { kick: on(8), snare: on(8, 4), hihat: on(2) } });
const count = (xml: string, tag: string): number[][] => xml.split(/<part /).slice(1).map((p) => p.split(/<measure /).slice(1).map((m) => m.split(`<${tag}>`).length - 1));
const once = (n: number): number[] => Array.from({ length: n }, (_, i) => (i === 0 ? 1 : 0));

const CASES: Array<[string, any, any, number]> = [
  ['a phrase of 4 bars', bar(), { kind: 'extend', source: 'bar_001', bars: 4, style: 'repeat_with_fills', tempo_change_pct: 0 }, 4],
  ['a phrase of 8 bars that slows down', bar(), { kind: 'extend', source: 'bar_001', bars: 8, style: 'building', tempo_change_pct: -20 }, 8],
  ['a phrase of 1 bar', bar(), { kind: 'extend', source: 'bar_001', bars: 1, style: 'building', tempo_change_pct: 0 }, 1],
  ['an arrangement of 3 bars', { tracks: [{ kit: 'rock', channels: ['kick', 'snare', 'hihat'], bars: [bar(), bar(), bar()], phrase: 'phrase_001' }] }, { kind: 'arrangement' }, 3],
  ['a composition of 6 bars', { sections: [{ source: 'phrase_001', bars: [bar(), bar(90)], length: 4 }, { source: 'phrase_002', bars: [bar(80)], length: 2 }] }, { kind: 'composition' }, 6],
];
for (const [name, data, params, n] of CASES) {
  test(`1334: ${name} names the time once on each staff, in both drawings, and keeps a tempo mark for each bar`, { skip: SKIP_REASON, timeout: 300_000 }, async () => {
    const out = await computePhrase(await engine(), data, params, 'phrase_001');
    for (const field of ['multi_staff_content', 'kit_content'] as const) {
      const xml = String((out as any)[field]), staves = count(xml, 'time');
      assert.equal(staves.length, field === 'kit_content' ? 1 : 3, `${field}: its staves`);
      for (const staff of staves) assert.deepEqual(staff, once(n), field);
    }
    for (const staff of count(String((out as any).multi_staff_content), 'per-minute')) assert.equal(staff.length, n);
  });
}
