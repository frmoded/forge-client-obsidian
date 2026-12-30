// 2026-12-30-1329 (driver, R3: "I can not see the notes outside the forge panel, like we see in a phrase"): the score an action note's last Run made, kept so that the note's own tab can show it. The pure half (no `obsidian` import, no DOM).
// A phrase tab makes its Score again from its note each time it opens. An action note cannot do that: it would run the person's Python only because a tab opened. So the last result is kept, in `.forge/scores/` (Forge's own folder of the vault, never
// synced to the engine), and drawn again from there; only a Run changes it.

export const SCORE_DIR = '.forge/scores';
export const scoreFileOf = (notePath: string): string => `${SCORE_DIR}/${notePath.replace(/\.md$/, '')}.json`;

/** The engine's score, as every Score drawer takes it; null for any other result of a Run. */
export function scoreOf(result: unknown): Record<string, unknown> | null {
  const r = result as { type?: unknown; content?: unknown } | null;
  return typeof r === 'object' && r !== null && r.type === 'musicxml' && typeof r.content === 'string' ? (r as Record<string, unknown>) : null;
}

/** Where the score stands in a note: before its first source section (0-based line), under the text the person wrote; null when the note has none. */
export function sourceLine(text: string): number | null {
  let fence = false;
  for (const [i, line] of text.split('\n').entries()) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    else if (!fence && /^# (Recipe|Python|Slots|Dependencies)\s*$/.test(line)) return i;
  }
  return null;
}

export interface NoteScore { payload: Record<string, unknown>; folded: boolean }
export interface NoteScoreIo { read(path: string): Promise<string | null>; write(path: string, text: string): Promise<void>; remove(path: string): Promise<void> }
export interface NoteScoreStore {
  /** The note's score as far as it is known now: undefined = not read yet, null = there is none. */
  peek(note: string): NoteScore | null | undefined;
  load(note: string): Promise<void>;
  /** A Run of the note ended with this result: a score replaces the last one (folded as it was), anything else takes it away. */
  ran(note: string, result: unknown): Promise<void>;
  fold(note: string, folded: boolean): Promise<void>;
  renamed(from: string, to: string): Promise<void>;
  removed(note: string): Promise<void>;
  /** Told the note whose score changed; the answer ends it. */
  onChange(fn: (note: string) => void): () => void;
}

export function createNoteScoreStore(io: NoteScoreIo): NoteScoreStore {
  const known = new Map<string, NoteScore | null>(), listeners = new Set<(note: string) => void>();
  const tell = (note: string): void => { for (const fn of [...listeners]) fn(note); };
  const parse = (text: string | null): NoteScore | null => {
    if (text === null) return null;
    try { const j = JSON.parse(text) as { payload?: unknown; folded?: unknown }, payload = scoreOf(j.payload); return payload === null ? null : { payload, folded: j.folded === true }; } catch { return null; }          // a broken file of ours is no score, not an error: the next Run writes it again
  };
  const readKept = async (note: string): Promise<NoteScore | null> => { try { return parse(await io.read(scoreFileOf(note))); } catch { return null; } };
  const keep = async (note: string, s: NoteScore | null): Promise<void> => {
    known.set(note, s); tell(note);
    try { if (s === null) await io.remove(scoreFileOf(note)); else await io.write(scoreFileOf(note), JSON.stringify(s)); } catch (e) { console.error(`Forge: the score of ${note} is shown but could not be kept`, e); }
  };
  const reading = new Map<string, Promise<void>>();          // two tabs of one note read its file once
  const read = async (note: string): Promise<void> => {
    const s = await readKept(note); reading.delete(note); if (known.has(note)) return;          // it was written while the file was read (a rename): that is the newer one
    known.set(note, s); if (s !== null) tell(note);
  };
  const load = (note: string): Promise<void> => {
    if (known.has(note)) return Promise.resolve();
    let r = reading.get(note); if (!r) reading.set(note, r = read(note)); return r;
  };
  return {
    peek: (note) => known.get(note), load,
    async ran(note, result) {
      const payload = scoreOf(result); await load(note); const last = known.get(note) ?? null;
      if (payload !== null) await keep(note, { payload, folded: last?.folded ?? false }); else if (last !== null) await keep(note, null);
    },
    async fold(note, folded) { const s = known.get(note); if (s && s.folded !== folded) await keep(note, { ...s, folded }); },
    async renamed(from, to) { await load(from); const s = known.get(from) ?? null; if (s === null) return; await keep(to, s); await keep(from, null); },
    async removed(note) { await load(note); if (known.get(note)) await keep(note, null); },
    onChange(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}
