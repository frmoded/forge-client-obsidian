// 2026-12-28-1315 - the "Use case" menu: one more row at the top of a page whose embed line says `menu` (`scale_build_chosen.html#scales=other&menu`), with the settings the lessons use it with. A pick opens the page again on that setting, inside the
// same frame: the program is started anew on its own untouched markup, so it is exactly the page the lesson's line gives. Without `menu`, or with `locked`, nothing of it is there.
//   the scale builders: scripts/dev/make-scale-exercises.mjs; the wheel: scripts/dev/make-circle-gadgets.mjs
const START = '(function () {\n  "use strict";\n', END = '\n})();\n</script>';
/** The page with the menu. `uses`: [[the setting as it stands in the embed line, its name in the menu], ...], the page's own start first. The page's program must have stopTimers(), ctx and the staff block's fitStaff(). */
export function withUseCases(html, uses) {
  for (const part of [START, END]) if (html.split(part).length !== 2) throw new Error(`the page has ${html.split(part).length - 1} times ${JSON.stringify(part)}`);
  for (const f of ['function stopTimers()', 'function fitStaff()', 'var ctx = null']) if (!html.includes(f)) throw new Error(`the page has no ${f}`);
  const start = `(function run(use) {
  "use strict";
  var HASH = use || (typeof location === "undefined" ? "" : location.hash), MENU = /^(?!.*[#&]locked).*[#&]menu\\b/.exec(HASH) && document.querySelector(".wrap").cloneNode(true);  // 1315
`, end = `
  if (MENU) {
    $("sr").parentNode.insertAdjacentHTML("afterbegin", '<div class="row">Use case <select id="use" style="max-width: 100%">${uses.map(([v, name]) => `<option value="${v}">${name}</option>`).join('')}</select></div>');
    var useMenu = $("use"); useMenu.value = (/\\w+=\\w+/.exec(HASH) || [useMenu.value])[0];
    useMenu.onchange = function () { stopTimers(); if (ctx) ctx.close(); fitStaff = function () {}; $("sr").parentNode.replaceWith(MENU); run("#" + useMenu.value + "&menu"); };
  }`;
  return html.replace(START, () => start).replace(END, () => end + END);
}
