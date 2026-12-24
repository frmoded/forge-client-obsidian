// 2026-12-24-1275 - the app's half of bench-frame-core.ts: who is sounding (one coordinator for the whole plugin: every Beat Box embed, and the widget frames of a score-first vault), and the app's colours for a Beat Box frame. No `obsidian` import: tested in happy-dom.
import { boxThemeCss, boxThemeMessage, parseSoundMessage, stopSoundMessage } from './bench-frame-core.ts';
import { createPlaybackCoordinator } from './rhythm-embed-core.ts';
import { appIsDark } from './widget-iframe-core.ts';

/** One coordinator for the whole plugin: all embeds on a page (and across open panes) share it, so only one is ever sounding. */
export const playback = createPlaybackCoordinator();

const heard = new WeakSet<object>();
let seq = 0;
/** Lets `iframe` (its page carries the sound script) take part: when its run starts, every other widget stops; when another one starts, it is told to stop. One listener per window; a frame is found by the window the message came from, never by what the message says. */
export function followFrameSound(iframe: HTMLIFrameElement): void {
  const doc = iframe.ownerDocument, win = doc.defaultView; if (!win) return;
  iframe.setAttribute('data-forge-sound', `frame-${++seq}`);
  if (heard.has(win)) return;
  heard.add(win);
  win.addEventListener('message', (e: MessageEvent) => {
    const playing = parseSoundMessage(e.data); if (playing === null) return;
    const from = Array.from(doc.querySelectorAll<HTMLIFrameElement>('iframe[data-forge-sound]')).find((f) => f.contentWindow !== null && f.contentWindow === e.source); if (!from) return;
    const id = from.getAttribute('data-forge-sound') as string;
    if (playing) { playback.register(id, () => { from.contentWindow?.postMessage(stopSoundMessage(), '*'); }); playback.setPlaying(id, true); }
    else { playback.setPlaying(id, false); playback.unregister(id); }
    console.info(`[forge-sound] ${id} ${playing ? 'started: every other widget is told to stop' : 'is over'}`);
  });
}

/** The Beat Box's theme rules for the app as it is now. */
export function boxThemeNow(doc: Document): string {
  const body = doc.body, style = doc.defaultView?.getComputedStyle(body);
  return boxThemeCss(appIsDark(doc), (name) => style?.getPropertyValue(name) ?? '');
}
/** Sends a Beat Box frame its colours again whenever the app's theme changes (a change of the `body` class, whatever fires it): the frame is not rebuilt, so nothing the person clicked is lost. Returns the function that stops it. */
export function followBoxTheme(doc: Document, frame: () => HTMLIFrameElement | null): () => void {
  const Observer = (doc.defaultView as unknown as { MutationObserver?: typeof MutationObserver } | null)?.MutationObserver; if (!Observer || !doc.body) return () => {};
  let last = boxThemeNow(doc);
  const observer = new Observer(() => { const css = boxThemeNow(doc); if (css === last) return; last = css; frame()?.contentWindow?.postMessage(boxThemeMessage(css), '*'); });
  observer.observe(doc.body, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}
