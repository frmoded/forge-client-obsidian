// 2026-12-23-1240a: the write-the-scale page stopped showing the held line (src/write-the-scale-held-1240a.test.ts). Older tests read the page as it was: they take this back first (the registry, src/test-support/page-undo-registry.ts).
// Each change is a pair [what 1240a wrote, what stood there before], generated from the diff of music-theory a8a802c against the 1240a build. Any other page comes back as it is.
const PAIRS: [string, string][] = [
  ["  /* 2026-12-23-1236: the bridge inside the page: the piano strip (lit = a placed note, green = the sounding one). 2026-12-23-1240a: the held line is not shown any more. */\n", "  /* 2026-12-23-1236: the bridge inside the page: the piano strip (lit = a placed note, green = the sounding one) and the held line. */\n"],
  ["  .key:focus-visible rect { stroke: var(--accent); stroke-width: 3; }\n", "  .key:focus-visible rect { stroke: var(--accent); stroke-width: 3; }\n  #held { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; color: var(--ink); }\n  .heldline { margin: 4px 0 0; min-height: 18px; font-size: 12px; }\n"],
  ["<div id=\"key-names\" class=\"sr\" aria-hidden=\"true\"></div>\n", "<div id=\"key-names\" class=\"sr\" aria-hidden=\"true\"></div>\n<div class=\"heldline\">Held on the piano: <span id=\"held\"></span></div>\n"],
  ["    $(\"strip\").setAttribute(\"data-held\", JSON.stringify(h));                                                       // 2026-12-23-1240a: not shown to a learner; a relay between widgets could read it here\n", "    $(\"held\").textContent = JSON.stringify(h);\n"],
];
/** The page with 1240a taken back (any other page comes back as it is). */
export function undo1240a(html: string): string {
  if (!html.includes('$("strip").setAttribute("data-held"')) return html;
  let h = html; for (const [now, before] of PAIRS) h = h.split(now).join(before);
  return h;
}
