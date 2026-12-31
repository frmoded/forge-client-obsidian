---
description: "The circle of fifths widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

The wheel itself, with the diminished chords if you choose them in the menu; tap roots in turn and walk a progression around it.

```html-embed
circle_of_fifths/resources/html/circle_of_fifths.html#menu
732
```

Taught in [[walking the circle of fifths]], [[triads and the circle of fifths]], [[building the circle of fifths (7 half steps)]], [[building the inner ring (relative minors)]], [[building the outer ring of the circle]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `menu` | on | off | a list to choose the wheel with or without the diminished chords |
| `ring` | `diminished` | no such ring | one more ring, with the diminished chords |
| `locked` | on | off | no list, even with `menu` |
| `exercise` | `sharps_flats` | no exercise | the wheel asks you to count the sharps and flats of a key; a row of count buttons appears |
| `exercise` | `inner_ring` | no exercise | you fill the inner ring: the relative minor of every major key |
| `exercise` | `middle_ring` | no exercise | you fill the middle ring: the major keys, seven half steps at a time |
| `exercise` | `outer_ring` | no exercise | you fill the outer ring: notes four half steps apart, joined into augmented triangles |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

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

> [!example]- Count the sharps and flats
> ```html-embed
> circle_of_fifths/resources/html/circle_of_fifths.html#exercise=sharps_flats
> 487
> ```
> Used in [[building the circle of fifths (7 half steps)]].

> [!example]- Build the inner ring
> ```html-embed
> circle_of_fifths/resources/html/circle_of_fifths.html#exercise=inner_ring
> 472
> ```
> Used in [[building the inner ring (relative minors)]].

> [!example]- Build the middle ring
> ```html-embed
> circle_of_fifths/resources/html/circle_of_fifths.html#exercise=middle_ring
> 472
> ```
> Used in [[building the circle of fifths (7 half steps)]].

> [!example]- Build the outer ring
> ```html-embed
> circle_of_fifths/resources/html/circle_of_fifths.html#exercise=outer_ring
> 430
> ```
> Used in [[building the outer ring of the circle]].

> [!example]- With its Settings panel
> ```html-embed
> circle_of_fifths/resources/html/circle_of_fifths.html#menu&dev
> 760
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
