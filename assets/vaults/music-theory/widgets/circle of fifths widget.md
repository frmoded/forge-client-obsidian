---
description: "The circle of fifths widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

The wheel itself, with the diminished chords if you choose them in the menu; tap roots in turn and walk a progression around it.

```html-embed
circle_of_fifths/resources/html/circle_of_fifths.html#menu
732
```

Taught in [[walking the circle of fifths]], [[triads and the circle of fifths]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `menu` | on | off | a list to choose the wheel with or without the diminished chords |
| `ring` | `diminished` | no such ring | one more ring, with the diminished chords |
| `locked` | on | off | no list, even with `menu` |

## Variants

> [!example]- The circle of fifths
> ```html-embed
> circle_of_fifths/resources/html/circle_of_fifths.html
> 778
> caption: Try it: tap D on the wheel, then G, then C. That's the walk.
> ```
> Used in [[walking the circle of fifths]].

> [!example]- The circle of fifths with the diminished chords
> ```html-embed
> circle_of_fifths/resources/html/circle_of_fifths.html#ring=diminished
> 730
> caption: Click a key or a diminished chord on the ring: each sits above the key whose seventh chord it is; Play sounds the scale
> ```
> Used in [[triads and the circle of fifths]].
