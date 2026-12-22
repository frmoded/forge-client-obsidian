// 2026-12-22-1228 - the exact inverse of the circle staff view moving onto the score block (step 3 of the score widget): the block got `signature(sig, label)` and `sigWords(sig)`, the circle staff block (`ciDrawSignature`, scripts/dev/templates/circle/circle-staff-view.js)
// is gone from the six pages that carried it, and the four call sites (the explorer and the with-diminished page, the signature-to-key exercise, triads of a key) call the block. A page with 1228 taken back is the page as it was at client 151b8781 / music-theory 0.11.223, byte for byte
// (src/score-signature-1228.test.ts pins that with the whole-file SHA-256 of all 13 pages). A test of an earlier step that pins a page's bytes takes this change back first (the registry, src/test-support/page-undo-registry.ts).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (n: string): string => fs.readFileSync(path.join(HERE, n), 'utf8');
const BEFORE_SCORE_VIEW = read('score-view-before-1228.txt');         // the `scale view` block as the pages carried it until 1228 (6,696 B)
const BEFORE_CIRCLE_STAFF = read('circle-staff-before-1228.txt');     // the `circle staff` block (ciDrawSignature, 1,329 B), which sat on the line after the scale view's END line
/** [what 1228 wrote, what stood there before]: the call sites. */
const PAIRS: [string, string][] = [
  ['    var sigNow = ciSignature(cur, curAlt);\n    signature(sigNow, "Treble staff: the key signature of " + ciKeyWords(cur, curAlt) + ", " + ciCountWords(cur, curAlt) + (sigNow.length ? ": " + sigWords(sigNow) : ""));', '    ciDrawSignature(cur, curAlt);'],
  ['signature(ciSignature(state.i, state.alt), "Treble staff: a key signature with "', 'ciDrawSignature(state.i, state.alt, "Treble staff: a key signature with "'],
  ['signature(ciSignature(state.key.sector, state.key.alt), "Treble staff: the seven triads of "', 'ciDrawSignature(state.key.sector, state.key.alt, "Treble staff: the seven triads of "'],
];
function swapRegion(html: string, name: string, text: string): string {
  const a = html.indexOf(`  // ==== ${name} BEGIN`), e = html.indexOf(`  // ==== ${name} END`);
  if (a < 0) return html;
  return html.slice(0, a) + text + html.slice(html.indexOf('\n', e));
}
/** The page as it was before 1228: the block without signature(), the circle staff block back after it (the pages that carry the circle core), the call sites as they were. A page without the block comes back as it is. */
export function undo1228(html: string): string {
  if (!html.includes('  // ==== scale view BEGIN') || !html.includes('function signature(sig, label)')) return html;
  let h = swapRegion(html, 'scale view', BEFORE_SCORE_VIEW);
  if (h.includes('  // ==== circle core BEGIN')) { const nl = h.indexOf('\n', h.indexOf('  // ==== scale view END')); h = h.slice(0, nl) + '\n' + BEFORE_CIRCLE_STAFF + h.slice(nl); }
  for (const [now, before] of PAIRS) h = h.includes(now) ? h.split(now).join(before) : h;
  return h;
}
