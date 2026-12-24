// 2026-12-24-1282: eleven pages that draw no staff lost the shared head's rule for the lines of a staff (withoutDeadStaffRule in scripts/dev/gadget-template-core.mjs). Older tests read the page as it was: this puts the line back (the registry, page-undo-registry.ts).
import { STAFF_LINE_RULE } from '../../scripts/dev/gadget-template-core.mjs';

/** The line stood between these two, in every page with the shared head. */
const ABOVE = '  .key text { pointer-events: none; fill: var(--ink); font-size: 9px; }\n', BELOW = '  .head { fill: #fff; stroke: var(--ink); stroke-width: 1.4; }\n';
/** The page with 1282 taken back, byte for byte (a page that kept the line comes back as it is). */
export function undo1282(html: string): string { return html.replace(ABOVE + BELOW, () => ABOVE + STAFF_LINE_RULE + BELOW); }
