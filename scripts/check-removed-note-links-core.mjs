// 2026-12-18-1190 (Forge removal, step 2's proof) — which notes still point into the set of notes step 3b deletes. Pure: `notes` = [{ rel, text }] (every note of the vault, `rel` = path inside the vault, with `.md`),
// `removed` = the removal set as `rel`s. A link is a wikilink `[[target#heading|alias]]` (an embed `![[...]]` included) or a `data-href="target"` of a nav block, from a note OUTSIDE the set. A target is resolved the way Obsidian
// does: an exact path wins; otherwise every note whose path ends with `/target` (a bare name is the last part). All candidates in the set = a link into it; some in the set and some not = AMBIGUOUS (listed, never hidden:
// `[[chord_progression]]` names both the action note and the teaching note); none = not our business (a dead link is another check). The three wordings "Press Run", "Forge-click", "click Run" (any letter case) are
// reported outside the set too. README.md and the `*_bu.md` backups are reported on their own and are not problems (allowed to remain until later). It THROWS when it looked at nothing (no notes, an empty set).
// It works both BEFORE step 3b and AFTER it: a removed note's name stays in the resolution pool whether or not its file is still in the vault (so a link left pointing at a deleted note is still found, not read as a dead link nobody
// owns), and the entries whose file is already gone are returned as `absent` (information, not an error: the list itself is pinned by scripts/removed-notes-fixtures.test.mjs).
import fs from 'node:fs';
import path from 'node:path';

const WORDING = /press run|forge-click|click run/gi;
const LINK = /!?\[\[([^\]\n]*)\]\]|data-href="([^"\n]*)"/g;
const stem = (rel) => rel.replace(/\.md$/i, '');
/** `[[a/b#heading|alias]]`, `data-href="a/b"` -> `a/b` (no leading slash, no `.md`, no heading, no alias). */
const normalise = (t) => stem(t.split('|')[0].split('#')[0].trim().replace(/^\/+/, ''));

/** Every `.md` note under `dir` as `[{ rel, text }]`, sorted, skipping hidden folders (.obsidian, .git, .forge) and node_modules. */
export function readVaultNotes(dir) {
  const out = [];
  const walk = (d, base) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const rel = base ? `${base}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(d, e.name), rel);
      else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) out.push({ rel, text: fs.readFileSync(path.join(d, e.name), 'utf8') });
    }
  };
  walk(dir, '');
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

export function checkRemovedNoteLinks({ notes, removed }) {
  if (!Array.isArray(notes) || notes.length === 0) throw new Error('checkRemovedNoteLinks: no notes were given — it looked at nothing');
  if (!Array.isArray(removed) || removed.length === 0) throw new Error('checkRemovedNoteLinks: an empty removal set — it looked at nothing');
  const present = notes.map((n) => n.rel);
  const absent = removed.filter((r) => !present.includes(r));
  const set = new Set(removed);
  const lower = [...new Set([...present, ...removed])].map((rel) => ({ rel, key: stem(rel).toLowerCase() }));
  const resolve = (target) => {
    const t = target.toLowerCase();
    if (t === '') return [];
    const exact = lower.filter((x) => x.key === t);
    return (exact.length > 0 ? exact : lower.filter((x) => x.key.endsWith(`/${t}`))).map((x) => x.rel);
  };
  const empty = () => ({ links: [], ambiguous: [], wording: [] });
  const buckets = { main: empty(), readme: empty(), backups: empty() };
  for (const note of notes) {
    if (set.has(note.rel)) continue;
    const b = note.rel === 'README.md' ? buckets.readme : note.rel.endsWith('_bu.md') ? buckets.backups : buckets.main;
    note.text.split(/\r?\n/).forEach((text, i) => {
      const line = i + 1;
      for (const m of text.matchAll(LINK)) {
        const raw = m[0], target = normalise(m[1] ?? m[2]);
        const c = resolve(target);
        const inSet = c.filter((x) => set.has(x));
        if (inSet.length === 0) continue;
        if (inSet.length === c.length) b.links.push({ file: note.rel, line, raw: raw.replace(/^!/, ''), target, note: inSet[0] });
        else b.ambiguous.push({ file: note.rel, line, raw: raw.replace(/^!/, ''), target, candidates: c });
      }
      for (const m of text.matchAll(WORDING)) b.wording.push({ file: note.rel, line, word: m[0] });
    });
  }
  const m = buckets.main;
  return { links: m.links, ambiguous: m.ambiguous, wording: m.wording, readme: buckets.readme, backups: buckets.backups, notes: notes.length, inSet: set.size, absent, problems: m.links.length + m.ambiguous.length + m.wording.length };
}
