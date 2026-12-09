// 2026-12-09-1132 - the wiring of the image captions (image-captions-dom.ts): one observer per window (the main window and every popout), reading captions.json through the library lookup (figure-captions-store.ts).
// Thin glue over tested parts; the real thing runs in Obsidian (the driver's install check) and, with Obsidian's own app.css and the DOM it builds for embeds, in scripts/dev/measure-figures-1132.mjs.
import { BUNDLED_VAULT_NAMES } from './bundled-vault-extraction-core.ts';
import { resolveWidgetFile } from './bundled-widget-lookup.ts';
import { CAPTIONS_FILE, createCaptionStore } from './figure-captions-store.ts';
import { startImageCaptions } from './image-captions-dom.ts';

export interface FigureCaptionsHostPlugin {
  register(cb: () => void): void;
  registerEvent?(ref: unknown): void;
  app: {
    vault: { getAbstractFileByPath(path: string): unknown; read(file: unknown): Promise<string> };
    metadataCache?: { getFirstLinkpathDest?(linkpath: string, sourcePath: string): { path: string } | null };
    workspace?: { on(name: string, cb: (...args: any[]) => void): unknown };
  };
}

export function registerFigureCaptions(plugin: FigureCaptionsHostPlugin): void {
  try {
    const store = createCaptionStore(async () => { const r = await resolveWidgetFile(plugin.app as never, CAPTIONS_FILE); return r.ok ? r.html : null; });
    const watch = (doc: Document): void => {
      const stop = startImageCaptions({
        doc,
        captions: () => store.get(),
        libraryNames: BUNDLED_VAULT_NAMES,
        resolve: (link) => { try { return plugin.app.metadataCache?.getFirstLinkpathDest?.(link.replace(/[#?].*$/, ''), '')?.path ?? null; } catch { return null; } },
        active: () => doc.body?.classList.contains('forge-music-edition') === true,
      });
      plugin.register(stop);
    };
    if (typeof document !== 'undefined') watch(document);
    const hook = plugin.app.workspace?.on('window-open', (_w: unknown, win: Window) => { try { watch(win.document); } catch (e) { console.error('[forge-figure-captions] popout window', e); } });
    if (hook !== undefined) plugin.registerEvent?.(hook);
  } catch (e) { console.error('[forge-figure-captions] could not be set up', e); }
}
