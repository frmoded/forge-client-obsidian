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

/** ev(js) -> answer. Returns the same function shape; pushes { step, element, error } on `errors` for an ERR answer. `step()` says what the measure is doing now. */
export function trackProbe(ev, errors, step = () => '') {
  return async (js) => {
    const r = await ev(js);
    if (isProbeError(r)) errors.push({ step: step(), element: elementOf(js), error: r.slice(4, 160) });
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
