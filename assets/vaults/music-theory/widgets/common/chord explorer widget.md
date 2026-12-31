---
description: "The chord explorer widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Press keys and read the chord they make in C major, with the key's seven chords lined up beside it.

```html-embed
chord/resources/html/chord_explorer.html#free&key=C&scale=major&diatonic
392
caption: Press keys and read the chord they make in C major, with the seven chords of the key
```

Taught in [[Chord]], [[chord_quality]], [[inversion]], [[triad]], [[diatonic_chord]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `free` | on | on | an empty keyboard: press keys and read the chord |
| `chord` | `major`, `minor`, `diminished`, `augmented`, `maj7`, `dom7`, `min7`, `half_dim7`, `dim7`, `dom9`, `dom11`, `dom13` | no chord | one chord on a root, with a list of the twelve kinds |
| `triad` | on | off | the triad on a note of a scale: press a note on the staff or a chord in the row |
| `key` | a letter, with `b` or `%23` (a sharp) | `C` | the key or root it opens with |
| `scale` | `major`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `minor`, `locrian`, `harmonic`, `melodic` | `major` | the scale it opens with, for `free` and `triad` |
| `diatonic` | on | off | with `free`: the seven chords of the key and a 7ths button |
| `guitar` | on | off | with `chord`: the guitar neck too |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- One chord, on the guitar neck too
> ```html-embed
> chord/resources/html/chord_explorer.html#chord=major&key=C&guitar
> 347
> ```
> Used in [[Chord]].

> [!example]- One chord on a root
> ```html-embed
> chord/resources/html/chord_explorer.html#chord=minor&key=C
> 257
> ```
> Used in [[chord_quality]].

> [!example]- The keyboard without the row of chords
> ```html-embed
> chord/resources/html/chord_explorer.html#free&key=C&scale=major
> 301
> ```
> Used in [[inversion]].

> [!example]- The triad on a note of a scale
> ```html-embed
> chord/resources/html/chord_explorer.html#triad&key=C&scale=major
> 334
> ```
> Used in [[triad]].

> [!example]- With its Settings panel
> ```html-embed
> chord/resources/html/chord_explorer.html#free&key=C&scale=major&diatonic&dev
> 420
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
