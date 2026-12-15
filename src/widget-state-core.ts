// 2026-12-15-1157 - the widget state bridge, the PURE half (no `obsidian` import: tested in src/widget-state-core-1157.test.ts).
// A vault widget runs in a blob: iframe sandboxed with allow-scripts ONLY (src/widget-iframe-core.ts), so localStorage throws there and the widget cannot keep its own state. It asks its host:
//   widget -> host  { type: 'widget-state-get', key }          on load: "what did I store?"
//   host -> widget  { type: 'widget-state', key, state }       the answer (state null when nothing is stored)
//   widget -> host  { type: 'widget-state', key, state }       the widget's state changed: keep it
// The host keeps ONE map (this store), the plugin writes it through saveData under one small key. What a key may hold is decided HERE, strictly: anything that does not validate is DROPPED, never repaired.

export const WIDGET_STATE_SET = 'widget-state';
export const WIDGET_STATE_GET = 'widget-state-get';
/** The most a stored state may take as JSON text (prompt 1157: 4 KB). */
export const WIDGET_STATE_MAX_BYTES = 4096;
const KEY_MAX = 64;

export const INSTRUMENT_NAMES = ['guitar', 'lute', 'mandolin', 'piano'] as const;
export const TUNING_NAMES = ['roe', 'equal', 'pythagorean', 'meantone', 'well'] as const;
export type InstrumentName = (typeof INSTRUMENT_NAMES)[number];
export type TuningName = (typeof TUNING_NAMES)[number];
/** The strings (0-based, low first) and frets (0 = open) each fretted instrument draws: the same numbers as the instruments widget's own table (a drift test compares them). */
export const FRETTED_LIMITS = { guitar: { strings: 6, frets: 12 }, lute: { strings: 6, frets: 12 }, mandolin: { strings: 4, frets: 15 } } as const;
/** The keyboard's drawn range as MIDI numbers: C3 to C5. */
export const PIANO_RANGE = { low: 48, high: 72 } as const;

export interface InstrumentsState {
  instrument: InstrumentName; tuning: TuningName;
  held: { guitar: Array<[number, number]>; lute: Array<[number, number]>; mandolin: Array<[number, number]>; piano: number[] };
}

export type WidgetMessage = { kind: 'set'; key: string; state: unknown } | { kind: 'get'; key: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const own = (o: Record<string, unknown>, k: string): unknown => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const isKey = (k: unknown): k is string => typeof k === 'string' && k.length > 0 && k.length <= KEY_MAX;

/** The size of a state as JSON text, or null when it cannot be serialized (a cycle, a BigInt). */
function jsonLength(state: unknown): number | null { try { const t = JSON.stringify(state); return typeof t === 'string' ? t.length : null; } catch { return null; } }

/** Read a raw `message` payload from a widget frame. The caller must ALSO check `event.source` is the frame it built. Anything that is not a well-formed get or set, or a set over the size cap, is null. */
export function parseWidgetStateMessage(data: unknown): WidgetMessage | null {
  try {
    if (!isRecord(data)) return null;
    const type = data.type, key = data.key;
    if (type === WIDGET_STATE_GET) return isKey(key) ? { kind: 'get', key } : null;
    if (type === WIDGET_STATE_SET) {
      if (!isKey(key) || !Object.prototype.hasOwnProperty.call(data, 'state')) return null;
      const n = jsonLength(data.state); if (n === null || n > WIDGET_STATE_MAX_BYTES) return null;
      return { kind: 'set', key, state: data.state };
    }
    return null;
  } catch { return null; }   // a hostile getter
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

function fretted(list: unknown, strings: number, frets: number): Array<[number, number]> | null {
  if (!Array.isArray(list) || list.length > strings * (frets + 1)) return null;
  const out: Array<[number, number]> = [];
  for (const p of list) {
    if (!Array.isArray(p) || p.length !== 2 || !isInt(p[0]) || !isInt(p[1]) || p[0] < 0 || p[0] >= strings || p[1] < 0 || p[1] > frets) return null;
    out.push([p[0], p[1]]);
  }
  return out;
}

/** The state of the instruments widget, or null when ANYTHING is off: the instrument one of four names, the tuning one of five, every position an integer in that instrument's drawn range, no unknown field. A clean COPY is returned. */
export function validateInstrumentsState(state: unknown): InstrumentsState | null {
  try {
    if (!isRecord(state)) return null;
    const keys = Object.keys(state); if (keys.length !== 3 || keys.some((k) => k !== 'instrument' && k !== 'tuning' && k !== 'held')) return null;
    const instrument = own(state, 'instrument'), tuning = own(state, 'tuning'), held = own(state, 'held');
    if (!INSTRUMENT_NAMES.includes(instrument as InstrumentName) || !TUNING_NAMES.includes(tuning as TuningName) || !isRecord(held)) return null;
    if (Object.keys(held).some((k) => !(INSTRUMENT_NAMES as readonly string[]).includes(k))) return null;
    const lists: Record<string, Array<[number, number]>> = {};
    for (const name of ['guitar', 'lute', 'mandolin'] as const) {
      const raw = own(held, name); const got = raw === undefined ? [] : fretted(raw, FRETTED_LIMITS[name].strings, FRETTED_LIMITS[name].frets);
      if (got === null) return null; lists[name] = got;
    }
    const rawPiano = own(held, 'piano'); const piano: number[] = [];
    if (rawPiano !== undefined) {
      if (!Array.isArray(rawPiano) || rawPiano.length > PIANO_RANGE.high - PIANO_RANGE.low + 1) return null;
      for (const m of rawPiano) { if (!isInt(m) || m < PIANO_RANGE.low || m > PIANO_RANGE.high) return null; piano.push(m); }
    }
    const clean: InstrumentsState = { instrument: instrument as InstrumentName, tuning: tuning as TuningName, held: { guitar: lists.guitar, lute: lists.lute, mandolin: lists.mandolin, piano } };
    const n = jsonLength(clean); return n !== null && n <= WIDGET_STATE_MAX_BYTES ? clean : null;
  } catch { return null; }
}

/** The keys a widget may store, each with the validator of what it may hold. A key not listed here is refused. */
const VALIDATORS: Record<string, (state: unknown) => unknown | null> = { instruments: validateInstrumentsState };
const known = (key: string): boolean => Object.prototype.hasOwnProperty.call(VALIDATORS, key);

export interface WidgetStateStore {
  /** A copy of the stored state, or undefined when the key holds nothing. */
  get(key: string): unknown;
  /** Validate and keep a copy; true when the state was accepted (a repeat of the stored value is accepted and writes nothing), false when it was dropped. */
  set(key: string, state: unknown): boolean;
  /** Everything stored, for saveData (only known keys with valid values). */
  snapshot(): Record<string, unknown>;
}

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** The store. `initial` is what loadData gave back (anything: a bad value is dropped key by key); `onChange` gets the whole snapshot after every CHANGE (never after a repeat or a refusal). */
export function createWidgetStateStore(initial: unknown, onChange: (snapshot: Record<string, unknown>) => void): WidgetStateStore {
  const map = new Map<string, unknown>();
  if (isRecord(initial)) for (const key of Object.keys(initial)) { if (!known(key)) continue; const v = VALIDATORS[key](own(initial, key)); if (v !== null) map.set(key, v); }
  const snap = (): Record<string, unknown> => { const o: Record<string, unknown> = {}; for (const [k, v] of map) o[k] = copy(v); return o; };
  return {
    get: (key) => (map.has(key) ? copy(map.get(key)) : undefined),
    set(key, state) {
      if (!known(key)) return false;
      const n = jsonLength(state); if (n === null || n > WIDGET_STATE_MAX_BYTES) return false;
      const v = VALIDATORS[key](state); if (v === null) return false;
      if (map.has(key) && JSON.stringify(map.get(key)) === JSON.stringify(v)) return true;
      map.set(key, v); onChange(snap()); return true;
    },
    snapshot: snap,
  };
}
