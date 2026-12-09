// 2026-12-09-1132 - where the plugin reads captions.json from: the library's root, through the SAME lookup the gadgets use (the vault root in the dev vault, the plugin's own inlined copy, the extracted `<library>/` folder), so a user vault and the dev vault agree.
// Read again when the last read is older than TTL_MS (a driver who edits captions.json sees it in a few seconds without a reload); a failed read is an empty map (no caption), never an error in a note.
import { parseCaptions, type FigureCaption } from './figure-caption-core.ts';

export const CAPTIONS_FILE = 'captions.json';
const TTL_MS = 5000;

export interface CaptionStore { get(): Promise<Map<string, FigureCaption>> }
export function createCaptionStore(read: () => Promise<string | null>, now: () => number = Date.now): CaptionStore {
  let at = -Infinity, held: Promise<Map<string, FigureCaption>> | null = null;
  return {
    get() {
      const t = now();
      if (!held || t - at > TTL_MS) { at = t; held = read().then((text) => (text === null ? new Map() : parseCaptions(text)), () => new Map()); }
      return held;
    },
  };
}
