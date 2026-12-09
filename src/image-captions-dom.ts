// 2026-12-09-1132 (driver R2, style guide 24 extended): an image or an .svg embedded in a note (`![[...]]`, Reading view and Live Preview) has its caption drawn under it by the PAGE, outside the picture, centred: a `div.forge-fig-caption` child of the
// embed element, from captions.json (key = the vault path of the file). The picture itself is never edited. Obsidian builds the embed element in both views (a `span` in Reading view, a `div` in Live Preview) and rebuilds it when it redraws
// the line: one observer on the document puts the caption back whenever an embed has none. Music edition only; nothing in a vault without captions.json.
// No `obsidian` import: the plugin hands in what it can do (the captions, the path an embed points at).
import { captionFor, drawFigureCaption, type FigureCaption } from './figure-caption-core.ts';

export interface ImageCaptionDeps {
  doc: Document;
  captions(): Promise<Map<string, FigureCaption>>;
  libraryNames: readonly string[];
  /** The vault path of the file the embed's `src` (the link text) names, when the vault can say; null otherwise (the link text is tried as written). */
  resolve?(linkText: string): string | null;
  /** True while the music edition runs (body class): nothing is drawn otherwise. */
  active(): boolean;
}

export const IMAGE_EMBED_SELECTOR = ':is(.markdown-source-view, .markdown-preview-view, .markdown-reading-view) :is(.internal-embed.image-embed, .image-embed)';
const IN_POPOVER = '.popover, .modal';

/** Put the caption under every note-embedded image that has an entry and no caption yet. Returns how many were added. */
export async function captionImageEmbeds(root: ParentNode, deps: ImageCaptionDeps): Promise<number> {
  if (!deps.active()) return 0;
  const embeds = Array.from(root.querySelectorAll<HTMLElement>(IMAGE_EMBED_SELECTOR)).filter((e) => !e.querySelector(':scope > .forge-fig-caption') && !e.closest(IN_POPOVER));
  if (embeds.length === 0) return 0;
  const captions = await deps.captions(); if (captions.size === 0) return 0;
  let added = 0;
  for (const e of embeds) {
    if (e.querySelector(':scope > .forge-fig-caption')) continue;
    const src = e.getAttribute('src') ?? ''; if (src === '') continue;
    const cap = captionFor(captions, deps.resolve?.(src) ?? src, deps.libraryNames) ?? captionFor(captions, src, deps.libraryNames);
    const node = drawFigureCaption(deps.doc, cap, null); if (!node) continue;
    e.appendChild(node); e.classList.add('forge-has-fig-caption'); added++;
  }
  return added;
}

/** Watch the document: an embed that appears (or is redrawn) gets its caption. One animation frame after a change, one pass. Returns the stopper. */
export function startImageCaptions(deps: ImageCaptionDeps, env: { Observer?: typeof MutationObserver; raf?: (f: () => void) => unknown } = {}): () => void {
  const Observer = env.Observer ?? (typeof MutationObserver === 'undefined' ? undefined : MutationObserver);
  const raf = env.raf ?? ((f: () => void) => setTimeout(f, 16));
  if (!Observer || !deps.doc.body) return () => {};
  let queued = false, stopped = false;
  const pass = (): void => { queued = false; if (stopped) return; void captionImageEmbeds(deps.doc.body, deps).catch((e) => console.error('[forge-figure-captions] pass failed', e)); };
  const schedule = (): void => { if (queued || stopped) return; queued = true; raf(pass); };
  const observer = new Observer(schedule); observer.observe(deps.doc.body, { subtree: true, childList: true });
  schedule();
  return () => { stopped = true; observer.disconnect(); };
}
