// 2026-12-29-1320e (goal h, stage h6): the entry of the SLIM plugin "Music widgets" (id `music-widgets`), built by scripts/build-widgets.mjs. It draws the `html-embed` blocks and the captions under pictures with the very modules the full client uses, and registers nothing else:
// no panel, ribbon icon, status text, command or setting, no engine and no bundled notes (the pages are read from the vault they stand in). The full client (src/main.ts) does not import this file.
import { Plugin } from 'obsidian';
import { applyMusicEditionClass } from './edition-body-class-core.ts';
import { registerFigureCaptions } from './figure-captions-view.ts';
import { registerHtmlEmbedProcessor } from './html-embed-view.ts';

const FULL_CLIENT = 'forge-actions';

export default class MusicWidgetsPlugin extends Plugin {
  onload(): void {
    // The full client draws the same blocks: with both on, this one stands aside (two would draw each picture's caption twice).
    const on = (this.app as unknown as { plugins?: { enabledPlugins?: Set<string> } }).plugins?.enabledPlugins;
    if (on?.has(FULL_CLIENT)) { console.warn('[music-widgets] Forge Actions is on in this vault and draws the widgets; this plugin does nothing until that one is off and Obsidian is reloaded.'); return; }
    applyMusicEditionClass(document, this);          // the renderer's rules in styles.css are scoped to this class
    this.registerEvent(this.app.workspace.on('window-open', (_w, win) => { applyMusicEditionClass(win.document, this); }));
    registerHtmlEmbedProcessor(this);
    registerFigureCaptions(this);
  }
}
