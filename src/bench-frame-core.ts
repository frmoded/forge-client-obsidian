// 2026-12-24-1275 (goal g, stage g4) - what a frame of a SCORE-FIRST vault gets on top of its page: one widget sounds at a time, and a Beat Box in the app's dark colours. The pages themselves are not changed (they are music-theory's, sandboxed, the same bytes on the web):
// like the measuring script of frame-measure-core.ts, the text here is added to the copy the frame is built from. Every other vault gets the page as it is (principle P3). Pure: no `obsidian`, no DOM.

const before = (html: string, tag: string): string => { const at = html.toLowerCase().lastIndexOf('</body>'); return at < 0 ? html + tag : html.slice(0, at) + tag + html.slice(at); };

// ---- one widget at a time ----
const SOUND_MARK = '<script data-forge-frame-sound>';
/** What a frame says: true when a run starts to sound, false when it is over; null = not such a message. */
export function parseSoundMessage(data: unknown): boolean | null {
  const v = typeof data === 'object' && data !== null ? (data as { forgeFrameSound?: unknown }).forgeFrameSound : undefined;
  return typeof v === 'boolean' ? v : null;
}
export const stopSoundMessage = (): { forgeFrameStop: true } => ({ forgeFrameStop: true });
/**
 * The script. A RUN is a sound that can be stopped: a note starts while the page's own Stop button can be pressed. A single tapped note is no run (Stop stays grey), so tapping a chord beside a playing beat stops nothing.
 * To stop, it presses the page's own Stop button, so the page's buttons, lit bar and playhead end as they do by hand.
 */
export function frameSoundScript(): string {
  return `(function () {
  var on = false, timer = 0;
  function stops() { return Array.prototype.filter.call(document.querySelectorAll('button'), function (b) { return !b.disabled && b.getClientRects().length > 0 && /^stop$/i.test((b.textContent || '').trim()); }); }
  function tell(v) {
    if (v === on) return; on = v; clearInterval(timer);
    if (v) timer = setInterval(function () { if (stops().length === 0) tell(false); }, 200);
    window.parent.postMessage({ forgeFrameSound: v }, '*');
  }
  function heard() { if (!on) setTimeout(function () { if (stops().length > 0) tell(true); }, 0); }
  ['AudioScheduledSourceNode', 'AudioBufferSourceNode'].forEach(function (name) {
    var P = window[name] && window[name].prototype; if (!P || !Object.prototype.hasOwnProperty.call(P, 'start')) return;
    var start = P.start; P.start = function () { heard(); return start.apply(this, arguments); };
  });
  document.addEventListener('click', function () { if (on && stops().length === 0) tell(false); });
  window.addEventListener('message', function (e) {
    if (e.source !== window.parent || !e.data || e.data.forgeFrameStop !== true) return;
    stops().forEach(function (b) { b.click(); }); tell(false);
  });
})();`;
}
/** The page with the script before its end; twice is once. */
export const withFrameSound = (html: string): string => html.includes(SOUND_MARK) ? html : before(html, `${SOUND_MARK}${frameSoundScript()}</script>`);

// ---- the Beat Box in the dark ----
const BOX_MARK = '<style data-forge-box-theme>';
/** The Beat Box's own colour names -> the theme's variable, in a dark app. The names not here (the snare's tan, the hi-hat's slate, the red of the playhead) are the instruments' own colours and stay. */
export const BOX_DARK: Readonly<Record<string, string>> = {
  '--paper': '--background-primary', '--ink': '--text-normal', '--muted': '--text-muted', '--left': '--text-normal', '--axis': '--text-faint', '--zero': '--text-faint', '--grid': '--background-modifier-border', '--highlight': '--text-highlight-bg',
  '--box-field': '--background-secondary',
};
/** 2026-12-24-1287: the Beat Box's own gold (its --highlight), for a theme without a highlight colour: Obsidian 1.16 reads --text-highlight-bg but no longer sets it. A third of it in the theme's background: its light words read at 4.5 to 1 or more. */
export const BOX_GOLD = '#F8C54B';
/** The rules of the Beat Box in a dark app, with the values `read` gives for the theme's variables (a sandboxed frame cannot see them); '' when the app is light: the page as it is. A variable the theme does not have is left out, but for the lit buttons' gold. */
export function boxThemeCss(dark: boolean, read: (name: string) => string): string {
  if (!dark) return '';
  const vars = Object.entries(BOX_DARK).map(([own, theme]) => [own, read(theme).trim()]).map(([own, v]) => [own, /[;{}<]/.test(v) ? '' : v]).map(([own, v]) => (own === '--highlight' ? `${own}: color-mix(in srgb, ${v === '' ? `${BOX_GOLD} 35%` : `${v} 75%`}, var(--paper));` : v === '' ? '' : `${own}: ${v};`)).filter((rule) => rule !== '').join(' ');          // the lit button's word reads at 4.1 on the plain highlight, over 5 with a quarter of paper in it
  return `:root { color-scheme: dark; ${vars} --right-text: var(--right); }
button, .mini-btn, .step, #timeSig, .rhythm-tools select { background: var(--box-field); }
button.play { color: var(--ink); }
.step.on.accent { box-shadow: inset 0 0 0 2px var(--paper), inset 0 0 0 4px var(--ink); }
svg.circle-svg .dot.rest { fill: var(--box-field); }`;
}
/** The Beat Box page with its theme rules and the listener that changes them when the app's theme does. */
export function withBoxTheme(html: string, css: string): string {
  if (html.includes(BOX_MARK)) return html;
  return before(html, `${BOX_MARK}${css}</style><script data-forge-box-theme-follow>(function () { var s = document.querySelector('style[data-forge-box-theme]'); window.addEventListener('message', function (e) { if (e.source === window.parent && e.data && typeof e.data.forgeBoxTheme === 'string') s.textContent = e.data.forgeBoxTheme; }); })();</script>`);
}
export const boxThemeMessage = (css: string): { forgeBoxTheme: string } => ({ forgeBoxTheme: css });
