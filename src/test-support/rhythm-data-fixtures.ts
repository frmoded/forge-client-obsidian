// 2026-12-24-1290 (h3 step 1): the eight pattern notes of music-theory's rhythm_data/ as fixtures, exact copies (test/fixtures/removed-notes/, pinned equal to the shipped note while it ships by scripts/removed-notes-fixtures.test.mjs). The tests read these, so they go on, all of them, when the notes leave the vault.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RHYTHM_DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../test/fixtures/removed-notes/music-theory/rhythm_data');
/** `rhythm_pattern_tresillo` → its text. A name that is not there THROWS: no test may pass by skipping it. */
export const rhythmDataNote = (name: string): string => fs.readFileSync(path.join(RHYTHM_DATA_DIR, `${name}.md`), 'utf8');
/** The eight names, `rhythm_pattern_…`, in order. */
export const patternNotes = (): string[] => fs.readdirSync(RHYTHM_DATA_DIR).filter((f) => /^rhythm_pattern_.*\.md$/.test(f)).map((f) => f.slice(0, -3)).sort();
