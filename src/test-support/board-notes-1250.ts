// 2026-12-23-1250: 650 boards of the Time board and the note each one copies: all 13 keys, all 24 seats, bars of 4 and 4, 2 1 4 1, 1 2 1 and 1 beats. `core` is the page's pure half (pureOf). Read by src/circle-to-score-note-1250.test.ts (a sample) and scripts/dev/prove-board-notes-1250.mjs (all).
// 2026-12-24-1258: with `bars`, board number i has the drum bar bars[i % bars.length] loaded ("Use a bar").
export function boardNotes(core: any, loaded: any[] = []): { key: string; text: string; beats: number[]; midi: number[][]; plan: { at: number; voice: string; vel?: number }[] }[] {
  const out = [];
  for (const key of core.csKeys()) for (const beats of [[4, 4], [2, 1, 4, 1], [1, 2, 1], [1]]) for (let i = 0; i < 24; i += beats.length) {
    const bars = beats.map((b, j) => { const n = (i + j) % 24; return { seat: { ring: n < 12 ? 'major' : 'minor', sector: n % 12 }, beats: b }; }), drum = loaded.length ? loaded[out.length % loaded.length] : undefined;
    out.push({ key: key.id, beats, text: core.csNoteText(core.csBoardData(bars, key, 100, true, drum)), midi: bars.map((b) => core.csTriad(b.seat, key).map((n: any) => n.midi)), plan: core.csDrumPlan(bars, drum) });
  }
  return out;
}
