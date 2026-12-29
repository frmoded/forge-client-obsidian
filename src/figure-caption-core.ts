// 2026-12-09-1132 (driver R2; style guide 24 extended) - the caption of a gadget, an image or a drawing is drawn by the PAGE, outside the frame, centred under the item: a title and one line in the vault's caption style
// (the gadgets' `.fig-cap .t` 15 px / 600 and `.l` 12 px muted, styles.css `.forge-fig-caption`). The text lives in ONE place per item, `captions.json` at the library's root (key = the vault path of the file, or the path with settings, `page.html#a=1&b` (1318), value { title, line });
// an `html-embed` block's third line `caption: <text>` (1131) replaces the line for that one embed. This REVERSES the decision of 2026-11-19 ("the caption lives inside the figure") and 1129 / 1131 (the caption block baked into the gadget).
// Pure: no Obsidian, no globals beyond the `Document` a caller hands in.

export interface FigureCaption { title: string; line: string }

/** captions.json as a map: every entry with a non-empty title and line; anything else (bad json, a bad entry) is skipped, never thrown. */
export function parseCaptions(text: string): Map<string, FigureCaption> {
  const out = new Map<string, FigureCaption>();
  let j: unknown;
  try { j = JSON.parse(text); } catch { return out; }
  if (typeof j !== 'object' || j === null || Array.isArray(j)) return out;
  for (const [k, v] of Object.entries(j as Record<string, unknown>)) {
    const e = v as { title?: unknown; line?: unknown } | null;
    if (!e || typeof e.title !== 'string' || typeof e.line !== 'string' || e.title.trim() === '' || e.line.trim() === '') continue;
    out.set(k, { title: e.title, line: e.line });
  }
  return out;
}

/** The caption of the file a note's embed points at: the path as written, without a leading `./` or `/`, a `#heading` or a `?query`, URL-decoded, and with one library folder in front removed (`music-theory/` + the key, the way the library is extracted into a vault).
 *  2026-12-29-1318: `hash` = the settings of the block's line (`#instrument=piano&tuning=equal`): a key may name a page together with settings, so that each figure of a merged page has its own title. */
export function captionFor(captions: Map<string, FigureCaption>, path: string, libraryNames: readonly string[], hash = ''): FigureCaption | null {
  let p = path.trim(); if (p === '') return null;
  p = p.replace(/[#?].*$/, '');
  try { p = decodeURIComponent(p); } catch { /* keep the text as written */ }
  p = p.replace(/^\.\//, '').replace(/^\/+/, '');
  const direct = captionWith(captions, p, hash); if (direct) return direct;
  for (const name of libraryNames) {
    if (p.startsWith(`${name}/`)) { const hit = captionWith(captions, p.slice(name.length + 1), hash); if (hit) return hit; }
  }
  return null;
}

/** The settings of a `#a=1&b` as a list, each URL-decoded (one that cannot be decoded stays as written). */
const settingsOf = (hash: string): string[] => hash.replace(/^#/, '').split('&').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
/** 2026-12-29-1318: of the keys `page#settings` whose settings the line has ALL, the one with the most (the first of equals); else the key of the page alone. */
function captionWith(captions: Map<string, FigureCaption>, page: string, hash: string): FigureCaption | null {
  const asked = settingsOf(hash); let best = captions.get(page) ?? null, most = 0;
  if (asked.length > 0) for (const [key, cap] of captions) {
    if (!key.startsWith(`${page}#`)) continue;
    const own = settingsOf(key.slice(page.length)); if (own.length > most && own.every((s) => asked.includes(s))) { best = cap; most = own.length; }
  }
  return best;
}

/** The caption element: `div.forge-fig-caption` holding `div.t` (the title) and `div.l` (the line), both TEXT. `lineOverride` (an embed's own `caption:`; blank = none) replaces the line; with no entry it is drawn alone; nothing to say gives null. */
export function drawFigureCaption(doc: Document, cap: FigureCaption | null, lineOverride: string | null): HTMLElement | null {
  const own = lineOverride !== null && lineOverride.trim() !== '' ? lineOverride.trim() : null;
  const line = own ?? cap?.line ?? null, title = cap?.title ?? null;
  if (line === null && title === null) return null;
  const box = doc.createElement('div'); box.className = 'forge-fig-caption';
  if (title !== null) { const t = doc.createElement('div'); t.className = 't'; t.textContent = title; box.appendChild(t); }
  if (line !== null) { const l = doc.createElement('div'); l.className = 'l'; l.textContent = line; box.appendChild(l); }
  return box;
}
