// 2026-12-28-1315: the "Use case" menu of the scale builders and the wheel (scripts/dev/use-case-menu.mjs; src/use-case-menu-1315.test.ts). Older tests read the pages as they were before: this is the exact inverse (the registry, page-undo-registry.ts).
const START = /\(function run\(use\) \{\n  "use strict";\n  var HASH = [^\n]*  \/\/ 1315\n/, END = /\n  if \(MENU\) \{\n[\s\S]*?\n  \}(?=\n\}\)\(\);\n)/;
/** The page with 1315 taken back, byte for byte (a page without it comes back as it is; one with a part of it is refused). */
export function undo1315(html: string): string {
  if (!START.test(html)) return html; if (!END.test(html)) throw new Error('undo-1315: the menu itself is not there');
  return html.replace(START, '(function () {\n  "use strict";\n').replace(END, '').replace('.exec(HASH), DIM = ', '.exec(location.hash), DIM = ').replace('.exec(HASH), {', '.exec(typeof location === "undefined" ? "" : location.hash), {');
}
