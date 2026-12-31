---
description: "The locked wheel widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Shows C major on the wheel as a picture: relative minor, neighbours and opposite marked, and nothing to press.

```html-embed
circle_of_fifths/resources/html/wheel_show.html#locked&key=C
356
caption: C major on the circle of fifths as a picture: its relative minor, its neighbours and its opposite, nothing to press
```

Taught in [[the three jobs of a chord]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `locked` | on | nothing to show | the wheel as a picture; this page always needs it |
| `key` | one of the 13 keys on the wheel, like `G`, `Bb` or `F%23` | no key | lights the key, its relative minor, its neighbours and its opposite |
| `chords` | numbers with a key (`I,vi,IV,V`) or names without one (`C,Am,F,G`) | no chords | numbers the chords in their order, with arrows |
| `fifths` | on | off | with `chords`: a solid arrow only where the root falls a fifth |
| `jobs` | on | off | with a key and `chords`: colours the seats by their job |
| `ending` | on | off | with `chords`: the last arrow is heavy |
| `play` | on | off | a Play button |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- The seven chords of C major on the wheel
> ```html-embed
> circle_of_fifths/resources/html/wheel_show.html#locked&key=C&chords=I,ii,iii,IV,V,vi,vii°&play
> 396
> ```
> Used in [[the three jobs of a chord]].

> [!example]- With its Settings panel
> ```html-embed
> circle_of_fifths/resources/html/wheel_show.html#locked&key=C&dev
> 384
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
