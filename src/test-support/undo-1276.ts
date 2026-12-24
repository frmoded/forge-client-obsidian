// 2026-12-24-1276 (goal c, stage c2): the Tune Shifter (tune_shifter.html) draws its staff with the score block, as the other staff pages. The older tests read the page as it was, with its own drawer (the registry, page-undo-registry.ts).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
/** The page's part between its "the page" line and render(), before 1276: the own strip, staff, clef and drawStaff. */
const BEFORE = fs.readFileSync(path.join(HERE, 'tune-shifter-page-before-1276.txt'), 'utf8');
const FROM = "  // The staff's look, its lines, clef, heads and signs are the score block's (2026-12-24-1276)", TO = '  function render() {\n';
/** [what stood there before, what 1276 wrote]. */
const PAIRS: [string, string][] = [
  ['', '  .sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }\n'],
  ['<svg id="staff" role="img" aria-label="Treble staff"></svg>', '<svg id="staff" role="img"></svg>'],
  ['<svg id="strip" role="group"', '<svg id="keyboard" role="group"'],
  ['    drawStaff(placed);\n', '    drawTune(placed);\n'],
  ['  render();\n})();\n</script>', '  render();\n  })();\n})();\n</script>'],
];
/** The page with 1276 taken back, byte for byte (another page comes back as it is). */
export function undo1276(html: string): string {
  const a = html.indexOf(FROM), e = html.indexOf(TO, a); if (a < 0 || e < 0) return html;
  return PAIRS.reduce((h, [was, now]) => h.replace(now, () => was), html.slice(0, a) + BEFORE + html.slice(e));
}
