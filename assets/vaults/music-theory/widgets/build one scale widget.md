---
description: "The build one scale widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Find the notes of a major or natural minor scale on the keys, step by step, while the staff fills in.

```html-embed
scales/resources/html/scale_build_one.html#scale=major&menu
550
caption: Pick a tonic, tap the scale's keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
```

Taught in [[what a scale is (the major scale)]], [[natural minor scale]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `scale` | `major`, `natural_minor` | `major` | the scale to build |
| `menu` | on | off | a list to choose the scale |
| `locked` | on | off | no list, even with `menu` |

## Variants

> [!example]- Exercise: natural minor
> ```html-embed
> scales/resources/html/scale_build_one.html#scale=natural_minor
> 594
> caption: Pick a tonic, tap the scale's keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[natural minor scale]].

> [!example]- Exercise: major scales
> ```html-embed
> scales/resources/html/scale_build_one.html#scale=major
> 594
> caption: Pick a tonic, tap the scale's keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[what a scale is (the major scale)]].
