// 2026-12-20-1219: tests no longer chain this helper: they ask the undo registry (src/test-support/page-undo-registry.ts: undoAll / undoTo / undoThrough). A new step adds one line there.
// 2026-12-19-1216 - the exact inverse of the staff-base change (the score block got base(), the circle core lost ciStaffBase): a page with 1216 taken back is the page as it was at client 0adfe773 / music-theory 0.11.212, byte for byte
// (src/score-base-1216.test.ts pins that with the whole-file SHA-256 of all 13 pages). The older tests that pin a page's bytes from before their own change (1154, 1168, 1179) put this undo FIRST, then their own.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BEFORE_SCORE_VIEW = fs.readFileSync(path.join(HERE, 'score-view-before-1216.txt'), 'utf8');       // the `scale view` block as the pages carried it until 1216 (5,373 B)
const BEFORE_CIRCLE_STAFF = fs.readFileSync(path.join(HERE, 'circle-staff-before-1216.txt'), 'utf8');   // the `circle staff` block with its own ciStaffBase

function swapRegion(html: string, name: string, text: string): string {
  const a = html.indexOf(`  // ==== ${name} BEGIN`), e = html.indexOf(`  // ==== ${name} END`);
  if (a < 0) return html;
  return html.slice(0, a) + text + html.slice(html.indexOf('\n', e));
}
/** The page as it was before 1216: both shared blocks as they were, and every call to base() outside them (they were calls to ciStaffBase) written with the old name. */
export function undo1216(html: string): string {
  return swapRegion(swapRegion(html, 'scale view', BEFORE_SCORE_VIEW), 'circle staff', BEFORE_CIRCLE_STAFF).replace(/\bbase\(\)/g, 'ciStaffBase()');
}
