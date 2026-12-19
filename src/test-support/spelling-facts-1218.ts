// 2026-12-19-1218 - what a page's SPELLING says, as a table of strings a test can pin before and after the spelling rule moved into the generated pages (step 1b-5 of the score widget).
// `spellingTable` loads a page in happy-dom, runs its script, and asks the page's OWN functions (whichever it has: the scale core's, the circle core's, the triad ear core's) for every name, title and words the pages can show:
// every (letter, accidental) pair, every tonic x scale x form, every sector x spelling, every root x quality. The snippet is the same text for the old pages and the new ones; a function a page does not have is skipped.
// The table is returned as one JSON string per area, so a test compares hashes and says WHICH area moved.
import crypto from 'node:crypto';
import { Window } from 'happy-dom';

import { SPELLING_DUMP } from '../../scripts/dev/spelling-dump-1218.mjs';

export const sha256 = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
// the snippet is shared with the real-Chrome recorder (scripts/dev/measure-spelling-1218.mjs)
const DUMP: string = SPELLING_DUMP;
export interface SpellingTable { areas: Record<string, string[]>; errors: string[] }
export function spellingTable(html: string): SpellingTable {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  let seed = 5; win.__earRandom = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const m = /<script>([\s\S]*?)<\/script>/.exec(html); if (!m) throw new Error('no inline script');
  const tail = m[1].lastIndexOf('})();'); if (tail < 0) throw new Error('the page script does not end with })();');
  win.document.write(html.replace(m[0], '')); win.eval(m[1].slice(0, tail) + DUMP + m[1].slice(tail));
  return { areas: win.__spelling ?? {}, errors };
}
/** One 16-digit hash per area, and the number of strings in it: what a test pins. */
export function spellingFacts(html: string): Record<string, string> {
  const t = spellingTable(html); if (t.errors.length) throw new Error('page errors: ' + t.errors.join(' | '));
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(t.areas)) out[k] = `${v.length}:${sha256(JSON.stringify(v)).slice(0, 16)}`;
  return out;
}
export { DUMP as SPELLING_DUMP };
