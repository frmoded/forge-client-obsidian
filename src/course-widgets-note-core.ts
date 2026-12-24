// 2026-12-24-1284 - is this note one of the course's `widgets/` notes, which show many widgets on one page? There, starting one widget stops the others (bench-frame-core.ts, 1275). The teaching notes keep playing together, and so does every other vault. Pure: no `obsidian`.
import { isSourceVault } from './source-vault-core.ts';

export const WIDGETS_FOLDER = 'widgets/';
const COURSE = new Set(['music-theory']);

/** `notePath` counts from the vault's root. The course's vault is the one whose forge.toml says `name = "music-theory"`; a copy of the course inside another vault is not. Never throws: a forge.toml that cannot be read is "no". */
export async function isCourseWidgetsNote(adapter: { exists(path: string): Promise<boolean>; read(path: string): Promise<string> }, notePath: string): Promise<boolean> {
  if (!notePath.startsWith(WIDGETS_FOLDER)) return false;
  try { return (await adapter.exists('forge.toml')) && isSourceVault(await adapter.read('forge.toml'), COURSE) !== null; } catch { return false; }
}
