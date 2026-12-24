// 2026-12-24-1258 (goal a, stage a2): a drum bar comes into a music vault by the clipboard: "New bar from clipboard" makes the next bars/bar_NNN.md from a json that validateRhythmData takes. It takes a drum bar only: the json alone, in a fence, or inside a whole note.
// (2026-12-24-1267: "Copy bar for the board" was retired with the Time board's "Use a bar"; combining drums and chords is a prompt in the playground.) Pure: the clipboard, the vault and the
// notices are ports. Used by score-first.ts only, behind the profile's gate (a vault that is not a music vault has no such command).
import { barHits, withBarProvenance } from './bar-provenance-core.ts';
import { listModel } from './list-model-selected.ts';
import { rhythmNoteTemplate } from './new-note-core.ts';
import { validateRhythmData, type RhythmData, type Validation } from './rhythm-edit-core.ts';

export const BAR_FROM_CLIPBOARD_COMMAND_ID = 'new-bar-from-clipboard';
export const BAR_FROM_CLIPBOARD_COMMAND_NAME = 'New bar from clipboard';

const why = (e: unknown): string => (e as Error)?.message ?? String(e);

/** The bar in a clipboard's text: the json alone, a fenced json block, or a whole note that holds one. */
export function clipboardBar(text: string): Validation<RhythmData> {
  if (text.trim() === '') return { ok: false, message: 'the clipboard is empty.' };
  let raw: unknown;
  try { raw = JSON.parse(/```json[ \t]*\r?\n([\s\S]*?)\r?\n```/.exec(text)?.[1] ?? text); } catch { return { ok: false, message: 'the text on the clipboard is not a bar.' }; }
  return validateRhythmData(raw);
}

/** A new bar's note as "New bar" writes it, with this bar in it. */
export function barNoteFrom(name: string, data: RhythmData): string {
  return listModel.withBarLines(withBarProvenance(rhythmNoteTemplate(name, data, barHits(data)), { kind: 'beatbox' }, data), []);
}

export async function newBarFromClipboard(ports: { read(): Promise<string>; create(template: (name: string) => string): Promise<unknown>; notify(message: string): void }): Promise<void> {
  let text: string;
  try { text = await ports.read(); } catch (e) { console.error('newBarFromClipboard failed', e); ports.notify(`No new bar: the clipboard could not be read: ${why(e)}`); return; }
  const bar = clipboardBar(text);
  if (bar.ok === false) { ports.notify(`No new bar: ${bar.message}`); return; }
  await ports.create((name) => barNoteFrom(name, bar.value));
}
