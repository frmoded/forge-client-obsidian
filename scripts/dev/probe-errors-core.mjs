// 2026-12-18-1195 - the pure part of "a click on a missing element is a FALSE verdict" for scripts/dev/measure-circle-gadgets.mjs. The page's window.probe() answers an exception as the string 'ERR <message>' (it has to: the answer travels by postMessage);
// before this file the measure took that string as an ordinary answer, so a tap on a missing element changed nothing and failed nothing (1194 found it). trackProbe wraps the evaluator, passes every answer through UNCHANGED and records the ERR ones with the step
// (what the measure was doing) and the element (read from the snippet); probeVerdicts turns the record into verdicts: one true per mount without errors, one false per missing element naming the element and the first step it failed at.
export const isProbeError = (r) => typeof r === 'string' && /^ERR /.test(r);

/** The selector (or #id) a probe snippet asks for, else '(no element named)'. */
export function elementOf(js) {
  const s = String(js ?? '');
  const q = /querySelector(?:All)?\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/.exec(s);
  if (q) return q[2].replace(/\\(["'`\\])/g, '$1');
  const id = /getElementById\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/.exec(s);
  if (id) return `#${id[2]}`;
  return '(no element named)';
}

/** 2026-12-19-1208: where in the measure a probe was called: the first stack frame that is not this helper and not node internals, as `file.mjs:line` (so every measure names the step of a missing element without keeping a STEP variable). '' when there is none. Pure: takes the stack text. */
export function callerLocation(stack) {
  for (const line of String(stack ?? '').split('\n').slice(1)) {
    const m = /\(?(?:file:\/\/)?([^\s()]+?):(\d+):\d+\)?\s*$/.exec(line.trim());
    if (!m || /^node:/.test(m[1]) || /probe-errors-core\.mjs$/.test(m[1])) continue;
    return `${m[1].replace(/^.*\//, '')}:${m[2]}`;
  }
  return '';
}

/** ev(js) -> answer. Returns the same function shape; pushes { step, element, error } on `errors` for an ERR answer. `step()` says what the measure is doing now; when it says nothing (or is not given) the step is the place in the measure that made the call (callerLocation). */
export function trackProbe(ev, errors, step = () => '') {
  return async (js) => {
    const where = callerLocation(new Error().stack);          // taken before the first await: the caller is still on the stack
    const r = await ev(js);
    if (isProbeError(r)) errors.push({ step: step() || where, element: elementOf(js), error: r.slice(4, 160) });
    return r;
  };
}

/** { <tag>_everyTapFoundItsElement: bool, <tag>_missing <element> at <step>: false ... } */
export function probeVerdicts(tag, errors) {
  const out = { [`${tag}_everyTapFoundItsElement`]: errors.length === 0 };
  const seen = new Set();
  for (const e of errors) {
    if (seen.has(e.element)) continue;
    seen.add(e.element);
    out[`${tag}_missing ${e.element} at ${e.step}`] = false;
  }
  return out;
}

// ---- 2026-12-19-1208: the SENTINEL RULE (driver, standing answer 3): a verdict names the number it rests on, and a value that cannot be a real reading FAILS --------------------------------------------------------
/** null when `value` can be a real reading, else the reason it cannot. Always refused: NaN, +-Infinity, null/undefined, and the texts "NaN", "undefined", "null" (a probe that read the page's own failure). spec: placeholders (numbers the measure itself starts from, such as 99 for "nothing was measured"), atLeast / atMost (a count of elements that must be at least 1, a ratio that cannot be over its cap), nonEmpty (an empty string, list or object is not a reading). */
export function sentinelReason(value, spec = {}) {
  if (value === null || value === undefined) return 'no value';
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'NaN';
    if (!Number.isFinite(value)) return 'not finite';
    if ((spec.placeholders ?? []).includes(value)) return `the placeholder ${value} (nothing was measured)`;
    if (spec.atLeast !== undefined && value < spec.atLeast) return `${value} is below the least a real reading can be (${spec.atLeast})`;
    if (spec.atMost !== undefined && value > spec.atMost) return `${value} is above the most a real reading can be (${spec.atMost})`;
    return null;
  }
  if (typeof value === 'string') {
    if (/^(NaN|undefined|null)$/.test(value.trim())) return `the text "${value.trim()}"`;
    return spec.nonEmpty && value.trim() === '' ? 'empty text' : null;
  }
  if (spec.nonEmpty && Array.isArray(value) && value.length === 0) return 'empty list';
  if (spec.nonEmpty && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) return 'empty object';
  return null;
}

function leaves(value, prefix = '', depth = 0, out = []) {
  if (value !== null && typeof value === 'object' && depth < 8) { for (const [k, v] of Object.entries(value)) leaves(v, prefix ? `${prefix}.${k}` : k, depth + 1, out); if (Array.isArray(value) && value.length === 0 || (!Array.isArray(value) && Object.keys(value).length === 0)) out.push([prefix, value]); }
  else out.push([prefix, value]);
  return out;
}

/** { <tag>_everyReadingIsReal: bool, <tag>_unreal <path>: <reason>: false ... }: every number a measure recorded (the object it prints) is checked; rules = [{ path: RegExp, placeholders, atLeast, atMost, nonEmpty, nonNull }] add what the measure knows about its own readings (the scan itself refuses NaN, Infinity, undefined and the texts "NaN"/"undefined"; a null is refused only under nonNull). An empty list or object is only refused where a rule says nonEmpty. */
export function sentinelVerdicts(tag, numbers, rules = []) {
  const out = { [`${tag}_everyReadingIsReal`]: true };
  for (const [p, v] of leaves(numbers ?? {})) {
    if (p === '') continue;
    const rule = rules.filter((r) => r.path.test(p)), spec = Object.assign({}, ...rule);
    if (Array.isArray(v) || (v !== null && typeof v === 'object')) { if (spec.nonEmpty && sentinelReason(v, spec)) { out[`${tag}_unreal ${p}: ${sentinelReason(v, spec)}`] = false; out[`${tag}_everyReadingIsReal`] = false; } continue; }
    if (v === null && !spec.nonNull) continue;          // a recorded null is usually a real "no such element" (capText of a figure without one); a rule says nonNull where it cannot be
    const why = sentinelReason(v, spec);
    if (why) { out[`${tag}_unreal ${p}: ${why}`] = false; out[`${tag}_everyReadingIsReal`] = false; }
  }
  return out;
}

/** The author-facing way to write a verdict: R.check(key, value, pass, spec) records the number under the SAME key as the verdict and makes the verdict false when the number is a sentinel (numbers[key + '__unreal'] says why) or the predicate fails or throws. Returns the verdict. */
export function readingChecker(verdict, numbers) {
  return {
    check(key, value, pass, spec = {}) {
      numbers[key] = value;
      const why = sentinelReason(value, spec);
      if (why) numbers[`${key}__unreal`] = why;
      let ok = false;
      if (!why) { try { ok = pass(value) === true; } catch { ok = false; } }
      verdict[key] = ok; return ok;
    },
  };
}

/** The ONE call at the end of a measure, before it prints its verdict: adds the probe-error verdicts and the sentinel verdicts to `verdict` and returns { reds } (the keys that are false because of them). */
export function finishMeasure({ tag, verdict, numbers, errors = [], rules = [] }) {
  const add = { ...probeVerdicts(tag, errors), ...sentinelVerdicts(tag, numbers, rules) };
  Object.assign(verdict, add);
  return { reds: Object.keys(add).filter((k) => add[k] !== true) };
}

