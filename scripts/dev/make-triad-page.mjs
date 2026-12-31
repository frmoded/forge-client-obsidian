#!/usr/bin/env node
// 2026-12-28-1311 - build the TRIAD WIDGET, triads/resources/html/triad_page.html: the six triad pages (the four kinds, a triad from a scale, the same by degree, the triads of a key, build a triad, name the triad) as six tabs of one page, out of the
// older pages' own templates, so that a change to a template reaches both. What two tabs share stands once: the spelling and voice blocks byte for byte, and of the cores only what a tab uses.
// 2026-12-29-1323a (stage f12): ONE SKELETON. What two tabs share stands in the same place at the same size in all of them: skeleton() lays every tab out in the same rows, SHARED_LOOK and SHARED_DARK say how the shared things look, sameKeys() and sameStaff() (triad-tabs.js) size the keyboard and the staff.
// A tab's own things (the lane and the kinds of Key, the spelling boxes of Build, the answers of Ear) stand under the shared ones, so they move nothing. No tab's own style may speak of a shared thing: ownStyle() leaves those lines out.
//   node scripts/dev/make-triad-page.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { playerBlocks, withGeneratedHeader } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';
import { TRIAD_FILES, buildTriadGadget } from './make-triad-gadgets.mjs';
import { TRIAD_MODES, TRIAD_PLAYER_PAGES, buildTriadSettings } from './make-triad-player.mjs';
import { withDevPanel } from './dev-panel.mjs';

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
  return { id, light: ownStyle(lines(light)), dark: ownStyle(lines(dark)), body: skeleton(body), blocks, core: statements(js.slice(0, at).replace(/^  if \(typeof document === "undefined"\)[\s\S]*?^  \}\n/m, '')), page };
}
/** The element with this id in a piece of markup, whole; its tag does not stand inside itself. A menu comes with its label. */
export function piece(body, id) {
  const at = body.search(new RegExp(`<(\\w+)[^>]* ?id="${id}"`)); if (at < 0) return ''; const tag = /^<(\w+)/.exec(body.slice(at))[1], field = body.lastIndexOf('<span class="field">', at);
  if (tag === 'select' && field >= 0) return body.slice(field, body.indexOf('</span>', at) + 7);
  return body.slice(at, body.indexOf(`</${tag}>`, at) + tag.length + 3);
}
/** The one layout of the six tabs: the menus, or the levels and the score; the text line; the keyboard or the neck; the two buttons and the hint; the staff; then what is the tab's own. A thing that a tab does not have leaves its place empty (the staff of Ear stands last, so nothing is empty there). */
export function skeleton(body) {
  const at = (id) => piece(body, id), rows = (...list) => list.filter(Boolean).join('\n'), row = (id, ...list) => `<div id="${id}">\n${rows(...list)}\n</div>`, score = /<div class="score">.*?<\/div>/.exec(body)?.[0];
  const check = at('check');
  return `<div class="wrap">\n${rows(
    row('top', ...(score ? [at('levels'), at('board'), score] : ['tonic', 'scale', 'instrument', 'degree', 'kinds'].map(at))),
    row('text', at('name') || at('prompt')),
    row('inst', at('strip'), at('neck')),
    row('plays', at('arp') || at('next'), at('tog') || at('replay') || at('play'), at('hint')),
    at('staff'), at('lane'), at('answers'), at('slots'), at('letters'), at('accs'), check && `<div class="row">${check}</div>`, at('sr'))}\n</div>`;
}
const SHARED_LOOK = `  :root { color-scheme: light; --paper: #FDFCFA; --ink: #2B2B2B; --muted: #555555; --axis: #666666; --highlight: #F8C54B; --accent: #D72027; --right: #2E8B57; --wrong: #D72027; --line: #A69B91; --btn: #FFFFFF; --inkey: #FDF1D2; --inkeyb: #6B5A2C; }
  * { box-sizing: border-box; } html, body { margin: 0; padding: 0; background: var(--paper); } svg { display: block; width: 100%; height: auto; user-select: none; -webkit-user-select: none; }
  #tabs, .wrap { max-width: 460px; margin: 0 auto; } #tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
  select, button { font: inherit; color: var(--ink); background: var(--btn); border: 1px solid var(--axis); border-radius: 6px; padding: 4px 8px; height: 30px; cursor: pointer; } button:disabled { opacity: 0.45; cursor: default; }
  button:focus-visible, select:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; } button[aria-pressed="true"] { background: var(--highlight); border-color: var(--ink); }
  #tabs button { font-weight: 600; } #tabs button[aria-selected="true"] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  /* the rows of the skeleton: fixed heights, so that what a tab has or has not in a row moves nothing under it; two lines of menus up to 439 px, one from 440 px on */
  #top { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px 5px; height: 100px; align-content: start; } .field { grid-column: span 3; display: flex; flex-direction: column; gap: 2px; min-width: 0; } .field:first-child { grid-column: span 2; } .field:nth-child(2) { grid-column: span 4; } label { color: var(--ink); font-size: 12px; line-height: 15px; } .field select { width: 100%; }
  #kinds { display: contents; } #kinds button { grid-column: span 2; align-self: end; padding: 4px 2px; } #kinds button:nth-child(n+3) { grid-column: span 3; }
  #levels, #board, .score { grid-column: 1 / -1; } #levels { display: flex; gap: 4px; margin: 0; min-height: 0; } #levels button { height: 26px; font-size: 11px; } .score { display: flex; align-items: flex-start; gap: 10px; height: 30px; font-size: 12px; line-height: 15px; } #counter, #board b { color: var(--ink); } #board { font-size: 12px; line-height: 18px; white-space: nowrap; }
  .linkbtn { background: none; border: 0; padding: 0; height: auto; color: var(--muted); text-decoration: underline; font-size: 12px; }
  #text { height: 52px; margin: 4px 0; color: var(--ink); overflow: hidden; } #prompt { font-size: 13px; line-height: 17px; } #name { font-size: 16px; line-height: 22px; font-weight: 600; }
  #inst { aspect-ratio: 332 / 78; } #plays { display: grid; grid-template-columns: 100px 100px minmax(0, 1fr); gap: 4px 6px; height: 52px; margin: 6px 0 2px; align-content: start; } #plays button { padding: 4px 2px; } #hint { grid-column: 1 / -1; grid-row: 2; color: var(--ink); line-height: 18px; white-space: nowrap; }
  @media (max-width: 240px) { #hint #onwheel { margin-left: 4px; font-size: 11px; } }
  @media (min-width: 440px) { #top { grid-template-columns: 62px 1.35fr 1fr 1.05fr; height: 48px; gap: 0 8px; } #top .field { grid-column: auto; } #kinds { display: flex; gap: 6px; grid-column: 2 / -1; align-self: end; } #kinds button { flex: 1 1 0; } #levels { grid-column: 1 / 3; } #board { grid-column: 3 / -1; text-align: right; line-height: 26px; } .score { height: 22px; line-height: 22px; }
    #text { height: 36px; } #plays { height: 30px; } #hint { grid-column: 3; grid-row: 1; line-height: 30px; } }
  .row { display: flex; align-items: center; gap: 6px; margin: 3px 0 0; flex-wrap: wrap; min-height: 30px; }
  .key.white rect { fill: #FFFFFF; stroke: var(--axis); stroke-width: 1; } .key.black rect { fill: #2B2B2B; stroke: #2B2B2B; stroke-width: 1; } .key.inkey.white rect { fill: var(--inkey); } .key.inkey.black rect { fill: var(--inkeyb); } .key.lit.white rect { fill: #F8C54B; stroke: #2B2B2B; stroke-width: 1.5; } .key.lit.black rect { fill: #B07F00; stroke: #2B2B2B; }
  .staffline, .ledger, .bar { stroke: var(--line); stroke-width: 1; } .head { fill: var(--paper); stroke: var(--ink); stroke-width: 1.4; } .acc { fill: var(--ink); font-size: 14px; } #staff path { fill: var(--ink); }`;
const SHARED_DARK = `    :root { color-scheme: dark; --paper: #1E1E1E; --ink: #DCDCDC; --muted: #ABABAB; --axis: #8F8F8F; --highlight: #75560A; --accent: #FF6B6F; --wrong: #FF6B6F; --line: #6B655D; --btn: #2C2C2C; --inkey: #EADFC0; --inkeyb: #5A4A1E; }
    .key.black.lit text { fill: #1E1E1E; }   /* 1331: white on the dark yellow was 3.57 to 1 */
    .key.white rect { fill: #C4C4C4; stroke: #6E6E6E; } .key.black rect { fill: #111111; stroke: #6E6E6E; } .key.lit.black rect { stroke: #DCDCDC; }`;
/** The selectors that belong to the skeleton: only the two texts above speak of them. */
export const SHARED_SELECTORS = [':root', '*', 'html, body', 'body', 'svg', '.wrap', '.wrap > :not(.switch)', '.row', '.field', '.buttons', 'label', 'button', 'select, button', 'button:disabled', 'button:focus-visible', 'button:focus-visible, select:focus-visible', 'button[aria-pressed="true"]', '.switch', '.switch button', '.switch button[aria-pressed="true"]', '#name', '#keyline', '#name, #staff, #chords, #keyline, #inst', '#inst', '#prompt', '#hint', '.score', '#counter', '.linkbtn', '#board', '#board b',
  '.key.white rect', '.key.black rect', '.key.lit.white rect', '.key.lit.black rect', '.key.black.lit text', '.key.inkey.white rect', '.key.inkey.black rect', '.staffline, .ledger', '.staffline, .ledger, .bar', '.sr', '.head', '.acc', '#staff path', '#kinds', '#kinds button'];
/** The rules of some style lines that are a tab's own: those of SHARED_SELECTORS are taken out, and the rules that set the older pages' widths; in a list with a pressed button of the skeleton only the tab's own part stays. */
export function ownStyle(lines) {
  const out = []; let text = lines.join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  text = text.replace(/@media \(max-width: \d+px\) \{ (?:\[data-mode|#kinds)[^\n]*\}\n?/g, '');
  for (const m of text.matchAll(/(@media [^{]+\{(?:[^{}]*\{[^{}]*\})+\s*\})|([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1]) { const dark = /^@media \(prefers-color-scheme: dark\) \{([\s\S]*)\}$/.exec(m[1].trim()); if (!dark) out.push(`  ${m[1].trim()}`); else { const own = ownStyle([dark[1]]); if (own.length) out.push(`  @media (prefers-color-scheme: dark) {\n${own.join('\n')}\n  }`); } continue; }
    const sel = m[2].trim().replace(/\s+/g, ' ').replace(/^\.switch button\[aria-pressed="true"\], /, ''); if (!SHARED_SELECTORS.includes(sel)) out.push(`  ${sel} {${m[3]}}`);
  }
  return out;
}
const inner = (s, by) => s.split('\n').map((l) => (l ? by + l : l)).join('\n');
export function buildTriadPage(vaultRoot) {
  const view = playerBlocks('').block('scale view'), gadget = (file) => buildTriadGadget(vaultRoot, TRIAD_FILES.find((f) => f.file === file), { back: true });
  const P = [parts('triad', buildTriadSettings(vaultRoot), view), ...['key', 'build', 'ear'].map((id) => parts(id, gadget(TRIAD_TABS[id][1]), view))];
  const blocks = Object.assign({}, ...P.map((p) => p.blocks));
  // the settings of the triad tab are read where its page part starts
  const t = P[0], cfg = t.core.findIndex((s) => s.names[0] === 'CFG'); if (cfg < 0) throw new Error('no CFG'); t.page = [t.core[cfg], t.core[cfg + 1]].map((s) => s.text).join('\n') + '\n' + t.page; t.core.splice(cfg, 2);
  // what a tab needs of the cores: once outside the tabs when every core that has the name says the same, else in the tab
  for (const p of P) p.need = needed(p.core, p.page + '\n' + (p.id === 'ear' ? '' : view));
  const says = new Map(); for (const p of P) for (const s of p.need) for (const n of s.names) says.set(n, (says.get(n) ?? new Set()).add(s.text));
  const same = (s) => s.names.length > 0 && s.names.every((n) => says.get(n).size === 1), shared = [], seen = new Set();
  for (const p of P) for (const s of p.need) if (same(s) && !seen.has(s.text)) { seen.add(s.text); shared.push(s.text); }
  // the staff and the voices stand outside the tabs: a name they use that two tabs say in different words (`noteWords`: a function in three, the spelling block's own in the fourth) stands there too, as the function
  const all = P.flatMap((p) => p.need); for (const s of needed(all, view + '\n' + WHOLE.map((n) => blocks[n]).join('\n'))) if (!same(s) && !seen.has(s.text) && /^  function /.test(s.text) && !shared.some((x) => x.startsWith(`  function ${s.names[0]}(`))) { seen.add(s.text); shared.push(s.text); }
  const after = { triad: 'sameStaff(staff, ST);', key: 'sameStaff(staff, ST);', build: 'sameStaff(staff, ST);', ear: '' }, ends = (p) => `      sameKeys(strip, keys);${after[p.id] && ` var drawn = render; render = function (words) { drawn(words); ${after[p.id]} }; render();`}\n`;
  const fn = (p) => `    function ${p.id}Tab() {\n${inner([...p.need.filter((s) => !same(s)).map((s) => s.text), p.page].join('\n'), '  ')}\n${ends(p)}${p.id === 'triad' ? '      again = render; return stop;' : '      again = render; return function () { if (ctx) { ctx.close(); ctx = null; } };'}\n    }`;
  const titles = Object.entries(TRIAD_TABS).map(([id, [label, file]]) => { const title = TRIAD_PLAYER_PAGES[file]?.title ?? /<title>(.*?)<\/title>/.exec(gadget(file))[1]; return `${id}: ${JSON.stringify(file in TRIAD_PLAYER_PAGES ? [label, title, 'triad'] : [label, title])}`; }).join(', ');
  const style = (p) => { const l = p.light, d = p.dark; return `<style>\n${l.join('\n')}${d.length ? `\n  @media (prefers-color-scheme: dark) {\n${d.join('\n')}\n  }` : ''}\n</style>`; };
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Triads</title>
<style>
  .sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: var(--muted); font-size: 13px; -webkit-text-size-adjust: 100%; }
${SHARED_LOOK}
  @media (prefers-color-scheme: dark) {
${SHARED_DARK}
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
    ST.top = TK_STAFF_TOP; ST.height = (ST.top - ST.bottom + 1) * ST.half;                         // 1323a: one height for the staff of every tab, the one that Key needs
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
  return withDevPanel(withGeneratedHeader(html, 'scripts/dev/make-triad-page.mjs', T), TRIAD_PAGE);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), text = buildTriadPage(vault);
  for (const root of [vault, ...take('--also').map(expand)]) { const out = path.join(root, TRIAD_PAGE); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${Buffer.byteLength(text)} bytes)`); }
}
