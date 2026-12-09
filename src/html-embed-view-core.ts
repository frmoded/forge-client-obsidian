// Drain 2026-09-29-1030 — pure-core: parse an `html-embed` code-block's
// source into a vault-relative path + iframe height.
//
// Why this exists: forge-client-obsidian is replacing its hard runtime
// dependency on the third-party "Local HTML Embed" community plugin
// (id `local-html-embed`) with a native code-block processor, so all
// five shipped gadget widgets (monochord, piano, guitar, lute, rhythm
// box) render without requiring the user to separately install and
// enable someone else's plugin. This file owns exactly the parsing
// step, kept identical to the third-party plugin's own parsing so
// every existing note's `html-embed` block (vault-relative path on
// line 1, optional height in px on line 2 — confirmed against all
// five shipped widget notes: monochord.md, piano.md, guitar.md,
// lute.md, rhythm box.md, all of which supply both lines) keeps
// working unmodified. Verified directly against the installed
// plugin's actual source (`.obsidian/plugins/local-html-embed/main.js`,
// lines 151-160 as read this drain):
//
//   const lines = source.split('\n').map(l => l.trim()).filter(Boolean);
//   const inputPath = lines[0];
//   const heightLine = lines[1] || '';
//   const heightMatch = heightLine.match(/^(\d+)(px)?$/i);
//   const requestedHeight = heightMatch ? Number(heightMatch[1]) : null;
//   const height = requestedHeight ? `${requestedHeight}px` : '720px';
//
// Deliberately NOT carried over: the third-party plugin's `auto` magic
// path (matches the current note's basename + .html) — none of the
// five shipped widget notes use it, and out-of-scope per this drain's
// prompt ("no existing note needs editing"). If a future note wants
// `auto`, that's a separate, explicit follow-up.

/** The code-block language the native processor registers (html-embed-view.ts) and the stylesheet hides Obsidian's "</>" edit button for (styles.css; pinned in rhythm-embed-chrome.test.ts). */
export const HTML_EMBED_LANGUAGE = 'html-embed';

export interface HtmlEmbedParsed {
  /** Vault-relative path to the target .html file, or null if the
   *  code block's first non-blank line was missing/empty. */
  path: string | null;
  /** Resolved iframe height in px — either the explicit value parsed
   *  from line 2, or DEFAULT_HEIGHT_PX when omitted/unparseable. */
  heightPx: number;
  /** Whether line 2 supplied a valid `<digits>` or `<digits>px`
   *  height. False means heightPx is the default, not a real value. */
  heightWasExplicit: boolean;
  /** 2026-12-09-1131: the OPTIONAL `caption: <text>` line of the block (after the path and the height): the line drawn under this ONE embed in place of the
   *  captions.json line of the gadget file (the title stays). Null when the block has none. */
  caption: string | null;
  /** The plain sentence that says why a `caption:` line cannot be used (empty text, longer than EMBED_CAPTION_MAX), or null. */
  captionError: string | null;
}

/** 2026-12-09-1131: the longest `caption:` an html-embed block takes: the same rule as the forge-scale block's caption (a figure's caption is a short title and ONE line, style guide principle 22). */
export const EMBED_CAPTION_MAX = 120;
const CAPTION_LINE_RE = /^caption:\s*(.*)$/i;

/** Matches the third-party plugin's own fallback height (720px) so
 *  switching processors doesn't change the rendered size of any
 *  existing embed that omits line 2 — though as of this drain, all
 *  five shipped widget notes supply an explicit height, so this
 *  fallback is not currently load-bearing for any of them. */
export const DEFAULT_HEIGHT_PX = 720;

const HEIGHT_LINE_RE = /^(\d+)(px)?$/i;

/** The height rule of an `html-embed` block's second line, exported so the `forge-rhythm` embed (Phase 8) uses the SAME rule rather
 *  than a copy: whole pixels, with an optional `px`. Null when the text is not that. */
export function parseHeightPx(text: string): number | null {
  const m = text.trim().match(HEIGHT_LINE_RE);
  return m ? Number(m[1]) : null;
}

export function parseHtmlEmbedSource(source: string): HtmlEmbedParsed {
  const lines = source
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const path = lines[0] ?? null;
  const heightLine = lines[1] ?? '';
  const heightMatch = heightLine.match(HEIGHT_LINE_RE);

  // 2026-12-09-1131: the first `caption:` line after the path (normally the third line, after the height)
  let caption: string | null = null;
  let captionError: string | null = null;
  for (let i = 1; i < lines.length; i++) {
    const m = CAPTION_LINE_RE.exec(lines[i]);
    if (!m) continue;
    const text = m[1].trim();
    if (text === '') captionError = 'caption must be a short line of text (got nothing).';
    else if (text.length > EMBED_CAPTION_MAX) captionError = `caption is at most ${EMBED_CAPTION_MAX} characters (got ${text.length}).`;
    else caption = text;
    break;
  }

  if (heightMatch) {
    return { path, heightPx: Number(heightMatch[1]), heightWasExplicit: true, caption, captionError };
  }
  return { path, heightPx: DEFAULT_HEIGHT_PX, heightWasExplicit: false, caption, captionError };
}

const CAPTION_BEGIN = '<!-- caption BEGIN -->';
const CAPTION_END = '<!-- caption END -->';
const escapeCaption = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 2026-12-09-1131: the gadget's html with ONE embed's own caption line: the text of the `<div class="l">` line inside the gadget's caption block (the block captions.json
 *  put there) replaced by `caption` (drawn as text, never as markup); the title, the style and everything else are untouched. A gadget with no caption block is returned as it is. */
export function withEmbedCaption(html: string, caption: string): string {
  const a = html.indexOf(CAPTION_BEGIN);
  if (a < 0) return html;
  const e = html.indexOf(CAPTION_END, a);
  if (e < 0) return html;
  const block = html.slice(a, e);
  const m = /(<div class="l">)([\s\S]*?)(<\/div>)/.exec(block);
  if (!m) return html;
  return html.slice(0, a) + block.replace(m[0], () => m[1] + escapeCaption(caption) + m[3]) + html.slice(e);
}
/** The html the embed's frame is built from: the gadget as it is, or with the block's own caption line. A block with two lines gets the gadget byte for byte. */
export const embedHtmlFor = (parsed: Pick<HtmlEmbedParsed, 'caption'>, html: string): string => (parsed.caption ? withEmbedCaption(html, parsed.caption) : html);
