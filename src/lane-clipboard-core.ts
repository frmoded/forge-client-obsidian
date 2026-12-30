// 2026-12-24-1280 (goal b, stage b5): "New progression from clipboard": the chord lane on the clipboard (the Time board's "Copy as lane", or typed by hand) becomes the next progressions/lane_NNN.md, a plain data note. What a lane is stands in chord-lane-core.mjs, the text the page carries too.
// Pure: the clipboard, the vault and the notices are ports. Used by score-first.ts only, behind the profile's gate (a vault that is not a music vault has no such command).
import { lnJson, lnRead, type ChordLane } from './chord-lane-core.mjs';

export const LANE_FROM_CLIPBOARD_COMMAND_ID = 'new-progression-from-clipboard';
export const LANE_FROM_CLIPBOARD_COMMAND_NAME = 'New progression from clipboard';
export const PROGRESSION_FOLDER = 'progressions';

/** 2026-12-30-1325: the name `next` gives after the ones listed, moved on until no note in any folder has it (each one passed is added to the list). */
export function nextFree(next: (names: Iterable<string>) => string, listed: string[], taken: (name: string) => boolean): string {
  let name = next(listed); while (taken(name)) { listed.push(name); name = next(listed); }
  return name;
}
/** One past the highest lane_NNN there is (never the first gap: a name you knew another lane by is not handed out again). */
export function nextLaneName(existing: Iterable<string>): string {
  let max = 0;
  for (const name of existing) max = Math.max(max, Number(/^lane_(\d+)$/.exec(name)?.[1] ?? 0));
  return `lane_${String(max + 1).padStart(3, '0')}`;
}

const count = (n: number, what: string): string => `${n} ${what}${n === 1 ? '' : 's'}`;

/** The note: plain data, as a bar's note is; its description says what is in it. */
export function laneNote(name: string, lane: ChordLane): string {
  const beats = lane.chords.reduce((n, c) => n + c.beats, 0), key = lane.key.replace(/^([A-G])#/, '$1♯').replace(/^([A-G])b/, '$1♭');
  return ['---', 'type: data', 'content_type: json', `description: ${JSON.stringify(`${name} — ${count(lane.chords.length, 'chord')} in ${key}, ${count(beats, 'beat')}, tempo ${lane.tempo_bpm}.`)}`, '---', '', '```json', lnJson(lane), '```', ''].join('\n');
}

export interface LanePorts<F> {
  read(): Promise<string>;
  /** Makes progressions/ when it is not there. */
  ensureFolder(): Promise<void>;
  /** The names in progressions/ right now. */
  names(): string[];
  /** 2026-12-30-1325: is this path taken, by a file there or by a note of that name in any folder? */
  taken(path: string): boolean;
  create(path: string, content: string): Promise<F>;
  open(file: F): Promise<void>;
  /** Obsidian's refusal to make a file that is there. */
  isAlreadyExists(e: unknown): boolean;
  notify(message: string): void;
}

/** The clipboard's lane as the next note, opened; the path, or null when nothing was made (one notice says why). */
export async function newLaneFromClipboard<F>(ports: LanePorts<F>): Promise<string | null> {
  const no = (why: string): null => { ports.notify(`No new progression: ${why}`); return null; };
  const failed = (what: string, e: unknown): null => { console.error('newLaneFromClipboard failed', e); return no(`${what}: ${(e as Error)?.message ?? e}`); };
  let text: string;
  try { text = await ports.read(); } catch (e) { return failed('the clipboard could not be read', e); }
  if (text.trim() === '') return no('the clipboard is empty.');
  const got = lnRead(text);
  if (got.ok === false) return no(got.message);
  try {
    await ports.ensureFolder();
    const taken = ports.names();
    for (let i = 0; i < 3; i++) {
      const name = nextFree(nextLaneName, taken, (n) => ports.taken(`${PROGRESSION_FOLDER}/${n}.md`)), path = `${PROGRESSION_FOLDER}/${name}.md`;
      let file: F;
      try { file = await ports.create(path, laneNote(name, got.lane)); } catch (e) { if (!ports.isAlreadyExists(e)) throw e; taken.push(name); continue; }          // taken in the same instant: the next number
      try { await ports.open(file); } catch (e) { console.error('newLaneFromClipboard: open failed', e); ports.notify(`${path} was made, but it could not be opened: ${(e as Error)?.message ?? e}`); }
      return path;
    }
    return no('its name kept being taken. Try again.');
  } catch (e) { return failed('it could not be made', e); }
}
