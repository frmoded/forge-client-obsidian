#!/usr/bin/env node
// 2026-12-24-1279 (goal h, stage h2) - writes the RHYTHM PAGE, music_instruments/resources/html/rhythm_show.html: the Rhythm Box (rhythm_box.html) with its pattern in the line that embeds it. It is CUT from the box's page: grid, circle, tools, sounds and timing are the box's text; taken out are the messages to the
// plugin, the four banks, the kits and the questions before an edit of a note; added are the reader of the line, Reset, `locked`, a dark palette and a grid that fits a narrow frame. A change of the box is a run of this script.
//   #meter=4/4&tempo=100&kick=x...|..x.|....|x...     x a hit, X an accent (112), o a soft hit (80), . a rest; | anywhere, for the eye; 4/4 also in 8 steps; &swing=0..100, &view=circle, &locked
//   node scripts/dev/make-rhythm-show.mjs [--vault ~/projects/music-theory] [--also <another vault root>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cut, withGeneratedHeader } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';

const SCRIPT = 'scripts/dev/make-rhythm-show.mjs', ROOT = path.resolve(import.meta.dirname, '../..');
export const RHYTHM_BOX_FILE = 'music_instruments/resources/html/rhythm_box.html', RHYTHM_SHOW_FILE = 'music_instruments/resources/html/rhythm_show.html';

/** The settings that say a pattern note's rhythm (its JSON), as the page reads them. */
export function rhythmLine(d) {
  const mark = (v) => v === true ? 'x' : v === 112 ? 'X' : v === 80 ? 'o' : v === false || v === 0 ? '.' : (() => { throw new Error(`no letter for the hit ${JSON.stringify(v)}`); })();
  const row = (cells) => cells.map((v, i) => (i && i % d.group_size === 0 ? '|' : '') + mark(v)).join('');
  return `#meter=${d.time_signature}&tempo=${d.tempo_bpm}${d.swing_pct ? `&swing=${d.swing_pct}` : ''}${Object.entries(d.channels).map(([ch, cells]) => `&${ch}=${row(cells)}`).join('')}`;
}

const OWN_CSS = `
  .row-pick:disabled, .step:disabled { cursor: default; }
  #bReset:disabled { opacity: 0.45; cursor: default; }
  .grid-wrap { min-width: 0; } .channel-row { grid-template-columns: 150px repeat(var(--steps), minmax(0, 1fr)); } .scroller { overflow-x: visible; }
  @media (max-width: 560px) { .channel-row { grid-template-columns: repeat(var(--steps), minmax(0, 1fr)); gap: 2px; } .channel-label { grid-column: 1 / -1; } .channel-label .row-pick { flex: 0 1 auto; } }
  @media (max-width: 400px) { .step-pos, .sliders .slider-field:last-child { display: none; } #timeSig { width: 72px; padding: 4px 4px; } @supports (field-sizing: content) { #timeSig { width: auto; min-width: 72px; field-sizing: content; } #viewMsg:empty { margin-left: -8px; } } .view-switch button { min-width: 48px; padding: 3px 6px; } #bReset { padding: 5px 8px; } }
  .locked .sliders, .locked .rhythm-tools, .locked .mini-btn, .locked #bReset, .locked .view-switch, .locked .view-msg, .locked .bpm button, .locked #timeSig { display: none; }
  .locked .channel-label .row-pick[aria-pressed="true"] { background: transparent; border-color: transparent; color: var(--muted); font-weight: 400; } .locked .bpm { border-color: transparent; } .locked svg.circle-svg .target { cursor: default; }
  @media (prefers-color-scheme: dark) { :root { color-scheme: dark; --paper: #1E1E1E; --ink: #DCDCDC; --muted: #ABABAB; --axis: #8F8F8F; --grid: #3A3A3A; --zero: #8A8178; --right-text: #D3B696; --derived: #8A9BB3; --highlight: #75560A; --accent: #FF6B6F; --btn: #2C2C2C; } }
`;
/** The reader of the line: pure, beside the box's own checks. */
const READER = `
var RS_ALSO = { "hi-hat": "hihat", high_conga: "conga_high", low_conga: "conga_low" }, RS_HIT = { x: true, X: 112, o: 80, ".": false };
function rsAsk(o) {
  function bad(message) { return { ok: false, message: message }; }
  var meter = o.meter === undefined ? "4/4" : String(o.meter), sig = TIME_SIGNATURES[meter], channels = {}, names = [], steps = null, k, i, name, row, tempo, swing, alt = EIGHTH_GRIDS[meter];
  if (Object.keys(o).length === 0) return bad("This page needs a rhythm in its line, like #meter=4/4&tempo=100&kick=x...|..x.|....|x...");
  if (!Object.prototype.hasOwnProperty.call(TIME_SIGNATURES, meter)) return bad("There is no meter \\"" + meter + "\\" here. The meters are 4/4, 3/4, 12/8, 6/8 and 5/4.");
  for (k in o) {
    if (["meter", "tempo", "swing", "view", "locked"].indexOf(k) >= 0) continue;
    name = RS_ALSO[k] || k; if (CHANNELS.indexOf(name) < 0) return bad("There is no instrument \\"" + k + "\\". The instruments are: " + CHANNELS.join(", ") + ".");
    row = String(o[k] === true ? "" : o[k]).replace(/[|\\s]/g, "").split("");
    for (i = 0; i < row.length; i++) if (!Object.prototype.hasOwnProperty.call(RS_HIT, row[i])) return bad("In " + name + " the letter \\"" + row[i] + "\\" is no step: write x for a hit, X for an accent, o for a soft hit and . for a rest.");
    if (steps === null && (row.length === sig.steps || (alt && row.length === alt.steps))) steps = row.length;
    if (row.length !== steps) return bad(name + " has " + row.length + " steps; " + meter + " has " + (steps === null ? sig.steps + (alt ? " (or " + alt.steps + ")" : "") : steps + " here") + ".");
    channels[name] = row.map(function (c) { return RS_HIT[c]; }); names.push(name);
  }
  if (!names.length) return bad("The line needs at least one instrument with its steps, like kick=x...|..x.|....|x...");
  tempo = o.tempo === undefined ? 120 : Number(o.tempo); if (o.tempo === true || Math.floor(tempo) !== tempo || tempo < MIN_BPM || tempo > MAX_BPM) return bad("The tempo must be a whole number from " + MIN_BPM + " to " + MAX_BPM + ".");
  swing = o.swing === undefined ? 0 : Number(o.swing); if (o.swing === true || Math.floor(swing) !== swing || swing < 0 || swing > 100) return bad("The swing must be a whole number from 0 to 100.");
  return { ok: true, view: o.view === "circle" ? "circle" : "grid", locked: !!o.locked, data: { time_signature: meter, steps: steps, group_size: steps === sig.steps ? sig.groupSize : alt.groupSizes[0], swing_pct: swing, tempo_bpm: tempo, channels: channels } };
}
`;
const START = `  // --- the line, and Reset -----------------------------------------------------------------------------------------------------
  function rhythmNow() { return buildRhythmData(timeSig, swingPct, bpm, patterns[bank], rows, { steps: steps, groupSize: groupSize }); }
  function commitChange() { $("bReset").disabled = JSON.stringify(rhythmNow()) === JSON.stringify(asks.data); }
  function setHostMsg(id, text) { $(id).textContent = text; }
@@SHOW_LOADED@@
  $("bReset").addEventListener("click", function () { showLoaded(parseRhythmLoad(asks.data).state); commitChange(); });
  window.__rs = { data: rhythmNow };
  showLoaded(parseRhythmLoad(asks.data).state); if (asks.view === "circle") setView("circle"); commitChange();
})();
}
</script>
</body>
</html>
`;

/** The page's text. Pure apart from reading the box and the locked score's template (the reader of a line's settings). */
export function buildRhythmShow(vaultRoot) {
  let h = fs.readFileSync(path.join(vaultRoot, RHYTHM_BOX_FILE), 'utf8');
  // 1331: the box's dark look stays in the box: this page has one of its own (OWN_CSS)
  h = h.replace(/  \/\* 2026-12-30-1331: the dark look \*\/\n  @media \(prefers-color-scheme: dark\) \{\n(?: {4}.*\n)+  \}\n/, '');
  // the box's comments speak of the plugin and of the drains; they stay in the box
  h = h.replace(/<style>[\s\S]*?<\/style>/, (s) => s.replace(/[ \t]*\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n/g, '\n')).replace(/<script>[\s\S]*<\/script>/, (s) => s.replace(/^[ \t]*\/\/.*\n/gm, '').replace(/[ \t]{2,}\/\/ .*$/gm, ''));
  const once = (a, b) => { if (h.split(a).length !== 2) throw new Error(`rhythm_box.html: "${a.trim().slice(0, 70)}" stands ${h.split(a).length - 1} times`); h = h.replace(a, () => b); };
  const swap = (from, to, by = '') => once(cut(h, from, to), by);
  once('<title>Rhythm Box</title>', '<title>Rhythm</title>'); once('<div class="wrap">', '<div class="wrap" id="wrap">');
  swap('  .banks {', '  #timeSig {'); swap('  .host-bar {', '  .view-switch {'); h = h.replace(/(background|fill): #fff\b/g, '$1: var(--btn)').replace(/2px #fff\b/g, '2px var(--btn)').replace(/color: #fff\b/g, 'color: var(--paper)'); once('  :root {\n', '  :root {\n    color-scheme: light; --btn: #FFFFFF;\n'); once('</style>', `${OWN_CSS.slice(1)}</style>`);
  swap('<div class="host-bar"', '<div class="transport">'); swap('<div class="banks"', '<div class="rhythm-tools"'); swap('  <select id="kitPick"', '  <select id="addInstrument"'); once('  <span class="view-msg"', '  <button type="button" id="bReset" disabled aria-description="Put the rhythm back as it was">Reset</button>\n  <span class="view-msg"');
  h = h.replace(/(<select id="timeSig"[^>]*? aria-description=")[^"]*"/, '$1A new meter starts from an empty bar; Reset brings the rhythm back."');
  swap('function cleanKits(', 'function channelsToOffer('); once('function channelsToOffer(', `${READER.slice(1)}${cut(fs.readFileSync(path.join(ROOT, T_SCORE), 'utf8'), '  function seSplit(', '  var SE_KINDS').replace(/^  /gm, '').trimEnd()}\nfunction channelsToOffer(`); swap('function autoHeightPlan(', 'var RS_ALSO');
  once('moveRing: moveRing, autoHeightPlan: autoHeightPlan,', 'moveRing: moveRing,'); once('cleanKits: cleanKits, channelsToOffer: channelsToOffer', 'polygonPoints_: 0, channelsToOffer: channelsToOffer, rsAsk: rsAsk, seSplit: seSplit'); once('polygonPoints_: 0, ', '');
  once('  var CHANNEL_LABEL = {', '  var asks = rsAsk(seSplit(location.hash)); if (!asks.ok) { $("wrap").textContent = asks.message; return; }\n  var LOCKED = asks.locked; document.body.classList.toggle("locked", LOCKED);\n  var CHANNEL_LABEL = {');
  once('  var kits = [], kitName = "";\n', ''); once('row.style.gridTemplateColumns = "150px repeat(" + steps + ", 1fr)";', 'row.style.setProperty("--steps", steps);'); once('      nameBtn.type = "button"; ', '      nameBtn.type = "button"; nameBtn.disabled = LOCKED; '); once('        btn.type = "button";\n', '        btn.type = "button"; btn.disabled = LOCKED;\n');
  swap('  function currentKit() {', '  function renderAddInstrument() {'); once('    renderKitPick();\n', ''); once('channelsToOffer(currentKit(), rows)', 'channelsToOffer(null, rows)'); once('(currentKit() ? "Add a row for another instrument of the " + kitName + " kit" : "Add a row for another instrument (bell, claves, congas)")', '"Add a row for another instrument (bell, claves, congas)"'); swap('  $("kitPick").addEventListener(', '  function renderMuteSolo() {');
  once('  function toggleStep(ch, s) {\n', '  function toggleStep(ch, s) {\n    if (LOCKED) return;\n'); once('  function selectChannel(ch) {\n', '  function selectChannel(ch) {\n    if (LOCKED) return;\n'); once('    if (!f || !cellEls[f.ring]) return;', '    if (LOCKED || !f || !cellEls[f.ring]) return;'); once('. Arrow keys move, Space toggles a hit.");', '." + (LOCKED ? "" : " Arrow keys move, Space toggles a hit."));'); once('cellEls[f.ring][f.step].setAttribute("tabindex", "0");\n      if', 'if (!LOCKED) cellEls[f.ring][f.step].setAttribute("tabindex", "0");\n      if');
  swap('    var action = { kind: "removerow"', '  function onAddInstrument(', '    applyWholePatternChange({ kind: "removerow", channel: ch });\n  }\n'); swap('  function rowHasHits(', '  function addRow(');
  swap('  Array.prototype.forEach.call(document.querySelectorAll(".banks button"), function (b) {', '  function applyTimeSig('); swap('  var pendingConfirm = null;', '  function applyWholePatternChange('); once('    else if (action.kind === "timesig" && MENU_GRIDS[action.next]) { $("timeSig").value = action.next; applyTimeSig(action.next); }\n', '');
  swap('  function confirmsFirst() {', '  var ctx = null;', '  $("timeSig").addEventListener("change", function (e) { applyTimeSig(e.target.value); commitChange(); });\n\n'); h = h.replace(/^    announcePlaying\((true|false)\);\n/gm, '');
  const loaded = cut(h, '  function showLoaded(state) {', '  function showStatus(').trimEnd().replace('    dismissConfirm();\n', '').replace(/^    Array\.prototype\.forEach\.call\(document\.querySelectorAll\("\.banks button"\).*\n/m, '');
  const at = h.indexOf('  var hostNote = ""'); if (at < 0) throw new Error('rhythm_box.html: the host part is not where it was'); h = h.slice(0, at) + START.replace('@@SHOW_LOADED@@', () => loaded);
  const left = /hostWindow|hostLoaded|hostMode|postToHost|askConfirm|dismissConfirm|pendingConfirm|announcePlaying|currentKit|kitPick|cleanKits|\.banks|@@/.exec(h); if (left) throw new Error(`rhythm_show.html: "${left[0]}" is left`);
  return withGeneratedHeader(h.replace(/\n{3,}/g, '\n\n'), SCRIPT, RHYTHM_BOX_FILE);
}
const T_SCORE = 'scripts/dev/templates/score-show/score-show.template.html';
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), text = buildRhythmShow(vault);
  for (const root of [vault, ...take('--also').map(expand)]) { const out = path.join(root, RHYTHM_SHOW_FILE); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${Buffer.byteLength(text)} bytes)`); }
}
