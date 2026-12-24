// 2026-12-24-1258 (goal a, stage a2): a drum bar between the playground and the Time board, by the clipboard. "Copy bar for the board" writes the open bar's json; "New bar from clipboard" makes the next bars/bar_NNN.md from a json that validateRhythmData takes. Pure: the clipboard, the vault and the
// notices are ports. Used by score-first.ts only, behind the profile's gate (a vault that is not a music vault has neither command).
import { barHits, withBarProvenance } from './bar-provenance-core.ts';
import { listModel } from './list-model-selected.ts';
import { rhythmNoteTemplate } from './new-note-core.ts';
import { formatRhythmJson, readRhythmNote, validateRhythmData, type RhythmData, type Validation } from './rhythm-edit-core.ts';

export const COPY_BAR_COMMAND_ID = 'copy-bar-for-the-board';
export const COPY_BAR_COMMAND_NAME = 'Copy bar for the board';
export const BAR_FROM_CLIPBOARD_COMMAND_ID = 'new-bar-from-clipboard';
export const BAR_FROM_CLIPBOARD_COMMAND_NAME = 'New bar from clipboard';

const why = (e: unknown): string => (e as Error)?.message ?? String(e);

/** The bar in a clipboard's text: the json alone, a fenced json block, or a whole note that holds one (as the board takes them). */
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

export async function copyBarForBoard(ports: { name: string; read(): Promise<string>; write(text: string): Promise<void>; notify(message: string): void }): Promise<void> {
  try {
    const note = readRhythmNote(await ports.read());
    if (note.ok === false) { ports.notify(`${ports.name} is not a drum bar: ${note.message}`); return; }
    await ports.write(formatRhythmJson(note.value.data));
    ports.notify(`Copied ${ports.name}. On the board press "Use a bar", paste it and press "Use".`);
  } catch (e) { console.error('copyBarForBoard failed', e); ports.notify(`${ports.name} was not copied: ${why(e)}`); }
}

export async function newBarFromClipboard(ports: { read(): Promise<string>; create(template: (name: string) => string): Promise<unknown>; notify(message: string): void }): Promise<void> {
  let text: string;
  try { text = await ports.read(); } catch (e) { console.error('newBarFromClipboard failed', e); ports.notify(`No new bar: the clipboard could not be read: ${why(e)}`); return; }
  const bar = clipboardBar(text);
  if (bar.ok === false) { ports.notify(`No new bar: ${bar.message}`); return; }
  await ports.create((name) => barNoteFrom(name, bar.value));
}
