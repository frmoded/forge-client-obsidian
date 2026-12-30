---
description: "The interval widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Four tabs, one subject: Explore the intervals, read the Chart, drill with the Trainer, and Shift them around until they stick.

```html-embed
music_instruments/resources/html/interval_widget.html
704
caption: Interval widget: Explore, Chart, Trainer and Shift
```

Taught in [[interval notation and jargon]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `tab` | `explore`, `chart`, `trainer`, `shift` | `explore` | the tab it opens on |
| `locked` | on | off | that tab alone, with no tab row |
| `steps` | on | off | with `tab=explore&locked`: counts whole and half steps too |

## Variants

> [!example]- Whole steps and half steps
> ```html-embed
> music_instruments/resources/html/interval_widget.html#tab=explore&locked&steps
> 319
> ```
> Used in [[interval notation and jargon]].
