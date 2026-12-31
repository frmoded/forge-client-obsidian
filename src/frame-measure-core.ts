// 2026-12-09-1132 (style guide 26: "no dead white space under a widget") - the frame follows its content. The PLUGIN puts one small script at the end of a gadget's document when it builds the frame (widget-iframe-core.ts;
// the gadget files are not edited: the 53 of them have no one shared head to carry it); the script posts the box that holds what the page draws, `{ forgeFrameBox: 1, l, r, b, vw }` (left and right edge of the content, its bottom edge,
// the frame's own width), to the page that holds the frame, now and whenever the page's size, nodes or styles change. The page (frame-measure-host.ts) takes it ONLY from its own frame's window, and sets the height, and the width when the
// content is narrower than the column (the frame is then centred by the stylesheet). An older client never reads the message: the frame keeps the number of the `html-embed` block.
// Pure: no Obsidian, no globals; tested without a browser (figure-caption-core-1132.test.ts) and in real Chrome (scripts/dev/measure-figures-1132.mjs).

export const FRAME_BOX_KEY = 'forgeFrameBox';
/** The smallest and the largest frame the page will set from a message (a runaway page cannot make a 3 px frame or a 9 km one). */
export const FRAME_MIN_HEIGHT = 40, FRAME_MAX_HEIGHT = 4000;
/** A few pixels under the lowest thing the page draws: a focus ring or a shadow is not clipped. */
const BOTTOM_PAD = 4;
/** The margin the page keeps each side of a content narrower than the column, at most (a gadget that centres itself has more: the frame keeps this much of it). */
const SIDE_PAD_MAX = 12;
/** Content within this many pixels of the column counts as filling it (the frame stays at the column's width). */
const FILL_SLACK = 8;

export interface FrameBox { l: number; r: number; b: number; vw: number }

/** The box message of a frame, or null when `data` is anything else (another message, a malformed one, a number out of range). */
export function parseFrameMessage(data: unknown): FrameBox | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d[FRAME_BOX_KEY] !== 1) return null;
  const { l, r, b, vw } = d;
  if (![l, r, b, vw].every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  const [L, R, B, VW] = [l, r, b, vw] as number[];
  if (B < 0 || B > 1e6 || R < L || VW < 0 || VW > 1e5 || L < -1e5 || R > 1e5) return null;
  return { l: L, r: R, b: B, vw: VW };
}

/** What the frame should be for this box in a column `columnW` px wide: its height (the content's bottom edge and a few pixels, between the floor and the ceiling), and its width when the content is narrower than the column (else null: the column's width). */
export function frameSize(box: FrameBox, columnW: number): { heightPx: number; widthPx: number | null } {
  const heightPx = Math.min(FRAME_MAX_HEIGHT, Math.max(FRAME_MIN_HEIGHT, Math.ceil(box.b) + BOTTOM_PAD));
  const content = box.r - box.l, pad = Math.max(0, Math.min(box.l, SIDE_PAD_MAX));
  const want = Math.ceil(content + 2 * pad);
  const widthPx = want + FILL_SLACK <= columnW ? want : null;
  return { heightPx, widthPx };
}

/** 2026-12-14-1150 A: a wrapper pinned at `pinnedPx` is STALE once the column has grown past it by more than the fill slack: the frame inside it cannot see the wider column, so it never measures again at the wider width (a box measured while the column was narrow pinned it narrow for good). Null (no pin) is never stale. */
export function pinIsStale(pinnedPx: number | null, columnW: number): boolean {
  return pinnedPx !== null && columnW > pinnedPx + FILL_SLACK;
}

/** 2026-12-14-1150 A: a box says what the page draws at the frame width it was measured at (`vw`). It may decide the WIDTH of the wrapper only while the frame still has that width (within 2 px of rounding): a box that arrives after the frame was resized is stale (a fresh one follows, the page posts again on every resize) and sets the height only. A frame with no width (detached, not laid out: 0) is not judged. */
export function boxIsCurrent(box: FrameBox, frameW: number): boolean {
  return !(frameW > 0) || Math.abs(box.vw - frameW) <= 2;
}

/** The script text (an IIFE) that posts the box. Idempotent in a page (a second copy does nothing). */
export function frameMeasureScript(): string {
  return `(function () {
  if (window.__forgeFrameBox) return; window.__forgeFrameBox = 1;
  var last = '', queued = false;
  // 2026-12-10-1143: a box of 2 px or less that clips what it holds (the gadgets' .sr: 1 px, overflow hidden, clip) draws none of it: everything inside is skipped. Before,
  // only the box itself was, and its spans kept their text's width (the free progression gadget's hidden mark names at x = 1919..2033 made its frame the column's width).
  function clips(cs) { return (!!cs.overflow && cs.overflow !== 'visible') || (!!cs.overflowX && cs.overflowX !== 'visible') || (!!cs.overflowY && cs.overflowY !== 'visible') || (!!cs.clip && cs.clip !== 'auto') || (!!cs.clipPath && cs.clipPath !== 'none'); }
  function box() {
    var L = 1e9, R = -1e9, B = 0, els = document.body ? document.body.querySelectorAll('*') : [], hiders = [], rolled = [];
    for (var i = 0; i < els.length; i++) {
      var e = els[i], tag = e.tagName; if (/^(SCRIPT|STYLE|LINK|META|TEMPLATE|NOSCRIPT)$/.test(tag)) continue;
      if (e.closest && e.closest('svg') && String(tag).toLowerCase() !== 'svg') continue;
      var inside = false; for (var k = 0; k < hiders.length; k++) if (hiders[k].contains(e)) { inside = true; break; } if (inside) continue;
      var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
      var r = e.getBoundingClientRect(); if (r.width <= 2 || r.height <= 2) { if (clips(cs)) hiders.push(e); continue; }
      // 2026-12-30-1339: what lies in a box that is scrolled sideways counts as if the box stood at its left edge: the frame's width may not depend on where the box stands (the score editor's enlarged paper stood 120 px to the right, so its frame stayed 120 px too narrow)
      var dx = 0; for (var q = 0; q < rolled.length; q++) if (rolled[q].contains(e)) dx += rolled[q].scrollLeft; if (e.scrollLeft > 0) rolled.push(e);
      if (r.left + dx < L) L = r.left + dx; if (r.right + dx > R) R = r.right + dx; if (r.bottom > B) B = r.bottom;
    }
    if (L > R) { L = 0; R = document.documentElement.clientWidth || 0; B = 0; }
    return { l: Math.max(0, Math.round(L)), r: Math.round(R), b: Math.ceil(B), vw: document.documentElement.clientWidth || Math.round(R) };
  }
  function post() {
    queued = false; var b = box(), key = [b.l, b.r, b.b, b.vw].join(',');
    if (key === last) return; last = key;
    // the frame is as tall as the content: whatever lies below it is only the page's own padding, so the document does not scroll (no scrollbar for 20 px of padding)
    document.documentElement.style.overflowY = 'hidden';
    try { window.parent.postMessage({ ${FRAME_BOX_KEY}: 1, l: b.l, r: b.r, b: b.b, vw: b.vw }, '*'); } catch (x) { /* no parent */ }
  }
  function schedule() { if (queued) return; queued = true; (window.requestAnimationFrame || setTimeout)(post); }
  window.addEventListener('load', schedule); window.addEventListener('resize', schedule);
  try { new ResizeObserver(schedule).observe(document.body); } catch (x) { /* no ResizeObserver */ }
  try { new MutationObserver(schedule).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true }); } catch (x) { /* no MutationObserver */ }
  schedule();
})();`;
}

const MARK = '<script data-forge-frame-measure>';
/** The gadget's text with the measuring script before its last </body> (at the end when it has none). Once: a text that carries it is returned as it is. Removing the script gives back the text byte for byte. */
export function withFrameMeasure(html: string): string {
  if (html.includes(MARK)) return html;
  const tag = `${MARK}${frameMeasureScript()}</script>`;
  const at = html.toLowerCase().lastIndexOf('</body>');
  return at < 0 ? html + tag : html.slice(0, at) + tag + html.slice(at);
}
