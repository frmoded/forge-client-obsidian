// 2026-12-31-1344 - repeat(), sequence() AND sequence_list() NAME THE TIME ONCE on each staff, and again only where it changes: through the bundled engine in the plugin's own Python, as an action note runs them.
// A clef and a tempo mark stay in every repetition. The no-harm proof over whole vaults is the engine repo's scripts/vault_scores.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIP_REASON, engine } from './test-support/real-rhythm-engine.ts';

const MAKE = `
from forge.core.executor import exec_python as _x1344
from forge.core.serialization import serialize_result as _s1344
_on = lambda n, k: [i % k == 0 for i in range(n)]
_four = {"time_signature": "4/4", "steps": 16, "group_size": 4, "tempo_bpm": 100, "channels": {"kick": _on(16, 8), "hihat": _on(16, 2)}}
_three = {"time_signature": "3/4", "steps": 12, "group_size": 4, "tempo_bpm": 100, "channels": {"kick": _on(12, 12), "hihat": _on(12, 4)}}
_tune = {"time_signature": "4/4", "steps": 4, "group_size": 1, "tempo_bpm": 100, "instrument": "piano", "notes": [{"pitch": "C4", "step": 1, "length": 2}]}
def _made1344(line):
  code = "def compute(context):\\n  a, b, t = [rhythm_data_to_stream(d) for d in (%r, %r, %r)]\\n  return %s\\n" % (_four, _three, _tune, line)
  made = _s1344(_x1344(code, {}, None)[1], {"snippet_id": "x", "meta": {"title": "x"}})
  return made.get("multi_staff_content") or made["content"]          # one staff has one drawing
`;
const bars = (xml: string, tag: string): number[][] => xml.split(/<part /).slice(1).map((p) => p.split(/<measure /).slice(1).flatMap((m, i) => (new RegExp(`<${tag}[ >]`).test(m) ? [i + 1] : [])));
const all = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

for (const [line, staves, time, clef, tempo] of [
  ['repeat(a, 4)', 2, [1], null, all(4)], ['repeat(t, 4)', 1, [1], all(4), all(4)], ['sequence(a, a, b, b, a)', 2, [1, 3, 5], null, all(5)], ['sequence_list(sections=[t, t, t])', 1, [1], all(3), all(3)],
] as Array<[string, number, number[], number[] | null, number[]]>) {
  test(`1344: ${line} names the time in bar ${time.join(', ')} of each staff`, { skip: SKIP_REASON, timeout: 300_000 }, async () => {
    const py = await engine(); py.runPython(MAKE); py.globals.set('_line1344', line); const xml = String(py.runPython('_made1344(_line1344)'));
    assert.deepEqual(bars(xml, 'time'), Array(staves).fill(time)); if (clef) assert.deepEqual(bars(xml, 'clef'), Array(staves).fill(clef)); assert.deepEqual(bars(xml, 'per-minute')[0], tempo);
  });
}
