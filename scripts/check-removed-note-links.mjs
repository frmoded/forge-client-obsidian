#!/usr/bin/env node
// 2026-12-18-1190 (Forge removal, step 2's proof) — does any note still point into the notes that step 3b deletes from the music-theory vault?
//   node scripts/check-removed-note-links.mjs <vault dir> [--list <file>] [--vault-name <name>]
// The removal set is scripts/removed-notes.txt (`<vault>/<path>.md` lines; the lines of the vault named `--vault-name`, default the folder name of <vault dir>, are used). Reports, from notes OUTSIDE the set: every `[[...]]` and
// `data-href` link into it, every AMBIGUOUS name (shared with a kept note), every "Press Run" / "Forge-click" / "click Run"; README.md and the `*_bu.md` backups on their own lines (allowed to remain until later).
// Exit codes: 0 no problem outside README and the backups, 1 problems, 2 usage / nothing to look at.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRemovedNoteLinks, readVaultNotes } from './check-removed-note-links-core.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
let dir = null, listFile = path.join(here, 'removed-notes.txt'), vaultName = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--list') listFile = argv[++i];
  else if (argv[i] === '--vault-name') vaultName = argv[++i];
  else if (dir === null) dir = argv[i];
  else { console.error(`check-removed-note-links: unexpected argument ${argv[i]}`); process.exit(2); }
}
if (dir === null) { console.error('usage: node scripts/check-removed-note-links.mjs <vault dir> [--list <file>] [--vault-name <name>]'); process.exit(2); }
if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) { console.error(`check-removed-note-links: not a directory: ${dir}`); process.exit(2); }
if (!fs.existsSync(listFile)) { console.error(`check-removed-note-links: no such list: ${listFile}`); process.exit(2); }
vaultName ??= path.basename(path.resolve(dir));

const removed = fs.readFileSync(listFile, 'utf8').split(/\r?\n/).map((l) => l.replace(/^\s*#.*$/, '').trim()).filter((l) => l.startsWith(`${vaultName}/`)).map((l) => l.slice(vaultName.length + 1));
let r;
try { r = checkRemovedNoteLinks({ notes: readVaultNotes(dir), removed }); } catch (e) { console.error(String(e.message ?? e)); process.exit(2); }

const out = (s = '') => console.log(s);
out(`check-removed-note-links: ${path.resolve(dir)} (${r.notes} notes, ${r.inSet} in the removal set of "${vaultName}"${r.absent.length > 0 ? `, ${r.absent.length} of them already gone from the vault` : ''})`);
const section = (title, rows, fmt) => { out(`\n${title} (${rows.length})`); for (const x of rows) out(`  ${fmt(x)}`); };
section('LINKS into the removal set from notes outside it', r.links, (l) => `${l.file}:${l.line}  ${l.raw}  ->  ${l.note}`);
section('AMBIGUOUS names (a removed note and a kept note share them)', r.ambiguous, (l) => `${l.file}:${l.line}  ${l.raw}  ->  ${l.candidates.join(' | ')}`);
section('WORDING "Press Run" / "Forge-click" / "click Run" outside the set', r.wording, (w) => `${w.file}:${w.line}  ${w.word}`);
for (const [title, b] of [['README.md (allowed to remain until later)', r.readme], ['*_bu.md backups (allowed to remain until later)', r.backups]]) {
  out(`\n${title}: ${b.links.length} link(s), ${b.ambiguous.length} ambiguous, ${b.wording.length} wording(s)`);
  for (const l of [...b.links, ...b.ambiguous]) out(`  ${l.file}:${l.line}  ${l.raw}`);
  for (const w of b.wording) out(`  ${w.file}:${w.line}  ${w.word}`);
}
out(`\nRESULT: ${r.problems} ${r.problems === 1 ? 'problem' : 'problems'} outside README.md and the backups`);
process.exit(r.problems > 0 ? 1 : 0);
