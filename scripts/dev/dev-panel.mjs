// 2026-12-31-1346 (f10) - THE "SETTINGS" PANEL of a widget page: with `dev` after the page's `#` (never in a lesson) a folded line "Settings" stands under the widget, with one control for each setting that widget-settings.json lists for the page, and the
// embed line that gives the widget as it is set, to copy. One block, the same in every page but for its first line (the page and its settings); it stands before the widget's own program, so the program never sees `dev`; after every change the page is written into its frame anew, on the new line.
// Every generator of a page in widget-settings.json ends with withDevPanel(html, page).
import fs from 'node:fs';
import path from 'node:path';
import { isMain } from './is-main.mjs';

const LIST = JSON.parse(fs.readFileSync(new URL('./widget-settings.json', import.meta.url), 'utf8')), SETTINGS = LIST.pages;
const settingsOf = (page) => (SETTINGS[page] ?? LIST.retired[page])?.settings;          // 1357: a retired page that had the panel keeps it in its kept copy, byte for byte
export const BEGIN = '<script data-settings-panel>/* 1346: only with `dev` in the line */', END = '</script>\n';
/** The control a setting gets, from the words of the list: a tick box, a choice, a number, or a field. */
export function controlOf({ name, values, without }) {
  const words = [...values.matchAll(/`([^`]+)`/g)].map((m) => m[1]), range = /^`?(\d+)`? to `?(\d+)`?$/.exec(values), free = without.replace(/`/g, '').replace(/%23/g, '#');
  if (values === 'on') return [name, 'on'];
  if (range) return [name, 'number', free, +range[1], +range[2]];
  if (words.length && /^`[^`]+`(?:(?:,| or|; the lute also) `[^`]+`)*$/.test(values)) return [name, 'one', free, words];
  return [name, 'text', free];
}
export const panelSettings = (page) => (settingsOf(page) ?? []).filter((s) => s.name !== 'dev').map(controlOf);

const PROGRAM = String.raw`
(function () {
  if (location.hash.search(/[#&]dev(?=&|$)/) < 0) return;
  var line = location.hash.slice(1).split("&").filter(function (x) { return x && x !== "dev"; }), known = Object.keys(window), open = false, last = "", sounds = [], head = "", rest = "", down = false, due = false, copied = false;
  // in a note the frame is sandboxed: it can neither change its address nor load again. So the page's own source is kept (as text, before any of it runs) and written into the frame anew, with the line in place of location.hash
  document.write('<plaintext id="dev-source" hidden>');
  document.addEventListener("DOMContentLoaded", function () { rest = document.getElementById("dev-source").textContent; head = document.head.outerHTML; start(); });
  ["AudioContext", "webkitAudioContext"].forEach(function (name) { var Real = window[name]; if (Real) window[name] = function (o) { var c = new Real(o); sounds.push(c); return c; }; });
  function start() {
    var panel = document.getElementById("dev-panel"); if (panel) open = panel.open;
    if (due) { var at = document.activeElement && document.activeElement.getAttribute("data-setting"); if (at) last = at; } due = down = false;
    sounds.splice(0).forEach(function (c) { if (c.state !== "closed") c.close(); });
    var i; for (i = setTimeout(function () {}, 0); i > 0; i--) clearTimeout(i); for (i = requestAnimationFrame(function () {}); i > 0; i--) cancelAnimationFrame(i);
    Object.keys(window).forEach(function (k) { if (known.indexOf(k) < 0) try { delete window[k]; } catch (e) { /* it stays */ } });
    var hash = JSON.stringify(line.length ? "#" + line.join("&") : "").replace(/</g, "\\u003c");
    document.open(); document.write("<!DOCTYPE html>\n<html lang=\"en\">\n" + head + "\n<body>\n" + rest.split("location.hash").join(hash)); document.close(); build();
  }
  function make(tag, words, up) { var e = document.createElement(tag); if (words) e.textContent = words; if (up) up.appendChild(e); return e; }
  function words() { return PAGE + (line.length ? "#" + line.join("&") : ""); }
  function nameOf(part) { return part.split("=")[0]; }
  function valueOf(name) { var p = line.filter(function (x) { return nameOf(x) === name; })[0]; if (p === undefined) return null; p = p.indexOf("=") < 0 ? "" : p.slice(p.indexOf("=") + 1); try { return decodeURIComponent(p); } catch (e) { return p; } }
  function set(name, v) {
    var part = v === true ? name : v === null || !v.trim() ? null : name + "=" + v.trim().replace(/[%#&"<>\x60]|[^\x21-\x7e]+/g, encodeURIComponent), i = line.map(nameOf).indexOf(name);
    if (i < 0) { if (part) line.push(part); } else if (part) line[i] = part; else line.splice(i, 1);
    last = name; copied = false; if (!down) return start(); due = true; document.querySelector("#dev-panel code").textContent = words();          // a press elsewhere ended the writing: that press comes first, then the widget starts anew
  }
  function control(s, box) {
    var row = make("label", s[0] + " ", box), v = valueOf(s[0]), e;
    if (s[1] === "one") {
      e = make("select", "", row); make("option", s[2] ? "not set: " + s[2] : "not set", e).value = ""; s[3].concat(v && s[3].indexOf(v) < 0 ? [v] : []).forEach(function (x) { make("option", x, e).value = x; });
    } else { e = make("input", "", row); e.type = s[1] === "on" ? "checkbox" : s[1]; if (s[1] === "number") { e.min = s[3]; e.max = s[4]; } if (s[2]) e.placeholder = s[2]; }
    e.setAttribute("data-setting", s[0]); if (s[1] === "on") e.checked = v !== null; else e.value = v === null ? "" : v;
    e.addEventListener("change", function () { set(s[0], s[1] === "on" ? e.checked || null : e.value); });
    if (s[0] === last) e.focus({ preventScroll: true });
  }
  function build() {
    var style = make("style", "#dev-panel { box-sizing: border-box; max-width: 100%; margin: 8px 0 0; padding: 0 4px; font: 13px/1.5 system-ui, sans-serif; color: var(--ink, CanvasText); text-align: left; } #dev-panel summary { cursor: pointer; } #dev-panel:not([open]) > :not(summary) { display: none; } #dev-panel .set { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 6px 0; } #dev-panel label { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; } #dev-panel input, #dev-panel select, #dev-panel button { font: inherit; color: inherit; background: var(--btn, Canvas); border: 1px solid var(--axis, GrayText); border-radius: 4px; padding: 2px 6px; margin: 0; min-width: 0; max-width: 100%; } #dev-panel input[type=text] { width: 150px; } #dev-panel input[type=number] { width: 64px; } #dev-panel code { display: block; margin: 0 0 6px; font: 12px/1.5 ui-monospace, monospace; overflow-wrap: anywhere; user-select: all; }", document.head);
    var panel = make("details", "", document.body), copy, box, named = SETTINGS.map(function (s) { return s[0]; });
    panel.id = "dev-panel"; panel.open = open; make("summary", "Settings", panel); box = make("div", "", panel); box.className = "set";
    SETTINGS.concat(line.map(nameOf).filter(function (n, i, all) { return named.indexOf(n) < 0 && all.indexOf(n) === i; }).map(function (n) { return [n, valueOf(n) === "" ? "on" : "text", ""]; })).forEach(function (s) { control(s, box); });
    make("code", words(), panel); copy = make("button", copied ? "Copied" : "Copy the line", panel); copy.type = "button";
    copy.addEventListener("click", function () {
      var field = make("textarea", "", panel), ok = false; field.value = words(); field.style.cssText = "position: fixed; opacity: 0;"; field.focus({ preventScroll: true }); field.select(); try { ok = document.execCommand("copy"); } catch (e) { /* the line is there to select */ } field.remove(); copy.focus();
      copied = ok; copy.textContent = ok ? "Copied" : "Select the line and copy it";
    });
    document.addEventListener("pointerdown", function () { down = true; }, true); ["pointerup", "pointercancel"].forEach(function (type) { document.addEventListener(type, function () { down = false; if (due) setTimeout(start, 0); }, true); });
    document.addEventListener("change", function (e) { if (e.target.id === "use" && panel.isConnected) { line = (e.target.value + "&menu").split("&").filter(Boolean); last = ""; copied = false; open = panel.open; panel.remove(); build(); } });          // the page's own menu of uses starts the widget anew by itself
  }
})();
`;
/** The page without the panel's block. */
export function withoutDevPanel(html) { const a = html.indexOf(BEGIN); return a < 0 ? html : html.slice(0, a) + html.slice(html.indexOf(END, a) + END.length); }
/** The page with the panel's block as the list has it now, before everything else in its body; a page of no list comes back as it is. */
export function withDevPanel(html, page) {
  if (!settingsOf(page)) return html;
  const bare = withoutDevPanel(html); if (bare.split('<body>\n').length !== 2) throw new Error(`${page}: no single <body> line`);
  return bare.replace('<body>\n', () => `<body>\n${BEGIN}` + PROGRAM.replace('(function () {\n', () => `(function () {\n  var PAGE = ${JSON.stringify(page)}, SETTINGS = ${JSON.stringify(panelSettings(page))};\n`) + END);
}
// instruments.html and interval_widget.html are written by hand: a change of the list or of the panel reaches them (and every other page) with
//   node scripts/dev/dev-panel.mjs --vault <vault>
if (isMain(import.meta.url)) {
  const [flag, vault, more] = process.argv.slice(2); if (flag !== '--vault' || !vault || more) { console.error('usage: node scripts/dev/dev-panel.mjs --vault <vault>'); process.exit(2); }
  for (const page of Object.keys(SETTINGS)) { const file = path.join(vault, page), was = fs.readFileSync(file, 'utf8'), now = withDevPanel(was, page); if (now !== was) fs.writeFileSync(file, now); console.log(`${page}: ${now === was ? 'up to date' : 'written'}`); }
}
