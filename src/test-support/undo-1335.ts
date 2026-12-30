// 2026-12-30-1335: the piano of the Instruments widget (instruments.html) and the grid of the rhythm box (rhythm_box.html, and rhythm_show.html, which is cut from it) fit their frame, and the score editor (score_edit.html) a callout of 158 px; src/small-fixes-1335.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const MARK = '(1335)', PIANO: [RegExp | string, string][] = [
  [/  \/\* Thirteen to sixteen positions per string do not fit[\s\S]*?\(1335\)\. \*\/\n/, '  /* Thirteen to sixteen positions per string, or two octaves of keys, do not fit a phone at a tappable size, so the\n     board keeps a minimum width (set per instrument) and scrolls sideways there. */\n'],
  ['(a fretboard scrolls sideways below that; the keyboard gets narrower keys) and the widest', '(it scrolls sideways below that) and the widest'],
  ['(a fretboard never goes below `minW`, and the page scrolls sideways there; the keyboard keeps its height there)', '(it never goes below `minW`, and the page scrolls sideways there)'],
  ['w: I.kind === "keys" ? Math.min(w, cw) : w,', 'w: w,'],
  [/    \/\/ 1335: in a column narrower than minW[\s\S]*?(?=    return \{ svg: svg, pts: pts, updateGeometry: function \(\) \{\})/, ''],
  ['updateGeometry: function () {}, fit: fit }', 'updateGeometry: function () {} }'], ['b.svg.style.minWidth = b.fit ? "0" : I.minW + "px";', 'b.svg.style.minWidth = I.minW + "px";'], ['    sc.appendChild(b.svg); if (b.fit) b.fit(sc.clientWidth);\n', '    sc.appendChild(b.svg);\n'],
  ['  window.addEventListener("resize", function () { if (board.fit) board.fit($("scroller").clientWidth); });\n', '  if (LOCKED && curInst === "piano" && held.size && !ASK.example && ASK.held[0] > INSTRUMENTS.piano.low)      // the lowest held key at the left edge, where the keyboard is wider than its frame\n    $("scroller").scrollLeft = board.pts[ASK.held[0]].getBoundingClientRect().left - board.svg.getBoundingClientRect().left;\n'],
];
const SCROLLER = '  .scroller { overflow-x: auto; -webkit-overflow-scrolling: touch; }\n', WRAP = '  .grid-wrap { min-width: 620px; }\n', OLD_ROW = '  .channel-row { display: grid; grid-template-columns: 110px repeat(16, 1fr); gap: 3px; align-items: center; margin-bottom: 2px; }\n', NOTE = '   /* 1335: every step in sight at every width */';
const ROW = '  .channel-row { display: grid; grid-template-columns: 150px repeat(var(--steps), minmax(0, 1fr)); gap: 3px; align-items: center; margin-bottom: 2px; }', MAXW = '  .wrap { max-width: 720px; margin: 0 auto; }\n', TITLE = '  /* 1335: in a narrow frame a row\'s name stands over its steps. */\n';
const NARROW = '  @media (max-width: 560px) { .channel-row { grid-template-columns: repeat(var(--steps), minmax(0, 1fr)); gap: 2px; } .channel-label { grid-column: 1 / -1; } .channel-label .row-pick { flex: 0 1 auto; } }\n';
const BOX: [RegExp | string, string][] = [[MAXW, MAXW + SCROLLER], [`${ROW}${NOTE}\n`, WRAP + OLD_ROW], [TITLE + NARROW, ''], ['      row.style.setProperty("--steps", steps);\n', '      row.style.gridTemplateColumns = "150px repeat(" + steps + ", 1fr)";\n']];
const RESET = '  #bReset:disabled { opacity: 0.45; cursor: default; }\n', OWN = '  .grid-wrap { min-width: 0; } .channel-row { grid-template-columns: 150px repeat(var(--steps), minmax(0, 1fr)); } .scroller { overflow-x: visible; }\n';
const SHOW: [RegExp | string, string][] = [[MAXW, MAXW + SCROLLER], [`${ROW}\n`, WRAP + OLD_ROW], [NARROW, ''], [RESET, RESET + OWN + NARROW]];
const EDIT = /  @media \(max-width: 215px\) \{ \.group [^\n]*\/\* 1335: [^\n]*\n/;          // the score editor (score_edit.html): one rule
/** The page with 1335 taken back, byte for byte (any other page, and a page without it, comes back as it is). */
export function undo1335(html: string): string {
  if (EDIT.test(html)) return html.replace(EDIT, ''); const parts = html.includes(MARK) ? PIANO : html.includes(`${ROW}${NOTE}\n`) ? BOX : html.includes(`${ROW}\n`) && html.includes(RESET) ? SHOW : null; if (!parts) return html;
  let h = html; for (const [now, was] of parts) { const next = h.replace(now, () => was); if (next === h) throw new Error(`undo-1335: not found: ${String(now).slice(0, 60)}`); h = next; } return h;
}
