# music-theory

> "All musicians are subconsciously mathematicians."
> Thelonious Monk

A Forge vault for composing music with music21 in your Obsidian-based snippet workflow. (Renamed from `forge-music` in the Phase 5 two-vault split, 2026-08-06; sibling vault [music-core](https://github.com/frmoded/music-core) is the composition-primitive authoring surface.)

## What's inside

Two halves. The **theory** half is prose-and-practice: what a note, an interval, a scale, a chord, a rhythm, a melody, a texture, a piece of counterpoint or jazz or twentieth-century harmony actually is, each concept note explained so you build or hear it yourself rather than just read about it — a note that doesn't make you play or build something at least once has skipped the point. The **composition** half is a small library of data snippets — the rhythm patterns in `rhythm_data/` and the percussion notation in `percussion/`. Each snippet is a Forge action that returns a `music21.stream.Score` (or a list of pitches, for the scale helpers); the plugin renders the result via Verovio in the Forge panel.

Concept navigation, if you're starting from theory:

- [[Glossary]] — every term defined so far, each linked to the paragraph that defines it.
- [[notes]] — the atom of music: how a note is named (notation) and what it physically is (physics), including consonance/dissonance and the math of beats.
- [[intervals]] — the distance between two pitches: numeric size plus quality.
- [[rhythm]] — how music organizes time: meter, note values, tuplets.
- [[scales]] — scales as ordered pitch sequences built from interval patterns; hear one, then build one yourself.
- [[Circle of fifths]] — the twelve keys on one wheel: build it, use it, and where it came from.
- [[Triads - basic chords]] — three stacked notes make a chord: build one from a scale, learn the four kinds and the seven triads of a key by name.
- [[Chord progressions]] — chords in a row: what a progression is, the three jobs a chord can do, how one ends, and walking the wheel.
- [[Tuning]] — why twelve pure fifths never close, and the four systems that hide the gap.
- [[Music instruments]] — how strings and keys turn pitch into something you can touch.
- [[melody]] — chord tones vs. decoration, motives, phrases.
- [[chord]] — legacy reference, being replaced chapter by chapter: [[Triads - basic chords]] and [[Chord progressions]] already cover triads and progressions. Seventh chords, inversions, voicings, slash chords and symbols are still only here.
- [[voice leading]] — how individual voices move from one chord to the next, and figured bass.
- [[form]] — phrases combining into sections, and the large-scale forms built from them.
- [[texture]] — how a chord's notes spread across time and register in actual accompaniment.
- [[chromatic harmony]] — chords borrowed from outside the diatonic set, and modulation.
- [[counterpoint]] — independent melodic lines, from species exercises to the fugue.
- [[jazz]] — extended voicings, the ii–V–I progression, chord-scale relationships.
- [[modern]] — twentieth-century departures from tonal harmony: impressionism, set theory, serialism, minimalism.

Start wherever your question starts. Everything cross-links back to this page.

Layout:

```
music-theory/
├── README.md
├── LICENSE
├── NOTICE
├── forge.toml          # declares domains = ["music"]
├── notes/              # concept: what a note is (notation + physics)
├── intervals/          # concept: interval size and quality
├── rhythm/             # concept: meter, note values, tuplets
├── scales/             # concept: scales, interval patterns
├── circle_of_fifths/    # chapter: the wheel of keys, with widgets
├── triads/              # chapter: building triads, naming triads, hearing them, the circle
├── chord_progressions/  # chapter: what a progression is, jobs, endings, the wheel
├── tuning/              # concept: tuning systems and temperaments
├── music_instruments/   # the instruments behind the notes
├── melody/             # concept: non-chord tones, motives, phrases
├── chord/              # legacy: chords (construction, notation, function), replaced chapter by chapter
├── voice_leading/       # concept: voice motion, figured bass
├── form/                # concept: phrase relationships, sectional forms
├── texture/             # concept: accompanimental textures
├── chromatic_harmony/   # concept: borrowed chords, modulation
├── counterpoint/        # concept: species counterpoint, invention, fugue
├── jazz/                # concept: jazz harmony and improvisation vocabulary
├── modern/              # concept: 20th-century post-tonal practice
├── glossary/            # every defined term, linked to its definition
├── rhythm_data/         # rhythm patterns as data snippets
└── percussion/         # percussion notation
```

## How to use

The music-theory vault is **bundled** with the forge-client-obsidian plugin (as `forge-music` from v0.2.25 to v0.2.332; as `music-theory` from v0.2.333) — there's no separate install step. To activate it inside an existing Obsidian vault:

1. Edit your vault's `forge.toml` and set `domains = ["music"]` (or add `"music"` to an existing list).
2. Cmd-Q out of Obsidian and re-open it (a plain "Reload app without saving" may not refresh the bundle short-circuit).
3. The plugin extracts `music-theory/` into your vault root automatically (a pre-rename `forge-music/` dir, if present, is parked as `forge-music.bak.legacy/`).

## Authoring new snippets

Write new `.md` files in your vault root (vault-root files override bundled-library snippets via A4 shadow resolution). Follow the V2 note conventions:

- Frontmatter: `type: action` (or `data`).
- One `# Description` section (intent-level prose), one `# Recipe` section (`Let X = Call [[name]] with k=v.` chains; implicit-locking generates `# Python` on first Forge-click).
- Use `[[note name]]` in Recipe to compose other notes — bare names resolve to siblings in your current subdir first, then walk the resolution order.

## Music-domain globals (pre-injected; do NOT import)

When a vault declares `domains = ["music"]`, snippets get these names in scope automatically:

**music21 modules**: `music21`, `stream`, `note`, `chord`, `meter`, `key`, `tempo`, `pitch`, `duration`, `instrument`, `harmony`, `roman`.

**Composition helpers** (from `forge.music.lib`):
- `bar(*items, time_signature=, number=)` → Measure (auto-pads trailing rest).
- `voices(*streams, instruments=)` → Score (parallel / overlay).
- `sequence(*streams)` → Score (linear; groups by instrument identity across sections).
- `repeat(stream, n)` → Score (n copies end-to-end).
- `minor_pentatonic(key_or_tonic, octave_range=(4,5), include_blue=False)` → list[Pitch].
- `major_pentatonic(key_or_tonic, octave_range=(4,5))` → list[Pitch].

**Base names** (always available, all domains): `random`, `math`, `numpy`.

For blues vocal/instrumental lines, prefer `minor_pentatonic` even when the source key is in major mode — the minor-pentatonic-over-major-progression pattern is the blues convention.

## Status

Active. v0.3.4 is the first version where every snippet is `lib.bar()` / `minor_pentatonic` / `major_pentatonic`-aware and the inert top-level scaffolds have been removed. Verified end-to-end via the plugin's Pyodide engine since plugin v0.2.27 (music21 bundling).

Bumps follow `v0.<feature>.<fix>` semantics in this vault. Releases are tagged on `origin/main`.

## License

Apache License 2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE) for details.

## Part of the Forge ecosystem

- Main engine: https://github.com/frmoded/forge
- Plugin (the bundled distribution path): https://github.com/frmoded/forge-client-obsidian
- Sibling vaults: https://github.com/frmoded/music-core (composition-primitive authoring), https://github.com/frmoded/forge-moda
