---
description: "The triad widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Six tabs, no mercy: hear the four kinds, pull a triad from a scale or from one of its degrees, sort a key's triads, build one, name one by ear.

```html-embed
triads/resources/html/triad_page.html#tab=scale
558
caption: Six tabs: the four kinds, a triad from a scale or a degree, the triads of a key, build a triad, name one by ear
```

Taught in [[hearing triads]], [[building a triad]], [[naming triads]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `tab` | `kinds`, `scale`, `degree`, `key`, `build`, `ear` | `kinds` | the tab it opens on |
| `locked` | on | off | that tab alone, with no tab row |
| `key` | a letter, with `b` or `%23` | `C` | on Kinds, Scale and Degree: the root or key it opens with |
| `kind` | `major`, `minor`, `diminished`, `augmented` | `minor` | on Kinds: the kind it opens with |
| `scale` | `major`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `minor`, `locrian`, `harmonic`, `melodic` | `major` | on Scale and Degree: the scale it opens with |
| `degree` | `1` to `7` | `2` | on Degree: the note of the scale it starts on |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- A triad from a scale
> ```html-embed
> triads/resources/html/triad_page.html#tab=scale&locked
> 390
> ```
> Used in [[building a triad]].

> [!example]- Same key, a different start
> ```html-embed
> triads/resources/html/triad_page.html#tab=degree&locked
> 390
> ```
> Used in [[building a triad]].

> [!example]- The four kinds of triad
> ```html-embed
> triads/resources/html/triad_page.html#tab=kinds&locked
> 390
> ```
> Used in [[hearing triads]].

> [!example]- Play and name the triad
> ```html-embed
> triads/resources/html/triad_page.html#tab=ear&locked
> 356
> ```
> Used in [[hearing triads]].

> [!example]- Build a triad
> ```html-embed
> triads/resources/html/triad_page.html#tab=build&locked
> 522
> ```
> Used in [[naming triads]].

> [!example]- Build the triads of a key
> ```html-embed
> triads/resources/html/triad_page.html#tab=key&locked
> 453
> ```
> Used in [[naming triads]].

> [!example]- With its Settings panel
> ```html-embed
> triads/resources/html/triad_page.html#tab=scale&dev
> 586
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
