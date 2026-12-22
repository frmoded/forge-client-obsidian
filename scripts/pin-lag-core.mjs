// 2026-12-22-1230 - the pure parts of the pin check's report (scripts/pin-lag-report.mjs, used by scripts/drain-matrix.sh `pin_check`): which commits the vault repo is ahead of the detached clone by, which files they touch, and which of those files the bundle carries.
// The bundle's own rule is scripts/exclusions.mjs (what scripts/sync-bundled-vault.mjs skips): a file is carried when none of its path segments is an excluded name.
import { isExcludedName } from './exclusions.mjs';

/** True when the bundle would carry this vault-relative path. */
export const carriedByBundle = (rel) => String(rel).split('/').filter(Boolean).every((seg) => !isExcludedName(seg));

/** Parse `git log --no-renames --name-only --format=%x01%h%x09%s` into [{ sha, subject, files }], oldest last as git prints (newest first). */
export function parseAheadLog(text) {
  const commits = [];
  for (const block of String(text ?? '').split('\x01').slice(1)) {
    const [head, ...rest] = block.split('\n'), tab = head.indexOf('\t');
    commits.push({ sha: tab < 0 ? head.trim() : head.slice(0, tab), subject: tab < 0 ? '' : head.slice(tab + 1).trim(), files: rest.map((l) => l.trim()).filter(Boolean) });
  }
  return commits;
}

/** { commits: [{ sha, subject, files: [{ path, carried }] }], carriedFiles: [paths], noneCarried }. */
export function classifyAhead(commits) {
  const out = (commits ?? []).map((c) => ({ sha: c.sha, subject: c.subject, files: c.files.map((path) => ({ path, carried: carriedByBundle(path) })) }));
  const carriedFiles = [...new Set(out.flatMap((c) => c.files.filter((f) => f.carried).map((f) => f.path)))];
  return { commits: out, carriedFiles, noneCarried: carriedFiles.length === 0 };
}

/** The report: the commits ahead, each with its files marked, then the verdict in one line. */
export function reportText(c, { have = '', want = '' } = {}) {
  const n = c.commits.length, lines = [`the vault repo is ${n} commit${n === 1 ? '' : 's'} ahead of the pin clone${have && want ? ` (${String(have).slice(0, 8)} to ${String(want).slice(0, 8)})` : ''}:`];
  for (const k of c.commits) { lines.push(`  ${k.sha} ${k.subject}`); for (const f of k.files) lines.push(`      ${f.path}  (${f.carried ? 'carried by the bundle' : 'not carried by the bundle'})`); if (!k.files.length) lines.push('      (no files)'); }
  lines.push(c.noneCarried ? 'none of these files is carried by the bundle, so the bundle is not behind them' : `the bundle carries ${c.carriedFiles.length} of these files (${c.carriedFiles.slice(0, 5).join(', ')}${c.carriedFiles.length > 5 ? ', ...' : ''}): the bundle would be ahead of the vault under test`);
  return lines.join('\n');
}
