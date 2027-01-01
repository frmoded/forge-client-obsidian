---
description: "The progression wheel widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Seats a progression on the circle of fifths and plays it, so you see where it goes and hear how it ends.

```html-embed
chord_progressions/resources/html/progression_wheel.html#mode=cadences
642
```

Taught in [[how a progression ends]], [[the three jobs of a chord]], [[walking the circle of fifths]], [[what a progression is]], [[hearing triads]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `mode` | `on_the_wheel` | `on_the_wheel` | pick a key and a progression, or write your own, and see where it falls by fifths |
| `mode` | `jobs` | `on_the_wheel` | the chords are colored by their job: home, leaving or pulling |
| `mode` | `play_and_reorder` | `on_the_wheel` | play four chords, drag them into another order, or press Random |
| `mode` | `cadences` | `on_the_wheel` | four ways to end a progression, each named |
| `mode` | `free` | `on_the_wheel` | no key: any major or minor chord of the wheel, by its name |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- Any chords on the wheel
> ```html-embed
> chord_progressions/resources/html/progression_wheel.html#mode=free
> 508
> ```
> Used in [[what a progression is]].

> [!example]- The jobs of the chords on the wheel
> ```html-embed
> chord_progressions/resources/html/progression_wheel.html#mode=jobs
> 848
> ```
> Used in [[the three jobs of a chord]].

> [!example]- A progression on the wheel
> ```html-embed
> chord_progressions/resources/html/progression_wheel.html#mode=on_the_wheel
> 828
> caption: Try it: drag a number onto another chord and the path changes, then press Play.
> ```
> Used in [[walking the circle of fifths]], [[hearing triads]].

> [!example]- Play and reorder a progression
> ```html-embed
> chord_progressions/resources/html/progression_wheel.html#mode=play_and_reorder
> 553
> ```
> Used in [[what a progression is]].

> [!example]- With its Settings panel
> ```html-embed
> chord_progressions/resources/html/progression_wheel.html#mode=cadences&dev
> 670
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
