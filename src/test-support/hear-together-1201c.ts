// 2026-12-20-1219: tests no longer chain this helper: they ask the undo registry (src/test-support/page-undo-registry.ts: undoAll / undoTo / undoThrough). A new step adds one line there.
// 2026-12-18-1201c: the hear-the-distance exercise got a "Together" button beside each of its three Play buttons (src/hear-together-1201c.test.ts). The older tests that pin that page byte for byte pin the page as it was
// BEFORE 1201c: they take this change back first (as `undo1196` takes 1196 back), so what they pin is unchanged and the new buttons are pinned by 1201c's own tests. Newest change first in a chain:
// undo1179(undo1196(undo1201c(page))). The pieces the change added or changed, in the page's order (any other page comes back as it is):
const BTN = (id: string, aria: string): string => `<button type="button" id="${id}" aria-label="${aria}">Together</button>`;
const PAIRS: [string, string][] = [
  [BTN('together', 'Play the two picked keys together'), ''], [BTN('togetherA', 'Play pair A together'), ''], [BTN('togetherB', 'Play pair B together'), ''],
  ['  var TOGETHER_LEVEL = 0.5;                                                                                 // 2026-12-18-1201c: each voice of Together plays at half the level of a Play voice, so the two voices peak where one did\n', ''],
  ['soundingKeys = [], ctx = null;', 'soundingKey = -1, ctx = null;'],
  ['timers = []; soundingKeys = []; }', 'timers = []; soundingKey = -1; }'],
  ['soundingKeys = [k]; render(); }, Math.round(off * 1000)));\n      timers.push(schedule(function () { soundingKeys = []; render(); }', 'soundingKey = k; render(); }, Math.round(off * 1000)));\n      timers.push(schedule(function () { soundingKey = -1; render(); }'],
  ['(soundingKeys.indexOf(k) >= 0 ? " sounding" : "")', '(soundingKey === k ? " sounding" : "")'],
  ['\n    $("together").disabled = playing || state.picks.length < 2; $("togetherA").disabled = playing; $("togetherB").disabled = playing;', ''],
  ['\n  .pair button + button { margin-left: 4px; }', ''],
];
const BLOCKS: [RegExp, string][] = [
  [/  \/\/ 2026-12-18-1201c: TOGETHER:[^\n]*\n  function playTogether\([\s\S]*?\n  }\n/, ''],
  [/  \$\("together"\)\.addEventListener[^\n]*\n  \$\("togetherA"\)\.addEventListener[^\n]*\n  \$\("togetherB"\)\.addEventListener[^\n]*\n/, ''],
  [/  function hdTogetherWords\(p\)[^\n]*\n/, ''],
];
/** The page with 1201c taken back (any other page comes back as it is). */
export function undo1201c(html: string): string {
  let h = html;
  for (const [a, b] of PAIRS) h = h.includes(a) ? h.replace(a, b) : h;
  for (const [re, b] of BLOCKS) h = h.replace(re, b);
  return h;
}
