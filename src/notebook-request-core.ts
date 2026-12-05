// 2026-10-27-0720 (M14 slice 2, design 4.13) - the notebook's typed request, its pure core: no `obsidian` import (the service and the vault are ports of notebook-core.ts). The person selects bars (chips), types what should happen ("make this
// half as busy, keep the downbeat") and presses Run: this file turns the sentence plus the SELECTION into the POST /plan payload (forge-transpile 0.2.41+, `selection`), and the service's answer into the transform ops Run would have made from the op
// picker. The bars and the row are ALWAYS the selection's own: the service never chooses them, and an answer that carries first/last/row is read without them. The plugin re-validates every op with its own validatePhrase (the second boundary,
// as the sentence dialog does). A sentence the two ops cannot express is refused in one sentence the service wrote; an old service (no `selection` support) is told apart by its /health version, never guessed from its answer.
import type { TransformOp } from './phrase-core.ts';
import type { PlanSelection } from './sentence-plan-core.ts';

/** The forge-transpile version whose /plan understands `selection` (a `transform` plan). */
export const REQUEST_NEEDS_VERSION = '0.2.41';

export const EMPTY_REQUEST = 'Say what should happen to the selected bars, for example: make this half as busy.';
export const NO_BARS_SELECTED = 'Select some bars first: click them in the bar list, Shift-click to extend.';
export const NOT_A_TRANSFORM = 'The planner answered with a new phrase, not an operation on the selected bars. Try saying what to do to them, for example: make this half as busy.';

export interface TransformRequestPayload {
  sentence: string;
  bars: string[];
  phrases: string[];
  selection: PlanSelection;
  user_anthropic_key?: string;
}

/** One line, single spaces: what a sentence is called on a cell, in a note and in the evidence line. */
export const oneLine = (sentence: string): string => sentence.replace(/\s+/g, ' ').trim();

// ---- the service's answer -------------------------------------------------------------------------------------------------------------------------------------------------------------------

export type TransformOutcome =
  | { ok: true; op: 'thin_out' | 'double_up'; ops: TransformOp[] }
  /** `suspectOld`: the answer is one an old service (that ignores `selection`) could also give, so the caller may ask its version before showing the message.
   *  `serviceVersion` (2026-10-29-0800): the version the ANSWER carried (forge-transpile 0.2.42+); when it is there the caller does not ask /health, when it is null or absent (an older service) it does. */
  | { ok: false; message: string; suspectOld: boolean; serviceVersion?: string | null };


/** The version an answer carries (forge-transpile 0.2.42+ puts `version` on every /plan answer): non-empty text, else null. A number, an empty string or a missing field is "no version": the caller falls back to /health. */
export function answerVersion(json: Record<string, unknown>): string | null {
  const v = json.version;
  return typeof v === 'string' && v.trim() !== '' ? v : null;
}

// ---- the service's version ------------------------------------------------------------------------------------------------------------------------------------------------------------------

/** Is `version` (x.y.z, anything after the third number ignored) at least `min`? null when `version` is not a version: unknown is not "old". */
export function versionAtLeast(version: string | null | undefined, min: string): boolean | null {
  const parse = (v: string): number[] | null => { const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v.trim()); return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null; };
  const a = typeof version === 'string' ? parse(version) : null;
  const b = parse(min);
  if (a === null || b === null) return null;
  return (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) >= 0;                // the first number that differs decides; all equal is "at least"
}

// ---- the evidence line ----------------------------------------------------------------------------------------------------------------------------------------------------------------------

export function askedLine(sentence: string, outcome: TransformOutcome | { ok: false; message: string }): string {
  const one = oneLine(sentence);
  const shown = one.length > 80 ? `${one.slice(0, 80)}...` : one;
  return `[forge-notebook] asked "${shown}" -> ${outcome.ok === false ? `refused: ${outcome.message}` : outcome.op}`;
}

/** 2026-11-06-1190 (a): a refusal the service wrote names the engine's operations (`thin_out`, `double_up`); the notebook's op picker calls them "thin out" and "double up", so that is what the person is told. `thin_out_bars` and `double_up_bars` (the engine's functions) are not operation names and stay as the engine said them. */
export function opWordsIn(text: string): string {
  return text.replace(/\bthin_out\b/g, 'thin out').replace(/\bdouble_up\b/g, 'double up');
}
