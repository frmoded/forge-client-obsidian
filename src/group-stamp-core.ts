// 2026-12-05-1111 (stage B, the migration) - the fingerprint every group of the prompt stack carries (`h`), moved here UNCHANGED from group-core.ts, and the group of ONE line the migration gives each line no prompt wrote. A leaf with no list-model
// core: the migration (list-migration-core.ts) runs in both editions, and a stack it writes must be one the prompt stack (group-core.ts, music edition) believes, so both stamp with this one function.
import { contentFingerprint } from './rhythm-edit-core.ts';
import type { Group, Old } from './group-core.ts';

/** The fingerprint of the first `len` lines as a push left them (`after`), with the positions it wrote and the lines it replaced. */
export const groupStamp = (after: readonly string[], at: readonly number[], rep: readonly Old[]): string => contentFingerprint(JSON.stringify([after, at, rep.map((r) => [r.i, r.t])]));

/** The group of line `k` (1-based) of `upTo` (the clean lines 1..k as they stand when it is pushed: it is the last of them), typed, with `words` as its words. */
export const oneLineGroup = (words: string, upTo: readonly string[], ts: number): Group => {
  const k = upTo.length;
  return { p: words, n: 1, at: k, rep: [], who: 'typed', ts, len: k, h: groupStamp(upTo, [k], []) };
};
