// 2026-12-18-1189 (Forge removal, step 3a) — the notes step 3b removes from the music-theory vault, and the verbatim fixtures that keep the tests that read them as real data running.
// The list is scripts/removed-notes.txt (`music-theory/<path>.md`, 32 lines); the fixtures mirror it under test/fixtures/removed-notes/<same path>. Plain ESM so the .mjs gates and the .ts tests share it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LIST_FILE = path.join(ROOT, 'scripts', 'removed-notes.txt');
export const FIXTURES = path.join(ROOT, 'test', 'fixtures', 'removed-notes');

/** The listed notes, `<vault>/<path inside the vault>.md`, in file order. `#` lines and blanks are skipped; a duplicate or a line that is not `<vault>/<path>.md` THROWS. */
export function removedNotes() {
  const out = [];
  for (const [i, raw] of fs.readFileSync(LIST_FILE, 'utf8').split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    if (!/^[^/]+\/.+\.md$/.test(line)) throw new Error(`removed-notes.txt line ${i + 1}: "${line}" is not <vault>/<path>.md`);
    if (out.includes(line)) throw new Error(`removed-notes.txt line ${i + 1}: "${line}" is listed twice`);
    out.push(line);
  }
  return out;
}

/** The verbatim text of a listed note's fixture (`rel` = `<vault>/<path>.md`). */
export function fixtureText(rel) { return fs.readFileSync(path.join(FIXTURES, rel), 'utf8'); }

/** The fixture notes of ONE vault that the vault directory `vaultDir` does not carry (they have left the bundle): `[{ rel (inside the vault), file (the fixture) }]`, sorted by rel.
 *  While a note is still in the bundle its bundled copy is the one audited, so nothing is counted twice; once it is gone the fixture stands in for it. */
export function absentFixtureNotes(vaultName, vaultDir) {
  return removedNotes()
    .filter((r) => r.startsWith(`${vaultName}/`))
    .map((r) => r.slice(vaultName.length + 1))
    .filter((rel) => !fs.existsSync(path.join(vaultDir, rel)))
    .sort()
    .map((rel) => ({ rel, file: path.join(FIXTURES, vaultName, rel) }));
}

/** The required read-only notes (`<vault>/<path>.md`) that are really missing: absent (per `isPresent`) and NOT a note that left the bundle on purpose (`removed`, a Set). A typo is still caught. */
export function missingRequired(required, isPresent, removed) {
  return required.filter((r) => !isPresent(r) && !removed.has(r));
}
