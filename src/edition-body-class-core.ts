// 2026-12-07-1124: the music edition marks Obsidian's `body` with ONE class, so a stylesheet rule can be scoped to "where the music edition runs" without a build-time stylesheet per edition (styles.css is one file for both). The lean edition never calls this,
// so a rule that starts `body.forge-music-edition` can never match there. No `obsidian` import: the plugin and the document are passed in.
export const MUSIC_EDITION_BODY_CLASS = 'forge-music-edition';

type BodyHolder = { body?: { classList: { add(c: string): void; remove(c: string): void } } | null };

/** Put the class on this document's body now, and take it off when the plugin unloads. A window without a body (or no window) is left alone. */
export function applyMusicEditionClass(doc: BodyHolder | undefined, plugin: { register(cb: () => void): void }): void {
  const body = doc?.body; if (!body) return;
  body.classList.add(MUSIC_EDITION_BODY_CLASS);
  plugin.register(() => { body.classList.remove(MUSIC_EDITION_BODY_CLASS); });
}
