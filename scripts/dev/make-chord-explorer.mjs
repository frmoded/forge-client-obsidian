#!/usr/bin/env node
// 2026-12-24-1278 (goal h, stage h1) - writes the CHORD EXPLORER, chord/resources/html/chord_explorer.html, from scripts/dev/templates/chord-explorer/chord-explorer.template.html: one page with settings in its address for the five notes on chords. The staff, the spelling and the piano are the
// blocks every page has; the styles, the triads and the neck are CUT from the triad player's template (1243), the settings' reader from the locked score's (1268).
//   node scripts/dev/make-chord-explorer.mjs [--vault ~/projects/music-theory] [--also <another vault root>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cut, optional, playerBlocks, scoreViewTemplate, spellingTemplate, withGeneratedHeader } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';
import { withDevPanel } from './dev-panel.mjs';

const SCRIPT = 'scripts/dev/make-chord-explorer.mjs', T = 'scripts/dev/templates', TEMPLATE = `${T}/chord-explorer/chord-explorer.template.html`, ROOT = path.resolve(import.meta.dirname, '../..');
export const CHORD_EXPLORER_FILE = 'chord/resources/html/chord_explorer.html';
const rd = (f) => fs.readFileSync(path.join(ROOT, T, f), 'utf8');
/** The page's text. Pure apart from reading the templates and the Scales player. */
export function buildChordExplorer(vaultRoot) {
  const { block, prelude } = playerBlocks(fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8')), triads = optional(optional(optional(rd('triads/triad-player.template.html'), 'key', true), 'neck', false), 'noneck', true);          // 1311: the parts the merged triad page leaves out are marked; this page has them all. 2026-12-29-1323b: its guitar is a picture (the piano sounds), so it keeps the neck as it was
  const parts = {
    TRIAD_CSS: () => cut(triads, '  :root { color-scheme: light;', '<!-- chords BEGIN -->\n  #lane').trimEnd(), PRELUDE: prelude, SPELLING: spellingTemplate, SPLIT: () => cut(rd('score-show/score-show.template.html'), '  function seSplit(', '  var SE_KINDS').trimEnd(),
    TRIAD_CORE: () => cut(triads, '  // ==== triad player core BEGIN', '@@PIANO_VOICE@@').trimEnd(), PIANO_VOICE: () => block('piano voice'), SCALE_VIEW: scoreViewTemplate, NECK: () => cut(triads, '  function drawNeck(t) {', '  function render() {').trimEnd(),
  };
  const out = rd('chord-explorer/chord-explorer.template.html').replace(/@@(\w+)@@/g, (all, name) => { if (!parts[name]) throw new Error(`chord_explorer.html: no part ${all}`); return parts[name](); });
  if (/@@\w+@@|<!-- \w+ (BEGIN|END) -->/.test(out)) throw new Error('chord_explorer.html: a placeholder is left');
  return withDevPanel(withGeneratedHeader(out, SCRIPT, TEMPLATE), CHORD_EXPLORER_FILE);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), text = buildChordExplorer(vault);
  for (const root of [vault, ...take('--also').map(expand)]) { const out = path.join(root, CHORD_EXPLORER_FILE); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${Buffer.byteLength(text)} bytes)`); }
}
