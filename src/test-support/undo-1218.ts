// 2026-12-20-1219: tests no longer chain this helper: they ask the undo registry (src/test-support/page-undo-registry.ts: undoAll / undoTo / undoThrough). A new step adds one line there.
// 2026-12-19-1218 - the exact inverse of the spelling adoption (the generators put the spelling block into the 25 pages that spell; the scale core, the circle core and the triad ear core call it): a page with 1218 taken back is the page as it was at
// client ea5fb87c / music-theory 5536b068 (0.11.214), byte for byte (src/spelling-adoption-1218.test.ts pins that with the whole-file SHA-256 of all 25 pages). Older tests that pin a page from before their own change put this undo FIRST, then undo1217, undo1216 and the rest.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (n: string): string => fs.readFileSync(path.join(HERE, n), 'utf8');
const BEFORE: Record<string, string> = {
  'scale core': read('scale-core-before-1218.txt'),             // the scale core as the 23 pages carried it (9,914 B)
  'circle core': read('circle-core-before-1218.txt'),           // the circle core as the 16 pages carried it (7,198 B)
  'triad ear core': read('triad-ear-core-before-1218.txt'),     // the triad ear core as the two triad pages carried it
};

function swapRegion(html: string, name: string, text: string): string {
  const a = html.indexOf(`  // ==== ${name} BEGIN`), e = html.indexOf(`  // ==== ${name} END`);
  if (a < 0) return html;
  return html.slice(0, a) + text + html.slice(html.indexOf('\n', e));
}
/** The page as it was before 1218: no spelling block, the three cores as they were, the circle pages' export of CIRCLE_TONICS back, the builder's two accidental helpers under their old names. */
export function undo1218(html: string): string {
  let out = html;
  const a = out.indexOf('  // ==== spelling BEGIN'), e = out.indexOf('  // ==== spelling END');
  if (a >= 0) out = out.slice(0, a) + out.slice(out.indexOf('\n', e) + 1);
  for (const [name, text] of Object.entries(BEFORE)) out = swapRegion(out, name, text);
  return out.replace(/^      ciPc: ciPc,/gm, '      CIRCLE_TONICS: CIRCLE_TONICS, ciPc: ciPc,').replace(/\bspAccText\(a\)/g, 'accText(a)').replace(/\bspAccWords\(a\)/g, 'accWords(a)');
}
