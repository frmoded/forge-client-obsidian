// v0.2.260 drain 2026-07-03-1400 §Option A — per-file hash cache to
// identify the "just edited" facet independent of stored-hash residual
// drift.
//
// Why: drain 1400's initial semantic (facet-edit-canonical-flip-core)
// used stored_hash mismatches to detect drift. When a note has
// residual drift across multiple facets (stale hashes accumulated
// across sessions), the mismatches don't tell us WHICH facet was
// just edited. The driver's slow_burn.md rehearsal surfaced this:
// 3-way drift + Description edit produced source=recipe because
// downstream-wins picked the wrong "fresh" candidate.
//
// Fix: track last-known body hashes per file in an in-memory cache.
// On each modify event, compare CURRENT hashes to CACHED (not to
// stored_hash). The facet whose current hash differs from cached IS
// the freshly-edited one — regardless of stored_hash state.
//
// Bootstrap: cache is populated on plugin load (onLayoutReady iterates
// open files) and on file-open events. First modify on a fresh entry
// updates cache without writing source (no baseline to compare
// against).

import type { SourceLayer } from './facet-hash-core.ts';

/** Snapshot of the three facet body hashes for a single file.
 *
 *  `pyDerivedFrom` (drain 2026-09-08-1240) is optional so every
 *  existing call site and test fixture that builds this shape with
 *  only the three body hashes keeps compiling unchanged. It caches
 *  the note's `python_derived_from_recipe_hash` frontmatter value AT
 *  THE TIME this snapshot was taken — not a body hash, the lineage
 *  STAMP itself — so the next observation can tell whether the stamp
 *  moved (a write just (re)asserted derivation) or sat still (nothing
 *  wrote frontmatter since we last looked). See Gate M below. */
export interface FacetHashes {
  desc: string;
  recipe: string;
  python: string;
  pyDerivedFrom?: string | null;
}

/** Determine which facet was just edited given current vs cached hashes.
 *
 *  Returns:
 *    - `null` when cached is null (no baseline) or nothing changed.
 *    - The facet name when exactly one facet's hash differs.
 *    - Upstream-most CHANGED facet when multiple differ. The common
 *      cause is not a human paste spanning facets but an EXTERNAL
 *      REWRITE — `git restore`, `cp`, a sync tool — replacing the file
 *      under the plugin. See the tiebreak comment in the body for what
 *      that does and does not guarantee; in short, it cannot resolve
 *      to 'python', but it does not always resolve to 'description'.
 *
 *  This function does NOT read stored_hash. It only considers what
 *  changed since we last observed the file body.
 */
export function identifyEditedFacet(
  current: FacetHashes,
  cached: FacetHashes | null,
): 'description' | 'recipe' | 'python' | null {
  if (cached === null) return null;
  const changed: Array<'description' | 'recipe' | 'python'> = [];
  if (current.desc !== cached.desc) changed.push('description');
  if (current.recipe !== cached.recipe) changed.push('recipe');
  if (current.python !== cached.python) changed.push('python');
  if (changed.length === 0) return null;
  // CW-1800 (2026-07-06 driver call) — upstream-wins tiebreak on
  // multi-facet change. External file rewrites (cp / git checkout /
  // sync tools) change all three facets simultaneously; pre-CW-1800
  // downstream-wins wrongly attributed them to a Python edit and
  // flipped source_facet: python. Description + Recipe subsequently
  // rendered `— ignored` and L45 short-circuited through the Python
  // facet even when cohort didn't Python-edit. Single-facet cases are
  // unaffected — `changed[0]` equals `changed[length-1]` when only one
  // facet moved.
  //
  // WHAT THIS ACTUALLY GUARANTEES (drain 2026-08-25-1000, correcting
  // an overstatement that stood here). This is upstream-most CHANGED,
  // not upstream-most. The old wording — "Description-authored intent
  // survives external rewrites" — is true only when the rewrite also
  // touched the Description. When a rewrite moves Recipe and Python
  // but leaves Description alone, this returns 'recipe' and the note's
  // `source_facet` flips description → recipe.
  //
  // That is not hypothetical: it is exactly what a `git restore` of a
  // note carrying machine write-back does, and it happened to
  // forge-tutorial's cheer.md during drain 0130. Reproduced against
  // these functions in `source-facet-external-rewrite.test.ts`.
  //
  // The guarantee that DOES hold, and the one CW-1800 was really
  // bought for: **a multi-facet change can never resolve to 'python'**,
  // because Description and Recipe both precede it in `changed`. That
  // matters more since drain 0110, which made the ENGINE route on
  // `source_facet` — so 'python' is the one value an unprompted flip
  // could use to change which code executes. It is unreachable here
  // unless Python is the sole facet that moved, i.e. a real, targeted
  // Python edit.
  return changed[0];
}

/** Compute the source_facet value to write given the edit-tracker's
 *  determination + the currently-stored source value.
 *
 *  When editedFacet is null (no cached baseline OR no change), keep
 *  storedSource as-is. Return null to signal "no write needed."
 *
 *  When editedFacet matches storedSource, no write is needed
 *  (idempotent).
 *
 *  When editedFacet differs from storedSource, return the new
 *  value.
 */
export function decideSourceWrite(
  editedFacet: 'description' | 'recipe' | 'python' | null,
  storedSource: SourceLayer | null,
): SourceLayer | null {
  if (editedFacet === null) return null;
  if (editedFacet === storedSource) return null;
  return editedFacet;
}

/** v0.2.286 back-compat alias — `decideSourceWrite` was named
 *  `decideCanonicalWrite` before the S9 field rename (drain
 *  2026-07-09-1600). External callers can continue to import the old
 *  name for one release cycle.
 *  TODO: delete in v0.2.290. */
export const decideCanonicalWrite = decideSourceWrite;

/** A facet's STORED hash (frontmatter), as opposed to `FacetHashes`'
 *  in-memory-cache snapshot. `null` means the facet has never been
 *  stamped (absent frontmatter field), not "empty string." */
export interface StoredFacetHashes {
  desc: string | null;
  recipe: string | null;
  python: string | null;
}

/** computeFacetHash(''): the SHA-256 of no text. */
const EMPTY_FACET_HASH = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

/** Which facets moved since the last observation. Extracted at drain
 *  2026-08-25-1060 so the decision layer can see the whole change set,
 *  not just its upstream-most member.
 *
 *  COLD-CACHE FALLBACK (2026-09-14, hello_world.md bug). `cached ===
 *  null` used to mean "no baseline, report nothing changed" — which
 *  reads a genuine first edit on a note the in-memory cache hasn't
 *  observed yet as a no-op. main.ts seeds the cache on file-open and
 *  via an onLayoutReady sweep for already-open tabs, but neither is
 *  awaited by the modify handler, so a cold cache is reachable via a
 *  race (or any other bootstrap path not yet enumerated) — the exact
 *  trigger for the hello_world.md incident was not conclusively
 *  pinned, so this fixes every possible cause rather than one
 *  hypothesized trigger. When the caller passes `storedHashes` (the
 *  note's OWN frontmatter hash fields), a cold cache falls back to
 *  comparing against those instead of silently reporting no change —
 *  slower (one extra frontmatter read upstream) but never silently
 *  wrong, matching the ORIGINAL stored-hash-based mechanism this
 *  cache-based one replaced (see this file's own header comment).
 *  Omitting `storedHashes` preserves the pre-fallback behavior for
 *  any caller that hasn't threaded it through. A `null` stored value
 *  (facet never stamped) is treated as "no baseline for THIS facet
 *  either" — non-empty current content still counts as changed,
 *  matching this codebase's general absence-is-not-evidence-of-no-
 *  content convention (the e3b0c442… empty-string-sentinel pattern
 *  used elsewhere for unstamped facets). */
export function changedFacets(
  current: FacetHashes,
  cached: FacetHashes | null,
  storedHashes?: StoredFacetHashes,
): Array<'description' | 'recipe' | 'python'> {
  if (cached === null) {
    if (!storedHashes) return [];
    const changed: Array<'description' | 'recipe' | 'python'> = [];
    // 2026-12-24-1264: a facet with no text and no stamp has not changed. `current` holds hashes, and the hash of no text is not '': a pasted note without a Python section read as "Python was edited" and lost its source.
    const moved = (now: string, stored: string | null): boolean => (stored === null ? now !== '' && now !== EMPTY_FACET_HASH : now !== stored);
    if (moved(current.desc, storedHashes.desc)) changed.push('description');
    if (moved(current.recipe, storedHashes.recipe)) changed.push('recipe');
    if (moved(current.python, storedHashes.python)) changed.push('python');
    return changed;
  }
  const changed: Array<'description' | 'recipe' | 'python'> = [];
  if (current.desc !== cached.desc) changed.push('description');
  if (current.recipe !== cached.recipe) changed.push('recipe');
  if (current.python !== cached.python) changed.push('python');
  return changed;
}

/** Decide the `source_facet` write from the full change set.
 *
 *  Drain 2026-08-25-1060 §1 — CW-1800 REFINEMENT, driver adopted.
 *
 *  THE CARVE-OUT: when SEVERAL facets moved and the stored
 *  `source_facet` names one that did NOT move, keep the stored value.
 *  A rewrite that never touched the facet a note points at is not
 *  evidence about where that note's truth lives.
 *
 *  Concretely: a `git restore` of a note carrying machine write-back
 *  moves Recipe and Python and leaves Description alone. Before this,
 *  upstream-wins read that as "the Recipe was just edited" and flipped
 *  `description` -> `recipe`. Drain 1000 reproduced exactly that on
 *  forge-tutorial's cheer.md.
 *
 *  THE TRADE, accepted on the record: a genuine hand edit spanning
 *  Recipe AND Python on a Description-sourced note now also keeps
 *  `description`. CW-1800's own comment calls multi-facet human edits
 *  rare and external rewrites the common case; that is the reasoning.
 *
 *  Single-facet changes are untouched — editing the Recipe of a
 *  Description-sourced note still makes the Recipe the source.
 *
 *  THE GUARANTEE CW-1800 WAS REALLY BOUGHT FOR STILL HOLDS: a
 *  multi-facet change can never resolve to 'python'. Description and
 *  Recipe both precede it, so `changed[0]` is one of them whenever
 *  either moved. That matters because drain 0110 made the ENGINE route
 *  on `source_facet`, making 'python' the one value an unprompted flip
 *  could use to change which code executes. Pinned by a test.
 */
export function decideSourceWriteFromChange(
  changed: ReadonlyArray<'description' | 'recipe' | 'python'>,
  storedSource: SourceLayer | null,
  pythonLineageIsCurrent: boolean = false,
  pythonLineageStampJustWritten: boolean = true,
): SourceLayer | null {
  if (changed.length === 0) return null;
  if (
    changed.length > 1
    && storedSource !== null
    && !changed.includes(storedSource as 'description' | 'recipe' | 'python')
  ) {
    return null;
  }
  const target = decideSourceWrite(changed[0], storedSource);

  // GATE M (drain 2026-08-27-1320) — the machine-derived carve-out.
  //
  // Four times this session a drain regenerated a `# Python` facet BY
  // TRANSPILE from the note's own Recipe -- mood, function_inputs,
  // greeting, describe_it -- and this function read it as a targeted
  // hand-edit, flipped `source_facet` to 'python' and dropped the
  // lineage. Every one had to be repaired by hand afterwards.
  //
  // THE SIGNAL: a writer that sets `python_derived_from_recipe_hash`
  // equal to the note's CURRENT `recipe_hash` is asserting "this Python
  // was derived from this Recipe". A person hand-editing Python does not
  // produce that state -- their edit leaves the stamp pointing at
  // whatever it pointed at before, which no longer matches.
  //
  // SCOPE: only when the flip would be to 'python'. A Recipe or
  // Description edit is unaffected, so CW-1800's guarantee is untouched:
  // a multi-facet change still cannot resolve to 'python' at all.
  //
  // THIS IS PURE LINEAGE-HASH MATCHING, not a check that the content is
  // what transpile would actually produce. Verifying that would mean
  // running the transpiler inside a decision module that deliberately has
  // no engine access. A writer that stamps the lineage falsely is telling
  // a lie about provenance, which is a different defect from this one and
  // is not this function's to catch.
  //
  // GATE M REFINEMENT (drain 2026-09-08-1240) — the blind spot.
  // `pythonLineageIsCurrent` is a STANDING check: it stays true for as
  // long as the stamp numerically matches recipe_hash, with no signal
  // for how LONG it's been sitting that way. Hand-editing `# Python`
  // never touches the stamp — only a transpile write does — so a note
  // whose lineage went current once (the common steady state, not an
  // edge case: any note with unedited Python since its last /generate)
  // reads every subsequent hand-edit as another machine-derive event,
  // forever. fix_me.md reproduced this from cold: no transpile involved
  // at all, lineage current from an earlier /generate, first-ever
  // hand-edit silently swallowed.
  //
  // `pythonLineageStampJustWritten` narrows the carve-out to the ONE
  // modify event where the stamp value ITSELF changed since it was last
  // observed (the caller compares against a per-file cache — see
  // `FacetHashes.pyDerivedFrom` above and its call site in main.ts).
  // That is the moment a transpile write's own frontmatter mutation is
  // freshly visible; every later modify event on the same unchanged
  // stamp is real, unexplained Python content and must flip. Defaults
  // to `true` so every pre-existing 3-arg call site (main.ts callers
  // that haven't threaded the cache yet, and this file's own
  // historical Gate M tests) keeps its exact prior behaviour.
  if (target === 'python' && pythonLineageIsCurrent && pythonLineageStampJustWritten) return null;

  return target;
}
