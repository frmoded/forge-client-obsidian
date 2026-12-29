// 2026-12-29-1320c: the locked score (score_show.html) has a line that moves over the score while it plays, and Play is Stop meanwhile (scripts/dev/templates/score-engrave.js, score-show.template.html; src/score-playback-1320c.test.ts). What it draws is the same.
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts), made from the two pages by a script.
/** [what 1320c wrote, what stood there before], from the end of the page to its start. */
const PARTS: [RegExp | string, string][] = [
  [");\n    last = null; now = { at: 0, t: t0 - 0.05 }; $(\"play\").textContent = \"■ Stop\"; draw(); if (!window.__schedule) run(", ""],
  ["now = p.at < all.end ? { at: p.at, t: t0 - 0.05 + p.at * unit } : null; if (!now) $(\"play\").textContent = \"▶ Play\"; ", ""],
  ["; }\n    if (now) { last = now.at; now = null; sounding = []; draw(); $(\"play\").textContent = \"▶ Play\"; return", ""],
  ["); sweep(", ""],
  ["{ drawn =", "{"],
  [/\/\/ 1320c: the line that moves over a sco[\s\S]*?ep\(\); requestAnimationFrame\(run\); \} \}\n  /, ""],
  [", now = null, last = null;          // now: { at, t } while a score plays: its last step and the time of it; last: where it was stopped", ";"],
  [/\n    \/\/ Where a time stands \(32nds from [\s\S]*?ttribute\("y2", p\.bottom\); return turned;/, ""],
  [", size = 32 * score.time.n / score.time.d, out;\n    out =", ";\n    return"],
  [" row.g = g; row.stretch = stretch;", ""],
  ["; } #playhead { stroke: var(--accent); stroke-width: 2; opacity: 0.8", ""],
];
/** The locked score with 1320c taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1320c(html: string): string {
  if (!html.includes('function playhead(') || html.includes('score editor core BEGIN')) return html;
  let h = html;
  for (const [now, before] of PARTS) { const next = h.replace(now, () => before); if (next === h) throw new Error(`undo-1320c: not found: ${String(now).slice(0, 60)}`); h = next; }
  return h;
}
