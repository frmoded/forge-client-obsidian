---
description: "The instruments widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

One switch flips between piano, guitar, lute and mandolin; click notes to hold them, then play them together, up or down. With an exercise it trains your ear instead: it plays two or three notes, lights one on the piano, and makes you find the rest.

```html-embed
music_instruments/resources/html/instruments.html
524
```

Taught in [[fretted instruments]], [[piano]], [[pitch]], [[equal temperament]], [[meantone]], [[pythagorean tuning]], [[well temperament]], [[hearing intervals]], [[the problem with frets]], [[rule of eighteen]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `instrument` | `guitar`, `lute`, `mandolin`, `piano` | the last one used | the instrument it opens with; `hold`, `tuning`, `example` and `locked` need it |
| `hold` | notes, like `C4,E4,G4` | nothing held | the notes held at the start |
| `tuning` | `equal`, `pythagorean`, `meantone`, `well`; the lute also `roe` | the first of the instrument | the tuning it opens with; on the lute and the mandolin each fret is then a straight bar or a zigzag |
| `example` | `scale`, `fifth`, `triad`, `wolf`, `fifth_e_b`, `fifth_d_a` | no example | piano only, instead of `hold`: the keys of a tuning lesson |
| `locked` | on | off | that instrument alone, with no switch |
| `exercise` | `ear_sequence` | the instruments | two notes sound one after the other, the first is lit, and you find the second, up or down |
| `exercise` | `ear_together` | the instruments | two notes sound together, the lower is lit, and you find the higher |
| `exercise` | `ear_triads` | the instruments | three notes sound together, the lowest is lit, and you find the other two |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- Piano keyboard
> ```html-embed
> music_instruments/resources/html/instruments.html#locked&instrument=piano&hold=C3,C4
> 392
> ```
> Used in [[pitch]].

> [!example]- C to C in equal temperament
> ```html-embed
> music_instruments/resources/html/instruments.html#instrument=piano&tuning=equal&example=scale&locked
> 379
> caption: The white keys C3 to C4 are held and tuned to Equal; press Play ascending and listen
> ```
> Used in [[equal temperament]].

> [!example]- C to C in meantone
> ```html-embed
> music_instruments/resources/html/instruments.html#instrument=piano&tuning=meantone&example=scale&locked
> 379
> caption: The white keys C3 to C4 are held and tuned to quarter-comma meantone; press Play ascending and listen
> ```
> Used in [[meantone]].

> [!example]- C to C in Pythagorean tuning
> ```html-embed
> music_instruments/resources/html/instruments.html#instrument=piano&tuning=pythagorean&example=scale&locked
> 379
> caption: The white keys C3 to C4 are held and tuned to Pythagorean; press Play ascending and listen
> ```
> Used in [[pythagorean tuning]].

> [!example]- C to C in well temperament
> ```html-embed
> music_instruments/resources/html/instruments.html#instrument=piano&tuning=well&example=scale&locked
> 379
> caption: The white keys C3 to C4 are held and tuned to Werckmeister III; press Play ascending and listen
> ```
> Used in [[well temperament]].

> [!example]- Ear exercise: one after the other
> ```html-embed
> music_instruments/resources/html/instruments.html#exercise=ear_sequence
> 261
> ```
> Used in [[hearing intervals]].

> [!example]- Ear exercise: both at once
> ```html-embed
> music_instruments/resources/html/instruments.html#exercise=ear_together
> 261
> ```
> Used in [[hearing intervals]].

> [!example]- Ear exercise: triads
> ```html-embed
> music_instruments/resources/html/instruments.html#exercise=ear_triads
> 248
> ```
> Used in [[hearing intervals]].

> [!example]- Lute fretboard
> ```html-embed
> music_instruments/resources/html/instruments.html#locked&instrument=lute
> 494
> ```
> Used in [[the problem with frets]], [[rule of eighteen]].

> [!example]- With its Settings panel
> ```html-embed
> music_instruments/resources/html/instruments.html#dev
> 552
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
