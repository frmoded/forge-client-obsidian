// 2026-12-20-1219: tests no longer chain this helper: they ask the undo registry (src/test-support/page-undo-registry.ts: undoAll / undoTo / undoThrough). A new step adds one line there.
// 2026-12-19-1217 - the exact inverse of the heads change (the score block got heads(); the triad builder's head loop and the chord loop of triads of a key became calls to it): a page with 1217 taken back is the page as it was at
// client 24a19d10 / music-theory 0.11.213, byte for byte (src/score-heads-1217.test.ts pins that with the whole-file SHA-256 of all 13 pages). Older tests that pin a page from before their own change put this undo FIRST, then undo1216 and the rest.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (n: string): string => fs.readFileSync(path.join(HERE, n), 'utf8');
const BEFORE_SCORE_VIEW = read('score-view-before-1217.txt');           // the `scale view` block as the pages carried it until 1217 (5,603 B)
const BUILDER_LOOP = read('triad-builder-loop-before-1217.txt');        // the builder's own head loop
const CHORD_LOOP = read('triad-chord-loop-before-1217.txt');            // triads of a key's own head loop
export const NEW_BUILDER_CALL = '    heads(notes, midis, x, staff, "head" + (state.phase === "answered" ? (shown ? " shown" : " right") : ""), true);';
export const NEW_CHORD_X = '      var x = chordX(d, sigCount);';
export const NEW_CHORD_CALL = '      heads(t.notes, t.midis, x, g, "head", false);';
const OLD_CHORD_X = '      var x = chordX(d, sigCount), mids = t.midis.map(function (mm, i) { return yOf(staffPos(mm, t.notes[i])); });';

function swapRegion(html: string, name: string, text: string): string {
  const a = html.indexOf(`  // ==== ${name} BEGIN`), e = html.indexOf(`  // ==== ${name} END`);
  if (a < 0) return html;
  return html.slice(0, a) + text + html.slice(html.indexOf('\n', e));
}
/** The page as it was before 1217: the block without heads(), and the two triad pages with their own loops. */
export function undo1217(html: string): string {
  return swapRegion(html, 'scale view', BEFORE_SCORE_VIEW).replace(NEW_BUILDER_CALL, () => BUILDER_LOOP).replace(NEW_CHORD_X, () => OLD_CHORD_X).replace(NEW_CHORD_CALL, () => CHORD_LOOP);
}
