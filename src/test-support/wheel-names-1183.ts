// 2026-12-20-1219: tests no longer chain this helper: they ask the undo registry (src/test-support/page-undo-registry.ts: undoAll / undoTo / undoThrough). A new step adds one line there.
// 2026-12-17-1183: the five progression wheel pages draw the middle ring's F♯/G♭ name on ONE row (progression-name-row-1183.test.ts). The older tests that pin those pages byte for byte, or by a transcript of every name's place, pin the page as it was BEFORE 1183;
// they take this change back first, so what they pin is unchanged and the new layout is pinned by 1183's own tests. The one line the change replaced:
const NEW = '    // 2026-12-17-1183: the two names of F♯/G♭ stand side by side on ONE line, centred on the seat: stacked, the second line ended at the mark\'s top and a mark covered 56 % of it (CCQA, step 5, 2c); the seat has no room for two lines between its count and its mark\n    [].forEach.call(t.querySelectorAll("tspan"), function (s, i) { s.setAttribute("x", (n.x + (i ? 11 : -11)).toFixed(1)); s.setAttribute("dy", "0"); });\n';
const OLD = '    [].forEach.call(t.querySelectorAll("tspan"), function (s) { s.setAttribute("x", n.x.toFixed(1)); });\n';
/** The page with 1183 taken back (a page without the change comes back as it is). */
export function undo1183(html: string): string { return html.includes(NEW) ? html.replace(NEW, OLD) : html; }
