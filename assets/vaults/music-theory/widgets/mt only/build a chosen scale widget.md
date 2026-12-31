---
description: "The build a chosen scale widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Pick a tonic and a scale, modes and blues included, then find its notes on the keys; wrong taps cost tries.

```html-embed
scales/resources/html/scale_build_chosen.html#scales=modes_and_minor&menu
742
caption: Pick a tonic and a scale, tap its keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
```

Taught in [[modes and minor scales]], [[other scales]], [[building scales]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `scales` | `modes_and_minor`, `other`, `common`, `all` | `modes_and_minor` | the set of scales to choose from |
| `menu` | on | off | a list to choose the set |
| `locked` | on | off | no list, even with `menu` |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- Exercise: build any scale
> ```html-embed
> scales/resources/html/scale_build_chosen.html#scales=all
> 688
> caption: Pick a tonic and a scale, tap its keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[building scales]].

> [!example]- Exercise: modes and minor scales
> ```html-embed
> scales/resources/html/scale_build_chosen.html#scales=modes_and_minor
> 759
> caption: Pick a tonic and a scale, tap its keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[modes and minor scales]].

> [!example]- Exercise: pentatonic, blues and more
> ```html-embed
> scales/resources/html/scale_build_chosen.html#scales=other
> 759
> caption: Pick a tonic and a scale, tap its keys and watch the staff fill in; Play plays it; finished scales stay on the shelf
> ```
> Used in [[other scales]].

> [!example]- With its Settings panel
> ```html-embed
> scales/resources/html/scale_build_chosen.html#scales=modes_and_minor&menu&dev
> 770
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
