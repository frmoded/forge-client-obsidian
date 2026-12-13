// 2026-12-13-1147 B: the ONE table of the generated gadgets' SHA-256 that the tests of the circle family read (1140, 1141, circle-of-fifths-gadget, the table's own test). It is gadget-shas.json, written by
// `node scripts/dev/update-gadget-shas.mjs`; a step that moves a gadget on purpose moves THAT file once. `whole` = the committed file, header line included; `minusHeader` = without the generator header line.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type GadgetSha = { whole: string; minusHeader: string };
export const GADGET_SHAS: Record<string, GadgetSha> = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'gadget-shas.json'), 'utf8')).files;
export const CIRCLE_HTML_DIR = 'circle_of_fifths/resources/html/';
export const sha256 = (s: string | Buffer): string => crypto.createHash('sha256').update(s).digest('hex');

/** The pin of one gadget (a path inside a vault, or a circle file's bare name); a gadget that is not in the table is an error, never a skipped check. */
export function gadgetSha(file: string): GadgetSha {
  const key = file.includes('/') ? file : CIRCLE_HTML_DIR + file;
  const got = GADGET_SHAS[key];
  if (!got) throw new Error(`gadget-shas.json has no entry for ${key} (run: node scripts/dev/update-gadget-shas.mjs)`);
  return got;
}
