// 2026-12-24-1281 (goal a, stage a3): THE SENTENCE MAKES THE SCORE. In a music vault a note whose Description is exactly
//   Make a score of [[lane_001]] with [[bar_001]] as the drums, four times.        or        Make a score of [[lane_001]].
// gets its Recipe from this file: no model and no service. The Recipe calls the engine's own chord_lane_to_stream (1272), which plays a chord lane (1280) over one drum bar at the lane's tempo. Any other text is null here and goes the way it always went.
// Pure. Used by main.ts's Forge press, behind the profile's answer.

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const MOST_TIMES = 64;
const LINK = String.raw`\[\[([^\[\]|#]+)\]\]`;
const SENTENCE = new RegExp(String.raw`^make a score of ${LINK}(?: with ${LINK} as the drums, (\d+|${NUMBERS.join('|')}) times?)?\.?$`, 'i');

export interface LaneSentence { lane: string; drums: { bar: string; times: number } | null }

/** 2026-12-30-1325: this sentence (or one that begins like it) stands in a note with a grammar of its own: a phrase, a bar, an arrangement, a composition. Null = another sentence. */
export const scoreSentenceElsewhere = (sentence: string): string | null => (/^\s*make a score of\s+\[\[/i.test(sentence) ? 'A sentence like this belongs in a note of type action at the top of the vault.' : null);

/** The sentence read, or null when the text is anything else (more words, another order, another verb). */
export function readLaneSentence(description: string): LaneSentence | null {
  const m = SENTENCE.exec(description.trim().replace(/\s+/g, ' '));
  if (!m) return null;
  return { lane: m[1].trim(), drums: m[2] === undefined ? null : { bar: m[2].trim(), times: NUMBERS.indexOf(m[3].toLowerCase()) + 1 || Number(m[3]) } };
}

export type LaneScorePlan = { ok: true; recipe: string } | { ok: false; message: string };

/** What the plugin does with a Description: null (not this sentence: as always), the Recipe, or one plain sentence why there is none. `find`: the name of the note a link leads to, or null; `isScore`: that note is a score (its front matter says `score: true`). */
export function planLaneScore(description: string, find: (link: string) => string | null, isScore: (link: string) => boolean = () => false): LaneScorePlan | null {
  const said = readLaneSentence(description);
  if (said === null) return null;
  const lane = find(said.lane), bar = said.drums === null ? null : find(said.drums.bar);
  if (lane === null) return { ok: false, message: noLane(said.lane) };
  if (isScore(said.lane)) return said.drums === null ? { ok: true, recipe: `Return Call [[score_to_stream]] with data=[[${lane}]].` } : { ok: false, message: `${lane} is a whole score with its own bars: write "Make a score of [[${lane}]]." without drums.` };          // 2026-12-29-1320a
  if (said.drums === null) return { ok: true, recipe: `Return Call [[chord_lane_to_stream]] with data=[[${lane}]].` };
  if (bar === null) return { ok: false, message: noBar(said.drums.bar) };
  if (said.drums.times < 1 || said.drums.times > MOST_TIMES) return { ok: false, message: `A score plays from 1 to ${MOST_TIMES} times, not ${said.drums.times}.` };
  return { ok: true, recipe: `Return Call [[chord_lane_to_stream]] with data=[[${lane}]], drums=[[${bar}]], n=${said.drums.times}.` };
}

const noLane = (name: string): string => `There is no note named ${name} in this vault, so there is no score to make.`;
const noBar = (name: string): string => `There is no note named ${name} in this vault, so there are no drums to play.`;

/** 2026-12-24-1286a: a score that was made from the sentence runs, and its lane or bar is gone or has another name: the engine's "name 'lane_001' is not defined" in the words of the Forge press. null = any other failure, or both notes are there. */
export function scoreNoteMissing(cause: string, noteText: string, find: (link: string) => string | null): string | null {
  if (!/^name '[^']+' is not defined/.test(cause)) return null;
  const call = new RegExp(String.raw`\[\[(?:chord_lane|score)_to_stream\]\] with data=${LINK}(?:, drums=${LINK})?`).exec(noteText);
  if (call === null) return null;
  if (find(call[1].trim()) === null) return noLane(call[1].trim());
  return call[2] !== undefined && find(call[2].trim()) === null ? noBar(call[2].trim()) : null;
}

/** 2026-12-24-1287: the hint under the engine's sentence about one chord ("chord_lane_to_stream: chord 2 is 'C7'; …"): it names the lane note that holds the chord, read from the note's own Recipe; null = the usual hint (another sentence, or the note does not call exactly one lane). */
export function laneHint(cause: string, noteText: string): string | null {
  const chord = /^chord_lane_to_stream: chord (\d+) (is|needs|must)\b/.exec(cause), lanes = new Set([...noteText.matchAll(/\[\[chord_lane_to_stream\]\] with data=\[\[([^\[\]|#]+)\]\]/g)].map((m) => m[1].trim()));
  if (!chord || lanes.size !== 1) return null;
  return `Chord ${chord[1]} stands in the note ${[...lanes][0]}. ${chord[2] === 'is' ? 'Write a triad there' : 'Repair it there'}, then run this note again.`;
}
