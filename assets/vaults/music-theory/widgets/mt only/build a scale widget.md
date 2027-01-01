---
description: "The build a scale widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Find the notes of a scale on the keys while the staff fills in: one scale in any key, or a scale you choose, where wrong taps cost tries.

```html-embed
scales/resources/html/scale_build.html#scales=modes_and_minor&menu
742
caption: Pick a tonic and a scale, tap its keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
```

Taught in [[what a scale is (the major scale)]], [[natural minor scale]], [[modes and minor scales]], [[other scales]], [[building scales]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `scale` | `major`, `natural_minor` | `major` | one scale to build, in any key; wrong taps are not counted |
| `scales` | `modes_and_minor`, `other`, `common`, `all` | one scale | a list of scales to choose from, with three levels that count wrong taps and keep a score; it goes before `scale` |
| `menu` | on | off | a list to choose the scale or the set |
| `locked` | on | off | no list, even with `menu` |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- Exercise: natural minor
> ```html-embed
> scales/resources/html/scale_build.html#scale=natural_minor
> 594
> caption: Pick a tonic, tap the scale's keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[natural minor scale]].

> [!example]- Exercise: major scales
> ```html-embed
> scales/resources/html/scale_build.html#scale=major
> 594
> caption: Pick a tonic, tap the scale's keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[what a scale is (the major scale)]].

> [!example]- Exercise: build any scale
> ```html-embed
> scales/resources/html/scale_build.html#scales=all
> 688
> caption: Pick a tonic and a scale, tap its keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[building scales]].

> [!example]- Exercise: modes and minor scales
> ```html-embed
> scales/resources/html/scale_build.html#scales=modes_and_minor
> 759
> caption: Pick a tonic and a scale, tap its keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[modes and minor scales]].

> [!example]- Exercise: pentatonic, blues and more
> ```html-embed
> scales/resources/html/scale_build.html#scales=other
> 759
> caption: Pick a tonic and a scale, tap its keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[other scales]].

> [!example]- With its Settings panel
> ```html-embed
> scales/resources/html/scale_build.html#scales=modes_and_minor&menu&dev
> 770
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
