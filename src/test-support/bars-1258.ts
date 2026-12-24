// 2026-12-24-1258: generated drum bars for "Use a bar" (circle_to_score.html) and its proofs: the same ones on every run (a seeded generator, no Math.random). `goodBars` are bars the plugin's validateRhythmData takes; `badBars` are good bars with one thing wrong, each named.
export const CHANNELS = ['kick', 'snare', 'hihat', 'bell', 'claves', 'conga_high', 'conga_low'];
const GRIDS: [string, number, number][] = [['4/4', 16, 4], ['4/4', 16, 4], ['4/4', 8, 2], ['4/4', 8, 4], ['3/4', 12, 4], ['12/8', 12, 3], ['6/8', 6, 3], ['5/4', 20, 4], ['4/4', 32, 8], ['4/4', 64, 16], ['4/4', 12, 3]];
export function random(seed: number): () => number { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
export function goodBars(n: number, seed = 1258, only?: { grid?: [string, number, number]; channels?: string[] }): any[] {
  const r = random(seed), int = (a: number, b: number): number => a + Math.floor(r() * (b - a + 1)), out: any[] = [];
  for (let i = 0; i < n; i++) {
    const [time_signature, steps, group_size] = only?.grid ?? GRIDS[int(0, GRIDS.length - 1)], names = only?.channels ?? CHANNELS.map((c) => ({ c, k: r() })).sort((a, b) => a.k - b.k).slice(0, int(1, 5)).map((x) => x.c), level = r() < 0.6;
    const cell = (): boolean | number => { const x = r(); return x < 0.55 ? false : x < 0.57 && level ? 0 : level && x < 0.85 ? int(1, 127) : true; };
    out.push({ time_signature, steps, group_size, swing_pct: r() < 0.4 ? 0 : int(1, 100), tempo_bpm: int(40, 240), channels: Object.fromEntries(names.map((c) => [c, Array.from({ length: steps }, cell)])) });
  }
  return out;
}
/** [what is wrong, how a good bar gets it wrong]. */
export const FAULTS: [string, (b: any) => unknown][] = [
  ['a list', (b) => [b]], ['a number', () => 7], ['nothing', () => null],
  ...['time_signature', 'steps', 'group_size', 'tempo_bpm', 'channels'].map((k): [string, (b: any) => unknown] => [`no ${k}`, (b) => { delete b[k]; return b; }]),
  ['an extra field', (b) => ({ ...b, notes: [] })], ['an empty time signature', (b) => ({ ...b, time_signature: '  ' })], ['a time signature that is a number', (b) => ({ ...b, time_signature: 4 })],
  ['no steps at all', (b) => ({ ...b, steps: 0 })], ['half a step', (b) => ({ ...b, steps: 15.5 })], ['steps in words', (b) => ({ ...b, steps: '16' })],
  ['65 steps', (b) => ({ ...b, steps: 65, group_size: 5, channels: Object.fromEntries(Object.keys(b.channels).map((c) => [c, Array(65).fill(true)])) })],
  ['groups that do not divide', (b) => ({ ...b, group_size: b.steps - 1 || 7 })], ['no groups', (b) => ({ ...b, group_size: 0 })],
  ['swing over 100', (b) => ({ ...b, swing_pct: 101 })], ['swing below 0', (b) => ({ ...b, swing_pct: -1 })], ['swing null', (b) => ({ ...b, swing_pct: null })],
  ['tempo 0', (b) => ({ ...b, tempo_bpm: 0 })], ['tempo in words', (b) => ({ ...b, tempo_bpm: '100' })],
  ['no channels in it', (b) => ({ ...b, channels: {} })], ['channels in a list', (b) => ({ ...b, channels: [] })], ['a channel nobody knows', (b) => ({ ...b, channels: { ...b.channels, tom: Array(b.steps).fill(false) } })],
  ['a row too short', (b) => { const c = Object.keys(b.channels)[0]; b.channels[c].pop(); return b; }], ['a row that is no list', (b) => { b.channels[Object.keys(b.channels)[0]] = 'x...'; return b; }],
  ...[128, -1, 1.5, 'x', null].map((v): [string, (b: any) => unknown] => [`a step ${JSON.stringify(v)}`, (b) => { const c = Object.keys(b.channels).at(-1)!; b.channels[c][b.steps - 1] = v; return b; }]),
];
export function badBars(n: number): { fault: string; bar: unknown }[] { return goodBars(n, 77).map((b, i) => ({ fault: FAULTS[i % FAULTS.length][0], bar: FAULTS[i % FAULTS.length][1](b) })); }
/** Four bars to load on the board for the notes it copies: sixteenths with accents and swing, a bar of 3/4, a bar of 12/8 (thirds of a beat), eighths (A 120, g 40, x a plain hit). */
const row = (s: string): (boolean | number)[] => [...s].map((c) => (c === 'x' ? true : c === 'A' ? 120 : c === 'g' ? 40 : false));
const bar = (time_signature: string, group_size: number, swing_pct: number, kick: string, snare: string, hihat: string) => ({ time_signature, steps: kick.length, group_size, swing_pct, tempo_bpm: 100, channels: { kick: row(kick), snare: row(snare), hihat: row(hihat) } });
export const LOADED = [bar('4/4', 4, 60, 'A..x..x.A..x..xx', '...gA..g.x..A..g', 'xxAxxxAxxxAxxxAx'), bar('3/4', 4, 0, 'x.....x.....', '.x..A...x..x', 'x.x.x.x.x.x.'), bar('12/8', 3, 0, 'x..x.xx..x..', '.x.x....gx..', 'xxxxxxxxxxxx'), bar('4/4', 2, 0, 'xx..x..x', '.xx...x.', 'xxxxxxxx')];
