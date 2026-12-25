// 2026-12-25-1302: the staff is sized again when its frame changes its width, and a drawing that is wider than its frame shows its scrollbar (src/staff-refit-1302.test.ts, src/scroll-cue-1302.test.ts). Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1302 wrote, what stood there before], by the piece that says which pages have the group. */
const PARTS: [string, string][][] = [
  // the score block of every page that has it
  [
    ["  // fitStaff() (1302): that size for the width the staff has now, always from the look's own numbers. True: it is another size, so the page has to draw again. The page does so when its frame gets its first width, or another one. A page that gave its staff a size of its own keeps it: then the size is not the one set here.\n  var SIZES = {}, FIT = null; Object.keys(STYLE).forEach(function (n) { SIZES[n] = STYLE[n]; });\n  function fitStaff() {\n    var w = staff.getBoundingClientRect().width, half = Math.min(SIZES.half, +(SIZES.px / 8 * ST.width / (w || ST.width)).toFixed(2));\n    if (!SIZES.px || FIT && (ST.half !== FIT.at || !w || half === FIT.half)) return false;\n    Object.keys(SIZES).forEach(function (n) { STYLE[n] = SIZES[n]; }); sizeStaff(half); FIT = { half: half, at: ST.half }; if ($(\"rings\")) $(\"rings\").remove();          // the rings (head() below) are outlines at the old size\n    staff.setAttribute(\"viewBox\", \"0 0 \" + ST.width + \" \" + ST.height); return true;\n  }\n  if (!fitStaff()) staff.setAttribute(\"viewBox\", \"0 0 \" + ST.width + \" \" + ST.height);\n  window.addEventListener(\"resize\", function () { if (fitStaff()) (typeof render === \"function\" ? render : draw)(); });\n", "  if (STYLE.px) sizeStaff(Math.min(STYLE.half, +(STYLE.px / 8 * ST.width / (staff.getBoundingClientRect().width || ST.width)).toFixed(2)));\n  staff.setAttribute(\"viewBox\", \"0 0 \" + ST.width + \" \" + ST.height);\n"],
    ["A page whose look has px is sized by the width its staff has:", "A page whose look has px is sized here, once, by the width its staff has:"],
  ],
  // the engraver: the locked score and the score editor
  [
    ["if (most > W) { sizeStaff(ST.half * W / most); if (FIT) FIT = { half: 0, at: ST.half };", "if (most > W) { sizeStaff(ST.half * W / most);"],
  ],
  // the score editor
  [
    ["  function draw() {\n    var shown = edShown(state); fitStaff(); engrave(", "  // The staff is sized before every drawing, not once: the frame can change its width, and a bar that was too full (engrave makes the drawing smaller for it) can get room again.\n  function size() { if (HALF) sizeStaff(Math.min(HALF, +(STYLE.px / 8 * ST.width / (staff.getBoundingClientRect().width || ST.width)).toFixed(2))); }\n  function draw() {\n    var shown = edShown(state); size(); engrave("],
    [", sheet = $(\"sheet\");", ", sheet = $(\"sheet\"), HALF = STYLE.px ? 4.4 : 0;"],
    ["  draw(); say(\"\");\n})();", "  var wide = 0; window.addEventListener(\"resize\", function () { var w = Math.round(staff.getBoundingClientRect().width); if (w !== wide) { wide = w; draw(); } });\n  draw(); say(\"\");\n})();"],
  ],
  // the interval widget: the Shift tab's list of tunes
  [
    ["margin-left:0;max-width:min(290px,100%)", "margin-left:0;max-width:290px"],
  ],
  // the keyboards and fretboards that scroll
  [
    ["  .scroller::-webkit-scrollbar { height: 8px; } .scroller::-webkit-scrollbar-thumb { background: var(--axis); border-radius: 4px; }          /* 1302: where the drawing is wider than its frame, the scrollbar is always in sight */\n", ""],
  ],
];
/** The page with 1302 taken back, byte for byte (a page without it comes back as it is). */
export function undo1302(html: string): string {
  let h = html; for (const part of PARTS) if (html.includes(part[0]![0])) for (const [now, before] of part) { if (h.split(now).length !== 2) throw new Error(`undo 1302: not found once: ${now.slice(0, 60)}`); h = h.replace(now, () => before); }
  return h;
}
