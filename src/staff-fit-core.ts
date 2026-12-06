// 2026-12-06-1119 item 2: when a staff is engraved AGAIN. A staff is engraved for the width its host has when it is drawn (renderStaff: Verovio's page is 2.5 x the host's width at scale 40, so the SVG is as wide as the host and a notehead is
// 11.7 px). A host with no width yet is engraved at Verovio's default page (an SVG 840 px wide), and a pane that is narrowed or widened later shows a staff engraved for another width: the CSS (max-width: 100%) shrinks it, noteheads and all
// (measured: 3.4 px at 246 px wide). The staff is drawn again, for the host's width, when the two differ by more than this fraction.
import { MIN_HOST_WIDTH_PX } from './host-width-core.ts';

export const STAFF_REDRAW_TOLERANCE = 0.1;

/** `drawnPx` is the width the staff's SVG was engraved at (its `width` attribute), `hostPx` the width its host has now. A host that is not laid out (narrower than MIN_HOST_WIDTH_PX) is never drawn for. */
export function staffNeedsRedraw(drawnPx: number, hostPx: number): boolean {
  if (!Number.isFinite(hostPx) || hostPx < MIN_HOST_WIDTH_PX) return false;
  if (!Number.isFinite(drawnPx) || drawnPx <= 0) return true;
  return Math.abs(hostPx - drawnPx) / hostPx > STAFF_REDRAW_TOLERANCE;
}
