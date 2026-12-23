// 2026-12-23-1249: the Instrument dropdown of the two triad pages changes the sound (src/triad-voices-1249.test.ts). Older tests read the pages as they were: they take this back first (the registry, src/test-support/page-undo-registry.ts).
// Two pieces were added and nothing was changed: the instrument pages' plucked voice block after the piano voice, and the lines that call it. Any other page comes back as it is.
const CALL = "      // 2026-12-23-1249: the guitar, the mandolin and the lute are plucked, each with its own kind of string; notes plucked together are softer, 1 over the root of their number, as on the instrument pages\n      if (ctx && S.instrument !== \"piano\") pluckedVoice(ctx, pluckedBus(ctx), midiToHz(m), t0 + at, together ? TOGETHER_LEN : NOTE_LEN, 0.8, S.instrument, together ? 1 / Math.sqrt(midis.length) : 1); else\n";
/** The page with 1249 taken back (any other page comes back as it is). */
export function undo1249(html: string): string {
  if (!html.includes(CALL)) return html;
  const a = html.indexOf('  // ==== plucked voice BEGIN'), e = html.indexOf('  // ==== plucked voice END');
  return (html.slice(0, a) + html.slice(html.indexOf('\n', e) + 1)).split(CALL).join('');
}
