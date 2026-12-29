// 2026-12-29-1320a (goal e, stage e6): what the score editor (score_edit.html) may ask of its host, the pure half (no `obsidian` import; tested in src/score-save-export-1320a.test.ts). The page runs in a frame sandboxed with allow-scripts only: it is built again
// when the note is left or the theme changes, and it can start no download. So it asks, with the messages of the state bridge (widget-state-core.ts):
//   { type: 'widget-state', key: 'score', state }     keep this score (null: the page is empty)      { type: 'widget-state-get', key: 'score' }     what did I keep?  -> { type: 'widget-state', key: 'score', state, files: true }
//   { type: 'widget-file', name, body }               save this file                                 -> { type: 'widget-file', name, ok }
// A score is kept IN MEMORY only, for the block it was written in (the note, the page and its settings); nothing is written to the plugin's data. A file is one of two kinds, checked by its name and its first bytes; the host hands it to the app's own save dialog.

export const SCORE_KEY = 'score';
export const WIDGET_FILE = 'widget-file';
/** 32 bars of 64ths on both staves are about 200 KB. */
export const SCORE_MAX_BYTES = 262144;
const FILE_MAX_BYTES = 4 * 1024 * 1024, MOST_SCORES = 50;

export interface ScoreSession { get(scope: string): unknown; set(scope: string, state: unknown): boolean }
/** The scores of this session; the one untouched longest goes when there are more than 50. */
export function createScoreSession(): ScoreSession {
  const map = new Map<string, string>();
  return {
    get: (scope) => { const t = map.get(scope); return t === undefined ? null : JSON.parse(t); },
    set(scope, state) {
      if (state === null) { map.delete(scope); return true; }
      if (typeof state !== 'object' || Array.isArray(state) || (state as { v?: unknown }).v !== 1) return false;
      let text: string; try { text = JSON.stringify(state); } catch { return false; }
      if (text.length > SCORE_MAX_BYTES) return false;
      map.delete(scope); map.set(scope, text); if (map.size > MOST_SCORES) map.delete(map.keys().next().value as string);
      return true;
    },
  };
}
let session = createScoreSession();
export const scoreSession = (): ScoreSession => session;
/** The plugin is unloaded: nothing stays. */
export function forgetScores(): void { session = createScoreSession(); }

export interface WidgetFile { name: string; body: string | Uint8Array; type: string }
/** The file in a frame's message, or null: not such a message, another name or kind, too big, or its first bytes are not those of its kind. */
export function parseWidgetFile(data: unknown): WidgetFile | null {
  try {
    const m = data as { type?: unknown; name?: unknown; body?: unknown } | null;
    if (typeof m !== 'object' || m === null || m.type !== WIDGET_FILE) return null;
    if (m.name === 'score.musicxml') return typeof m.body === 'string' && m.body.length <= FILE_MAX_BYTES && m.body.startsWith('<?xml ') && m.body.includes('<score-partwise ') ? { name: m.name, body: m.body, type: 'application/vnd.recordare.musicxml+xml' } : null;
    if (m.name === 'score.mid') { const b = m.body; return ArrayBuffer.isView(b) && b.byteLength <= FILE_MAX_BYTES && b.byteLength > 14 && String.fromCharCode(...new Uint8Array(b.buffer, b.byteOffset, 4)) === 'MThd' ? { name: m.name, body: new Uint8Array(b.buffer, b.byteOffset, b.byteLength).slice(), type: 'audio/midi' } : null; }
    return null;
  } catch { return null; }   // a hostile getter
}
