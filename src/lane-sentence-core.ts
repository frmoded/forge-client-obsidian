// 2026-12-24-1281 (goal a, stage a3): THE SENTENCE MAKES THE SCORE. In a music vault a note whose Description is exactly
//   Make a score of [[lane_001]] with [[bar_001]] as the drums, four times.        or        Make a score of [[lane_001]].
// gets its Recipe from this file: no model and no service. The Recipe calls the engine's own chord_lane_to_stream (1272), which plays a chord lane (1280) over one drum bar at the lane's tempo. Any other text is null here and goes the way it always went.
// Pure. Used by main.ts's Forge press, behind the profile's answer.

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const MOST_TIMES = 64;
const LINK = String.raw`\[\[([^\[\]|#]+)\]\]`;
const SENTENCE = new RegExp(String.raw`^make a score of ${LINK}(?: with ${LINK} as the drums, (\d+|${NUMBERS.join('|')}) times?)?\.?$`, 'i');

export interface LaneSentence { lane: string; drums: { bar: string; times: number } | null }

/** The sentence read, or null when the text is anything else (more words, another order, another verb). */
export function readLaneSentence(description: string): LaneSentence | null {
  const m = SENTENCE.exec(description.trim().replace(/\s+/g, ' '));
  if (!m) return null;
  return { lane: m[1].trim(), drums: m[2] === undefined ? null : { bar: m[2].trim(), times: NUMBERS.indexOf(m[3].toLowerCase()) + 1 || Number(m[3]) } };
}

export type LaneScorePlan = { ok: true; recipe: string } | { ok: false; message: string };

/** What the plugin does with a Description: null (not this sentence: as always), the Recipe, or one plain sentence why there is none. `find`: the name of the note a link leads to, or null. */
export function planLaneScore(description: string, find: (link: string) => string | null): LaneScorePlan | null {
  const said = readLaneSentence(description);
  if (said === null) return null;
  const lane = find(said.lane), bar = said.drums === null ? null : find(said.drums.bar);
  if (lane === null) return { ok: false, message: `There is no note named ${said.lane} in this vault, so there is no score to make.` };
  if (said.drums === null) return { ok: true, recipe: `Return Call [[chord_lane_to_stream]] with data=[[${lane}]].` };
  if (bar === null) return { ok: false, message: `There is no note named ${said.drums.bar} in this vault, so there are no drums to play.` };
  if (said.drums.times < 1 || said.drums.times > MOST_TIMES) return { ok: false, message: `A score plays from 1 to ${MOST_TIMES} times, not ${said.drums.times}.` };
  return { ok: true, recipe: `Return Call [[chord_lane_to_stream]] with data=[[${lane}]], drums=[[${bar}]], n=${said.drums.times}.` };
}
