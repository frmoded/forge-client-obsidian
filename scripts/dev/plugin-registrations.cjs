#!/usr/bin/env node
// 2026-12-29-1320e - WHAT A BUILT PLUGIN REGISTERS: loads a built main.js (the full client or the slim widget plugin) with the fake Obsidian of fake-obsidian.cjs, runs its onload and prints one JSON line { err, bodyClass, counts, list }.
//   node scripts/dev/plugin-registrations.cjs <main.js> [ids of enabled plugins]      (the full client: under scripts/heavy-guard.sh)
const Module = require('module'), path = require('path'), { Window } = require('happy-dom'), fake = require('./fake-obsidian.cjs');
const win = new Window({ url: 'http://localhost/' });
for (const k of ['window', 'self', 'document', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'CustomEvent', 'Event', 'navigator', 'DOMParser', 'NodeFilter', 'requestAnimationFrame', 'cancelAnimationFrame', 'HTMLIFrameElement', 'SVGElement', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'ResizeObserver', 'localStorage']) Object.defineProperty(globalThis, k, { value: k === 'window' || k === 'self' ? win : win[k], configurable: true, writable: true });
const F = fake(win, { enabled: process.argv.slice(3) }), load = Module._load;
Module._load = function (name, ...rest) { return name === 'obsidian' ? F.obsidian : name === 'electron' || name.startsWith('@codemirror/') ? F.any(name) : load.call(this, name, ...rest); };
(async () => {
  const mod = require(path.resolve(process.argv[2])), plugin = new (mod.default ?? mod)(F.app, F.manifest), say = console.log; console.log = console.info = console.warn = () => {}; let err = null;
  try { await Promise.race([plugin.onload(), new Promise((r) => { setTimeout(r, 8000); })]); } catch (e) { err = String(e?.stack ?? e).split('\n').slice(0, 4).join(' | '); }
  await new Promise((r) => { setTimeout(r, 300); }); const list = {}; for (const [k, v] of F.log) (list[k] ??= []).push(v);
  say(JSON.stringify({ err, bodyClass: win.document.body.className, counts: Object.fromEntries(Object.entries(list).map(([k, v]) => [k, v.length])), list })); process.exit(0);
})();
