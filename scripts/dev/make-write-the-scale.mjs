#!/usr/bin/env node
// 2026-12-23-1235 - build the "write the scale" page (score widget step 4, build 1) from its template (scripts/dev/templates/scale-write-the-scale.template.html), as make-triad-gadgets.mjs builds the triads chapter's pages: the Scales player's prelude, scale core, piano voice and
// scale view are copied byte for byte from <vault>/scales/resources/html/scale_player.html (a test pins every copy identical), the spelling block goes in right after the scale core (withSpelling). 2026-12-23-1236: the piano voice too (Play). Writes into the vault and every `--also` root.
//   node scripts/dev/make-write-the-scale.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { playerBlocks, withGeneratedHeader, withSpelling } from './gadget-template-core.mjs';
import { isMain } from './is-main.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const T = path.join(ROOT, 'scripts/dev/templates');
/** This script's path as the file's header names it. */
export const WRITE_SCRIPT = 'scripts/dev/make-write-the-scale.mjs';
export const WRITE_FILES = [
  { file: 'scales/resources/html/scale_write_the_scale.html', template: 'scale-write-the-scale.template.html' },
];
/** The page's text from its template: the Scales player's blocks in, the spelling block after the scale core. Pure apart from reading the two inputs. */
export function buildWriteTheScale(vaultRoot, f) {
  const player = fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8');
  const { block: blockOf, prelude } = playerBlocks(player);
  const filled0 = fs.readFileSync(path.join(T, f.template), 'utf8')
    .replace('@@PRELUDE@@', () => prelude().replace(/^  /, ''))
    .replace('@@SCALE_CORE@@', () => blockOf('scale core'))
    .replace('@@PIANO_VOICE@@', () => blockOf('piano voice'))          // 2026-12-23-1236: Play
    .replace('@@SCALE_VIEW@@', () => blockOf('scale view'));
  const filled = withSpelling(filled0);
  if (/@@\w+@@/.test(filled)) throw new Error(`${f.file}: a placeholder is left`);
  return withGeneratedHeader(filled, WRITE_SCRIPT, `scripts/dev/templates/${f.template}`);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), also = take('--also').map(expand);
  for (const f of WRITE_FILES) {
    const text = buildWriteTheScale(vault, f);
    for (const root of [vault, ...also]) { const out = path.join(root, f.file); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${out} (${Buffer.byteLength(text)} bytes)`); }
  }
}
