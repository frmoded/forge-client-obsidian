// 2026-12-22-1229: the early 0 on a drum voice's output gain (csDrumVoice: `out.gain.setValueAtTime(0, Math.max(0, when - 0.001))`, so a start on a whole frame does not click). A test of an earlier step that pins circle_to_score.html byte for byte takes this change back
// first (the registry, src/test-support/page-undo-registry.ts). The pair is [what 1229 wrote, what stood there before: nothing].
const PAIRS: [string, string][] = [
  [`    // 2026-12-22-1229: a GainNode's gain is 1 until an event says otherwise, and a start within float error of a whole frame of the audio clock plays its first samples before the event at \`when\` takes hold (a one-frame click: the hat's noise at about 0.56, the snare's at about 0.88): the 0 a millisecond early is already in force.
    out.gain.setValueAtTime(0, Math.max(0, when - 0.001));
`, ''],
];
/** The page with 1229 taken back (any other page comes back as it is). */
export function undo1229(html: string): string {
  let h = html;
  for (const [now, before] of PAIRS) h = h.includes(now) ? h.split(now).join(before) : h;
  return h;
}
