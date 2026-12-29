#!/usr/bin/env node
// 2026-12-28-1311 - build the TRIAD WIDGET, triads/resources/html/triad_page.html: the six triad pages (the four kinds, a triad from a scale, the same by degree, the triads of a key, build a triad, name the triad) as six tabs of one page, out of the
// older pages' own templates, so that a change to a template reaches both. What two tabs share stands once: the spelling and voice blocks byte for byte, the style lines that are the same in all, and of the cores only what a tab uses.
//   node scripts/dev/make-triad-page.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { playerBlocks, withGeneratedHeader } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';
import { TRIAD_FILES, buildTriadGadget } from './make-triad-gadgets.mjs';
import { TRIAD_MODES, TRIAD_PLAYER_PAGES, buildTriadSettings } from './make-triad-player.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), T = 'scripts/dev/templates/triads/triad-tabs.js';
export const TRIAD_PAGE = 'triads/resources/html/triad_page.html';
/** The tabs in their order: the word of the embed line, the tab's label, and the older page it stands for. */
export const TRIAD_TABS = { kinds: ['Kinds', TRIAD_MODES.kinds], scale: ['Scale', TRIAD_MODES.scale], degree: ['Degree', TRIAD_MODES.degree], key: ['Key', 'triads/resources/html/triad_build_the_triads_of_a_key.html'], build: ['Build', 'triads/resources/html/triad_build_a_triad.html'], ear: ['Ear', 'triads/resources/html/triad_ear_name_the_triad.html'] };
const WHOLE = ['spelling', 'piano voice', 'plucked voice'];                                      // copied byte for byte, once

/** The statements of a piece of script whose top level is indented by two spaces: [{ names, text }]; comments are left out (one behind code stands two spaces or more after it). */
export function statements(js) {
  const out = [];
  for (const raw of js.split('\n')) { const l = raw.replace(/(\S) {2,}\/\/ .*$/, '$1'); if (/^\s*(\/\/.*)?$/.test(l)) continue; if (/^  [^\s})\]]/.test(l) || !out.length) out.push([l]); else out[out.length - 1].push(l); }
  return out.map((ls) => { const text = ls.join('\n'), f = /^  function (\w+)/.exec(text); return { text, names: f ? [f[1]] : /^  var /.test(text) ? [...text.split('\n')[0].matchAll(/(?:^  var |, )([\w$]+) = /g)].map((m) => m[1]) : [] }; });
}
/** Of `list`, what `text` needs, by name, with what that needs; in the order of `list`. */
export function needed(list, text) {
  const words = (t) => new Set(t.match(/[\w$]+/g) ?? []), take = new Set(); let todo = [text];
  while (todo.length) { const w = words(todo.pop()); for (const s of list) if (!take.has(s) && s.names.some((n) => w.has(n))) { take.add(s); todo.push(s.text); } }
  return list.filter((s) => take.has(s));
}
function parts(id, html, view) {
  const style = /<style>\n([\s\S]*?)<\/style>/.exec(html)[1], body = /<body>\n([\s\S]*?)<script>/.exec(html)[1].trimEnd();
  let js = /<script>\n\(function \(\) \{\n  "use strict";\n([\s\S]*?)\n\}\)\(\);\n<\/script>/.exec(html)[1]; const blocks = {};
  const [dark, light] = [/^  @media \(prefers-color-scheme: dark\) \{\n([\s\S]*?)^  \}\n/m.exec(style)?.[1] ?? '', style.replace(/^  @media \(prefers-color-scheme: dark\) \{\n[\s\S]*?^  \}\n/m, '')];
  const lines = (s) => s.split('\n').filter((l) => l.trim() && !/^\s*\/\*.*\*\/$/.test(l) && !/\.fig-cap/.test(l));
  for (const name of WHOLE) { const a = js.indexOf(`  // ==== ${name} BEGIN`); if (a < 0) continue; const e = js.indexOf('\n', js.indexOf(`  // ==== ${name} END`)); blocks[name] = js.slice(a, e); js = js.slice(0, a) + js.slice(e + 1); }
  js = js.split(view).join(''); const at = js.indexOf('  // ---- the page ---'); if (at < 0) throw new Error(`${id}: no page part`);
  let page = js.slice(js.indexOf('\n', at) + 1).replace(/^\n+/, '');
  if (!/if \(typeof document === "undefined"\)/.test(js.slice(0, at)) && id !== 'triad') throw new Error(`${id}: no Node harness`);
  return { id, light: lines(light), dark: lines(dark), body, blocks, core: statements(js.slice(0, at).replace(/^  if \(typeof document === "undefined"\)[\s\S]*?^  \}\n/m, '')), page };
}
const inner = (s, by) => s.split('\n').map((l) => (l ? by + l : l)).join('\n');
export function buildTriadPage(vaultRoot) {
  const view = playerBlocks('').block('scale view'), gadget = (file) => buildTriadGadget(vaultRoot, TRIAD_FILES.find((f) => f.file === file));
  const P = [parts('triad', buildTriadSettings(vaultRoot), view), ...['key', 'build', 'ear'].map((id) => parts(id, gadget(TRIAD_TABS[id][1]), view))];
  const common = (key) => P[0][key].filter((l) => P.every((p) => p[key].includes(l))), light = common('light'), dark = common('dark'), blocks = Object.assign({}, ...P.map((p) => p.blocks));
  // the settings of the triad tab are read where its page part starts
  const t = P[0], cfg = t.core.findIndex((s) => s.names[0] === 'CFG'); if (cfg < 0) throw new Error('no CFG'); t.page = [t.core[cfg], t.core[cfg + 1]].map((s) => s.text).join('\n') + '\n' + t.page; t.core.splice(cfg, 2);
  // what a tab needs of the cores: once outside the tabs when every core that has the name says the same, else in the tab
  for (const p of P) p.need = needed(p.core, p.page + '\n' + (p.id === 'ear' ? '' : view));
  const says = new Map(); for (const p of P) for (const s of p.need) for (const n of s.names) says.set(n, (says.get(n) ?? new Set()).add(s.text));
  const same = (s) => s.names.length > 0 && s.names.every((n) => says.get(n).size === 1), shared = [], seen = new Set();
  for (const p of P) for (const s of p.need) if (same(s) && !seen.has(s.text)) { seen.add(s.text); shared.push(s.text); }
  // the staff and the voices stand outside the tabs: a name they use that two tabs say in different words (`noteWords`: a function in three, the spelling block's own in the fourth) stands there too, as the function
  const all = P.flatMap((p) => p.need); for (const s of needed(all, view + '\n' + WHOLE.map((n) => blocks[n]).join('\n'))) if (!same(s) && !seen.has(s.text) && /^  function /.test(s.text) && !shared.some((x) => x.startsWith(`  function ${s.names[0]}(`))) { seen.add(s.text); shared.push(s.text); }
  const fn = (p) => `    function ${p.id}Tab() {\n${inner([...p.need.filter((s) => !same(s)).map((s) => s.text), p.page].join('\n'), '  ')}\n${p.id === 'triad' ? '      again = render; return stop;' : '      again = render; return function () { if (ctx) { ctx.close(); ctx = null; } };'}\n    }`;
  const titles = Object.entries(TRIAD_TABS).map(([id, [label, file]]) => { const title = TRIAD_PLAYER_PAGES[file]?.title ?? /<title>(.*?)<\/title>/.exec(gadget(file))[1]; return `${id}: ${JSON.stringify(file in TRIAD_PLAYER_PAGES ? [label, title, 'triad'] : [label, title])}`; }).join(', ');
  const style = (p) => { const l = p.light.filter((x) => !light.includes(x)), d = p.dark.filter((x) => !dark.includes(x)); return `<style>\n${l.join('\n')}${d.length ? `\n  @media (prefers-color-scheme: dark) {\n${d.join('\n')}\n  }` : ''}\n</style>`; };
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Triads</title>
<style>
${light.join('\n')}
  #tabs { display: flex; flex-wrap: wrap; gap: 4px; margin: 0 0 6px; }
  #tabs button { padding: 4px 8px; font-weight: 600; }
  #tabs button[aria-selected="true"] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  @media (max-width: 279px) { #kinds { flex-wrap: wrap; justify-content: center; } }
  @media (prefers-color-scheme: dark) {
${dark.join('\n')}
  }
</style>
</head>
<body>
<div id="tabs" role="tablist"></div>
<div id="room"></div>
${P.map((p) => `<template id="tab-${p.id}">\n${style(p)}\n${p.body}\n</template>`).join('\n')}
<script>
(function () {
  "use strict";
${WHOLE.map((n) => blocks[n]).join('\n')}
${shared.join('\n')}
  // Start a tab whose markup stands in the document; what it gives back stops its sound.
  function start(tab) {
    if (tab === "ear") return earTab();
    var again = null;
    function render() { if (again && document.contains(staff)) again(); }                          // the staff was fitted to another width
${view}
    return tab === "key" ? keyTab() : tab === "build" ? buildTab() : triadTab();
${P.filter((p) => p.id !== 'ear').map(fn).join('\n')}
  }
${fn(P.find((p) => p.id === 'ear')).replace('again = render; ', '').replace(/^  /gm, '')}
${fs.readFileSync(path.join(ROOT, T), 'utf8').replace(/\n$/, '').replace('@@TABS@@', () => titles)}
})();
</script>
</body>
</html>
`;
  return withGeneratedHeader(html, 'scripts/dev/make-triad-page.mjs', T);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), text = buildTriadPage(vault);
  for (const root of [vault, ...take('--also').map(expand)]) { const out = path.join(root, TRIAD_PAGE); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${Buffer.byteLength(text)} bytes)`); }
}
