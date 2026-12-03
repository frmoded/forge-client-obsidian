#!/usr/bin/env node
// 2026-12-03-1088 - build the triads chapter's exercise gadgets from their templates (scripts/dev/templates/triads/), as make-circle-gadgets.mjs builds the circle ones: the piano voice block is copied byte for byte from
// scales/resources/html/scale_player.html (a test pins every copy identical), the caption comes from <vault>/captions.json (inside the figure, 2026-11-19-0940). Writes into the vault and every `--also` root.
//   node scripts/dev/make-triad-gadgets.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCaptions, withCaption } from './apply-captions.mjs';

const args = process.argv.slice(2);
const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
const vault = expand(take('--vault')[0] ?? '~/projects/music-theory');
const also = take('--also').map(expand);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const T = path.join(ROOT, 'scripts/dev/templates/triads');
export const TRIAD_FILES = [
  { file: 'triads/resources/html/triad_ear_name_the_triad.html', template: 'name-the-triad.template.html' },                // the note `hearing triads`
];
/** The gadget's text from its template: the piano voice of the Scales player in, the caption of captions.json in. Pure apart from reading the two inputs. */
export function buildTriadGadget(vaultRoot, f) {
  const player = fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8');
  const a = player.indexOf('  // ==== piano voice BEGIN'), e = player.indexOf('  // ==== piano voice END');
  if (a < 0 || e < a) throw new Error('scale_player.html has no "piano voice" block');
  const voice = player.slice(a, player.indexOf('\n', e));
  const filled = fs.readFileSync(path.join(T, f.template), 'utf8').replace('@@PIANO_VOICE@@', () => voice);
  if (/@@\w+@@/.test(filled)) throw new Error(`${f.file}: a placeholder is left`);
  const captions = readCaptions(vaultRoot); if (!captions[f.file]) throw new Error(`captions.json has no entry for ${f.file}`);
  return withCaption(vaultRoot, f.file, filled, captions);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  for (const f of TRIAD_FILES) {
    const text = buildTriadGadget(vault, f);
    for (const root of [vault, ...also]) { const out = path.join(root, f.file); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out}`); }
  }
}
