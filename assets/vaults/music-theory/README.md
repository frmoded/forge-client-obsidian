> "All musicians are subconsciously mathematicians."
> Thelonious Monk

A music theory course, written as an Obsidian vault: prose to read, pictures to look at, sound to hear and interactive widgets to play with. Chapters are being published as a website too, one at a time, from the same notes and widgets. Writing music in code lives in a separate sandbox, not in this vault.

## What's inside

A course in prose and practice: what a note, an interval, a scale, a chord, a rhythm, a melody, a texture, a piece of counterpoint or jazz or twentieth-century harmony actually is, each concept note explained so you build or hear it yourself rather than just read about it — a note that doesn't make you play or build something at least once has skipped the point.

The widgets are small stand-alone HTML pages in each chapter's `resources/html/` folder (the circle of fifths, the piano, the monochord, tuning, scales, triads, progressions); a note embeds them, and the website serves the same files for the chapters published so far. The recordings are `.mp3` files in `resources/audio/` (the notes and scales chapters). A few data notes (`rhythm_data/`, `percussion/`) hold rhythm patterns and percussion notation.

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
├── notes/              # concept: what a note is (notation + physics)
├── intervals/          # concept: interval size and quality
├── rhythm/             # concept: meter, note values, tuplets
├── scales/             # concept: scales, interval patterns
├── circle_of_fifths/    # chapter: the wheel of keys, with widgets
├── triads/              # chapter: building triads, naming triads, hearing them, the circle
├── chord_progressions/  # chapter: what a progression is, jobs, endings, the wheel
├── tuning/              # concept: tuning systems and temperaments
├── music_instruments/   # the instruments behind the notes
├── widgets/             # every widget of the vault in one place, by area (written by a script)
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
├── rhythm_data/         # rhythm patterns as data notes
└── percussion/         # percussion notation
```

## Using it

Open the folder as an Obsidian vault. That gets you the prose, the pictures and the sound. The interactive widgets show through one Obsidian plugin, [the widget plugin](https://github.com/frmoded/forge-client-obsidian), installed separately. Skip it and every widget sits there as a plain code block, which is honest but not much fun.

## License

Apache License 2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE) for details.
