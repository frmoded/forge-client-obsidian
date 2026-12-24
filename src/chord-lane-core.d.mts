// The types of chord-lane-core.mjs (plain JavaScript, because the Time board's page carries the same lines). 2026-12-24-1280.
export interface ChordLane { kind: 'chord_lane'; key: string; tempo_bpm: number; chords: { chord: string; beats: number }[] }
export function lnChord(text: string): { name: string; pitches: string[] } | null;
export function lnRead(text: string): { ok: true; lane: ChordLane } | { ok: false; message: string };
export function lnJson(lane: ChordLane): string;
