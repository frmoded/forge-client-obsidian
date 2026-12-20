// 2026-12-20-1219: tests no longer chain this helper: they ask the undo registry (src/test-support/page-undo-registry.ts: undoAll / undoTo / undoThrough). A new step adds one line there.
// 2026-12-18-1185: the five progression wheel pages draw their move arrows as curves that keep clear of every key name and count (progression-arrows-1185.test.ts). The older tests that pin those pages byte for byte, or by a transcript of every arrow's attributes, pin the page as it was
// BEFORE 1185; they take this change back first (and 1183's, src/test-support/wheel-names-1183.ts), so what they pin is unchanged and the new arrows are pinned by 1185's own tests. The region 1185 replaced runs from its own comment to the next function, `placeMark`; the text it replaced
// (arrowTip and drawArrows as the pages had them) is kept in wheel-arrows-before-1185.txt, taken from the pages of music-theory 0b88d63.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const START = '  /** 2026-12-18-1185 (CCQA on d2a4bc43, 2e:';
const END = '  function placeMark(g, p) {';
const OLD = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'wheel-arrows-before-1185.txt'), 'utf8');
/** The page with 1185 taken back (a page without the change comes back as it is). */
export function undo1185(html: string): string {
  const a = html.indexOf(START), b = html.indexOf(END);
  return a >= 0 && b > a ? html.slice(0, a) + OLD + html.slice(b) : html;
}
/** The page with the arrow region cut out (to hash everything else on it). */
export function withoutArrowRegion(html: string): string {
  const a = html.indexOf(START), b = html.indexOf(END);
  return a >= 0 && b > a ? html.slice(0, a) + html.slice(b) : html;
}
